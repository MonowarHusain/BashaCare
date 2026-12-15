"use client";

import React, { useEffect, useRef } from "react";
import { X } from "lucide-react";

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled]):not([aria-disabled='true'])",
  "textarea:not([disabled])",
  "input:not([disabled]):not([type='hidden'])",
  "select:not([disabled])",
  "[tabindex]:not([tabindex='-1'])",
].join(", ");

interface AccessibleDialogProps {
  open: boolean;
  onClose: () => void;
  titleId: string;
  descriptionId?: string;
  variant?: "modal" | "drawer";
  maxWidthClass?: string;
  disableBackdropClose?: boolean;
  disableEscape?: boolean;
  zIndexClass?: string;
  className?: string;
  children: React.ReactNode;
}

export function AccessibleDialog({
  open,
  onClose,
  titleId,
  descriptionId,
  variant = "modal",
  maxWidthClass = "max-w-lg",
  disableBackdropClose = false,
  disableEscape = false,
  zIndexClass = "z-[80]",
  className = "",
  children,
}: AccessibleDialogProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const focusTimer = window.setTimeout(() => {
      const root = containerRef.current;
      if (!root) return;
      const focusables = root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR);
      if (focusables.length > 0) {
        focusables[0].focus();
      } else {
        root.focus();
      }
    }, 10);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !disableEscape) {
        e.stopPropagation();
        onClose();
        return;
      }

      if (e.key === "Tab") {
        const root = containerRef.current;
        if (!root) return;
        const focusables = Array.from(
          root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
        ).filter((el) => el.offsetParent !== null || el === document.activeElement);

        if (focusables.length === 0) {
          e.preventDefault();
          root.focus();
          return;
        }

        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement;

        if (e.shiftKey) {
          if (active === first || !root.contains(active)) {
            e.preventDefault();
            last.focus();
          }
        } else if (active === last || !root.contains(active)) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener("keydown", onKeyDown, true);
      if (previousFocusRef.current && previousFocusRef.current.isConnected) {
        previousFocusRef.current.focus();
      }
    };
  }, [open, disableEscape, onClose]);

  if (!open) return null;

  return (
    <div
      className={`fixed inset-0 ${zIndexClass} bg-black/50 backdrop-blur-[1px] flex no-print ${
        variant === "drawer"
          ? "justify-end"
          : "items-center justify-center p-4 overflow-y-auto"
      }`}
      onClick={() => {
        if (!disableBackdropClose) onClose();
      }}
    >
      <div
        ref={containerRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className={
          variant === "drawer"
            ? `w-full sm:w-[520px] max-w-full h-full bg-surface-container-lowest border-l border-outline-variant shadow-2xl flex flex-col outline-none ${className}`
            : `w-full ${maxWidthClass} rounded-feature border-[1.5px] border-outline-variant bg-surface-container-lowest text-fg shadow-2xl outline-none ${className}`
        }
      >
        {children}
      </div>
    </div>
  );
}

export function DialogCloseButton({
  onClick,
  disabled = false,
  ariaLabel = "Close dialog",
}: {
  onClick: () => void;
  disabled?: boolean;
  ariaLabel?: string;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-label={ariaLabel}
      className="min-h-touch min-w-[48px] inline-flex items-center justify-center rounded-button border border-outline-variant bg-surface-container-lowest hover:bg-surface-container text-fg-muted hover:text-fg transition-colors disabled:opacity-50 shrink-0"
    >
      <X className="w-5 h-5" aria-hidden="true" />
    </button>
  );
}

export default AccessibleDialog;
