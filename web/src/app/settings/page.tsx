"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { BuildingMembership, useAuth } from "@/context/AuthContext";
import { useI18n } from "@/context/I18nContext";
import { formatTaka, toLocaleDigits } from "@/lib/formatters";
import { getAssignedFlats, getRoleFlags } from "@/lib/rbac";
import { usePreferences } from "@/context/PreferencesContext";
import { TTS_RATE_NORMAL, TTS_RATE_SLOW, useWebSpeech } from "@/lib/webSpeech";
import { useToast } from "@/components/ToastProvider";
import AppShell from "@/components/AppShell";
import { RoleBadge } from "@/components/Badges";
import ConfirmModal from "@/components/ConfirmModal";
import { ChangePasswordModal, EditProfileModal } from "@/components/settings/AccountModals";
import AdminUtilitiesAccordion from "@/components/settings/AdminUtilitiesAccordion";
import DocumentBrandingSection from "@/components/settings/DocumentBrandingSection";
import IMonoAttribution from "@/components/IMonoAttribution";
import {
  Building2,
  Check,
  ChevronRight,
  Copy,
  Edit3,
  Globe,
  Home,
  KeyRound,
  Loader2,
  LogOut,
  Monitor,
  Square,
  Type,
  Volume2,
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
  const speech = useWebSpeech(lang);

  const [editProfileOpen, setEditProfileOpen] = useState(false);
  const [switchingBuildingId, setSwitchingBuildingId] = useState<string | null>(null);
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [signOutConfirmOpen, setSignOutConfirmOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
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
                    <RoleBadge role={activeRole} />
                    {activeMembership?.isFoundingOwner && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#007AFF]/10 text-[#007AFF] dark:text-[#0A84FF]">
                        Founding Owner
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                    {user?.email ||
                      profile?.email ||
                      (lang === "bn" ? "মোবাইল ওটিপি অ্যাকাউন্ট" : "Mobile OTP Account")}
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
                onClick={() => setEditProfileOpen(true)}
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

            {speech.isSupported && (
              <div className="px-4 py-3.5 flex flex-col gap-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2.5">
                    <Volume2 className="w-4 h-4 text-zinc-500 dark:text-zinc-400" />
                    <div>
                      <div className="text-xs font-medium text-zinc-900 dark:text-zinc-100">
                        {lang === "bn" ? "ভয়েস ও রিড-অ্যালাউড" : "Voice & Read-Aloud"}
                      </div>
                      <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                        {lang === "bn"
                          ? "নোটিশ এবং ওটিপি শোনার জন্য ব্রাউজারের ভয়েস ও গতি"
                          : "Browser voice and speaking speed for notices & OTP"}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="inline-grid grid-cols-2 p-0.5 rounded-lg bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.08] dark:border-white/[0.08]">
                      <button
                        type="button"
                        onClick={() => speech.setSpeechRate(TTS_RATE_SLOW)}
                        className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                          speech.speechRate < 0.9
                            ? "bg-white dark:bg-[#1C1C21] text-zinc-900 dark:text-zinc-50 shadow-xs"
                            : "text-zinc-500 dark:text-zinc-400"
                        }`}
                      >
                        {lang === "bn" ? "ধীর ০.৮৫x" : "Slow 0.85x"}
                      </button>
                      <button
                        type="button"
                        onClick={() => speech.setSpeechRate(TTS_RATE_NORMAL)}
                        className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                          speech.speechRate >= 0.9
                            ? "bg-white dark:bg-[#1C1C21] text-zinc-900 dark:text-zinc-50 shadow-xs"
                            : "text-zinc-500 dark:text-zinc-400"
                        }`}
                      >
                        {lang === "bn" ? "সাধারণ" : "Normal"}
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const sample =
                          lang === "bn"
                            ? "ফ্ল্যাট 5B, মোট বিল ৳ ৩,৫৫০। কোড হলো চার, আট, দুই, নয়।"
                            : "Flat 5B, total bill ৳ 3,550.";
                        void speech.speak("settings_test_voice", sample, lang);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#007AFF]/40 text-xs font-medium text-[#007AFF] hover:bg-[#007AFF]/5 transition-colors"
                    >
                      {speech.loadingId === "settings_test_voice" ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>{lang === "bn" ? "লোড হচ্ছে..." : "Loading..."}</span>
                        </>
                      ) : speech.speakingId === "settings_test_voice" ? (
                        <>
                          <Square className="w-3 h-3 fill-current" />
                          <span>{lang === "bn" ? "থামুন" : "Stop"}</span>
                        </>
                      ) : (
                        <>
                          <Volume2 className="w-3.5 h-3.5" />
                          <span>{lang === "bn" ? "পরীক্ষা" : "Test Voice"}</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pl-6">
                  <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                    {lang === "bn" ? "ভয়েস ব্যক্তিত্ব" : "Voice Persona"}
                  </span>
                  <div className="inline-grid grid-cols-2 p-0.5 rounded-lg bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.08] dark:border-white/[0.08]">
                    <button
                      type="button"
                      onClick={() => speech.setVoiceGender("female")}
                      className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                        speech.voiceGender === "female"
                          ? "bg-white dark:bg-[#1C1C21] text-zinc-900 dark:text-zinc-50 shadow-xs"
                          : "text-zinc-500 dark:text-zinc-400"
                      }`}
                    >
                      {lang === "bn" ? "মহিলা (নবনীতা / Kore)" : "Female (Nabanita / Kore)"}
                    </button>
                    <button
                      type="button"
                      onClick={() => speech.setVoiceGender("male")}
                      className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                        speech.voiceGender === "male"
                          ? "bg-white dark:bg-[#1C1C21] text-zinc-900 dark:text-zinc-50 shadow-xs"
                          : "text-zinc-500 dark:text-zinc-400"
                      }`}
                    >
                      {lang === "bn" ? "পুরুষ (প্রদীপ / Charon)" : "Male (Pradeep / Charon)"}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>

        {isManagerOrAdmin && activeBuildingId && (
          <DocumentBrandingSection buildingId={activeBuildingId} lang={lang} />
        )}

        {/* 4. Security & Session Group */}
        <div className="space-y-2">
          <h2 className="px-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            {lang === "bn" ? "নিরাপত্তা ও সেশন" : "Security & Session"}
          </h2>
          <section className="rounded-xl bg-white dark:bg-[#141417] border border-black/[0.08] dark:border-white/[0.08] divide-y divide-black/[0.06] dark:divide-white/[0.06]">
            {hasPasswordProvider && (
              <div className="px-4 py-3.5 flex items-center justify-between gap-4">
                <div className="flex items-center gap-2.5">
                  <KeyRound className="w-4 h-4 text-zinc-500 dark:text-zinc-400" />
                  <div>
                    <div className="text-xs font-medium text-zinc-900 dark:text-zinc-100">
                      {lang === "bn" ? "পাসওয়ার্ড পরিবর্তন" : "Change Password"}
                    </div>
                    <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      Re-authenticate and update your account password
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPasswordModalOpen(true)}
                  className="px-3 py-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-white/[0.04] shrink-0"
                >
                  {lang === "bn" ? "আপডেট" : "Update"}
                </button>
              </div>
            )}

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

        {isAdmin && user && (
          <AdminUtilitiesAccordion
            activeBuildingId={activeBuildingId}
            buildingLabel={buildingLabel}
            apartmentCode={activeMembership?.apartmentCode}
            userUid={user.uid}
            lang={lang}
            labels={{
              demoDataTitle: t("demoDataTitle"),
              seedDemoBtn: t("seedDemoBtn"),
              seedingDemoBtn: t("seedingDemoBtn"),
              clearDemoBtn: t("clearDemoBtn"),
              clearingDemoBtn: t("clearingDemoBtn"),
            }}
            onCopyValue={handleCopy}
            copiedKey={copiedKey}
          />
        )}

        {/* Quiet Footer */}
        <footer className="pt-4 text-center">
          <IMonoAttribution prefixText="BashaCare v1.0.0" />
        </footer>
      </div>

      {user && (
        <EditProfileModal
          open={editProfileOpen}
          onClose={() => setEditProfileOpen(false)}
          userUid={user.uid}
          initialFullName={profile?.fullName || user.displayName || ""}
          initialPhone={profile?.phone || ""}
          lang={lang}
          cancelLabel={t("cancel")}
          onSaved={refreshProfile}
        />
      )}

      {hasPasswordProvider && (
        <ChangePasswordModal
          open={passwordModalOpen}
          onClose={() => setPasswordModalOpen(false)}
          lang={lang}
          cancelLabel={t("cancel")}
        />
      )}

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
    </AppShell>
  );
}
