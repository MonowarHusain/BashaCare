import {
  deleteDoc,
  doc,
  Firestore,
  getDoc,
  setDoc,
  updateDoc,
} from "firebase/firestore";

export interface SeedErrorItem {
  target: string;
  code: string;
  message: string;
}

export interface SeedDemoResult {
  flatsWritten: number;
  flatsTotal: number;
  ticketsWritten: number;
  ticketsTotal: number;
  noticesWritten: number;
  noticesTotal: number;
  skippedLockedTickets: number;
  errors: SeedErrorItem[];
}

export interface ClearDemoResult {
  deletedCount: number;
  totalTargets: number;
  skippedCount: number;
  errors: SeedErrorItem[];
}

function formatFirebaseError(err: unknown): { code: string; message: string } {
  if (err && typeof err === "object") {
    const maybeErr = err as { code?: unknown; message?: unknown };
    return {
      code: typeof maybeErr.code === "string" ? maybeErr.code : "unknown",
      message:
        typeof maybeErr.message === "string" ? maybeErr.message : String(err),
    };
  }
  return { code: "unknown", message: String(err) };
}

/**
 * Writes realistic Dhaka building demo records (3 flats, 6 tickets, 3 notices)
 * individually with resilient per-item try/catch using numeric epoch timestamps.
 */
