"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth, BuildingMembership, getAssignedFlats } from "@/context/AuthContext";
import { usePreferences } from "@/context/PreferencesContext";
import { useWorkspaceData } from "@/context/WorkspaceDataContext";
import { useToast } from "@/components/ToastProvider";
import { getRoleFlags } from "@/lib/rbac";
import { formatNumber } from "@/lib/formatters";
import CommandPalette from "@/components/CommandPalette";
import TicketDrawer from "@/components/TicketDrawer";
import CreateTicketModal from "@/components/CreateTicketModal";
import {
  Building2,
  LayoutDashboard,
  Wrench,
  Megaphone,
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

    const assignedUpper = new Set(
      getAssignedFlats(activeMembership).map((f) => f.trim().toUpperCase())
    );

    const unsub = onSnapshot(
      query(collection(db, "service_bills"), where("buildingId", "==", bId)),
      (snap) => {
        let count = 0;
        snap.forEach((d) => {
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
      () => setBillingBadgeCount(0)
    );
    return () => unsub();
  }, [activeMembership, isManagerOrAdmin]);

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
      label: lang === "bn" ? "ড্যাশবোর্ড" : "Dashboard",
      icon: LayoutDashboard,
      badge: 0,
    },
    {
      href: "/tickets",
      label: lang === "bn" ? "টিকিট" : "Tickets",
      icon: Wrench,
      badge: activeTicketBadge,
    },
    {
      href: "/billing",
      label: lang === "bn" ? "সার্ভিস চার্জ" : "Service Charge",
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
            label: lang === "bn" ? "খতিয়ান" : "Ledger",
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
    <div className="flex flex-col h-full">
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
      <nav className="flex-1 p-2.5 space-y-0.5 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileNavOpen(false)}
              className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors ${
                isActive
                  ? "bg-[#007AFF]/10 text-[#007AFF] font-semibold"
                  : "text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-[#1c1c21] hover:text-slate-900 dark:hover:text-zinc-100"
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
      <div className="p-3 border-t border-slate-200 dark:border-[#26262c] space-y-2.5">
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
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#FBFBFD] dark:bg-[#0B0B0D] text-slate-900 dark:text-zinc-100 flex">
      {/* Desktop Left Sidebar (240px) */}
      <aside className="hidden lg:flex lg:w-[240px] lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-200 dark:border-[#26262c] bg-white dark:bg-[#141417] z-30 no-print">
        {sidebarContent}
      </aside>

      {/* Mobile Slide-out Drawer */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/45 lg:hidden flex no-print"
          onClick={() => setMobileNavOpen(false)}
        >
          <aside
            className="w-[260px] h-full bg-white dark:bg-[#141417] border-r border-slate-200 dark:border-[#26262c]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-end p-2 border-b border-slate-200 dark:border-[#26262c]">
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-100"
                aria-label="Close navigation"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-[240px] flex flex-col min-w-0">
        {/* Slim Sticky Top Bar (56px) */}
        <header className="sticky top-0 z-20 h-14 border-b border-slate-200 dark:border-[#26262c] bg-white/95 dark:bg-[#141417]/95 backdrop-blur px-4 sm:px-6 flex items-center justify-between gap-3 no-print">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-1.5 rounded-lg border border-slate-200 dark:border-[#26262c] text-slate-600 dark:text-zinc-300"
              aria-label="Open navigation"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs">
                <span className="hidden sm:inline text-slate-400 dark:text-zinc-500 truncate max-w-[160px]">
                  {activeMembership?.buildingName || "BashaCare"}
                </span>
                <span className="hidden sm:inline text-slate-300 dark:text-zinc-600">/</span>
                <h1 className="text-sm font-semibold text-slate-900 dark:text-zinc-100 truncate">
                  {title}
                </h1>
              </div>
              {subtitle && (
                <p className="text-[11px] text-slate-500 dark:text-zinc-400 truncate hidden md:block">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          {/* Center / Right Utilities */}
          <div className="flex items-center gap-2 shrink-0">
            {headerActions}

            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              className="hidden sm:inline-flex items-center gap-2 px-3 h-8 rounded-lg border border-slate-200 dark:border-[#26262c] bg-slate-50 dark:bg-[#1c1c21] hover:border-slate-300 dark:hover:border-zinc-600 text-xs text-slate-500 dark:text-zinc-400 transition-colors"
            >
              <Search className="w-3.5 h-3.5" />
              <span>Search or jump...</span>
              <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-[#141417] border border-slate-200 dark:border-[#26262c] font-mono text-[10px] text-slate-500 dark:text-zinc-400">
                ⌘K
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              className="sm:hidden p-1.5 rounded-lg border border-slate-200 dark:border-[#26262c] text-slate-600 dark:text-zinc-300"
              aria-label="Search or jump"
            >
              <Search className="w-4 h-4" />
            </button>

            <span className="hidden md:inline-flex items-center gap-1.5 px-2.5 h-8 rounded-lg border border-emerald-200 dark:border-emerald-900/80 bg-emerald-50 dark:bg-emerald-950/30 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              <span>Live Sync</span>
            </span>

            <button
              type="button"
              onClick={toggleLang}
              className="inline-flex items-center gap-1 px-2.5 h-8 rounded-lg border border-slate-200 dark:border-[#26262c] hover:bg-slate-100 dark:hover:bg-[#1c1c21] text-xs font-semibold text-slate-700 dark:text-zinc-200 transition-colors"
              title="Switch Language"
            >
              <Languages className="w-3.5 h-3.5 text-[#007AFF]" />
              <span>{lang === "en" ? "বাংলা" : "EN"}</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              className="w-8 h-8 rounded-lg border border-slate-200 dark:border-[#26262c] hover:bg-slate-100 dark:hover:bg-[#1c1c21] flex items-center justify-center text-slate-700 dark:text-zinc-200 transition-colors"
              aria-label="Toggle theme"
              title={theme === "dark" ? "Light mode" : "Dark mode"}
            >
              {theme === "dark" ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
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
