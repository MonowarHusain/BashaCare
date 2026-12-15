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
    { href: "/billing", label: lang === "bn" ? "বিল" : "Bills", icon: ReceiptText },
    { href: "/tickets", label: lang === "bn" ? "মেরামত" : "Repairs", icon: Wrench },
    ...(!isTenant
      ? [
          { href: "/flats", label: lang === "bn" ? "ফ্ল্যাট" : "Flats", icon: Building },
          { href: "/ledger", label: lang === "bn" ? "খতিয়ান" : "Ledger", icon: ReceiptText },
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
    <header className="border-b border-outline-variant bg-surface-container-lowest/95 backdrop-blur md:sticky md:top-0 z-50 no-print">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 min-h-[64px] py-2 flex flex-wrap items-center justify-between gap-2">
        {/* Brand Logo & Name */}
        <div className="flex items-center gap-4">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="p-2 rounded-icon bg-primary text-on-primary">
              <Building2 className="w-4 h-4" />
            </div>
            <div>
              <span className="font-headline font-bold text-base text-fg tracking-tight">BashaCare</span>
              <span className="text-xs text-primary font-semibold ml-1.5 hidden sm:inline">(বাসা-কেয়ার)</span>
            </div>
          </Link>

          {/* Apartment Selector / Switcher Pill */}
          {user && activeMembership && (
            <div className="relative hidden lg:block" ref={switcherRef}>
              <button
                type="button"
                onClick={() => setSwitcherOpen(!switcherOpen)}
                className="flex items-center gap-2 px-3 py-1.5 min-h-touch bg-surface-container-low hover:bg-surface-container border border-outline-variant rounded-button text-xs font-semibold text-fg transition-colors"
              >
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-fg truncate max-w-[140px]">
                    {activeMembership.buildingName}
                  </span>
                  <span className="font-mono text-[11px] font-bold text-on-secondary-container bg-secondary-container px-2 py-0.5 rounded-pill">
                    {activeMembership.apartmentCode}
                  </span>
                </div>

                <div
                  onClick={(e) => handleCopyCode(e, activeMembership.apartmentCode)}
                  className="p-1.5 rounded-icon hover:bg-surface-container-high text-fg-muted hover:text-fg transition-colors"
                  title="Copy Apartment Code"
                >
                  {copiedCode ? (
                    <Check className="w-3.5 h-3.5 text-success" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </div>

                <ChevronDown className="w-4 h-4 text-fg-muted ml-0.5" />
              </button>

              {/* Dropdown Menu */}
              {switcherOpen && (
                <div className="absolute left-0 mt-2 w-72 bg-surface-container-lowest rounded-card shadow-xl border border-outline-variant p-2 z-50 text-xs">
                  <div className="px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-fg-muted">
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
                          className={`w-full min-h-touch p-2.5 rounded-button text-left flex items-start justify-between gap-2 transition-colors ${
                            isActive
                              ? "bg-secondary-container text-on-secondary-container font-bold border border-primary/25"
                              : "hover:bg-surface-container text-fg"
                          }`}
                        >
                          <div>
                            <div className="flex items-center gap-1.5 font-bold">
                              <span>{mem.buildingName}</span>
                              {isActive && <Check className="w-3.5 h-3.5 text-primary" />}
                            </div>
                            <div className="flex items-center gap-2 text-[11px] text-fg-muted mt-0.5 font-mono">
                              <span>{mem.apartmentCode}</span>
                              <span>•</span>
                              <span>
                                {getAssignedFlats(mem).length > 1 ? "Units" : "Unit"}{" "}
                                {getAssignedFlats(mem).join(", ") || mem.flatId}
                              </span>
                            </div>
                          </div>

                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-pill uppercase ${
                              mem.status === "approved"
                                ? "bg-success-container text-on-success-container"
                                : "bg-warning-container text-on-warning-container"
                            }`}
                          >
                            {mem.status === "approved" ? "Approved" : "Pending"}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="pt-2 mt-1 border-t border-outline-variant">
                    <Link
                      href="/onboarding?mode=new"
                      onClick={() => setSwitcherOpen(false)}
                      className="w-full min-h-touch flex items-center gap-2 p-2.5 rounded-button text-primary hover:bg-secondary-container/70 font-bold transition-colors"
                    >
                      <PlusCircle className="w-4 h-4 text-primary" />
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
          <nav className="hidden xl:flex items-center gap-1">
            {navLinks.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`min-h-touch flex items-center gap-1.5 px-3 py-2 rounded-button text-xs font-semibold transition-colors ${
                    active
                      ? "bg-secondary-container text-on-secondary-container border border-primary/25"
                      : "text-fg-muted hover:text-fg hover:bg-surface-container"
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
        <div className="flex flex-wrap items-center gap-1.5 min-w-0 max-w-full">
          <div
            className="hidden lg:inline-flex items-center p-0.5 rounded-button border border-outline-variant bg-surface-container"
            role="group"
            aria-label="Text size"
          >
            <button
              type="button"
              onClick={() => setScale("normal")}
              aria-label="Normal text size"
              aria-pressed={scale === "normal"}
              className={`min-h-touch px-2.5 rounded-icon text-xs font-bold transition-colors ${
                scale === "normal"
                  ? "bg-primary text-on-primary"
                  : "text-fg-muted hover:text-fg"
              }`}
            >
              A-
            </button>
            <button
              type="button"
              onClick={() => setScale("large")}
              aria-label="Large text size"
              aria-pressed={scale === "large"}
              className={`min-h-touch px-2.5 rounded-icon text-sm font-bold transition-colors ${
                scale === "large"
                  ? "bg-primary text-on-primary"
                  : "text-fg-muted hover:text-fg"
              }`}
            >
              A
            </button>
            <button
              type="button"
              onClick={() => setScale("xlarge")}
              aria-label="Extra large text size"
              aria-pressed={scale === "xlarge"}
              className={`min-h-touch px-2.5 rounded-icon text-base font-bold transition-colors ${
                scale === "xlarge"
                  ? "bg-primary text-on-primary"
                  : "text-fg-muted hover:text-fg"
              }`}
            >
              A+
            </button>
          </div>

          <button
            type="button"
            onClick={toggleEasyMode}
            aria-pressed={easyMode}
            className={`hidden sm:inline-flex min-h-touch items-center px-3 rounded-button border text-xs font-semibold transition-colors ${
              easyMode
                ? "border-primary bg-primary text-on-primary"
                : "border-outline-variant bg-surface-container-lowest text-fg hover:bg-surface-container"
            }`}
          >
            {lang === "bn" ? "সহজ ভিউ" : "Easy View"}
          </button>

          {user && activeMembership?.status === "approved" && canAccessSettings && (
            <Link
              href="/settings"
              className={`min-h-touch flex items-center gap-1.5 text-xs font-semibold px-3 rounded-button border transition-colors ${
                pathname === "/settings"
                  ? "bg-secondary-container text-on-secondary-container border-primary/25"
                  : "border-outline-variant hover:bg-surface-container text-fg"
              }`}
            >
              <Settings className="w-4 h-4" />
              <span>{t("navSettings")}</span>
            </Link>
          )}

          {/* EN / বাংলা Language Toggle */}
          <button
            type="button"
            onClick={toggleLang}
            className="min-h-touch flex items-center gap-1.5 text-xs font-semibold px-3 rounded-button border border-outline-variant bg-surface-container-lowest hover:bg-surface-container text-fg transition-colors"
          >
            <Languages className="w-4 h-4 text-primary" />
            <span>{lang === "en" ? "বাংলা" : "EN"}</span>
          </button>

          {/* Light / Dark Toggle */}
          <button
            type="button"
            onClick={toggleTheme}
            className="min-h-touch inline-flex items-center gap-1.5 px-3 rounded-button border border-outline-variant bg-surface-container-lowest hover:bg-surface-container text-xs font-semibold text-fg transition-colors"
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
                <div className="text-xs font-bold text-fg flex items-center gap-1.5 justify-end">
                  <span>{profile?.fullName || user.displayName || profile?.username || user.email}</span>
                  {isEmailVerified ? (
                    <span title="Email Verified">
                      <CheckCircle className="w-3.5 h-3.5 text-success inline" />
                    </span>
                  ) : (
                    <span title="Email Unverified">
                      <AlertCircle className="w-3.5 h-3.5 text-warning inline" />
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-primary font-semibold uppercase tracking-wider">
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
                  className="hidden sm:inline-flex items-center min-h-[36px] text-xs font-semibold text-on-warning-container bg-warning-container border border-warning/35 px-2.5 py-1 rounded-pill hover:opacity-90 transition-opacity"
                >
                  Verify Email
                </Link>
              )}

              <button
                type="button"
                onClick={() => logout()}
                className="min-h-touch flex items-center gap-1 text-xs font-bold text-danger hover:text-on-danger-container px-3 py-1.5 rounded-button border border-danger/35 hover:bg-danger-container transition-colors"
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
                  className="md:hidden min-h-touch min-w-[48px] flex items-center justify-center rounded-button border border-outline-variant text-fg hover:bg-surface-container transition-colors"
                >
                  {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
                </button>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                href="/login"
                className="min-h-touch flex items-center gap-1.5 text-xs font-bold text-fg hover:bg-surface-container px-3.5 py-2 rounded-button border border-outline-variant transition-colors"
              >
                <LogIn className="w-4 h-4" />
                <span>{t("navLogin")}</span>
              </Link>
              <Link
                href="/register"
                className="min-h-touch flex items-center gap-1.5 text-xs font-bold bg-primary hover:bg-primary-hover text-on-primary px-4 py-2 rounded-button transition-colors"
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
        <div className="md:hidden border-t border-outline-variant bg-surface-container-lowest px-4 py-3 space-y-3">
          {/* Mobile Active Building Switcher */}
          <div className="p-3 rounded-card bg-surface-container-low border border-outline-variant space-y-2">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-fg-muted">
              <span>Your Apartments ({membershipsList.length})</span>
              <span className="font-mono text-on-secondary-container bg-secondary-container px-2 py-0.5 rounded-pill">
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
                    className={`w-full min-h-touch px-3 py-2 rounded-button text-left text-xs flex items-center justify-between ${
                      isActive
                        ? "bg-secondary-container text-on-secondary-container font-bold"
                        : "bg-surface-container-lowest border border-outline-variant text-fg"
                    }`}
                  >
                    <span className="truncate">
                      {mem.buildingName} •{" "}
                      {getAssignedFlats(mem).length > 1 ? "Units" : "Unit"}{" "}
                      {getAssignedFlats(mem).join(", ") || mem.flatId}
                    </span>
                    <span className="text-[11px] font-mono uppercase text-fg-muted ml-2 shrink-0">
                      {mem.status}
                    </span>
                  </button>
                );
              })}
            </div>
            <Link
              href="/onboarding?mode=new"
              onClick={() => setMobileMenuOpen(false)}
              className="min-h-touch flex items-center gap-1.5 text-xs font-bold text-primary pt-1"
            >
              <PlusCircle className="w-4 h-4" />
              <span>{t("joinNewApartment")}</span>
            </Link>
          </div>

          {/* Mobile Route Links */}
          {activeMembership.status === "approved" && (
            <nav className="grid grid-cols-2 gap-2">
              {navLinks.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`min-h-touch flex items-center gap-2 px-3 py-2.5 rounded-button text-xs font-bold border transition-colors ${
                      active
                        ? "bg-secondary-container text-on-secondary-container border-primary/25"
                        : "bg-surface-container-low text-fg border-outline-variant hover:bg-surface-container"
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
                  className={`min-h-touch flex items-center gap-2 px-3 py-2.5 rounded-button text-xs font-bold border transition-colors ${
                    pathname === "/settings"
                      ? "bg-secondary-container text-on-secondary-container border-primary/25"
                      : "bg-surface-container-low text-fg border-outline-variant hover:bg-surface-container"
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
