"use client";

import React, { createContext, useContext, useEffect, useState, useMemo } from "react";
import { useRouter, usePathname } from "next/navigation";
import { User, onAuthStateChanged, signOut } from "firebase/auth";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { getAssignedFlats } from "@/lib/rbac";

export { getAssignedFlats };

export interface BuildingMembership {
  buildingId: string;
  apartmentCode: string;
  buildingName: string;
  role: "admin" | "manager" | "owner" | "tenant";
  flatId: string;
  flatIds?: string[];
  status: "pending" | "approved" | "rejected";
  isFoundingOwner: boolean;
  joinedAt: number;
  approvedAt?: number;
  tenantMoveInDate?: number;
}

export interface UserProfile {
  uid: string;
  username: string;
  email?: string;
  fullName: string;
  phone: string;
  authMethod?: "email" | "phone_otp";
  role?: "owner" | "tenant" | "manager" | "admin";
  flatId?: string;
  tenantMoveInDate?: string;
  emailVerified: boolean;
  mustChangePassword?: boolean;
  profileCompleted?: boolean;
  invitedBy?: string;
  activeBuildingId?: string | null;
  memberships?: Record<string, BuildingMembership>;
  createdAt: number;
  updatedAt: number;
}

interface AuthContextType {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  isEmailVerified: boolean;
  activeBuildingId: string;
  activeMembership: BuildingMembership | null;
  switchBuilding: (buildingId: string) => Promise<void>;
  refreshProfile: () => Promise<UserProfile | null>;
  reloadUser: () => Promise<boolean>;
  logout: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextType>({
  user: null,
  profile: null,
  loading: true,
  isEmailVerified: false,
  activeBuildingId: "",
  activeMembership: null,
  switchBuilding: async () => {},
  refreshProfile: async () => null,
  reloadUser: async () => false,
  logout: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const fetchProfile = async (uid: string): Promise<UserProfile | null> => {
    try {
      const docRef = doc(db, "users", uid);
      const snapshot = await getDoc(docRef);
      if (snapshot.exists()) {
        const data = snapshot.data() as UserProfile;

        if (data.memberships) {
          const normalizedMemberships: Record<string, BuildingMembership> = {};
          for (const [bId, mem] of Object.entries(data.memberships)) {
            const assignedFlats = getAssignedFlats(mem);
            normalizedMemberships[bId] = {
              ...mem,
              buildingId: mem.buildingId || bId,
              buildingName: mem.buildingName || bId,
              apartmentCode: mem.apartmentCode || "",
              flatIds: assignedFlats.length > 0 ? assignedFlats : mem.flatIds,
            };
          }
          data.memberships = normalizedMemberships;
        }
        data.mustChangePassword = Boolean(data.mustChangePassword);
        data.profileCompleted = data.profileCompleted !== false;

        // Resolve activeBuildingId: use users/{uid}.activeBuildingId if non-blank,
        // otherwise fall back to the first membership with status === "approved"
        // (or first membership if none approved yet).
        const membershipsObj = data.memberships || {};
        const trimmedActiveId =
          typeof data.activeBuildingId === "string" ? data.activeBuildingId.trim() : "";

        if (!trimmedActiveId && Object.keys(membershipsObj).length > 0) {
          const approvedEntry = Object.entries(membershipsObj).find(
            ([, mem]) => mem?.status === "approved"
          );
          const fallbackId = approvedEntry
            ? approvedEntry[0]
            : Object.keys(membershipsObj)[0];
          data.activeBuildingId = fallbackId;
          try {
            await updateDoc(docRef, { activeBuildingId: fallbackId });
          } catch {
            // non-fatal
          }
        } else if (trimmedActiveId) {
          data.activeBuildingId = trimmedActiveId;
        }

        // Hydrate buildingName & apartmentCode if membership came from Android without those fields
        if (
          data.activeBuildingId &&
          data.memberships &&
          data.memberships[data.activeBuildingId] &&
          (!data.memberships[data.activeBuildingId].apartmentCode ||
            data.memberships[data.activeBuildingId].buildingName === data.activeBuildingId)
        ) {
          try {
            const bSnap = await getDoc(doc(db, "buildings", data.activeBuildingId));
            if (bSnap.exists()) {
              const bData = bSnap.data();
              const existing = data.memberships[data.activeBuildingId];
              data.memberships[data.activeBuildingId] = {
                ...existing,
                buildingName: (bData.name as string) || existing.buildingName,
                apartmentCode: (bData.apartmentCode as string) || existing.apartmentCode,
              };
            }
          } catch {
            // non-fatal
          }
        }

        // Sync legacy role & flatId with active membership if available
        if (data.activeBuildingId && data.memberships && data.memberships[data.activeBuildingId]) {
          const active = data.memberships[data.activeBuildingId];
          data.role = active.role;
          data.flatId = active.flatId;
        }

        setProfile(data);
        return data;
      } else {
        setProfile(null);
        return null;
      }
    } catch (err) {
      console.warn("Could not fetch user profile from Firestore:", err);
      setProfile(null);
      return null;
    }
  };

  const refreshProfile = async (): Promise<UserProfile | null> => {
    const targetUid = auth.currentUser?.uid || user?.uid;
    if (targetUid) {
      return await fetchProfile(targetUid);
    }
    return null;
  };

  const switchBuilding = async (buildingId: string) => {
    if (!user) return;
    try {
      await updateDoc(doc(db, "users", user.uid), {
        activeBuildingId: buildingId,
        updatedAt: Date.now(),
      });
      await fetchProfile(user.uid);
    } catch (err) {
      console.error("Failed to switch active building:", err);
    }
  };

  const reloadUser = async (): Promise<boolean> => {
    if (!auth.currentUser) return false;
    await auth.currentUser.reload();
    const updated = auth.currentUser;
    setUser(updated);

    if (
      (updated.emailVerified || updated.email?.toLowerCase().endsWith("@bashacare.demo")) &&
      updated.uid
    ) {
      try {
        await updateDoc(doc(db, "users", updated.uid), {
          emailVerified: true,
          updatedAt: Date.now(),
        });
        await fetchProfile(updated.uid);
      } catch (e) {
        console.warn("Could not update emailVerified flag in Firestore:", e);
      }
      return true;
    }
    return updated.emailVerified;
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        await fetchProfile(currentUser.uid);
      } else {
        setProfile(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const logout = async () => {
    await signOut(auth);
    setUser(null);
    setProfile(null);
  };

  const isDemoEmail = Boolean(user?.email?.toLowerCase().endsWith("@bashacare.demo"));
  const isPhoneOtpUser = Boolean(
    profile?.authMethod === "phone_otp" || (user?.phoneNumber && !user?.email)
  );
  const isEmailVerified = Boolean(
    user?.emailVerified || profile?.emailVerified || isDemoEmail || isPhoneOtpUser
  );

  // Enforce forced first-login password change & profile completion across all routes
  useEffect(() => {
    if (
      !loading &&
      user &&
      isEmailVerified &&
      profile?.mustChangePassword === true &&
      pathname !== "/complete-profile"
    ) {
      router.replace("/complete-profile");
    }
  }, [loading, user, isEmailVerified, profile?.mustChangePassword, pathname, router]);

  // Derive active membership
  const activeMembership = useMemo<BuildingMembership | null>(() => {
    if (!profile?.memberships) {
      // If legacy profile has role & flatId, synthesize a default membership
      if (profile?.role) {
        return {
          buildingId: "DEFAULT",
          apartmentCode: "BSH-COMMUNITY",
          buildingName: "BashaCare Community",
          role: profile.role,
          flatId: profile.flatId || "OFFICE",
          status: "approved",
          isFoundingOwner: profile.role === "admin",
          joinedAt: profile.createdAt || Date.now(),
          approvedAt: profile.createdAt || Date.now(),
        };
      }
      return null;
    }

    const trimmedActiveId =
      typeof profile.activeBuildingId === "string" ? profile.activeBuildingId.trim() : "";

    if (trimmedActiveId && profile.memberships[trimmedActiveId]) {
      const mem = profile.memberships[trimmedActiveId];
      return { ...mem, buildingId: mem.buildingId || trimmedActiveId };
    }

    const approvedEntry = Object.entries(profile.memberships).find(
      ([, mem]) => mem?.status === "approved"
    );
    if (approvedEntry) {
      const [bId, mem] = approvedEntry;
      return { ...mem, buildingId: mem.buildingId || bId };
    }

    const firstKey = Object.keys(profile.memberships)[0];
    if (firstKey) {
      const mem = profile.memberships[firstKey];
      return { ...mem, buildingId: mem.buildingId || firstKey };
    }
    return null;
  }, [profile]);

  const activeBuildingId = activeMembership?.buildingId || "";

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        isEmailVerified,
        activeBuildingId,
        activeMembership,
        switchBuilding,
        refreshProfile,
        reloadUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
