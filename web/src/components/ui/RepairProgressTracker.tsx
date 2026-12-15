"use client";

import React from "react";
import { Check, XCircle } from "lucide-react";
import type { Language } from "@/lib/i18n";
import { isTicketFinalized } from "@/lib/constants";

export interface RepairStage {
  key: "open" | "approved" | "working" | "work_done" | "closed";
  en: string;
  bn: string;
}

export const REPAIR_STAGES: readonly RepairStage[] = [
  { key: "open", en: "Open", bn: "খোলা" },
  { key: "approved", en: "Approved", bn: "অনুমোদিত" },
  { key: "working", en: "Working", bn: "কাজ চলছে" },
  { key: "work_done", en: "Work Done", bn: "কাজ সম্পন্ন" },
  { key: "closed", en: "Closed", bn: "বন্ধ" },
] as const;

export function getCanonicalRepairStageIndex(
  status: string,
  isLocked?: boolean
): number {
  if (isTicketFinalized(status, isLocked)) return 4;
  if (status === "work_done" || status === "awaiting_verification") return 3;
  if (status === "in_progress") return 2;
  if (status === "approved") return 1;
  // awaiting_approval / pending_approval / open
  return 0;
}

interface RepairProgressTrackerProps {
  status: string;
  isLocked?: boolean;
  lang?: Language;
  compact?: boolean;
  className?: string;
}

export function RepairProgressTracker({
  status,
  isLocked = false,
  lang = "en",
  compact = false,
  className = "",
}: RepairProgressTrackerProps) {
  if (status === "rejected") {
    return (
      <div
        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-pill bg-danger-container/80 border border-danger/35 text-on-danger-container text-xs font-bold ${className}`}
      >
        <XCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>{lang === "bn" ? "বাতিল করা হয়েছে" : "Request Rejected"}</span>
      </div>
    );
  }

  const activeIdx = getCanonicalRepairStageIndex(status, isLocked);

  return (
    <div
      aria-label={lang === "bn" ? "মেরামতের অগ্রগতি" : "Repair progress"}
      className={`w-full ${className}`}
    >
      <div className="grid grid-cols-5 gap-1.5">
        {REPAIR_STAGES.map((stage, idx) => {
          const isCompleted = idx < activeIdx || (idx === 4 && activeIdx === 4);
          const isCurrent = idx === activeIdx && !isCompleted;
          const isDoneOrCurrent = idx <= activeIdx;

          return (
            <div key={stage.key} className="space-y-1.5 min-w-0">
              <div
                className={`h-2 rounded-pill transition-colors ${
                  isCompleted
                    ? "bg-success"
                    : isCurrent
                    ? "bg-primary"
                    : "bg-surface-container-high"
                }`}
              />
              {!compact && (
                <div
                  className={`flex items-center gap-1 text-[11px] font-bold leading-tight truncate ${
                    isDoneOrCurrent ? "text-fg" : "text-fg-muted"
                  }`}
                >
                  {isCompleted && (
                    <Check
                      className="w-3 h-3 text-success shrink-0"
                      aria-hidden="true"
                    />
                  )}
                  <span className="truncate">
                    {lang === "bn" ? stage.bn : stage.en}
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </div>
      {compact && (
        <div className="mt-1.5 flex items-center justify-between text-xs font-semibold text-fg-muted">
          <span>
            {lang === "bn"
              ? REPAIR_STAGES[activeIdx].bn
              : REPAIR_STAGES[activeIdx].en}
          </span>
          <span className="font-mono tabular-nums">
            {activeIdx + 1}/5
          </span>
        </div>
      )}
    </div>
  );
}

export default RepairProgressTracker;
