import { FieldValue } from "firebase-admin/firestore";
import type { NextRequest } from "next/server";
import { getAdminAuth, getAdminDb } from "@/lib/firebaseAdmin";
import { getAssignedFlats, getRoleFlags } from "@/lib/rbac";
import { jsonError } from "@/lib/serverAuth";
import {
  canAccessTicketConversation,
  getTicketConversationId,
  mapFirestoreFeedbackMessage,
  mapFirestoreFeedbackThread,
  MAX_FEEDBACK_MESSAGE_LENGTH,
  normalizeFeedbackRole,
} from "@/lib/ticketConversationPolicy";
import type { FeedbackMessage, FeedbackThread } from "@/types/feedback";

export const FEEDBACK_THREADS_COLLECTION = "feedback_threads";

interface AuthorizedCallerContext {
  uid: string;
  displayName: string;
  membership: Record<string, unknown>;
  roleFlags: ReturnType<typeof getRoleFlags>;
  tenantMoveInDate: number;
  ticket: Record<string, unknown>;
  ticketId: string;
  buildingId: string;
  resolvedResidentUid: string | null;
  resolvedResidentName: string | null;
  participantUids: string[];
}

async function resolveProxyFlatResident(params: {
  buildingId: string;
  flatId: string;
}): Promise<{ uid: string; name: string } | null> {
  const adminDb = getAdminDb();
  const cleanFlat = params.flatId.trim().toUpperCase();
  if (!cleanFlat || cleanFlat === "COMMON" || cleanFlat === "COMMON AREA") {
    return null;
  }

  const flatSnap = await adminDb
    .collection("flats")
    .doc(`${params.buildingId}_${cleanFlat}`)
    .get();

  if (flatSnap.exists) {
    const flatData = flatSnap.data() || {};
    const tenantId = String(flatData.activeTenantId || "").trim();
    const tenantName = String(flatData.tenantName || "").trim();
    const ownerId = String(flatData.ownerId || "").trim();
    const ownerName = String(flatData.ownerName || "").trim();

    if (tenantId) {
      return { uid: tenantId, name: tenantName || `Flat ${cleanFlat} Tenant` };
    }
    if (ownerId) {
      return { uid: ownerId, name: ownerName || `Flat ${cleanFlat} Owner` };
    }
  }

  // Fallback lookup across approved users assigned to this flat
  const usersSnap = await adminDb
    .collection("users")
    .where(`memberships.${params.buildingId}.status`, "==", "approved")
    .get();

  let fallbackOwner: { uid: string; name: string } | null = null;
  for (const docSnap of usersSnap.docs) {
    const u = docSnap.data() || {};
    const memberships = u.memberships as
      | Record<string, Record<string, unknown>>
      | undefined;
    const mem = memberships?.[params.buildingId];
    if (!mem) continue;
    const role = String(mem.role || "").trim().toLowerCase();
    if (role !== "tenant" && role !== "owner") continue;

    const assigned = getAssignedFlats(mem).map((f) => f.trim().toUpperCase());
    if (!assigned.includes(cleanFlat)) continue;

    const name = String(u.fullName || u.username || "Resident");
    if (role === "tenant") {
      return { uid: docSnap.id, name };
    }
    if (!fallbackOwner) {
      fallbackOwner = { uid: docSnap.id, name };
    }
  }

  return fallbackOwner;
}

export async function authorizeTicketConversationCaller(
  request: NextRequest,
  ticketId: string
): Promise<
  | { ok: true; ctx: AuthorizedCallerContext }
  | { ok: false; response: ReturnType<typeof jsonError> }
