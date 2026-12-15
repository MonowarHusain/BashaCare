"use client";

import React from "react";
import { Loader2, Square, Volume2 } from "lucide-react";
import type { Language } from "@/lib/i18n";

interface AudioReadButtonProps {
  isPlaying: boolean;
  isLoading?: boolean;
  isSupported?: boolean;
  lang?: Language;
  listenLabel?: string;
  stopLabel?: string;
  loadingLabel?: string;
  onPlay: () => void;
  onStop: () => void;
  variant?: "primary" | "secondary" | "peach" | "outline";
  className?: string;
  ariaLabel?: string;
}

const VARIANT_MAP = {
  primary:
    "bg-primary hover:bg-primary-hover text-on-primary border-transparent",
  secondary:
    "bg-secondary-container hover:bg-secondary-container/80 text-on-secondary-container border-outline-variant",
  peach:
    "bg-tertiary-container hover:bg-tertiary-container/85 text-on-tertiary-container border-tertiary/25",
  outline:
    "bg-surface-container-lowest hover:bg-surface-container text-fg border-outline-variant",
};

export function AudioReadButton({
  isPlaying,
  isLoading = false,
  isSupported = true,
  lang = "en",
  listenLabel,
  stopLabel,
  loadingLabel,
  onPlay,
  onStop,
  variant = "secondary",
  className = "",
  ariaLabel,
}: AudioReadButtonProps) {
  const active = isPlaying || isLoading;
  const resolvedListen =
    listenLabel ?? (lang === "bn" ? "শুনুন" : "Listen");
  const resolvedStop =
    stopLabel ?? (lang === "bn" ? "থামান" : "Stop");
  const resolvedLoading =
    loadingLabel ?? (lang === "bn" ? "প্রস্তুত হচ্ছে..." : "Preparing...");

  const handleClick = () => {
    if (active) {
      onStop();
    } else {
      onPlay();
    }
  };

  return (
    <button
      type="button"
      disabled={!isSupported && !active}
      onClick={handleClick}
      aria-pressed={active}
      aria-label={
        ariaLabel || (active ? resolvedStop : resolvedListen)
      }
      className={`oe-btn-standard px-4 py-2 border-[1.5px] inline-flex items-center justify-center gap-2 text-sm font-bold whitespace-nowrap ${
        active
          ? "bg-danger-container border-danger/45 text-on-danger-container hover:bg-danger-container/90"
          : VARIANT_MAP[variant]
      } ${className}`}
    >
      {isLoading ? (
        <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
      ) : isPlaying ? (
        <Square className="w-4 h-4 fill-current shrink-0" aria-hidden="true" />
      ) : (
        <Volume2 className="w-4 h-4 shrink-0" aria-hidden="true" />
      )}
      <span>
        {isLoading
          ? resolvedLoading
          : isPlaying
          ? resolvedStop
          : resolvedListen}
      </span>
    </button>
  );
}

export default AudioReadButton;
