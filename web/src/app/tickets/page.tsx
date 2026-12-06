"use client";

import React, { Suspense, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import AppShell from "@/components/AppShell";
import TicketsView from "@/components/TicketsView";
import { Loader2 } from "lucide-react";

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
    return (
      <div className="min-h-screen bg-[#FBFBFD] dark:bg-[#0B0B0D] flex items-center justify-center">
        <Loader2 className="w-7 h-7 animate-spin text-[#007AFF]" />
      </div>
    );
  }

  return (
    <AppShell title="Tickets" subtitle="Filter, inspect & verify maintenance jobs">
      <Suspense
        fallback={
          <div className="py-12 flex justify-center">
            <Loader2 className="w-6 h-6 animate-spin text-[#007AFF]" />
          </div>
        }
      >
        <TicketsView />
      </Suspense>
    </AppShell>
  );
}
