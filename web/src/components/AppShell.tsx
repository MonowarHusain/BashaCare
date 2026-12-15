"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { db } from "@/lib/firebase";
import { useAuth, BuildingMembership, getAssignedFlats } from "@/context/AuthContext";
import { usePreferences } from "@/context/PreferencesContext";
import { useSeniorPreferences } from "@/context/SeniorPreferencesContext";
import { useWorkspaceData } from "@/context/WorkspaceDataContext";
import { useToast } from "@/components/ToastProvider";
import { getRoleFlags } from "@/lib/rbac";
import { isTicketConversationsEnabled } from "@/lib/featureFlags";
import { subscribeScopedFeedbackThreads } from "@/lib/ticketConversationClient";
import { isFeedbackThreadUnreadForUser } from "@/lib/ticketConversationPolicy";
import { subscribeScopedServiceBills } from "@/lib/scopedQueries";
import { formatNumber } from "@/lib/formatters";
import CommandPalette from "@/components/CommandPalette";
import TicketDrawer from "@/components/TicketDrawer";
import CreateTicketModal from "@/components/CreateTicketModal";
import IMonoAttribution from "@/components/IMonoAttribution";
import { OfflineStatusBanner } from "@/components/ui/StatusBanner";
import {
  Building2,
  Home,
  Wrench,
  Megaphone,
  MessagesSquare,
  Building,
  ReceiptText,
  CreditCard,
  Fuel,
  Users,
  Settings,
  LogOut,
  Search,
  Sun,
  Moon,
  Languages,
  ChevronDown,
  Copy,
  Check,
  PlusCircle,
  Menu,
  X,
  UserCircle2,
  Eye,
} from "lucide-react";

interface AppShellProps {
  title: string;
  subtitle?: string;
  headerActions?: React.ReactNode;
  children: React.ReactNode;
}

