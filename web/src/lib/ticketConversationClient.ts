import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  updateDoc,
  where,
  type Firestore,
} from "firebase/firestore";
import { getAssignedFlats, getRoleFlags } from "@/lib/rbac";
import {
  DEFAULT_CHAT_PAGE_SIZE,
  getTicketConversationId,
  mapFirestoreFeedbackMessage,
  mapFirestoreFeedbackThread,
  MAX_FEEDBACK_MESSAGE_LENGTH,
} from "@/lib/ticketConversationPolicy";
import type {
  FeedbackMessage,
  FeedbackThread,
  FeedbackThreadStatus,
} from "@/types/feedback";

export interface ScopedThreadMembershipFilter {
  role?: string;
  isFoundingOwner?: boolean;
  flatId?: string;
  flatIds?: string[];
  tenantMoveInDate?: number;
}

export function createClientMessageId(): string {
  const rand =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID().replace(/-/g, "").slice(0, 14)
      : Math.random().toString(36).slice(2, 12);
  return `msg_${Date.now()}_${rand}`;
}

function shouldKeepResidentThread(
  thread: FeedbackThread,
  uid: string,
  membership?: ScopedThreadMembershipFilter | null
): boolean {
  if (thread.conversationType !== "ticket") {
    return thread.createdByUid === uid;
  }

  if (!membership) {
    return (
      thread.createdByUid === uid ||
      thread.residentUid === uid ||
      Boolean(thread.participantUids?.includes(uid))
    );
  }

  const { isManagerOrAdmin, isTenant, isOwner } = getRoleFlags(
    membership.role,
    membership.isFoundingOwner
  );
  if (isManagerOrAdmin) return true;

  const isCommon =
    thread.ticketScope === "common" ||
    thread.flatNumber.trim().toUpperCase() === "COMMON";

  if (isCommon) {
    return (
      thread.createdByUid === uid ||
      thread.residentUid === uid ||
      Boolean(thread.participantUids?.includes(uid))
    );
  }

  const assigned = getAssignedFlats(membership).map((f) =>
    f.trim().toUpperCase()
  );
  const threadFlat = thread.flatNumber.trim().toUpperCase();
  const flatMatch = Boolean(threadFlat && assigned.includes(threadFlat));

  if (!flatMatch) return false;

  if (isTenant && !isOwner) {
    const moveIn = Number(membership.tenantMoveInDate) || 0;
    const created = Number(thread.ticketCreatedAt) || 0;
    if (moveIn > 0 && created > 0 && created < moveIn) {
      return false;
    }
  }

  return true;
}

export function subscribeScopedFeedbackThreads(params: {
  db: Firestore;
  buildingId: string;
  uid: string;
  isManagerOrAdmin: boolean;
  membership?: ScopedThreadMembershipFilter | null;
  onThreads: (threads: FeedbackThread[]) => void;
  onError?: (error: Error) => void;
}): () => void {
  const { db, buildingId, uid, isManagerOrAdmin, membership, onThreads, onError } =
    params;

  if (!buildingId || !uid) {
    onThreads([]);
    return () => {};
  }

  if (isManagerOrAdmin) {
    const q = query(
      collection(db, "feedback_threads"),
      where("buildingId", "==", buildingId)
    );
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) =>
            mapFirestoreFeedbackThread(d.id, d.data() as Record<string, unknown>)
          )
          .sort(
            (a, b) =>
              (b.lastMessageAt || b.createdAt) - (a.lastMessageAt || a.createdAt)
          );
        onThreads(list);
      },
      (err) => {
        onError?.(err);
      }
    );
  }

  const createdMap = new Map<string, FeedbackThread>();
  const participantMap = new Map<string, FeedbackThread>();

  const emitMerged = () => {
    const merged = new Map<string, FeedbackThread>();
    createdMap.forEach((thread, id) => {
      if (shouldKeepResidentThread(thread, uid, membership)) {
        merged.set(id, thread);
      }
    });
    participantMap.forEach((thread, id) => {
      if (shouldKeepResidentThread(thread, uid, membership)) {
        merged.set(id, thread);
      }
    });
    const sorted = Array.from(merged.values()).sort(
      (a, b) =>
        (b.lastMessageAt || b.createdAt) - (a.lastMessageAt || a.createdAt)
    );
    onThreads(sorted);
  };

  const qCreated = query(
    collection(db, "feedback_threads"),
    where("buildingId", "==", buildingId),
    where("createdByUid", "==", uid)
  );
  const qParticipants = query(
    collection(db, "feedback_threads"),
    where("buildingId", "==", buildingId),
    where("participantUids", "array-contains", uid)
  );

  const unsubCreated = onSnapshot(
    qCreated,
    (snap) => {
      createdMap.clear();
      snap.forEach((d) => {
        createdMap.set(
          d.id,
          mapFirestoreFeedbackThread(d.id, d.data() as Record<string, unknown>)
        );
      });
      emitMerged();
    },
    (err) => {
      onError?.(err);
    }
  );

  const unsubParticipants = onSnapshot(
    qParticipants,
    (snap) => {
      participantMap.clear();
      snap.forEach((d) => {
        participantMap.set(
          d.id,
          mapFirestoreFeedbackThread(d.id, d.data() as Record<string, unknown>)
        );
      });
      emitMerged();
    },
    () => {
      // Keep createdByUid stream active even if participantUids query hits rules mismatch
      emitMerged();
    }
  );

  return () => {
    unsubCreated();
    unsubParticipants();
  };
}

