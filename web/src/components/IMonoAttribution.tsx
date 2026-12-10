"use client";

import React, { useState } from "react";

interface IMonoAttributionProps {
  compact?: boolean;
  prefixText?: string;
  onLightSurface?: boolean;
  className?: string;
}

export default function IMonoAttribution({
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
      title="Visit iMono"
      aria-label="Developed by iMono"
      className={`relative z-10 pointer-events-auto inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer rounded-lg px-2.5 py-1.5 text-[11px] transition-opacity hover:opacity-80 ${
        onLightSurface
          ? "text-slate-500 hover:text-slate-800"
          : "text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200"
      } ${className}`}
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
          className={`h-7 w-auto object-contain ${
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
    </a>
  );
}
