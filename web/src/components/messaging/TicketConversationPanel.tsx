"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowUp,
  Check,
  Clock,
  Loader2,
  MessageCircle,
  RefreshCw,
  Send,
} from "lucide-react";
import type { Language } from "@/lib/i18n";
import { toLocaleDigits } from "@/lib/formatters";
import { MAX_FEEDBACK_MESSAGE_LENGTH } from "@/lib/ticketConversationPolicy";
import { getTicketConversationCopy } from "@/lib/ticketConversationCopy";
import type { FeedbackMessage } from "@/types/feedback";

export interface TicketConversationPanelProps {
  messages: FeedbackMessage[];
  currentUid: string;
  lang: Language;
  easyMode?: boolean;
  loading?: boolean;
  loadingOlder?: boolean;
  hasMore?: boolean;
  error?: string | null;
  emptyHint?: string;
  prefillText?: string;
  focusNonce?: number;
  maxHeightClass?: string;
  onSend: (text: string) => Promise<unknown>;
  onRetry?: (message: FeedbackMessage) => Promise<unknown>;
  onLoadOlder?: () => void;
}

function getDayBucketKey(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

function formatDayLabel(ms: number, lang: Language): string {
  const copy = getTicketConversationCopy(lang);
  const target = new Date(ms);
  const now = new Date();
  const todayStart = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  ).getTime();
  const targetStart = new Date(
    target.getFullYear(),
    target.getMonth(),
    target.getDate()
  ).getTime();
  const diffDays = Math.round((todayStart - targetStart) / 86_400_000);
  if (diffDays === 0) return copy.todayLabel;
  if (diffDays === 1) return copy.yesterdayLabel;
  const formatted = new Intl.DateTimeFormat(lang === "bn" ? "bn-BD" : "en-US", {
    day: "numeric",
    month: "short",
    year: target.getFullYear() !== now.getFullYear() ? "numeric" : undefined,
  }).format(target);
  return toLocaleDigits(formatted, lang);
}

