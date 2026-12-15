"use client";

import React, { createContext, useContext, useState, useCallback, useMemo } from "react";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";

export type ToastVariant = "success" | "error" | "info";

interface ToastItem {
  id: string;
  variant: ToastVariant;
  message: string;
}

interface ToastContextType {
  showToast: (variant: ToastVariant, message: string) => void;
  toast: {
    success: (message: string) => void;
    error: (message: string) => void;
    info: (message: string) => void;
  };
}

const ToastContext = createContext<ToastContextType>({
  showToast: () => {},
  toast: {
    success: () => {},
    error: () => {},
    info: () => {},
  },
});

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    (variant: ToastVariant, message: string) => {
      const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, variant, message }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 4000);
    },
    []
  );

  const toast = useMemo(
    () => ({
      success: (msg: string) => showToast("success", msg),
      error: (msg: string) => showToast("error", msg),
      info: (msg: string) => showToast("info", msg),
    }),
    [showToast]
  );

  return (
    <ToastContext.Provider value={{ showToast, toast }}>
      {children}
      {/* Organic Expressive Toast Stack */}
      <div
        aria-live="polite"
        className="fixed bottom-24 lg:bottom-5 right-4 sm:right-5 z-[100] flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] pointer-events-none no-print"
      >
        {toasts.map((item) => (
          <div
            key={item.id}
            role="status"
            className={`pointer-events-auto flex items-center gap-2.5 px-4 py-3 rounded-card border-[1.5px] bg-surface-container-lowest text-fg shadow-lg text-sm font-medium transition-all ${
              item.variant === "success"
                ? "border-success/40"
                : item.variant === "error"
                ? "border-danger/45"
                : "border-outline-variant"
            }`}
          >
            {item.variant === "success" ? (
              <CheckCircle2 className="w-5 h-5 text-success shrink-0" aria-hidden="true" />
            ) : item.variant === "error" ? (
              <AlertCircle className="w-5 h-5 text-danger shrink-0" aria-hidden="true" />
            ) : (
              <Info className="w-5 h-5 text-primary shrink-0" aria-hidden="true" />
            )}
            <span className="flex-1 leading-snug">{item.message}</span>
            <button
              type="button"
              onClick={() => dismiss(item.id)}
              aria-label="Dismiss notification"
              className="min-h-[40px] min-w-[40px] -mr-1.5 inline-flex items-center justify-center rounded-icon text-fg-muted hover:text-fg hover:bg-surface-container transition-colors"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
