"use client";

import React, { Suspense, useState, useEffect } from "react";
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
import { getAssignedFlats, getRoleFlags } from "@/lib/rbac";
import { useAuth, BuildingMembership } from "@/context/AuthContext";
import { useI18n } from "@/context/I18nContext";
import AppShell from "@/components/AppShell";
import {
  Building2,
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

function MembersPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, profile, activeMembership, loading: authLoading, isEmailVerified } = useAuth();
  const { t } = useI18n();

  const [copiedCode, setCopiedCode] = useState(false);
  const [pendingRequests, setPendingRequests] = useState<JoinRequestRecord[]>([]);
  const [approvedMembers, setApprovedMembers] = useState<MemberRecord[]>([]);
  const [loadingRequests, setLoadingRequests] = useState(true);
  const [loadingMembers, setLoadingMembers] = useState(true);
  const [actionInProgress, setActionInProgress] = useState<string | null>(null);
  const [queryError, setQueryError] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Invite & Merge Modal State
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteTempName, setInviteTempName] = useState("");
  const [inviteRole, setInviteRole] = useState<"owner" | "tenant" | "manager" | "admin">("owner");
  const [inviteFlatId, setInviteFlatId] = useState("");
  const [inviteSubmitting, setInviteSubmitting] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [inviteSuccessBanner, setInviteSuccessBanner] = useState<string | null>(null);
  const [conflictUser, setConflictUser] = useState<ExistingInviteUser | null>(null);

  const activeBuildingId = activeMembership?.buildingId;
  const { isAdmin, isManager, isManagerOrAdmin } = getRoleFlags(
    activeMembership?.role,
    activeMembership?.isFoundingOwner
  );
  const isAuthorized = isManagerOrAdmin;

  // Open invite modal automatically if ?invite=1
  useEffect(() => {
    if (searchParams.get("invite") === "1" && isManagerOrAdmin && !authLoading) {
      setShowInviteModal(true);
    }
  }, [searchParams, isManagerOrAdmin, authLoading]);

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

  const showToast = (type: "success" | "error", text: string) => {
    setToastMsg({ type, text });
    setTimeout(() => setToastMsg(null), 3500);
  };

  const handleCopyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(true);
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

    // Query by single buildingId field only (status filtering + sort in memory)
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
              status: "approved",
              approvedAt: mem.approvedAt,
            });
          }
        });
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
      showToast("error", "Managers can only approve Owner or Tenant requests.");
      return;
    }
    try {
      setActionInProgress(request.id);
      const now = Date.now();

      // 1. Update Join Request document if backed by `join_requests`
      if (!request.fromUserMembershipOnly) {
        await updateDoc(doc(db, "join_requests", request.id), {
          status: "approved",
          reviewedAt: now,
          reviewedBy: user.uid,
        });
      }

      // 2. Update applicant user profile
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

      // 3. Link resident to `flats/{buildingId}_{flatId}`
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

      showToast("success", `Approved ${request.fullName} (${request.flatId}) successfully!`);
    } catch (err: unknown) {
      console.error("Failed to approve request:", err);
      showToast("error", err instanceof Error ? err.message : "Failed to approve request.");
    } finally {
      setActionInProgress(null);
    }
  };

  // Handle Reject Join Request
  const handleRejectRequest = async (request: JoinRequestRecord) => {
    if (!activeBuildingId || !user) return;
    const reqRoleLower = (request.role || "tenant").toLowerCase();
    if (isManager && !isAdmin && reqRoleLower !== "owner" && reqRoleLower !== "tenant") {
      showToast("error", "Managers can only reject Owner or Tenant requests.");
      return;
    }
    try {
      setActionInProgress(request.id);
      const now = Date.now();

      // 1. Update Join Request document if backed by `join_requests`
      if (!request.fromUserMembershipOnly) {
        await updateDoc(doc(db, "join_requests", request.id), {
          status: "rejected",
          reviewedAt: now,
          reviewedBy: user.uid,
        });
      }

      // 2. Update user profile membership status to "rejected"
      const userRef = doc(db, "users", request.uid);
      await updateDoc(userRef, {
        [`memberships.${activeBuildingId}.status`]: "rejected",
        updatedAt: now,
      });

      showToast("success", `Join request from ${request.fullName} rejected.`);
    } catch (err: unknown) {
      console.error("Failed to reject request:", err);
      showToast("error", err instanceof Error ? err.message : "Failed to reject request.");
    } finally {
      setActionInProgress(null);
    }
  };

  // Handle Role Toggle (Admin / Founding Owner assigning or demoting Manager)
  const handleToggleManager = async (member: MemberRecord) => {
    if (!activeBuildingId || !isAdmin) return;
    if (member.isFoundingOwner) return;

    try {
      setActionInProgress(member.uid);
      const newRole = member.role === "manager" ? "owner" : "manager";
      const now = Date.now();

      await updateDoc(doc(db, "users", member.uid), {
        [`memberships.${activeBuildingId}.role`]: newRole,
        role: newRole,
        updatedAt: now,
      });

      showToast(
        "success",
        newRole === "manager"
          ? `${member.fullName} is now assigned as Building Manager!`
          : `${member.fullName} reverted to Flat Owner.`
      );
    } catch (err: unknown) {
      console.error("Failed to toggle manager role:", err);
      showToast("error", "Failed to update member role.");
    } finally {
      setActionInProgress(null);
    }
  };

  const openInviteModal = () => {
    setInviteEmail("");
    setInviteTempName("");
    setInviteRole("owner");
    setInviteFlatId("");
    setInviteError(null);
    setConflictUser(null);
    setShowInviteModal(true);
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
        showToast("success", msg);
      } else {
        const msg = `Invite email sent to ${cleanEmail} with temporary password`;
        setInviteSuccessBanner(msg);
        showToast("success", msg);
      }
      setConflictUser(null);
      setShowInviteModal(false);
    } catch (err: unknown) {
      setInviteError(err instanceof Error ? err.message : "Network error while inviting member.");
    } finally {
      setInviteSubmitting(false);
    }
  };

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

  return (
    <AppShell title={t("membersTitle")} subtitle={t("membersSubtitle")}>
      <div className="space-y-6">
        {/* Toast Feedback */}
        {toastMsg && (
          <div
            className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl shadow-xl text-xs font-bold flex items-center gap-2 border transition-all ${
              toastMsg.type === "success"
                ? "bg-emerald-50 border-emerald-300 text-emerald-900"
                : "bg-red-50 border-red-300 text-red-900"
            }`}
          >
            {toastMsg.type === "success" ? (
              <CheckCircle className="w-4 h-4 text-emerald-600" />
            ) : (
              <AlertCircle className="w-4 h-4 text-red-600" />
            )}
            <span>{toastMsg.text}</span>
          </div>
        )}

        {/* Building Identity & Code Card */}
        {queryError && (
          <div className="mb-6 p-4 rounded-2xl bg-red-50 border border-red-300 text-red-800 flex items-start gap-3 shadow-sm">
            <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <div className="text-xs space-y-1 break-all">
              <div className="font-bold text-red-900">Firestore Sync Error</div>
              <p className="font-mono">{queryError}</p>
            </div>
          </div>
        )}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm mb-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <span className="p-2 rounded-xl bg-sky-100 text-sky-800">
                  <Building2 className="w-5 h-5" />
                </span>
                <span className="text-xs font-extrabold uppercase tracking-wider text-sky-800">
                  {t("membersTitle")}
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                {activeMembership?.buildingName || "Apartment Governance"}
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                {t("membersSubtitle")}
              </p>
              {isManagerOrAdmin && (
                <div className="mt-4">
                  <button
                    type="button"
                    onClick={openInviteModal}
                    className="inline-flex items-center gap-2 px-4 py-2.5 bg-sky-700 hover:bg-sky-800 text-white rounded-xl text-xs font-bold transition-all shadow-sm"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>Invite Member</span>
                  </button>
                </div>
              )}
            </div>

            {/* Apartment Code Share Box */}
            <div className="bg-sky-50 border border-sky-200 rounded-2xl p-4 sm:p-5 flex items-center gap-4">
              <div>
                <span className="text-[11px] font-bold text-sky-900 uppercase tracking-wider block">
                  {t("apartmentCode")} (Share with residents)
                </span>
                <div className="font-mono text-xl sm:text-2xl font-black text-sky-950 tracking-widest mt-0.5">
                  {activeMembership?.apartmentCode || "BSH-XXXX"}
                </div>
              </div>
              <button
                onClick={() => activeMembership && handleCopyCode(activeMembership.apartmentCode)}
                className="flex items-center gap-1.5 px-3.5 py-2.5 bg-sky-700 hover:bg-sky-800 text-white rounded-xl text-xs font-bold transition-all shadow-sm"
              >
                {copiedCode ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Code</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Invite Success Banner */}
        {inviteSuccessBanner && (
          <div className="mb-6 p-4 rounded-2xl bg-emerald-50 border border-emerald-300 text-emerald-900 flex items-center justify-between gap-3 shadow-sm">
            <div className="flex items-center gap-2.5 text-xs font-bold">
              <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />
              <span>{inviteSuccessBanner}</span>
            </div>
            <button
              type="button"
              onClick={() => setInviteSuccessBanner(null)}
              className="p-1 text-emerald-700 hover:text-emerald-900"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* SECTION 1: Pending Join Requests Queue */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden mb-8">
          <div className="p-5 sm:p-6 border-b border-slate-200 flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-black text-slate-900">
                  {t("pendingRequests")}
                </h2>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-amber-100 text-amber-900">
                  {pendingRequests.length}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                {t("pendingRequestsSub")}
              </p>
            </div>
          </div>

          {loadingRequests ? (
            <div className="p-8 text-center text-slate-400">
              <Loader2 className="w-6 h-6 animate-spin mx-auto text-sky-600 mb-2" />
              <span className="text-xs">Loading pending applications...</span>
            </div>
          ) : pendingRequests.length === 0 ? (
            <div className="p-8 text-center text-slate-400">
              <CheckCircle className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
              <p className="text-xs font-bold text-slate-700">{t("noPendingRequests")}</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
                    <th className="py-3 px-4">{t("applicant")}</th>
                    <th className="py-3 px-4">{t("flatRequested")}</th>
                    <th className="py-3 px-4">{t("roleRequested")}</th>
                    <th className="py-3 px-4">{t("appliedDate")}</th>
                    <th className="py-3 px-4 text-right">{t("actions")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pendingRequests.map((req) => (
                    <tr key={req.id} className="hover:bg-slate-50/80 transition-all">
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-900 text-sm">{req.fullName}</div>
                        <div className="flex items-center gap-3 text-slate-500 text-[11px] mt-0.5">
                          <span className="flex items-center gap-1 font-mono">
                            <Mail className="w-3 h-3 text-slate-400" />
                            {req.email}
                          </span>
                          {req.phone && (
                            <span className="flex items-center gap-1 font-mono">
                              <Phone className="w-3 h-3 text-slate-400" />
                              {req.phone}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="font-extrabold text-slate-800 bg-slate-100 px-2 py-0.5 rounded uppercase">
                          {req.flatId}
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full font-bold text-[11px] uppercase ${
                            req.role === "admin"
                              ? "bg-purple-100 text-purple-900"
                              : req.role === "manager"
                              ? "bg-amber-100 text-amber-900"
                              : req.role === "owner"
                              ? "bg-sky-100 text-sky-800"
                              : "bg-emerald-100 text-emerald-800"
                          }`}
                        >
                          {req.role === "admin"
                            ? t("roleAdmin")
                            : req.role === "manager"
                            ? t("roleManager")
                            : req.role === "owner"
                            ? t("roleOwner")
                            : t("roleTenant")}
                        </span>
                        {dateInputToEpochMs(req.tenantMoveInDate) > 0 && (
                          <div className="text-[10px] text-slate-400 mt-0.5 font-mono">
                            Move-in:{" "}
                            {new Date(toMillis(dateInputToEpochMs(req.tenantMoveInDate))).toLocaleDateString("en-GB", {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            })}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-slate-500">
                        {new Date(req.createdAt).toLocaleDateString("en-GB", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        {isAdmin || (isManager && (req.role === "owner" || req.role === "tenant")) ? (
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => handleApproveRequest(req)}
                              disabled={actionInProgress === req.id}
                              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg transition-all shadow-sm disabled:opacity-50 flex items-center gap-1"
                            >
                              {actionInProgress === req.id ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <>
                                  <Check className="w-3.5 h-3.5" />
                                  <span>{t("approveBtn")}</span>
                                </>
                              )}
                            </button>

                            <button
                              onClick={() => handleRejectRequest(req)}
                              disabled={actionInProgress === req.id}
                              className="px-3 py-1.5 bg-slate-100 hover:bg-red-50 text-slate-600 hover:text-red-700 font-bold rounded-lg border border-slate-200 hover:border-red-200 transition-all disabled:opacity-50"
                            >
                              {t("rejectBtn")}
                            </button>
                          </div>
                        ) : (
                          <span className="inline-block px-2.5 py-1 rounded-md bg-slate-100 text-slate-500 text-[11px] font-bold">
                            Admin Only
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* SECTION 2: Approved Residents Directory & Manager Promotions */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-5 sm:p-6 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-black text-slate-900">
                  {t("approvedMembers")}
                </h2>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-slate-100 text-slate-800">
                  {approvedMembers.length}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                {t("approvedMembersSub")}
              </p>
            </div>

            {activeMembership?.isFoundingOwner && (
              <span className="text-[11px] font-bold text-sky-800 bg-sky-50 px-3 py-1.5 rounded-xl border border-sky-200 inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-sky-700" />
                <span>Founding Owner Privilege: You can promote members to Manager</span>
              </span>
            )}
          </div>

          {loadingMembers ? (
            <div className="p-8 text-center text-slate-400">
              <Loader2 className="w-6 h-6 animate-spin mx-auto text-sky-600 mb-2" />
              <span className="text-xs">Loading approved residents...</span>
            </div>
          ) : approvedMembers.length === 0 ? (
            <div className="p-8 text-center text-slate-400 text-xs">
              {t("noApprovedMembers")}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
                    <th className="py-3 px-4">Member Name</th>
                    <th className="py-3 px-4">{t("flat")}</th>
                    <th className="py-3 px-4">Role Assignment</th>
                    <th className="py-3 px-4">Contact</th>
                    {activeMembership?.isFoundingOwner && (
                      <th className="py-3 px-4 text-right">Manager Assignment</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {approvedMembers.map((member) => (
                    <tr key={member.uid} className="hover:bg-slate-50/80 transition-all">
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                          <span>{member.fullName}</span>
                          {member.isFoundingOwner && (
                            <span className="text-[10px] bg-sky-100 text-sky-900 px-1.5 py-0.5 rounded font-extrabold uppercase">
                              Founding Owner
                            </span>
                          )}
                        </div>
                        <div className="text-slate-400 text-[11px] font-mono">
                          @{member.username || member.email.split("@")[0]}
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex flex-wrap gap-1">
                          {member.flatIds.map((f) => (
                            <span
                              key={f}
                              className="font-extrabold text-slate-800 bg-slate-100 px-2.5 py-1 rounded uppercase"
                            >
                              {f}
                            </span>
                          ))}
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-extrabold uppercase ${
                            member.role === "admin"
                              ? "bg-purple-100 text-purple-900"
                              : member.role === "manager"
                              ? "bg-amber-100 text-amber-900"
                              : member.role === "owner"
                              ? "bg-sky-100 text-sky-900"
                              : "bg-emerald-100 text-emerald-900"
                          }`}
                        >
                          {member.role === "admin" && <Shield className="w-3 h-3" />}
                          {member.role === "manager" && <ShieldCheck className="w-3 h-3" />}
                          <span>
                            {member.role === "admin"
                              ? t("adminBadge")
                              : member.role === "manager"
                              ? t("managerBadge")
                              : member.role === "owner"
                              ? t("ownerBadge")
                              : t("tenantBadge")}
                          </span>
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-slate-500">
                        <div className="text-xs font-mono">{member.phone || "—"}</div>
                        <div className="text-[11px] text-slate-400 font-mono">{member.email}</div>
                      </td>

                      {activeMembership?.isFoundingOwner && (
                        <td className="py-3.5 px-4 text-right">
                          {!member.isFoundingOwner && (
                            <button
                              onClick={() => handleToggleManager(member)}
                              disabled={actionInProgress === member.uid}
                              className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all ${
                                member.role === "manager"
                                  ? "border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100"
                                  : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                              }`}
                            >
                              {actionInProgress === member.uid ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : member.role === "manager" ? (
                                t("demoteToOwner")
                              ) : (
                                t("promoteManager")
                              )}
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
      </div>

      {/* Invite Member Modal (Admin & Manager only) */}
      {showInviteModal && isManagerOrAdmin && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl p-6 border border-slate-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-1">
              <div className="flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-sky-700" />
                <h3 className="text-lg font-bold text-slate-900">Invite Member</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowInviteModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500 mb-4">
              Send an email invitation with auto-registration and a temporary password.
            </p>

            {inviteError && (
              <div className="mb-3 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span>{inviteError}</span>
              </div>
            )}

            {conflictUser && (
              <div className="mb-4 p-4 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 space-y-2.5">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div className="text-xs space-y-1">
                    <div className="font-bold text-amber-900">Email already registered</div>
                    <p className="text-amber-800">
                      Account: <strong>{conflictUser.fullName || conflictUser.email}</strong> ({conflictUser.email})
                    </p>
                    <p className="text-amber-800">
                      Current flat(s) in this building:{" "}
                      <strong>
                        {conflictUser.existingFlatsInBuilding.length > 0
                          ? conflictUser.existingFlatsInBuilding.join(", ")
                          : "None yet"}
                      </strong>
                      {conflictUser.existingRoleInBuilding
                        ? ` (${conflictUser.existingRoleInBuilding})`
                        : ""}
                    </p>
                    {conflictUser.hasOtherBuildings && (
                      <p className="text-[11px] text-amber-700">
                        This user also belongs to another BashaCare building.
                      </p>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={inviteSubmitting}
                  onClick={() => submitInvite(true)}
                  className="w-full py-2.5 px-3 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition-all disabled:opacity-50 flex items-center justify-center gap-1.5"
                >
                  {inviteSubmitting ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <span>
                      Merge Flat {(inviteFlatId.trim() || "Office").toUpperCase()} with Existing Account
                    </span>
                  )}
                </button>
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                submitInvite(false);
              }}
              className="space-y-3"
            >
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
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
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-sky-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Temporary Name *
                </label>
                <input
                  type="text"
                  required
                  value={inviteTempName}
                  onChange={(e) => setInviteTempName(e.target.value)}
                  placeholder="e.g. Rahim Uddin"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-sky-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Role *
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
                      className={`py-2 px-3 rounded-xl text-xs font-bold border capitalize transition-all ${
                        inviteRole === roleOption
                          ? "border-sky-600 bg-sky-50 text-sky-900"
                          : "border-slate-200 text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      {roleOption}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Fixed Flat Number{" "}
                  {inviteRole === "owner" || inviteRole === "tenant" ? "*" : "(Optional — defaults to Office)"}
                </label>
                <input
                  type="text"
                  required={inviteRole === "owner" || inviteRole === "tenant"}
                  value={inviteFlatId}
                  onChange={(e) => setInviteFlatId(e.target.value)}
                  placeholder={
                    inviteRole === "owner" || inviteRole === "tenant" ? "e.g. 4B" : "Office"
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs uppercase font-bold focus:ring-2 focus:ring-sky-600 focus:outline-none"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowInviteModal(false)}
                  className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl"
                >
                  {t("cancel")}
                </button>
                <button
                  type="submit"
                  disabled={inviteSubmitting}
                  className="flex-1 py-2.5 bg-sky-700 hover:bg-sky-800 text-white text-xs font-bold rounded-xl disabled:opacity-50 flex items-center justify-center gap-1.5"
                >
                  {inviteSubmitting ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <>
                      <Mail className="w-3.5 h-3.5" />
                      <span>Send Invite</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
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