> {
  const authHeader = request.headers.get("authorization") || "";
  if (!authHeader.startsWith("Bearer ")) {
    return {
      ok: false,
      response: jsonError(401, "MISSING_AUTH_TOKEN", "Missing Bearer token."),
    };
  }
  const idToken = authHeader.slice("Bearer ".length).trim();
  if (!idToken) {
    return {
      ok: false,
      response: jsonError(401, "EMPTY_AUTH_TOKEN", "Empty Bearer token."),
    };
  }

  const cleanTicketId = ticketId.trim();
  if (!cleanTicketId || cleanTicketId.length > 160) {
    return {
      ok: false,
      response: jsonError(400, "INVALID_TICKET_ID", "Valid ticketId is required."),
    };
  }

  let callerUid = "";
  let tokenEmail = "";
  try {
    const decoded = await getAdminAuth().verifyIdToken(idToken);
    callerUid = decoded.uid;
    tokenEmail = String(decoded.email || "");
  } catch {
    return {
      ok: false,
      response: jsonError(
        401,
        "INVALID_AUTH_TOKEN",
        "Unauthorized: invalid or expired Firebase ID token."
      ),
    };
  }

  const adminDb = getAdminDb();
  const [ticketSnap, callerSnap] = await Promise.all([
    adminDb.collection("tickets").doc(cleanTicketId).get(),
    adminDb.collection("users").doc(callerUid).get(),
  ]);

  if (!ticketSnap.exists) {
    return {
      ok: false,
      response: jsonError(404, "TICKET_NOT_FOUND", "Repair ticket not found."),
    };
  }
  if (!callerSnap.exists) {
    return {
      ok: false,
      response: jsonError(403, "CALLER_NOT_FOUND", "Caller profile not found."),
    };
  }

  const ticket = (ticketSnap.data() || {}) as Record<string, unknown>;
  const buildingId = String(ticket.buildingId || "").trim();
  if (!buildingId) {
    return {
      ok: false,
      response: jsonError(400, "INVALID_TICKET", "Ticket has no buildingId."),
    };
  }

  const userData = (callerSnap.data() || {}) as Record<string, unknown>;
  const memberships = userData.memberships as
    | Record<string, Record<string, unknown>>
    | undefined;
  const membership = memberships?.[buildingId];

  if (
    !membership ||
    String(membership.status || "").trim().toLowerCase() !== "approved"
  ) {
    return {
      ok: false,
      response: jsonError(
        403,
        "FORBIDDEN_NOT_APPROVED",
        "Only approved building members may access repair conversations."
      ),
    };
  }

  const roleFlags = getRoleFlags(
    membership.role as string | undefined,
    membership.isFoundingOwner as boolean | undefined
  );

  const flatIdUpper = String(ticket.flatId || "").trim().toUpperCase();
  let flatMoveInMs = 0;
  if (flatIdUpper && flatIdUpper !== "COMMON") {
    const flatSnap = await adminDb
      .collection("flats")
      .doc(`${buildingId}_${flatIdUpper}`)
      .get();
    if (flatSnap.exists) {
      flatMoveInMs = Number(flatSnap.data()?.tenantMoveInDate) || 0;
    }
  }
  const effectiveMoveInMs = Math.max(
    Number(membership.tenantMoveInDate) || 0,
    flatMoveInMs
  );

  const threadSnap = await adminDb
    .collection(FEEDBACK_THREADS_COLLECTION)
    .doc(getTicketConversationId(cleanTicketId))
    .get();
  const threadData = threadSnap.exists ? threadSnap.data() || {} : {};

  const access = canAccessTicketConversation({
    callerUid,
    membership: membership as {
      flatId?: string;
      flatIds?: string[];
      status?: string;
      role?: string;
      isFoundingOwner?: boolean;
      tenantMoveInDate?: number;
    },
    tenantMoveInDateOverride: effectiveMoveInMs,
    ticket: {
      buildingId,
      flatId: String(ticket.flatId || ""),
      scope: String(ticket.scope || ""),
      createdBy: String(ticket.createdBy || ticket.createdByUid || ""),
      createdAt: Number(ticket.createdAt) || 0,
    },
    threadResidentUid:
      typeof threadData.residentUid === "string" ? threadData.residentUid : null,
    threadParticipantUids: Array.isArray(threadData.participantUids)
      ? threadData.participantUids.map((u) => String(u))
      : null,
  });

  if (!access.allowed) {
    return {
      ok: false,
      response: jsonError(403, access.code, access.reason),
    };
  }

  const displayName = String(
    userData.fullName ||
      userData.username ||
      userData.email ||
      tokenEmail ||
      "Resident"
  ).trim();

  // Resolve authoritative resident owner for proxy vs direct tickets
  let resolvedResidentUid: string | null =
    typeof threadData.residentUid === "string" && threadData.residentUid.trim()
      ? threadData.residentUid.trim()
      : null;
  let resolvedResidentName: string | null =
    typeof threadData.residentName === "string" && threadData.residentName.trim()
      ? threadData.residentName.trim()
      : null;

  const isCommonTicket =
    String(ticket.scope || "").trim().toLowerCase() === "common" ||
    flatIdUpper === "COMMON" ||
    flatIdUpper === "COMMON AREA";

  if (!resolvedResidentUid) {
    if (!roleFlags.isManagerOrAdmin) {
      resolvedResidentUid = callerUid;
      resolvedResidentName = displayName;
    } else {
      const creatorUid = String(ticket.createdBy || ticket.createdByUid || "").trim();
      let creatorIsManagement = false;
      if (creatorUid) {
        const creatorSnap = await adminDb.collection("users").doc(creatorUid).get();
        if (creatorSnap.exists) {
          const cm = (creatorSnap.data()?.memberships as
            | Record<string, Record<string, unknown>>
            | undefined)?.[buildingId];
          const crFlags = getRoleFlags(
            cm?.role as string | undefined,
            cm?.isFoundingOwner as boolean | undefined
          );
          creatorIsManagement = crFlags.isManagerOrAdmin;
          if (!creatorIsManagement) {
            resolvedResidentUid = creatorUid;
            resolvedResidentName = String(
              creatorSnap.data()?.fullName || creatorSnap.data()?.username || "Resident"
            );
          }
        }
      }
      if (!resolvedResidentUid && (creatorIsManagement || !creatorUid) && !isCommonTicket) {
        const flatResident = await resolveProxyFlatResident({
          buildingId,
          flatId: flatIdUpper,
        });
        if (flatResident) {
          resolvedResidentUid = flatResident.uid;
          resolvedResidentName = flatResident.name;
        }
      }
    }
  }

  const participantSet = new Set<string>();
  if (resolvedResidentUid) participantSet.add(resolvedResidentUid);
  if (Array.isArray(threadData.participantUids)) {
    for (const p of threadData.participantUids) {
      const clean = String(p || "").trim();
      if (clean) participantSet.add(clean);
    }
  }

  return {
    ok: true,
    ctx: {
      uid: callerUid,
      displayName,
      membership,
      roleFlags,
      tenantMoveInDate: effectiveMoveInMs,
      ticket,
      ticketId: cleanTicketId,
      buildingId,
      resolvedResidentUid,
      resolvedResidentName,
      participantUids: Array.from(participantSet),
    },
  };
}

