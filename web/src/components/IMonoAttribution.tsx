"use client";

import React, { useState } from "react";

interface IMonoAttributionProps {
  compact?: boolean;
  prefixText?: string;
  onLightSurface?: boolean;
  className?: string;
}

export default function IMonoAttribution({
  compact = false,
  prefixText,
  onLightSurface = false,
  className = "",
}: IMonoAttributionProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <a
      href="https://imono.pro.bd"
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Developed by iMono (imono.pro.bd)"
      className={`inline-flex flex-wrap items-center justify-center gap-1.5 text-[11px] ${
        onLightSurface
          ? "text-slate-500 hover:text-slate-800"
          : "text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200"
      } transition-colors ${className}`}
    >
      {prefixText && (
        <>
          <span>{prefixText}</span>
          <span aria-hidden="true">•</span>
        </>
      )}
      <span>Developed by</span>
      {!imgFailed ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src="/images/imono-logo.png"
          alt="iMono"
          onError={() => setImgFailed(true)}
          className={`${compact ? "h-4" : "h-5"} w-auto object-contain ${
            onLightSurface ? "" : "dark:invert print:invert-0"
          }`}
        />
      ) : (
        <span
          className={`font-semibold ${
            onLightSurface ? "text-slate-800" : "text-zinc-800 dark:text-zinc-100"
          }`}
        >
          iMono
        </span>
      )}
      {!compact && (
        <>
          <span aria-hidden="true">•</span>
          <span className="font-medium">imono.pro.bd</span>
        </>
      )}
    </a>
  );
}