export async function seedDhakaDemoData(
  db: Firestore,
  buildingId: string,
  adminUid: string
): Promise<SeedDemoResult> {
  if (!buildingId || !adminUid) {
    throw new Error("Both activeBuildingId and admin uid are required to seed demo data.");
  }

  const now = Date.now();
  const errors: SeedErrorItem[] = [];

  // Nov 1, 2026 UTC epoch ms — tenant move-in privacy boundary
  const nov1MoveInMs = 1761955200000;
  // Oct 15 historical pre-move-in epoch ms
  const oct15CreatedMs = 1760486400000;
  const oct15CompletedMs = oct15CreatedMs + 3 * 60 * 60 * 1000;

  const recordError = (target: string, err: unknown) => {
    const parsed = formatFirebaseError(err);
    console.error(`[Seed Demo Data] Failed writing ${target}:`, err);
    errors.push({ target, code: parsed.code, message: parsed.message });
  };

  // 1. Sample Flats (flats/{buildingId}_{flatNumber})
  const sampleFlats = [
    {
      id: `${buildingId}_4A`,
      docId: `${buildingId}_4A`,
      buildingId,
      flatId: "4A",
      flatNumber: "4A",
      ownerId: adminUid,
      ownerName: "Engr. Tariqul Islam",
      ownerPhone: "01711-348920",
      activeTenantId: "",
      tenantName: null,
      tenantPhone: null,
      tenantMoveInDate: 0,
      updatedAt: now,
    },
    {
      id: `${buildingId}_5B`,
      docId: `${buildingId}_5B`,
      buildingId,
      flatId: "5B",
      flatNumber: "5B",
      ownerId: "demo_owner_5b",
      ownerName: "Dr. Farhana Rahman",
      ownerPhone: "01819-552104",
      activeTenantId: "demo_tenant_5b",
      tenantName: "Tanvir Ahmed Chowdhury",
      tenantPhone: "01912-667431",
      tenantMoveInDate: nov1MoveInMs,
      updatedAt: now,
    },
    {
      id: `${buildingId}_6A`,
      docId: `${buildingId}_6A`,
      buildingId,
      flatId: "6A",
      flatNumber: "6A",
      ownerId: "demo_owner_6a",
      ownerName: "Mahmudul Hasan Khan",
      ownerPhone: "01715-883412",
      activeTenantId: "demo_tenant_6a",
      tenantName: "Sadia Afrin",
      tenantPhone: "01678-902315",
      tenantMoveInDate: 0,
      updatedAt: now,
    },
  ];

  let flatsWritten = 0;
  for (const flat of sampleFlats) {
    try {
      await setDoc(doc(db, "flats", flat.docId), flat, { merge: true });
      flatsWritten++;
    } catch (err) {
      recordError(`flats/${flat.docId}`, err);
    }
  }

  // 2. Sample Maintenance Tickets (tickets/demo_t1_${buildingId} .. demo_t6_${buildingId})
  const sampleTickets = [
    // (1) open — Plumbing, 5B
    {
      docId: `demo_t1_${buildingId}`,
      lockAfterCreate: false,
      data: {
        buildingId,
        flatId: "5B",
        title: "Kitchen sink P-trap & angle valve leakage",
        description:
          "Slow drip under the stainless-steel kitchen sink; cupboard base is getting damp after dishwashing.",
        category: "Plumbing",
        scope: "flat",
        isInterFlat: false,
        preferredSlot: "9AM-12PM",
        status: "open",
        vendorName: "",
        vendorPhone: "",
        partsCost: 0,
        laborCost: 0,
        mozuriCost: 0,
        pettyCashCost: 0,
        totalCost: 0,
        estimatedCost: 0,
        paidFrom: "petty_cash",
        chargedTo: "flat",
        isEmergencyOverride: false,
        emergencyReason: "",
        isLocked: false,
        completionOtp: "4821",
        createdBy: adminUid,
        createdAt: now - 2 * 60 * 60 * 1000,
        completedAt: null,
      },
    },
    // (2) awaiting_approval — 3,550 BDT inter-flat Civil, 5B
    {
      docId: `demo_t2_${buildingId}`,
      lockAfterCreate: false,
      data: {
        buildingId,
        flatId: "5B",
        title: "Master bathroom ceiling damp & plaster seepage repair",
        description:
          "Inter-flat ceiling concrete grouting, damp-proofing coat, and shaft plaster repair affecting Flat 5B below 6B.",
        category: "Civil",
        scope: "flat",
        isInterFlat: true,
        preferredSlot: "12PM-5PM",
        status: "awaiting_approval",
        vendorName: "Kamal Uddin (Civil Mistri)",
        vendorPhone: "01714-332198",
        partsCost: 2200,
        laborCost: 1100,
        mozuriCost: 1100,
        pettyCashCost: 250,
        totalCost: 3550,
        estimatedCost: 3550,
        paidFrom: "petty_cash",
        chargedTo: "flat",
        isEmergencyOverride: false,
        emergencyReason: "",
        isLocked: false,
        completionOtp: "5912",
        createdBy: adminUid,
        createdAt: now - 6 * 60 * 60 * 1000,
        completedAt: null,
      },
    },
    // (3) in_progress — 4,200 BDT Common generator with isEmergencyOverride: true
    {
      docId: `demo_t3_${buildingId}`,
      lockAfterCreate: false,
      data: {
        buildingId,
        flatId: "COMMON",
        title: "Basement standby generator AVR & relay replacement",
        description:
          "45 kVA Perkins diesel generator failed auto-transfer during DESCO outage; urgent AVR board and starter relay overhaul underway.",
        category: "Lift/Generator",
        scope: "common",
        isInterFlat: false,
        preferredSlot: "9AM-12PM",
        status: "in_progress",
        vendorName: "Nawabpur Electro-Diesel Works",
        vendorPhone: "01817-994421",
        partsCost: 2950,
        laborCost: 950,
        mozuriCost: 950,
        pettyCashCost: 300,
        totalCost: 4200,
        estimatedCost: 4200,
        paidFrom: "committee_fund",
        chargedTo: "common_fund",
        isEmergencyOverride: true,
        emergencyReason:
          "Building lift and submersible water pump lost backup power during peak load-shedding; immediate emergency override invoked.",
        isLocked: false,
        completionOtp: "6408",
        createdBy: adminUid,
        createdAt: now - 14 * 60 * 60 * 1000,
        completedAt: null,
      },
    },
    // (4) awaiting_verification — 1,750 BDT Electrical, 4A, completionOtp: "7314"
    {
      docId: `demo_t4_${buildingId}`,
      lockAfterCreate: false,
      data: {
        buildingId,
        flatId: "4A",
        title: "DB box 32A MCB breaker & AC line rewiring",
        description:
          "Replaced burnt Havells 32A MCB and upgraded charred 4.0 rm BRB cable for living room split AC circuit.",
        category: "Electrical",
        scope: "flat",
        isInterFlat: false,
        preferredSlot: "5PM-9PM",
        status: "awaiting_verification",
        vendorName: "Mizanur Rahman (Electrician)",
        vendorPhone: "01911-774512",
        partsCost: 1050,
        laborCost: 550,
        mozuriCost: 550,
        pettyCashCost: 150,
        totalCost: 1750,
        estimatedCost: 1750,
        paidFrom: "petty_cash",
        chargedTo: "flat",
        isEmergencyOverride: false,
        emergencyReason: "",
        isLocked: false,
        completionOtp: "7314",
        createdBy: adminUid,
        createdAt: now - 24 * 60 * 60 * 1000,
        completedAt: null,
      },
    },
    // (5) completed — 700 BDT Plumbing, 4A (create unlocked first, then updateDoc to locked)
    {
      docId: `demo_t5_${buildingId}`,
      lockAfterCreate: true,
      finalCompletedAt: now - 2 * 24 * 60 * 60 * 1000,
      data: {
        buildingId,
        flatId: "4A",
        title: "Washroom basin mixer & flexible hose replacement",
        description:
          "Replaced corroded SS braided inlet pipe and basin angle stop-cock for Flat 4A guest bath.",
        category: "Plumbing",
        scope: "flat",
        isInterFlat: false,
        preferredSlot: "12PM-5PM",
        status: "in_progress",
        vendorName: "Sohel Sanitary Store",
        vendorPhone: "01675-228834",
        partsCost: 350,
        laborCost: 200,
        mozuriCost: 200,
        pettyCashCost: 150,
        totalCost: 700,
        estimatedCost: 700,
        paidFrom: "petty_cash",
        chargedTo: "flat",
        isEmergencyOverride: false,
        emergencyReason: "",
        isLocked: false,
        completionOtp: "8520",
        createdBy: adminUid,
        createdAt: now - 3 * 24 * 60 * 60 * 1000,
        completedAt: null,
      },
    },
    // (6) Historical Oct 15 completed ticket — 1,500 BDT, 5B, createdAt: 1760486400000
    {
      docId: `demo_t6_${buildingId}`,
      lockAfterCreate: true,
      finalCompletedAt: oct15CompletedMs,
      data: {
        buildingId,
        flatId: "5B",
        title: "Pre-tenancy balcony grill repaint & sliding lock service",
        description:
          "Historical owner maintenance completed prior to tenant move-in: anti-rust red-oxide coat and balcony track rollers.",
        category: "Civil",
        scope: "flat",
        isInterFlat: false,
        preferredSlot: "9AM-12PM",
        status: "in_progress",
        vendorName: "Faruk Thai & Grill Mistri",
        vendorPhone: "01722-119904",
        partsCost: 750,
        laborCost: 600,
        mozuriCost: 600,
        pettyCashCost: 150,
        totalCost: 1500,
        estimatedCost: 1500,
        paidFrom: "committee_fund",
        chargedTo: "flat",
        isEmergencyOverride: false,
        emergencyReason: "",
        isLocked: false,
        completionOtp: "3190",
        createdBy: adminUid,
        createdAt: oct15CreatedMs,
        completedAt: null,
      },
    },
  ];

  let ticketsWritten = 0;
  let skippedLockedTickets = 0;

  for (const ticket of sampleTickets) {
    const ticketRef = doc(db, "tickets", ticket.docId);
    try {
      const existingSnap = await getDoc(ticketRef);
      if (existingSnap.exists() && existingSnap.data()?.isLocked === true) {
        skippedLockedTickets++;
        ticketsWritten++;
        continue;
      }

      await setDoc(ticketRef, {
        id: ticket.docId,
        ...ticket.data,
      });

      if (ticket.lockAfterCreate) {
        await updateDoc(ticketRef, {
          status: "completed",
          isLocked: true,
          completedAt: ticket.finalCompletedAt ?? Date.now(),
        });
      }

      ticketsWritten++;
    } catch (err) {
      recordError(`tickets/${ticket.docId}`, err);
    }
  }

  // 3. Sample Notices (notices/demo_n1_${buildingId} .. demo_n3_${buildingId})
  const sampleNotices = [
    {
      docId: `demo_n1_${buildingId}`,
      title: "WASA Underground & Overhead Water Tank Cleaning",
      body: "Bi-annual chlorination and sediment cleaning of the underground reservoir and rooftop tanks is scheduled this Friday from 10:30 AM to 2:30 PM. Please store water in advance.",
      createdAt: now - 2 * 60 * 60 * 1000,
    },
    {
      docId: `demo_n2_${buildingId}`,
      title: "লিফট সার্ভিসিং নোটিশ",
      body: "সকল সম্মানিত ফ্ল্যাট মালিক ও ভাড়াটিয়াদের অবগতির জন্য জানানো যাচ্ছে যে, আগামীকাল সকাল ১০:০০ টা থেকে দুপুর ১২:৩০ টা পর্যন্ত ভবনের প্রধান লিফটের মাসিক এএমসি (AMC) সার্ভিসিং ও সেফটি চেক করা হবে। উক্ত সময়ে লিফট সাময়িকভাবে বন্ধ থাকবে।",
      createdAt: now - 18 * 60 * 60 * 1000,
    },
    {
      docId: `demo_n3_${buildingId}`,
      title: "December Service Charge & Generator Fuel Reminder",
      body: "Residents are kindly requested to clear December monthly common maintenance dues by the 10th of the month. All diesel refills and petty cash bills are audited in BashaCare.",
      createdAt: now - 3 * 24 * 60 * 60 * 1000,
    },
  ];

  let noticesWritten = 0;
  for (const notice of sampleNotices) {
    try {
      await setDoc(doc(db, "notices", notice.docId), {
        id: notice.docId,
        buildingId,
        title: notice.title,
        body: notice.body,
        createdBy: adminUid,
        createdAt: notice.createdAt,
      });
      noticesWritten++;
    } catch (err) {
      recordError(`notices/${notice.docId}`, err);
    }
  }

  return {
    flatsWritten,
    flatsTotal: sampleFlats.length,
    ticketsWritten,
    ticketsTotal: sampleTickets.length,
    noticesWritten,
    noticesTotal: sampleNotices.length,
    skippedLockedTickets,
    errors,
  };
}