export async function ensureTicketConversationThread(
  ctx: AuthorizedCallerContext
): Promise<{ thread: FeedbackThread; created: boolean }> {
  const adminDb = getAdminDb();
  const threadId = getTicketConversationId(ctx.ticketId);
  const threadRef = adminDb.collection(FEEDBACK_THREADS_COLLECTION).doc(threadId);
  const isCommon =
    String(ctx.ticket.scope || "").trim().toLowerCase() === "common" ||
    String(ctx.ticket.flatId || "").trim().toUpperCase() === "COMMON";

  let created = false;
  const finalData = await adminDb.runTransaction(async (tx) => {
    const snap = await tx.get(threadRef);
    const now = Date.now();
    if (snap.exists) {
      const existing = snap.data() || {};
      const nextStatus = String(ctx.ticket.status || existing.ticketStatus || "open");
      if (existing.ticketStatus !== nextStatus || existing.ticketTitle !== ctx.ticket.title) {
        tx.set(
          threadRef,
          {
            ticketStatus: nextStatus,
            ticketTitle: String(ctx.ticket.title || existing.subject || "Repair Ticket"),
            subject: String(ctx.ticket.title || existing.subject || "Repair Ticket"),
            updatedAt: now,
          },
          { merge: true }
        );
      }
      return {
        ...existing,
        ticketStatus: nextStatus,
        ticketTitle: String(ctx.ticket.title || existing.subject || "Repair Ticket"),
        subject: String(ctx.ticket.title || existing.subject || "Repair Ticket"),
      } as Record<string, unknown>;
    }

    created = true;
    const ownerUidForQuery =
      ctx.resolvedResidentUid ||
      String(ctx.ticket.createdBy || ctx.ticket.createdByUid || ctx.uid);
    const ownerNameForThread =
      ctx.resolvedResidentName ||
      (!ctx.roleFlags.isManagerOrAdmin ? ctx.displayName : "Flat Resident");
    const ownerRoleForThread = !ctx.roleFlags.isManagerOrAdmin
      ? normalizeFeedbackRole(ctx.roleFlags.normalizedRole)
      : "owner";

    const payload: Record<string, unknown> = {
      id: threadId,
      conversationType: "ticket",
      buildingId: ctx.buildingId,
      ticketId: ctx.ticketId,
      ticketTitle: String(ctx.ticket.title || "Repair Ticket"),
      ticketStatus: String(ctx.ticket.status || "open"),
      ticketScope: isCommon ? "common" : "flat",
      ticketCreatedAt: Number(ctx.ticket.createdAt) || now,
      flatNumber: String(ctx.ticket.flatId || (isCommon ? "COMMON" : "")).toUpperCase(),
      residentUid: ctx.resolvedResidentUid,
      residentName: ctx.resolvedResidentName,
      participantUids: ctx.participantUids,
      createdByUid: ownerUidForQuery,
      createdByName: ownerNameForThread,
      createdByRole: ownerRoleForThread,
      category: "repair_ticket",
      subject: String(ctx.ticket.title || "Repair Ticket"),
      status: "open",
      lastMessage: "",
      lastMessageAt: 0,
      lastSenderUid: "",
      lastSenderRole: "",
      unreadByAdmin: false,
      unreadByResident: false,
      readAtByUid: { [ctx.uid]: now },
      createdAt: now,
      updatedAt: now,
      serverCreatedAt: FieldValue.serverTimestamp(),
    };

    tx.set(threadRef, payload);
    return payload;
  });

  return {
    thread: mapFirestoreFeedbackThread(threadId, finalData),
    created,
  };
}

