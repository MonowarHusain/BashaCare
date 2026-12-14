"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import IMonoAttribution from "@/components/IMonoAttribution";
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  ShieldCheck,
  Smartphone,
  XCircle,
} from "lucide-react";

interface SandboxSessionData {
  paymentID: string;
  billId: string;
  buildingName: string;
  flatNumber: string;
  monthKey: string;
  amount: number;
  merchantInvoiceNumber: string;
  payerName: string;
  status: string;
  fallbackReason?: string;
  source: "web" | "android";
}

function SandboxCheckoutContent() {
  const searchParams = useSearchParams();
  const paymentID = (searchParams.get("paymentID") || "").trim();
  const simNonce = (searchParams.get("simNonce") || "").trim();

  const [session, setSession] = useState<SandboxSessionData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [walletNumber, setWalletNumber] = useState("01770618575");
  const [otpCode, setOtpCode] = useState("123456");
  const [pinCode, setPinCode] = useState("12121");
  const [formError, setFormError] = useState("");
  const [submittingAction, setSubmittingAction] = useState<
    "success" | "failure" | "cancel" | null
  >(null);

  useEffect(() => {
    if (!paymentID || !simNonce) {
      setLoadError("Missing sandbox checkout session parameters.");
      setLoading(false);
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(
          `/api/bkash/sandbox-session?paymentID=${encodeURIComponent(
            paymentID
          )}&simNonce=${encodeURIComponent(simNonce)}`,
          { cache: "no-store" }
        );
        const data = await res.json().catch(() => ({}));
        if (cancelled) return;
        if (!res.ok) {
          setLoadError(
            String(data?.error || "Could not load sandbox checkout session.")
          );
          setLoading(false);
          return;
        }
        setSession(data as SandboxSessionData);
        setLoading(false);
      } catch {
        if (!cancelled) {
          setLoadError("Network error loading sandbox checkout session.");
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [paymentID, simNonce]);

  const navigateCallback = (
    status: "success" | "failure" | "cancel",
    extra: Record<string, string> = {}
  ) => {
    setSubmittingAction(status);
    const url = new URL("/api/bkash/callback", window.location.origin);
    url.searchParams.set("paymentID", paymentID);
    url.searchParams.set("status", status);
    url.searchParams.set("simNonce", simNonce);
    for (const [k, v] of Object.entries(extra)) {
      if (v) url.searchParams.set(k, v);
    }
    window.location.href = url.toString();
  };

  const handleConfirmPay = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    const cleanWallet = walletNumber.replace(/\D/g, "");
    if (!/^01[3-9]\d{8}$/.test(cleanWallet)) {
      setFormError("Enter a valid 11-digit bKash wallet number (e.g. 01770618575).");
      return;
    }
    if (otpCode.trim().length < 4) {
      setFormError("Enter the 6-digit sandbox OTP (default: 123456).");
      return;
    }
    if (pinCode.trim().length < 4) {
      setFormError("Enter the 5-digit sandbox PIN (default: 12121).");
      return;
    }
    navigateCallback("success");
  };

  return (
    <div className="min-h-screen bg-[#F2F2F7] dark:bg-[#0B0B0D] text-[#111114] dark:text-[#F2F2F7] flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md rounded-2xl border border-[#D1D1D6] dark:border-[#2C2C2E] bg-white dark:bg-[#1C1C1E] overflow-hidden shadow-xl">
        {/* Authentic bKash Pink Header */}
        <div className="bg-[#E2136E] px-5 py-4 text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-bold tracking-tight">
                bKash Checkout
              </div>
              <div className="text-[11px] text-white/85">
                Sandbox Fallback Gateway
              </div>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-white/20">
            Demo Safe
          </span>
        </div>

        {loading ? (
          <div className="p-10 flex flex-col items-center justify-center gap-3 text-sm text-[#48484A] dark:text-[#AEAEB2]">
            <Loader2 className="w-7 h-7 animate-spin text-[#E2136E]" />
            <span>Preparing checkout session...</span>
          </div>
        ) : loadError || !session ? (
          <div className="p-6 space-y-4 text-center">
            <div className="w-12 h-12 rounded-full bg-red-500/15 text-red-600 dark:text-red-400 flex items-center justify-center mx-auto">
              <XCircle className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h1 className="text-base font-bold">Checkout Unavailable</h1>
              <p className="text-xs text-[#48484A] dark:text-[#AEAEB2]">
                {loadError || "Invalid or expired checkout session."}
              </p>
            </div>
          </div>
        ) : (
          <form onSubmit={handleConfirmPay} className="p-5 space-y-4">
            {session.fallbackReason && (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 flex items-start gap-2 text-xs text-amber-900 dark:text-amber-200">
                <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold">
                    Switched to Sandbox Fallback:
                  </span>{" "}
                  Live bKash sandbox returned an upstream error (
                  {session.fallbackReason}). Completing here updates your bill
                  identically.
                </div>
              </div>
            )}

            {/* Merchant & Bill Summary */}
            <div className="rounded-xl border border-[#E5E5EA] dark:border-[#2C2C2E] bg-[#FBFBFD] dark:bg-[#141417] p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-[#48484A] dark:text-[#AEAEB2]">
                  Merchant
                </span>
                <span className="font-semibold text-right">
                  BashaCare ({session.buildingName || "Building"})
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-[#48484A] dark:text-[#AEAEB2]">
                  Invoice
                </span>
                <span className="font-mono text-[11px] font-semibold">
                  {session.merchantInvoiceNumber || session.paymentID}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-[#48484A] dark:text-[#AEAEB2]">
                  Flat / Month
                </span>
                <span className="font-semibold">
                  Flat {session.flatNumber || "—"} • {session.monthKey || "—"}
                </span>
              </div>
              <div className="pt-2 border-t border-[#E5E5EA] dark:border-[#2C2C2E] flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#48484A] dark:text-[#AEAEB2]">
                  Total Payable
                </span>
                <span className="text-xl font-bold tabular-nums text-[#E2136E]">
                  ৳ {Number(session.amount || 0).toLocaleString("en-US")}
                </span>
              </div>
            </div>

            {/* Sandbox Credentials Hint */}
            <div className="rounded-xl border border-[#D1D1D6] dark:border-[#2C2C2E] px-3 py-2 text-[11px] text-[#48484A] dark:text-[#AEAEB2] flex flex-wrap items-center justify-between gap-2">
              <span>
                Test Wallet:{" "}
                <strong className="font-mono text-[#111114] dark:text-white">
                  01770618575
                </strong>
              </span>
              <span>
                OTP:{" "}
                <strong className="font-mono text-[#111114] dark:text-white">
                  123456
                </strong>{" "}
                • PIN:{" "}
                <strong className="font-mono text-[#111114] dark:text-white">
                  12121
                </strong>
              </span>
            </div>

            {/* Inputs */}
            <div className="space-y-3">
              <div className="space-y-1">
                <label className="block text-xs font-semibold">
                  bKash Account Number
                </label>
                <input
                  type="tel"
                  value={walletNumber}
                  onChange={(e) => setWalletNumber(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-[#D1D1D6] dark:border-[#2C2C2E] bg-[#FBFBFD] dark:bg-[#0B0B0D] px-3.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#E2136E]/40 focus:border-[#E2136E]"
                  placeholder="01770618575"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold">
                    Verification OTP
                  </label>
                  <input
                    type="text"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-[#D1D1D6] dark:border-[#2C2C2E] bg-[#FBFBFD] dark:bg-[#0B0B0D] px-3.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#E2136E]/40 focus:border-[#E2136E]"
                    placeholder="123456"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold">
                    bKash PIN
                  </label>
                  <input
                    type="password"
                    value={pinCode}
                    onChange={(e) => setPinCode(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-[#D1D1D6] dark:border-[#2C2C2E] bg-[#FBFBFD] dark:bg-[#0B0B0D] px-3.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#E2136E]/40 focus:border-[#E2136E]"
                    placeholder="12121"
                  />
                </div>
              </div>
            </div>

            {formError && (
              <div className="rounded-xl bg-red-500/10 border border-red-500/25 px-3 py-2 text-xs text-red-700 dark:text-red-300">
                {formError}
              </div>
            )}

            {/* Primary & Demo Actions */}
            <div className="space-y-2 pt-1">
              <button
                type="submit"
                disabled={submittingAction !== null}
                className="w-full min-h-[48px] rounded-xl bg-[#E2136E] hover:bg-[#C90E60] disabled:opacity-60 text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors"
              >
                {submittingAction === "success" ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-4 h-4" />
                )}
                <span>Confirm &amp; Pay ৳ {Number(session.amount || 0).toLocaleString("en-US")}</span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={submittingAction !== null}
                  onClick={() =>
                    navigateCallback("failure", {
                      errorCode: "SIM_DECLINED",
                      errorMessage: "Simulated bKash sandbox payment failure.",
                    })
                  }
                  className="min-h-[44px] rounded-xl border border-red-500/30 bg-red-500/10 hover:bg-red-500/15 disabled:opacity-60 text-red-700 dark:text-red-300 text-xs font-semibold transition-colors"
                >
                  Simulate Failure
                </button>
                <button
                  type="button"
                  disabled={submittingAction !== null}
                  onClick={() => navigateCallback("cancel")}
                  className="min-h-[44px] rounded-xl border border-[#D1D1D6] dark:border-[#2C2C2E] bg-[#F2F2F7] dark:bg-[#2C2C2E] hover:opacity-85 disabled:opacity-60 text-[#111114] dark:text-[#F2F2F7] text-xs font-semibold transition-colors"
                >
                  Cancel Checkout
                </button>
              </div>
            </div>

            <div className="pt-1 flex items-center justify-center gap-1.5 text-[11px] text-[#48484A] dark:text-[#AEAEB2]">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Server-verified sandbox nonce callback</span>
            </div>
          </form>
        )}
      </div>

      <div className="mt-6">
        <IMonoAttribution />
      </div>
    </div>
  );
}

export default function BkashSandboxCheckoutPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F2F2F7] dark:bg-[#0B0B0D] flex items-center justify-center">
          <Loader2 className="w-7 h-7 animate-spin text-[#E2136E]" />
        </div>
      }
    >
      <SandboxCheckoutContent />
    </Suspense>
  );
}
