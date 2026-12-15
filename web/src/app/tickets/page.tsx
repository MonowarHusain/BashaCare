"use client";

import React, { Suspense, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { usePreferences } from "@/context/PreferencesContext";
import AppShell from "@/components/AppShell";
import TicketsView from "@/components/TicketsView";
import { TableLedgerSkeleton } from "@/components/ui/BashaCareSkeleton";

export default function TicketsPage() {
  const router = useRouter();
  const { user, profile, activeMembership, loading: authLoading, isEmailVerified } = useAuth();
  const { lang } = usePreferences();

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
    <AppShell
      title={lang === "bn" ? "মেরামত" : "Repairs"}
      subtitle={
        lang === "bn"
          ? "সক্রিয় ও সম্পন্ন মেরামত তালিকা, যাচাই এবং বার্তা"
          : "Track active repairs, review completed work, and verify closure"
      }
    >
      <Suspense fallback={<TableLedgerSkeleton />}>
        <TicketsView />
      </Suspense>
    </AppShell>
  );
}
