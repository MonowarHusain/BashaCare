"use client";

import React, { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth, BuildingMembership } from "@/context/AuthContext";
import { useI18n } from "@/context/I18nContext";
import { usePreferences } from "@/context/PreferencesContext";
import { useSeniorPreferences } from "@/context/SeniorPreferencesContext";
import { getAssignedFlats, getRoleFlags } from "@/lib/rbac";
import {
  Building2,
  LayoutDashboard,
  Building,
  ReceiptText,
  Users,
  LogIn,
  UserPlus,
  LogOut,
  Languages,
  CheckCircle,
  AlertCircle,
  ChevronDown,
  Copy,
  Check,
  PlusCircle,
  Wrench,
  Settings,
  Menu,
  X,
  Sun,
  Moon,
} from "lucide-react";

export default function Navbar() {
  const pathname = usePathname();
  const { user, profile, activeMembership, switchBuilding, isEmailVerified, logout } = useAuth();
  const { lang, toggleLang, t } = useI18n();
  const { theme, toggleTheme } = usePreferences();
  const { scale, easyMode, setScale, toggleEasyMode } = useSeniorPreferences();

  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const switcherRef = useRef<HTMLDivElement>(null);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (switcherRef.current && !switcherRef.current.contains(event.target as Node)) {
        setSwitcherOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleCopyCode = (e: React.MouseEvent, code: string) => {
    e.stopPropagation();
    navigator.clipboard.writeText(code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const { isTenant, isManagerOrAdmin } = getRoleFlags(
    activeMembership?.role || profile?.role,
    activeMembership?.isFoundingOwner
  );
  const canAccessSettings = true;

  const navLinks = [
    { href: "/dashboard", label: lang === "bn" ? "হোম" : "Home", icon: LayoutDashboard },
    { href: "/tickets", label: lang === "bn" ? "টিকিট" : "Tickets", icon: Wrench },
    ...(!isTenant
      ? [
          { href: "/flats", label: lang === "bn" ? "ফ্ল্যাট" : "Flats", icon: Building },
          { href: "/ledger", label: lang === "bn" ? "বিল ও খতিয়ান" : "Bills & Ledger", icon: ReceiptText },
        ]
      : []),
    ...(isManagerOrAdmin
      ? [{ href: "/members", label: lang === "bn" ? "সদস্য" : "Members", icon: Users }]
      : []),
  ];

  const membershipsList: BuildingMembership[] = profile?.memberships
    ? Object.values(profile.memberships)
    : [];

  return (
    <header className="border-b border-[#D1D1D6] dark:border-[#2C2C2E] bg-white/95 dark:bg-[#1C1C1E]/95 backdrop-blur sticky top-0 z-50 no-print">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 min-h-[60px] py-2 flex flex-wrap items-center justify-between gap-2">
        {/* Brand Logo & Name */}
        <div className="flex items-center gap-4">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg bg-[#007AFF] text-white">
              <Building2 className="w-4 h-4" />
            </div>
            <div>
              <span className="font-semibold text-base text-zinc-900 dark:text-zinc-50 tracking-tight">BashaCare</span>
              <span className="text-xs text-[#007AFF] font-medium ml-1.5 hidden sm:inline">(বাসা-কেয়ার)</span>
            </div>
          </Link>

          {/* Apartment Selector / Switcher Pill */}
          {user && activeMembership && (
            <div className="relative hidden lg:block" ref={switcherRef}>
              <button
                type="button"
                onClick={() => setSwitcherOpen(!switcherOpen)}
                className="flex items-center gap-2 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 transition-all"
              >
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-slate-900 truncate max-w-[140px]">
                    {activeMembership.buildingName}
                  </span>
                  <span className="font-mono text-[10px] font-black text-sky-800 bg-sky-100 px-1.5 py-0.5 rounded">
                    {activeMembership.apartmentCode}
                  </span>
                </div>

                <div
                  onClick={(e) => handleCopyCode(e, activeMembership.apartmentCode)}
                  className="p-1 rounded hover:bg-slate-300 text-slate-500 hover:text-slate-800 transition-all"
                  title="Copy Apartment Code"
                >
                  {copiedCode ? (
                    <Check className="w-3 h-3 text-emerald-600" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                </div>

                <ChevronDown className="w-3.5 h-3.5 text-slate-500 ml-0.5" />
              </button>

              {/* Dropdown Menu */}
              {switcherOpen && (
                <div className="absolute left-0 mt-2 w-72 bg-white rounded-2xl shadow-xl border border-slate-200 p-2 z-50 text-xs">
                  <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Your Apartments ({membershipsList.length})
                  </div>

                  <div className="max-h-60 overflow-y-auto space-y-1">
                    {membershipsList.map((mem) => {
                      const isActive = mem.buildingId === activeMembership.buildingId;
                      return (
                        <button
                          key={mem.buildingId}
                          type="button"
                          onClick={() => {
                            if (mem.status === "approved") {
                              switchBuilding(mem.buildingId);
                              setSwitcherOpen(false);
                            }
                          }}
                          className={`w-full p-2.5 rounded-xl text-left flex items-start justify-between gap-2 transition-all ${
                            isActive
                              ? "bg-sky-50 text-sky-900 font-bold border border-sky-200"
                              : "hover:bg-slate-50 text-slate-700"
                          }`}
                        >
                          <div>
                            <div className="flex items-center gap-1.5 font-bold">
                              <span>{mem.buildingName}</span>
                              {isActive && <Check className="w-3.5 h-3.5 text-sky-700" />}
                            </div>
                            <div className="flex items-center gap-2 text-[10px] text-slate-500 mt-0.5 font-mono">
                              <span>{mem.apartmentCode}</span>
                              <span>•</span>
                              <span>
                                {getAssignedFlats(mem).length > 1 ? "Units" : "Unit"}{" "}
                                {getAssignedFlats(mem).join(", ") || mem.flatId}
                              </span>
                            </div>
                          </div>

                          <span
                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded uppercase ${
                              mem.status === "approved"
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {mem.status === "approved" ? "Approved" : "Pending"}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="pt-2 mt-1 border-t border-slate-100">
                    <Link
                      href="/onboarding?mode=new"
                      onClick={() => setSwitcherOpen(false)}
                      className="w-full flex items-center gap-2 p-2 rounded-xl text-sky-800 hover:bg-sky-50 font-bold transition-all"
                    >
                      <PlusCircle className="w-4 h-4 text-sky-700" />
                      <span>{t("joinNewApartment")}</span>
                    </Link>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Navigation links */}
        {user && activeMembership && activeMembership.status === "approved" && (
          <nav className="hidden md:flex items-center gap-1">
            {navLinks.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`min-h-[44px] flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                    active
                      ? "bg-[#007AFF]/12 text-[#007AFF] border border-[#007AFF]/30"
                      : "text-[#3A3A3C] dark:text-[#AEAEB2] hover:text-[#111114] dark:hover:text-[#F2F2F7] hover:bg-[#F2F2F7] dark:hover:bg-[#2C2C2E]"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        )}

        {/* Right side controls */}
        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex items-center p-0.5 rounded-xl border border-[#D1D1D6] dark:border-[#2C2C2E] bg-[#F2F2F7] dark:bg-black"
            role="group"
            aria-label="Text size"
          >
            <button
              type="button"
              onClick={() => setScale("normal")}
              aria-label="Normal text size"
              aria-pressed={scale === "normal"}
              className={`min-h-[44px] px-2.5 rounded-lg text-xs font-bold transition-colors ${
                scale === "normal"
                  ? "bg-[#007AFF] text-white"
                  : "text-[#3A3A3C] dark:text-[#AEAEB2]"
              }`}
            >
              A-
            </button>
            <button
              type="button"
              onClick={() => setScale("large")}
              aria-label="Large text size"
              aria-pressed={scale === "large"}
              className={`min-h-[44px] px-2.5 rounded-lg text-sm font-bold transition-colors ${
                scale === "large"
                  ? "bg-[#007AFF] text-white"
                  : "text-[#3A3A3C] dark:text-[#AEAEB2]"
              }`}
            >
              A
            </button>
            <button
              type="button"
              onClick={() => setScale("xlarge")}
              aria-label="Extra large text size"
              aria-pressed={scale === "xlarge"}
              className={`min-h-[44px] px-2.5 rounded-lg text-base font-bold transition-colors ${
                scale === "xlarge"
                  ? "bg-[#007AFF] text-white"
                  : "text-[#3A3A3C] dark:text-[#AEAEB2]"
              }`}
            >
              A+
            </button>
          </div>

          <button
            type="button"
            onClick={toggleEasyMode}
            aria-pressed={easyMode}
            className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold transition-colors ${
              easyMode
                ? "border-[#007AFF] bg-[#007AFF] text-white"
                : "border-[#D1D1D6] dark:border-[#2C2C2E] bg-white dark:bg-[#1C1C1E] text-[#111114] dark:text-[#F2F2F7]"
            }`}
          >
            {lang === "bn" ? "সহজ ভিউ" : "Easy View"}
          </button>

          {user && activeMembership?.status === "approved" && canAccessSettings && (
            <Link
              href="/settings"
              className={`min-h-[44px] flex items-center gap-1.5 text-xs font-semibold px-3 rounded-xl border transition-all ${
                pathname === "/settings"
                  ? "bg-[#007AFF]/12 text-[#007AFF] border-[#007AFF]/30"
                  : "border-[#D1D1D6] dark:border-[#2C2C2E] hover:bg-[#F2F2F7] dark:hover:bg-[#2C2C2E] text-[#111114] dark:text-[#F2F2F7]"
              }`}
            >
              <Settings className="w-4 h-4" />
              <span>{t("navSettings")}</span>
            </Link>
          )}

          {/* EN / বাংলা Language Toggle */}
          <button
            onClick={toggleLang}
            className="min-h-[44px] flex items-center gap-1.5 text-xs font-semibold px-3 rounded-xl border border-[#D1D1D6] dark:border-[#2C2C2E] bg-white dark:bg-[#1C1C1E] hover:bg-[#F2F2F7] dark:hover:bg-[#2C2C2E] text-[#111114] dark:text-[#F2F2F7] transition-colors"
          >
            <Languages className="w-4 h-4 text-[#007AFF]" />
            <span>{lang === "en" ? "বাংলা" : "EN"}</span>
          </button>

          {/* Light / Dark Toggle */}
          <button
            type="button"
            onClick={toggleTheme}
            className="min-h-[44px] inline-flex items-center gap-1.5 px-3 rounded-xl border border-[#D1D1D6] dark:border-[#2C2C2E] bg-white dark:bg-[#1C1C1E] hover:bg-[#F2F2F7] dark:hover:bg-[#2C2C2E] text-xs font-semibold text-[#111114] dark:text-[#F2F2F7] transition-colors"
            aria-label="Toggle theme"
          >
            {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            <span className="hidden sm:inline">
              {theme === "dark" ? (lang === "bn" ? "লাইট" : "Light") : lang === "bn" ? "ডার্ক" : "Dark"}
            </span>
          </button>

          {user ? (
            <div className="flex items-center gap-3">
              <div className="text-right hidden sm:block">
                <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5 justify-end">
                  <span>{profile?.fullName || user.displayName || profile?.username || user.email}</span>
                  {isEmailVerified ? (
                    <span title="Email Verified">
                      <CheckCircle className="w-3.5 h-3.5 text-emerald-600 inline" />
                    </span>
                  ) : (
                    <span title="Email Unverified">
                      <AlertCircle className="w-3.5 h-3.5 text-amber-500 inline" />
                    </span>
                  )}
                </div>
                <div className="text-[10px] text-sky-800 font-semibold uppercase tracking-wider">
                  {activeMembership?.role
                    ? activeMembership.role === "admin"
                      ? "Admin"
                      : activeMembership.role === "manager"
                      ? "Manager"
                      : activeMembership.role === "owner"
                      ? "Owner"
                      : "Tenant"
                    : profile?.role || "Resident"}{" "}
                  • {getAssignedFlats(activeMembership).length > 1 ? "Units" : "Unit"}{" "}
                  {getAssignedFlats(activeMembership).join(", ") || profile?.flatId || "—"}
                </div>
              </div>

              {!isEmailVerified && (
                <Link
                  href="/verify-email"
                  className="hidden sm:inline-flex text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-md hover:bg-amber-100 transition-all"
                >
                  Verify Email
                </Link>
              )}

              <button
                onClick={() => logout()}
                className="flex items-center gap-1 text-xs font-bold text-red-600 hover:text-red-700 px-3 py-1.5 rounded-lg border border-red-200 hover:bg-red-50 transition-all"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{t("navLogout")}</span>
              </button>

              {activeMembership && (
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                  aria-label="Toggle navigation menu"
                  aria-expanded={mobileMenuOpen}
                  className="md:hidden p-2 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-100 transition-all"
                >
                  {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
                </button>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                href="/login"
                className="flex items-center gap-1.5 text-xs font-bold text-slate-700 hover:text-slate-900 px-3.5 py-2 rounded-xl hover:bg-slate-100 transition-all"
              >
                <LogIn className="w-4 h-4" />
                <span>{t("navLogin")}</span>
              </Link>
              <Link
                href="/register"
                className="flex items-center gap-1.5 text-xs font-bold bg-sky-700 hover:bg-sky-800 text-white px-4 py-2 rounded-xl transition-all shadow-sm"
              >
                <UserPlus className="w-4 h-4" />
                <span>{t("navRegister")}</span>
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Mobile Navigation Drawer (< md) */}
      {mobileMenuOpen && user && activeMembership && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-3 shadow-sm">
          {/* Mobile Active Building Switcher */}
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-500">
              <span>Your Apartments ({membershipsList.length})</span>
              <span className="font-mono text-sky-800 bg-sky-100 px-1.5 py-0.5 rounded">
                {activeMembership.apartmentCode}
              </span>
            </div>
            <div className="space-y-1 max-h-44 overflow-y-auto">
              {membershipsList.map((mem) => {
                const isActive = mem.buildingId === activeMembership.buildingId;
                return (
                  <button
                    key={mem.buildingId}
                    type="button"
                    onClick={() => {
                      if (mem.status === "approved") {
                        switchBuilding(mem.buildingId);
                        setMobileMenuOpen(false);
                      }
                    }}
                    className={`w-full px-2.5 py-2 rounded-lg text-left text-xs flex items-center justify-between ${
                      isActive
                        ? "bg-sky-100 text-sky-900 font-bold"
                        : "bg-white border border-slate-200 text-slate-700"
                    }`}
                  >
                    <span className="truncate">
                      {mem.buildingName} •{" "}
                      {getAssignedFlats(mem).length > 1 ? "Units" : "Unit"}{" "}
                      {getAssignedFlats(mem).join(", ") || mem.flatId}
                    </span>
                    <span className="text-[10px] font-mono uppercase text-slate-500 ml-2 shrink-0">
                      {mem.status}
                    </span>
                  </button>
                );
              })}
            </div>
            <Link
              href="/onboarding?mode=new"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-1.5 text-xs font-bold text-sky-800 pt-1"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>{t("joinNewApartment")}</span>
            </Link>
          </div>

          {/* Mobile Route Links */}
          {activeMembership.status === "approved" && (
            <nav className="grid grid-cols-2 gap-1.5">
              {navLinks.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-bold border transition-all ${
                      active
                        ? "bg-sky-50 text-sky-800 border-sky-200"
                        : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
              {canAccessSettings && (
                <Link
                  href="/settings"
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-bold border transition-all ${
                    pathname === "/settings"
                      ? "bg-sky-50 text-sky-800 border-sky-200"
                      : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  <Settings className="w-4 h-4 shrink-0" />
                  <span className="truncate">{t("navSettings")}</span>
                </Link>
              )}
            </nav>
          )}
        </div>
      )}
    </header>
  );
}
