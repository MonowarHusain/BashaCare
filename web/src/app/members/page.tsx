"use client";

import React, { Suspense, useState, useEffect, useMemo } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  collection,
  query,
  where,
  onSnapshot,
  doc,
  updateDoc,
  setDoc,
  getDoc,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { dateInputToEpochMs, toMillis } from "@/lib/exportUtils";
import { formatShortDate, toLocaleDigits } from "@/lib/formatters";
import { getAssignedFlats, getRoleFlags } from "@/lib/rbac";
import { useAuth, BuildingMembership } from "@/context/AuthContext";
import { useI18n } from "@/context/I18nContext";
import { usePreferences } from "@/context/PreferencesContext";
import { useToast } from "@/components/ToastProvider";
import AppShell from "@/components/AppShell";
import { RoleBadge } from "@/components/Badges";
import ConfirmModal from "@/components/ConfirmModal";
import InviteMemberDrawer from "@/components/members/InviteMemberDrawer";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { StatusBanner } from "@/components/ui/StatusBanner";
import { EmptyStateCard } from "@/components/ui/EmptyStateCard";
import { oeInputClass } from "@/components/ui/FormField";
import {
  Copy,
  Check,
  ShieldCheck,
  Loader2,
  Phone,
  Mail,
  CheckCircle,
  UserPlus,
  Search,
  Home,
  Clock,
  Users,
} from "lucide-react";

interface JoinRequestRecord {
  id: string;
  buildingId: string;
  apartmentCode: string;
  buildingName: string;
  uid: string;
  username: string;
  fullName: string;
  email: string;
  phone: string;
  role: "admin" | "manager" | "owner" | "tenant";
  flatId: string;
  tenantMoveInDate?: number | string | null;
  status: "pending" | "approved" | "rejected";
  createdAt: number;
  fromUserMembershipOnly?: boolean;
}

interface MemberRecord {
  uid: string;
  username: string;
  fullName: string;
  email: string;
  phone: string;
  role: "admin" | "manager" | "owner" | "tenant";
  flatId: string;
  flatIds: string[];
  isFoundingOwner: boolean;
  mustChangePassword: boolean;
  status: "approved";
  approvedAt?: number;
}

type RoleFilterTab = "all" | "owner" | "tenant" | "manager" | "admin" | "pending";

