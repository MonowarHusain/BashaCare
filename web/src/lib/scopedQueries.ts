import {
  collection,
  Firestore,
  onSnapshot,
  query,
  QueryConstraint,
  QueryDocumentSnapshot,
  Unsubscribe,
  where,
} from "firebase/firestore";

/**
 * Normalizes assigned flat numbers to trimmed uppercase unique values.
 */
export function normalizeAssignedFlats(flats: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of flats) {
    const clean = String(raw || "").trim().toUpperCase();
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      out.push(clean);
    }
  }
  return out;
}

/**
 * Subscribes to `service_bills` using role-appropriate Firestore query filters:
 * - Managers/Admins read all bills for `buildingId`.
 * - Residents (`owner` / `tenant`) constrain queries to their assigned `flatNumber`s.
 */
export function subscribeScopedServiceBills(params: {
  db: Firestore;
  buildingId: string;
  isManagerOrAdmin: boolean;
  assignedFlats: readonly string[];
  onDocs: (docs: QueryDocumentSnapshot[]) => void;
  onError?: (error: Error) => void;
}): Unsubscribe {
  const { db, buildingId, isManagerOrAdmin, assignedFlats, onDocs, onError } = params;

  if (!buildingId) {
    onDocs([]);
    return () => {};
  }

  if (isManagerOrAdmin) {
    return onSnapshot(
      query(collection(db, "service_bills"), where("buildingId", "==", buildingId)),
      (snap) => onDocs(snap.docs),
      (err) => {
        onError?.(err);
        onDocs([]);
      }
    );
  }

  const normalized = normalizeAssignedFlats(assignedFlats);
  if (normalized.length === 0) {
    onDocs([]);
    return () => {};
  }

  const chunks: string[][] = [];
  for (let i = 0; i < normalized.length; i += 10) {
    chunks.push(normalized.slice(i, i + 10));
  }

  const docsByChunk = new Map<number, QueryDocumentSnapshot[]>();
  const emitMerged = () => {
    const merged = new Map<string, QueryDocumentSnapshot>();
    chunks.forEach((_, idx) => {
      const chunkDocs = docsByChunk.get(idx) || [];
      for (const d of chunkDocs) {
        merged.set(d.id, d);
      }
    });
    onDocs(Array.from(merged.values()));
  };

  const unsubs = chunks.map((chunk, idx) =>
    onSnapshot(
      query(
        collection(db, "service_bills"),
        where("buildingId", "==", buildingId),
        where("flatNumber", "in", chunk)
      ),
      (snap) => {
        docsByChunk.set(idx, snap.docs);
        emitMerged();
      },
      (err) => {
        onError?.(err);
        docsByChunk.set(idx, []);
        emitMerged();
      }
    )
  );

  return () => {
    for (const unsub of unsubs) unsub();
  };
}

/**
 * Subscribes to `tickets` using role-scoped Firestore queries:
 * - Managers/Admins query all tickets for `buildingId`.
 * - Owners query common-area tickets plus their assigned flats.
 * - Tenants query common-area tickets plus each assigned flat bounded by `createdAt >= moveInMs`.
 */
export function subscribeScopedTickets(params: {
  db: Firestore;
  buildingId: string;
  isManagerOrAdmin: boolean;
  isTenant: boolean;
  assignedFlats: readonly string[];
  membershipMoveInMs: number;
  tenantMoveInByFlat: Record<string, number>;
  onDocs: (docs: QueryDocumentSnapshot[]) => void;
  onError?: (error: Error) => void;
}): Unsubscribe {
  const {
    db,
    buildingId,
    isManagerOrAdmin,
    isTenant,
    assignedFlats,
    membershipMoveInMs,
    tenantMoveInByFlat,
    onDocs,
    onError,
  } = params;

  if (!buildingId) {
    onDocs([]);
    return () => {};
  }

  if (isManagerOrAdmin) {
    return onSnapshot(
      query(collection(db, "tickets"), where("buildingId", "==", buildingId)),
      (snap) => onDocs(snap.docs),
      (err) => {
        onError?.(err);
      }
    );
  }

  const normalized = normalizeAssignedFlats(assignedFlats);
  const queries: QueryConstraint[][] = [
    [where("buildingId", "==", buildingId), where("scope", "==", "common")],
    [where("buildingId", "==", buildingId), where("flatId", "==", "COMMON")],
  ];

  for (const flat of normalized) {
    if (isTenant) {
      const cutoff = Math.max(membershipMoveInMs || 0, tenantMoveInByFlat[flat] || 0);
      queries.push([
        where("buildingId", "==", buildingId),
        where("flatId", "==", flat),
        where("createdAt", ">=", cutoff),
      ]);
    } else {
      queries.push([where("buildingId", "==", buildingId), where("flatId", "==", flat)]);
    }
  }

  const docsBySlot = new Map<number, QueryDocumentSnapshot[]>();
  const emitMerged = () => {
    const merged = new Map<string, QueryDocumentSnapshot>();
    queries.forEach((_, idx) => {
      const slotDocs = docsBySlot.get(idx) || [];
      for (const d of slotDocs) {
        merged.set(d.id, d);
      }
    });
    onDocs(Array.from(merged.values()));
  };

  const unsubs = queries.map((constraints, idx) =>
    onSnapshot(
      query(collection(db, "tickets"), ...constraints),
      (snap) => {
        docsBySlot.set(idx, snap.docs);
        emitMerged();
      },
      (err) => {
        onError?.(err);
        docsBySlot.set(idx, []);
        emitMerged();
      }
    )
  );

  return () => {
    for (const unsub of unsubs) unsub();
  };
}
