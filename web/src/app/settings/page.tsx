"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { EmailAuthProvider, reauthenticateWithCredential, updatePassword } from "firebase/auth";
import { doc, updateDoc } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { BuildingMembership, useAuth } from "@/context/AuthContext";
import { useI18n } from "@/context/I18nContext";
import { formatTaka, toLocaleDigits } from "@/lib/formatters";
import { getAssignedFlats, getRoleFlags } from "@/lib/rbac";
import { usePreferences } from "@/context/PreferencesContext";
import { useToast } from "@/components/ToastProvider";
import AppShell from "@/components/AppShell";
import ConfirmModal from "@/components/ConfirmModal";
import {
  clearDhakaDemoData,
  ClearDemoResult,
  DEMO_PASSWORD,
  DEMO_USERS,
  seedDhakaDemoData,
  SeedDemoProgress,
  SeedDemoResult,
} from "@/lib/seedDemoData";
import {
  AlertTriangle,
  Building2,
  Check,
  CheckCircle,
  ChevronDown,
  ChevronRight,
  Copy,
  Database,
  Edit3,
  Globe,
  Home,
  KeyRound,
  Loader2,
  LogOut,
  Monitor,
  Shield,
  Trash2,
  Type,
  Users,
  X,
} from "lucide-react";

