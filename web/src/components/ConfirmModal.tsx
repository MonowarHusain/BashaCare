"use client";

import React, { useId } from "react";
import { AlertTriangle } from "lucide-react";
import AccessibleDialog, {
  DialogCloseButton,
} from "@/components/ui/AccessibleDialog";
import Button from "@/components/ui/Button";

interface ConfirmModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function ConfirmModal({
  open,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  destructive = false,
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  const titleId = useId();
  const descId = useId();

  return (
    <AccessibleDialog
      open={open}
      onClose={() => !loading && onCancel()}
      titleId={titleId}
      descriptionId={descId}
      maxWidthClass="max-w-md"
      zIndexClass="z-[90]"
      disableBackdropClose={loading}
      disableEscape={loading}
      className="p-5 sm:p-6 space-y-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div
            className={`w-11 h-11 rounded-icon flex items-center justify-center shrink-0 border ${
              destructive
                ? "bg-danger-container text-on-danger-container border-danger/30"
                : "bg-secondary-container text-on-secondary-container border-outline-variant"
            }`}
          >
            <AlertTriangle className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h3 id={titleId} className="type-title-md text-fg">
              {title}
            </h3>
            <p id={descId} className="text-sm text-fg-muted leading-relaxed">
              {description}
            </p>
          </div>
        </div>
        <DialogCloseButton onClick={onCancel} disabled={loading} />
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
        <Button
          variant="outline"
          size="md"
          disabled={loading}
          onClick={onCancel}
        >
          {cancelLabel}
        </Button>
        <Button
          variant={destructive ? "destructive" : "primary"}
          size="md"
          loading={loading}
          onClick={onConfirm}
        >
          {confirmLabel}
        </Button>
      </div>
    </AccessibleDialog>
  );
}