function formatMessageTime(ms: number, lang: Language): string {
  if (!ms) return "";
  const formatted = new Intl.DateTimeFormat(lang === "bn" ? "bn-BD" : "en-US", {
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(ms));
  return toLocaleDigits(formatted, lang);
}

export default function TicketConversationPanel({
  messages,
  currentUid,
  lang,
  easyMode = false,
  loading = false,
  loadingOlder = false,
  hasMore = false,
  error = null,
  emptyHint,
  prefillText,
  focusNonce = 0,
  maxHeightClass = "max-h-[340px]",
  onSend,
  onRetry,
  onLoadOlder,
}: TicketConversationPanelProps) {
  const copy = useMemo(() => getTicketConversationCopy(lang), [lang]);
  const [draft, setDraft] = useState(prefillText || "");
  const [submitting, setSubmitting] = useState(false);
  const composerRef = useRef<HTMLTextAreaElement | null>(null);
  const bottomAnchorRef = useRef<HTMLDivElement | null>(null);
  const prevCountRef = useRef<number>(0);
  const appliedFocusNonceRef = useRef<number>(0);

  useEffect(() => {
    if (focusNonce > 0 && focusNonce !== appliedFocusNonceRef.current) {
      appliedFocusNonceRef.current = focusNonce;
      if (prefillText) {
        setDraft((prev) => (prev.trim() ? prev : prefillText));
      }
      composerRef.current?.focus();
    }
  }, [prefillText, focusNonce]);

  useEffect(() => {
    if (messages.length > prevCountRef.current) {
      bottomAnchorRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }
    prevCountRef.current = messages.length;
  }, [messages.length]);

  const groupedItems = useMemo(() => {
    const out: Array<
      | { kind: "day"; key: string; label: string }
      | { kind: "message"; key: string; message: FeedbackMessage }
    > = [];
    let lastDayKey = "";

    for (const msg of messages) {
      const ts = msg.createdAt || Date.now();
      const dayKey = getDayBucketKey(ts);
      if (dayKey !== lastDayKey) {
        out.push({
          kind: "day",
          key: `day_${dayKey}`,
          label: formatDayLabel(ts, lang),
        });
        lastDayKey = dayKey;
      }
      out.push({
        kind: "message",
        key: msg.clientMessageId || msg.id,
        message: msg,
      });
    }
    return out;
  }, [messages, lang]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = draft.trim();
    if (!clean || submitting) return;
    setSubmitting(true);
    setDraft("");
    try {
      await onSend(clean);
    } catch {
      // Failed message stays visible inside the timeline with a Retry button
    } finally {
      setSubmitting(false);
      composerRef.current?.focus();
    }
  };

  return (
    <div className="flex flex-col rounded-2xl border border-outline-variant bg-background overflow-hidden">
      {/* Scrollable Message Timeline */}
      <div
        role="log"
        aria-live="polite"
        aria-label={copy.repairConversationTitle}
        className={`flex-1 ${maxHeightClass} overflow-y-auto px-3.5 py-3.5 sm:px-4 sm:py-4 space-y-3`}
      >
        {hasMore && onLoadOlder && (
          <div className="flex justify-center pb-1">
            <button
              type="button"
              disabled={loadingOlder}
              onClick={onLoadOlder}
              className="min-h-[40px] px-3.5 py-1.5 rounded-pill border border-outline-variant bg-surface-container-lowest hover:bg-secondary-container text-xs font-semibold text-on-surface inline-flex items-center gap-1.5 transition-colors disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
            >
              {loadingOlder ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <ArrowUp className="w-3.5 h-3.5" />
              )}
              <span>{copy.loadEarlierCta}</span>
            </button>
          </div>
        )}

        {loading && messages.length === 0 ? (
          <div className="space-y-3 py-4" aria-busy="true">
            <div className="w-3/4 h-14 rounded-2xl bg-surface-container-low border border-outline-variant animate-pulse" />
            <div className="ml-auto w-2/3 h-14 rounded-2xl bg-secondary-container/70 animate-pulse" />
            <div className="w-1/2 h-12 rounded-2xl bg-surface-container-low border border-outline-variant animate-pulse" />
          </div>
        ) : messages.length === 0 ? (
          <div className="py-6 px-4 text-center space-y-2.5">
            <div className="w-11 h-11 rounded-full bg-secondary-container text-primary mx-auto flex items-center justify-center">
              <MessageCircle className="w-5 h-5" />
            </div>
            <p className="text-sm font-semibold text-on-surface">
              {copy.noMessagesYet}
            </p>
            <p className="text-xs text-on-surface-variant max-w-sm mx-auto leading-relaxed">
              {emptyHint || copy.emptyTicketChatHint}
            </p>
          </div>
        ) : (
          groupedItems.map((item) => {
            if (item.kind === "day") {
              return (
                <div key={item.key} className="flex justify-center py-1">
                  <span className="px-3 py-0.5 rounded-pill bg-surface-container-low border border-outline-variant text-[11px] font-medium text-on-surface-variant">
                    {item.label}
                  </span>
                </div>
              );
            }

            const msg = item.message;
            const isMine = msg.senderUid === currentUid;
            const isSending = msg.localStatus === "sending";
            const isFailed = msg.localStatus === "failed";
            const roleText = copy.roleLabel(msg.senderRole);

            return (
              <div
                key={item.key}
                className={`flex flex-col ${isMine ? "items-end" : "items-start"}`}
              >
                <div
                  className={`max-w-[88%] sm:max-w-[82%] px-3.5 py-2.5 rounded-2xl space-y-1.5 ${
                    isMine
                      ? isFailed
                        ? "bg-danger-container text-on-danger-container border border-danger/35 rounded-tr-md"
                        : "bg-primary text-on-primary rounded-tr-md"
                      : "bg-surface-container-lowest text-on-surface border border-outline-variant rounded-tl-md shadow-xs"
                  }`}
                >
                  {!isMine && (
                    <div className="text-[11px] font-bold opacity-85 flex items-center gap-1.5 flex-wrap">
                      <span>{roleText}</span>
                      {msg.senderName && (
                        <>
                          <span aria-hidden="true">•</span>
                          <span className="font-medium truncate max-w-[180px]">
                            {msg.senderName}
                          </span>
                        </>
                      )}
                    </div>
                  )}

                  <p
                    className={`${
                      easyMode ? "text-base" : "text-sm"
                    } leading-relaxed whitespace-pre-wrap break-words`}
                  >
                    {msg.text}
                  </p>

                  <div
                    className={`flex items-center justify-end gap-2 ${
                      easyMode ? "text-xs" : "text-[11px]"
                    } tabular-nums ${
                      isMine
                        ? isFailed
                          ? "text-on-danger-container"
                          : "opacity-90"
                        : "text-on-surface-variant"
                    }`}
                  >
                    <span>{formatMessageTime(msg.createdAt, lang)}</span>
                    {isMine && (
                      <span className="inline-flex items-center gap-1 font-medium">
                        {isSending ? (
                          <>
                            <Clock className="w-3 h-3" />
                            <span>{copy.sendingLabel}</span>
                          </>
                        ) : isFailed ? (
                          <>
                            <AlertCircle className="w-3 h-3" />
                            <span>{copy.failedLabel}</span>
                          </>
                        ) : (
                          <>
                            <Check className="w-3 h-3" />
                            <span>{copy.sentLabel}</span>
                          </>
                        )}
                      </span>
                    )}
                  </div>

                  {isMine && isFailed && onRetry && (
                    <div className="pt-1 flex justify-end">
                      <button
                        type="button"
                        onClick={() => void onRetry(msg)}
                        className="min-h-[36px] px-3 py-1 rounded-lg bg-danger text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>{copy.tryAgainCta}</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}

        <div ref={bottomAnchorRef} />
      </div>

      {/* Inline Transport / API Error Notice */}
      {error && (
        <div
          role="alert"
          className="mx-3.5 mb-2 px-3 py-2 rounded-xl bg-danger-container border border-danger/25 text-on-danger-container text-xs font-medium flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span className="break-words">{error}</span>
        </div>
      )}

      {/* Message Composer */}
      <form
        onSubmit={handleSubmit}
        className="p-3 sm:p-3.5 bg-surface-container-lowest border-t border-outline-variant flex items-end gap-2"
      >
        <div className="flex-1 min-w-0">
          <label htmlFor="ticket-chat-composer" className="sr-only">
            {copy.writeMessagePlaceholder}
          </label>
          <textarea
            id="ticket-chat-composer"
            ref={composerRef}
            rows={1}
            maxLength={MAX_FEEDBACK_MESSAGE_LENGTH}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void handleSubmit(e);
              }
            }}
            placeholder={copy.writeMessagePlaceholder}
            className={`w-full resize-none rounded-xl border border-outline-variant bg-background px-3.5 py-2.5 text-on-surface placeholder:text-on-surface-variant/80 focus:outline-none focus:ring-2 focus:ring-focus-ring ${
              easyMode ? "min-h-[56px] text-base" : "min-h-[48px] text-sm"
            }`}
          />
          {draft.length >= MAX_FEEDBACK_MESSAGE_LENGTH - 300 && (
            <div className="mt-1 text-right text-[11px] text-on-surface-variant tabular-nums">
              {draft.length}/{MAX_FEEDBACK_MESSAGE_LENGTH}
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={!draft.trim() || submitting}
          aria-label={copy.sendCta}
          className={`${
            easyMode ? "min-h-[56px] px-5" : "min-h-[48px] px-4"
          } shrink-0 rounded-xl bg-primary hover:bg-primary-hover text-on-primary text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring`}
        >
          {submitting ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Send className="w-4 h-4" />
          )}
          <span className="hidden sm:inline">{copy.sendCta}</span>
        </button>
      </form>
    </div>
  );
}