export default function AppShell({
  title,
  subtitle,
  headerActions,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const { user, profile, activeMembership, switchBuilding, logout } = useAuth();
  const { theme, lang, toggleTheme, toggleLang } = usePreferences();
  const { scale, easyMode, setScale, toggleEasyMode } = useSeniorPreferences();
  const {
    visibleTickets,
    pendingRequestsCount,
    unreadNoticesCount,
  } = useWorkspaceData();
  const { toast } = useToast();

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [billingBadgeCount, setBillingBadgeCount] = useState(0);
  const [feedbackUnreadCount, setFeedbackUnreadCount] = useState(0);
  const switcherRef = useRef<HTMLDivElement>(null);
  const accountMenuRef = useRef<HTMLDivElement>(null);

  const { isTenant, isManagerOrAdmin, normalizedRole } = getRoleFlags(
    activeMembership?.role || profile?.role,
    activeMembership?.isFoundingOwner
  );

  // Live sidebar/bottom-nav badge for pending/unpaid Service Charge bills
  useEffect(() => {
    const bId = activeMembership?.buildingId;
    if (!bId || activeMembership?.status !== "approved") {
      setBillingBadgeCount(0);
      return;
    }

    const assignedList = getAssignedFlats(activeMembership).map((f) =>
      f.trim().toUpperCase()
    );
    const assignedUpper = new Set(assignedList);

    const unsub = subscribeScopedServiceBills({
      db,
      buildingId: bId,
      isManagerOrAdmin,
      assignedFlats: assignedList,
      onDocs: (docs) => {
        let count = 0;
        docs.forEach((d) => {
          const data = d.data();
          const st = String(data.status || "unpaid");
          if (isManagerOrAdmin) {
            if (st === "submitted") count += 1;
          } else {
            const flat = String(data.flatNumber || "").trim().toUpperCase();
            if (assignedUpper.has(flat) && st === "unpaid") count += 1;
          }
        });
        setBillingBadgeCount(count);
      },
      onError: () => setBillingBadgeCount(0),
    });
    return () => unsub();
  }, [activeMembership, isManagerOrAdmin]);

  // Live badge for unread Feedback & Ticket Conversations (per-user readAtByUid isolated)
  useEffect(() => {
    const bId = activeMembership?.buildingId;
    if (!bId || !user?.uid || activeMembership?.status !== "approved") {
      setFeedbackUnreadCount(0);
      return;
    }

    const ticketChatsEnabled = isTicketConversationsEnabled();
    return subscribeScopedFeedbackThreads({
      db,
      buildingId: bId,
      uid: user.uid,
      isManagerOrAdmin,
      membership: activeMembership,
      onThreads: (threads) => {
        let count = 0;
        for (const thread of threads) {
          if (!ticketChatsEnabled && thread.conversationType === "ticket") {
            continue;
          }
          if (isFeedbackThreadUnreadForUser(thread, user.uid, isManagerOrAdmin)) {
            count += 1;
          }
        }
        setFeedbackUnreadCount(count);
      },
      onError: () => setFeedbackUnreadCount(0),
    });
  }, [activeMembership, user?.uid, isManagerOrAdmin]);

  // Global Cmd+K / Ctrl+K shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      }
      if (e.key === "Escape") {
        setAccountMenuOpen(false);
        setSwitcherOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Outside click for building switcher & account menu
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (switcherRef.current && !switcherRef.current.contains(target)) {
        setSwitcherOpen(false);
      }
      if (accountMenuRef.current && !accountMenuRef.current.contains(target)) {
        setAccountMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  const membershipsList: BuildingMembership[] = profile?.memberships
    ? Object.values(profile.memberships)
    : [];

  const assignedFlats = getAssignedFlats(
    activeMembership || (profile?.flatId ? { flatId: profile.flatId } : null)
  );
  const flatDisplay =
    assignedFlats.length > 1
      ? `${lang === "bn" ? "ফ্ল্যাট" : "Flats"} ${assignedFlats.join(", ")}`
      : assignedFlats.length === 1
      ? `${lang === "bn" ? "ফ্ল্যাট" : "Flat"} ${assignedFlats[0]}`
      : lang === "bn"
      ? "ফ্ল্যাট নেই"
      : "No Flat";

  const activeTicketBadge = visibleTickets.filter(
    (tk) =>
      tk.status === "open" ||
      tk.status === "in_progress" ||
      tk.status === "work_done" ||
      tk.status === "awaiting_approval" ||
      tk.status === "pending_approval" ||
      tk.status === "awaiting_verification"
  ).length;

  // Canonical 5-tab Resident Navigation: Home, Bills, Repairs, Notices, Messages
  const primaryNavItems = [
    {
      href: "/dashboard",
      label: lang === "bn" ? "হোম" : "Home",
      icon: Home,
      badge: 0,
    },
    {
      href: "/billing",
      label: lang === "bn" ? "বিল" : "Bills",
      icon: CreditCard,
      badge: billingBadgeCount,
    },
    {
      href: "/tickets",
      label: lang === "bn" ? "মেরামত" : "Repairs",
      icon: Wrench,
      badge: activeTicketBadge,
    },
    {
      href: "/notices",
      label: lang === "bn" ? "নোটিশ" : "Notices",
      icon: Megaphone,
      badge: unreadNoticesCount,
    },
    {
      href: "/feedback",
      label: lang === "bn" ? "বার্তা" : "Messages",
      icon: MessagesSquare,
      badge: feedbackUnreadCount,
    },
  ];

  // Role-preserved secondary navigation routes
  const secondaryNavItems = [
    ...(!isTenant
      ? [
          {
            href: "/ledger",
            label: isManagerOrAdmin
              ? lang === "bn"
                ? "আর্থিক খতিয়ান"
                : "Ledger"
              : lang === "bn"
              ? "ফ্ল্যাট ও ফান্ড খতিয়ান"
              : "My Flat & Fund",
            icon: ReceiptText,
            badge: 0,
          },
          {
            href: "/flats",
            label: lang === "bn" ? "ফ্ল্যাট" : "Flats",
            icon: Building,
            badge: 0,
          },
        ]
      : []),
    {
      href: "/operations",
      label: isManagerOrAdmin
        ? lang === "bn"
          ? "পরিচালনা"
          : "Operations"
        : lang === "bn"
        ? "রক্ষণাবেক্ষণ সূচি"
        : "Schedules",
      icon: Fuel,
      badge: 0,
    },
    ...(isManagerOrAdmin
      ? [
          {
            href: "/members",
            label: lang === "bn" ? "সদস্য" : "Members",
            icon: Users,
            badge: pendingRequestsCount,
          },
        ]
      : []),
  ];

  const initials = (profile?.fullName || user?.displayName || user?.email || "BC")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("");

  const handleCopyCode = (e: React.MouseEvent, code: string) => {
    e.stopPropagation();
    navigator.clipboard.writeText(code);
    setCopiedCode(true);
    toast.success(`Apartment code ${code} copied`);
    setTimeout(() => setCopiedCode(false), 1800);
  };

  const renderSidebarLink = (item: {
    href: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge: number;
  }) => {
    const Icon = item.icon;
    const isActive = pathname === item.href;
    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={() => setMobileNavOpen(false)}
        aria-current={isActive ? "page" : undefined}
        className={`min-h-touch flex items-center justify-between gap-2 px-3 py-2.5 rounded-button text-sm font-medium transition-colors ${
          isActive
            ? "bg-secondary-container text-on-secondary-container font-semibold"
            : "text-fg-muted hover:bg-surface-container hover:text-fg"
        }`}
      >
        <span className="flex items-center gap-2.5 truncate">
          <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="truncate">{item.label}</span>
        </span>
        {item.badge > 0 && (
          <span
            className={`px-2 py-0.5 rounded-pill text-[11px] font-mono font-semibold tabular-nums ${
              isActive
                ? "bg-primary text-on-primary"
                : "bg-surface-container border border-outline-variant text-fg-muted"
            }`}
          >
            {formatNumber(item.badge, lang)}
          </span>
        )}
      </Link>
    );
  };

  const sidebarContent = (
    <div className="flex flex-col flex-1 min-h-0">
      {/* Brand + Building Switcher */}
      <div className="p-3.5 border-b border-outline-variant space-y-3">
        <Link href="/dashboard" className="flex items-center gap-2.5 px-1">
          <div className="w-8 h-8 rounded-icon bg-primary text-on-primary flex items-center justify-center shrink-0">
            <Building2 className="w-4 h-4" />
          </div>
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="font-headline font-bold text-base tracking-tight text-fg truncate">
              BashaCare
            </span>
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-pill border border-outline-variant bg-surface-container text-fg-muted">
              Annex
            </span>
          </div>
        </Link>

        {activeMembership && (
          <div className="relative" ref={switcherRef}>
            <button
              type="button"
              onClick={() => setSwitcherOpen((prev) => !prev)}
              className="w-full min-h-touch flex items-center justify-between gap-2 px-3 py-2 rounded-button border border-outline-variant bg-surface-container-lowest hover:bg-surface-container text-left transition-colors"
            >
              <div className="min-w-0">
                <div className="text-xs font-semibold text-fg truncate">
                  {activeMembership.buildingName}
                </div>
                <div className="text-[11px] font-mono text-fg-muted flex items-center gap-1.5 mt-0.5">
                  <span>{activeMembership.apartmentCode || "BSH"}</span>
                </div>
              </div>
              <ChevronDown className="w-4 h-4 text-fg-muted shrink-0" />
            </button>

            {switcherOpen && (
              <div className="absolute left-0 right-0 mt-1.5 rounded-button border border-outline-variant bg-surface-container-lowest shadow-lg p-1.5 z-50 text-xs">
                <div className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-fg-muted flex items-center justify-between">
                  <span>Buildings ({membershipsList.length})</span>
                  {activeMembership.apartmentCode && (
                    <button
                      type="button"
                      onClick={(e) => handleCopyCode(e, activeMembership.apartmentCode)}
                      className="inline-flex items-center gap-1 text-primary hover:underline font-mono min-h-[36px] px-1.5"
                    >
                      {copiedCode ? (
                        <Check className="w-3 h-3" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                      <span>Copy</span>
                    </button>
                  )}
                </div>
                <div className="max-h-48 overflow-y-auto space-y-0.5">
                  {membershipsList.map((mem) => {
                    const isActive = mem.buildingId === activeMembership.buildingId;
                    const memFlats = getAssignedFlats(mem).join(", ") || mem.flatId;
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
                        className={`w-full min-h-touch px-2.5 py-2 rounded-icon text-left flex items-center justify-between gap-2 transition-colors ${
                          isActive
                            ? "bg-secondary-container text-on-secondary-container font-semibold"
                            : "hover:bg-surface-container text-fg"
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="truncate">{mem.buildingName}</div>
                          <div className="text-[11px] font-mono text-fg-muted truncate">
                            {memFlats} • {mem.status}
                          </div>
                        </div>
                        {isActive && <Check className="w-4 h-4 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
                <div className="pt-1 mt-1 border-t border-outline-variant">
                  <Link
                    href="/onboarding?mode=new"
                    onClick={() => setSwitcherOpen(false)}
                    className="min-h-touch flex items-center gap-1.5 px-2.5 py-2 rounded-icon text-primary hover:bg-secondary-container/70 font-semibold transition-colors"
                  >
                    <PlusCircle className="w-4 h-4" />
                    <span>Join or Register</span>
                  </Link>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Navigation Links */}
      <nav
        aria-label={lang === "bn" ? "প্রধান নেভিগেশন" : "Primary navigation"}
        className="flex-1 p-2.5 space-y-3 overflow-y-auto"
      >
        <div className="space-y-1">
          {primaryNavItems.map(renderSidebarLink)}
        </div>

        {secondaryNavItems.length > 0 && (
          <div className="pt-2 border-t border-outline-variant/80 space-y-1">
            <div className="px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-fg-muted">
              {isManagerOrAdmin
                ? lang === "bn"
                  ? "ব্যবস্থাপনা"
                  : "Management"
                : lang === "bn"
                ? "ভবন ও খতিয়ান"
                : "Building & Records"}
            </div>
            {secondaryNavItems.map(renderSidebarLink)}
          </div>
        )}
      </nav>

      {/* Bottom Account Card */}
      <div className="p-3 pb-7 border-t border-outline-variant space-y-2">
        <Link
          href="/settings"
          onClick={() => setMobileNavOpen(false)}
          className={`flex items-center gap-2.5 px-2.5 py-2 rounded-button transition-colors ${
            pathname === "/settings"
              ? "bg-secondary-container text-on-secondary-container"
              : "hover:bg-surface-container"
          }`}
        >
          <div className="w-9 h-9 rounded-icon bg-primary text-on-primary flex items-center justify-center text-xs font-bold shrink-0">
            {initials || "BC"}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-fg truncate">
              {profile?.fullName || user?.displayName || "Resident"}
            </div>
            <div className="text-[11px] font-mono text-fg-muted truncate">
              <span className="uppercase">{normalizedRole}</span> • {flatDisplay}
            </div>
          </div>
          <Settings className="w-4 h-4 text-fg-muted shrink-0" aria-hidden="true" />
        </Link>
        <button
          type="button"
          onClick={() => logout()}
          className="w-full min-h-touch flex items-center justify-center gap-1.5 px-3 py-2 rounded-button border border-outline-variant hover:bg-danger-container hover:border-danger/40 text-xs font-semibold text-fg-muted hover:text-on-danger-container transition-colors"
        >
          <LogOut className="w-4 h-4" />
          <span>{lang === "bn" ? "লগআউট" : "Sign Out"}</span>
        </button>
        <div className="pt-1 flex justify-center">
          <IMonoAttribution compact />
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-background text-foreground flex">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:w-[252px] lg:flex-col lg:fixed lg:inset-y-0 border-r border-outline-variant bg-surface-container-low z-30 no-print">
        {sidebarContent}
      </aside>

      {/* Mobile Slide-out Drawer (More / Building Switcher / Secondary Routes) */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 lg:hidden flex no-print"
          onClick={() => setMobileNavOpen(false)}
        >
          <aside
            role="dialog"
            aria-modal="true"
            aria-label={lang === "bn" ? "নেভিগেশন মেনু" : "Navigation menu"}
            className="w-[286px] max-w-[85vw] h-full flex flex-col bg-surface-container-low border-r border-outline-variant"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-3 py-2 border-b border-outline-variant">
              <span className="text-sm font-semibold text-fg">
                {lang === "bn" ? "মেনু" : "Menu"}
              </span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="min-h-touch min-w-[48px] flex items-center justify-center rounded-button text-fg-muted hover:text-fg hover:bg-surface-container transition-colors"
                aria-label="Close navigation"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-[252px] flex flex-col min-w-0 max-w-full overflow-x-clip">
        {/* Top Header Bar: scrolls naturally on mobile (< lg); sticky only on desktop (lg+) */}
        <header className="lg:sticky lg:top-0 z-20 min-h-[64px] py-2.5 border-b border-outline-variant bg-surface-container-lowest/95 backdrop-blur px-4 sm:px-6 flex flex-wrap items-center justify-between gap-2.5 no-print">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden min-h-touch px-3 rounded-button border border-outline-variant bg-surface-container-lowest text-fg hover:bg-surface-container inline-flex items-center gap-1.5 text-xs font-semibold transition-colors shrink-0"
              aria-label={lang === "bn" ? "মেনু খুলুন" : "Open menu"}
            >
              <Menu className="w-4 h-4" />
              <span className="hidden sm:inline">{lang === "bn" ? "মেনু" : "Menu"}</span>
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs">
                <span className="hidden sm:inline text-fg-muted truncate max-w-[180px] font-medium">
                  {activeMembership?.buildingName || "BashaCare"}
                </span>
                <span className="hidden sm:inline text-outline">/</span>
                <h1 className="font-headline text-lg sm:text-xl text-fg truncate">
                  {title}
                </h1>
              </div>
              {subtitle && (
                <p className="text-xs text-fg-muted truncate hidden md:block">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          {/* Utility & Labeled Account Menu Controls */}
          <div className="flex flex-wrap items-center gap-2 shrink-0 max-w-full">
            <div className="hidden md:flex flex-wrap items-center gap-2">
              {headerActions}

              {/* A- | A | A+ Text Scaler */}
              <div
                className="inline-flex items-center p-0.5 rounded-button border border-outline-variant bg-surface-container"
                role="group"
                aria-label={lang === "bn" ? "লেখার আকার" : "Text size"}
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

              {/* Easy View Toggle */}
              <button
                type="button"
                onClick={toggleEasyMode}
                aria-pressed={easyMode}
                className={`min-h-touch inline-flex items-center gap-1.5 px-3 rounded-button border text-xs font-semibold transition-colors ${
                  easyMode
                    ? "border-primary bg-primary text-on-primary"
                    : "border-outline-variant bg-surface-container-lowest text-fg hover:bg-surface-container"
                }`}
              >
                <span>{lang === "bn" ? "সহজ ভিউ" : "Easy View"}</span>
              </button>

              <button
                type="button"
                onClick={() => setCommandOpen(true)}
                className="hidden xl:inline-flex items-center gap-2 px-3 min-h-touch rounded-button border border-outline-variant bg-surface-container-low hover:border-outline text-xs font-medium text-fg-muted hover:text-fg transition-colors"
              >
                <Search className="w-3.5 h-3.5" />
                <span>{lang === "bn" ? "খুঁজুন" : "Search"}</span>
                <kbd className="px-1.5 py-0.5 rounded bg-surface-container-lowest border border-outline-variant font-mono text-[11px] text-fg">
                  ⌘K
                </kbd>
              </button>
            </div>

            <button
              type="button"
              onClick={toggleLang}
              className="inline-flex items-center gap-1.5 px-3 min-h-touch rounded-button border border-outline-variant bg-surface-container-lowest hover:bg-surface-container text-xs font-semibold text-fg transition-colors"
            >
              <Languages className="w-4 h-4 text-primary" aria-hidden="true" />
              <span>{lang === "en" ? "বাংলা" : "EN"}</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              className="hidden sm:inline-flex min-h-touch items-center gap-1.5 px-3 rounded-button border border-outline-variant bg-surface-container-lowest hover:bg-surface-container text-xs font-semibold text-fg transition-colors"
              aria-label="Toggle theme"
            >
              {theme === "dark" ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
              <span className="hidden lg:inline">
                {theme === "dark"
                  ? lang === "bn"
                    ? "লাইট"
                    : "Light"
                  : lang === "bn"
                  ? "ডার্ক"
                  : "Dark"}
              </span>
            </button>

            {/* Labeled Account Menu */}
            <div className="relative" ref={accountMenuRef}>
              <button
                type="button"
                onClick={() => setAccountMenuOpen((prev) => !prev)}
                aria-haspopup="menu"
                aria-expanded={accountMenuOpen}
                className={`min-h-touch inline-flex items-center gap-1.5 px-3 rounded-button border text-xs font-semibold transition-colors ${
                  accountMenuOpen || pathname === "/settings"
                    ? "border-primary bg-secondary-container text-on-secondary-container"
                    : "border-outline-variant bg-surface-container-lowest hover:bg-surface-container text-fg"
                }`}
              >
                <UserCircle2 className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                <span>{lang === "bn" ? "অ্যাকাউন্ট" : "Account"}</span>
                <ChevronDown className="w-3.5 h-3.5 text-fg-muted shrink-0" aria-hidden="true" />
              </button>

              {accountMenuOpen && (
                <div
                  role="menu"
                  aria-label={lang === "bn" ? "অ্যাকাউন্ট মেনু" : "Account menu"}
                  className="absolute right-0 mt-2 w-72 max-w-[calc(100vw-2rem)] rounded-card border-[1.5px] border-outline-variant bg-surface-container-lowest shadow-xl p-3 z-50 space-y-3"
                >
                  {/* Profile Header */}
                  <div className="flex items-center gap-2.5 pb-2.5 border-b border-outline-variant">
                    <div className="w-10 h-10 rounded-icon bg-primary text-on-primary flex items-center justify-center text-xs font-bold shrink-0">
                      {initials || "BC"}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-fg truncate">
                        {profile?.fullName || user?.displayName || "Resident"}
                      </div>
                      <div className="text-xs font-mono text-fg-muted truncate">
                        <span className="uppercase">{normalizedRole}</span> • {flatDisplay}
                      </div>
                      {activeMembership?.buildingName && (
                        <div className="text-xs text-fg-muted truncate">
                          {activeMembership.buildingName}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Quick Display Controls (especially helpful on mobile where top bar is compact) */}
                  <div className="space-y-2 md:hidden pb-2.5 border-b border-outline-variant">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-fg-muted">
                        {lang === "bn" ? "লেখার আকার" : "Text Size"}
                      </span>
                      <div className="inline-flex items-center p-0.5 rounded-button border border-outline-variant bg-surface-container">
                        {(["normal", "large", "xlarge"] as const).map((sz, i) => (
                          <button
                            key={sz}
                            type="button"
                            onClick={() => setScale(sz)}
                            className={`min-h-[38px] px-2.5 rounded-icon text-xs font-bold transition-colors ${
                              scale === sz
                                ? "bg-primary text-on-primary"
                                : "text-fg-muted hover:text-fg"
                            }`}
                          >
                            {i === 0 ? "A-" : i === 1 ? "A" : "A+"}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={toggleEasyMode}
                        aria-pressed={easyMode}
                        className={`min-h-touch px-3 rounded-button border text-xs font-semibold inline-flex items-center justify-center gap-1.5 ${
                          easyMode
                            ? "border-primary bg-primary text-on-primary"
                            : "border-outline-variant bg-surface-container-low text-fg"
                        }`}
                      >
                        <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{lang === "bn" ? "সহজ ভিউ" : "Easy View"}</span>
                      </button>
                      <button
                        type="button"
                        onClick={toggleTheme}
                        className="min-h-touch px-3 rounded-button border border-outline-variant bg-surface-container-low text-xs font-semibold text-fg inline-flex items-center justify-center gap-1.5"
                      >
                        {theme === "dark" ? (
                          <Sun className="w-3.5 h-3.5" />
                        ) : (
                          <Moon className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {theme === "dark"
                            ? lang === "bn"
                              ? "লাইট"
                              : "Light"
                            : lang === "bn"
                            ? "ডার্ক"
                            : "Dark"}
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* Role-Specific Quick Links */}
                  <div className="space-y-1">
                    <Link
                      role="menuitem"
                      href="/settings"
                      onClick={() => setAccountMenuOpen(false)}
                      className="min-h-touch flex items-center gap-2.5 px-3 py-2 rounded-button text-sm font-semibold text-fg hover:bg-surface-container transition-colors"
                    >
                      <Settings className="w-4 h-4 text-primary" aria-hidden="true" />
                      <span>
                        {lang === "bn" ? "অ্যাকাউন্ট ও সেটিংস" : "Account & Settings"}
                      </span>
                    </Link>
                    {!isTenant && (
                      <Link
                        role="menuitem"
                        href="/ledger"
                        onClick={() => setAccountMenuOpen(false)}
                        className="min-h-touch flex items-center gap-2.5 px-3 py-2 rounded-button text-sm font-medium text-fg hover:bg-surface-container transition-colors"
                      >
                        <ReceiptText className="w-4 h-4 text-primary" aria-hidden="true" />
                        <span>
                          {lang === "bn"
                            ? "ফ্ল্যাট ও ফান্ড খতিয়ান"
                            : "My Flat & Fund Ledger"}
                        </span>
                      </Link>
                    )}
                    <button
                      role="menuitem"
                      type="button"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        logout();
                      }}
                      className="w-full min-h-touch flex items-center gap-2.5 px-3 py-2 rounded-button text-sm font-semibold text-danger hover:bg-danger-container hover:text-on-danger-container transition-colors"
                    >
                      <LogOut className="w-4 h-4" aria-hidden="true" />
                      <span>{lang === "bn" ? "লগআউট" : "Sign Out"}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Mobile Header Actions Row (when a page supplies headerActions like New Ticket) */}
        {headerActions && (
          <div className="md:hidden px-4 pt-3 flex flex-wrap items-center gap-2 no-print">
            {headerActions}
          </div>
        )}

        {/* Page Main */}
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 pt-5 pb-28 lg:py-6">
          <OfflineStatusBanner className="mb-4" />
          {children}
        </main>
      </div>

      {/* Mobile Fixed Bottom Navigation (ONLY fixed nav element on mobile) */}
      <nav
        aria-label={lang === "bn" ? "মোবাইল নেভিগেশন" : "Mobile bottom navigation"}
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t border-outline-variant bg-surface-container-lowest/95 backdrop-blur px-1.5 pt-1.5 pb-[max(0.45rem,env(safe-area-inset-bottom))] no-print"
      >
        <div className="grid grid-cols-5 gap-1 max-w-lg mx-auto">
          {primaryNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={`relative flex flex-col items-center justify-center gap-1 rounded-button px-1 py-1.5 transition-colors ${
                  easyMode ? "min-h-[68px]" : "min-h-[60px]"
                } ${
                  isActive
                    ? "bg-secondary-container text-on-secondary-container font-bold"
                    : "text-fg-muted hover:text-fg hover:bg-surface-container"
                }`}
              >
                <div className="relative">
                  <Icon className="w-5 h-5" aria-hidden="true" />
                  {item.badge > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-[18px] h-[18px] px-1 rounded-pill bg-primary text-on-primary text-[10px] font-mono font-bold tabular-nums flex items-center justify-center">
                      {item.badge > 99 ? "99+" : formatNumber(item.badge, lang)}
                    </span>
                  )}
                </div>
                <span className="text-[11px] leading-tight truncate max-w-full">
                  {item.label}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Global Overlays */}
      <CommandPalette open={commandOpen} onClose={() => setCommandOpen(false)} />
      <TicketDrawer />
      <CreateTicketModal />
    </div>
  );
}