export function subscribeTicketConversationThread(params: {
  db: Firestore;
  ticketId: string;
  onThread: (thread: FeedbackThread | null) => void;
  onError?: (error: Error) => void;
}): () => void {
  const threadId = getTicketConversationId(params.ticketId);
  if (!threadId) {
    params.onThread(null);
    return () => {};
  }

  return onSnapshot(
    doc(params.db, "feedback_threads", threadId),
    (snap) => {
      if (!snap.exists()) {
        params.onThread(null);
        return;
      }
      params.onThread(
        mapFirestoreFeedbackThread(
          snap.id,
          snap.data() as Record<string, unknown>
        )
      );
    },
    (err) => {
      params.onError?.(err);
    }
  );
}

export function subscribeConversationMessages(params: {
  db: Firestore;
  threadId: string;
  pageSize?: number;
  onMessages: (messages: FeedbackMessage[]) => void;
  onHasMore?: (hasMore: boolean) => void;
  onError?: (error: Error) => void;
}): () => void {
  const { db, threadId, onMessages, onHasMore, onError } = params;
  const effectivePageSize = Math.max(
    10,
    Math.min(200, params.pageSize ?? DEFAULT_CHAT_PAGE_SIZE)
  );

  if (!threadId) {
    onMessages([]);
    onHasMore?.(false);
    return () => {};
  }

  const q = query(
    collection(db, "feedback_threads", threadId, "messages"),
    orderBy("createdAt", "desc"),
    limit(effectivePageSize + 1)
  );

  return onSnapshot(
    q,
    (snap) => {
      const hasMore = snap.docs.length > effectivePageSize;
      const sliced = hasMore ? snap.docs.slice(0, effectivePageSize) : snap.docs;
      const chronological = sliced
        .map((d) =>
          mapFirestoreFeedbackMessage(
            d.id,
            d.data() as Record<string, unknown>,
            threadId
          )
        )
        .reverse();
      onHasMore?.(hasMore);
      onMessages(chronological);
    },
    (err) => {
      onError?.(err);
    }
  );
}

export function mergeMessagesWithOptimistic(
  serverMessages: FeedbackMessage[],
  localMessages: FeedbackMessage[]
): FeedbackMessage[] {
  const serverKeys = new Set<string>();
  for (const m of serverMessages) {
    serverKeys.add(m.id);
    if (m.clientMessageId) serverKeys.add(m.clientMessageId);
  }

  const pendingOrFailed = localMessages.filter((local) => {
    const key = local.clientMessageId || local.id;
    return !serverKeys.has(key) && !serverKeys.has(local.id);
  });

  return [...serverMessages, ...pendingOrFailed].sort(
    (a, b) => a.createdAt - b.createdAt
  );
}

export async function ensureTicketConversation(
  idToken: string,
  ticketId: string
): Promise<{ thread: FeedbackThread; created: boolean }> {
  const res = await fetch("/api/tickets/conversation", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ ticketId }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || data.code || `HTTP ${res.status}`);
  }
  return data as { thread: FeedbackThread; created: boolean };
}

export async function sendTicketMessage(params: {
  idToken: string;
  ticketId: string;
  text: string;
  clientMessageId?: string;
}): Promise<{
  threadId: string;
  messageId: string;
  deduplicated: boolean;
  message: FeedbackMessage;
}> {
  const cleanText = params.text.trim();
  if (!cleanText || cleanText.length > MAX_FEEDBACK_MESSAGE_LENGTH) {
    throw new Error(
      `Message must be between 1 and ${MAX_FEEDBACK_MESSAGE_LENGTH} characters.`
    );
  }

  const clientMessageId = params.clientMessageId || createClientMessageId();
  const res = await fetch("/api/tickets/conversation/message", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${params.idToken}`,
    },
    body: JSON.stringify({
      ticketId: params.ticketId,
      text: cleanText,
      clientMessageId,
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || data.code || `HTTP ${res.status}`);
  }
  return data as {
    threadId: string;
    messageId: string;
    deduplicated: boolean;
    message: FeedbackMessage;
  };
}

export async function markTicketThreadRead(
  idToken: string,
  ticketId: string
): Promise<{ threadId: string; readAt: number }> {
  const res = await fetch("/api/tickets/conversation/read", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ ticketId }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || data.code || `HTTP ${res.status}`);
  }
  return data as { threadId: string; readAt: number };
}

export async function markGeneralThreadRead(params: {
  db: Firestore;
  threadId: string;
  uid: string;
  isManagerOrAdmin: boolean;
}): Promise<void> {
  const now = Date.now();
  const payload: Record<string, unknown> = {
    [`readAtByUid.${params.uid}`]: now,
    updatedAt: now,
  };
  if (params.isManagerOrAdmin) {
    payload.unreadByAdmin = false;
  } else {
    payload.unreadByResident = false;
  }
  await updateDoc(doc(params.db, "feedback_threads", params.threadId), payload);
}

export async function updateThreadResolutionStatus(params: {
  db: Firestore;
  threadId: string;
  status: FeedbackThreadStatus;
}): Promise<void> {
  // Only updates the conversation thread metadata; repair ticket status/isLocked stay immutable.
  await updateDoc(doc(params.db, "feedback_threads", params.threadId), {
    status: params.status,
    updatedAt: Date.now(),
  });
}
