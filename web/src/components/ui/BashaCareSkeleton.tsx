import React from "react";

interface SkeletonCardProps {
  className?: string;
}

export function BashaCareSkeletonCard({ className = "" }: SkeletonCardProps) {
  return (
    <div
      className={`bg-surface-container-lowest border-[1.5px] border-outline-variant rounded-card p-4 sm:p-5 animate-pulse ${className}`}
    >
      <div className="flex items-center justify-between gap-3 mb-3">
        <div className="h-3.5 w-24 rounded-md bg-surface-container-high" />
        <div className="h-6 w-14 rounded-pill bg-surface-container" />
      </div>
      <div className="h-7 w-28 rounded-lg bg-surface-container-high tabular-nums mb-2" />
      <div className="h-3 w-36 rounded-md bg-surface-container" />
    </div>
  );
}

export function DashboardPageSkeleton() {
  return (
    <div className="min-h-screen bg-background p-4 sm:p-6 lg:p-8">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 animate-pulse">
          <div className="space-y-2">
            <div className="h-6 w-48 rounded-lg bg-surface-container-high" />
            <div className="h-3.5 w-64 rounded-md bg-surface-container" />
          </div>
          <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-pill bg-surface-container border-[1.5px] border-outline-variant text-xs font-semibold text-fg-muted">
            <span className="w-2 h-2 rounded-full bg-primary animate-ping" />
            <span>Loading...</span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <BashaCareSkeletonCard />
          <BashaCareSkeletonCard />
          <BashaCareSkeletonCard />
          <BashaCareSkeletonCard />
        </div>

        <div className="bg-surface-container-lowest border-[1.5px] border-outline-variant rounded-card p-4 sm:p-5 space-y-4 animate-pulse">
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-outline-variant">
            <div className="h-4 w-40 rounded-md bg-surface-container-high" />
            <div className="h-7 w-24 rounded-button bg-surface-container" />
          </div>
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="flex items-center justify-between gap-4 py-2.5 border-b last:border-b-0 border-outline-variant/60"
            >
              <div className="space-y-1.5 flex-1">
                <div className="h-4 w-2/3 max-w-xs rounded-md bg-surface-container-high" />
                <div className="h-3 w-1/2 max-w-[12rem] rounded-md bg-surface-container" />
              </div>
              <div className="h-7 w-20 rounded-pill bg-surface-container shrink-0" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function TableLedgerSkeleton() {
  return (
    <div className="min-h-screen bg-background p-4 sm:p-6 lg:p-8">
      <div className="max-w-6xl mx-auto space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 animate-pulse">
          <div className="space-y-2">
            <div className="h-6 w-44 rounded-lg bg-surface-container-high" />
            <div className="h-3.5 w-56 rounded-md bg-surface-container" />
          </div>
          <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-pill bg-surface-container border-[1.5px] border-outline-variant text-xs font-semibold text-fg-muted">
            <span className="w-2 h-2 rounded-full bg-primary animate-ping" />
            <span>Loading...</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 animate-pulse">
          <div className="h-10 w-24 rounded-button bg-surface-container-high" />
          <div className="h-10 w-28 rounded-button bg-surface-container" />
          <div className="h-10 w-24 rounded-button bg-surface-container" />
          <div className="h-10 flex-1 min-w-[180px] max-w-xs rounded-button bg-surface-container ml-auto" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <BashaCareSkeletonCard />
          <BashaCareSkeletonCard />
          <BashaCareSkeletonCard />
        </div>

        <div className="bg-surface-container-lowest border-[1.5px] border-outline-variant rounded-card overflow-hidden animate-pulse">
          <div className="px-4 py-3 border-b border-outline-variant flex items-center justify-between gap-4">
            <div className="h-3.5 w-32 rounded bg-surface-container-high" />
            <div className="h-3.5 w-20 rounded bg-surface-container-high" />
          </div>
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="px-4 py-3.5 border-b last:border-b-0 border-outline-variant/60 flex items-center justify-between gap-4"
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <div className="h-8 w-14 rounded-icon bg-surface-container shrink-0" />
                <div className="space-y-1.5 flex-1">
                  <div className="h-4 w-48 max-w-full rounded bg-surface-container-high" />
                  <div className="h-3 w-32 rounded bg-surface-container" />
                </div>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <div className="h-5 w-20 rounded-md bg-surface-container-high tabular-nums" />
                <div className="h-6 w-16 rounded-pill bg-surface-container" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
