"use client";

import React, { useEffect, useId, useState } from "react";
import { doc, updateDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { usePreferences } from "@/context/PreferencesContext";
import { useToast } from "@/components/ToastProvider";
import { formatTaka, toLocaleDigits } from "@/lib/formatters";
import { formatMonthKeyLabel, PaymentMethod, ServiceBill } from "@/types/accounting";
import AccessibleDialog, {
  DialogCloseButton,
} from "@/components/ui/AccessibleDialog";
import Button from "@/components/ui/Button";
import FormField, { oeInputClass } from "@/components/ui/FormField";
import StatusBanner from "@/components/ui/StatusBanner";
import { CreditCard } from "lucide-react";

const METHODS: Exclude<PaymentMethod, "">[] = ["bKash", "Nagad", "Rocket", "Bank", "Cash"];

interface SubmitTrxDrawerProps {
  bill: ServiceBill | null;
  onClose: () => void;
  userUid: string;
  userName: string;
}

export default function SubmitTrxDrawer({
  bill,
  onClose,
  userUid,
  userName,
}: SubmitTrxDrawerProps) {
  const { lang } = usePreferences();
  const { toast } = useToast();
  const titleId = useId();
  const descId = useId();

  const [paymentMethod, setPaymentMethod] =
    useState<Exclude<PaymentMethod, "">>("bKash");
  const [trxId, setTrxId] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!bill) return;
    setPaymentMethod((bill.paymentMethod as Exclude<PaymentMethod, "">) || "bKash");
    setTrxId(bill.trxId || "");
  }, [bill]);

  if (!bill) return null;

  const isDigital = paymentMethod !== "Cash";
  const isAlreadyPaid = bill.status === "paid";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isAlreadyPaid) {
      toast.info(
        lang === "bn"
          ? "এই বিলটি ইতিমধ্যে পরিশোধিত।"
          : "This bill is already settled."
      );
      return;
    }

    const cleanTrx = trxId.trim().toUpperCase();
    if (isDigital && !cleanTrx) {
      toast.error(
        lang === "bn"
          ? "ডিজিটাল পেমেন্টের জন্য TrxID লিখুন।"
          : "Please enter the transaction ID (TrxID) for digital transfer verification."
      );
      return;
    }

    try {
      setSubmitting(true);
      await updateDoc(doc(db, "service_bills", bill.id), {
        status: "submitted",
        paymentMethod,
        trxId: cleanTrx || "CASH-HANDED-TO-MANAGER",
        paidByUid: userUid,
        paidByName: userName,
        submittedAt: Date.now(),
      });
      toast.success(
        lang === "bn"
          ? "পেমেন্ট তথ্য জমা হয়েছে — কমিটি যাচাইয়ের অপেক্ষায়।"
          : "Payment TrxID submitted for committee verification."
      );
      onClose();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to submit TrxID.");
    } finally {
      setSubmitting(false);
    }
  };

  const discountAmount = bill.isVacant
    ? Math.round(bill.baseCharge * (bill.vacantDiscountPercent / 100))
    : 0;

  return (
    <AccessibleDialog
      open={Boolean(bill)}
      onClose={() => !submitting && onClose()}
      titleId={titleId}
      descriptionId={descId}
      variant="drawer"
      zIndexClass="z-[70]"
      disableBackdropClose={submitting}
      disableEscape={submitting}
    >
      <div className="px-5 py-4 border-b border-outline-variant flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-icon bg-secondary-container text-on-secondary-container border border-outline-variant flex items-center justify-center shrink-0">
            <CreditCard className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h3 id={titleId} className="type-title-md text-fg truncate">
              {lang === "bn"
                ? "পেমেন্ট ও TrxID জমা দিন"
                : "Submit Payment Reference"}
            </h3>
            <p id={descId} className="text-xs text-fg-muted truncate">
              Flat {toLocaleDigits(bill.flatNumber, lang)} •{" "}
              {formatMonthKeyLabel(bill.monthKey, lang)}
            </p>
          </div>
        </div>
        <DialogCloseButton onClick={onClose} disabled={submitting} />
      </div>

      <form
        id="submit-trx-form"
        onSubmit={handleSubmit}
        className="flex-1 overflow-y-auto p-5 space-y-5"
      >
        {bill.status === "submitted" && (
          <StatusBanner
            variant="warning"
            title={
              lang === "bn"
                ? "যাচাই অপেক্ষমাণ পেমেন্ট"
                : "Payment Pending Verification"
            }
            message={
              lang === "bn"
                ? "এই বিলের একটি TrxID ইতিমধ্যে জমা আছে। কেবল সংশোধন প্রয়োজন হলেই আপডেট করুন।"
                : "A payment reference is already awaiting committee verification. Update only if correcting a typo."
            }
          />
        )}

        {/* Fee Breakdown */}
        <div className="rounded-card bg-surface-container-low border-[1.5px] border-outline-variant p-4 space-y-2.5 text-sm">
          <div className="flex justify-between gap-2">
            <span className="text-fg-muted">
              {lang === "bn" ? "মূল সার্ভিস চার্জ" : "Base Service Charge"}
            </span>
            <span className="font-mono font-semibold tabular-nums text-fg">
              {formatTaka(bill.baseCharge, lang)}
            </span>
          </div>
          {bill.isVacant && discountAmount > 0 && (
            <div className="flex justify-between gap-2 text-success">
              <span>
                {lang === "bn" ? "খালি ফ্ল্যাট ছাড়" : "Vacant Flat Discount"} (
                {toLocaleDigits(bill.vacantDiscountPercent, lang)}%)
              </span>
              <span className="font-mono font-semibold tabular-nums">
                - {formatTaka(discountAmount, lang)}
              </span>
            </div>
          )}
          <div className="flex justify-between gap-2">
            <span className="text-fg-muted">
              {lang === "bn" ? "ওয়াসা অংশ" : "WASA Share"}
            </span>
            <span className="font-mono font-semibold tabular-nums text-fg">
              {formatTaka(bill.wasaShare, lang)}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-fg-muted">
              {lang === "bn" ? "জেনারেটর অংশ" : "Generator Share"}
            </span>
            <span className="font-mono font-semibold tabular-nums text-fg">
              {formatTaka(bill.generatorShare, lang)}
            </span>
          </div>
          {bill.otherCharge > 0 && (
            <div className="flex justify-between gap-2">
              <span className="text-fg-muted">
                {lang === "bn" ? "অন্যান্য চার্জ" : "Other Charge"}
              </span>
              <span className="font-mono font-semibold tabular-nums text-fg">
                {formatTaka(bill.otherCharge, lang)}
              </span>
            </div>
          )}
          <div className="pt-2.5 border-t border-outline-variant flex justify-between items-center text-base font-bold">
            <span className="text-fg">
              {lang === "bn" ? "মোট প্রদেয়" : "Total Payable"}
            </span>
            <span className="font-mono tabular-nums text-primary text-lg">
              {formatTaka(bill.totalDue, lang)}
            </span>
          </div>
        </div>

        <div className="space-y-2">
          <span className="block text-sm font-bold text-fg">
            {lang === "bn" ? "পেমেন্ট মাধ্যম *" : "Payment Channel *"}
          </span>
          <div className="grid grid-cols-3 gap-2">
            {METHODS.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setPaymentMethod(m)}
                className={`min-h-touch py-2 px-3 rounded-button text-xs font-bold border-[1.5px] transition-colors ${
                  paymentMethod === m
                    ? "border-primary bg-secondary-container text-on-secondary-container"
                    : "border-outline-variant bg-surface-container-lowest text-fg-muted hover:bg-surface-container hover:text-fg"
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        <FormField
          id="submit-trx-id-input"
          label={
            isDigital
              ? lang === "bn"
                ? "ট্রানজেকশন আইডি (TrxID / রেফারেন্স)"
                : "Transaction ID (TrxID / Reference)"
              : lang === "bn"
              ? "নগদ রসিদ নোট (ঐচ্ছিক)"
              : "Receipt Note (Optional)"
          }
          required={isDigital}
        >
          <input
            id="submit-trx-id-input"
            type="text"
            required={isDigital}
            value={trxId}
            onChange={(e) => setTrxId(e.target.value)}
            placeholder={
              isDigital
                ? "e.g. BKA94X72M8"
                : "Optional note (e.g. Handed cash to caretaker)"
            }
            className={`${oeInputClass} font-mono uppercase`}
          />
        </FormField>
      </form>

      <div className="px-5 py-4 border-t border-outline-variant flex items-center justify-end gap-2.5 bg-surface-container-low shrink-0">
        <Button variant="outline" size="md" onClick={onClose} disabled={submitting}>
          {lang === "bn" ? "বাতিল" : "Cancel"}
        </Button>
        <Button
          type="submit"
          form="submit-trx-form"
          variant="primary"
          size="md"
          loading={submitting}
          disabled={isAlreadyPaid}
        >
          {lang === "bn" ? "তথ্য জমা দিন" : "Submit for Verification"}
        </Button>
      </div>
    </AccessibleDialog>
  );
}
