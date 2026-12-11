"use client";

import React, { Suspense, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import AppShell from "@/components/AppShell";
import TicketsView from "@/components/TicketsView";
import { TableLedgerSkeleton } from "@/components/ui/BashaCareSkeleton";

export default function TicketsPage() {
  const router = useRouter();
  const { user, profile, activeMembership, loading: authLoading, isEmailVerified } = useAuth();

  useEffect(() => {
    if (!authLoading) {
      if (!user) {
        router.push("/login");
      } else if (!isEmailVerified) {
        router.push("/verify-email");
      } else if (profile?.mustChangePassword) {
        router.push("/complete-profile");
      } else if (!activeMembership || activeMembership.status !== "approved") {
        router.push("/onboarding");
      }
    }
  }, [user, profile?.mustChangePassword, authLoading, isEmailVerified, activeMembership, router]);

  if (
    authLoading ||
    !user ||
    !isEmailVerified ||
    profile?.mustChangePassword ||
    !activeMembership ||
    activeMembership.status !== "approved"
  ) {
    return <TableLedgerSkeleton />;
  }

  return (
    <AppShell title="Tickets" subtitle="Filter, inspect & verify maintenance jobs">
      <Suspense fallback={<TableLedgerSkeleton />}>
        <TicketsView />
      </Suspense>
    </AppShell>
  );
}
