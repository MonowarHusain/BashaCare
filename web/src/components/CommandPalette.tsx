"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { usePreferences } from "@/context/PreferencesContext";
import { useWorkspaceData } from "@/context/WorkspaceDataContext";
import { useNavigationLoading } from "@/components/ui/TopNavigationLoader";
import { getRoleFlags } from "@/lib/rbac";
import { formatTaka } from "@/lib/formatters";
import {
  LayoutDashboard,
  Wrench,
  Building,
  ReceiptText,
  CreditCard,
  Fuel,
  Mail,
  Users,
  Megaphone,
  MessagesSquare,
  Settings,
  Plus,
  UserPlus,
  Sun,
  Moon,
  Languages,
  Search,
  CornerDownLeft,
  X,
} from "lucide-react";

interface CommandItem {
  id: string;
  group: "Pages" | "Tickets" | "Quick Actions";
  title: string;
  subtitle?: string;
  badge?: string;
  icon: React.ReactNode;
  onSelect: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
}

export default function CommandPalette({ open, onClose }: CommandPaletteProps) {
  const router = useRouter();
  const { activeMembership, profile } = useAuth();
  const { theme, lang, toggleTheme, toggleLang } = usePreferences();
  const { visibleTickets, openTicketDrawer, openCreateTicketModal } = useWorkspaceData();
  const { triggerRouteLoading } = useNavigationLoading();

  const [queryText, setQueryText] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const { isAdmin, isTenant, isManagerOrAdmin } = getRoleFlags(
    activeMembership?.role || profile?.role,
    activeMembership?.isFoundingOwner
  );

  useEffect(() => {
    if (open) {
      setQueryText("");
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const items = useMemo<CommandItem[]>(() => {
    const q = queryText.trim().toLowerCase();

    const navPages: CommandItem[] = [
      {
        id: "nav-dashboard",
        group: "Pages",
        title: lang === "bn" ? "ড্যাশবোর্ড (Dashboard)" : "Dashboard",
        subtitle: "Executive overview & priority actions",
        icon: <LayoutDashboard className="w-4 h-4" />,
        onSelect: () => {
          triggerRouteLoading();
          router.push("/dashboard");
          onClose();
        },
      },
      {
        id: "nav-tickets",
        group: "Pages",
        title: lang === "bn" ? "টিকিট ও মেরামত (Tickets)" : "Tickets",
        subtitle: "Search, filter, and manage repair jobs",
        icon: <Wrench className="w-4 h-4" />,
        onSelect: () => {
          triggerRouteLoading();
          router.push("/tickets");
          onClose();
        },
      },
      {
        id: "nav-billing",
        group: "Pages",
        title: lang === "bn" ? "সার্ভিস চার্জ (Service Charge)" : "Service Charge",
        subtitle: "Monthly bills, bKash/Nagad TrxID & receipts",
        icon: <CreditCard className="w-4 h-4" />,
        onSelect: () => {
          triggerRouteLoading();
          router.push("/billing");
          onClose();
        },
      },
      {
        id: "nav-operations",
        group: "Pages",
        title: lang === "bn" ? "ভবন পরিচালনা (Operations)" : "Operations",
        subtitle: isTenant
          ? "Preventive maintenance schedules"
          : "Generator diesel log, payroll & preventive schedules",
        icon: <Fuel className="w-4 h-4" />,
        onSelect: () => {
          triggerRouteLoading();
          router.push("/operations");
          onClose();
        },
      },
      {
        id: "nav-notices",
        group: "Pages",
        title: lang === "bn" ? "নোটিশ বোর্ড (Notices)" : "Notices",
        subtitle: "Building announcements and alerts",
        icon: <Megaphone className="w-4 h-4" />,
        onSelect: () => {
          triggerRouteLoading();
          router.push("/notices");
          onClose();
        },
      },
      {
        id: "nav-feedback",
        group: "Pages",
        title: lang === "bn" ? "মতামত ও চ্যাট (Feedback & Chat)" : "Feedback & Chat",
        subtitle: "Private threaded chat with building management",
        icon: <MessagesSquare className="w-4 h-4" />,
        onSelect: () => {
          triggerRouteLoading();
          router.push("/feedback");
          onClose();
        },
      },
      ...(!isTenant
        ? [
            {
              id: "nav-flats",
              group: "Pages" as const,
              title: lang === "bn" ? "ফ্ল্যাট ডিরেক্টরি (Flats)" : "Flats Directory",
              subtitle: "Owners, tenants, and move-in dates",
              icon: <Building className="w-4 h-4" />,
              onSelect: () => {
                triggerRouteLoading();
                router.push("/flats");
                onClose();
              },
            },
            {
              id: "nav-ledger",
              group: "Pages" as const,
              title: lang === "bn" ? "আর্থিক খতিয়ান (Ledger)" : "Ledger",
              subtitle: "Immutable maintenance ledger & exports",
              icon: <ReceiptText className="w-4 h-4" />,
              onSelect: () => {
                triggerRouteLoading();
                router.push("/ledger");
                onClose();
              },
            },
          ]
        : []),
      ...(isManagerOrAdmin
        ? [
            {
              id: "nav-members",
              group: "Pages" as const,
              title: lang === "bn" ? "সদস্য ও আমন্ত্রণ (Members)" : "Members",
              subtitle: "Join approvals, invites & flat merging",
              icon: <Users className="w-4 h-4" />,
              onSelect: () => {
                triggerRouteLoading();
                router.push("/members");
                onClose();
              },
            },
          ]
        : []),
      {
        id: "nav-settings",
        group: "Pages" as const,
        title: lang === "bn" ? "সেটিংস (Settings)" : "Settings",
        subtitle: "Profile, building, display & security",
        icon: <Settings className="w-4 h-4" />,
        onSelect: () => {
          triggerRouteLoading();
          router.push("/settings");
          onClose();
        },
      },
    ];

    const quickActions: CommandItem[] = [
      {
        id: "act-new-ticket",
        group: "Quick Actions",
        title: lang === "bn" ? "+ নতুন মেরামত টিকিট" : "+ New Repair Ticket",
        subtitle: "Report an issue inside flat or common area",
        icon: <Plus className="w-4 h-4 text-primary" />,
        onSelect: () => {
          onClose();
          openCreateTicketModal();
        },
      },
      ...(isManagerOrAdmin
        ? [
            {
              id: "act-generate-bills",
              group: "Quick Actions" as const,
              title: lang === "bn" ? "মাসিক বিল তৈরি (Generate Bills)" : "Generate Monthly Bills",
              subtitle: "Create service charge bills for building flats",
              icon: <CreditCard className="w-4 h-4 text-primary" />,
              onSelect: () => {
                onClose();
                triggerRouteLoading();
                router.push("/billing?generate=1");
              },
            },
            {
              id: "act-log-diesel",
              group: "Quick Actions" as const,
              title: lang === "bn" ? "ডিজেল রিফিল লগ (Log Diesel Refill)" : "Log Diesel Refill",
              subtitle: "Record generator diesel liters, cost & hour-meter",
              icon: <Fuel className="w-4 h-4 text-primary" />,
              onSelect: () => {
                onClose();
                triggerRouteLoading();
                router.push("/operations?log=diesel");
              },
            },
            {
              id: "act-invite-member",
              group: "Quick Actions" as const,
              title: lang === "bn" ? "সদস্য আমন্ত্রণ (Invite Member)" : "Invite Member",
              subtitle: "Send email invite or merge existing flat",
              icon: <UserPlus className="w-4 h-4 text-primary" />,
              onSelect: () => {
                onClose();
                triggerRouteLoading();
                router.push("/members?invite=1");
              },
            },
          ]
        : []),
      ...(isAdmin
        ? [
            {
              id: "act-send-nrb-digest",
              group: "Quick Actions" as const,
              title: lang === "bn" ? "NRB মাসিক ডাইজেস্ট পাঠান" : "Send NRB Monthly Digest",
              subtitle: "Preview and email monthly statements to flat owners",
              icon: <Mail className="w-4 h-4 text-primary" />,
              onSelect: () => {
                onClose();
                triggerRouteLoading();
                router.push("/ledger?digest=1");
              },
            },
          ]
        : []),
      {
        id: "act-toggle-theme",
        group: "Quick Actions",
        title: theme === "dark" ? "Switch to Light Mode" : "Toggle Dark Mode",
        subtitle: "Change utilitarian appearance",
        icon: theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />,
        onSelect: () => {
          toggleTheme();
          onClose();
        },
      },
      {
        id: "act-toggle-lang",
        group: "Quick Actions",
        title: lang === "en" ? "Switch Language to বাংলা" : "Switch Language to English",
        subtitle: "Toggle bilingual interface",
        icon: <Languages className="w-4 h-4" />,
        onSelect: () => {
          toggleLang();
          onClose();
        },
      },
    ];

    const matchedTickets: CommandItem[] = visibleTickets
      .filter((tk) => {
        if (!q) return true;
        return (
          tk.title.toLowerCase().includes(q) ||
          tk.flatId.toLowerCase().includes(q) ||
          (tk.vendorName || "").toLowerCase().includes(q) ||
          tk.status.toLowerCase().includes(q) ||
          tk.category.toLowerCase().includes(q)
        );
      })
      .slice(0, q ? 8 : 5)
      .map((tk) => {
        const cost =
          tk.totalCost || tk.partsCost + (tk.laborCost ?? tk.mozuriCost) + tk.pettyCashCost;
        return {
          id: `tk-${tk.id}`,
          group: "Tickets",
          title: tk.title,
          subtitle: `Flat ${tk.flatId} • ${tk.category}${tk.vendorName ? ` • ${tk.vendorName}` : ""}`,
          badge: cost > 0 ? `${tk.status} • ${formatTaka(cost, lang)}` : tk.status,
          icon: <Wrench className="w-4 h-4 text-fg-muted" />,
          onSelect: () => {
            onClose();
            openTicketDrawer(tk.id);
          },
        };
      });

    const filterSimple = (list: CommandItem[]) =>
      !q
        ? list
        : list.filter(
            (i) =>
              i.title.toLowerCase().includes(q) ||
              (i.subtitle || "").toLowerCase().includes(q)
          );

    return [
      ...matchedTickets,
      ...filterSimple(quickActions),
      ...filterSimple(navPages),
    ];
  }, [
    queryText,
    lang,
    theme,
    isAdmin,
    isTenant,
    isManagerOrAdmin,
    visibleTickets,
    router,
    triggerRouteLoading,
    onClose,
    openTicketDrawer,
    openCreateTicketModal,
    toggleTheme,
    toggleLang,
  ]);

  useEffect(() => {
    setActiveIndex(0);
  }, [queryText]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIndex((prev) => (items.length > 0 ? (prev + 1) % items.length : 0));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIndex((prev) =>
          items.length > 0 ? (prev - 1 + items.length) % items.length : 0
        );
      } else if (e.key === "Enter") {
        e.preventDefault();
        const chosen = items[activeIndex];
        if (chosen) chosen.onSelect();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, items, activeIndex, onClose]);

  if (!open) return null;

  const groups: CommandItem["group"][] = ["Tickets", "Quick Actions", "Pages"];

  return (
    <div
      className="fixed inset-0 z-[80] bg-black/50 flex items-start justify-center pt-[12vh] px-4 no-print"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={lang === "bn" ? "দ্রুত অনুসন্ধান" : "Quick Search"}
        className="w-full max-w-xl oe-card bg-surface-container-lowest border-outline-variant shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Header */}
        <div className="flex items-center gap-2.5 px-4 min-h-[52px] border-b border-outline-variant">
          <Search className="w-4 h-4 text-fg-muted shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder={
              lang === "bn"
                ? "টিকিট, ফ্ল্যাট (যেমন 4B), পাতা বা কাজ খুঁজুন..."
                : "Search tickets, flats (e.g. 5B), pages, or actions..."
            }
            className="flex-1 bg-transparent text-sm text-fg placeholder:text-fg-muted focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-icon text-fg-muted hover:text-fg hover:bg-surface-container transition-colors"
            aria-label="Close command palette"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Results */}
        <div className="max-h-[60vh] overflow-y-auto p-2 space-y-2">
          {items.length === 0 ? (
            <div className="py-10 text-center text-xs text-fg-muted">
              No matching tickets, pages, or actions.
            </div>
          ) : (
            groups.map((groupName) => {
              const groupItems = items.filter((i) => i.group === groupName);
              if (groupItems.length === 0) return null;
              return (
                <div key={groupName}>
                  <div className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-fg-muted">
                    {groupName}
                  </div>
                  <div className="space-y-0.5">
                    {groupItems.map((item) => {
                      const flatIdx = items.findIndex((x) => x.id === item.id);
                      const isSelected = flatIdx === activeIndex;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onMouseEnter={() => setActiveIndex(flatIdx)}
                          onClick={item.onSelect}
                          className={`w-full min-h-touch flex items-center justify-between gap-3 px-3 py-2 rounded-button text-left transition-colors ${
                            isSelected
                              ? "bg-secondary-container text-on-secondary-container"
                              : "text-fg hover:bg-surface-container"
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="shrink-0">{item.icon}</span>
                            <div className="min-w-0">
                              <div className="text-xs font-semibold truncate">{item.title}</div>
                              {item.subtitle && (
                                <div className="text-[11px] text-fg-muted truncate">
                                  {item.subtitle}
                                </div>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            {item.badge && (
                              <span className="px-2 py-0.5 rounded-pill bg-surface-container border border-outline-variant text-[11px] font-mono text-fg-muted tabular-nums">
                                {item.badge}
                              </span>
                            )}
                            {isSelected && (
                              <CornerDownLeft className="w-3.5 h-3.5 text-primary" />
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer hints */}
        <div className="px-4 py-2.5 border-t border-outline-variant bg-surface-container-low flex items-center justify-between text-xs text-fg-muted">
          <div className="flex items-center gap-3">
            <span>↑↓ Navigate</span>
            <span>↵ Open</span>
            <span>Esc Close</span>
          </div>
          <span className="font-mono">⌘K</span>
        </div>
      </div>
    </div>
  );
}