function getInitials(name: string): string {
  const parts = (name || "U").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "U";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function MembersPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, profile, activeMembership, loading: authLoading, isEmailVerified } = useAuth();
  const { t } = useI18n();
  const { lang } = usePreferences();
  const { toast } = useToast();

  const [copiedCode, setCopiedCode] = useState(false);
  const [pendingRequests, setPendingRequests] = useState<JoinRequestRecord[]>([]);
  const [approvedMembers, setApprovedMembers] = useState<MemberRecord[]>([]);
  const [loadingRequests, setLoadingRequests] = useState(true);
  const [loadingMembers, setLoadingMembers] = useState(true);
  const [actionInProgress, setActionInProgress] = useState<string | null>(null);
  const [queryError, setQueryError] = useState<string | null>(null);
  const [inviteSuccessBanner, setInviteSuccessBanner] = useState<string | null>(null);

  // Filter & Search
  const [activeTab, setActiveTab] = useState<RoleFilterTab>("all");
  const [searchQuery, setSearchQuery] = useState("");

  // Confirm modals (Reject / Role Toggle)
  const [rejectTarget, setRejectTarget] = useState<JoinRequestRecord | null>(null);
  const [roleToggleTarget, setRoleToggleTarget] = useState<MemberRecord | null>(null);

  // Slide-Over Invite & Merge Drawer
  const [showInviteDrawer, setShowInviteDrawer] = useState(false);

  const activeBuildingId = activeMembership?.buildingId;
  const { isAdmin, isManager, isManagerOrAdmin } = getRoleFlags(
    activeMembership?.role,
    activeMembership?.isFoundingOwner
  );
  const isAuthorized = isManagerOrAdmin;

  // Open invite drawer automatically if ?invite=1
  useEffect(() => {
    if (searchParams.get("invite") === "1" && isManagerOrAdmin && !authLoading) {
      setShowInviteDrawer(true);
    }
  }, [searchParams, isManagerOrAdmin, authLoading]);

  // Escape key closes drawer
  useEffect(() => {
    if (!showInviteDrawer) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowInviteDrawer(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showInviteDrawer]);

  // Authentication & Role Gate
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
      } else if (!isAuthorized) {
        router.push("/dashboard");
      }
    }
  }, [user, profile?.mustChangePassword, authLoading, isEmailVerified, activeMembership, isAuthorized, router]);

  const handleCopyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(true);
    toast.success(
      lang === "bn" ? "অ্যাপার্টমেন্ট কোড কপি হয়েছে।" : "Building join code copied."
    );
    setTimeout(() => setCopiedCode(false), 2000);
  };

  // 1. Real-time listener: Pending Join Requests (syncs join_requests + users.memberships)
  useEffect(() => {
    if (!activeBuildingId || !isAuthorized) return;

    setLoadingRequests(true);
    setQueryError(null);
    let jrList: JoinRequestRecord[] = [];
    let userPendingList: JoinRequestRecord[] = [];
    let jrLoaded = false;

    const mergePending = () => {
      const seenUids = new Set(jrList.map((r) => r.uid));
      const merged = [
        ...jrList,
        ...userPendingList.filter((u) => !seenUids.has(u.uid)),
      ];
      merged.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      setPendingRequests(merged);
      if (jrLoaded) setLoadingRequests(false);
    };

    const jrQuery = query(
      collection(db, "join_requests"),
      where("buildingId", "==", activeBuildingId)
    );

    const unsubscribeJr = onSnapshot(
      jrQuery,
      (snapshot) => {
        const list: JoinRequestRecord[] = [];
        snapshot.forEach((d) => {
          const data = d.data();
          const status = (data.status as string) || "pending";
          if (status !== "pending") return;
          const rawReqRole = String(data.role || data.requestedRole || "tenant").toLowerCase();
          const normalizedReqRole: JoinRequestRecord["role"] =
            rawReqRole === "admin"
              ? "admin"
              : rawReqRole === "manager"
              ? "manager"
              : rawReqRole === "owner"
              ? "owner"
              : "tenant";
          list.push({
            id: d.id,
            buildingId: (data.buildingId as string) || activeBuildingId,
            apartmentCode: (data.apartmentCode as string) || "",
            buildingName: (data.buildingName as string) || "",
            uid: (data.uid as string) || "",
            username: (data.username as string) || "",
            fullName: (data.fullName as string) || (data.username as string) || "Resident",
            email: (data.email as string) || "",
            phone: (data.phone as string) || "",
            role: normalizedReqRole,
            flatId: (data.flatId as string) || "",
            tenantMoveInDate: data.tenantMoveInDate as number | string | null | undefined,
            status: "pending",
            createdAt: toMillis(data.createdAt) || Date.now(),
          });
        });
        jrList = list;
        jrLoaded = true;
        mergePending();
      },
      (err) => {
        console.error("Could not listen to join requests:", err);
        setQueryError((prev) =>
          prev ? `${prev} | Requests: ${err.message}` : `Failed to load pending requests: ${err.message}`
        );
        jrLoaded = true;
        setLoadingRequests(false);
      }
    );

    const userPendingQuery = query(
      collection(db, "users"),
      where(`memberships.${activeBuildingId}.status`, "==", "pending")
    );

    const unsubscribeUsersPending = onSnapshot(
      userPendingQuery,
      (snapshot) => {
        const list: JoinRequestRecord[] = [];
        snapshot.forEach((d) => {
          const uData = d.data();
          const mem = uData.memberships?.[activeBuildingId] as BuildingMembership | undefined;
          if (mem) {
            list.push({
              id: `user_${d.id}`,
              buildingId: activeBuildingId,
              apartmentCode: mem.apartmentCode || activeMembership?.apartmentCode || "",
              buildingName: mem.buildingName || activeMembership?.buildingName || "",
              uid: d.id,
              username: uData.username || "",
              fullName: uData.fullName || uData.username || "Resident",
              email: uData.email || "",
              phone: uData.phone || "",
              role: (mem.role || "tenant").toLowerCase() as JoinRequestRecord["role"],
              flatId: mem.flatId || "",
              tenantMoveInDate: 0,
              status: "pending",
              createdAt: toMillis(mem.joinedAt) || Date.now(),
              fromUserMembershipOnly: true,
            });
          }
        });
        userPendingList = list;
        mergePending();
      },
      (err) => {
        console.error("Could not listen to pending user memberships:", err);
        setQueryError((prev) =>
          prev ? `${prev} | Pending Users: ${err.message}` : `Failed to sync pending users: ${err.message}`
        );
      }
    );

    return () => {
      unsubscribeJr();
      unsubscribeUsersPending();
    };
  }, [activeBuildingId, isAuthorized, activeMembership?.apartmentCode, activeMembership?.buildingName]);

  // 2. Real-time listener: Approved Members
  useEffect(() => {
    if (!activeBuildingId || !isAuthorized) return;

    setLoadingMembers(true);
    const q = query(
      collection(db, "users"),
      where(`memberships.${activeBuildingId}.status`, "==", "approved")
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list: MemberRecord[] = [];
        snapshot.forEach((d) => {
          const uData = d.data();
          const mem = uData.memberships?.[activeBuildingId] as BuildingMembership | undefined;
          if (mem) {
            const flats = getAssignedFlats(mem);
            list.push({
              uid: d.id,
              username: uData.username || "",
              fullName: uData.fullName || uData.username || "Resident",
              email: uData.email || "",
              phone: uData.phone || "",
              role: mem.role,
              flatId: mem.flatId || flats[0] || "OFFICE",
              flatIds: flats.length > 0 ? flats : [mem.flatId || "OFFICE"],
              isFoundingOwner: Boolean(mem.isFoundingOwner),
              mustChangePassword: Boolean(uData.mustChangePassword),
              status: "approved",
              approvedAt: mem.approvedAt,
            });
          }
        });
        list.sort((a, b) => a.fullName.localeCompare(b.fullName));
        setApprovedMembers(list);
        setLoadingMembers(false);
      },
      (err) => {
        console.error("Could not query approved members:", err);
        setQueryError((prev) =>
          prev ? `${prev} | Members: ${err.message}` : `Failed to load approved members: ${err.message}`
        );
        setLoadingMembers(false);
      }
    );

    return () => unsubscribe();
  }, [activeBuildingId, isAuthorized]);

  // Handle Approve Join Request
  const handleApproveRequest = async (request: JoinRequestRecord) => {
    if (!activeBuildingId || !user) return;
    const reqRoleLower = (request.role || "tenant").toLowerCase();
    if (isManager && !isAdmin && reqRoleLower !== "owner" && reqRoleLower !== "tenant") {
      toast.error("Managers can only approve Owner or Tenant requests.");
      return;
    }
    try {
      setActionInProgress(request.id);
      const now = Date.now();

      if (!request.fromUserMembershipOnly) {
        await updateDoc(doc(db, "join_requests", request.id), {
          status: "approved",
          reviewedAt: now,
          reviewedBy: user.uid,
        });
      }

      const userRef = doc(db, "users", request.uid);
      const userSnap = await getDoc(userRef);

      if (userSnap.exists()) {
        const cleanFlat = request.flatId.trim().toUpperCase();
        const updatedMembership: BuildingMembership = {
          buildingId: activeBuildingId,
          apartmentCode: request.apartmentCode,
          buildingName: request.buildingName,
          role: request.role,
          flatId: cleanFlat || request.flatId,
          flatIds: cleanFlat ? [cleanFlat] : [],
          status: "approved",
          isFoundingOwner: false,
          joinedAt: request.createdAt,
          approvedAt: now,
          ...(request.role === "tenant"
            ? {
                tenantMoveInDate:
                  dateInputToEpochMs(request.tenantMoveInDate) || now,
              }
            : {}),
        };

        await updateDoc(userRef, {
          [`memberships.${activeBuildingId}`]: updatedMembership,
          activeBuildingId: activeBuildingId,
          role: request.role,
          flatId: request.flatId,
          updatedAt: now,
        });
      }

      const cleanFlatId = request.flatId.trim().toUpperCase();
      const flatDocId = `${activeBuildingId}_${cleanFlatId}`;
      const flatRef = doc(db, "flats", flatDocId);

      const flatPayload: Record<string, unknown> = {
        id: flatDocId,
        docId: flatDocId,
        buildingId: activeBuildingId,
        flatId: cleanFlatId,
        flatNumber: cleanFlatId,
        updatedAt: now,
      };

      if (request.role === "owner") {
        flatPayload.ownerId = request.uid;
        flatPayload.ownerName = request.fullName;
        flatPayload.ownerPhone = request.phone;
      } else if (request.role === "tenant") {
        flatPayload.activeTenantId = request.uid;
        flatPayload.tenantName = request.fullName;
        flatPayload.tenantPhone = request.phone;
        flatPayload.tenantMoveInDate = dateInputToEpochMs(request.tenantMoveInDate) || now;
      }

      await setDoc(flatRef, flatPayload, { merge: true });

      toast.success(`Approved ${request.fullName} (${request.flatId}) successfully.`);
    } catch (err: unknown) {
      console.error("Failed to approve request:", err);
      toast.error(err instanceof Error ? err.message : "Failed to approve request.");
    } finally {
      setActionInProgress(null);
    }
  };

  // Handle Reject Join Request (confirmed via ConfirmModal)
  const confirmRejectRequest = async () => {
    const request = rejectTarget;
    if (!request || !activeBuildingId || !user) return;
    const reqRoleLower = (request.role || "tenant").toLowerCase();
    if (isManager && !isAdmin && reqRoleLower !== "owner" && reqRoleLower !== "tenant") {
      toast.error("Managers can only reject Owner or Tenant requests.");
      setRejectTarget(null);
      return;
    }
    try {
      setActionInProgress(request.id);
      const now = Date.now();

      if (!request.fromUserMembershipOnly) {
        await updateDoc(doc(db, "join_requests", request.id), {
          status: "rejected",
          reviewedAt: now,
          reviewedBy: user.uid,
        });
      }

      const userRef = doc(db, "users", request.uid);
      await updateDoc(userRef, {
        [`memberships.${activeBuildingId}.status`]: "rejected",
        updatedAt: now,
      });

      toast.success(`Join request from ${request.fullName} rejected.`);
      setRejectTarget(null);
    } catch (err: unknown) {
      console.error("Failed to reject request:", err);
      toast.error(err instanceof Error ? err.message : "Failed to reject request.");
    } finally {
      setActionInProgress(null);
    }
  };

  // Handle Role Toggle (confirmed via ConfirmModal)
  const confirmToggleManager = async () => {
    const member = roleToggleTarget;
    if (!member || !activeBuildingId || !isAdmin || member.isFoundingOwner) return;

    try {
      setActionInProgress(member.uid);
      const newRole = member.role === "manager" ? "owner" : "manager";
      const now = Date.now();

      await updateDoc(doc(db, "users", member.uid), {
        [`memberships.${activeBuildingId}.role`]: newRole,
        role: newRole,
        updatedAt: now,
      });

      toast.success(
        newRole === "manager"
          ? `${member.fullName} is now assigned as Building Manager.`
          : `${member.fullName} reverted to Flat Owner.`
      );
      setRoleToggleTarget(null);
    } catch (err: unknown) {
      console.error("Failed to toggle manager role:", err);
      toast.error("Failed to update member role.");
    } finally {
      setActionInProgress(null);
    }
  };

  const openInviteDrawer = () => {
    setShowInviteDrawer(true);
  };

  const roleCounts = useMemo(() => {
    const counts = {
      all: approvedMembers.length,
      owner: 0,
      tenant: 0,
      manager: 0,
      admin: 0,
      pending: pendingRequests.length,
    };
    for (const m of approvedMembers) {
      if (m.role === "owner") counts.owner += 1;
      else if (m.role === "tenant") counts.tenant += 1;
      else if (m.role === "manager") counts.manager += 1;
      else if (m.role === "admin") counts.admin += 1;
    }
    return counts;
  }, [approvedMembers, pendingRequests.length]);

  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return approvedMembers.filter((m) => {
      if (activeTab !== "all" && activeTab !== "pending" && m.role !== activeTab) {
        return false;
      }
      if (!q) return true;
      return (
        m.fullName.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        m.phone.toLowerCase().includes(q) ||
        m.username.toLowerCase().includes(q) ||
        m.flatIds.some((f) => f.toLowerCase().includes(q))
      );
    });
  }, [approvedMembers, activeTab, searchQuery]);

  const filteredPending = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return pendingRequests;
    return pendingRequests.filter(
      (r) =>
        r.fullName.toLowerCase().includes(q) ||
        r.email.toLowerCase().includes(q) ||
        r.phone.toLowerCase().includes(q) ||
        r.flatId.toLowerCase().includes(q)
    );
  }, [pendingRequests, searchQuery]);

  if (
    authLoading ||
    !user ||
    !isEmailVerified ||
    profile?.mustChangePassword ||
    !activeMembership ||
    activeMembership.status !== "approved" ||
    !isAuthorized
  ) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-7 h-7 animate-spin text-primary" />
      </div>
    );
  }

  const tabs: { key: RoleFilterTab; label: string; count: number; highlight?: boolean }[] = [
    { key: "all", label: lang === "bn" ? "সকল" : "All", count: roleCounts.all },
    { key: "owner", label: lang === "bn" ? "মালিক" : "Owners", count: roleCounts.owner },
    { key: "tenant", label: lang === "bn" ? "ভাড়াটিয়া" : "Tenants", count: roleCounts.tenant },
    { key: "manager", label: lang === "bn" ? "ম্যানেজার" : "Managers", count: roleCounts.manager },
    { key: "admin", label: lang === "bn" ? "অ্যাডমিন" : "Admins", count: roleCounts.admin },
    {
      key: "pending",
      label: lang === "bn" ? "অপেক্ষমাণ" : "Pending Requests",
      count: roleCounts.pending,
      highlight: roleCounts.pending > 0,
    },
  ];

  const getRoleLabel = (role: string) => {
    if (role === "admin") return t("roleAdmin");
    if (role === "manager") return t("roleManager");
    if (role === "owner") return t("roleOwner");
    return t("roleTenant");
  };

  return (
    <AppShell
      title={t("membersTitle")}
      subtitle={activeMembership.buildingName || t("membersSubtitle")}
    >
      <div className="space-y-5">
        {queryError && (
          <StatusBanner variant="error" title="Firestore Sync Error" message={queryError} />
        )}

        {inviteSuccessBanner && (
          <StatusBanner
            variant="success"
            message={inviteSuccessBanner}
            actionLabel={lang === "bn" ? "বন্ধ" : "Dismiss"}
            onAction={() => setInviteSuccessBanner(null)}
          />
        )}

        {/* Header Control Bar */}
        <Card padding="md" className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-fg-muted">
                {lang === "bn" ? "সক্রিয় ভবন" : "Active Building"}
              </div>
              <div className="text-base font-semibold text-fg">
                {activeMembership.buildingName}
              </div>
            </div>

            <div className="h-8 w-px bg-outline-variant hidden sm:block" />

            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-surface-container-low border border-outline-variant">
              <div>
                <div className="text-[10px] font-medium uppercase tracking-wider text-fg-muted">
                  {t("apartmentCode")}
                </div>
                <div className="font-mono text-sm font-semibold tracking-wider text-fg">
                  {activeMembership.apartmentCode || "BSH-XXXX"}
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleCopyCode(activeMembership.apartmentCode || "")}
                className="ml-1 min-h-touch inline-flex items-center gap-1 px-3 py-1.5 rounded-button text-xs font-semibold bg-surface-container-lowest border border-outline-variant text-fg hover:bg-surface-container-high transition-colors"
              >
                {copiedCode ? <Check className="w-3.5 h-3.5 text-success" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedCode ? (lang === "bn" ? "কপি" : "Copied") : (lang === "bn" ? "কপি" : "Copy")}</span>
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-fg-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                aria-label="Search members"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  lang === "bn"
                    ? "নাম, ইমেইল, ফোন বা ফ্ল্যাট..."
                    : "Search name, email, phone, flat..."
                }
                className={`${oeInputClass} pl-9`}
              />
            </div>

            {isManagerOrAdmin && (
              <Button
                type="button"
                variant="primary"
                size="md"
                leftIcon={<UserPlus className="w-4 h-4" />}
                onClick={openInviteDrawer}
                className="shrink-0"
              >
                {lang === "bn" ? "সদস্য আমন্ত্রণ" : "Invite Member"}
              </Button>
            )}
          </div>
        </Card>

        {/* Role Filter Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {tabs.map((tab) => {
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`min-h-touch inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-pill text-xs font-semibold whitespace-nowrap border transition-colors ${
                  active
                    ? "bg-primary text-on-primary border-transparent"
                    : "bg-surface-container-lowest text-fg-muted border-outline-variant hover:text-fg hover:bg-surface-container-high"
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] font-semibold tabular-nums ${
                    tab.highlight && !active
                      ? "bg-warning/15 text-warning"
                      : active
                      ? "bg-white/20 text-on-primary"
                      : "bg-surface-container-high text-fg-muted"
                  }`}
                >
                  {toLocaleDigits(tab.count, lang)}
                </span>
              </button>
            );
          })}
        </div>

        {/* Pending Join Requests Queue */}
        {(activeTab === "pending" || (activeTab === "all" && pendingRequests.length > 0)) && (
          <Card padding="none" className="overflow-hidden">
            <div className="px-4 py-3 border-b border-outline-variant flex items-center justify-between bg-surface-container-low">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-warning" />
                <h2 className="text-sm font-semibold text-fg">
                  {t("pendingRequests")}
                </h2>
                <span className="px-2 py-0.5 rounded-pill text-[11px] font-semibold tabular-nums bg-warning/15 text-warning">
                  {toLocaleDigits(filteredPending.length, lang)}
                </span>
              </div>
              <span className="text-xs text-fg-muted hidden sm:inline">
                {t("pendingRequestsSub")}
              </span>
            </div>

            {loadingRequests ? (
              <div className="p-6">
                <StatusBanner variant="loading" message="Loading pending applications..." />
              </div>
            ) : filteredPending.length === 0 ? (
              <div className="p-8 text-center">
                <CheckCircle className="w-6 h-6 text-success mx-auto mb-1.5" />
                <p className="text-xs font-medium text-fg-muted">
                  {t("noPendingRequests")}
                </p>
              </div>
            ) : (
              <>
                {/* Mobile Pending Cards */}
                <div className="md:hidden divide-y divide-outline-variant">
                  {filteredPending.map((req) => {
                    const canAct =
                      isAdmin || (isManager && (req.role === "owner" || req.role === "tenant"));
                    return (
                      <div key={req.id} className="p-4 space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-9 h-9 rounded-full bg-warning/15 text-warning flex items-center justify-center text-xs font-semibold shrink-0">
                              {getInitials(req.fullName)}
                            </div>
                            <div className="min-w-0">
                              <div className="font-semibold text-fg text-sm truncate">
                                {req.fullName}
                              </div>
                              <div className="text-xs text-fg-muted truncate">
                                {req.email || req.phone || "—"}
                              </div>
                            </div>
                          </div>
                          <span className="px-2.5 py-0.5 rounded-pill bg-surface-container-high text-fg font-semibold uppercase tabular-nums text-xs shrink-0">
                            {toLocaleDigits(req.flatId || "—", lang)}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <RoleBadge role={req.role} label={getRoleLabel(req.role)} showIcon={false} />
                          <span className="text-xs text-fg-muted tabular-nums">
                            {formatShortDate(req.createdAt, lang)}
                          </span>
                        </div>
                        {canAct ? (
                          <div className="grid grid-cols-2 gap-2">
                            <Button
                              type="button"
                              variant="primary"
                              size="sm"
                              loading={actionInProgress === req.id}
                              leftIcon={<Check className="w-3.5 h-3.5" />}
                              onClick={() => handleApproveRequest(req)}
                            >
                              {t("approveBtn")}
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={actionInProgress === req.id}
                              onClick={() => setRejectTarget(req)}
                            >
                              {t("rejectBtn")}
                            </Button>
                          </div>
                        ) : (
                          <span className="inline-block px-2 py-0.5 rounded bg-surface-container-high text-fg-muted text-xs">
                            Admin Only
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Pending Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-outline-variant text-[11px] font-semibold uppercase tracking-wider text-fg-muted">
                        <th className="py-2.5 px-4">{t("applicant")}</th>
                        <th className="py-2.5 px-4">{t("flatRequested")}</th>
                        <th className="py-2.5 px-4">{t("roleRequested")}</th>
                        <th className="py-2.5 px-4">{t("appliedDate")}</th>
                        <th className="py-2.5 px-4 text-right">{t("actions")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline-variant">
                      {filteredPending.map((req) => {
                        const canAct =
                          isAdmin || (isManager && (req.role === "owner" || req.role === "tenant"));
                        return (
                          <tr
                            key={req.id}
                            className="hover:bg-surface-container-low/60 transition-colors"
                          >
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-3">
                                <div className="w-8 h-8 rounded-full bg-warning/15 text-warning flex items-center justify-center text-[11px] font-semibold shrink-0">
                                  {getInitials(req.fullName)}
                                </div>
                                <div>
                                  <div className="font-semibold text-fg">
                                    {req.fullName}
                                  </div>
                                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-fg-muted">
                                    {req.email && (
                                      <span className="inline-flex items-center gap-1">
                                        <Mail className="w-3 h-3" />
                                        {req.email}
                                      </span>
                                    )}
                                    {req.phone && (
                                      <a
                                        href={`tel:${req.phone}`}
                                        className="inline-flex items-center gap-1 hover:text-primary tabular-nums"
                                      >
                                        <Phone className="w-3 h-3" />
                                        {req.phone}
                                      </a>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </td>

                            <td className="py-3 px-4">
                              <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-surface-container-high text-fg font-semibold uppercase tabular-nums">
                                {toLocaleDigits(req.flatId || "—", lang)}
                              </span>
                            </td>

                            <td className="py-3 px-4">
                              <RoleBadge role={req.role} label={getRoleLabel(req.role)} showIcon={false} />
                              {dateInputToEpochMs(req.tenantMoveInDate) > 0 && (
                                <div className="text-[10px] text-fg-muted mt-0.5 tabular-nums">
                                  Move-in: {formatShortDate(dateInputToEpochMs(req.tenantMoveInDate), lang)}
                                </div>
                              )}
                            </td>

                            <td className="py-3 px-4 text-fg-muted tabular-nums">
                              {formatShortDate(req.createdAt, lang)}
                            </td>

                            <td className="py-3 px-4 text-right">
                              {canAct ? (
                                <div className="inline-flex items-center gap-1.5">
                                  <Button
                                    type="button"
                                    variant="primary"
                                    size="sm"
                                    loading={actionInProgress === req.id}
                                    leftIcon={<Check className="w-3.5 h-3.5" />}
                                    onClick={() => handleApproveRequest(req)}
                                  >
                                    {t("approveBtn")}
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    disabled={actionInProgress === req.id}
                                    onClick={() => setRejectTarget(req)}
                                  >
                                    {t("rejectBtn")}
                                  </Button>
                                </div>
                              ) : (
                                <span className="inline-block px-2 py-0.5 rounded bg-surface-container-high text-fg-muted text-[11px]">
                                  Admin Only
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </Card>
        )}

        {/* Approved Members Directory */}
        {activeTab !== "pending" && (
          <Card padding="none" className="overflow-hidden">
            <div className="px-4 py-3 border-b border-outline-variant flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-surface-container-low">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-primary" />
                <h2 className="text-sm font-semibold text-fg">
                  {t("approvedMembers")}
                </h2>
                <span className="px-2 py-0.5 rounded-pill text-[11px] font-semibold tabular-nums bg-surface-container-high text-fg">
                  {toLocaleDigits(filteredMembers.length, lang)}
                </span>
              </div>

              {activeMembership.isFoundingOwner && (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-primary">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>
                    {lang === "bn"
                      ? "প্রতিষ্ঠাতা মালিক: ম্যানেজার নিয়োগ সম্ভব"
                      : "Founding Owner: Can assign Building Manager"}
                  </span>
                </span>
              )}
            </div>

            {loadingMembers ? (
              <div className="p-6">
                <StatusBanner variant="loading" message="Loading approved residents..." />
              </div>
            ) : filteredMembers.length === 0 ? (
              <div className="p-6">
                <EmptyStateCard
                  icon={<Users className="w-6 h-6" />}
                  title={searchQuery ? `No members match “${searchQuery}”.` : t("noApprovedMembers")}
                />
              </div>
            ) : (
              <>
                {/* Mobile Approved Member Cards */}
                <div className="md:hidden divide-y divide-outline-variant">
                  {filteredMembers.map((member) => (
                    <div key={member.uid} className="p-4 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-full bg-surface-container-high text-fg border border-outline-variant flex items-center justify-center text-xs font-semibold shrink-0">
                            {getInitials(member.fullName)}
                          </div>
                          <div className="min-w-0">
                            <div className="font-semibold text-fg text-sm flex items-center gap-1.5 flex-wrap">
                              <span>{member.fullName}</span>
                              {member.isFoundingOwner && (
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-primary/10 text-primary">
                                  Founding Owner
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-fg-muted truncate">
                              {member.email || member.phone || "Phone OTP member"}
                            </div>
                          </div>
                        </div>
                        <RoleBadge role={member.role} label={getRoleLabel(member.role)} />
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap gap-1">
                          {member.flatIds.map((f) => (
                            <span
                              key={f}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-surface-container-high text-fg font-semibold uppercase tabular-nums text-xs"
                            >
                              <Home className="w-3 h-3 text-fg-muted" />
                              {toLocaleDigits(f, lang)}
                            </span>
                          ))}
                        </div>
                        {member.phone && (
                          <a
                            href={`tel:${member.phone}`}
                            className="inline-flex items-center gap-1 text-xs text-primary font-semibold tabular-nums"
                          >
                            <Phone className="w-3.5 h-3.5" />
                            {member.phone}
                          </a>
                        )}
                      </div>

                      {activeMembership.isFoundingOwner && !member.isFoundingOwner && (
                        <div className="pt-1">
                          <Button
                            type="button"
                            variant={member.role === "manager" ? "outline" : "secondary"}
                            size="sm"
                            fullWidth
                            disabled={actionInProgress === member.uid}
                            onClick={() => setRoleToggleTarget(member)}
                          >
                            {member.role === "manager" ? t("demoteToOwner") : t("promoteManager")}
                          </Button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-outline-variant text-[11px] font-semibold uppercase tracking-wider text-fg-muted">
                        <th className="py-2.5 px-4">{lang === "bn" ? "সদস্য" : "Member"}</th>
                        <th className="py-2.5 px-4">{lang === "bn" ? "যোগাযোগ" : "Contact"}</th>
                        <th className="py-2.5 px-4">{lang === "bn" ? "ভূমিকা" : "Role"}</th>
                        <th className="py-2.5 px-4">{lang === "bn" ? "ফ্ল্যাট" : "Flat(s)"}</th>
                        <th className="py-2.5 px-4">{lang === "bn" ? "অবস্থা" : "Status"}</th>
                        {activeMembership.isFoundingOwner && (
                          <th className="py-2.5 px-4 text-right">
                            {lang === "bn" ? "দায়িত্ব" : "Committee"}
                          </th>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline-variant">
                      {filteredMembers.map((member) => (
                        <tr
                          key={member.uid}
                          className="hover:bg-surface-container-low/60 transition-colors"
                        >
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-3">
                              <div className="w-9 h-9 rounded-full bg-surface-container-high text-fg border border-outline-variant flex items-center justify-center text-xs font-semibold shrink-0">
                                {getInitials(member.fullName)}
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="font-semibold text-fg text-sm">
                                    {member.fullName}
                                  </span>
                                  {member.isFoundingOwner && (
                                    <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-primary/10 text-primary">
                                      Founding Owner
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11px] text-fg-muted font-mono truncate">
                                  {member.username
                                    ? `@${member.username}`
                                    : member.email
                                    ? `@${member.email.split("@")[0]}`
                                    : member.phone || (lang === "bn" ? "মোবাইল ওটিপি" : "Mobile OTP")}
                                </div>
                              </div>
                            </div>
                          </td>

                          <td className="py-3 px-4">
                            <div className="space-y-0.5">
                              <div className="text-fg truncate max-w-[200px]">
                                {member.email ||
                                  (lang === "bn" ? "মোবাইল ওটিপি সদস্য" : "Phone OTP member")}
                              </div>
                              {member.phone ? (
                                <a
                                  href={`tel:${member.phone}`}
                                  className="inline-flex items-center gap-1 text-[11px] text-primary hover:underline tabular-nums"
                                >
                                  <Phone className="w-3 h-3" />
                                  {member.phone}
                                </a>
                              ) : (
                                <span className="text-[11px] text-fg-muted">—</span>
                              )}
                            </div>
                          </td>

                          <td className="py-3 px-4">
                            <RoleBadge role={member.role} label={getRoleLabel(member.role)} />
                          </td>

                          <td className="py-3 px-4">
                            <div className="flex flex-wrap gap-1">
                              {member.flatIds.map((f) => (
                                <span
                                  key={f}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-surface-container-high text-fg font-semibold uppercase tabular-nums text-[11px]"
                                >
                                  <Home className="w-2.5 h-2.5 text-fg-muted" />
                                  {toLocaleDigits(f, lang)}
                                </span>
                              ))}
                            </div>
                          </td>

                          <td className="py-3 px-4">
                            {member.mustChangePassword ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-pill bg-warning/10 text-warning border border-warning/25 text-[11px] font-semibold">
                                <Clock className="w-3 h-3" />
                                <span>
                                  {lang === "bn" ? "পাসওয়ার্ড অপেক্ষমাণ" : "Password Setup Pending"}
                                </span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-pill bg-success/10 text-success border border-success/25 text-[11px] font-semibold">
                                <span className="w-1.5 h-1.5 rounded-full bg-success" />
                                <span>{lang === "bn" ? "সক্রিয়" : "Active"}</span>
                              </span>
                            )}
                          </td>

                          {activeMembership.isFoundingOwner && (
                            <td className="py-3 px-4 text-right">
                              {!member.isFoundingOwner && (
                                <Button
                                  type="button"
                                  variant={member.role === "manager" ? "outline" : "secondary"}
                                  size="sm"
                                  disabled={actionInProgress === member.uid}
                                  onClick={() => setRoleToggleTarget(member)}
                                >
                                  {member.role === "manager" ? t("demoteToOwner") : t("promoteManager")}
                                </Button>
                              )}
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </Card>
        )}
      </div>

      {/* Reject Request Confirmation */}
      <ConfirmModal
        open={Boolean(rejectTarget)}
        title={lang === "bn" ? "আবেদন বাতিল করুন" : "Reject Join Request"}
        description={
          rejectTarget
            ? `Reject join request from ${rejectTarget.fullName} for Flat ${rejectTarget.flatId}? They will no longer appear in the pending queue.`
            : ""
        }
        confirmLabel={t("rejectBtn")}
        cancelLabel={t("cancel")}
        destructive
        loading={Boolean(rejectTarget && actionInProgress === rejectTarget.id)}
        onConfirm={confirmRejectRequest}
        onCancel={() => setRejectTarget(null)}
      />

      {/* Promote / Demote Manager Confirmation */}
      <ConfirmModal
        open={Boolean(roleToggleTarget)}
        title={
          roleToggleTarget?.role === "manager"
            ? t("demoteToOwner")
            : t("promoteManager")
        }
        description={
          roleToggleTarget
            ? roleToggleTarget.role === "manager"
              ? `Revert ${roleToggleTarget.fullName} from Building Manager back to Flat Owner?`
              : `Assign ${roleToggleTarget.fullName} as Building Manager for ${activeMembership.buildingName}?`
            : ""
        }
        confirmLabel={lang === "bn" ? "নিশ্চিত করুন" : "Confirm"}
        cancelLabel={t("cancel")}
        loading={Boolean(roleToggleTarget && actionInProgress === roleToggleTarget.uid)}
        onConfirm={confirmToggleManager}
        onCancel={() => setRoleToggleTarget(null)}
      />

      {isManagerOrAdmin && activeBuildingId && (
        <InviteMemberDrawer
          open={showInviteDrawer}
          onClose={() => setShowInviteDrawer(false)}
          activeBuildingId={activeBuildingId}
          user={user}
          isAdmin={isAdmin}
          cancelLabel={t("cancel")}
          onSuccessBanner={(msg) => setInviteSuccessBanner(msg)}
        />
      )}
    </AppShell>
  );
}

export default function MembersPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background flex items-center justify-center">
          <Loader2 className="w-7 h-7 animate-spin text-primary" />
        </div>
      }
    >
      <MembersPageContent />
    </Suspense>
  );
}
