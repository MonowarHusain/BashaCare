import { FlatMembershipLike, getAssignedFlats, getRoleFlags } from "@/lib/rbac";
import type {
  FeedbackCategory,
  FeedbackConversationType,
  FeedbackMessage,
  FeedbackRole,
  FeedbackThread,
  FeedbackThreadStatus,
} from "@/types/feedback";

export const TICKET_THREAD_ID_PREFIX = "ticket_";
export const MAX_FEEDBACK_MESSAGE_LENGTH = 2000;
export const DEFAULT_CHAT_PAGE_SIZE = 50;

export function getTicketConversationId(ticketId: string): string {
  const clean = String(ticketId || "").trim();
  return clean ? `${TICKET_THREAD_ID_PREFIX}${clean}` : "";
}

export function normalizeFeedbackRole(role?: string | null): FeedbackRole {
  const clean = String(role || "").trim().toLowerCase();
  if (
    clean === "admin" ||
    clean === "manager" ||
    clean === "owner" ||
    clean === "tenant"
  ) {
    return clean;
  }
  return "tenant";
}

function toEpochMs(raw: unknown): number {
  if (typeof raw === "number" && Number.isFinite(raw)) return raw;
  if (raw && typeof raw === "object") {
    const maybe = raw as { toMillis?: () => number; seconds?: number };
    if (typeof maybe.toMillis === "function") return maybe.toMillis();
    if (typeof maybe.seconds === "number") return maybe.seconds * 1000;
  }
  return 0;
}

export function mapFirestoreFeedbackThread(
  docId: string,
  data: Record<string, unknown>
): FeedbackThread {
  const ticketId =
    typeof data.ticketId === "string" && data.ticketId.trim()
      ? data.ticketId.trim()
      : docId.startsWith(TICKET_THREAD_ID_PREFIX)
      ? docId.slice(TICKET_THREAD_ID_PREFIX.length)
      : null;

  const conversationType: FeedbackConversationType =
    data.conversationType === "ticket" || Boolean(ticketId) ? "ticket" : "general";

  const rawReadMap =
    data.readAtByUid && typeof data.readAtByUid === "object"
      ? (data.readAtByUid as Record<string, unknown>)
      : undefined;

  const readAtByUid: Record<string, number> | undefined = rawReadMap
    ? Object.fromEntries(
        Object.entries(rawReadMap)
          .map(([k, v]) => [k, toEpochMs(v)] as const)
          .filter(([, v]) => v > 0)
      )
    : undefined;

  const participants = Array.isArray(data.participantUids)
    ? data.participantUids.map((u) => String(u || "").trim()).filter(Boolean)
    : undefined;

  const rawScope = String(data.ticketScope || "").trim().toLowerCase();
  const ticketScope =
    rawScope === "common" ? "common" : rawScope === "flat" ? "flat" : null;

  return {
    id: String(data.id || docId),
    buildingId: String(data.buildingId || ""),
    conversationType,
    ticketId,
    ticketTitle:
      typeof data.ticketTitle === "string" ? data.ticketTitle : null,
    ticketStatus:
      typeof data.ticketStatus === "string" ? data.ticketStatus : null,
    ticketScope,
    ticketCreatedAt:
      data.ticketCreatedAt != null ? toEpochMs(data.ticketCreatedAt) : null,
    flatNumber: String(data.flatNumber || ""),
    residentUid:
      typeof data.residentUid === "string" && data.residentUid.trim()
        ? data.residentUid.trim()
        : null,
    residentName:
      typeof data.residentName === "string" && data.residentName.trim()
        ? data.residentName.trim()
        : null,
    participantUids: participants,
    createdByUid: String(data.createdByUid || ""),
    createdByName: String(data.createdByName || "Resident"),
    createdByRole: normalizeFeedbackRole(String(data.createdByRole || "tenant")),
    category: (data.category as FeedbackCategory) || "general",
    subject: String(data.subject || data.ticketTitle || ""),
    status: (data.status as FeedbackThreadStatus) || "open",
    lastMessage: String(data.lastMessage || ""),
    lastMessageAt: toEpochMs(data.lastMessageAt || data.createdAt),
    lastSenderUid:
      typeof data.lastSenderUid === "string" ? data.lastSenderUid : undefined,
    lastSenderRole: String(data.lastSenderRole || ""),
    unreadByAdmin: Boolean(data.unreadByAdmin),
    unreadByResident: Boolean(data.unreadByResident),
    readAtByUid,
    createdAt: toEpochMs(data.createdAt),
    updatedAt: toEpochMs(data.updatedAt),
  };
}

export function mapFirestoreFeedbackMessage(
  docId: string,
  data: Record<string, unknown>,
  threadId?: string
): FeedbackMessage {
  return {
    id: String(data.id || docId),
    clientMessageId:
      typeof data.clientMessageId === "string" ? data.clientMessageId : docId,
    threadId,
    senderUid: String(data.senderUid || ""),
    senderName: String(data.senderName || "User"),
    senderRole: String(data.senderRole || ""),
    text: String(data.text || ""),
    createdAt: toEpochMs(data.createdAt || data.serverCreatedAt),
    localStatus: "sent",
  };
}

