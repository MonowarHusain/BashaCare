import React from "react";
import Link from "next/link";
import { lookupDocumentByVerifyToken } from "@/lib/documents/documentServer";
import IMonoAttribution from "@/components/IMonoAttribution";
import { AlertTriangle, CheckCircle2, FileCheck2, ShieldAlert } from "lucide-react";

export const dynamic = "force-dynamic";

const DOC_TYPE_LABELS: Record<string, string> = {
  service_bill: "Monthly Service Charge Bill",
  payment_receipt: "Verified Payment Receipt",
  repair_expense_receipt: "Repair Expense Receipt",
  committee_monthly_statement: "Committee Monthly Financial Statement",
  flat_financial_statement: "Individual Flat Financial Statement",
};

export default async function VerifyDocumentPage({
  params,
}: {
  params: { token: string };
}) {
  const record = await lookupDocumentByVerifyToken(params.token).catch(() => null);

  return (
    <main className="min-h-screen bg-background text-foreground flex flex-col items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-lg rounded-3xl border border-outline-variant bg-surface-container-lowest p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex items-center justify-between gap-3 pb-4 border-b border-outline-variant">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-primary text-on-primary flex items-center justify-center">
              <FileCheck2 className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-on-surface font-headline">
                BashaCare Document Verification
              </h1>
              <p className="text-xs text-on-surface-variant">
                Privacy-preserving authenticity check
              </p>
            </div>
          </div>
        </div>

        {!record ? (
          <div className="p-5 rounded-2xl border border-danger/30 bg-danger-container text-on-danger-container space-y-2">
            <div className="flex items-center gap-2 font-bold text-sm">
              <ShieldAlert className="w-5 h-5 shrink-0" />
              <span>Unrecognized Verification Code</span>
            </div>
            <p className="text-xs leading-relaxed">
              This verification code does not match any official BashaCare document record.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {record.isSandbox && (
              <div className="p-3.5 rounded-xl border border-warning/40 bg-warning-container text-on-warning-container flex items-start gap-2.5 text-xs">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <strong>Sandbox Test Document:</strong> Issued during test/sandbox verification mode; not a live monetary receipt.
                </div>
              </div>
            )}

            <div className="p-4 rounded-2xl border border-primary/25 bg-secondary-container/70 flex items-center gap-3">
              <CheckCircle2 className="w-6 h-6 text-primary shrink-0" />
              <div>
                <div className="text-sm font-bold text-on-surface">
                  Authentic BashaCare Record
                </div>
                <div className="text-xs text-on-surface-variant">
                  {DOC_TYPE_LABELS[record.documentType] || record.documentType}
                </div>
              </div>
            </div>

            <dl className="divide-y divide-outline-variant rounded-2xl border border-outline-variant bg-surface-container-low text-sm">
              <div className="px-4 py-3 flex justify-between gap-3">
                <dt className="text-on-surface-variant">Document No.</dt>
                <dd className="font-mono font-bold text-on-surface">{record.docNumber}</dd>
              </div>
              <div className="px-4 py-3 flex justify-between gap-3">
                <dt className="text-on-surface-variant">Building</dt>
                <dd className="font-semibold text-on-surface text-right">{record.buildingName}</dd>
              </div>
              <div className="px-4 py-3 flex justify-between gap-3">
                <dt className="text-on-surface-variant">Unit / Scope</dt>
                <dd className="font-semibold text-on-surface">{record.unitLabel}</dd>
              </div>
              <div className="px-4 py-3 flex justify-between gap-3">
                <dt className="text-on-surface-variant">Period</dt>
                <dd className="text-on-surface">{record.periodLabel}</dd>
              </div>
              <div className="px-4 py-3 flex justify-between gap-3">
                <dt className="text-on-surface-variant">Status</dt>
                <dd className="font-semibold text-primary capitalize">
                  {record.verificationState.replace(/_/g, " ")}
                </dd>
              </div>
              {record.verifiedAmount != null && (
                <div className="px-4 py-3 flex justify-between gap-3">
                  <dt className="text-on-surface-variant">Verified Amount</dt>
                  <dd className="font-mono font-bold text-on-surface">
                    ৳ {record.verifiedAmount.toLocaleString("en-US")}
                  </dd>
                </div>
              )}
              <div className="px-4 py-3 flex justify-between gap-3">
                <dt className="text-on-surface-variant">Issued</dt>
                <dd className="font-mono text-xs text-on-surface">
                  {new Date(record.issuedAt).toLocaleDateString("en-GB", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </dd>
              </div>
            </dl>
          </div>
        )}

        <div className="pt-2 flex items-center justify-between gap-3 text-xs">
          <Link
            href="/login"
            className="text-primary font-semibold hover:underline"
          >
            Sign in to BashaCare
          </Link>
          <IMonoAttribution />
        </div>
      </div>
    </main>
  );
}
