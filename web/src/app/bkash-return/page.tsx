"use client";

import React, { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import IMonoAttribution from "@/components/IMonoAttribution";
import { CheckCircle2, Loader2, XCircle, AlertTriangle } from "lucide-react";

function BkashReturnContent() {
  const searchParams = useSearchParams();
  const status = (searchParams.get("status") || "failed").toLowerCase();
  const trxId = searchParams.get("trxId") || "";
  const amount = searchParams.get("amount") || "";
  const flat = searchParams.get("flat") || "";
  const message = searchParams.get("message") || "";

  const isSuccess = status === "success";
  const isCancelled = status === "cancelled";

  return (
    <div className="min-h-screen bg-background text-fg flex flex-col items-center justify-center p-5">
      <div className="w-full max-w-md rounded-feature bg-surface-container-lowest border-[1.5px] border-outline-variant p-6 space-y-5">
        <div className="flex flex-col items-center text-center space-y-3">
          {isSuccess ? (
            <div className="w-14 h-14 rounded-full bg-success-container text-success flex items-center justify-center">
              <CheckCircle2 className="w-8 h-8" />
            </div>
          ) : isCancelled ? (
            <div className="w-14 h-14 rounded-full bg-warning-container text-warning flex items-center justify-center">
              <AlertTriangle className="w-8 h-8" />
            </div>
          ) : (
            <div className="w-14 h-14 rounded-full bg-danger-container text-danger flex items-center justify-center">
              <XCircle className="w-8 h-8" />
            </div>
          )}

          <div className="space-y-1.5">
            <div className="inline-flex items-center px-3 py-1 rounded-pill text-xs font-bold uppercase tracking-wider bg-bkash/10 text-bkash">
              bKash Sandbox Checkout
            </div>
            <h1 className="type-title-lg text-fg">
              {isSuccess
                ? "Sandbox Test Payment Confirmed"
                : isCancelled
                ? "bKash Payment Cancelled"
                : "bKash Payment Failed"}
            </h1>
          </div>
        </div>

        {isSuccess ? (
          <div className="rounded-card bg-surface-container-low border border-outline-variant p-4 space-y-2.5 text-sm">
            {trxId && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-fg-muted">TrxID</span>
                <span className="font-mono font-bold text-fg">{trxId}</span>
              </div>
            )}
            {amount && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-fg-muted">Amount</span>
                <span className="font-mono font-bold tabular-nums text-success">
                  ৳ {amount}
                </span>
              </div>
            )}
            {flat && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-fg-muted">Flat / Unit</span>
                <span className="font-semibold text-fg">Flat {flat}</span>
              </div>
            )}
          </div>
        ) : (
          <div className="rounded-card bg-danger-container/80 border border-danger/35 p-4 text-sm text-on-danger-container text-center">
            {message ||
              (isCancelled
                ? "You cancelled the bKash payment session."
                : "The bKash payment could not be completed.")}
          </div>
        )}

        <p className="text-sm text-center text-fg-muted leading-relaxed">
          {isSuccess
            ? "Sandbox test session complete (sandbox payments never settle real production bills). You can return to the BashaCare app."
            : "Return to BashaCare to retry."}
        </p>
      </div>

      <div className="mt-6">
        <IMonoAttribution />
      </div>
    </div>
  );
}

export default function BkashReturnPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background flex items-center justify-center">
          <Loader2 className="w-7 h-7 animate-spin text-bkash" />
        </div>
      }
    >
      <BkashReturnContent />
    </Suspense>
  );
}
