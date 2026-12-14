"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  useCallback,
} from "react";
import { collection, doc, onSnapshot, query, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth, getAssignedFlats } from "@/context/AuthContext";
import { getRoleFlags } from "@/lib/rbac";
import { subscribeScopedTickets } from "@/lib/scopedQueries";
import {
  AdjustmentNoteRecord,
  filterTicketsForTenantPrivacy,
  mapFirestoreTicket,
  TicketRecord,
  toMillis,
} from "@/lib/exportUtils";

export interface NoticeRecord {
  id: string;
  buildingId: string;
  title: string;
  body: string;
  priority?: "normal" | "urgent";
  category?: string;
  createdBy: string;
  createdAt: number;
}

interface WorkspaceDataContextType {
  rawTickets: TicketRecord[];
  visibleTickets: TicketRecord[];
  notices: NoticeRecord[];
  adjustments: AdjustmentNoteRecord[];
  pendingRequestsCount: number;
  unreadNoticesCount: number;
  seenNoticeIds: Set<string>;
  markNoticesRead: (ids?: string[]) => void;
  toggleNoticeRead: (id: string) => void;
  tenantMoveInMs: number;
  tenantMoveInByFlat: Record<string, number>;
  dataLoading: boolean;
  queryError: string | null;
  selectedTicketId: string | null;
  selectedTicket: TicketRecord | null;
  openTicketDrawer: (ticketId: string) => void;
  closeTicketDrawer: () => void;
  createModalOpen: boolean;
  openCreateTicketModal: () => void;
  closeCreateTicketModal: () => void;
}

export const WorkspaceDataContext = createContext<WorkspaceDataContextType>({
  rawTickets: [],
  visibleTickets: [],
  notices: [],
  adjustments: [],
  pendingRequestsCount: 0,
  unreadNoticesCount: 0,
  seenNoticeIds: new Set<string>(),
  markNoticesRead: () => {},
  toggleNoticeRead: () => {},
  tenantMoveInMs: 0,
  tenantMoveInByFlat: {},
  dataLoading: false,
  queryError: null,
  selectedTicketId: null,
  selectedTicket: null,
  openTicketDrawer: () => {},
  closeTicketDrawer: () => {},
  createModalOpen: false,
  openCreateTicketModal: () => {},
  closeCreateTicketModal: () => {},
});

