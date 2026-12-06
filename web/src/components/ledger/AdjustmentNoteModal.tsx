"use client";

import React, { useState } from "react";
import { doc, setDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useToast } from "@/components/ToastProvider";
import { FileBadge, X } from "lucide-react";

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
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white dark:bg-[#141417] rounded-2xl border border-slate-200 dark:border-[#26262c] p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <FileBadge className="w-5 h-5 text-[#007AFF]" />
            <h3 className="text-base font-bold text-slate-900 dark:text-zinc-100">
              {titleLabel}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-2">
            {(["credit", "debit"] as const).map((tp) => (
              <button
                key={tp}
                type="button"
                onClick={() => setAdjType(tp)}
                className={`py-2 rounded-lg text-xs font-semibold border capitalize ${
                  adjType === tp
                    ? tp === "credit"
                      ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300"
                      : "border-red-500 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300"
                    : "border-slate-200 dark:border-[#26262c] text-slate-600 dark:text-zinc-400"
                }`}
              >
                {tp === "credit" ? "Credit (+)" : "Debit (−)"}
              </button>
            ))}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
              {amountLabel} *
            </label>
            <input
              type="number"
              required
              placeholder="e.g. 1500"
              value={adjAmount}
              onChange={(e) => setAdjAmount(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-[#26262c] bg-slate-50 dark:bg-[#19191d] text-xs font-mono font-bold text-slate-900 dark:text-zinc-100 focus:ring-2 focus:ring-[#007AFF] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
              {linkedTicketLabel}
            </label>
            <input
              type="text"
              placeholder="Optional ticket ID"
              value={adjTicketId}
              onChange={(e) => setAdjTicketId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-[#26262c] bg-slate-50 dark:bg-[#19191d] text-xs font-mono text-slate-900 dark:text-zinc-100 focus:ring-2 focus:ring-[#007AFF] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
              {reasonLabel} *
            </label>
            <textarea
              required
              rows={3}
              placeholder="Explain adjustment or petty cash settlement..."
              value={adjReason}
              onChange={(e) => setAdjReason(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-[#26262c] bg-slate-50 dark:bg-[#19191d] text-xs text-slate-900 dark:text-zinc-100 focus:ring-2 focus:ring-[#007AFF] focus:outline-none"
            />
          </div>

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2 rounded-lg border border-slate-200 dark:border-[#26262c] text-xs font-semibold text-slate-700 dark:text-zinc-300"
            >
              {cancelLabel}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 py-2 rounded-lg bg-[#007AFF] hover:bg-[#0062cc] text-white text-xs font-semibold disabled:opacity-50"
            >
              {submitting ? "Saving..." : commitLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
