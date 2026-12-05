import { doc, Firestore, getDoc, setDoc, updateDoc } from "firebase/firestore";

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
 * individually with resilient per-item try/catch so partial failures never
 * silently abort the entire seed run.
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

  // Nov 1, 2026 00:00:00 Asia/Dhaka (UTC+06:00) — tenant move-in privacy boundary
  const nov1MoveInMs = new Date("2026-11-01T00:00:00+06:00").getTime();
  // Oct 15, 2026 11:30:00 Asia/Dhaka (UTC+06:00) — historical pre-move-in ticket date
  const oct15CreatedMs = new Date("2026-10-15T11:30:00+06:00").getTime();
  const oct15CompletedMs = new Date("2026-10-15T16:45:00+06:00").getTime();

  const recordError = (target: string, err: unknown) => {
    const parsed = formatFirebaseError(err);
    console.error(`[Seed Demo Data] Failed writing ${target}:`, err);
    errors.push({ target, code: parsed.code, message: parsed.message });
  };

  // 1. Sample Flats (flats/{buildingId}_{flatId})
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

  // 2. Sample Maintenance Tickets (6 tickets covering all 6 statuses and edge cases)
  const sampleTickets = [
    // (1) open — Plumbing
    {
      key: "demo_t1",
      lockAfterCreate: false,
      data: {
        buildingId,
        flatId: "4A",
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
    // (2) awaiting_approval — 3,550 BDT inter-flat leak
    {
      key: "demo_t2",
      lockAfterCreate: false,
      data: {
        buildingId,
        flatId: "5B",
        title: "Master bathroom ceiling seepage from upper flat",
        description:
          "Inter-flat water seepage along the concealed riser shaft requiring joint grouting and elbow pipe replacement between 5B and 6B.",
        category: "Plumbing",
        scope: "flat",
        isInterFlat: true,
        preferredSlot: "12PM-5PM",
        status: "awaiting_approval",
        vendorName: "Kamal Uddin (Sanitary Mistri)",
        vendorPhone: "01714-332198",
        partsCost: 2150,
        laborCost: 1100,
        mozuriCost: 1100,
        pettyCashCost: 300,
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
    // (3) in_progress — 4,200 BDT common generator with isEmergencyOverride: true
    {
      key: "demo_t3",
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
    // (4) awaiting_verification — 1,750 BDT Electrical with completionOtp: "7314"
    {
      key: "demo_t4",
      lockAfterCreate: false,
      data: {
        buildingId,
        flatId: "6A",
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
    // (5) completed — isLocked: true, 700 BDT petty cash (created unlocked, then locked)
    {
      key: "demo_t5",
      lockAfterCreate: true,
      finalCompletedAt: now - 2 * 24 * 60 * 60 * 1000,
      data: {
        buildingId,
        flatId: "COMMON",
        title: "Main gate intercom bell & stair LED floodlight fix",
        description:
          "Replaced faulty security guard desk push-switch, dusk sensor, and 30W LED floodlight at the Dhanmondi driveway entrance.",
        category: "Electrical",
        scope: "common",
        isInterFlat: false,
        preferredSlot: "12PM-5PM",
        status: "in_progress",
        vendorName: "Sohel Electrical Hardware",
        vendorPhone: "01675-228834",
        partsCost: 300,
        laborCost: 200,
        mozuriCost: 200,
        pettyCashCost: 200,
        totalCost: 700,
        estimatedCost: 700,
        paidFrom: "petty_cash",
        chargedTo: "common_fund",
        isEmergencyOverride: false,
        emergencyReason: "",
        isLocked: false,
        completionOtp: "8520",
        createdBy: adminUid,
        createdAt: now - 3 * 24 * 60 * 60 * 1000,
        completedAt: null,
      },
    },
    // (6) Historical Oct 15, 2026 completed ticket for Flat 5B (before Nov 1, 2026 tenantMoveInDate)
    {
      key: "demo_t6",
      lockAfterCreate: true,
      finalCompletedAt: oct15CompletedMs,
      data: {
        buildingId,
        flatId: "5B",
        title: "Pre-tenancy balcony grill repaint & sliding lock service",
        description:
          "Historical owner maintenance completed prior to November tenant move-in: anti-rust red-oxide coat and balcony track rollers.",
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
    const docId = `${buildingId}_${ticket.key}`;
    const ticketRef = doc(db, "tickets", docId);
    try {
      const existingSnap = await getDoc(ticketRef);
      if (existingSnap.exists() && existingSnap.data()?.isLocked === true) {
        skippedLockedTickets++;
        ticketsWritten++;
        continue;
      }

      await setDoc(ticketRef, {
        id: docId,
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
      recordError(`tickets/${docId}`, err);
    }
  }

  // 3. Sample Notices (3 notices including 1 Bangla notice for lift servicing)
  const sampleNotices = [
    {
      key: "demo_n1",
      title: "জরুরি বিজ্ঞপ্তি: লিফট নিয়মিত সার্ভিসিং ও সেফটি চেক",
      body: "সকল সম্মানিত ফ্ল্যাট মালিক ও ভাড়াটিয়াদের অবগতির জন্য জানানো যাচ্ছে যে, আগামীকাল সকাল ১০:০০ টা থেকে দুপুর ১২:৩০ টা পর্যন্ত ভবনের প্রধান লিফটের মাসিক এএমসি (AMC) সার্ভিসিং ও ওয়েলিং কাজ চলবে। উক্ত সময়ে লিফট সাময়িকভাবে বন্ধ থাকবে।",
      createdAt: now - 3 * 60 * 60 * 1000,
    },
    {
      key: "demo_n2",
      title: "WASA Underground & Overhead Water Tank Cleaning",
      body: "Bi-annual chlorination and sediment cleaning of the underground reservoir and rooftop tanks is scheduled this Friday from 10:30 AM to 2:30 PM. Please store water in advance.",
      createdAt: now - 28 * 60 * 60 * 1000,
    },
    {
      key: "demo_n3",
      title: "Monthly Service Charge & Generator Fuel Audit",
      body: "Residents are kindly requested to settle monthly common maintenance dues by the 10th of the month. All diesel refills and petty cash vouchers are recorded transparently in BashaCare.",
      createdAt: now - 4 * 24 * 60 * 60 * 1000,
    },
  ];

  let noticesWritten = 0;
  for (const notice of sampleNotices) {
    const docId = `${buildingId}_${notice.key}`;
    try {
      await setDoc(doc(db, "notices", docId), {
        id: docId,
        buildingId,
        title: notice.title,
        body: notice.body,
        createdBy: adminUid,
        createdAt: notice.createdAt,
      });
      noticesWritten++;
    } catch (err) {
      recordError(`notices/${docId}`, err);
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
