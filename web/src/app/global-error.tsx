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
      <body className="min-h-screen bg-background flex items-center justify-center p-4 text-foreground font-sans">
        <div className="w-full max-w-md oe-card p-6 sm:p-8 space-y-4 text-center">
          <h1 className="type-headline-md text-fg">BashaCare Application Error</h1>
          <p className="text-sm text-fg-muted">
            A root layout error occurred. Please retry loading the portal.
          </p>
          {error.message && (
            <div className="p-3 rounded-button bg-surface-container-low border border-outline-variant text-xs font-mono text-danger break-all text-left">
              {error.message}
            </div>
          )}
          <button
            type="button"
            onClick={() => reset()}
            className="w-full oe-btn-standard px-4 bg-primary hover:bg-primary-hover text-on-primary text-sm font-bold"
          >
            Retry
          </button>
        </div>
      </body>
    </html>
  );
}
