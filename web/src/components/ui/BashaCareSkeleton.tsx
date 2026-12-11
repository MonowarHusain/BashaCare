import React from "react";

interface SkeletonCardProps {
  className?: string;
}

export function BashaCareSkeletonCard({ className = "" }: SkeletonCardProps) {
  return (
    <div
      className={`bg-[#FBFBFD] dark:bg-[#0B0B0D] border-[1.5px] border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 animate-pulse ${className}`}
    >
      <div className="flex items-center justify-between gap-3 mb-3">
        <div className="h-3.5 w-24 rounded-md bg-slate-200 dark:bg-slate-800" />
        <div className="h-6 w-14 rounded-full bg-slate-200/80 dark:bg-slate-800/80" />
      </div>
      <div className="h-7 w-28 rounded-lg bg-slate-200 dark:bg-slate-800 tabular-nums mb-2" />
      <div className="h-3 w-36 rounded-md bg-slate-200/70 dark:bg-slate-800/70" />
    </div>
  );
}

export function DashboardPageSkeleton() {
  return (
    <div className="min-h-screen bg-[#FBFBFD] dark:bg-[#0B0B0D] p-4 sm:p-6 lg:p-8">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Top header with calm Loading badge */}
        <div className="flex flex-wrap items-center justify-between gap-3 animate-pulse">
          <div className="space-y-2">
            <div className="h-6 w-48 rounded-lg bg-slate-200 dark:bg-slate-800" />
            <div className="h-3.5 w-64 rounded-md bg-slate-200/70 dark:bg-slate-800/70" />
          </div>
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-100 dark:bg-slate-900 border-[1.5px] border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-600 dark:text-slate-300">
            <span className="w-2 h-2 rounded-full bg-[#007AFF] animate-ping" />
            <span>Loading...</span>
          </div>
        </div>

        {/* KPI Cards Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <BashaCareSkeletonCard />
          <BashaCareSkeletonCard />
          <BashaCareSkeletonCard />
          <BashaCareSkeletonCard />
        </div>

        {/* Priority List & Action Panel Skeleton */}
        <div className="bg-[#FBFBFD] dark:bg-[#0B0B0D] border-[1.5px] border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4 animate-pulse">
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
            <div className="h-4 w-40 rounded-md bg-slate-200 dark:bg-slate-800" />
            <div className="h-7 w-24 rounded-lg bg-slate-200/80 dark:bg-slate-800/80" />
          </div>
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="flex items-center justify-between gap-4 py-2.5 border-b last:border-b-0 border-slate-200/70 dark:border-slate-800/70"
            >
              <div className="space-y-1.5 flex-1">
                <div className="h-4 w-2/3 max-w-xs rounded-md bg-slate-200 dark:bg-slate-800" />
                <div className="h-3 w-1/2 max-w-[12rem] rounded-md bg-slate-200/70 dark:bg-slate-800/70" />
              </div>
              <div className="h-7 w-20 rounded-full bg-slate-200/80 dark:bg-slate-800/80 shrink-0" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function TableLedgerSkeleton() {
  return (
    <div className="min-h-screen bg-[#FBFBFD] dark:bg-[#0B0B0D] p-4 sm:p-6 lg:p-8">
      <div className="max-w-6xl mx-auto space-y-5">
        {/* Title & Filter Bar Skeleton */}
        <div className="flex flex-wrap items-center justify-between gap-3 animate-pulse">
          <div className="space-y-2">
            <div className="h-6 w-44 rounded-lg bg-slate-200 dark:bg-slate-800" />
            <div className="h-3.5 w-56 rounded-md bg-slate-200/70 dark:bg-slate-800/70" />
          </div>
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-100 dark:bg-slate-900 border-[1.5px] border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-600 dark:text-slate-300">
            <span className="w-2 h-2 rounded-full bg-[#007AFF] animate-ping" />
            <span>Loading...</span>
          </div>
        </div>

        {/* Filter Chips */}
        <div className="flex flex-wrap items-center gap-2 animate-pulse">
          <div className="h-9 w-24 rounded-xl bg-slate-200 dark:bg-slate-800" />
          <div className="h-9 w-28 rounded-xl bg-slate-200/80 dark:bg-slate-800/80" />
          <div className="h-9 w-24 rounded-xl bg-slate-200/70 dark:bg-slate-800/70" />
          <div className="h-9 flex-1 min-w-[180px] max-w-xs rounded-xl bg-slate-200/60 dark:bg-slate-800/60 ml-auto" />
        </div>

        {/* Tabular Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <BashaCareSkeletonCard />
          <BashaCareSkeletonCard />
          <BashaCareSkeletonCard />
        </div>

        {/* Ledger / Table Rows */}
        <div className="bg-[#FBFBFD] dark:bg-[#0B0B0D] border-[1.5px] border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden animate-pulse">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
            <div className="h-3.5 w-32 rounded bg-slate-200 dark:bg-slate-800" />
            <div className="h-3.5 w-20 rounded bg-slate-200 dark:bg-slate-800" />
          </div>
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="px-4 py-3.5 border-b last:border-b-0 border-slate-200/70 dark:border-slate-800/70 flex items-center justify-between gap-4"
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <div className="h-8 w-14 rounded-lg bg-slate-200/80 dark:bg-slate-800/80 shrink-0" />
                <div className="space-y-1.5 flex-1">
                  <div className="h-4 w-48 max-w-full rounded bg-slate-200 dark:bg-slate-800" />
                  <div className="h-3 w-32 rounded bg-slate-200/70 dark:bg-slate-800/70" />
                </div>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <div className="h-5 w-20 rounded-md bg-slate-200 dark:bg-slate-800 tabular-nums" />
                <div className="h-6 w-16 rounded-full bg-slate-200/80 dark:bg-slate-800/80" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
