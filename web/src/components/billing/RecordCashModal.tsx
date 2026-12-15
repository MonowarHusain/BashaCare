"use client";

import React, { useEffect, useState } from "react";
import { usePreferences } from "@/context/PreferencesContext";
import { formatTaka, toLocaleDigits } from "@/lib/formatters";
import { formatMonthKeyLabel, PaymentMethod, ServiceBill } from "@/types/accounting";
import { AccessibleDialog, DialogCloseButton } from "@/components/ui/AccessibleDialog";
import { FormField, oeInputClass, oeSelectClass } from "@/components/ui/FormField";
import { Button } from "@/components/ui/Button";
import { Banknote } from "lucide-react";

interface RecordCashModalProps {
  bill: ServiceBill | null;
  onClose: () => void;
  onConfirm: (params: {
    billId: string;
    paymentMethod: PaymentMethod;
    trxId: string;
    payerName: string;
  }) => Promise<void>;
  loading: boolean;
}

export default function RecordCashModal({
  bill,
  onClose,
  onConfirm,
  loading,
}: RecordCashModalProps) {
  const { lang } = usePreferences();
  const [payerName, setPayerName] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<Exclude<PaymentMethod, "">>("Cash");
  const [reference, setReference] = useState("CASH-COLLECTED");

  useEffect(() => {
    if (!bill) return;
    setPayerName(bill.paidByName || `Flat ${bill.flatNumber} Resident`);
    setPaymentMethod("Cash");
    setReference("CASH-COLLECTED");
  }, [bill]);

  if (!bill) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onConfirm({
      billId: bill.id,
      paymentMethod,
      trxId: reference.trim() || "CASH-COLLECTED",
      payerName: payerName.trim() || `Flat ${bill.flatNumber} Resident`,
    });
  };

  return (
    <AccessibleDialog
      open={Boolean(bill)}
      onClose={onClose}
      titleId="record-cash-title"
      maxWidthClass="max-w-md"
    >
      <div className="px-5 py-4 border-b border-outline-variant flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-icon bg-secondary-container text-primary flex items-center justify-center shrink-0">
            <Banknote className="w-4 h-4" />
          </div>
          <h3 id="record-cash-title" className="text-base font-bold text-fg">
            {lang === "bn" ? "নগদ / সরাসরি পেমেন্ট রেকর্ড" : "Record Direct Payment"}
          </h3>
        </div>
        <DialogCloseButton onClick={onClose} />
      </div>

      <form onSubmit={handleSubmit} className="p-5 space-y-4">
        <div className="p-3.5 rounded-xl bg-surface-container-low border border-outline-variant flex items-center justify-between text-xs">
          <div>
            <div className="font-semibold text-fg">
              Flat {toLocaleDigits(bill.flatNumber, lang)}
            </div>
            <div className="text-fg-muted">{formatMonthKeyLabel(bill.monthKey, lang)}</div>
          </div>
          <div className="text-base font-bold text-primary tabular-nums">
            {formatTaka(bill.totalDue, lang)}
          </div>
        </div>

        <FormField id="cash-payer-name" label="Received From (Resident / Payer Name)" required>
          <input
            id="cash-payer-name"
            type="text"
            required
            value={payerName}
            onChange={(e) => setPayerName(e.target.value)}
            className={oeInputClass}
          />
        </FormField>

        <div className="grid grid-cols-2 gap-3">
          <FormField id="cash-method" label="Method">
            <select
              id="cash-method"
              value={paymentMethod}
              onChange={(e) =>
                setPaymentMethod(e.target.value as Exclude<PaymentMethod, "">)
              }
              className={oeSelectClass}
            >
              <option value="Cash">Cash</option>
              <option value="bKash">bKash</option>
              <option value="Nagad">Nagad</option>
              <option value="Rocket">Rocket</option>
              <option value="Bank">Bank</option>
            </select>
          </FormField>
          <FormField id="cash-reference" label="Reference / TrxID">
            <input
              id="cash-reference"
              type="text"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              className={`${oeInputClass} font-mono`}
            />
          </FormField>
        </div>

        <div className="flex justify-end gap-2.5 pt-2">
          <Button type="button" variant="outline" size="md" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" size="md" loading={loading}>
            Confirm Paid &amp; Email Receipt
          </Button>
        </div>
      </form>
    </AccessibleDialog>
  );
}
