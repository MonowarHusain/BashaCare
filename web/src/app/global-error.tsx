"use client";

import React, { useEffect } from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Global error boundary:", error);
  }, [error]);

  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 flex items-center justify-center p-4 text-slate-900 font-sans">
        <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-4 text-center">
          <h1 className="text-lg font-black text-slate-900">BashaCare Application Error</h1>
          <p className="text-xs text-slate-500">
            A root layout error occurred. Please retry loading the portal.
          </p>
          {error.message && (
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] font-mono text-red-700 break-all text-left">
              {error.message}
            </div>
          )}
          <button
            type="button"
            onClick={() => reset()}
            className="w-full py-2.5 px-4 bg-sky-700 hover:bg-sky-800 text-white text-xs font-bold rounded-xl transition-all"
          >
            Retry
          </button>
        </div>
      </body>
    </html>
  );
}
