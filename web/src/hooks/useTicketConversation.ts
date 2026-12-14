"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { db } from "@/lib/firebase";
import { useAuth } from "@/context/AuthContext";
import {
  DEFAULT_CHAT_PAGE_SIZE,
  getTicketConversationId,
  normalizeFeedbackRole,
} from "@/lib/ticketConversationPolicy";
import {
  createClientMessageId,
  ensureTicketConversation,
  markTicketThreadRead,
  mergeMessagesWithOptimistic,
  sendTicketMessage,
  subscribeConversationMessages,
  subscribeTicketConversationThread,
} from "@/lib/ticketConversationClient";
import type { FeedbackMessage, FeedbackThread } from "@/types/feedback";

export interface UseTicketConversationOptions {
  ticketId: string | null;
  enabled?: boolean;
  isOpen?: boolean;
  pageSize?: number;
}

export function useTicketConversation(options: UseTicketConversationOptions) {
  const { user, profile, activeMembership } = useAuth();
  const {
    ticketId,
    enabled = true,
    isOpen = false,
    pageSize: initialPageSize = DEFAULT_CHAT_PAGE_SIZE,
  } = options;

  const cleanTicketId = ticketId?.trim() || "";
  const threadId = cleanTicketId ? getTicketConversationId(cleanTicketId) : "";

  const [thread, setThread] = useState<FeedbackThread | null>(null);
  const [serverMessages, setServerMessages] = useState<FeedbackMessage[]>([]);
  const [localMessages, setLocalMessages] = useState<FeedbackMessage[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [loadingOlder, setLoadingOlder] = useState<boolean>(false);
  const [hasMore, setHasMore] = useState<boolean>(false);
  const [pageSize, setPageSize] = useState<number>(initialPageSize);
  const [error, setError] = useState<string | null>(null);
  const [ensuring, setEnsuring] = useState<boolean>(false);

  const lastMarkedAtRef = useRef<number>(0);

  // Reset per-ticket local state cleanly whenever the active ticket changes
  useEffect(() => {
    setThread(null);
    setServerMessages([]);
    setLocalMessages([]);
    setPageSize(initialPageSize);
    setHasMore(false);
    setError(null);
    lastMarkedAtRef.current = 0;
  }, [cleanTicketId, user?.uid, initialPageSize]);

  // Subscribe to thread header metadata when ticket is selected
  useEffect(() => {
    if (!enabled || !cleanTicketId || !user?.uid) {
      setLoading(false);
      return;
    }

    setLoading(true);
    const unsub = subscribeTicketConversationThread({
      db,
      ticketId: cleanTicketId,
      onThread: (nextThread) => {
        setThread(nextThread);
        setLoading(false);
      },
      onError: (err) => {
        setError(err.message);
        setLoading(false);
      },
    });

    return () => unsub();
  }, [enabled, cleanTicketId, user?.uid]);

  const threadExists = Boolean(thread);

  // Subscribe to paginated message stream only after parent thread exists (prevents PERMISSION_DENIED on uncreated threads)
  useEffect(() => {
    if (!enabled || !isOpen || !threadId || !user?.uid || !threadExists) {
      return;
    }

    const unsub = subscribeConversationMessages({
      db,
      threadId,
      pageSize,
      onMessages: (msgs) => {
        setServerMessages(msgs);
        setLoadingOlder(false);
      },
      onHasMore: (more) => setHasMore(more),
      onError: (err) => {
        setError(err.message);
        setLoadingOlder(false);
      },
    });

    return () => unsub();
  }, [enabled, isOpen, threadId, pageSize, user?.uid, threadExists]);

  // Automatically record per-user read timestamp when conversation is open
  useEffect(() => {
    if (!enabled || !isOpen || !cleanTicketId || !thread || !user) return;
    const latestAt = thread.lastMessageAt || thread.createdAt || 0;
    const myReadAt = thread.readAtByUid?.[user.uid] || 0;
    if (latestAt <= myReadAt) return;
    if (lastMarkedAtRef.current >= latestAt) return;

    lastMarkedAtRef.current = latestAt;
    let cancelled = false;

    user
      .getIdToken()
      .then((token) => markTicketThreadRead(token, cleanTicketId))
      .catch(() => {
        if (!cancelled) {
          lastMarkedAtRef.current = 0;
        }
      });

    return () => {
      cancelled = true;
    };
  }, [enabled, isOpen, cleanTicketId, thread, user]);

  const ensureThread = useCallback(async () => {
    if (!cleanTicketId || !user) return null;
    setEnsuring(true);
    setError(null);
    try {
      const token = await user.getIdToken();
      const result = await ensureTicketConversation(token, cleanTicketId);
      setThread(result.thread);
      return result.thread;
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Failed to initialize conversation.";
      setError(msg);
      throw err;
    } finally {
      setEnsuring(false);
    }
  }, [cleanTicketId, user]);

  const performSend = useCallback(
    async (text: string, clientMessageId: string) => {
      if (!cleanTicketId || !user) {
        throw new Error("Sign in required to send messages.");
      }

      const senderRole = normalizeFeedbackRole(
        activeMembership?.isFoundingOwner ? "admin" : activeMembership?.role
      );
      const senderName =
        profile?.fullName ||
        profile?.username ||
        user.email ||
        "User";

      const optimistic: FeedbackMessage = {
        id: clientMessageId,
        clientMessageId,
        threadId,
        senderUid: user.uid,
        senderName,
        senderRole,
        text: text.trim(),
        createdAt: Date.now(),
        localStatus: "sending",
      };

      setLocalMessages((prev) => {
        const filtered = prev.filter(
          (m) => (m.clientMessageId || m.id) !== clientMessageId
        );
        return [...filtered, optimistic];
      });
      setError(null);

      try {
        const token = await user.getIdToken();
        const result = await sendTicketMessage({
          idToken: token,
          ticketId: cleanTicketId,
          text,
          clientMessageId,
        });
        setLocalMessages((prev) =>
          prev.map((m) =>
            (m.clientMessageId || m.id) === clientMessageId
              ? { ...m, localStatus: "sent", createdAt: result.message.createdAt || m.createdAt }
              : m
          )
        );
        return result;
      } catch (err) {
        const errMsg =
          err instanceof Error ? err.message : "Failed to send message.";
        setLocalMessages((prev) =>
          prev.map((m) =>
            (m.clientMessageId || m.id) === clientMessageId
              ? { ...m, localStatus: "failed" }
              : m
          )
        );
        setError(errMsg);
        throw err;
      }
    },
    [cleanTicketId, user, activeMembership, profile, threadId]
  );

  const sendMessage = useCallback(
    async (rawText: string) => {
      const clean = rawText.trim();
      if (!clean) return null;
      const clientMessageId = createClientMessageId();
      return performSend(clean, clientMessageId);
    },
    [performSend]
  );

  const retryMessage = useCallback(
    async (failedMessage: FeedbackMessage) => {
      const key = failedMessage.clientMessageId || failedMessage.id;
      return performSend(failedMessage.text, key);
    },
    [performSend]
  );

  const loadOlderMessages = useCallback(() => {
    if (!hasMore || loadingOlder) return;
    setLoadingOlder(true);
    setPageSize((prev) => Math.min(200, prev + DEFAULT_CHAT_PAGE_SIZE));
  }, [hasMore, loadingOlder]);

  const messages = useMemo(
    () => mergeMessagesWithOptimistic(serverMessages, localMessages),
    [serverMessages, localMessages]
  );

  return {
    threadId,
    thread,
    messages,
    loading,
    ensuring,
    loadingOlder,
    hasMore,
    error,
    ensureThread,
    sendMessage,
    retryMessage,
    loadOlderMessages,
  };
}