function getInitials(name: string): string {
  const parts = (name || "U").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "U";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function SettingsPage() {
  const router = useRouter();
  const {
    user,
    profile,
    activeBuildingId,
    activeMembership,
    switchBuilding,
    refreshProfile,
    logout,
    loading: authLoading,
    isEmailVerified,
  } = useAuth();
  const { t } = useI18n();
  const { theme, lang, textScale, setTheme, setLang, setTextScale } = usePreferences();
  const { toast } = useToast();

  // Edit Profile Modal
  const [editProfileOpen, setEditProfileOpen] = useState(false);
  const [editFullName, setEditFullName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  // Switch Building state
  const [switchingBuildingId, setSwitchingBuildingId] = useState<string | null>(null);

  // Change Password Modal
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [changingPassword, setChangingPassword] = useState(false);

  // Sign Out Confirm Modal
  const [signOutConfirmOpen, setSignOutConfirmOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  // Admin Utilities Accordion (collapsed by default)
  const [adminUtilitiesOpen, setAdminUtilitiesOpen] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [confirmAction, setConfirmAction] = useState<"seed" | "clear" | null>(null);
  const [liveProgress, setLiveProgress] = useState<SeedDemoProgress | null>(null);
  const [seedResult, setSeedResult] = useState<SeedDemoResult | null>(null);
  const [clearResult, setClearResult] = useState<ClearDemoResult | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const { isAdmin, isManagerOrAdmin, normalizedRole: activeRole } = getRoleFlags(
    activeMembership?.role || profile?.role,
    activeMembership?.isFoundingOwner
  );

  const isAuthorized = Boolean(
    user && isEmailVerified && !profile?.mustChangePassword && activeMembership?.status === "approved"
  );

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

  const approvedBuildings = useMemo<BuildingMembership[]>(() => {
    if (!profile?.memberships) return [];
    return Object.values(profile.memberships).filter((m) => m.status === "approved");
  }, [profile?.memberships]);

  const assignedFlats = useMemo(
    () => (activeMembership ? getAssignedFlats(activeMembership) : []),
    [activeMembership]
  );

  const hasPasswordProvider = useMemo(
    () => Boolean(user?.providerData?.some((p) => p.providerId === "password")),
    [user?.providerData]
  );

  const handleCopy = (key: string, value: string, label?: string) => {
    navigator.clipboard.writeText(value);
    setCopiedKey(key);
    toast.success(label || "Copied to clipboard.");
    setTimeout(() => setCopiedKey(null), 1500);
  };

  const openEditProfile = () => {
    setEditFullName(profile?.fullName || user?.displayName || "");
    setEditPhone(profile?.phone || "");
    setEditProfileOpen(true);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.uid) return;
    const cleanName = editFullName.trim();
    const cleanPhone = editPhone.trim();
    if (!cleanName) {
      toast.error("Full name cannot be empty.");
      return;
    }

    try {
      setSavingProfile(true);
      await updateDoc(doc(db, "users", user.uid), {
        fullName: cleanName,
        phone: cleanPhone,
        updatedAt: Date.now(),
      });
      await refreshProfile();
      toast.success(lang === "bn" ? "প্রোফাইল আপডেট হয়েছে।" : "Profile updated.");
      setEditProfileOpen(false);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to update profile.");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSwitchBuilding = async (buildingId: string) => {
    if (!buildingId || buildingId === activeBuildingId || switchingBuildingId) return;
    try {
      setSwitchingBuildingId(buildingId);
      await switchBuilding(buildingId);
      toast.success(lang === "bn" ? "ভবন পরিবর্তন হয়েছে।" : "Switched active building.");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to switch building.");
    } finally {
      setSwitchingBuildingId(null);
    }
  };

  const openPasswordModal = () => {
    setCurrentPassword("");
    setNewPassword("");
    setConfirmNewPassword("");
    setPasswordError(null);
    setPasswordModalOpen(true);
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const currentUser = auth.currentUser;
    if (!currentUser || !currentUser.email) return;
    setPasswordError(null);

    if (newPassword.length < 8) {
      setPasswordError("New password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordError("New passwords do not match.");
      return;
    }

    try {
      setChangingPassword(true);
      const cred = EmailAuthProvider.credential(currentUser.email, currentPassword);
      await reauthenticateWithCredential(currentUser, cred);
      await updatePassword(currentUser, newPassword);
      toast.success(
        lang === "bn" ? "পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে।" : "Password updated successfully."
      );
      setPasswordModalOpen(false);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to update password.";
      setPasswordError(
        msg.includes("wrong-password") || msg.includes("invalid-credential")
          ? "Current password is incorrect."
          : msg
      );
    } finally {
      setChangingPassword(false);
    }
  };

  const handleSignOut = async () => {
    try {
      setSigningOut(true);
      await logout();
      router.push("/login");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to sign out.");
      setSigningOut(false);
    }
  };

  const handleSeedDemoData = async () => {
    if (!isAdmin || seeding || clearing) return;
    if (!user?.uid || !activeBuildingId) {
      setActionError("Missing authenticated admin user or activeBuildingId.");
      return;
    }

    try {
      setSeeding(true);
      setActionError(null);
      setClearResult(null);
      setSeedResult(null);
      const result = await seedDhakaDemoData(db, activeBuildingId, user.uid, {
        buildingName: activeMembership?.buildingName,
        apartmentCode: activeMembership?.apartmentCode,
        onProgress: (p) => setLiveProgress(p),
      });
      setSeedResult(result);
      toast.success("Demo dataset seeded into building.");
    } catch (err: unknown) {
      console.error("Failed to seed demo data:", err);
      const message = err instanceof Error ? err.message : "Failed to seed demo data.";
      setActionError(message);
      toast.error(message);
    } finally {
      setSeeding(false);
      setLiveProgress(null);
      setConfirmAction(null);
    }
  };

  const handleClearDemoData = async () => {
    if (!isAdmin || seeding || clearing) return;
    if (!activeBuildingId) {
      setActionError("Missing activeBuildingId.");
      return;
    }

    try {
      setClearing(true);
      setActionError(null);
      setSeedResult(null);
      const result = await clearDhakaDemoData(db, activeBuildingId);
      setClearResult(result);
      toast.success(`Cleared ${result.deletedCount} demo record(s).`);
    } catch (err: unknown) {
      console.error("Failed to clear demo data:", err);
      const message = err instanceof Error ? err.message : "Failed to clear demo data.";
      setActionError(message);
      toast.error(message);
    } finally {
      setClearing(false);
      setConfirmAction(null);
    }
  };

  if (authLoading || !isAuthorized) {
    return (
      <div className="min-h-screen bg-[#FBFBFD] dark:bg-[#0B0B0D] flex items-center justify-center">
        <Loader2 className="w-7 h-7 animate-spin text-[#007AFF]" />
      </div>
    );
  }

  const buildingLabel = activeMembership?.buildingName || activeBuildingId;
  const displayName = profile?.fullName || user?.displayName || "Resident";

  return (
    <AppShell
      title={t("settingsTitle")}
      subtitle={
        lang === "bn"
          ? "প্রোফাইল, ভবন, প্রদর্শনী এবং নিরাপত্তা সেটিংস"
          : "Profile, building workspace, display preferences & security"
      }
    >
      <div className="max-w-3xl mx-auto space-y-6 pb-8">
        {/* 1. Profile & Identity Group */}
        <div className="space-y-2">
          <h2 className="px-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            {lang === "bn" ? "প্রোফাইল ও পরিচয়" : "Profile & Identity"}
          </h2>
          <section className="rounded-xl bg-white dark:bg-[#141417] border border-black/[0.08] dark:border-white/[0.08] overflow-hidden">
            <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-12 h-12 rounded-full bg-[#007AFF]/10 text-[#007AFF] dark:text-[#0A84FF] border border-[#007AFF]/20 flex items-center justify-center text-sm font-semibold shrink-0">
                  {getInitials(displayName)}
                </div>
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-base font-semibold text-zinc-900 dark:text-zinc-50 truncate">
                      {displayName}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-medium capitalize bg-zinc-100 dark:bg-white/[0.08] text-zinc-700 dark:text-zinc-200">
                      {activeRole}
                    </span>
                    {activeMembership?.isFoundingOwner && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#007AFF]/10 text-[#007AFF] dark:text-[#0A84FF]">
                        Founding Owner
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                    {user?.email}
                    {profile?.username ? ` • @${profile.username}` : ""}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-0.5 text-xs">
                    {profile?.phone && (
                      <span className="text-zinc-600 dark:text-zinc-300 tabular-nums">
                        {profile.phone}
                      </span>
                    )}
                    {assignedFlats.length > 0 && (
                      <div className="flex items-center gap-1">
                        {assignedFlats.map((f) => (
                          <span
                            key={f}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-zinc-100 dark:bg-white/[0.08] text-zinc-800 dark:text-zinc-200 text-[11px] font-semibold tabular-nums"
                          >
                            <Home className="w-2.5 h-2.5 text-zinc-400" />
                            {toLocaleDigits(f, lang)}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={openEditProfile}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[#FBFBFD] dark:bg-[#1C1C21] hover:bg-zinc-100 dark:hover:bg-white/[0.06] text-xs font-medium text-zinc-700 dark:text-zinc-200 shrink-0 transition-colors"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>{lang === "bn" ? "সম্পাদনা" : "Edit Profile"}</span>
              </button>
            </div>
          </section>
        </div>

        {/* 2. Workspace & Building Group */}
        <div className="space-y-2">
          <h2 className="px-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            {lang === "bn" ? "ভবন ও ওয়ার্কস্পেস" : "Workspace & Building"}
          </h2>
          <section className="rounded-xl bg-white dark:bg-[#141417] border border-black/[0.08] dark:border-white/[0.08] divide-y divide-black/[0.06] dark:divide-white/[0.06]">
            <div className="px-4 py-3.5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5 min-w-0">
                <Building2 className="w-4 h-4 text-[#007AFF] shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-medium text-zinc-900 dark:text-zinc-100 truncate">
                    {buildingLabel}
                  </div>
                  <div className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 truncate">
                    ID: {activeBuildingId}
                  </div>
                </div>
              </div>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20 shrink-0">
                {lang === "bn" ? "সক্রিয়" : "Active"}
              </span>
            </div>

            {isManagerOrAdmin && activeMembership?.apartmentCode && (
              <div className="px-4 py-3.5 flex items-center justify-between gap-4">
                <div>
                  <div className="text-xs font-medium text-zinc-900 dark:text-zinc-100">
                    {t("apartmentCode")}
                  </div>
                  <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    Share this code with residents requesting access
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <code className="px-2.5 py-1 rounded-md bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.08] dark:border-white/[0.08] font-mono text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                    {activeMembership.apartmentCode}
                  </code>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopy(
                        "building-code",
                        activeMembership.apartmentCode,
                        "Building join code copied."
                      )
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-white/[0.04]"
                  >
                    {copiedKey === "building-code" ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>Copy</span>
                  </button>
                </div>
              </div>
            )}

            {approvedBuildings.length > 1 && (
              <div className="px-4 py-3.5 space-y-2.5">
                <div className="text-xs font-medium text-zinc-900 dark:text-zinc-100">
                  {lang === "bn" ? "ভবন পরিবর্তন করুন" : "Switch Building"}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {approvedBuildings.map((b) => {
                    const isCurrent = b.buildingId === activeBuildingId;
                    const flats = getAssignedFlats(b);
                    return (
                      <button
                        key={b.buildingId}
                        type="button"
                        disabled={isCurrent || Boolean(switchingBuildingId)}
                        onClick={() => handleSwitchBuilding(b.buildingId)}
                        className={`p-3 rounded-lg border text-left transition-colors flex items-center justify-between gap-2 ${
                          isCurrent
                            ? "border-[#007AFF] bg-[#007AFF]/5"
                            : "border-black/[0.08] dark:border-white/[0.08] hover:bg-black/[0.02] dark:hover:bg-white/[0.03]"
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                            {b.buildingName || b.buildingId}
                          </div>
                          <div className="text-[11px] text-zinc-500 dark:text-zinc-400 capitalize">
                            {b.role} {flats.length > 0 ? `• ${flats.join(", ")}` : ""}
                          </div>
                        </div>
                        {switchingBuildingId === b.buildingId ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-[#007AFF] shrink-0" />
                        ) : isCurrent ? (
                          <Check className="w-3.5 h-3.5 text-[#007AFF] shrink-0" />
                        ) : (
                          <ChevronRight className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        </div>

        {/* 3. Display & Accessibility Group */}
        <div className="space-y-2">
          <h2 className="px-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            {lang === "bn" ? "প্রদর্শনী ও অ্যাক্সেসিবিলিটি" : "Display & Accessibility"}
          </h2>
          <section className="rounded-xl bg-white dark:bg-[#141417] border border-black/[0.08] dark:border-white/[0.08] divide-y divide-black/[0.06] dark:divide-white/[0.06]">
            {/* Language row */}
            <div className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Globe className="w-4 h-4 text-zinc-500 dark:text-zinc-400" />
                <div>
                  <div className="text-xs font-medium text-zinc-900 dark:text-zinc-100">
                    {lang === "bn" ? "ভাষা" : "Language"}
                  </div>
                  <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    Switch UI labels, numerals, and Taka formatting
                  </div>
                </div>
              </div>
              <div className="inline-grid grid-cols-2 p-0.5 rounded-lg bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.08] dark:border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setLang("en")}
                  className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                    lang === "en"
                      ? "bg-white dark:bg-[#1C1C21] text-zinc-900 dark:text-zinc-50 shadow-xs"
                      : "text-zinc-500 dark:text-zinc-400"
                  }`}
                >
                  English
                </button>
                <button
                  type="button"
                  onClick={() => setLang("bn")}
                  className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                    lang === "bn"
                      ? "bg-white dark:bg-[#1C1C21] text-zinc-900 dark:text-zinc-50 shadow-xs"
                      : "text-zinc-500 dark:text-zinc-400"
                  }`}
                >
                  বাংলা
                </button>
              </div>
            </div>

            {/* Appearance row */}
            <div className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Monitor className="w-4 h-4 text-zinc-500 dark:text-zinc-400" />
                <div>
                  <div className="text-xs font-medium text-zinc-900 dark:text-zinc-100">
                    {lang === "bn" ? "থিম" : "Appearance"}
                  </div>
                  <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    Light porcelain or dark carbon workspace
                  </div>
                </div>
              </div>
              <div className="inline-grid grid-cols-2 p-0.5 rounded-lg bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.08] dark:border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setTheme("light")}
                  className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                    theme === "light"
                      ? "bg-white dark:bg-[#1C1C21] text-zinc-900 dark:text-zinc-50 shadow-xs"
                      : "text-zinc-500 dark:text-zinc-400"
                  }`}
                >
                  Light
                </button>
                <button
                  type="button"
                  onClick={() => setTheme("dark")}
                  className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                    theme === "dark"
                      ? "bg-white dark:bg-[#1C1C21] text-zinc-900 dark:text-zinc-50 shadow-xs"
                      : "text-zinc-500 dark:text-zinc-400"
                  }`}
                >
                  Dark
                </button>
              </div>
            </div>

            {/* Text Size row */}
            <div className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Type className="w-4 h-4 text-zinc-500 dark:text-zinc-400" />
                <div>
                  <div className="text-xs font-medium text-zinc-900 dark:text-zinc-100">
                    {lang === "bn" ? "লেখার আকার" : "Text Size"}
                  </div>
                  <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    Comfortably scale dashboard and ledger text
                  </div>
                </div>
              </div>
              <div className="inline-grid grid-cols-2 p-0.5 rounded-lg bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.08] dark:border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setTextScale("standard")}
                  className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                    textScale === "standard"
                      ? "bg-white dark:bg-[#1C1C21] text-zinc-900 dark:text-zinc-50 shadow-xs"
                      : "text-zinc-500 dark:text-zinc-400"
                  }`}
                >
                  Standard
                </button>
                <button
                  type="button"
                  onClick={() => setTextScale("large")}
                  className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                    textScale === "large"
                      ? "bg-white dark:bg-[#1C1C21] text-zinc-900 dark:text-zinc-50 shadow-xs"
                      : "text-zinc-500 dark:text-zinc-400"
                  }`}
                >
                  Large
                </button>
              </div>
            </div>

            {/* Live Preview Strip */}
            <div className="px-4 py-3 bg-[#FBFBFD] dark:bg-[#0B0B0D]/60 flex items-center justify-between gap-3">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 shrink-0">
                {lang === "bn" ? "লাইভ প্রিভিউ" : "Live Preview"}
              </span>
              <span className="text-xs font-medium text-zinc-800 dark:text-zinc-200 tabular-nums text-right">
                {lang === "bn"
                  ? `ফ্ল্যাট ${toLocaleDigits("5B", "bn")} • ${formatTaka(3550, "bn")} — বাথরুমের সিলিং ড্যাম্পনেস`
                  : `Flat 5B • ${formatTaka(3550, "en")} — Bathroom ceiling dampness`}
              </span>
            </div>
          </section>
        </div>

        {/* 4. Security & Session Group */}
        <div className="space-y-2">
          <h2 className="px-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            {lang === "bn" ? "নিরাপত্তা ও সেশন" : "Security & Session"}
          </h2>
          <section className="rounded-xl bg-white dark:bg-[#141417] border border-black/[0.08] dark:border-white/[0.08] divide-y divide-black/[0.06] dark:divide-white/[0.06]">
            <div className="px-4 py-3.5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <KeyRound className="w-4 h-4 text-zinc-500 dark:text-zinc-400" />
                <div>
                  <div className="text-xs font-medium text-zinc-900 dark:text-zinc-100">
                    {lang === "bn" ? "পাসওয়ার্ড পরিবর্তন" : "Change Password"}
                  </div>
                  <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    {hasPasswordProvider
                      ? "Re-authenticate and update your account password"
                      : "Signed in via Google — manage password in your Google Account"}
                  </div>
                </div>
              </div>
              <button
                type="button"
                disabled={!hasPasswordProvider}
                onClick={openPasswordModal}
                className="px-3 py-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-white/[0.04] disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
              >
                {lang === "bn" ? "আপডেট" : "Update"}
              </button>
            </div>

            <div className="px-4 py-3.5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <LogOut className="w-4 h-4 text-red-500" />
                <div>
                  <div className="text-xs font-medium text-zinc-900 dark:text-zinc-100">
                    {lang === "bn" ? "সাইন আউট" : "Sign Out"}
                  </div>
                  <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    End your current session on this browser
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSignOutConfirmOpen(true)}
                className="px-3 py-1.5 rounded-lg border border-red-500/25 bg-red-500/10 text-red-600 dark:text-red-400 hover:bg-red-500/15 text-xs font-semibold shrink-0"
              >
                {lang === "bn" ? "সাইন আউট" : "Sign Out"}
              </button>
            </div>
          </section>
        </div>

        {/* 5. Admin Utilities Accordion (Collapsed by default, Admin ONLY) */}
        {isAdmin && (
          <div className="space-y-2">
            <h2 className="px-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              {lang === "bn" ? "অ্যাডমিন সরঞ্জাম" : "Administration"}
            </h2>
            <section className="rounded-xl bg-white dark:bg-[#141417] border border-black/[0.08] dark:border-white/[0.08] overflow-hidden">
              <button
                type="button"
                onClick={() => setAdminUtilitiesOpen((prev) => !prev)}
                className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-black/[0.02] dark:hover:bg-white/[0.02] transition-colors"
              >
                <div className="flex items-center gap-2.5">
                  <Shield className="w-4 h-4 text-[#007AFF]" />
                  <div>
                    <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                      Admin Utilities
                    </div>
                    <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      Seed/Clear Dhaka demo dataset, sync diagnostics &amp; demo credentials
                    </div>
                  </div>
                </div>
                {adminUtilitiesOpen ? (
                  <ChevronDown className="w-4 h-4 text-zinc-400 shrink-0" />
                ) : (
                  <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0" />
                )}
              </button>

              {adminUtilitiesOpen && (
                <div className="border-t border-black/[0.08] dark:border-white/[0.08] p-4 sm:p-5 space-y-5">
                  {/* Demo Dataset Actions */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-start gap-2.5">
                      <Database className="w-4 h-4 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
                      <div>
                        <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                          {t("demoDataTitle")}
                        </h3>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                          Seeds 8 Auth users, 8 flats, 14 tickets across all statuses, and 6 EN/বাংলা notices.
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setConfirmAction("seed")}
                        disabled={seeding || clearing}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#007AFF] hover:bg-[#0066D6] disabled:opacity-50 text-white text-xs font-semibold"
                      >
                        {seeding ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Database className="w-3.5 h-3.5" />
                        )}
                        <span>{seeding ? t("seedingDemoBtn") : t("seedDemoBtn")}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setConfirmAction("clear")}
                        disabled={seeding || clearing}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-500/25 bg-red-500/10 hover:bg-red-500/15 disabled:opacity-50 text-red-600 dark:text-red-400 text-xs font-semibold"
                      >
                        {clearing ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="w-3.5 h-3.5" />
                        )}
                        <span>{clearing ? t("clearingDemoBtn") : t("clearDemoBtn")}</span>
                      </button>
                    </div>
                  </div>

                  {seeding && liveProgress && (
                    <div className="p-3 rounded-lg bg-[#007AFF]/10 border border-[#007AFF]/20 text-[#007AFF] dark:text-[#0A84FF] text-xs flex items-center gap-2 font-mono">
                      <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                      <span>
                        Users: {liveProgress.usersWritten}/{liveProgress.usersTotal} • Flats:{" "}
                        {liveProgress.flatsWritten}/{liveProgress.flatsTotal} • Tickets:{" "}
                        {liveProgress.ticketsWritten}/{liveProgress.ticketsTotal} • Notices:{" "}
                        {liveProgress.noticesWritten}/{liveProgress.noticesTotal}
                      </span>
                    </div>
                  )}

                  {actionError && (
                    <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/25 text-red-700 dark:text-red-300 flex items-start gap-2 text-xs">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <div className="flex-1 font-mono break-all">{actionError}</div>
                      <button type="button" onClick={() => setActionError(null)}>
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  {seedResult && (
                    <div
                      className={`p-3 rounded-lg border flex items-start gap-2.5 text-xs ${
                        seedResult.errors.length > 0
                          ? "bg-amber-500/10 border-amber-500/30 text-amber-900 dark:text-amber-200"
                          : "bg-emerald-500/10 border-emerald-500/30 text-emerald-900 dark:text-emerald-200"
                      }`}
                    >
                      <CheckCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <div className="flex-1 space-y-1.5">
                        <div className="font-mono font-semibold">
                          Users: {seedResult.usersWritten}/{seedResult.usersTotal} • Flats:{" "}
                          {seedResult.flatsWritten}/{seedResult.flatsTotal} • Tickets:{" "}
                          {seedResult.ticketsWritten}/{seedResult.ticketsTotal} • Notices:{" "}
                          {seedResult.noticesWritten}/{seedResult.noticesTotal}
                          {seedResult.skippedLockedTickets > 0
                            ? ` • Skipped locked: ${seedResult.skippedLockedTickets}`
                            : ""}
                        </div>
                        {seedResult.errors.length > 0 && (
                          <ul className="space-y-1 font-mono text-[11px] bg-white/70 dark:bg-black/30 p-2 rounded">
                            {seedResult.errors.map((errItem, idx) => (
                              <li key={`${errItem.target}-${idx}`} className="break-all">
                                <strong>{errItem.target}</strong> [{errItem.code}]: {errItem.message}
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                      <button type="button" onClick={() => setSeedResult(null)}>
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  {clearResult && (
                    <div
                      className={`p-3 rounded-lg border flex items-start gap-2.5 text-xs ${
                        clearResult.errors.length > 0
                          ? "bg-amber-500/10 border-amber-500/30 text-amber-900 dark:text-amber-200"
                          : "bg-zinc-100 dark:bg-white/[0.06] border-black/[0.08] dark:border-white/[0.08] text-zinc-800 dark:text-zinc-200"
                      }`}
                    >
                      <CheckCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <div className="flex-1 font-mono font-semibold">
                        Cleared: {clearResult.deletedCount} • Errors: {clearResult.errors.length}
                        {clearResult.skippedCount > 0 ? ` • Skipped: ${clearResult.skippedCount}` : ""}
                      </div>
                      <button type="button" onClick={() => setClearResult(null)}>
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  {/* Copyable Demo Credentials */}
                  <div className="space-y-2.5 pt-2 border-t border-black/[0.06] dark:border-white/[0.06]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Users className="w-3.5 h-3.5 text-zinc-500" />
                        <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                          Demo Login Credentials
                        </span>
                      </div>
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.08] dark:border-white/[0.08] text-[11px]">
                        <span className="text-zinc-500">Password:</span>
                        <code className="font-mono font-semibold text-zinc-900 dark:text-zinc-100">
                          {DEMO_PASSWORD}
                        </code>
                        <button
                          type="button"
                          onClick={() => handleCopy("demo-pass", DEMO_PASSWORD, "Demo password copied.")}
                          className="p-0.5 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
                        >
                          {copiedKey === "demo-pass" ? (
                            <Check className="w-3 h-3 text-emerald-600" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="overflow-x-auto rounded-lg border border-black/[0.08] dark:border-white/[0.08]">
                      <table className="w-full text-[11px] text-left">
                        <thead className="bg-[#FBFBFD] dark:bg-[#18181C] text-zinc-500 dark:text-zinc-400 border-b border-black/[0.08] dark:border-white/[0.08] uppercase">
                          <tr>
                            <th className="py-2 px-3">Username</th>
                            <th className="py-2 px-3">Email</th>
                            <th className="py-2 px-3">Role</th>
                            <th className="py-2 px-3">Unit</th>
                            <th className="py-2 px-3">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-black/[0.06] dark:divide-white/[0.06]">
                          {DEMO_USERS.map((u) => (
                            <tr key={u.username}>
                              <td className="py-2 px-3 font-mono font-semibold text-zinc-800 dark:text-zinc-200">
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleCopy(`u-${u.username}`, u.username, `Copied ${u.username}`)
                                  }
                                  className="inline-flex items-center gap-1 hover:text-[#007AFF]"
                                >
                                  <span>{u.username}</span>
                                  {copiedKey === `u-${u.username}` ? (
                                    <Check className="w-3 h-3 text-emerald-600" />
                                  ) : (
                                    <Copy className="w-3 h-3 opacity-50" />
                                  )}
                                </button>
                              </td>
                              <td className="py-2 px-3 font-mono text-zinc-500 dark:text-zinc-400">
                                {u.email}
                              </td>
                              <td className="py-2 px-3 uppercase font-medium text-zinc-700 dark:text-zinc-300">
                                {u.role}
                              </td>
                              <td className="py-2 px-3 font-mono text-zinc-700 dark:text-zinc-300">
                                {u.flatId}
                              </td>
                              <td className="py-2 px-3 uppercase text-zinc-600 dark:text-zinc-400">
                                {u.status}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}
            </section>
          </div>
        )}

        {/* Quiet Footer */}
        <footer className="pt-4 text-center text-[11px] text-zinc-400 dark:text-zinc-500">
          BashaCare v1.0.0 • Developed by iMono • imono.pro.bd
        </footer>
      </div>

      {/* Edit Profile Modal */}
      {editProfileOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-xl bg-white dark:bg-[#141417] border border-black/[0.08] dark:border-white/[0.08] shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-black/[0.08] dark:border-white/[0.08] flex items-center justify-between">
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                {lang === "bn" ? "প্রোফাইল সম্পাদনা" : "Edit Profile"}
              </h3>
              <button
                type="button"
                onClick={() => setEditProfileOpen(false)}
                className="p-1 rounded-md text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveProfile} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={editFullName}
                  onChange={(e) => setEditFullName(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.08] dark:border-white/[0.08] text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#007AFF]/40"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Phone Number
                </label>
                <input
                  type="tel"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  placeholder="+88017..."
                  className="w-full px-3 py-2 text-xs rounded-lg bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.08] dark:border-white/[0.08] text-zinc-900 dark:text-zinc-100 tabular-nums focus:outline-none focus:ring-2 focus:ring-[#007AFF]/40"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditProfileOpen(false)}
                  className="px-3.5 py-2 rounded-lg text-xs font-medium border border-black/[0.08] dark:border-white/[0.08] text-zinc-700 dark:text-zinc-300"
                >
                  {t("cancel")}
                </button>
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="px-4 py-2 rounded-lg bg-[#007AFF] hover:bg-[#0066D6] text-white text-xs font-semibold disabled:opacity-50 inline-flex items-center gap-1.5"
                >
                  {savingProfile && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Save Changes</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Change Password Modal */}
      {passwordModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-xl bg-white dark:bg-[#141417] border border-black/[0.08] dark:border-white/[0.08] shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-black/[0.08] dark:border-white/[0.08] flex items-center justify-between">
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                {lang === "bn" ? "পাসওয়ার্ড পরিবর্তন" : "Change Password"}
              </h3>
              <button
                type="button"
                onClick={() => setPasswordModalOpen(false)}
                className="p-1 rounded-md text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleChangePassword} className="p-5 space-y-3.5">
              {passwordError && (
                <div className="p-2.5 rounded-lg bg-red-500/10 border border-red-500/25 text-red-700 dark:text-red-300 text-xs">
                  {passwordError}
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                  Current Password *
                </label>
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.08] dark:border-white/[0.08] text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#007AFF]/40"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                  New Password (min 8 chars) *
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.08] dark:border-white/[0.08] text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#007AFF]/40"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                  Confirm New Password *
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.08] dark:border-white/[0.08] text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#007AFF]/40"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPasswordModalOpen(false)}
                  className="px-3.5 py-2 rounded-lg text-xs font-medium border border-black/[0.08] dark:border-white/[0.08] text-zinc-700 dark:text-zinc-300"
                >
                  {t("cancel")}
                </button>
                <button
                  type="submit"
                  disabled={changingPassword}
                  className="px-4 py-2 rounded-lg bg-[#007AFF] hover:bg-[#0066D6] text-white text-xs font-semibold disabled:opacity-50 inline-flex items-center gap-1.5"
                >
                  {changingPassword && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Update Password</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Sign Out Confirm Modal */}
      <ConfirmModal
        open={signOutConfirmOpen}
        title={lang === "bn" ? "সাইন আউট করবেন?" : "Sign out of BashaCare?"}
        description="You can sign back in anytime using your email or username."
        confirmLabel={lang === "bn" ? "সাইন আউট" : "Sign Out"}
        destructive
        loading={signingOut}
        onConfirm={handleSignOut}
        onCancel={() => setSignOutConfirmOpen(false)}
      />

      {/* Admin Seed / Clear Confirm Modals */}
      <ConfirmModal
        open={confirmAction === "seed"}
        title="Seed Dhaka Demo Dataset?"
        description={`This will seed 8 demo auth users, 8 flats, 14 tickets, and 6 notices into "${buildingLabel}" (${activeBuildingId}).`}
        confirmLabel="Seed Demo Data"
        loading={seeding}
        onConfirm={handleSeedDemoData}
        onCancel={() => setConfirmAction(null)}
      />

      <ConfirmModal
        open={confirmAction === "clear"}
        title="Clear Demo Records?"
        description={`This deletes deterministic demo_*_${activeBuildingId} tickets, notices, and join requests from "${buildingLabel}". Real non-demo records are never touched.`}
        confirmLabel="Clear Demo Data"
        destructive
        loading={clearing}
        onConfirm={handleClearDemoData}
        onCancel={() => setConfirmAction(null)}
      />
    </AppShell>
  );
}
