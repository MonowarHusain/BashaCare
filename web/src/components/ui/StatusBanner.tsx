"use client";

import React, { useEffect, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
  Loader2,
  RefreshCw,
  WifiOff,
} from "lucide-react";
import { usePreferences } from "@/context/PreferencesContext";

export type StatusBannerVariant =
  | "info"
  | "success"
  | "warning"
  | "error"
  | "offline"
  | "loading";

interface StatusBannerProps {
  variant?: StatusBannerVariant;
  title?: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

const VARIANT_STYLES: Record<
  StatusBannerVariant,
  { container: string; icon: React.ReactNode }
> = {
  info: {
    container:
      "bg-secondary-container/75 border-outline-variant text-on-secondary-container",
    icon: <Info className="w-5 h-5 text-primary shrink-0" aria-hidden="true" />,
  },
  success: {
    container:
      "bg-success-container border-success/30 text-on-success-container",
    icon: (
      <CheckCircle2
        className="w-5 h-5 text-success shrink-0"
        aria-hidden="true"
      />
    ),
  },
  warning: {
    container:
      "bg-warning-container border-warning/30 text-on-warning-container",
    icon: (
      <AlertTriangle
        className="w-5 h-5 text-warning shrink-0"
        aria-hidden="true"
      />
    ),
  },
  error: {
    container:
      "bg-danger-container/85 border-danger/35 text-on-danger-container",
    icon: (
      <AlertCircle className="w-5 h-5 text-danger shrink-0" aria-hidden="true" />
    ),
  },
  offline: {
    container:
      "bg-tertiary-container border-tertiary/30 text-on-tertiary-container",
    icon: (
      <WifiOff className="w-5 h-5 text-tertiary shrink-0" aria-hidden="true" />
    ),
  },
  loading: {
    container:
      "bg-surface-container-low border-outline-variant text-fg",
    icon: (
      <Loader2
        className="w-5 h-5 text-primary animate-spin shrink-0"
        aria-hidden="true"
      />
    ),
  },
};

export function StatusBanner({
  variant = "info",
  title,
  message,
  actionLabel,
  onAction,
  className = "",
}: StatusBannerProps) {
  const style = VARIANT_STYLES[variant];
  const role = variant === "error" || variant === "offline" ? "alert" : "status";

  return (
    <div
      role={role}
      className={`rounded-card border-[1.5px] px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 ${style.container} ${className}`}
    >
      <div className="flex items-start gap-3 min-w-0 flex-1">
        <div className="mt-0.5">{style.icon}</div>
        <div className="min-w-0 space-y-0.5">
          {title && <div className="text-sm font-bold leading-snug">{title}</div>}
          <p className="text-sm leading-relaxed opacity-95">{message}</p>
        </div>
      </div>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="oe-btn-standard px-4 py-2 bg-surface-container-lowest text-fg border-[1.5px] border-outline-variant hover:bg-surface-container text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
        >
          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{actionLabel}</span>
        </button>
      )}
    </div>
  );
}

export function useOnlineStatus(): boolean {
  const [online, setOnline] = useState(true);

  useEffect(() => {
    if (typeof window === "undefined") return;
    setOnline(navigator.onLine);
    const handleOnline = () => setOnline(true);
    const handleOffline = () => setOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  return online;
}

export function OfflineStatusBanner({ className = "" }: { className?: string }) {
  const isOnline = useOnlineStatus();
  const { lang } = usePreferences();

  if (isOnline) return null;

  return (
    <StatusBanner
      variant="offline"
      className={className}
      title={lang === "bn" ? "ইন্টারনেট সংযোগ বিচ্ছিন্ন" : "You are offline"}
      message={
        lang === "bn"
          ? "সংযোগ ফিরে এলে সংরক্ষিত তথ্য ও বার্তা স্বয়ংক্রিয়ভাবে সিঙ্ক হবে।"
          : "Live updates pause while offline. Your view will sync automatically when reconnected."
      }
    />
  );
}

export default StatusBanner;