export function WorkspaceDataProvider({ children }: { children: React.ReactNode }) {
  const { user, profile, activeBuildingId, activeMembership, isEmailVerified } = useAuth();

  const [rawTickets, setRawTickets] = useState<TicketRecord[]>([]);
  const [notices, setNotices] = useState<NoticeRecord[]>([]);
  const [adjustments, setAdjustments] = useState<AdjustmentNoteRecord[]>([]);
  const [pendingJrUids, setPendingJrUids] = useState<Set<string>>(new Set());
  const [pendingUserUids, setPendingUserUids] = useState<Set<string>>(new Set());
  const [tenantMoveInByFlat, setTenantMoveInByFlat] = useState<Record<string, number>>({});
  const [seenNoticeIds, setSeenNoticeIds] = useState<Set<string>>(new Set());
  const [dataLoading, setDataLoading] = useState<boolean>(true);
  const [queryError, setQueryError] = useState<string | null>(null);

  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [createModalOpen, setCreateModalOpen] = useState<boolean>(false);

  const {
    normalizedRole: activeRole,
    isTenant,
    isManagerOrAdmin,
  } = getRoleFlags(
    activeMembership?.role || profile?.role,
    activeMembership?.isFoundingOwner
  );

  const assignedFlats = useMemo(
    () =>
      getAssignedFlats(
        activeMembership || (profile?.flatId ? { flatId: profile.flatId } : null)
      ),
    [activeMembership, profile?.flatId]
  );

  const isWorkspaceReady = Boolean(
    user &&
      isEmailVerified &&
      !profile?.mustChangePassword &&
      activeBuildingId &&
      activeMembership?.status === "approved"
  );

  // Load seen notice IDs from localStorage
  useEffect(() => {
    if (!user?.uid || !activeBuildingId) {
      setSeenNoticeIds(new Set());
      return;
    }
    try {
      const raw = localStorage.getItem(`bashacare_seen_notices_${user.uid}_${activeBuildingId}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setSeenNoticeIds(new Set(parsed.map(String)));
          return;
        }
      }
    } catch {
      // ignore
    }
    setSeenNoticeIds(new Set());
  }, [user?.uid, activeBuildingId]);

  const markNoticesRead = useCallback(
    (ids?: string[]) => {
      if (!user?.uid || !activeBuildingId) return;
      const targetIds = ids && ids.length > 0 ? ids : notices.map((n) => n.id);
      if (targetIds.length === 0) return;
      setSeenNoticeIds((prev) => {
        const next = new Set(prev);
        let changed = false;
        for (const id of targetIds) {
          if (!next.has(id)) {
            next.add(id);
            changed = true;
          }
        }
        if (changed) {
          try {
            localStorage.setItem(
              `bashacare_seen_notices_${user.uid}_${activeBuildingId}`,
              JSON.stringify(Array.from(next))
            );
          } catch {
            // ignore
          }
        }
        return changed ? next : prev;
      });
    },
    [user?.uid, activeBuildingId, notices]
  );

  const toggleNoticeRead = useCallback(
    (id: string) => {
      if (!user?.uid || !activeBuildingId || !id) return;
      setSeenNoticeIds((prev) => {
        const next = new Set(prev);
        if (next.has(id)) {
          next.delete(id);
        } else {
          next.add(id);
        }
        try {
          localStorage.setItem(
            `bashacare_seen_notices_${user.uid}_${activeBuildingId}`,
            JSON.stringify(Array.from(next))
          );
        } catch {
          // ignore
        }
        return next;
      });
    },
    [user?.uid, activeBuildingId]
  );

  // Live Firestore subscriptions for notices, adjustments, pending members
  useEffect(() => {
    if (!isWorkspaceReady || !activeBuildingId) {
      setNotices([]);
      setAdjustments([]);
      setPendingJrUids(new Set());
      setPendingUserUids(new Set());
      return;
    }

    setQueryError(null);

    const noticesQuery = query(
      collection(db, "notices"),
      where("buildingId", "==", activeBuildingId)
    );
    const unsubNotices = onSnapshot(
      noticesQuery,
      (snapshot) => {
        const list: NoticeRecord[] = [];
        snapshot.forEach((d) => {
          const data = d.data();
          list.push({
            id: d.id,
            buildingId: (data.buildingId as string) || activeBuildingId,
            title: (data.title as string) || "Building Notice",
            body:
              (data.body as string) ||
              (data.message as string) ||
              (data.content as string) ||
              "",
            priority: data.priority === "urgent" ? "urgent" : "normal",
            category: (data.category as string) || "General",
            createdBy: (data.createdBy as string) || "",
            createdAt: toMillis(data.createdAt) || Date.now(),
          });
        });
        list.sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
        setNotices(list);
      },
      (err) => {
        console.error("Workspace notices subscription error:", err);
      }
    );

    const adjQuery = query(
      collection(db, "adjustment_notes"),
      where("buildingId", "==", activeBuildingId)
    );
    const unsubAdj = onSnapshot(
      adjQuery,
      (snapshot) => {
        const list: AdjustmentNoteRecord[] = [];
        snapshot.forEach((d) => {
          const data = d.data();
          list.push({
            id: d.id,
            buildingId: data.buildingId,
            ticketId: data.ticketId,
            amount: Number(data.amount) || 0,
            type: data.type || "credit",
            reason: data.reason || "",
            authorizedBy: data.authorizedBy || "Treasurer",
            createdAt: toMillis(data.createdAt) || Date.now(),
          });
        });
        list.sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
        setAdjustments(list);
      },
      (err) => {
        console.error("Workspace adjustment_notes subscription error:", err);
      }
    );

    let unsubJr: (() => void) | undefined;
    let unsubUsersPending: (() => void) | undefined;

    if (isManagerOrAdmin) {
      const jrQuery = query(
        collection(db, "join_requests"),
        where("buildingId", "==", activeBuildingId)
      );
      unsubJr = onSnapshot(
        jrQuery,
        (snap) => {
          const uids = new Set<string>();
          snap.forEach((d) => {
            const data = d.data();
            if (((data.status as string) || "pending") === "pending" && data.uid) {
              uids.add(String(data.uid));
            }
          });
          setPendingJrUids(uids);
        },
        () => {}
      );

      const userPendingQuery = query(
        collection(db, "users"),
        where(`memberships.${activeBuildingId}.status`, "==", "pending")
      );
      unsubUsersPending = onSnapshot(
        userPendingQuery,
        (snap) => {
          const uids = new Set<string>();
          snap.forEach((d) => uids.add(d.id));
          setPendingUserUids(uids);
        },
        () => {}
      );
    } else {
      setPendingJrUids(new Set());
      setPendingUserUids(new Set());
    }

    return () => {
      unsubNotices();
      unsubAdj();
      unsubJr?.();
      unsubUsersPending?.();
    };
  }, [isWorkspaceReady, activeBuildingId, isManagerOrAdmin]);

  // Tenant move-in privacy listeners on flats/{buildingId}_{flatId}
  useEffect(() => {
    if (!isWorkspaceReady || !isTenant || !activeBuildingId || assignedFlats.length === 0) {
      setTenantMoveInByFlat({});
      return;
    }

    const fallbackMoveMs = Math.max(
      Number(activeMembership?.tenantMoveInDate) || 0,
      toMillis(profile?.tenantMoveInDate)
    );
    const unsubs = assignedFlats.map((flat) =>
      onSnapshot(
        doc(db, "flats", `${activeBuildingId}_${flat}`),
        (snap) => {
          const moveMs = snap.exists()
            ? Math.max(
                toMillis(snap.data().tenantMoveInDate || profile?.tenantMoveInDate),
                fallbackMoveMs
              )
            : fallbackMoveMs;
          setTenantMoveInByFlat((prev) => ({ ...prev, [flat]: moveMs }));
        },
        () => {
          setTenantMoveInByFlat((prev) => ({ ...prev, [flat]: fallbackMoveMs }));
        }
      )
    );

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [
    isWorkspaceReady,
    isTenant,
    activeBuildingId,
    assignedFlats,
    activeMembership?.tenantMoveInDate,
    profile?.tenantMoveInDate,
  ]);

  const tenantCutoffsResolved =
    !isTenant ||
    assignedFlats.length === 0 ||
    assignedFlats.every((flat) => flat in tenantMoveInByFlat);

  // Role-scoped Firestore tickets subscription
  useEffect(() => {
    if (!isWorkspaceReady || !activeBuildingId) {
      setRawTickets([]);
      setDataLoading(false);
      return;
    }
    if (!tenantCutoffsResolved) {
      setDataLoading(true);
      return;
    }

    setDataLoading(true);
    const membershipMoveInMs = Math.max(
      Number(activeMembership?.tenantMoveInDate) || 0,
      toMillis(profile?.tenantMoveInDate)
    );

    const unsubTickets = subscribeScopedTickets({
      db,
      buildingId: activeBuildingId,
      isManagerOrAdmin,
      isTenant,
      assignedFlats,
      membershipMoveInMs,
      tenantMoveInByFlat,
      onDocs: (docs) => {
        const list: TicketRecord[] = [];
        docs.forEach((d) => {
          list.push(mapFirestoreTicket(d.id, d.data()));
        });
        list.sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
        setRawTickets(list);
        setDataLoading(false);
      },
      onError: (err) => {
        console.error("Workspace tickets subscription error:", err);
        setQueryError((prev) =>
          prev ? `${prev} | Tickets: ${err.message}` : `Failed to load tickets: ${err.message}`
        );
        setDataLoading(false);
      },
    });

    return () => {
      unsubTickets();
    };
  }, [
    isWorkspaceReady,
    activeBuildingId,
    isManagerOrAdmin,
    isTenant,
    assignedFlats,
    tenantCutoffsResolved,
    tenantMoveInByFlat,
    activeMembership?.tenantMoveInDate,
    profile?.tenantMoveInDate,
  ]);

  const tenantMoveInMs = useMemo(() => {
    const vals = Object.values(tenantMoveInByFlat).filter((v) => v > 0);
    return vals.length > 0 ? Math.min(...vals) : 0;
  }, [tenantMoveInByFlat]);

  const visibleTickets = useMemo(
    () =>
      filterTicketsForTenantPrivacy(
        rawTickets,
        activeRole,
        assignedFlats,
        tenantMoveInByFlat,
        activeMembership?.isFoundingOwner
      ),
    [rawTickets, activeRole, assignedFlats, tenantMoveInByFlat, activeMembership?.isFoundingOwner]
  );

  const pendingRequestsCount = useMemo(() => {
    const combined = new Set<string>();
    pendingJrUids.forEach((u) => combined.add(u));
    pendingUserUids.forEach((u) => combined.add(u));
    return combined.size;
  }, [pendingJrUids, pendingUserUids]);

  const unreadNoticesCount = useMemo(
    () => notices.filter((n) => !seenNoticeIds.has(n.id)).length,
    [notices, seenNoticeIds]
  );

  const selectedTicket = useMemo(
    () =>
      selectedTicketId
        ? visibleTickets.find((t) => t.id === selectedTicketId) || null
        : null,
    [visibleTickets, selectedTicketId]
  );

  const openTicketDrawer = useCallback((ticketId: string) => {
    setSelectedTicketId(ticketId);
  }, []);

  const closeTicketDrawer = useCallback(() => {
    setSelectedTicketId(null);
  }, []);

  const openCreateTicketModal = useCallback(() => {
    setCreateModalOpen(true);
  }, []);

  const closeCreateTicketModal = useCallback(() => {
    setCreateModalOpen(false);
  }, []);

  return (
    <WorkspaceDataContext.Provider
      value={{
        rawTickets,
        visibleTickets,
        notices,
        adjustments,
        pendingRequestsCount,
        unreadNoticesCount,
        seenNoticeIds,
        markNoticesRead,
        toggleNoticeRead,
        tenantMoveInMs,
        tenantMoveInByFlat,
        dataLoading,
        queryError,
        selectedTicketId,
        selectedTicket,
        openTicketDrawer,
        closeTicketDrawer,
        createModalOpen,
        openCreateTicketModal,
        closeCreateTicketModal,
      }}
    >
      {children}
    </WorkspaceDataContext.Provider>
  );
}

export const useWorkspaceData = () => useContext(WorkspaceDataContext);
