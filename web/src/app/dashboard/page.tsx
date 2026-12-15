"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { usePreferences } from "@/context/PreferencesContext";
import { getRoleFlags } from "@/lib/rbac";
import AppShell from "@/components/AppShell";
import DashboardView from "@/components/DashboardView";
import { DashboardPageSkeleton } from "@/components/ui/BashaCareSkeleton";

export default function DashboardPage() {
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
    return <DashboardPageSkeleton />;
  }

  const { isManagerOrAdmin } = getRoleFlags(
    activeMembership?.role || profile?.role,
    activeMembership?.isFoundingOwner
  );

  return (
    <AppShell
      title={
        isManagerOrAdmin
          ? lang === "bn"
            ? "ড্যাশবোর্ড"
            : "Dashboard"
          : lang === "bn"
          ? "হোম"
          : "Home"
      }
      subtitle={
        isManagerOrAdmin
          ? lang === "bn"
            ? "ভবন পরিচালনা ও অনুমোদন"
            : "Executive Operations & Approvals"
          : activeMembership.buildingName
      }
    >
      <DashboardView />
    </AppShell>
  );
}
