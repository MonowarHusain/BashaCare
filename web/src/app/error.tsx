"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { AlertCircle, RotateCw, Home } from "lucide-react";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Web app route error boundary:", error);
  }, [error]);

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4 text-foreground">
      <div className="w-full max-w-md oe-card p-6 sm:p-8 space-y-5 text-center">
        <div className="inline-flex p-3 oe-icon-box bg-danger-container border border-danger/30 text-on-danger-container mx-auto">
          <AlertCircle className="w-6 h-6" />
        </div>
        <div>
          <h1 className="type-headline-md text-fg">Something went wrong</h1>
          <p className="text-sm text-fg-muted mt-1.5">
            An unexpected error occurred while rendering this view.
          </p>
        </div>

        {error.message && (
          <div className="p-3 rounded-button bg-surface-container-low border border-outline-variant text-xs font-mono text-danger break-all text-left">
            {error.message}
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => reset()}
            className="flex-1 oe-btn-standard px-4 bg-primary hover:bg-primary-hover text-on-primary text-sm font-bold inline-flex items-center justify-center gap-1.5"
          >
            <RotateCw className="w-4 h-4" />
            <span>Try Again</span>
          </button>
          <Link
            href="/dashboard"
            className="flex-1 oe-btn-standard px-4 bg-secondary-container hover:bg-surface-variant text-on-secondary-container border border-outline-variant text-sm font-bold inline-flex items-center justify-center gap-1.5"
          >
            <Home className="w-4 h-4" />
            <span>Dashboard</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
