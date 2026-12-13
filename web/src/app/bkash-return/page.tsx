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
    <div className="min-h-screen bg-[#F2F2F7] dark:bg-[#0B0B0D] text-[#111114] dark:text-[#F2F2F7] flex flex-col items-center justify-center p-5">
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#1C1C1E] border border-[#D1D1D6] dark:border-[#2C2C2E] p-6 space-y-5">
        <div className="flex flex-col items-center text-center space-y-3">
          {isSuccess ? (
            <div className="w-14 h-14 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <CheckCircle2 className="w-8 h-8" />
            </div>
          ) : isCancelled ? (
            <div className="w-14 h-14 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <AlertTriangle className="w-8 h-8" />
            </div>
          ) : (
            <div className="w-14 h-14 rounded-full bg-red-500/15 text-red-600 dark:text-red-400 flex items-center justify-center">
              <XCircle className="w-8 h-8" />
            </div>
          )}

          <div className="space-y-1">
            <div className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-[#E2136E]/10 text-[#E2136E]">
              bKash Sandbox Checkout
            </div>
            <h1 className="text-xl font-bold">
              {isSuccess
                ? "Payment Confirmed via bKash Sandbox"
                : isCancelled
                ? "bKash Payment Cancelled"
                : "bKash Payment Failed"}
            </h1>
          </div>
        </div>

        {isSuccess ? (
          <div className="rounded-xl bg-[#FBFBFD] dark:bg-[#141417] border border-black/[0.08] dark:border-white/[0.08] p-4 space-y-2.5 text-sm">
            {trxId && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#48484A] dark:text-[#AEAEB2]">TrxID</span>
                <span className="font-mono font-bold text-[#111114] dark:text-white">
                  {trxId}
                </span>
              </div>
            )}
            {amount && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#48484A] dark:text-[#AEAEB2]">Amount Paid</span>
                <span className="font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                  ৳ {amount}
                </span>
              </div>
            )}
            {flat && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#48484A] dark:text-[#AEAEB2]">Flat / Unit</span>
                <span className="font-semibold">Flat {flat}</span>
              </div>
            )}
          </div>
        ) : (
          <div className="rounded-xl bg-red-500/10 border border-red-500/25 p-4 text-sm text-red-700 dark:text-red-300 text-center">
            {message ||
              (isCancelled
                ? "You cancelled the bKash payment session."
                : "The bKash payment could not be completed.")}
          </div>
        )}

        <p className="text-sm text-center text-[#48484A] dark:text-[#AEAEB2] leading-relaxed">
          {isSuccess
            ? "Your bill is now marked Paid. You can close this tab and return to the BashaCare app."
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
        <div className="min-h-screen bg-[#F2F2F7] dark:bg-[#0B0B0D] flex items-center justify-center">
          <Loader2 className="w-7 h-7 animate-spin text-[#E2136E]" />
        </div>
      }
    >
      <BkashReturnContent />
    </Suspense>
  );
}
