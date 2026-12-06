"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import Navbar from "@/components/Navbar";
import TicketWorkspace from "@/components/TicketWorkspace";
import { Loader2 } from "lucide-react";

export default function DashboardPage() {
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

  if (authLoading || (!user && !authLoading) || profile?.mustChangePassword) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-sky-700" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col text-slate-900">
      <Navbar />
      <TicketWorkspace mode="dashboard" />
    </div>
  );
}