export interface TicketConversationAccessInput {
  callerUid: string;
  membership:
    | (FlatMembershipLike & {
        status?: string;
        role?: string;
        isFoundingOwner?: boolean;
        tenantMoveInDate?: number;
      })
    | null
    | undefined;
  tenantMoveInDateOverride?: number;
  ticket: {
    buildingId: string;
    flatId?: string | null;
    scope?: string | null;
    createdBy?: string | null;
    createdAt?: number | null;
  };
  threadResidentUid?: string | null;
  threadParticipantUids?: readonly string[] | null;
}

/**
 * Verifies whether `callerUid` is authorized to view, initialize, or message inside
 * a repair ticket's private conversation thread:
 * - Approved building Managers and Admins are always authorized.
 * - Common-area tickets: strictly limited to the ticket creator / designated resident + management
 *   (NEVER exposed to other residents merely because common tickets appear on everyone's list).
 * - Flat tickets: authorized for the creator, assigned flat Owner, or assigned Tenant whose
 *   move-in cutoff precedes or equals `ticket.createdAt`.
 */
export function canAccessTicketConversation(
  input: TicketConversationAccessInput
): { allowed: true } | { allowed: false; code: string; reason: string } {
  const status = String(input.membership?.status || "").trim().toLowerCase();
  if (!input.membership || status !== "approved") {
    return {
      allowed: false,
      code: "FORBIDDEN_NOT_APPROVED",
      reason: "Only approved building members may access repair conversations.",
    };
  }

  const { isManagerOrAdmin, isTenant, isOwner } = getRoleFlags(
    input.membership.role,
    input.membership.isFoundingOwner
  );

  if (isManagerOrAdmin) {
    return { allowed: true };
  }

  const callerUid = String(input.callerUid || "").trim();
  const ticketFlatUpper = String(input.ticket.flatId || "").trim().toUpperCase();
  const isCommon =
    String(input.ticket.scope || "").trim().toLowerCase() === "common" ||
    ticketFlatUpper === "COMMON" ||
    ticketFlatUpper === "COMMON AREA";

  const isCreatorOrExplicitParticipant =
    (callerUid && callerUid === String(input.ticket.createdBy || "").trim()) ||
    (callerUid && callerUid === String(input.threadResidentUid || "").trim()) ||
    Boolean(
      callerUid &&
        input.threadParticipantUids?.some((u) => String(u).trim() === callerUid)
    );

  if (isCommon) {
    if (isCreatorOrExplicitParticipant) {
      return { allowed: true };
    }
    return {
      allowed: false,
      code: "FORBIDDEN_COMMON_CONVERSATION",
      reason:
        "Common-area repair conversations are private between the ticket raiser and building management.",
    };
  }

  const assignedFlats = getAssignedFlats(input.membership).map((f) =>
    f.trim().toUpperCase()
  );
  const ownsOrRentsFlat = Boolean(
    ticketFlatUpper && assignedFlats.includes(ticketFlatUpper)
  );

  if (ticketFlatUpper ? !ownsOrRentsFlat : !isCreatorOrExplicitParticipant) {
    return {
      allowed: false,
      code: "FORBIDDEN_CROSS_FLAT_CONVERSATION",
      reason:
        "You can only participate in repair conversations for your own flat.",
    };
  }

  if (isTenant && !isOwner) {
    const moveInMs = Math.max(
      Number(input.membership.tenantMoveInDate) || 0,
      Number(input.tenantMoveInDateOverride) || 0
    );
    const tkCreatedAt = Number(input.ticket.createdAt) || 0;
    if (moveInMs > 0 && tkCreatedAt < moveInMs) {
      return {
        allowed: false,
        code: "FORBIDDEN_PRE_MOVE_IN",
        reason:
          "Tenants cannot access repair conversations created before their move-in date.",
      };
    }
  }

  return { allowed: true };
}

/**
 * Evaluates per-user unread status cleanly without allowing one manager's read action
 * to falsely clear an Admin's or co-manager's unread badge.
 */
export function isFeedbackThreadUnreadForUser(
  thread: Pick<
    FeedbackThread,
    | "lastMessageAt"
    | "lastSenderUid"
    | "lastSenderRole"
    | "unreadByAdmin"
    | "unreadByResident"
    | "readAtByUid"
    | "conversationType"
  >,
  uid: string,
  isManagerOrAdmin: boolean
): boolean {
  const lastAt = Number(thread.lastMessageAt) || 0;
  if (lastAt <= 0) return false;
  if (thread.lastSenderUid && uid && thread.lastSenderUid === uid) {
    return false;
  }

  const lastRole = String(thread.lastSenderRole || "").toLowerCase();
  const senderIsMgmt = lastRole === "admin" || lastRole === "manager";

  // Same-side senders do not mark peer management or same resident unread unless role differs
  if (isManagerOrAdmin && senderIsMgmt && !thread.readAtByUid?.[uid]) {
    return false;
  }
  if (!isManagerOrAdmin && !senderIsMgmt && thread.lastSenderUid === uid) {
    return false;
  }

  const myReadAt = uid ? Number(thread.readAtByUid?.[uid] || 0) : 0;
  if (myReadAt > 0) {
    return lastAt > myReadAt;
  }

  if (isManagerOrAdmin) {
    // New ticket/feedback messages from a resident remain unread per management user until that user reads
    if (thread.lastSenderUid && !senderIsMgmt) {
      return true;
    }
    return Boolean(thread.unreadByAdmin);
  }

  return Boolean(thread.unreadByResident);
}
