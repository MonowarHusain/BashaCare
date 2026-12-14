"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth, BuildingMembership, getAssignedFlats } from "@/context/AuthContext";
import { usePreferences } from "@/context/PreferencesContext";
import { useSeniorPreferences } from "@/context/SeniorPreferencesContext";
import { useWorkspaceData } from "@/context/WorkspaceDataContext";
import { useToast } from "@/components/ToastProvider";
import { getRoleFlags } from "@/lib/rbac";
import { subscribeScopedServiceBills } from "@/lib/scopedQueries";
import { formatNumber } from "@/lib/formatters";
import CommandPalette from "@/components/CommandPalette";
import TicketDrawer from "@/components/TicketDrawer";
import CreateTicketModal from "@/components/CreateTicketModal";
import IMonoAttribution from "@/components/IMonoAttribution";
import {
  Building2,
  LayoutDashboard,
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
  const [commandOpen, setCommandOpen] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [billingBadgeCount, setBillingBadgeCount] = useState(0);
  const [feedbackUnreadCount, setFeedbackUnreadCount] = useState(0);
  const switcherRef = useRef<HTMLDivElement>(null);

  const { isTenant, isManagerOrAdmin, normalizedRole } = getRoleFlags(
    activeMembership?.role || profile?.role,
    activeMembership?.isFoundingOwner
  );

  // Subtle sidebar count badge for pending/unpaid Service Charge bills
  useEffect(() => {
    const bId = activeMembership?.buildingId;
    if (!bId || activeMembership?.status !== "approved") {
      setBillingBadgeCount(0);
      return;
    }

    const assignedList = getAssignedFlats(activeMembership).map((f) => f.trim().toUpperCase());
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

  // Live sidebar badge count for unread Feedback & Chat threads
  useEffect(() => {
    const bId = activeMembership?.buildingId;
    if (!bId || !user?.uid || activeMembership?.status !== "approved") {
      setFeedbackUnreadCount(0);
      return;
    }

    const q = isManagerOrAdmin
      ? query(
          collection(db, "feedback_threads"),
          where("buildingId", "==", bId)
        )
      : query(
          collection(db, "feedback_threads"),
          where("buildingId", "==", bId),
          where("createdByUid", "==", user.uid)
        );

    const unsub = onSnapshot(
      q,
      (snap) => {
        let count = 0;
        snap.forEach((d) => {
          const data = d.data();
          const unread = isManagerOrAdmin
            ? Boolean(data.unreadByAdmin)
            : Boolean(data.unreadByResident);
          if (unread) count += 1;
        });
        setFeedbackUnreadCount(count);
      },
      () => setFeedbackUnreadCount(0)
    );

    return () => unsub();
  }, [activeMembership, user?.uid, isManagerOrAdmin]);

  // Global Cmd+K / Ctrl+K shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Outside click for building switcher
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (switcherRef.current && !switcherRef.current.contains(e.target as Node)) {
        setSwitcherOpen(false);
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
      ? `Flats ${assignedFlats.join(", ")}`
      : assignedFlats.length === 1
      ? `Flat ${assignedFlats[0]}`
      : "No Flat";

  const activeTicketBadge = visibleTickets.filter(
    (tk) =>
      tk.status === "open" ||
      tk.status === "in_progress" ||
      tk.status === "awaiting_approval" ||
      tk.status === "pending_approval" ||
      tk.status === "awaiting_verification"
  ).length;

  const navItems = [
    {
      href: "/dashboard",
      label: lang === "bn" ? "হোম (ড্যাশবোর্ড)" : "Home",
      icon: LayoutDashboard,
      badge: 0,
    },
    {
      href: "/tickets",
      label: lang === "bn" ? "সমস্যা ও টিকিট" : "Tickets",
      icon: Wrench,
      badge: activeTicketBadge,
    },
    {
      href: "/billing",
      label: lang === "bn" ? "সার্ভিস বিল" : "Bills",
      icon: CreditCard,
      badge: billingBadgeCount,
    },
    {
      href: "/operations",
      label: lang === "bn" ? "পরিচালনা" : "Operations",
      icon: Fuel,
      badge: 0,
    },
    {
      href: "/notices",
      label: lang === "bn" ? "নোটিশ" : "Notices",
      icon: Megaphone,
      badge: unreadNoticesCount,
    },
    {
      href: "/feedback",
      label: lang === "bn" ? "মতামত ও চ্যাট" : "Feedback & Chat",
      icon: MessagesSquare,
      badge: feedbackUnreadCount,
    },
    ...(!isTenant
      ? [
          {
            href: "/flats",
            label: lang === "bn" ? "ফ্ল্যাট" : "Flats",
            icon: Building,
            badge: 0,
          },
          {
            href: "/ledger",
            label: lang === "bn" ? "খতিয়ান ও হিসাব" : "Ledger",
            icon: ReceiptText,
            badge: 0,
          },
        ]
      : []),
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
    {
      href: "/settings",
      label: lang === "bn" ? "সেটিংস" : "Settings",
      icon: Settings,
      badge: 0,
    },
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

  const sidebarContent = (
    <div className="flex flex-col flex-1 min-h-0">
      {/* Brand + Building Switcher */}
      <div className="p-3.5 border-b border-slate-200 dark:border-[#26262c] space-y-3">
        <Link href="/dashboard" className="flex items-center gap-2 px-1">
          <div className="w-7 h-7 rounded-lg bg-[#007AFF] text-white flex items-center justify-center">
            <Building2 className="w-4 h-4" />
          </div>
          <div className="flex items-center gap-1.5">
            <span className="font-bold text-sm tracking-tight text-slate-900 dark:text-zinc-100">
              BashaCare
            </span>
            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded border border-slate-200 dark:border-[#26262c] bg-slate-100 dark:bg-[#1c1c21] text-slate-500 dark:text-zinc-400">
              Annex
            </span>
          </div>
        </Link>

        {activeMembership && (
          <div className="relative" ref={switcherRef}>
            <button
              type="button"
              onClick={() => setSwitcherOpen((prev) => !prev)}
              className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border border-slate-200 dark:border-[#26262c] bg-slate-50 dark:bg-[#19191d] hover:bg-slate-100 dark:hover:bg-[#1c1c21] text-left transition-colors"
            >
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-900 dark:text-zinc-100 truncate">
                  {activeMembership.buildingName}
                </div>
                <div className="text-[10px] font-mono text-slate-500 dark:text-zinc-400 flex items-center gap-1.5 mt-0.5">
                  <span>{activeMembership.apartmentCode || "BSH"}</span>
                </div>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            </button>

            {switcherOpen && (
              <div className="absolute left-0 right-0 mt-1.5 rounded-xl border border-slate-200 dark:border-[#26262c] bg-white dark:bg-[#141417] shadow-xl p-1.5 z-50 text-xs">
                <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500 flex items-center justify-between">
                  <span>Buildings ({membershipsList.length})</span>
                  {activeMembership.apartmentCode && (
                    <button
                      type="button"
                      onClick={(e) => handleCopyCode(e, activeMembership.apartmentCode)}
                      className="inline-flex items-center gap-1 text-[#007AFF] hover:underline font-mono"
                    >
                      {copiedCode ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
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
                        className={`w-full px-2 py-1.5 rounded-lg text-left flex items-center justify-between gap-2 ${
                          isActive
                            ? "bg-[#007AFF]/10 text-[#007AFF] font-semibold"
                            : "hover:bg-slate-100 dark:hover:bg-[#1c1c21] text-slate-700 dark:text-zinc-300"
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="truncate">{mem.buildingName}</div>
                          <div className="text-[10px] font-mono text-slate-500 dark:text-zinc-400 truncate">
                            {memFlats} • {mem.status}
                          </div>
                        </div>
                        {isActive && <Check className="w-3.5 h-3.5 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
                <div className="pt-1 mt-1 border-t border-slate-100 dark:border-[#26262c]">
                  <Link
                    href="/onboarding?mode=new"
                    onClick={() => setSwitcherOpen(false)}
                    className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-[#007AFF] hover:bg-[#007AFF]/10 font-medium"
                  >
                    <PlusCircle className="w-3.5 h-3.5" />
                    <span>Join or Register</span>
                  </Link>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 p-2.5 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileNavOpen(false)}
              className={`min-h-[44px] flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                isActive
                  ? "bg-[#007AFF]/12 text-[#007AFF] font-semibold"
                  : "text-[#3A3A3C] dark:text-[#AEAEB2] hover:bg-[#F2F2F7] dark:hover:bg-[#2C2C2E] hover:text-[#111114] dark:hover:text-[#F2F2F7]"
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </span>
              {item.badge > 0 && (
                <span
                  className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono font-semibold tabular-nums ${
                    isActive
                      ? "bg-[#007AFF] text-white"
                      : "bg-slate-100 dark:bg-[#1c1c21] border border-slate-200 dark:border-[#26262c] text-slate-600 dark:text-zinc-300"
                  }`}
                >
                  {formatNumber(item.badge, lang)}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Bottom User Card */}
      <div className="p-3 pb-9 border-t border-slate-200 dark:border-[#26262c] space-y-2.5">
        <div className="flex items-center gap-2.5 px-1">
          <div className="w-8 h-8 rounded-lg bg-slate-900 dark:bg-zinc-100 text-white dark:text-slate-900 flex items-center justify-center text-xs font-bold shrink-0">
            {initials || "BC"}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-slate-900 dark:text-zinc-100 truncate">
              {profile?.fullName || user?.displayName || "Resident"}
            </div>
            <div className="text-[10px] font-mono text-slate-500 dark:text-zinc-400 truncate">
              <span className="uppercase">{normalizedRole}</span> • {flatDisplay}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => logout()}
          className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#26262c] hover:bg-red-50 dark:hover:bg-red-950/30 hover:border-red-200 dark:hover:border-red-900 text-xs font-medium text-slate-600 dark:text-zinc-400 hover:text-red-600 dark:hover:text-red-400 transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>{lang === "bn" ? "লগআউট" : "Sign Out"}</span>
        </button>
        <div className="mt-3 pt-1 flex justify-center">
          <IMonoAttribution compact />
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F2F2F7] dark:bg-black text-[#111114] dark:text-[#F2F2F7] flex">
      {/* Desktop Left Sidebar (240px) */}
      <aside className="hidden lg:flex lg:w-[248px] lg:flex-col lg:fixed lg:inset-y-0 border-r border-[#D1D1D6] dark:border-[#2C2C2E] bg-white dark:bg-[#1C1C1E] z-30 no-print">
        {sidebarContent}
      </aside>

      {/* Mobile Slide-out Drawer */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/45 lg:hidden flex no-print"
          onClick={() => setMobileNavOpen(false)}
        >
          <aside
            className="w-[272px] h-full flex flex-col bg-white dark:bg-[#1C1C1E] border-r border-[#D1D1D6] dark:border-[#2C2C2E]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-3 py-2 border-b border-[#D1D1D6] dark:border-[#2C2C2E]">
              <span className="text-sm font-semibold text-[#111114] dark:text-[#F2F2F7]">
                {lang === "bn" ? "মেনু" : "Navigation"}
              </span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#48484A] hover:text-[#111114] dark:text-[#AEAEB2] dark:hover:text-[#F2F2F7]"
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
      <div className="flex-1 lg:pl-[248px] flex flex-col min-w-0">
        {/* Top Header Bar */}
        <header className="sticky top-0 z-20 min-h-[60px] py-2 border-b border-[#D1D1D6] dark:border-[#2C2C2E] bg-white/95 dark:bg-[#1C1C1E]/95 backdrop-blur px-4 sm:px-6 flex flex-wrap items-center justify-between gap-2.5 no-print">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden min-h-[44px] px-3 rounded-xl border border-[#D1D1D6] dark:border-[#2C2C2E] text-[#111114] dark:text-[#F2F2F7] inline-flex items-center gap-1.5 text-xs font-semibold"
              aria-label="Open navigation"
            >
              <Menu className="w-4 h-4" />
              <span>{lang === "bn" ? "মেনু" : "Menu"}</span>
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs">
                <span className="hidden sm:inline text-[#48484A] dark:text-[#AEAEB2] truncate max-w-[160px] font-medium">
                  {activeMembership?.buildingName || "BashaCare"}
                </span>
                <span className="hidden sm:inline text-[#C7C7CC] dark:text-[#48484A]">/</span>
                <h1 className="text-base font-bold text-[#111114] dark:text-[#F2F2F7] truncate">
                  {title}
                </h1>
              </div>
              {subtitle && (
                <p className="text-xs text-[#48484A] dark:text-[#AEAEB2] truncate hidden md:block">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          {/* Accessibility & Utility Controls */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {headerActions}

            {/* A- | A | A+ Text Scaler */}
            <div
              className="inline-flex items-center p-0.5 rounded-xl border border-[#D1D1D6] dark:border-[#2C2C2E] bg-[#F2F2F7] dark:bg-black"
              role="group"
              aria-label={lang === "bn" ? "লেখার আকার" : "Text size"}
            >
              <button
                type="button"
                onClick={() => setScale("normal")}
                aria-label="Normal text size"
                aria-pressed={scale === "normal"}
                className={`min-h-[44px] px-2.5 rounded-lg text-xs font-bold transition-colors ${
                  scale === "normal"
                    ? "bg-[#007AFF] text-white"
                    : "text-[#3A3A3C] dark:text-[#AEAEB2] hover:text-[#111114] dark:hover:text-[#F2F2F7]"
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
                    : "text-[#3A3A3C] dark:text-[#AEAEB2] hover:text-[#111114] dark:hover:text-[#F2F2F7]"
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
                    : "text-[#3A3A3C] dark:text-[#AEAEB2] hover:text-[#111114] dark:hover:text-[#F2F2F7]"
                }`}
              >
                A+
              </button>
            </div>

            {/* Easy Mode Pill Toggle */}
            <button
              type="button"
              onClick={toggleEasyMode}
              aria-pressed={easyMode}
              className={`min-h-[44px] inline-flex items-center gap-1.5 px-3 rounded-xl border text-xs font-semibold transition-colors ${
                easyMode
                  ? "border-[#007AFF] bg-[#007AFF] text-white"
                  : "border-[#D1D1D6] dark:border-[#2C2C2E] bg-white dark:bg-[#1C1C1E] text-[#111114] dark:text-[#F2F2F7] hover:bg-[#F2F2F7] dark:hover:bg-[#2C2C2E]"
              }`}
            >
              <span>{lang === "bn" ? "সহজ ভিউ" : "Easy View"}</span>
            </button>

            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              className="hidden xl:inline-flex items-center gap-2 px-3 min-h-[44px] rounded-xl border border-[#D1D1D6] dark:border-[#2C2C2E] bg-[#F2F2F7] dark:bg-black hover:border-[#8E8E93] text-xs font-medium text-[#3A3A3C] dark:text-[#AEAEB2] transition-colors"
            >
              <Search className="w-3.5 h-3.5" />
              <span>{lang === "bn" ? "খুঁজুন" : "Search"}</span>
              <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-[#1C1C1E] border border-[#D1D1D6] dark:border-[#2C2C2E] font-mono text-[10px]">
                ⌘K
              </kbd>
            </button>

            <button
              type="button"
              onClick={toggleLang}
              className="inline-flex items-center gap-1.5 px-3 min-h-[44px] rounded-xl border border-[#D1D1D6] dark:border-[#2C2C2E] bg-white dark:bg-[#1C1C1E] hover:bg-[#F2F2F7] dark:hover:bg-[#2C2C2E] text-xs font-semibold text-[#111114] dark:text-[#F2F2F7] transition-colors"
            >
              <Languages className="w-4 h-4 text-[#007AFF]" />
              <span>{lang === "en" ? "বাংলা" : "EN"}</span>
            </button>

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
          </div>
        </header>

        {/* Page Main */}
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6">
          {children}
        </main>
      </div>

      {/* Global Overlays */}
      <CommandPalette open={commandOpen} onClose={() => setCommandOpen(false)} />
      <TicketDrawer />
      <CreateTicketModal />
    </div>
  );
}
