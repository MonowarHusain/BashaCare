import { deleteApp, initializeApp } from "firebase/app";
import {
  createUserWithEmailAndPassword,
  getAuth,
  inMemoryPersistence,
  setPersistence,
  signInWithEmailAndPassword,
  signOut,
} from "firebase/auth";
import {
  deleteDoc,
  doc,
  Firestore,
  getDoc,
  getFirestore,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import { firebaseConfig } from "@/lib/firebase";
import {
  BuildingExpense,
  computeServiceBillTotal,
  MaintenanceSchedule,
  ServiceBill,
} from "@/types/accounting";

export const DEMO_PASSWORD = "BashaCare@2026";

export interface DemoUserSpec {
  username: string;
  email: string;
  fullName: string;
  phone: string;
  role: "manager" | "owner" | "tenant";
  flatId: string;
  status: "approved" | "pending";
}

export const DEMO_USERS: DemoUserSpec[] = [
  {
    username: "rafiq_mgr",
    email: "rafiq.mgr@bashacare.demo",
    fullName: "Rafiqul Alam",
    phone: "01711-100201",
    role: "manager",
    flatId: "Office",
    status: "approved",
  },
  {
    username: "kamrul_2a",
    email: "kamrul.2a@bashacare.demo",
    fullName: "Kamrul Hasan",
    phone: "01712-304050",
    role: "owner",
    flatId: "2A",
    status: "approved",
  },
  {
    username: "salma_3b",
    email: "salma.3b@bashacare.demo",
    fullName: "Salma Begum",
    phone: "01817-556677",
    role: "owner",
    flatId: "3B",
    status: "approved",
  },
  {
    username: "nusrat_5b",
    email: "nusrat.5b@bashacare.demo",
    fullName: "Nusrat Jahan",
    phone: "01715-889900",
    role: "owner",
    flatId: "5B",
    status: "approved",
  },
  {
    username: "tanvir_5b",
    email: "tanvir.5b@bashacare.demo",
    fullName: "Tanvir Ahmed",
    phone: "01911-223344",
    role: "tenant",
    flatId: "5B",
    status: "approved",
  },
  {
    username: "farhana_6a",
    email: "farhana.6a@bashacare.demo",
    fullName: "Farhana Rahman",
    phone: "01670-445566",
    role: "tenant",
    flatId: "6A",
    status: "approved",
  },
  {
    username: "mahmud_6a",
    email: "mahmud.6a@bashacare.demo",
    fullName: "Mahmudul Haque",
    phone: "01718-778899",
    role: "owner",
    flatId: "6A",
    status: "pending",
  },
  {
    username: "sajjad_7b",
    email: "sajjad.7b@bashacare.demo",
    fullName: "Sajjad Hossain",
    phone: "01819-332211",
    role: "tenant",
    flatId: "7B",
    status: "pending",
  },
];

export interface SeedErrorItem {
  target: string;
  code: string;
  message: string;
}

export interface SeedDemoProgress {
  usersWritten: number;
  usersTotal: number;
  flatsWritten: number;
  flatsTotal: number;
  ticketsWritten: number;
  ticketsTotal: number;
  noticesWritten: number;
  noticesTotal: number;
  skippedLockedTickets: number;
}

export interface SeedDemoResult extends SeedDemoProgress {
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
 * Seeds 8 real Firebase Auth users (via an isolated secondary Firebase app),
 * 8 flats, 14 realistic Dhaka tickets across all statuses, and 6 bilingual notices.
 */
export async function seedDhakaDemoData(
  db: Firestore,
  buildingId: string,
  adminUid: string,
  meta?: {
    buildingName?: string;
    apartmentCode?: string;
    onProgress?: (progress: SeedDemoProgress) => void;
  }
): Promise<SeedDemoResult> {
  if (!buildingId || !adminUid) {
    throw new Error("Both activeBuildingId and admin uid are required to seed demo data.");
  }

  const now = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;
  const hourMs = 60 * 60 * 1000;
  const errors: SeedErrorItem[] = [];

  const nov1MoveInMs = 1761955200000;
  const sep15MoveInMs = 1757894400000;
  const oct15CreatedMs = 1760486400000;
  const oct15CompletedMs = oct15CreatedMs + 3 * hourMs;

  const progress: SeedDemoProgress = {
    usersWritten: 0,
    usersTotal: DEMO_USERS.length,
    flatsWritten: 0,
    flatsTotal: 8,
    ticketsWritten: 0,
    ticketsTotal: 14,
    noticesWritten: 0,
    noticesTotal: 6,
    skippedLockedTickets: 0,
  };

  const emitProgress = () => {
    meta?.onProgress?.({ ...progress });
  };
  emitProgress();

  const recordError = (target: string, err: unknown) => {
    const parsed = formatFirebaseError(err);
    console.error(`[Seed Demo Data] Failed writing ${target}:`, err);
    errors.push({ target, code: parsed.code, message: parsed.message });
  };

  // 1. Seed 8 Real Demo Users via isolated Secondary Firebase App (Auth + base profile only),
  //    then assign building memberships & join_requests via the primary authenticated Admin `db`.
  const uidByUsername: Record<string, string> = {};
  const createdDemoUsers: { spec: DemoUserSpec; uid: string }[] = [];
  const secondaryApp = initializeApp(firebaseConfig, `demoSeeder_${Date.now()}`);
  const secondaryAuth = getAuth(secondaryApp);
  const secondaryDb = getFirestore(secondaryApp);

  try {
    await setPersistence(secondaryAuth, inMemoryPersistence);

    for (const demoUser of DEMO_USERS) {
      try {
        let userCredential;
        try {
          userCredential = await createUserWithEmailAndPassword(
            secondaryAuth,
            demoUser.email,
            DEMO_PASSWORD
          );
        } catch (authErr: unknown) {
          const parsedAuthErr = formatFirebaseError(authErr);
          if (parsedAuthErr.code === "auth/email-already-in-use") {
            userCredential = await signInWithEmailAndPassword(
              secondaryAuth,
              demoUser.email,
              DEMO_PASSWORD
            );
          } else {
            throw authErr;
          }
        }

        const uid = userCredential.user.uid;
        uidByUsername[demoUser.username] = uid;

        const userRef = doc(secondaryDb, "users", uid);
        const userSnap = await getDoc(userRef);
        if (!userSnap.exists()) {
          await setDoc(userRef, {
            uid,
            fullName: demoUser.fullName,
            username: demoUser.username,
            email: demoUser.email,
            phone: demoUser.phone,
            emailVerified: true,
            activeBuildingId: "",
            memberships: {},
            createdAt: now,
            updatedAt: now,
          });
        } else {
          await updateDoc(userRef, {
            fullName: demoUser.fullName,
            username: demoUser.username,
            email: demoUser.email,
            phone: demoUser.phone,
            emailVerified: true,
            updatedAt: now,
          });
        }

        const usernameRef = doc(secondaryDb, "usernames", demoUser.username);
        const usernameSnap = await getDoc(usernameRef);
        if (!usernameSnap.exists()) {
          await setDoc(usernameRef, {
            username: demoUser.username,
            email: demoUser.email,
            uid,
            createdAt: now,
          });
        }

        createdDemoUsers.push({ spec: demoUser, uid });
      } catch (err) {
        recordError(`users/${demoUser.username}`, err);
      }
    }
  } finally {
    try {
      await signOut(secondaryAuth);
    } catch {
      // non-fatal cleanup
    }
    try {
      await deleteApp(secondaryApp);
    } catch {
      // non-fatal cleanup
    }
  }

  // Assign building memberships & pending join_requests using primary authenticated Admin `db`
  for (const { spec: demoUser, uid } of createdDemoUsers) {
    try {
      await updateDoc(doc(db, "users", uid), {
        [`memberships.${buildingId}`]: {
          buildingId,
          apartmentCode: meta?.apartmentCode || "",
          buildingName: meta?.buildingName || "",
          role: demoUser.role,
          flatId: demoUser.flatId,
          status: demoUser.status,
          isFoundingOwner: false,
          joinedAt: now,
          ...(demoUser.status === "approved" ? { approvedAt: now } : {}),
        },
        activeBuildingId: buildingId,
        role: demoUser.role,
        flatId: demoUser.flatId,
        updatedAt: now,
      });

      if (demoUser.status === "pending") {
        const jrId = `demo_jr_${demoUser.username}_${buildingId}`;
        await setDoc(
          doc(db, "join_requests", jrId),
          {
            id: jrId,
            buildingId,
            apartmentCode: meta?.apartmentCode || "",
            buildingName: meta?.buildingName || "",
            uid,
            username: demoUser.username,
            fullName: demoUser.fullName,
            email: demoUser.email,
            phone: demoUser.phone,
            role: demoUser.role === "owner" ? "owner" : "tenant",
            flatId: demoUser.flatId,
            tenantMoveInDate: 0,
            status: "pending",
            createdAt: now,
          },
          { merge: true }
        );
      }

      progress.usersWritten++;
      emitProgress();
    } catch (err) {
      recordError(`memberships/${demoUser.username}`, err);
    }
  }

  const uidFor = (username: string, fallback: string) =>
    uidByUsername[username] || fallback;

  // 2. Seed 8 Flats (flats/{buildingId}_{flatNumber})
  const sampleFlats = [
    {
      docId: `${buildingId}_2A`,
      flatNumber: "2A",
      ownerId: uidFor("kamrul_2a", "demo_kamrul_2a"),
      ownerName: "Kamrul Hasan",
      ownerPhone: "01712-304050",
      activeTenantId: "",
      tenantName: null,
      tenantPhone: null,
      tenantMoveInDate: 0,
    },
    {
      docId: `${buildingId}_2B`,
      flatNumber: "2B",
      ownerId: adminUid,
      ownerName: "Dr. Moinul Islam",
      ownerPhone: "01711-220033",
      activeTenantId: "",
      tenantName: null,
      tenantPhone: null,
      tenantMoveInDate: 0,
    },
    {
      docId: `${buildingId}_3A`,
      flatNumber: "3A",
      ownerId: adminUid,
      ownerName: "Anisur Rahman",
      ownerPhone: "01815-114477",
      activeTenantId: "",
      tenantName: null,
      tenantPhone: null,
      tenantMoveInDate: 0,
    },
    {
      docId: `${buildingId}_3B`,
      flatNumber: "3B",
      ownerId: uidFor("salma_3b", "demo_salma_3b"),
      ownerName: "Salma Begum",
      ownerPhone: "01817-556677",
      activeTenantId: "",
      tenantName: null,
      tenantPhone: null,
      tenantMoveInDate: 0,
    },
    {
      docId: `${buildingId}_4A`,
      flatNumber: "4A",
      ownerId: adminUid,
      ownerName: "Engr. Tariqul Islam",
      ownerPhone: "01711-348920",
      activeTenantId: "",
      tenantName: null,
      tenantPhone: null,
      tenantMoveInDate: 0,
    },
    {
      docId: `${buildingId}_5B`,
      flatNumber: "5B",
      ownerId: uidFor("nusrat_5b", "demo_nusrat_5b"),
      ownerName: "Nusrat Jahan",
      ownerPhone: "01715-889900",
      activeTenantId: uidFor("tanvir_5b", "demo_tanvir_5b"),
      tenantName: "Tanvir Ahmed",
      tenantPhone: "01911-223344",
      tenantMoveInDate: nov1MoveInMs,
    },
    {
      docId: `${buildingId}_6A`,
      flatNumber: "6A",
      ownerId: uidFor("mahmud_6a", "demo_mahmud_6a"),
      ownerName: "Mahmudul Haque",
      ownerPhone: "01718-778899",
      activeTenantId: uidFor("farhana_6a", "demo_farhana_6a"),
      tenantName: "Farhana Rahman",
      tenantPhone: "01670-445566",
      tenantMoveInDate: sep15MoveInMs,
    },
    {
      docId: `${buildingId}_7B`,
      flatNumber: "7B",
      ownerId: "demo_owner_7b",
      ownerName: "Shakil Chowdhury",
      ownerPhone: "01716-990011",
      activeTenantId: uidFor("sajjad_7b", "demo_sajjad_7b"),
      tenantName: "Sajjad Hossain",
      tenantPhone: "01819-332211",
      tenantMoveInDate: 0,
    },
  ];

  for (const flat of sampleFlats) {
    try {
      await setDoc(
        doc(db, "flats", flat.docId),
        {
          id: flat.docId,
          docId: flat.docId,
          buildingId,
          flatId: flat.flatNumber,
          flatNumber: flat.flatNumber,
          ownerId: flat.ownerId,
          ownerName: flat.ownerName,
          ownerPhone: flat.ownerPhone,
          activeTenantId: flat.activeTenantId,
          tenantName: flat.tenantName,
          tenantPhone: flat.tenantPhone,
          tenantMoveInDate: flat.tenantMoveInDate,
          updatedAt: now,
        },
        { merge: true }
      );
      progress.flatsWritten++;
      emitProgress();
    } catch (err) {
      recordError(`flats/${flat.docId}`, err);
    }
  }

  // 3. Seed 14 Dhaka Tickets (tickets/demo_t1_${buildingId} .. demo_t14_${buildingId})
  const sampleTickets = [
    // 3 open
    {
      key: "demo_t1",
      lockAfterCreate: false,
      data: {
        buildingId,
        flatId: "5B",
        title: "Kitchen sink pipe leak",
        description:
          "Slow water leakage under the stainless-steel kitchen sink waste pipe; cabinet wood getting damp.",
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
        completionOtp: "3142",
        createdBy: uidFor("tanvir_5b", adminUid),
        createdAt: now - 2 * hourMs,
        completedAt: null,
      },
    },
    {
      key: "demo_t2",
      lockAfterCreate: false,
      data: {
        buildingId,
        flatId: "2A",
        title: "Master bedroom AC circuit trip",
        description:
          "2-ton inverter split AC trips the 20A bedroom breaker after 10 minutes of cooling.",
        category: "Electrical",
        scope: "flat",
        isInterFlat: false,
        preferredSlot: "12PM-5PM",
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
        completionOtp: "5218",
        createdBy: uidFor("kamrul_2a", adminUid),
        createdAt: now - 5 * hourMs,
        completedAt: null,
      },
    },
    {
      key: "demo_t3",
      lockAfterCreate: false,
      data: {
        buildingId,
        flatId: "COMMON",
        title: "Staircase 4th-floor LED tube replacement",
        description:
          "Two 20W LED batten lights on the 4th-floor landing stopped working near the fire exit door.",
        category: "Electrical",
        scope: "common",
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
        chargedTo: "common_fund",
        isEmergencyOverride: false,
        emergencyReason: "",
        isLocked: false,
        completionOtp: "6901",
        createdBy: uidFor("rafiq_mgr", adminUid),
        createdAt: now - 9 * hourMs,
        completedAt: null,
      },
    },
    // 3 awaiting_approval (> 2000 BDT)
    {
      key: "demo_t4",
      lockAfterCreate: false,
      data: {
        buildingId,
        flatId: "5B",
        title: "Bathroom ceiling dampness from 6B",
        description:
          "Inter-flat concealed riser seepage between Flat 6B and 5B requiring grouting and waterproof sealant.",
        category: "Plumbing",
        scope: "flat",
        isInterFlat: true,
        preferredSlot: "12PM-5PM",
        status: "awaiting_approval",
        vendorName: "Kamal Uddin (Sanitary Mistri)",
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
        createdBy: uidFor("tanvir_5b", adminUid),
        createdAt: now - 16 * hourMs,
        completedAt: null,
      },
    },
    {
      key: "demo_t5",
      lockAfterCreate: false,
      data: {
        buildingId,
        flatId: "3B",
        title: "Balcony sliding glass track replacement",
        description:
          "Corroded aluminum bottom track and heavy-duty roller wheels on the south balcony Thai sliding door.",
        category: "Civil",
        scope: "flat",
        isInterFlat: false,
        preferredSlot: "5PM-9PM",
        status: "awaiting_approval",
        vendorName: "Faruk Thai Aluminium Works",
        vendorPhone: "01722-119904",
        partsCost: 1850,
        laborCost: 850,
        mozuriCost: 850,
        pettyCashCost: 150,
        totalCost: 2850,
        estimatedCost: 2850,
        paidFrom: "committee_fund",
        chargedTo: "flat",
        isEmergencyOverride: false,
        emergencyReason: "",
        isLocked: false,
        completionOtp: "2764",
        createdBy: uidFor("salma_3b", adminUid),
        createdAt: now - 1 * dayMs,
        completedAt: null,
      },
    },
    {
      key: "demo_t6",
      lockAfterCreate: false,
      data: {
        buildingId,
        flatId: "COMMON",
        title: "Submersible water pump capacitor & rewinding",
        description:
          "Underground reservoir 3HP Pedrollo pump overheating; capacitor bank replacement and copper coil rewinding required.",
        category: "Lift/Generator",
        scope: "common",
        isInterFlat: false,
        preferredSlot: "9AM-12PM",
        status: "awaiting_approval",
        vendorName: "Dhaka Pump & Motor Service",
        vendorPhone: "01811-445588",
        partsCost: 3100,
        laborCost: 1200,
        mozuriCost: 1200,
        pettyCashCost: 300,
        totalCost: 4600,
        estimatedCost: 4600,
        paidFrom: "committee_fund",
        chargedTo: "common_fund",
        isEmergencyOverride: false,
        emergencyReason: "",
        isLocked: false,
        completionOtp: "9104",
        createdBy: uidFor("rafiq_mgr", adminUid),
        createdAt: now - 2 * dayMs,
        completedAt: null,
      },
    },
    // 2 in_progress
    {
      key: "demo_t7",
      lockAfterCreate: false,
      data: {
        buildingId,
        flatId: "COMMON",
        title: "Main generator ATS switch burnout",
        description:
          "Urgent replacement of burnt 100A automatic transfer switch contactor and relay module on the standby diesel generator.",
        category: "Lift/Generator",
        scope: "common",
        isInterFlat: false,
        preferredSlot: "9AM-12PM",
        status: "in_progress",
        vendorName: "Nawabpur Electro-Diesel Works",
        vendorPhone: "01817-994421",
        partsCost: 2900,
        laborCost: 1000,
        mozuriCost: 1000,
        pettyCashCost: 300,
        totalCost: 4200,
        estimatedCost: 4200,
        paidFrom: "committee_fund",
        chargedTo: "common_fund",
        isEmergencyOverride: true,
        emergencyReason: "Full building power outage during load-shedding",
        isLocked: false,
        completionOtp: "6408",
        createdBy: uidFor("rafiq_mgr", adminUid),
        createdAt: now - 2.5 * dayMs,
        completedAt: null,
      },
    },
    {
      key: "demo_t8",
      lockAfterCreate: false,
      data: {
        buildingId,
        flatId: "6A",
        title: "Kitchen exhaust fan rewiring",
        description:
          "Replacing burnt 12-inch kitchen exhaust switch socket and heat-resistant flexible conduit.",
        category: "Electrical",
        scope: "flat",
        isInterFlat: false,
        preferredSlot: "12PM-5PM",
        status: "in_progress",
        vendorName: "Mizanur Rahman (Electrician)",
        vendorPhone: "01911-774512",
        partsCost: 750,
        laborCost: 450,
        mozuriCost: 450,
        pettyCashCost: 150,
        totalCost: 1350,
        estimatedCost: 1350,
        paidFrom: "petty_cash",
        chargedTo: "flat",
        isEmergencyOverride: false,
        emergencyReason: "",
        isLocked: false,
        completionOtp: "8035",
        createdBy: uidFor("farhana_6a", adminUid),
        createdAt: now - 3 * dayMs,
        completedAt: null,
      },
    },
    // 2 awaiting_verification
    {
      key: "demo_t9",
      lockAfterCreate: false,
      data: {
        buildingId,
        flatId: "4A",
        title: "Main breaker tripping repeatedly",
        description:
          "Replaced faulty 40A DP MCB in Flat 4A distribution board and tightened neutral busbar lugs.",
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
        createdAt: now - 4 * dayMs,
        completedAt: null,
      },
    },
    {
      key: "demo_t10",
      lockAfterCreate: false,
      data: {
        buildingId,
        flatId: "2A",
        title: "Overhead flush tank valve replacement",
        description:
          "Installed new dual-flush syphon kit and brass angle stop-cock in Flat 2A master toilet.",
        category: "Plumbing",
        scope: "flat",
        isInterFlat: false,
        preferredSlot: "9AM-12PM",
        status: "awaiting_verification",
        vendorName: "Kamal Uddin (Sanitary Mistri)",
        vendorPhone: "01714-332198",
        partsCost: 650,
        laborCost: 350,
        mozuriCost: 350,
        pettyCashCost: 150,
        totalCost: 1150,
        estimatedCost: 1150,
        paidFrom: "petty_cash",
        chargedTo: "flat",
        isEmergencyOverride: false,
        emergencyReason: "",
        isLocked: false,
        completionOtp: "4829",
        createdBy: uidFor("kamrul_2a", adminUid),
        createdAt: now - 5 * dayMs,
        completedAt: null,
      },
    },
    // 4 completed (isLocked: true — two-step unlock create -> updateDoc locked)
    {
      key: "demo_t11",
      lockAfterCreate: true,
      finalCompletedAt: now - 6 * dayMs,
      data: {
        buildingId,
        flatId: "4A",
        title: "Balcony rainwater drain unclogging",
        description:
          "Cleared balcony floor trap blockage and replaced broken UPVC strainer grate.",
        category: "Plumbing",
        scope: "flat",
        isInterFlat: false,
        preferredSlot: "12PM-5PM",
        status: "in_progress",
        vendorName: "Sohel Sanitary Store",
        vendorPhone: "01675-228834",
        partsCost: 200,
        laborCost: 400,
        mozuriCost: 400,
        pettyCashCost: 100,
        totalCost: 700,
        estimatedCost: 700,
        paidFrom: "petty_cash",
        chargedTo: "flat",
        isEmergencyOverride: false,
        emergencyReason: "",
        isLocked: false,
        completionOtp: "8520",
        createdBy: adminUid,
        createdAt: now - 7 * dayMs,
        completedAt: null,
      },
    },
    {
      key: "demo_t12",
      lockAfterCreate: true,
      finalCompletedAt: now - 8 * dayMs,
      data: {
        buildingId,
        flatId: "3B",
        title: "Living room ceiling fan regulator & wiring",
        description:
          "Replaced humming dimmer regulator with silent 5-step capacitor regulator and terminal block.",
        category: "Electrical",
        scope: "flat",
        isInterFlat: false,
        preferredSlot: "5PM-9PM",
        status: "in_progress",
        vendorName: "Mizanur Rahman (Electrician)",
        vendorPhone: "01911-774512",
        partsCost: 450,
        laborCost: 300,
        mozuriCost: 300,
        pettyCashCost: 200,
        totalCost: 950,
        estimatedCost: 950,
        paidFrom: "petty_cash",
        chargedTo: "flat",
        isEmergencyOverride: false,
        emergencyReason: "",
        isLocked: false,
        completionOtp: "1476",
        createdBy: uidFor("salma_3b", adminUid),
        createdAt: now - 9 * dayMs,
        completedAt: null,
      },
    },
    {
      key: "demo_t13",
      lockAfterCreate: true,
      finalCompletedAt: now - 10 * dayMs,
      data: {
        buildingId,
        flatId: "COMMON",
        title: "Main lift door sensor calibration",
        description:
          "Replaced misaligned infrared safety curtain emitter and recalibrated landing door interlock contacts.",
        category: "Lift/Generator",
        scope: "common",
        isInterFlat: false,
        preferredSlot: "9AM-12PM",
        status: "in_progress",
        vendorName: "Bengal Lift & Elevator AMC",
        vendorPhone: "01713-667788",
        partsCost: 2200,
        laborCost: 1000,
        mozuriCost: 1000,
        pettyCashCost: 0,
        totalCost: 3200,
        estimatedCost: 3200,
        paidFrom: "committee_fund",
        chargedTo: "common_fund",
        isEmergencyOverride: false,
        emergencyReason: "",
        isLocked: false,
        completionOtp: "9921",
        createdBy: uidFor("rafiq_mgr", adminUid),
        createdAt: now - 11 * dayMs,
        completedAt: null,
      },
    },
    {
      key: "demo_t14",
      lockAfterCreate: true,
      finalCompletedAt: oct15CompletedMs,
      data: {
        buildingId,
        flatId: "5B",
        title: "Pre-handover main door lock replacement",
        description:
          "Historical owner-authorized mortise deadbolt upgrade completed Oct 15 prior to Nov 1 tenant move-in.",
        category: "Civil",
        scope: "flat",
        isInterFlat: false,
        preferredSlot: "9AM-12PM",
        status: "in_progress",
        vendorName: "Faruk Thai & Locksmith",
        vendorPhone: "01722-119904",
        partsCost: 900,
        laborCost: 500,
        mozuriCost: 500,
        pettyCashCost: 100,
        totalCost: 1500,
        estimatedCost: 1500,
        paidFrom: "committee_fund",
        chargedTo: "flat",
        isEmergencyOverride: false,
        emergencyReason: "",
        isLocked: false,
        completionOtp: "3190",
        createdBy: uidFor("nusrat_5b", adminUid),
        createdAt: oct15CreatedMs,
        completedAt: null,
      },
    },
  ];

  for (const ticket of sampleTickets) {
    const docId = `${ticket.key}_${buildingId}`;
    const ticketRef = doc(db, "tickets", docId);
    try {
      const existingSnap = await getDoc(ticketRef);
      if (existingSnap.exists() && existingSnap.data()?.isLocked === true) {
        progress.skippedLockedTickets++;
        progress.ticketsWritten++;
        emitProgress();
        continue;
      }

      await setDoc(ticketRef, {
        ...ticket.data,
        id: docId,
        partsCost: Number(ticket.data.partsCost ?? 0),
        laborCost: Number(ticket.data.laborCost ?? 0),
        pettyCashCost: Number(ticket.data.pettyCashCost ?? 0),
        totalCost: Number(ticket.data.totalCost ?? 0),
        isLocked: false,
      });

      if (ticket.lockAfterCreate) {
        await updateDoc(ticketRef, {
          status: "completed",
          isLocked: true,
          completedAt: ticket.finalCompletedAt ?? Date.now(),
        });
      }

      progress.ticketsWritten++;
      emitProgress();
    } catch (err) {
      recordError(`tickets/${docId}`, err);
    }
  }

  // 4. Seed 6 Notices (3 English + 3 Bangla)
  const sampleNotices = [
    {
      key: "demo_n1",
      title: "Water Tank Cleaning",
      body: "Bi-annual chlorination and sediment cleaning of the underground reservoir and rooftop tanks is scheduled this Friday from 10:30 AM to 2:30 PM. Please store water in advance.",
      createdAt: now - 3 * hourMs,
    },
    {
      key: "demo_n2",
      title: "December Service Charge Reminder",
      body: "Residents are kindly requested to settle December monthly common maintenance dues by the 10th of the month. All bills and petty cash vouchers are transparent in BashaCare.",
      createdAt: now - 1 * dayMs,
    },
    {
      key: "demo_n3",
      title: "Generator Diesel Refilling",
      body: "120 liters of diesel fuel has been refilled for the basement standby generator today. Full fuel log and committee voucher are available on the ledger.",
      createdAt: now - 2 * dayMs,
    },
    {
      key: "demo_n4",
      title: "লিফট সার্ভিসিং নোটিশ",
      body: "আগামীকাল সকাল ১০:০০ টা থেকে দুপুর ১২:৩০ টা পর্যন্ত ভবনের প্রধান লিফটের মাসিক এএমসি (AMC) সার্ভিসিং ও সেফটি চেক করা হবে। সাময়িক অসুবিধার জন্য আমরা আন্তরিকভাবে দুঃখিত।",
      createdAt: now - 3 * dayMs,
    },
    {
      key: "demo_n5",
      title: "রাত ১১টার পর মেইন গেট নিরাপত্তা নোটিশ",
      body: "সকল বাসিন্দাদের নিরাপত্তার স্বার্থে রাত ১১:০০ টার পর মেইন গেট বন্ধ থাকবে। অতিথি বা ডেলিভারি প্রবেশের পূর্বে ইন্টারকমের মাধ্যমে গার্ডকে অবহিত করার অনুরোধ জানানো হলো।",
      createdAt: now - 4 * dayMs,
    },
    {
      key: "demo_n6",
      title: "ছাদ বাগান ব্যবহারের নিয়মাবলী",
      body: "ভবনের ছাদ পরিষ্কার-পরিচ্ছন্ন রাখতে ফুলের টবের নিচে ট্রে ব্যবহার করুন এবং সন্ধ্যার পর ছাদে উচ্চশব্দ না করার জন্য সকলের সহযোগিতা কামনা করছি।",
      createdAt: now - 5 * dayMs,
    },
  ];

  for (const notice of sampleNotices) {
    const docId = `${notice.key}_${buildingId}`;
    try {
      await setDoc(doc(db, "notices", docId), {
        id: docId,
        buildingId,
        title: notice.title,
        body: notice.body,
        createdBy: uidFor("rafiq_mgr", adminUid),
        createdAt: notice.createdAt,
      });
      progress.noticesWritten++;
      emitProgress();
    } catch (err) {
      recordError(`notices/${docId}`, err);
    }
  }

  // 5. Seed Monthly Service Bills (2026-12 & 2026-11 across Dhaka flats)
  const mgrUid = uidFor("rafiq_mgr", adminUid);
  const decBillsSpec: Array<{
    flat: string;
    isVacant?: boolean;
    status: ServiceBill["status"];
    method?: ServiceBill["paymentMethod"];
    trxId?: string;
    paidByUid?: string;
    paidByName?: string;
    receipt?: string;
  }> = [
    {
      flat: "2A",
      status: "submitted",
      method: "Nagad",
      trxId: "NGD89X22K1",
      paidByUid: uidFor("kamrul_2a", "demo_kamrul_2a"),
      paidByName: "Kamrul Hasan",
    },
    {
      flat: "2B",
      status: "paid",
      method: "bKash",
      trxId: "BKA72P91M4",
      paidByUid: adminUid,
      paidByName: "Dr. Moinul Islam",
      receipt: "BC-202612-2B-4102",
    },
    {
      flat: "3A",
      status: "paid",
      method: "Bank",
      trxId: "DBBL401928",
      paidByUid: adminUid,
      paidByName: "Anisur Rahman",
      receipt: "BC-202612-3A-4103",
    },
    { flat: "3B", status: "unpaid" },
    {
      flat: "4A",
      isVacant: true,
      status: "paid",
      method: "bKash",
      trxId: "BKA11C44W9",
      paidByUid: adminUid,
      paidByName: "Engr. Tariqul Islam",
      receipt: "BC-202612-4A-4104",
    },
    {
      flat: "5B",
      status: "submitted",
      method: "bKash",
      trxId: "BKA94M71Z3",
      paidByUid: uidFor("tanvir_5b", "demo_tanvir_5b"),
      paidByName: "Tanvir Ahmed",
    },
    {
      flat: "6A",
      status: "paid",
      method: "Cash",
      trxId: "CASH-VERIFIED",
      paidByUid: uidFor("farhana_6a", "demo_farhana_6a"),
      paidByName: "Farhana Rahman",
      receipt: "BC-202612-6A-4106",
    },
    { flat: "7B", status: "unpaid" },
  ];

  const decMonth = "2026-12";
  for (const item of decBillsSpec) {
    const docId = `${buildingId}_${decMonth}_${item.flat}`;
    try {
      const existingBill = await getDoc(doc(db, "service_bills", docId));
      if (existingBill.exists() && existingBill.data()?.status === "paid") {
        continue;
      }
      const isVacant = Boolean(item.isVacant);
      const wasaShare = isVacant ? 0 : 600;
      const generatorShare = isVacant ? 0 : 400;
      const totalDue = computeServiceBillTotal({
        baseCharge: 4500,
        wasaShare,
        generatorShare,
        otherCharge: 0,
        isVacant,
        vacantDiscountPercent: isVacant ? 40 : 0,
      });

      const billPayload: ServiceBill = {
        id: docId,
        buildingId,
        monthKey: decMonth,
        flatNumber: item.flat,
        baseCharge: 4500,
        wasaShare,
        generatorShare,
        otherCharge: 0,
        isVacant,
        vacantDiscountPercent: isVacant ? 40 : 0,
        totalDue,
        status: item.status,
        paymentMethod: item.method || "",
        trxId: item.trxId || "",
        paidByUid: item.paidByUid || "",
        paidByName: item.paidByName || "",
        submittedAt: item.status !== "unpaid" ? now - 2 * dayMs : null,
        verifiedByUid: item.status === "paid" ? mgrUid : "",
        verifiedByName: item.status === "paid" ? "Rafiqul Alam" : "",
        verifiedAt: item.status === "paid" ? now - 1 * dayMs : null,
        receiptNumber: item.receipt || "",
        createdAt: now - 5 * dayMs,
      };
      await setDoc(doc(db, "service_bills", docId), billPayload);
    } catch (err) {
      recordError(`service_bills/${docId}`, err);
    }
  }

  // Seed November 2026 collected history
  const novMonth = "2026-11";
  const novFlats = ["2A", "2B", "3A", "3B", "4A", "5B", "6A", "7B"];
  for (let idx = 0; idx < novFlats.length; idx++) {
    const flat = novFlats[idx];
    const docId = `${buildingId}_${novMonth}_${flat}`;
    try {
      const existingBill = await getDoc(doc(db, "service_bills", docId));
      if (existingBill.exists() && existingBill.data()?.status === "paid") {
        continue;
      }
      const isVacant = flat === "4A";
      const totalDue = computeServiceBillTotal({
        baseCharge: 4500,
        wasaShare: isVacant ? 0 : 600,
        generatorShare: isVacant ? 0 : 400,
        otherCharge: 0,
        isVacant,
        vacantDiscountPercent: isVacant ? 40 : 0,
      });
      const billPayload: ServiceBill = {
        id: docId,
        buildingId,
        monthKey: novMonth,
        flatNumber: flat,
        baseCharge: 4500,
        wasaShare: isVacant ? 0 : 600,
        generatorShare: isVacant ? 0 : 400,
        otherCharge: 0,
        isVacant,
        vacantDiscountPercent: isVacant ? 40 : 0,
        totalDue,
        status: "paid",
        paymentMethod: idx % 2 === 0 ? "bKash" : "Nagad",
        trxId: `${idx % 2 === 0 ? "BKA" : "NGD"}11NOV${100 + idx}`,
        paidByUid: mgrUid,
        paidByName: `Flat ${flat} Resident`,
        submittedAt: nov1MoveInMs + 6 * dayMs,
        verifiedByUid: mgrUid,
        verifiedByName: "Rafiqul Alam",
        verifiedAt: nov1MoveInMs + 7 * dayMs,
        receiptNumber: `BC-202611-${flat}-${3100 + idx}`,
        createdAt: nov1MoveInMs + 1 * dayMs,
      };
      await setDoc(doc(db, "service_bills", docId), billPayload);
    } catch (err) {
      recordError(`service_bills/${docId}`, err);
    }
  }

  // 6. Seed Building Operating Expenses (Diesel Logs + Staff Payroll + Lift AMC)
  const demoExpenses: Array<{ key: string; data: Omit<BuildingExpense, "id" | "buildingId"> }> = [
    {
      key: "demo_exp_diesel_1",
      data: {
        monthKey: "2026-11",
        type: "diesel",
        title: "Generator Diesel Refill (40L)",
        amount: 4360,
        date: nov1MoveInMs + 14 * dayMs,
        dieselLiters: 40,
        generatorHours: 1420,
        pumpOrVendor: "Trust Filling Station, Banani",
        notes: "Baseline November hour-meter refill",
        loggedByUid: mgrUid,
        loggedByName: "Rafiqul Alam",
        createdAt: nov1MoveInMs + 14 * dayMs,
      },
    },
    {
      key: "demo_exp_diesel_2",
      data: {
        monthKey: "2026-12",
        type: "diesel",
        title: "Generator Diesel Refill (45L)",
        amount: 4905,
        date: now - 4 * dayMs,
        dieselLiters: 45,
        generatorHours: 1438,
        pumpOrVendor: "Trust Filling Station, Banani",
        notes: "Evening load-shedding run",
        loggedByUid: mgrUid,
        loggedByName: "Rafiqul Alam",
        createdAt: now - 4 * dayMs,
      },
    },
    {
      key: "demo_exp_diesel_3",
      data: {
        monthKey: "2026-12",
        type: "diesel",
        title: "Generator Diesel Refill (42L)",
        amount: 4578,
        date: now - 1 * dayMs,
        dieselLiters: 42,
        generatorHours: 1455,
        pumpOrVendor: "Meghna Petroleum Pump, Mohakhali",
        notes: "Top-up tank full + drum reserve",
        loggedByUid: mgrUid,
        loggedByName: "Rafiqul Alam",
        createdAt: now - 1 * dayMs,
      },
    },
    {
      key: "demo_exp_payroll_nov_1",
      data: {
        monthKey: "2026-11",
        type: "staff_salary",
        title: "Darowan Monthly Salary — Md. Jalal",
        amount: 14000,
        date: nov1MoveInMs + 28 * dayMs,
        staffRole: "Security Guard (Darowan)",
        loggedByUid: mgrUid,
        loggedByName: "Rafiqul Alam",
        createdAt: nov1MoveInMs + 28 * dayMs,
      },
    },
    {
      key: "demo_exp_payroll_nov_2",
      data: {
        monthKey: "2026-11",
        type: "staff_salary",
        title: "Caretaker Monthly Salary — Abul Kalam",
        amount: 16500,
        date: nov1MoveInMs + 28 * dayMs,
        staffRole: "Building Caretaker",
        loggedByUid: mgrUid,
        loggedByName: "Rafiqul Alam",
        createdAt: nov1MoveInMs + 28 * dayMs,
      },
    },
    {
      key: "demo_exp_payroll_nov_3",
      data: {
        monthKey: "2026-11",
        type: "staff_salary",
        title: "Cleaner Monthly Wage — Rashida Begum",
        amount: 8000,
        date: nov1MoveInMs + 28 * dayMs,
        staffRole: "Common Stair & Garage Cleaner",
        loggedByUid: mgrUid,
        loggedByName: "Rafiqul Alam",
        createdAt: nov1MoveInMs + 28 * dayMs,
      },
    },
    {
      key: "demo_exp_amc_nov",
      data: {
        monthKey: "2026-11",
        type: "lift_amc",
        title: "Passenger Lift Monthly AMC",
        amount: 12000,
        date: nov1MoveInMs + 25 * dayMs,
        pumpOrVendor: "Sigma Lift Engineering Ltd.",
        loggedByUid: mgrUid,
        loggedByName: "Rafiqul Alam",
        createdAt: nov1MoveInMs + 25 * dayMs,
      },
    },
    {
      key: "demo_exp_payroll_dec_1",
      data: {
        monthKey: "2026-12",
        type: "staff_salary",
        title: "Darowan Monthly Salary — Md. Jalal",
        amount: 14000,
        date: now - 2 * dayMs,
        staffRole: "Security Guard (Darowan)",
        loggedByUid: mgrUid,
        loggedByName: "Rafiqul Alam",
        createdAt: now - 2 * dayMs,
      },
    },
    {
      key: "demo_exp_payroll_dec_2",
      data: {
        monthKey: "2026-12",
        type: "staff_salary",
        title: "Caretaker Monthly Salary — Abul Kalam",
        amount: 16500,
        date: now - 2 * dayMs,
        staffRole: "Building Caretaker",
        loggedByUid: mgrUid,
        loggedByName: "Rafiqul Alam",
        createdAt: now - 2 * dayMs,
      },
    },
    {
      key: "demo_exp_payroll_dec_3",
      data: {
        monthKey: "2026-12",
        type: "staff_salary",
        title: "Cleaner Monthly Wage — Rashida Begum",
        amount: 8000,
        date: now - 2 * dayMs,
        staffRole: "Common Stair & Garage Cleaner",
        loggedByUid: mgrUid,
        loggedByName: "Rafiqul Alam",
        createdAt: now - 2 * dayMs,
      },
    },
    {
      key: "demo_exp_amc_dec",
      data: {
        monthKey: "2026-12",
        type: "lift_amc",
        title: "Passenger Lift Monthly AMC",
        amount: 12000,
        date: now - 2 * dayMs,
        pumpOrVendor: "Sigma Lift Engineering Ltd.",
        loggedByUid: mgrUid,
        loggedByName: "Rafiqul Alam",
        createdAt: now - 2 * dayMs,
      },
    },
  ];

  for (const exp of demoExpenses) {
    const docId = `${exp.key}_${buildingId}`;
    try {
      await setDoc(doc(db, "building_expenses", docId), {
        ...exp.data,
        id: docId,
        buildingId,
      });
    } catch (err) {
      recordError(`building_expenses/${docId}`, err);
    }
  }

  // 7. Seed Preventive Maintenance Schedules
  const demoSchedules: Array<{ key: string; data: Omit<MaintenanceSchedule, "id" | "buildingId"> }> =
    [
      {
        key: "demo_sched_tank",
        data: {
          title: "Overhead & Underground Water Tank Cleaning",
          category: "water_tank",
          intervalMonths: 6,
          lastCompletedAt: now - 175 * dayMs,
          nextDueAt: now + 5 * dayMs,
          vendorName: "CleanTech Water BD",
          vendorPhone: "01711-556644",
          notes: "6-month chlorination & sediment flush",
          updatedAt: now,
        },
      },
      {
        key: "demo_sched_lift",
        data: {
          title: "Monthly Passenger Lift Safety Servicing",
          category: "lift",
          intervalMonths: 1,
          lastCompletedAt: now - 18 * dayMs,
          nextDueAt: now + 12 * dayMs,
          vendorName: "Sigma Lift Engineering Ltd.",
          vendorPhone: "01819-443322",
          notes: "Lubrication, door sensor & ARD battery check",
          updatedAt: now,
        },
      },
      {
        key: "demo_sched_fire",
        data: {
          title: "Fire Extinguisher Pressure & CO2 Refill",
          category: "fire_safety",
          intervalMonths: 12,
          lastCompletedAt: now - 245 * dayMs,
          nextDueAt: now + 120 * dayMs,
          vendorName: "Bengal Fire Safety",
          vendorPhone: "01911-778855",
          notes: "Inspect basement & stair landing cylinders",
          updatedAt: now,
        },
      },
    ];

  for (const sched of demoSchedules) {
    const docId = `${sched.key}_${buildingId}`;
    try {
      await setDoc(doc(db, "maintenance_schedules", docId), {
        ...sched.data,
        id: docId,
        buildingId,
      });
    } catch (err) {
      recordError(`maintenance_schedules/${docId}`, err);
    }
  }

  return {
    ...progress,
    errors,
  };
}

/**
 * Deletes deterministic demo_*_${buildingId} tickets, notices, and join_requests,
 * gracefully skipping any locked tickets or rule-blocked deletes.
 */
export async function clearDhakaDemoData(
  db: Firestore,
  buildingId: string
): Promise<ClearDemoResult> {
  if (!buildingId) {
    throw new Error("activeBuildingId is required to clear demo data.");
  }

  const ticketIds = Array.from({ length: 14 }, (_, i) => `demo_t${i + 1}_${buildingId}`);
  const noticeIds = Array.from({ length: 6 }, (_, i) => `demo_n${i + 1}_${buildingId}`);
  const joinRequestIds = DEMO_USERS.filter((u) => u.status === "pending").map(
    (u) => `demo_jr_${u.username}_${buildingId}`
  );
  const expenseIds = [
    "demo_exp_diesel_1",
    "demo_exp_diesel_2",
    "demo_exp_diesel_3",
    "demo_exp_payroll_nov_1",
    "demo_exp_payroll_nov_2",
    "demo_exp_payroll_nov_3",
    "demo_exp_amc_nov",
    "demo_exp_payroll_dec_1",
    "demo_exp_payroll_dec_2",
    "demo_exp_payroll_dec_3",
    "demo_exp_amc_dec",
  ].map((k) => `${k}_${buildingId}`);
  const scheduleIds = ["demo_sched_tank", "demo_sched_lift", "demo_sched_fire"].map(
    (k) => `${k}_${buildingId}`
  );
  const billIds = ["2026-12", "2026-11"].flatMap((mk) =>
    ["2A", "2B", "3A", "3B", "4A", "5B", "6A", "7B"].map((f) => `${buildingId}_${mk}_${f}`)
  );

  let deletedCount = 0;
  let skippedCount = 0;
  const errors: SeedErrorItem[] = [];

  for (const id of ticketIds) {
    const ref = doc(db, "tickets", id);
    try {
      const snap = await getDoc(ref);
      if (!snap.exists()) continue;
      await deleteDoc(ref);
      deletedCount++;
    } catch (err) {
      const parsed = formatFirebaseError(err);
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
      if (!snap.exists()) continue;
      await deleteDoc(ref);
      deletedCount++;
    } catch (err) {
      const parsed = formatFirebaseError(err);
      errors.push({
        target: `notices/${id}`,
        code: parsed.code,
        message: parsed.message,
      });
    }
  }

  for (const id of joinRequestIds) {
    const ref = doc(db, "join_requests", id);
    try {
      const snap = await getDoc(ref);
      if (!snap.exists()) continue;
      await deleteDoc(ref);
      deletedCount++;
    } catch (err) {
      const parsed = formatFirebaseError(err);
      errors.push({
        target: `join_requests/${id}`,
        code: parsed.code,
        message: parsed.message,
      });
    }
  }

  for (const id of expenseIds) {
    const ref = doc(db, "building_expenses", id);
    try {
      const snap = await getDoc(ref);
      if (!snap.exists()) continue;
      await deleteDoc(ref);
      deletedCount++;
    } catch (err) {
      const parsed = formatFirebaseError(err);
      errors.push({
        target: `building_expenses/${id}`,
        code: parsed.code,
        message: parsed.message,
      });
    }
  }

  for (const id of scheduleIds) {
    const ref = doc(db, "maintenance_schedules", id);
    try {
      const snap = await getDoc(ref);
      if (!snap.exists()) continue;
      await deleteDoc(ref);
      deletedCount++;
    } catch (err) {
      const parsed = formatFirebaseError(err);
      errors.push({
        target: `maintenance_schedules/${id}`,
        code: parsed.code,
        message: parsed.message,
      });
    }
  }

  for (const id of billIds) {
    const ref = doc(db, "service_bills", id);
    try {
      const snap = await getDoc(ref);
      if (!snap.exists()) continue;
      if (snap.data()?.status === "paid") {
        skippedCount++;
        continue;
      }
      await deleteDoc(ref);
      deletedCount++;
    } catch (err) {
      const parsed = formatFirebaseError(err);
      errors.push({
        target: `service_bills/${id}`,
        code: parsed.code,
        message: parsed.message,
      });
    }
  }

  return {
    deletedCount,
    totalTargets:
      ticketIds.length +
      noticeIds.length +
      joinRequestIds.length +
      expenseIds.length +
      scheduleIds.length +
      billIds.length,
    skippedCount,
    errors,
  };
}
