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
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-7 h-7 animate-spin text-primary" />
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
          <h2 className="px-1 text-xs font-semibold uppercase tracking-wider text-fg-muted">
            {lang === "bn" ? "প্রোফাইল ও পরিচয়" : "Profile & Identity"}
          </h2>
          <section className="rounded-card bg-surface-container-lowest border border-outline-variant overflow-hidden">
            <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-12 h-12 rounded-full bg-secondary-container text-primary border border-outline-variant flex items-center justify-center text-sm font-semibold shrink-0">
                  {getInitials(displayName)}
                </div>
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-base font-semibold text-fg truncate">
                      {displayName}
                    </span>
                    <RoleBadge role={activeRole} />
                    {activeMembership?.isFoundingOwner && (
                      <span className="px-2 py-0.5 rounded-pill text-[10px] font-semibold bg-primary/10 text-primary">
                        Founding Owner
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-fg-muted truncate">
                    {user?.email ||
                      profile?.email ||
                      (lang === "bn" ? "মোবাইল ওটিপি অ্যাকাউন্ট" : "Mobile OTP Account")}
                    {profile?.username ? ` • @${profile.username}` : ""}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-0.5 text-xs">
                    {profile?.phone && (
                      <span className="text-fg tabular-nums">
                        {profile.phone}
                      </span>
                    )}
                    {assignedFlats.length > 0 && (
                      <div className="flex items-center gap-1">
                        {assignedFlats.map((f) => (
                          <span
                            key={f}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-surface-container-high text-fg text-[11px] font-semibold tabular-nums"
                          >
                            <Home className="w-2.5 h-2.5 text-fg-muted" />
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
                className="min-h-touch inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-button border border-outline-variant bg-surface-container-low hover:bg-surface-container-high text-xs font-semibold text-fg shrink-0 transition-colors"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>{lang === "bn" ? "সম্পাদনা" : "Edit Profile"}</span>
              </button>
            </div>
          </section>
        </div>

        {/* 2. Workspace & Building Group */}
        <div className="space-y-2">
          <h2 className="px-1 text-xs font-semibold uppercase tracking-wider text-fg-muted">
            {lang === "bn" ? "ভবন ও ওয়ার্কস্পেস" : "Workspace & Building"}
          </h2>
          <section className="rounded-card bg-surface-container-lowest border border-outline-variant divide-y divide-outline-variant overflow-hidden">
            <div className="px-4 py-3.5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5 min-w-0">
                <Building2 className="w-4 h-4 text-primary shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-fg truncate">
                    {buildingLabel}
                  </div>
                  <div className="text-[11px] font-mono text-fg-muted truncate">
                    ID: {activeBuildingId}
                  </div>
                </div>
              </div>
              <span className="px-2.5 py-0.5 rounded-pill text-[11px] font-semibold bg-success/10 text-success border border-success/25 shrink-0">
                {lang === "bn" ? "সক্রিয়" : "Active"}
              </span>
            </div>

            {isManagerOrAdmin && activeMembership?.apartmentCode && (
              <div className="px-4 py-3.5 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-xs font-semibold text-fg">
                    {t("apartmentCode")}
                  </div>
                  <div className="text-[11px] text-fg-muted">
                    Share this code with residents requesting access
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <code className="px-2.5 py-1.5 rounded-lg bg-surface-container-low border border-outline-variant font-mono text-xs font-semibold text-fg">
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
                    className="min-h-touch inline-flex items-center gap-1 px-3 py-1.5 rounded-button border border-outline-variant text-xs font-semibold text-fg hover:bg-surface-container-high transition-colors"
                  >
                    {copiedKey === "building-code" ? (
                      <Check className="w-3.5 h-3.5 text-success" />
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
                <div className="text-xs font-semibold text-fg">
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
                        className={`min-h-touch p-3 rounded-xl border text-left transition-colors flex items-center justify-between gap-2 ${
                          isCurrent
                            ? "border-primary bg-primary/10"
                            : "border-outline-variant hover:bg-surface-container-low"
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-fg truncate">
                            {b.buildingName || b.buildingId}
                          </div>
                          <div className="text-[11px] text-fg-muted capitalize">
                            {b.role} {flats.length > 0 ? `• ${flats.join(", ")}` : ""}
                          </div>
                        </div>
                        {switchingBuildingId === b.buildingId ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-primary shrink-0" />
                        ) : isCurrent ? (
                          <Check className="w-3.5 h-3.5 text-primary shrink-0" />
                        ) : (
                          <ChevronRight className="w-3.5 h-3.5 text-fg-muted shrink-0" />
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
          <h2 className="px-1 text-xs font-semibold uppercase tracking-wider text-fg-muted">
            {lang === "bn" ? "প্রদর্শনী ও অ্যাক্সেসিবিলিটি" : "Display & Accessibility"}
          </h2>
          <section className="rounded-card bg-surface-container-lowest border border-outline-variant divide-y divide-outline-variant overflow-hidden">
            {/* Language row */}
            <div className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Globe className="w-4 h-4 text-fg-muted" />
                <div>
                  <div className="text-xs font-semibold text-fg">
                    {lang === "bn" ? "ভাষা" : "Language"}
                  </div>
                  <div className="text-[11px] text-fg-muted">
                    Switch UI labels, numerals, and Taka formatting
                  </div>
                </div>
              </div>
              <div className="inline-grid grid-cols-2 p-1 rounded-xl bg-surface-container-low border border-outline-variant">
                <button
                  type="button"
                  onClick={() => setLang("en")}
                  className={`min-h-touch px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    lang === "en"
                      ? "bg-surface-container-lowest text-fg shadow-xs"
                      : "text-fg-muted hover:text-fg"
                  }`}
                >
                  English
                </button>
                <button
                  type="button"
                  onClick={() => setLang("bn")}
                  className={`min-h-touch px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    lang === "bn"
                      ? "bg-surface-container-lowest text-fg shadow-xs"
                      : "text-fg-muted hover:text-fg"
                  }`}
                >
                  বাংলা
                </button>
              </div>
            </div>

            {/* Appearance row */}
            <div className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Monitor className="w-4 h-4 text-fg-muted" />
                <div>
                  <div className="text-xs font-semibold text-fg">
                    {lang === "bn" ? "থিম" : "Appearance"}
                  </div>
                  <div className="text-[11px] text-fg-muted">
                    Warm alabaster light or carbon forest dark mode
                  </div>
                </div>
              </div>
              <div className="inline-grid grid-cols-2 p-1 rounded-xl bg-surface-container-low border border-outline-variant">
                <button
                  type="button"
                  onClick={() => setTheme("light")}
                  className={`min-h-touch px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    theme === "light"
                      ? "bg-surface-container-lowest text-fg shadow-xs"
                      : "text-fg-muted hover:text-fg"
                  }`}
                >
                  Light
                </button>
                <button
                  type="button"
                  onClick={() => setTheme("dark")}
                  className={`min-h-touch px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    theme === "dark"
                      ? "bg-surface-container-lowest text-fg shadow-xs"
                      : "text-fg-muted hover:text-fg"
                  }`}
                >
                  Dark
                </button>
              </div>
            </div>

            {/* Text Size (Easy View) row */}
            <div className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Type className="w-4 h-4 text-fg-muted" />
                <div>
                  <div className="text-xs font-semibold text-fg">
                    {lang === "bn" ? "সহজ দৃশ্য ও লেখার আকার" : "Text Size & Easy View"}
                  </div>
                  <div className="text-[11px] text-fg-muted">
                    Comfortably scale dashboard and ledger text
                  </div>
                </div>
              </div>
              <div className="inline-grid grid-cols-2 p-1 rounded-xl bg-surface-container-low border border-outline-variant">
                <button
                  type="button"
                  onClick={() => setTextScale("standard")}
                  className={`min-h-touch px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    textScale === "standard"
                      ? "bg-surface-container-lowest text-fg shadow-xs"
                      : "text-fg-muted hover:text-fg"
                  }`}
                >
                  Standard
                </button>
                <button
                  type="button"
                  onClick={() => setTextScale("large")}
                  className={`min-h-touch px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    textScale === "large"
                      ? "bg-surface-container-lowest text-fg shadow-xs"
                      : "text-fg-muted hover:text-fg"
                  }`}
                >
                  {lang === "bn" ? "সহজ দৃশ্য" : "Easy View"}
                </button>
              </div>
            </div>

            {/* Live Preview Strip */}
            <div className="px-4 py-3 bg-surface-container-low flex items-center justify-between gap-3">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-fg-muted shrink-0">
                {lang === "bn" ? "লাইভ প্রিভিউ" : "Live Preview"}
              </span>
              <span className="text-xs font-medium text-fg tabular-nums text-right">
                {lang === "bn"
                  ? `ফ্ল্যাট ${toLocaleDigits("5B", "bn")} • ${formatTaka(3550, "bn")} — বাথরুমের সিলিং ড্যাম্পনেস`
                  : `Flat 5B • ${formatTaka(3550, "en")} — Bathroom ceiling dampness`}
              </span>
            </div>

            {speech.isSupported && (
              <div className="px-4 py-3.5 flex flex-col gap-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2.5">
                    <Volume2 className="w-4 h-4 text-fg-muted" />
                    <div>
                      <div className="text-xs font-semibold text-fg">
                        {lang === "bn" ? "ভয়েস ও রিড-অ্যালাউড" : "Voice & Read-Aloud"}
                      </div>
                      <div className="text-[11px] text-fg-muted">
                        {lang === "bn"
                          ? "নোটিশ এবং বিল সারসংক্ষেপ শোনার জন্য ব্রাউজারের ভয়েস ও গতি"
                          : "Browser voice and speaking speed for notices & summaries"}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-grid grid-cols-2 p-1 rounded-xl bg-surface-container-low border border-outline-variant">
                      <button
                        type="button"
                        onClick={() => speech.setSpeechRate(TTS_RATE_SLOW)}
                        className={`min-h-touch px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                          speech.speechRate < 0.9
                            ? "bg-surface-container-lowest text-fg shadow-xs"
                            : "text-fg-muted hover:text-fg"
                        }`}
                      >
                        {lang === "bn" ? "ধীর ০.৮৫x" : "Slow 0.85x"}
                      </button>
                      <button
                        type="button"
                        onClick={() => speech.setSpeechRate(TTS_RATE_NORMAL)}
                        className={`min-h-touch px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                          speech.speechRate >= 0.9
                            ? "bg-surface-container-lowest text-fg shadow-xs"
                            : "text-fg-muted hover:text-fg"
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
                            ? "ফ্ল্যাট 5B, এই মাসের মোট বিল ৩,৫৫০ টাকা।"
                            : "Flat 5B, current month bill is 3,550 taka.";
                        void speech.speak("settings_test_voice", sample, lang);
                      }}
                      className="min-h-touch inline-flex items-center gap-1.5 px-3 py-1.5 rounded-button border border-primary/40 text-xs font-semibold text-primary hover:bg-primary/10 transition-colors"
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

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:pl-6">
                  <span className="text-xs font-medium text-fg-muted">
                    {lang === "bn" ? "ভয়েস ব্যক্তিত্ব" : "Voice Persona"}
                  </span>
                  <div className="inline-grid grid-cols-2 p-1 rounded-xl bg-surface-container-low border border-outline-variant">
                    <button
                      type="button"
                      onClick={() => speech.setVoiceGender("female")}
                      className={`min-h-touch px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                        speech.voiceGender === "female"
                          ? "bg-surface-container-lowest text-fg shadow-xs"
                          : "text-fg-muted hover:text-fg"
                      }`}
                    >
                      {lang === "bn" ? "মহিলা (নবনীতা / Kore)" : "Female (Nabanita / Kore)"}
                    </button>
                    <button
                      type="button"
                      onClick={() => speech.setVoiceGender("male")}
                      className={`min-h-touch px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                        speech.voiceGender === "male"
                          ? "bg-surface-container-lowest text-fg shadow-xs"
                          : "text-fg-muted hover:text-fg"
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
          <h2 className="px-1 text-xs font-semibold uppercase tracking-wider text-fg-muted">
            {lang === "bn" ? "নিরাপত্তা ও সেশন" : "Security & Session"}
          </h2>
          <section className="rounded-card bg-surface-container-lowest border border-outline-variant divide-y divide-outline-variant overflow-hidden">
            {hasPasswordProvider && (
              <div className="px-4 py-3.5 flex items-center justify-between gap-4">
                <div className="flex items-center gap-2.5">
                  <KeyRound className="w-4 h-4 text-fg-muted" />
                  <div>
                    <div className="text-xs font-semibold text-fg">
                      {lang === "bn" ? "পাসওয়ার্ড পরিবর্তন" : "Change Password"}
                    </div>
                    <div className="text-[11px] text-fg-muted">
                      Re-authenticate and update your account password
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPasswordModalOpen(true)}
                  className="min-h-touch px-4 py-2 rounded-button border border-outline-variant text-xs font-semibold text-fg hover:bg-surface-container-high shrink-0 transition-colors"
                >
                  {lang === "bn" ? "আপডেট" : "Update"}
                </button>
              </div>
            )}

            <div className="px-4 py-3.5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <LogOut className="w-4 h-4 text-danger" />
                <div>
                  <div className="text-xs font-semibold text-fg">
                    {lang === "bn" ? "সাইন আউট" : "Sign Out"}
                  </div>
                  <div className="text-[11px] text-fg-muted">
                    End your current session on this browser
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSignOutConfirmOpen(true)}
                className="min-h-touch px-4 py-2 rounded-button border border-danger/30 bg-danger/10 text-danger hover:bg-danger/15 text-xs font-semibold shrink-0 transition-colors"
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