/**
 * Deletes deterministic demo_*_${buildingId} documents (tickets and notices),
 * gracefully skipping any locked tickets or rule-blocked deletes.
 */
export async function clearDhakaDemoData(
  db: Firestore,
  buildingId: string
): Promise<ClearDemoResult> {
  if (!buildingId) {
    throw new Error("activeBuildingId is required to clear demo data.");
  }

  const ticketIds = [
    `demo_t1_${buildingId}`,
    `demo_t2_${buildingId}`,
    `demo_t3_${buildingId}`,
    `demo_t4_${buildingId}`,
    `demo_t5_${buildingId}`,
    `demo_t6_${buildingId}`,
  ];
  const noticeIds = [
    `demo_n1_${buildingId}`,
    `demo_n2_${buildingId}`,
    `demo_n3_${buildingId}`,
  ];

  let deletedCount = 0;
  let skippedCount = 0;
  const errors: SeedErrorItem[] = [];

  for (const id of ticketIds) {
    const ref = doc(db, "tickets", id);
    try {
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        continue;
      }
      if (snap.data()?.isLocked === true) {
        skippedCount++;
        continue;
      }
      await deleteDoc(ref);
      deletedCount++;
    } catch (err) {
      const parsed = formatFirebaseError(err);
      skippedCount++;
      errors.push({
        target: `tickets/${id}`,
        code: parsed.code,
        message: parsed.message,
      });
    }
  }

  for (const id of noticeIds) {
    const ref = doc(db, "notices", id);
    try {
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        continue;
      }
      await deleteDoc(ref);
      deletedCount++;
    } catch (err) {
      const parsed = formatFirebaseError(err);
      skippedCount++;
      errors.push({
        target: `notices/${id}`,
        code: parsed.code,
        message: parsed.message,
      });
    }
  }

  return {
    deletedCount,
    totalTargets: ticketIds.length + noticeIds.length,
    skippedCount,
    errors,
  };
}
