"use client";

import React, { useState } from "react";
import { doc, setDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useToast } from "@/components/ToastProvider";
import { AccessibleDialog, DialogCloseButton } from "@/components/ui/AccessibleDialog";
import { FormField, oeInputClass, oeTextareaClass } from "@/components/ui/FormField";
import { Button } from "@/components/ui/Button";
import { FileBadge } from "lucide-react";

interface AdjustmentNoteModalProps {
  open: boolean;
  onClose: () => void;
  buildingId: string;
  authorizedBy: string;
  authorizedByUid: string;
  titleLabel: string;
  amountLabel: string;
  linkedTicketLabel: string;
  reasonLabel: string;
  commitLabel: string;
  cancelLabel: string;
}

export default function AdjustmentNoteModal({
  open,
  onClose,
  buildingId,
  authorizedBy,
  authorizedByUid,
  titleLabel,
  amountLabel,
  linkedTicketLabel,
  reasonLabel,
  commitLabel,
  cancelLabel,
}: AdjustmentNoteModalProps) {
  const { toast } = useToast();
  const [adjTicketId, setAdjTicketId] = useState("");
  const [adjAmount, setAdjAmount] = useState("");
  const [adjType, setAdjType] = useState<"credit" | "debit">("credit");
  const [adjReason, setAdjReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = parseFloat(adjAmount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0 || !adjReason.trim()) {
      toast.error("Valid positive amount and audit reason are required.");
      return;
    }

    try {
      setSubmitting(true);
      const noteId = `ADJ-${Date.now()}`;
      await setDoc(doc(db, "adjustment_notes", noteId), {
        noteId,
        buildingId: buildingId || "DEFAULT",
        ticketId: adjTicketId.trim() || null,
        amount: numericAmount,
        type: adjType,
        reason: adjReason.trim(),
        authorizedBy,
        authorizedByUid,
        createdAt: Date.now(),
      });
      toast.success("Treasurer adjustment note recorded.");
      setAdjTicketId("");
      setAdjAmount("");
      setAdjReason("");
      onClose();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to save adjustment note.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AccessibleDialog
      open={open}
      onClose={onClose}
      titleId="adjustment-note-title"
      maxWidthClass="max-w-md"
    >
      <div className="p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-icon bg-secondary-container text-primary flex items-center justify-center shrink-0">
              <FileBadge className="w-4 h-4" />
            </div>
            <h3 id="adjustment-note-title" className="text-base font-bold text-fg">
              {titleLabel}
            </h3>
          </div>
          <DialogCloseButton onClick={onClose} />
        </div>

        <form onSubmit={handleSave} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-2">
            {(["credit", "debit"] as const).map((tp) => (
              <button
                key={tp}
                type="button"
                onClick={() => setAdjType(tp)}
                className={`min-h-touch py-2 rounded-button text-xs font-semibold border capitalize transition-colors ${
                  adjType === tp
                    ? tp === "credit"
                      ? "border-success bg-success/10 text-success"
                      : "border-danger bg-danger/10 text-danger"
                    : "border-outline-variant text-fg-muted hover:text-fg"
                }`}
              >
                {tp === "credit" ? "Credit (+)" : "Debit (−)"}
              </button>
            ))}
          </div>

          <FormField id="adj-amount" label={amountLabel} required>
            <input
              id="adj-amount"
              type="number"
              required
              placeholder="e.g. 1500"
              value={adjAmount}
              onChange={(e) => setAdjAmount(e.target.value)}
              className={`${oeInputClass} font-mono font-bold tabular-nums`}
            />
          </FormField>

          <FormField id="adj-ticket-id" label={linkedTicketLabel}>
            <input
              id="adj-ticket-id"
              type="text"
              placeholder="Optional ticket ID"
              value={adjTicketId}
              onChange={(e) => setAdjTicketId(e.target.value)}
              className={`${oeInputClass} font-mono`}
            />
          </FormField>

          <FormField id="adj-reason" label={reasonLabel} required>
            <textarea
              id="adj-reason"
              required
              rows={3}
              placeholder="Explain adjustment or petty cash settlement..."
              value={adjReason}
              onChange={(e) => setAdjReason(e.target.value)}
              className={oeTextareaClass}
            />
          </FormField>

          <div className="flex gap-2.5 pt-1">
            <Button type="button" variant="outline" size="md" fullWidth onClick={onClose}>
              {cancelLabel}
            </Button>
            <Button type="submit" variant="primary" size="md" fullWidth loading={submitting}>
              {commitLabel}
            </Button>
          </div>
        </form>
      </div>
    </AccessibleDialog>
  );
}
