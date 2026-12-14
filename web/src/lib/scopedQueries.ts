import {
  collection,
  Firestore,
  onSnapshot,
  query,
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
