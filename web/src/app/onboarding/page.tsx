"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  collection,
  doc,
  setDoc,
  updateDoc,
  query,
  where,
  getDocs,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { dateInputToEpochMs } from "@/lib/exportUtils";
import { useAuth } from "@/context/AuthContext";
import { useI18n } from "@/context/I18nContext";
import Navbar from "@/components/Navbar";
import { FormField, oeInputClass } from "@/components/ui/FormField";
import { StatusBanner } from "@/components/ui/StatusBanner";
import { Button } from "@/components/ui/Button";
import {
  Building2,
  KeyRound,
  ShieldCheck,
  Clock,
  Copy,
  Check,
  RefreshCw,
  Loader2,
  ArrowRight,
  AlertCircle,
  PlusCircle,
  Home,
} from "lucide-react";

function generateApartmentCode(): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `BSH-${num}`;
}

function OnboardingContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const modeParam = searchParams.get("mode"); // e.g. "new" to force adding another building
  const { user, profile, activeMembership, loading: authLoading, refreshProfile, switchBuilding } = useAuth();
  const { t } = useI18n();

  const [activeTab, setActiveTab] = useState<"optionA" | "optionB">("optionA");
  const [copiedCode, setCopiedCode] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [forceNewMode, setForceNewMode] = useState(modeParam === "new");

  // Form State: Option A (Register New Apartment)
  const [buildingName, setBuildingName] = useState("");
  const [buildingAddress, setBuildingAddress] = useState("");
  const [foundingFlatId, setFoundingFlatId] = useState("4A");
  const [majorRepairThreshold, setMajorRepairThreshold] = useState("2000");
  const [pettyCashCap, setPettyCashCap] = useState("500");

  // Form State: Option B (Join Existing Apartment)
  const [apartmentCodeInput, setApartmentCodeInput] = useState("");
  const [joinRole, setJoinRole] = useState<"owner" | "tenant">("owner");
  const [joinFlatId, setJoinFlatId] = useState("4A");
  const [tenantMoveInDate, setTenantMoveInDate] = useState(
    new Date().toISOString().split("T")[0]
  );

  // Authentication Guard
  useEffect(() => {
    if (!authLoading && !user) {
      router.push("/login");
    } else if (!authLoading && user && profile?.mustChangePassword) {
      router.push("/complete-profile");
    }
  }, [user, profile?.mustChangePassword, authLoading, router]);

  // If user already has an approved membership and not in forceNewMode, redirect to dashboard
  useEffect(() => {
    if (!authLoading && user && activeMembership && activeMembership.status === "approved" && !forceNewMode) {
      router.push("/dashboard");
    }
  }, [authLoading, user, activeMembership, forceNewMode, router]);

  // Handle Copy Apartment Code
  const handleCopyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  // Handle Refresh Status for Pending Screen
  const handleRefreshStatus = async () => {
    try {
      setRefreshing(true);
      setStatusMessage("");
      const updated = await refreshProfile();
      if (updated && updated.activeBuildingId && updated.memberships) {
        const mem = updated.memberships[updated.activeBuildingId];
        if (mem && mem.status === "approved") {
          setStatusMessage("Membership approved! Redirecting to dashboard...");
          setTimeout(() => {
            router.push("/dashboard");
          }, 1000);
          return;
        }
      }
      setStatusMessage("Request is still awaiting review by your Building Committee / Manager.");
    } catch {
      setStatusMessage("Could not refresh status. Please try again.");
    } finally {
      setRefreshing(false);
    }
  };

  // Submit Option A: Register New Apartment (Founding Owner)
  const handleRegisterBuilding = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setErrorMsg("");

    const cleanName = buildingName.trim();
    const cleanAddress = buildingAddress.trim();
    const cleanFlatId = foundingFlatId.trim().toUpperCase() || "OFFICE";

    if (!cleanName || !cleanAddress) {
      setErrorMsg("Please provide both Apartment Name and Address.");
      return;
    }

    try {
      setIsSubmitting(true);
      const now = Date.now();
      const buildingId = `bld_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const apartmentCode = generateApartmentCode();

      // 1. Create document in `buildings/{buildingId}`
      const buildingDocRef = doc(db, "buildings", buildingId);
      await setDoc(buildingDocRef, {
        id: buildingId,
        buildingId,
        apartmentCode,
        name: cleanName,
        address: cleanAddress,
        createdBy: user.uid,
        createdByName: profile?.fullName || user.displayName || "Founding Owner",
        majorRepairThreshold: Number(majorRepairThreshold) || 2000,
        pettyCashCap: Number(pettyCashCap) || 500,
        createdAt: now,
        updatedAt: now,
      });

      // 2. Create flat document in `flats/{buildingId}_{flatId}`
      const flatDocId = `${buildingId}_${cleanFlatId}`;
      await setDoc(doc(db, "flats", flatDocId), {
        id: flatDocId,
        docId: flatDocId,
        buildingId,
        flatId: cleanFlatId,
        flatNumber: cleanFlatId,
        ownerId: user.uid,
        ownerName: profile?.fullName || user.displayName || "Founding Owner",
        ownerPhone: profile?.phone || "",
        activeTenantId: "",
        tenantMoveInDate: 0,
        createdAt: now,
        updatedAt: now,
      });

      // 3. Update user's memberships in `users/{uid}`
      const userDocRef = doc(db, "users", user.uid);
      const membershipPayload = {
        buildingId,
        apartmentCode,
        buildingName: cleanName,
        role: "admin" as const,
        flatId: cleanFlatId,
        flatIds: [cleanFlatId],
        status: "approved" as const,
        isFoundingOwner: true,
        joinedAt: now,
        approvedAt: now,
      };

      const updatedMemberships = {
        ...(profile?.memberships || {}),
        [buildingId]: membershipPayload,
      };

      await updateDoc(userDocRef, {
        activeBuildingId: buildingId,
        memberships: updatedMemberships,
        role: "admin",
        flatId: cleanFlatId,
        updatedAt: now,
      });

      await refreshProfile();
      router.push("/dashboard");
    } catch (err: unknown) {
      console.error("Failed to register building:", err);
      setErrorMsg(err instanceof Error ? err.message : "Failed to register apartment.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Submit Option B: Join Existing Apartment
  const handleJoinApartment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setErrorMsg("");

    const cleanCode = apartmentCodeInput.trim().toUpperCase();
    const cleanFlatId = joinFlatId.trim().toUpperCase();

    if (!cleanCode) {
      setErrorMsg("Please enter an Apartment Code.");
      return;
    }
    if (!cleanFlatId) {
      setErrorMsg("Please enter your Flat Unit ID.");
      return;
    }

    try {
      setIsSubmitting(true);
      const now = Date.now();

      // 1. Search for building by apartmentCode
      const buildingsQuery = query(
        collection(db, "buildings"),
        where("apartmentCode", "==", cleanCode)
      );
      const snapshot = await getDocs(buildingsQuery);

      if (snapshot.empty) {
        setErrorMsg(`Apartment Code "${cleanCode}" not found. Please verify the code with your Building Committee.`);
        setIsSubmitting(false);
        return;
      }

      const targetDoc = snapshot.docs[0];
      const targetBuilding = targetDoc.data();
      const targetBuildingId = targetDoc.id;

      // 2. Check if already a member or pending
      if (profile?.memberships && profile.memberships[targetBuildingId]) {
        const existing = profile.memberships[targetBuildingId];
        if (existing.status === "approved") {
          await switchBuilding(targetBuildingId);
          router.push("/dashboard");
          return;
        }
      }

      // 3. Create join request in `join_requests`
      const requestId = `req_${Date.now()}_${user.uid.slice(0, 5)}`;
      await setDoc(doc(db, "join_requests", requestId), {
        id: requestId,
        buildingId: targetBuildingId,
        apartmentCode: cleanCode,
        buildingName: targetBuilding.name || "Residential Apartment",
        uid: user.uid,
        username: profile?.username || "",
        fullName: profile?.fullName || user.displayName || "Resident",
        email: user.email || "",
        phone: profile?.phone || "",
        role: joinRole,
        flatId: cleanFlatId,
        tenantMoveInDate:
          joinRole === "tenant" ? dateInputToEpochMs(tenantMoveInDate) : 0,
        status: "pending",
        createdAt: now,
      });

      // 4. Update user profile membership to "pending"
      const userDocRef = doc(db, "users", user.uid);
      const membershipPayload = {
        buildingId: targetBuildingId,
        apartmentCode: cleanCode,
        buildingName: targetBuilding.name || "Residential Apartment",
        role: joinRole,
        flatId: cleanFlatId,
        flatIds: [cleanFlatId],
        status: "pending" as const,
        isFoundingOwner: false,
        joinedAt: now,
      };

      const updatedMemberships = {
        ...(profile?.memberships || {}),
        [targetBuildingId]: membershipPayload,
      };

      await updateDoc(userDocRef, {
        activeBuildingId: targetBuildingId,
        memberships: updatedMemberships,
        role: joinRole,
        flatId: cleanFlatId,
        updatedAt: now,
      });

      await refreshProfile();
      setForceNewMode(false);
    } catch (err: unknown) {
      console.error("Failed to join apartment:", err);
      setErrorMsg(err instanceof Error ? err.message : "Failed to submit join request.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center text-fg">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  // -------------------------------------------------------------
  // VIEW 1: Pending / Rejected Approval Gate Screen
  // -------------------------------------------------------------
  if (
    activeMembership &&
    (activeMembership.status === "pending" || activeMembership.status === "rejected") &&
    !forceNewMode
  ) {
    const isRejected = activeMembership.status === "rejected";
    return (
      <div className="min-h-screen bg-background text-fg flex flex-col">
        <Navbar />
        <main className="flex-1 flex items-center justify-center p-4 py-12">
          <div className="w-full max-w-lg bg-surface-container-lowest text-fg rounded-card shadow-sm p-6 sm:p-8 border border-outline-variant">
            {/* Status Icon */}
            <div className="text-center mb-6">
              <div
                className={`inline-flex p-4 rounded-icon mb-3 ${
                  isRejected
                    ? "bg-danger/15 text-danger"
                    : "bg-warning/15 text-warning"
                }`}
              >
                {isRejected ? (
                  <AlertCircle className="w-9 h-9" />
                ) : (
                  <Clock className="w-9 h-9 animate-pulse" />
                )}
              </div>
              <div
                className={`inline-block px-3 py-1 rounded-pill text-xs font-bold uppercase tracking-wider mb-2 border ${
                  isRejected
                    ? "bg-danger/10 border-danger/30 text-danger"
                    : "bg-warning/10 border-warning/30 text-warning"
                }`}
              >
                {isRejected ? "Request Rejected" : t("pendingApproval")}
              </div>
              <h1 className="text-2xl font-bold text-fg tracking-tight">
                {isRejected ? "Membership Request Rejected" : t("pendingApprovalTitle")}
              </h1>
              <p className="text-xs text-fg-muted mt-2 max-w-md mx-auto leading-relaxed">
                {isRejected
                  ? "Your membership request for this apartment was declined by the Building Committee or Manager. You may join another apartment below."
                  : t("pendingApprovalNotice")}
              </p>
            </div>

            {/* Building Info Card */}
            <div className="bg-surface-container-low border border-outline-variant rounded-card p-5 mb-6 space-y-3">
              <div className="flex items-center justify-between pb-3 border-b border-outline-variant">
                <span className="text-xs font-semibold text-fg-muted">Apartment / Building</span>
                <span className="text-sm font-bold text-fg">{activeMembership.buildingName}</span>
              </div>

              <div className="flex items-center justify-between pb-3 border-b border-outline-variant">
                <span className="text-xs font-semibold text-fg-muted">{t("apartmentCode")}</span>
                <div className="flex items-center gap-1.5">
                  <span className="font-mono text-xs font-bold text-primary bg-secondary-container px-2.5 py-1 rounded-lg">
                    {activeMembership.apartmentCode}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopyCode(activeMembership.apartmentCode)}
                    aria-label="Copy Apartment Code"
                    className="min-h-touch min-w-[44px] inline-flex items-center justify-center rounded-button text-fg-muted hover:text-fg hover:bg-surface-container-high transition-colors"
                    title="Copy Apartment Code"
                  >
                    {copiedCode ? <Check className="w-4 h-4 text-success" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between pb-3 border-b border-outline-variant">
                <span className="text-xs font-semibold text-fg-muted">Your Requested Flat</span>
                <span className="text-xs font-bold text-fg uppercase">{activeMembership.flatId}</span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-fg-muted">Role</span>
                <span className="text-xs font-bold capitalize text-fg">
                  {activeMembership.role === "owner" ? t("roleOwner") : t("roleTenant")}
                </span>
              </div>
            </div>

            {statusMessage && (
              <div className="mb-5">
                <StatusBanner variant="info" message={statusMessage} />
              </div>
            )}

            {/* Actions */}
            <div className="space-y-3">
              <Button
                type="button"
                variant="primary"
                size="lg"
                fullWidth
                loading={refreshing}
                leftIcon={<RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />}
                onClick={handleRefreshStatus}
              >
                {refreshing ? "Checking Status..." : t("refreshStatus")}
              </Button>

              <Button
                type="button"
                variant="outline"
                size="md"
                fullWidth
                leftIcon={<PlusCircle className="w-4 h-4 text-fg-muted" />}
                onClick={() => setForceNewMode(true)}
              >
                {t("joinAnother")}
              </Button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  // -------------------------------------------------------------
  // VIEW 2: Apartment Setup (Option A vs Option B)
  // -------------------------------------------------------------
  return (
    <div className="min-h-screen bg-background text-fg flex flex-col">
      <Navbar />

      <main className="flex-1 flex items-center justify-center p-4 py-12">
        <div className="w-full max-w-2xl bg-surface-container-lowest text-fg rounded-card shadow-sm p-6 sm:p-10 border border-outline-variant">
          <div className="text-center mb-8">
            <div className="inline-flex p-3.5 rounded-icon bg-secondary-container text-primary mb-3">
              <Building2 className="w-8 h-8" />
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-fg tracking-tight">
              {t("onboardingTitle")}
            </h1>
            <p className="text-xs sm:text-sm text-fg-muted mt-2 max-w-lg mx-auto">
              {t("onboardingSubtitle")}
            </p>
          </div>

          {errorMsg && (
            <div className="mb-6">
              <StatusBanner variant="error" message={errorMsg} />
            </div>
          )}

          {/* Option Switcher Tabs */}
          <div className="grid grid-cols-2 gap-2.5 p-1.5 bg-surface-container-low border border-outline-variant rounded-2xl mb-8">
            <button
              type="button"
              onClick={() => {
                setActiveTab("optionA");
                setErrorMsg("");
              }}
              className={`min-h-touch p-3.5 rounded-xl text-left transition-colors flex flex-col gap-1 ${
                activeTab === "optionA"
                  ? "bg-surface-container-lowest text-fg shadow-xs font-bold ring-1 ring-outline-variant"
                  : "text-fg-muted hover:text-fg font-medium"
              }`}
            >
              <div className="flex items-center gap-2">
                <Building2 className={`w-4 h-4 ${activeTab === "optionA" ? "text-primary" : "text-fg-muted"}`} />
                <span className="text-xs font-bold">{t("optionATitle")}</span>
              </div>
              <span className="text-[11px] text-fg-muted line-clamp-1">{t("optionASub")}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab("optionB");
                setErrorMsg("");
              }}
              className={`min-h-touch p-3.5 rounded-xl text-left transition-colors flex flex-col gap-1 ${
                activeTab === "optionB"
                  ? "bg-surface-container-lowest text-fg shadow-xs font-bold ring-1 ring-outline-variant"
                  : "text-fg-muted hover:text-fg font-medium"
              }`}
            >
              <div className="flex items-center gap-2">
                <KeyRound className={`w-4 h-4 ${activeTab === "optionB" ? "text-primary" : "text-fg-muted"}`} />
                <span className="text-xs font-bold">{t("optionBTitle")}</span>
              </div>
              <span className="text-[11px] text-fg-muted line-clamp-1">{t("optionBSub")}</span>
            </button>
          </div>

          {/* Form Option A: Register New Apartment */}
          {activeTab === "optionA" && (
            <form onSubmit={handleRegisterBuilding} className="space-y-4">
              <FormField id="ob-building-name" label={t("buildingName")} required>
                <input
                  id="ob-building-name"
                  type="text"
                  required
                  value={buildingName}
                  onChange={(e) => setBuildingName(e.target.value)}
                  placeholder="e.g. Green View Residency"
                  className={oeInputClass}
                />
              </FormField>

              <FormField id="ob-building-address" label={t("buildingAddress")} required>
                <input
                  id="ob-building-address"
                  type="text"
                  required
                  value={buildingAddress}
                  onChange={(e) => setBuildingAddress(e.target.value)}
                  placeholder="e.g. House 14, Road 7, Dhanmondi, Dhaka"
                  className={oeInputClass}
                />
              </FormField>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <FormField id="ob-founding-flat" label="Your Flat Unit" required>
                  <input
                    id="ob-founding-flat"
                    type="text"
                    required
                    value={foundingFlatId}
                    onChange={(e) => setFoundingFlatId(e.target.value)}
                    placeholder="e.g. 4A or Office"
                    className={`${oeInputClass} uppercase font-bold`}
                  />
                </FormField>

                <FormField id="ob-threshold" label="Repair Threshold (BDT)">
                  <input
                    id="ob-threshold"
                    type="number"
                    value={majorRepairThreshold}
                    onChange={(e) => setMajorRepairThreshold(e.target.value)}
                    placeholder="2000"
                    className={`${oeInputClass} font-mono`}
                  />
                </FormField>

                <FormField id="ob-petty-cap" label="Petty Cash Cap (BDT)">
                  <input
                    id="ob-petty-cap"
                    type="number"
                    value={pettyCashCap}
                    onChange={(e) => setPettyCashCap(e.target.value)}
                    placeholder="500"
                    className={`${oeInputClass} font-mono`}
                  />
                </FormField>
              </div>

              <div className="p-4 bg-secondary-container/60 border border-outline-variant rounded-card flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-primary flex-shrink-0 mt-0.5" />
                <div className="text-xs text-fg">
                  <span className="font-bold">Founding Owner Status:</span> You will become the founding committee admin for this apartment. A unique <strong>Apartment Code (e.g. BSH-XXXX)</strong> will be generated for residents to join.
                </div>
              </div>

              <Button
                type="submit"
                variant="primary"
                size="lg"
                fullWidth
                loading={isSubmitting}
                rightIcon={<ArrowRight className="w-4 h-4" />}
              >
                {t("registerBuildingBtn")}
              </Button>
            </form>
          )}

          {/* Form Option B: Join Existing Apartment */}
          {activeTab === "optionB" && (
            <form onSubmit={handleJoinApartment} className="space-y-4">
              <FormField
                id="ob-apartment-code"
                label={t("enterApartmentCode")}
                required
                hint="Obtain this 7-character code from your Building Committee or Landlord."
              >
                <div className="relative">
                  <input
                    id="ob-apartment-code"
                    type="text"
                    required
                    value={apartmentCodeInput}
                    onChange={(e) => setApartmentCodeInput(e.target.value.toUpperCase())}
                    placeholder="e.g. BSH-4821"
                    className={`${oeInputClass} pl-10 font-mono uppercase font-bold tracking-widest text-primary`}
                  />
                  <KeyRound className="w-4 h-4 text-fg-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                </div>
              </FormField>

              <div>
                <span className="block text-xs font-semibold text-fg mb-1.5">
                  Your Role in this Apartment <span className="text-danger">*</span>
                </span>
                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setJoinRole("owner")}
                    className={`min-h-touch p-3 rounded-button border text-left transition-colors ${
                      joinRole === "owner"
                        ? "border-primary bg-primary/10 text-primary font-bold"
                        : "border-outline-variant hover:bg-surface-container-low text-fg"
                    }`}
                  >
                    <div className="font-bold">{t("roleOwner")}</div>
                    <div className="text-[11px] text-fg-muted mt-0.5">মালিকানা ইউনিট</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setJoinRole("tenant")}
                    className={`min-h-touch p-3 rounded-button border text-left transition-colors ${
                      joinRole === "tenant"
                        ? "border-primary bg-primary/10 text-primary font-bold"
                        : "border-outline-variant hover:bg-surface-container-low text-fg"
                    }`}
                  >
                    <div className="font-bold">{t("roleTenant")}</div>
                    <div className="text-[11px] text-fg-muted mt-0.5">ভাড়াটিয়া ইউনিট</div>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FormField id="ob-join-flat" label="Flat Unit ID (ফ্ল্যাট নম্বর)" required>
                  <input
                    id="ob-join-flat"
                    type="text"
                    required
                    value={joinFlatId}
                    onChange={(e) => setJoinFlatId(e.target.value)}
                    placeholder="e.g. Flat 5B"
                    className={`${oeInputClass} uppercase font-bold`}
                  />
                </FormField>

                {joinRole === "tenant" && (
                  <FormField id="ob-move-in" label="Move-In Date (ভাড়া শুরুর তারিখ)">
                    <input
                      id="ob-move-in"
                      type="date"
                      required
                      value={tenantMoveInDate}
                      onChange={(e) => setTenantMoveInDate(e.target.value)}
                      className={oeInputClass}
                    />
                  </FormField>
                )}
              </div>

              <div className="p-4 bg-warning/10 border border-warning/30 rounded-card flex items-start gap-3">
                <Clock className="w-5 h-5 text-warning flex-shrink-0 mt-0.5" />
                <div className="text-xs text-fg">
                  <span className="font-bold">Approval Gated:</span> Upon submitting, your join request will be queued for approval by the building committee. You can check status anytime on this screen.
                </div>
              </div>

              <Button
                type="submit"
                variant="primary"
                size="lg"
                fullWidth
                loading={isSubmitting}
                rightIcon={<ArrowRight className="w-4 h-4" />}
              >
                {t("submitJoinRequest")}
              </Button>
            </form>
          )}

          {/* If user is adding an additional building and has an approved one */}
          {activeMembership && activeMembership.status === "approved" && (
            <div className="mt-6 text-center pt-4 border-t border-outline-variant">
              <button
                type="button"
                onClick={() => router.push("/dashboard")}
                className="min-h-touch px-3 text-xs font-semibold text-primary hover:underline inline-flex items-center gap-1.5"
              >
                <Home className="w-4 h-4" />
                <span>Return to Active Apartment ({activeMembership.buildingName})</span>
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

export default function OnboardingPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background flex items-center justify-center text-fg">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      }
    >
      <OnboardingContent />
    </Suspense>
  );
}