export async function appendTicketConversationMessage(params: {
  ctx: AuthorizedCallerContext;
  text: string;
  clientMessageId?: string;
}): Promise<{
  threadId: string;
  messageId: string;
  deduplicated: boolean;
  message: FeedbackMessage;
}> {
  const cleanText = String(params.text || "").trim();
  if (!cleanText || cleanText.length > MAX_FEEDBACK_MESSAGE_LENGTH) {
    throw new Error("INVALID_MESSAGE_TEXT");
  }

  const rawClientId = String(params.clientMessageId || "").trim();
  const safeMsgId = /^[A-Za-z0-9_-]{8,96}$/.test(rawClientId)
    ? rawClientId
    : `msg_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;

  const { ctx } = params;
  await ensureTicketConversationThread(ctx);

  const adminDb = getAdminDb();
  const threadId = getTicketConversationId(ctx.ticketId);
  const threadRef = adminDb.collection(FEEDBACK_THREADS_COLLECTION).doc(threadId);
  const msgRef = threadRef.collection("messages").doc(safeMsgId);

  let deduplicated = false;
  const senderRole = normalizeFeedbackRole(ctx.roleFlags.normalizedRole);

  const savedMsg = await adminDb.runTransaction(async (tx) => {
    const existingMsgSnap = await tx.get(msgRef);
    const parentSnap = await tx.get(threadRef);
    const parentData = parentSnap.exists ? parentSnap.data() || {} : {};

    if (existingMsgSnap.exists) {
      deduplicated = true;
      return (existingMsgSnap.data() || {}) as Record<string, unknown>;
    }

    const now = Date.now();
    const msgPayload: Record<string, unknown> = {
      id: safeMsgId,
      clientMessageId: safeMsgId,
      senderUid: ctx.uid,
      senderName: ctx.displayName,
      senderRole,
      text: cleanText,
      createdAt: now,
      serverCreatedAt: FieldValue.serverTimestamp(),
    };

    tx.set(msgRef, msgPayload);

    const nextStatus =
      !ctx.roleFlags.isManagerOrAdmin && parentData.status === "resolved"
        ? "open"
        : String(parentData.status || "open");

    tx.set(
      threadRef,
      {
        status: nextStatus,
        ticketStatus: String(ctx.ticket.status || parentData.ticketStatus || "open"),
        ticketTitle: String(ctx.ticket.title || parentData.ticketTitle || "Repair Ticket"),
        lastMessage: cleanText.slice(0, 180),
        lastMessageAt: now,
        lastSenderUid: ctx.uid,
        lastSenderRole: senderRole,
        unreadByAdmin: !ctx.roleFlags.isManagerOrAdmin,
        unreadByResident: ctx.roleFlags.isManagerOrAdmin,
        readAtByUid: {
          ...((parentData.readAtByUid as Record<string, number>) || {}),
          [ctx.uid]: now,
        },
        updatedAt: now,
      },
      { merge: true }
    );

    return msgPayload;
  });

  return {
    threadId,
    messageId: safeMsgId,
    deduplicated,
    message: mapFirestoreFeedbackMessage(safeMsgId, savedMsg, threadId),
  };
}

export async function markTicketConversationRead(
  ctx: AuthorizedCallerContext
): Promise<{ threadId: string; readAt: number }> {
  const adminDb = getAdminDb();
  const threadId = getTicketConversationId(ctx.ticketId);
  const threadRef = adminDb.collection(FEEDBACK_THREADS_COLLECTION).doc(threadId);
  const snap = await threadRef.get();
  const now = Date.now();
  if (!snap.exists) {
    return { threadId, readAt: now };
  }

  const updatePayload: Record<string, unknown> = {
    [`readAtByUid.${ctx.uid}`]: now,
    updatedAt: now,
  };

  if (!ctx.roleFlags.isManagerOrAdmin) {
    updatePayload.unreadByResident = false;
  }

  await threadRef.update(updatePayload);
  return { threadId, readAt: now };
}
