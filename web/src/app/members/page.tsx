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
import ConfirmModal from "@/components/ConfirmModal";
import {
  Copy,
  Check,
  ShieldCheck,
  Shield,
  Loader2,
  Phone,
  Mail,
  AlertCircle,
  CheckCircle,
  UserPlus,
  AlertTriangle,
  X,
  Search,
  Home,
  GitMerge,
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

interface ExistingInviteUser {
  uid: string;
  fullName: string;
  email: string;
  existingRoleInBuilding: string | null;
  existingFlatsInBuilding: string[];
  hasOtherBuildings: boolean;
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
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteTempName, setInviteTempName] = useState("");
  const [inviteRole, setInviteRole] = useState<"owner" | "tenant" | "manager" | "admin">("owner");
  const [inviteFlatId, setInviteFlatId] = useState("");
  const [inviteSubmitting, setInviteSubmitting] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [conflictUser, setConflictUser] = useState<ExistingInviteUser | null>(null);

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
    setInviteEmail("");
    setInviteTempName("");
    setInviteRole("owner");
    setInviteFlatId("");
    setInviteError(null);
    setConflictUser(null);
    setShowInviteDrawer(true);
  };

  const submitInvite = async (mergeExisting: boolean) => {
    if (!activeBuildingId || !user) return;
    setInviteError(null);
    if (!mergeExisting) {
      setConflictUser(null);
    }

    const cleanEmail = inviteEmail.trim().toLowerCase();
    const cleanName = inviteTempName.trim();
    const cleanFlat = inviteFlatId.trim().toUpperCase();
    const requiresFlat = inviteRole === "owner" || inviteRole === "tenant";

    if (!cleanEmail || !cleanName) {
      setInviteError("Email and Temporary Name are required.");
      return;
    }
    if (requiresFlat && !cleanFlat) {
      setInviteError("Fixed Flat Number is required for Owner and Tenant invites.");
      return;
    }

    try {
      setInviteSubmitting(true);
      const token = await user.getIdToken();
      const res = await fetch("/api/invite-member", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          buildingId: activeBuildingId,
          email: cleanEmail,
          tempName: cleanName,
          role: inviteRole,
          flatId: cleanFlat || (inviteRole === "manager" || inviteRole === "admin" ? "Office" : ""),
          mergeExisting,
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (res.status === 409 && data?.code === "EMAIL_ALREADY_REGISTERED") {
        setConflictUser(data.existingUser as ExistingInviteUser);
        return;
      }

      if (!res.ok) {
        setInviteError(data?.error || data?.message || "Failed to send invite.");
        return;
      }

      const targetFlatLabel = cleanFlat || "Office";
      if (data?.status === "merged") {
        const msg = `Flat ${targetFlatLabel} merged and notification email sent to ${cleanEmail}`;
        setInviteSuccessBanner(msg);
        toast.success(msg);
      } else {
        const msg = `Invite email sent to ${cleanEmail} with temporary password`;
        setInviteSuccessBanner(msg);
        toast.success(msg);
      }
      setConflictUser(null);
      setShowInviteDrawer(false);
    } catch (err: unknown) {
      setInviteError(err instanceof Error ? err.message : "Network error while inviting member.");
    } finally {
      setInviteSubmitting(false);
    }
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
      <div className="min-h-screen bg-[#FBFBFD] dark:bg-[#0B0B0D] flex items-center justify-center">
        <Loader2 className="w-7 h-7 animate-spin text-[#007AFF]" />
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

  const getRoleBadgeClass = (role: string) => {
    switch (role) {
      case "admin":
        return "bg-purple-500/10 text-purple-700 dark:text-purple-300 border-purple-500/20";
      case "manager":
        return "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20";
      case "owner":
        return "bg-[#007AFF]/10 text-[#007AFF] dark:text-[#0A84FF] border-[#007AFF]/20";
      default:
        return "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20";
    }
  };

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
          <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-700 dark:text-red-300 flex items-start gap-2.5 text-xs">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="space-y-0.5 break-all">
              <div className="font-semibold">Firestore Sync Error</div>
              <p className="font-mono">{queryError}</p>
            </div>
          </div>
        )}

        {inviteSuccessBanner && (
          <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-semibold">
              <CheckCircle className="w-4 h-4 shrink-0" />
              <span>{inviteSuccessBanner}</span>
            </div>
            <button
              type="button"
              onClick={() => setInviteSuccessBanner(null)}
              className="p-1 rounded-md hover:bg-emerald-500/10"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Header Control Bar */}
        <div className="rounded-xl bg-white dark:bg-[#141417] border border-black/[0.08] dark:border-white/[0.08] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                {lang === "bn" ? "সক্রিয় ভবন" : "Active Building"}
              </div>
              <div className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
                {activeMembership.buildingName}
              </div>
            </div>

            <div className="h-8 w-px bg-black/[0.08] dark:bg-white/[0.08] hidden sm:block" />

            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.08] dark:border-white/[0.08]">
              <div>
                <div className="text-[10px] font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  {t("apartmentCode")}
                </div>
                <div className="font-mono text-sm font-semibold tracking-wider text-zinc-900 dark:text-zinc-50">
                  {activeMembership.apartmentCode || "BSH-XXXX"}
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleCopyCode(activeMembership.apartmentCode || "")}
                className="ml-1 inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-white dark:bg-[#1C1C21] border border-black/[0.08] dark:border-white/[0.08] text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/[0.06] transition-colors"
              >
                {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedCode ? (lang === "bn" ? "কপি" : "Copied") : (lang === "bn" ? "কপি" : "Copy")}</span>
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  lang === "bn"
                    ? "নাম, ইমেইল, ফোন বা ফ্ল্যাট..."
                    : "Search name, email, phone, flat..."
                }
                className="w-full pl-8 pr-3 py-2 text-xs rounded-lg bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.08] dark:border-white/[0.08] text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-[#007AFF]/40"
              />
            </div>

            {isManagerOrAdmin && (
              <button
                type="button"
                onClick={openInviteDrawer}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#007AFF] hover:bg-[#0066D6] text-white transition-colors shrink-0"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>{lang === "bn" ? "সদস্য আমন্ত্রণ" : "+ Invite Member"}</span>
              </button>
            )}
          </div>
        </div>

        {/* Role Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {tabs.map((tab) => {
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap border transition-colors ${
                  active
                    ? "bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border-transparent"
                    : "bg-white dark:bg-[#141417] text-zinc-600 dark:text-zinc-300 border-black/[0.08] dark:border-white/[0.08] hover:bg-zinc-50 dark:hover:bg-white/[0.04]"
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] font-semibold tabular-nums ${
                    tab.highlight && !active
                      ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                      : active
                      ? "bg-white/20 dark:bg-black/15"
                      : "bg-zinc-100 dark:bg-white/[0.08] text-zinc-600 dark:text-zinc-300"
                  }`}
                >
                  {toLocaleDigits(tab.count, lang)}
                </span>
              </button>
            );
          })}
        </div>

        {/* Pending Join Requests Queue (shown in Pending tab, OR above Directory when All is selected and requests exist) */}
        {(activeTab === "pending" || (activeTab === "all" && pendingRequests.length > 0)) && (
          <div className="rounded-xl bg-white dark:bg-[#141417] border border-black/[0.08] dark:border-white/[0.08] overflow-hidden">
            <div className="px-4 py-3 border-b border-black/[0.08] dark:border-white/[0.08] flex items-center justify-between bg-[#FBFBFD] dark:bg-[#18181C]">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                  {t("pendingRequests")}
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold tabular-nums bg-amber-500/15 text-amber-700 dark:text-amber-300">
                  {toLocaleDigits(filteredPending.length, lang)}
                </span>
              </div>
              <span className="text-[11px] text-zinc-500 dark:text-zinc-400 hidden sm:inline">
                {t("pendingRequestsSub")}
              </span>
            </div>

            {loadingRequests ? (
              <div className="p-8 text-center text-xs text-zinc-500 dark:text-zinc-400">
                <Loader2 className="w-5 h-5 animate-spin mx-auto text-[#007AFF] mb-2" />
                <span>Loading pending applications...</span>
              </div>
            ) : filteredPending.length === 0 ? (
              <div className="p-8 text-center">
                <CheckCircle className="w-6 h-6 text-emerald-500 mx-auto mb-1.5" />
                <p className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  {t("noPendingRequests")}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-black/[0.08] dark:border-white/[0.08] text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                      <th className="py-2.5 px-4">{t("applicant")}</th>
                      <th className="py-2.5 px-4">{t("flatRequested")}</th>
                      <th className="py-2.5 px-4">{t("roleRequested")}</th>
                      <th className="py-2.5 px-4">{t("appliedDate")}</th>
                      <th className="py-2.5 px-4 text-right">{t("actions")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/[0.06] dark:divide-white/[0.06]">
                    {filteredPending.map((req) => {
                      const canAct =
                        isAdmin || (isManager && (req.role === "owner" || req.role === "tenant"));
                      return (
                        <tr
                          key={req.id}
                          className="hover:bg-black/[0.02] dark:hover:bg-white/[0.02] transition-colors"
                        >
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 flex items-center justify-center text-[11px] font-semibold shrink-0">
                                {getInitials(req.fullName)}
                              </div>
                              <div>
                                <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                                  {req.fullName}
                                </div>
                                <div className="flex flex-wrap items-center gap-3 text-[11px] text-zinc-500 dark:text-zinc-400">
                                  <span className="inline-flex items-center gap-1">
                                    <Mail className="w-3 h-3" />
                                    {req.email}
                                  </span>
                                  {req.phone && (
                                    <a
                                      href={`tel:${req.phone}`}
                                      className="inline-flex items-center gap-1 hover:text-[#007AFF] tabular-nums"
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
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-white/[0.08] text-zinc-800 dark:text-zinc-200 font-semibold uppercase tabular-nums">
                              {toLocaleDigits(req.flatId || "—", lang)}
                            </span>
                          </td>

                          <td className="py-3 px-4">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[11px] font-medium ${getRoleBadgeClass(
                                req.role
                              )}`}
                            >
                              {getRoleLabel(req.role)}
                            </span>
                            {dateInputToEpochMs(req.tenantMoveInDate) > 0 && (
                              <div className="text-[10px] text-zinc-500 dark:text-zinc-400 mt-0.5 tabular-nums">
                                Move-in: {formatShortDate(dateInputToEpochMs(req.tenantMoveInDate), lang)}
                              </div>
                            )}
                          </td>

                          <td className="py-3 px-4 text-zinc-500 dark:text-zinc-400 tabular-nums">
                            {formatShortDate(req.createdAt, lang)}
                          </td>

                          <td className="py-3 px-4 text-right">
                            {canAct ? (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleApproveRequest(req)}
                                  disabled={actionInProgress === req.id}
                                  className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium disabled:opacity-50 inline-flex items-center gap-1 transition-colors"
                                >
                                  {actionInProgress === req.id ? (
                                    <Loader2 className="w-3 h-3 animate-spin" />
                                  ) : (
                                    <>
                                      <Check className="w-3 h-3" />
                                      <span>{t("approveBtn")}</span>
                                    </>
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setRejectTarget(req)}
                                  disabled={actionInProgress === req.id}
                                  className="px-2.5 py-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] text-zinc-600 dark:text-zinc-300 hover:text-red-600 dark:hover:text-red-400 hover:border-red-500/30 text-xs font-medium transition-colors"
                                >
                                  {t("rejectBtn")}
                                </button>
                              </div>
                            ) : (
                              <span className="inline-block px-2 py-0.5 rounded bg-zinc-100 dark:bg-white/[0.06] text-zinc-500 dark:text-zinc-400 text-[11px]">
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
            )}
          </div>
        )}

        {/* Approved Members Directory */}
        {activeTab !== "pending" && (
          <div className="rounded-xl bg-white dark:bg-[#141417] border border-black/[0.08] dark:border-white/[0.08] overflow-hidden">
            <div className="px-4 py-3 border-b border-black/[0.08] dark:border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-[#FBFBFD] dark:bg-[#18181C]">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-[#007AFF]" />
                <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                  {t("approvedMembers")}
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold tabular-nums bg-zinc-100 dark:bg-white/[0.08] text-zinc-700 dark:text-zinc-200">
                  {toLocaleDigits(filteredMembers.length, lang)}
                </span>
              </div>

              {activeMembership.isFoundingOwner && (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#007AFF] dark:text-[#0A84FF]">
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
              <div className="p-8 text-center text-xs text-zinc-500 dark:text-zinc-400">
                <Loader2 className="w-5 h-5 animate-spin mx-auto text-[#007AFF] mb-2" />
                <span>Loading approved residents...</span>
              </div>
            ) : filteredMembers.length === 0 ? (
              <div className="p-10 text-center text-xs text-zinc-500 dark:text-zinc-400">
                {searchQuery ? (
                  <span>No members match “{searchQuery}”.</span>
                ) : (
                  <span>{t("noApprovedMembers")}</span>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-black/[0.08] dark:border-white/[0.08] text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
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
                  <tbody className="divide-y divide-black/[0.06] dark:divide-white/[0.06]">
                    {filteredMembers.map((member) => (
                      <tr
                        key={member.uid}
                        className="hover:bg-black/[0.02] dark:hover:bg-white/[0.02] transition-colors"
                      >
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-full bg-zinc-100 dark:bg-white/[0.08] text-zinc-700 dark:text-zinc-200 border border-black/[0.06] dark:border-white/[0.08] flex items-center justify-center text-xs font-semibold shrink-0">
                              {getInitials(member.fullName)}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-semibold text-zinc-900 dark:text-zinc-100 text-sm">
                                  {member.fullName}
                                </span>
                                {member.isFoundingOwner && (
                                  <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[#007AFF]/10 text-[#007AFF] dark:text-[#0A84FF]">
                                    Founding Owner
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-zinc-500 dark:text-zinc-400 font-mono truncate">
                                @{member.username || member.email.split("@")[0]}
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="py-3 px-4">
                          <div className="space-y-0.5">
                            <div className="text-zinc-700 dark:text-zinc-300 truncate max-w-[200px]">
                              {member.email || "—"}
                            </div>
                            {member.phone ? (
                              <a
                                href={`tel:${member.phone}`}
                                className="inline-flex items-center gap-1 text-[11px] text-[#007AFF] hover:underline tabular-nums"
                              >
                                <Phone className="w-3 h-3" />
                                {member.phone}
                              </a>
                            ) : (
                              <span className="text-[11px] text-zinc-400">—</span>
                            )}
                          </div>
                        </td>

                        <td className="py-3 px-4">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[11px] font-medium ${getRoleBadgeClass(
                              member.role
                            )}`}
                          >
                            {member.role === "admin" && <Shield className="w-3 h-3" />}
                            {member.role === "manager" && <ShieldCheck className="w-3 h-3" />}
                            <span>{getRoleLabel(member.role)}</span>
                          </span>
                        </td>

                        <td className="py-3 px-4">
                          <div className="flex flex-wrap gap-1">
                            {member.flatIds.map((f) => (
                              <span
                                key={f}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-white/[0.08] text-zinc-800 dark:text-zinc-200 font-semibold uppercase tabular-nums text-[11px]"
                              >
                                <Home className="w-2.5 h-2.5 text-zinc-400" />
                                {toLocaleDigits(f, lang)}
                              </span>
                            ))}
                          </div>
                        </td>

                        <td className="py-3 px-4">
                          {member.mustChangePassword ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20 text-[11px] font-medium">
                              <Clock className="w-3 h-3" />
                              <span>
                                {lang === "bn" ? "পাসওয়ার্ড অপেক্ষমাণ" : "Password Setup Pending"}
                              </span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20 text-[11px] font-medium">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                              <span>{lang === "bn" ? "সক্রিয়" : "Active"}</span>
                            </span>
                          )}
                        </td>

                        {activeMembership.isFoundingOwner && (
                          <td className="py-3 px-4 text-right">
                            {!member.isFoundingOwner && (
                              <button
                                type="button"
                                onClick={() => setRoleToggleTarget(member)}
                                disabled={actionInProgress === member.uid}
                                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                                  member.role === "manager"
                                    ? "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300 hover:bg-amber-500/20"
                                    : "border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-[#1C1C21] text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-white/[0.05]"
                                }`}
                              >
                                {member.role === "manager" ? t("demoteToOwner") : t("promoteManager")}
                              </button>
                            )}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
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

      {/* 480px Slide-Over Invite & Merge Member Drawer */}
      {showInviteDrawer && isManagerOrAdmin && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-[1px]"
            onClick={() => setShowInviteDrawer(false)}
          />
          <aside className="relative z-10 w-full max-w-[480px] h-full bg-white dark:bg-[#141417] border-l border-black/[0.08] dark:border-white/[0.08] flex flex-col shadow-2xl">
            <div className="px-5 py-4 border-b border-black/[0.08] dark:border-white/[0.08] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#007AFF]/10 text-[#007AFF] flex items-center justify-center">
                  <UserPlus className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                    {lang === "bn" ? "সদস্য আমন্ত্রণ ও ফ্ল্যাট মার্জ" : "Invite & Merge Member"}
                  </h3>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    Auto-register via Resend email or link a flat to an existing account
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowInviteDrawer(false)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {inviteError && (
                <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/25 text-red-700 dark:text-red-300 text-xs font-medium flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{inviteError}</span>
                </div>
              )}

              {conflictUser && (
                <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-3">
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                    <div className="text-xs space-y-1 text-amber-950 dark:text-amber-100">
                      <div className="font-semibold">Account already exists on BashaCare</div>
                      <p className="text-amber-800 dark:text-amber-200">
                        <strong>{conflictUser.fullName || conflictUser.email}</strong> ({conflictUser.email})
                      </p>
                      <p className="text-amber-800 dark:text-amber-200">
                        Existing flats in this building:{" "}
                        <strong className="font-mono">
                          {conflictUser.existingFlatsInBuilding.length > 0
                            ? conflictUser.existingFlatsInBuilding.join(", ")
                            : "None yet"}
                        </strong>
                        {conflictUser.existingRoleInBuilding
                          ? ` (${conflictUser.existingRoleInBuilding})`
                          : ""}
                      </p>
                      {conflictUser.hasOtherBuildings && (
                        <p className="text-[11px] text-amber-700 dark:text-amber-300">
                          Also belongs to another building on BashaCare.
                        </p>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={inviteSubmitting}
                    onClick={() => submitInvite(true)}
                    className="w-full py-2.5 px-3 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition-colors disabled:opacity-50 flex items-center justify-center gap-1.5"
                  >
                    {inviteSubmitting ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <>
                        <GitMerge className="w-3.5 h-3.5" />
                        <span>
                          Merge Flat {(inviteFlatId.trim() || "Office").toUpperCase()} with Existing Account
                        </span>
                      </>
                    )}
                  </button>
                </div>
              )}

              <form
                id="invite-member-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  submitInvite(false);
                }}
                className="space-y-4"
              >
                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    required
                    value={inviteEmail}
                    onChange={(e) => {
                      setInviteEmail(e.target.value);
                      setConflictUser(null);
                    }}
                    placeholder="resident@example.com"
                    className="w-full px-3 py-2 text-xs rounded-lg bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.08] dark:border-white/[0.08] text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#007AFF]/40"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                    Temporary Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={inviteTempName}
                    onChange={(e) => setInviteTempName(e.target.value)}
                    placeholder="e.g. Rahim Uddin"
                    className="w-full px-3 py-2 text-xs rounded-lg bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.08] dark:border-white/[0.08] text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#007AFF]/40"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                    Assigned Role *
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      isAdmin
                        ? (["owner", "tenant", "manager", "admin"] as const)
                        : (["owner", "tenant"] as const)
                    ).map((roleOption) => (
                      <button
                        key={roleOption}
                        type="button"
                        onClick={() => setInviteRole(roleOption)}
                        className={`py-2 px-3 rounded-lg text-xs font-medium border capitalize transition-colors ${
                          inviteRole === roleOption
                            ? "border-[#007AFF] bg-[#007AFF]/10 text-[#007AFF] dark:text-[#0A84FF]"
                            : "border-black/[0.08] dark:border-white/[0.08] text-zinc-600 dark:text-zinc-300 hover:bg-black/[0.02] dark:hover:bg-white/[0.03]"
                        }`}
                      >
                        {roleOption}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                    Fixed Flat Number{" "}
                    {inviteRole === "owner" || inviteRole === "tenant"
                      ? "*"
                      : "(Optional — defaults to Office)"}
                  </label>
                  <input
                    type="text"
                    required={inviteRole === "owner" || inviteRole === "tenant"}
                    value={inviteFlatId}
                    onChange={(e) => setInviteFlatId(e.target.value)}
                    placeholder={
                      inviteRole === "owner" || inviteRole === "tenant" ? "e.g. 4B" : "Office"
                    }
                    className="w-full px-3 py-2 text-xs rounded-lg bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.08] dark:border-white/[0.08] text-zinc-900 dark:text-zinc-100 uppercase font-semibold tracking-wider focus:outline-none focus:ring-2 focus:ring-[#007AFF]/40"
                  />
                </div>
              </form>
            </div>

            <div className="px-5 py-3.5 border-t border-black/[0.08] dark:border-white/[0.08] flex items-center justify-end gap-2 bg-[#FBFBFD] dark:bg-[#18181C]">
              <button
                type="button"
                onClick={() => setShowInviteDrawer(false)}
                className="px-3.5 py-2 rounded-lg text-xs font-medium border border-black/[0.08] dark:border-white/[0.08] text-zinc-700 dark:text-zinc-300 hover:bg-black/[0.03] dark:hover:bg-white/[0.05]"
              >
                {t("cancel")}
              </button>
              <button
                type="submit"
                form="invite-member-form"
                disabled={inviteSubmitting}
                className="px-4 py-2 rounded-lg bg-[#007AFF] hover:bg-[#0066D6] text-white text-xs font-semibold disabled:opacity-50 inline-flex items-center gap-1.5"
              >
                {inviteSubmitting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <>
                    <Mail className="w-3.5 h-3.5" />
                    <span>{lang === "bn" ? "আমন্ত্রণ পাঠান" : "Send Invite"}</span>
                  </>
                )}
              </button>
            </div>
          </aside>
        </div>
      )}
    </AppShell>
  );
}

export default function MembersPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FBFBFD] dark:bg-[#0B0B0D] flex items-center justify-center">
          <Loader2 className="w-7 h-7 animate-spin text-[#007AFF]" />
        </div>
      }
    >
      <MembersPageContent />
    </Suspense>
  );
}
