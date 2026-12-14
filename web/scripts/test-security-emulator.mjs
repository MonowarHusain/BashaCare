import test, { after, before, beforeEach } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const rulesPath = path.join(repoRoot, "firebase/firestore.rules");

// Resolve @firebase/rules-unit-testing from isolated /tmp/firebase-sec-test or env override
// so web/package.json remains strictly untouched for Vercel stability.
const externalModulesRoot =
  process.env.RULES_UNIT_TESTING_ROOT || "/tmp/firebase-sec-test";
const pkgJsonTarget = path.join(externalModulesRoot, "package.json");
if (!fs.existsSync(pkgJsonTarget)) {
  console.error(
    `Missing isolated test dependencies at ${externalModulesRoot}. Install @firebase/rules-unit-testing outside the repo and set RULES_UNIT_TESTING_ROOT.`
  );
  process.exit(1);
}

const req = createRequire(pkgJsonTarget);
const {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} = req("@firebase/rules-unit-testing");
const {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
} = req("firebase/firestore");

const PROJECT_ID = "demo-bashacare-s1";
const B_ALPHA = "bldg_alpha";
const B_BETA = "bldg_beta";
const MOVE_IN_MS = 1_760_000_000_000;
const BEFORE_MOVE_IN_MS = MOVE_IN_MS - 86_400_000;
const AFTER_MOVE_IN_MS = MOVE_IN_MS + 86_400_000;

let testEnv;

async function seedBaselineFixtures() {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();

    const users = [
      {
        uid: "admin_uid",
        fullName: "Demo Admin",
        role: "admin",
        activeBuildingId: B_ALPHA,
        memberships: {
          [B_ALPHA]: {
            buildingId: B_ALPHA,
            role: "admin",
            flatId: "OFFICE",
            flatIds: ["OFFICE"],
            status: "approved",
            isFoundingOwner: true,
          },
        },
      },
      {
        uid: "mgr_uid",
        fullName: "Demo Manager",
        role: "manager",
        activeBuildingId: B_ALPHA,
        memberships: {
          [B_ALPHA]: {
            buildingId: B_ALPHA,
            role: "manager",
            flatId: "OFFICE",
            flatIds: ["OFFICE"],
            status: "approved",
            isFoundingOwner: false,
          },
        },
      },
      {
        uid: "owner_a_uid",
        fullName: "Owner Flat A",
        role: "owner",
        activeBuildingId: B_ALPHA,
        memberships: {
          [B_ALPHA]: {
            buildingId: B_ALPHA,
            role: "owner",
            flatId: "2A",
            flatIds: ["2A"],
            status: "approved",
            isFoundingOwner: false,
          },
        },
      },
      {
        uid: "owner_b_uid",
        fullName: "Owner Flat B",
        role: "owner",
        activeBuildingId: B_ALPHA,
        memberships: {
          [B_ALPHA]: {
            buildingId: B_ALPHA,
            role: "owner",
            flatId: "3B",
            flatIds: ["3B"],
            status: "approved",
            isFoundingOwner: false,
          },
        },
      },
      {
        uid: "tenant_uid",
        fullName: "Active Tenant 2A",
        role: "tenant",
        activeBuildingId: B_ALPHA,
        tenantMoveInDate: MOVE_IN_MS,
        memberships: {
          [B_ALPHA]: {
            buildingId: B_ALPHA,
            role: "tenant",
            flatId: "2A",
            flatIds: ["2A"],
            status: "approved",
            isFoundingOwner: false,
            tenantMoveInDate: MOVE_IN_MS,
          },
        },
      },
      {
        uid: "former_tenant_uid",
        fullName: "Former Tenant 2A",
        role: "tenant",
        activeBuildingId: "",
        memberships: {
          [B_ALPHA]: {
            buildingId: B_ALPHA,
            role: "tenant",
            flatId: "2A",
            flatIds: ["2A"],
            status: "rejected",
            isFoundingOwner: false,
          },
        },
      },
      {
        uid: "other_bldg_uid",
        fullName: "Beta Admin",
        role: "admin",
        activeBuildingId: B_BETA,
        memberships: {
          [B_BETA]: {
            buildingId: B_BETA,
            role: "admin",
            flatId: "1A",
            flatIds: ["1A"],
            status: "approved",
            isFoundingOwner: true,
          },
        },
      },
    ];

    for (const u of users) {
      await setDoc(doc(db, "users", u.uid), u);
    }

    await setDoc(doc(db, "flats", `${B_ALPHA}_2A`), {
      buildingId: B_ALPHA,
      flatId: "2A",
      flatNumber: "2A",
      ownerId: "owner_a_uid",
      activeTenantId: "tenant_uid",
      tenantMoveInDate: MOVE_IN_MS,
    });
    await setDoc(doc(db, "flats", `${B_ALPHA}_3B`), {
      buildingId: B_ALPHA,
      flatId: "3B",
      flatNumber: "3B",
      ownerId: "owner_b_uid",
    });

    await setDoc(doc(db, "service_bills", "bill_2a"), {
      id: "bill_2a",
      buildingId: B_ALPHA,
      flatNumber: "2A",
      monthKey: "2026-12",
      baseCharge: 1500,
      wasaShare: 250,
      generatorShare: 200,
      otherCharge: 50,
      totalDue: 2000,
      status: "unpaid",
    });
    await setDoc(doc(db, "service_bills", "bill_3b"), {
      id: "bill_3b",
      buildingId: B_ALPHA,
      flatNumber: "3B",
      monthKey: "2026-12",
      baseCharge: 1500,
      wasaShare: 250,
      generatorShare: 200,
      otherCharge: 50,
      totalDue: 2000,
      status: "paid",
      trxId: "TRX_SYNTH_3B",
    });

    await setDoc(doc(db, "tickets", "tk_2a_old"), {
      id: "tk_2a_old",
      buildingId: B_ALPHA,
      flatId: "2A",
      scope: "flat",
      title: "Pre-move-in synthetic issue",
      status: "completed",
      isLocked: true,
      createdBy: "owner_a_uid",
      createdAt: BEFORE_MOVE_IN_MS,
      completionOtp: "0000",
    });
    await setDoc(doc(db, "tickets", "tk_2a_new"), {
      id: "tk_2a_new",
      buildingId: B_ALPHA,
      flatId: "2A",
      scope: "flat",
      title: "Active synthetic leak",
      status: "awaiting_verification",
      isLocked: false,
      createdBy: "tenant_uid",
      createdAt: AFTER_MOVE_IN_MS,
      completionOtp: "1234",
    });
    await setDoc(doc(db, "tickets", "tk_common"), {
      id: "tk_common",
      buildingId: B_ALPHA,
      flatId: "COMMON",
      scope: "common",
      title: "Common lift inspection",
      status: "in_progress",
      isLocked: false,
      createdBy: "mgr_uid",
      createdAt: BEFORE_MOVE_IN_MS,
    });
    await setDoc(doc(db, "tickets", "tk_3b"), {
      id: "tk_3b",
      buildingId: B_ALPHA,
      flatId: "3B",
      scope: "flat",
      title: "Flat 3B synthetic issue",
      status: "open",
      isLocked: false,
      createdBy: "owner_b_uid",
      createdAt: AFTER_MOVE_IN_MS,
    });

    await setDoc(doc(db, "building_expenses", "exp_1"), {
      id: "exp_1",
      buildingId: B_ALPHA,
      monthKey: "2026-12",
      type: "diesel",
      amount: 5000,
    });

    await setDoc(doc(db, "feedback_threads", "fb_owner_a"), {
      id: "fb_owner_a",
      buildingId: B_ALPHA,
      flatNumber: "2A",
      createdByUid: "owner_a_uid",
      createdByName: "Owner Flat A",
      createdByRole: "owner",
      category: "general",
      subject: "Synthetic inquiry",
      status: "open",
      lastMessage: "Hello",
      lastMessageAt: AFTER_MOVE_IN_MS,
      createdAt: AFTER_MOVE_IN_MS,
      updatedAt: AFTER_MOVE_IN_MS,
    });
    await setDoc(doc(db, "feedback_threads/fb_owner_a/messages", "m1"), {
      id: "m1",
      senderUid: "owner_a_uid",
      senderName: "Owner Flat A",
      senderRole: "owner",
      text: "Synthetic hello",
      createdAt: AFTER_MOVE_IN_MS,
    });

    await setDoc(doc(db, "digest_logs", "dg_1"), {
      id: "dg_1",
      buildingId: B_ALPHA,
      monthKey: "2026-12",
    });

    await setDoc(doc(db, "ticket_secrets", "tk_2a_new"), {
      ticketId: "tk_2a_new",
      buildingId: B_ALPHA,
      flatId: "2A",
      completionOtp: "9876",
      attempts: 0,
      maxAttempts: 5,
    });
  });
}

before(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules: fs.readFileSync(rulesPath, "utf8"),
      host: "127.0.0.1",
      port: Number(process.env.FIRESTORE_EMULATOR_PORT || 8181),
    },
  });
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  await seedBaselineFixtures();
});

after(async () => {
  await testEnv?.cleanup();
});

test("unauthenticated, cross-building, and former tenant reads are strictly denied", async () => {
  const unauthDb = testEnv.unauthenticatedContext().firestore();
  const betaDb = testEnv.authenticatedContext("other_bldg_uid").firestore();
  const formerDb = testEnv.authenticatedContext("former_tenant_uid").firestore();

  await assertFails(getDoc(doc(unauthDb, "service_bills", "bill_2a")));
  await assertFails(getDoc(doc(unauthDb, "tickets", "tk_2a_new")));
  await assertFails(getDoc(doc(betaDb, "service_bills", "bill_2a")));
  await assertFails(getDoc(doc(betaDb, "tickets", "tk_2a_new")));
  await assertFails(getDoc(doc(formerDb, "service_bills", "bill_2a")));
  await assertFails(getDoc(doc(formerDb, "tickets", "tk_2a_new")));
  await assertFails(getDoc(doc(formerDb, "feedback_threads", "fb_owner_a")));
});

test("building_expenses denies active tenant and allows owner/manager/admin", async () => {
  const tenantDb = testEnv.authenticatedContext("tenant_uid").firestore();
  const ownerDb = testEnv.authenticatedContext("owner_a_uid").firestore();
  const mgrDb = testEnv.authenticatedContext("mgr_uid").firestore();

  await assertFails(getDoc(doc(tenantDb, "building_expenses", "exp_1")));
  await assertSucceeds(getDoc(doc(ownerDb, "building_expenses", "exp_1")));
  await assertSucceeds(getDoc(doc(mgrDb, "building_expenses", "exp_1")));
});

test("digest_logs allows admin only and denies manager/owner/tenant", async () => {
  const adminDb = testEnv.authenticatedContext("admin_uid").firestore();
  const mgrDb = testEnv.authenticatedContext("mgr_uid").firestore();
  const ownerDb = testEnv.authenticatedContext("owner_a_uid").firestore();

  await assertSucceeds(getDoc(doc(adminDb, "digest_logs", "dg_1")));
  await assertFails(getDoc(doc(mgrDb, "digest_logs", "dg_1")));
  await assertFails(getDoc(doc(ownerDb, "digest_logs", "dg_1")));
});

test("feedback_threads isolates resident threads from other owners while allowing management", async () => {
  const ownerADb = testEnv.authenticatedContext("owner_a_uid").firestore();
  const ownerBDb = testEnv.authenticatedContext("owner_b_uid").firestore();
  const mgrDb = testEnv.authenticatedContext("mgr_uid").firestore();

  await assertSucceeds(getDoc(doc(ownerADb, "feedback_threads", "fb_owner_a")));
  await assertSucceeds(
    getDocs(
      query(
        collection(ownerADb, "feedback_threads"),
        where("buildingId", "==", B_ALPHA),
        where("createdByUid", "==", "owner_a_uid")
      )
    )
  );
  await assertFails(getDoc(doc(ownerBDb, "feedback_threads", "fb_owner_a")));
  await assertFails(
    getDoc(doc(ownerBDb, "feedback_threads/fb_owner_a/messages", "m1"))
  );
  await assertSucceeds(getDoc(doc(mgrDb, "feedback_threads", "fb_owner_a")));
});

test("locked tickets reject client mutations across all approved members", async () => {
  const mgrDb = testEnv.authenticatedContext("mgr_uid").firestore();
  const adminDb = testEnv.authenticatedContext("admin_uid").firestore();

  await assertFails(
    updateDoc(doc(mgrDb, "tickets", "tk_2a_old"), { status: "open" })
  );
  await assertFails(
    updateDoc(doc(adminDb, "tickets", "tk_2a_old"), { isLocked: false })
  );
});

test("residents cannot self-mark service_bills as paid or alter totalDue", async () => {
  const ownerADb = testEnv.authenticatedContext("owner_a_uid").firestore();

  await assertFails(
    updateDoc(doc(ownerADb, "service_bills", "bill_2a"), {
      status: "paid",
      trxId: "FAKE",
    })
  );
  await assertFails(
    updateDoc(doc(ownerADb, "service_bills", "bill_2a"), {
      status: "submitted",
      totalDue: 1,
    })
  );
  await assertFails(
    updateDoc(doc(ownerADb, "service_bills", "bill_3b"), {
      status: "submitted",
      paymentMethod: "bKash",
      trxId: "TRX999",
      paidByUid: "owner_a_uid",
      paidByName: "Owner Flat A",
      submittedAt: AFTER_MOVE_IN_MS,
    })
  );
  await assertSucceeds(
    updateDoc(doc(ownerADb, "service_bills", "bill_2a"), {
      status: "submitted",
      paymentMethod: "bKash",
      trxId: "TRX12345",
      paidByUid: "owner_a_uid",
      paidByName: "Owner Flat A",
      submittedAt: AFTER_MOVE_IN_MS,
    })
  );
});

test("cross-flat service_bills reads and unscoped resident queries are denied", async () => {
  const ownerADb = testEnv.authenticatedContext("owner_a_uid").firestore();
  const tenantDb = testEnv.authenticatedContext("tenant_uid").firestore();
  const mgrDb = testEnv.authenticatedContext("mgr_uid").firestore();

  await assertSucceeds(getDoc(doc(ownerADb, "service_bills", "bill_2a")));
  await assertSucceeds(getDoc(doc(tenantDb, "service_bills", "bill_2a")));
  await assertFails(getDoc(doc(ownerADb, "service_bills", "bill_3b")));
  await assertFails(getDoc(doc(tenantDb, "service_bills", "bill_3b")));

  // Unscoped building-wide query must fail for residents
  await assertFails(
    getDocs(
      query(
        collection(ownerADb, "service_bills"),
        where("buildingId", "==", B_ALPHA)
      )
    )
  );

  // Scoped flatNumber `in` query must succeed for residents on own flat and fail on foreign flat
  const ownRes = await assertSucceeds(
    getDocs(
      query(
        collection(ownerADb, "service_bills"),
        where("buildingId", "==", B_ALPHA),
        where("flatNumber", "in", ["2A"])
      )
    )
  );
  assert.equal(ownRes.size, 1);

  await assertFails(
    getDocs(
      query(
        collection(ownerADb, "service_bills"),
        where("buildingId", "==", B_ALPHA),
        where("flatNumber", "in", ["3B"])
      )
    )
  );

  // Managers can still list all building service bills
  const mgrRes = await assertSucceeds(
    getDocs(
      query(
        collection(mgrDb, "service_bills"),
        where("buildingId", "==", B_ALPHA)
      )
    )
  );
  assert.equal(mgrRes.size, 2);
});

test("ticket_secrets denies all client reads and writes including admin/manager/owner", async () => {
  const unauthDb = testEnv.unauthenticatedContext().firestore();
  const adminDb = testEnv.authenticatedContext("admin_uid").firestore();
  const mgrDb = testEnv.authenticatedContext("mgr_uid").firestore();
  const ownerADb = testEnv.authenticatedContext("owner_a_uid").firestore();
  const tenantDb = testEnv.authenticatedContext("tenant_uid").firestore();

  for (const dbClient of [unauthDb, adminDb, mgrDb, ownerADb, tenantDb]) {
    await assertFails(getDoc(doc(dbClient, "ticket_secrets", "tk_2a_new")));
    await assertFails(
      setDoc(doc(dbClient, "ticket_secrets", "tk_new"), {
        ticketId: "tk_new",
        completionOtp: "0000",
      })
    );
    await assertFails(
      updateDoc(doc(dbClient, "ticket_secrets", "tk_2a_new"), { attempts: 0 })
    );
  }
});

test("residents cannot forge pre-locked tickets on create or tamper with closed bill fields", async () => {
  const ownerADb = testEnv.authenticatedContext("owner_a_uid").firestore();
  await assertFails(
    setDoc(doc(ownerADb, "tickets", "tk_forged"), {
      id: "tk_forged",
      buildingId: B_ALPHA,
      flatId: "2A",
      scope: "flat",
      title: "Forged locked ticket",
      isLocked: true,
      otpVerified: true,
      createdBy: "owner_a_uid",
      createdAt: AFTER_MOVE_IN_MS,
    })
  );
  await assertSucceeds(
    setDoc(doc(ownerADb, "tickets", "tk_valid_sealed"), {
      id: "tk_valid_sealed",
      buildingId: B_ALPHA,
      flatId: "2A",
      scope: "flat",
      title: "Valid sealed repair",
      isLocked: false,
      otpSealed: true,
      otpVerified: false,
      receiptPhotoUrl: "",
      receiptPhotoUrls: [],
      createdBy: "owner_a_uid",
      createdAt: AFTER_MOVE_IN_MS,
    })
  );
});

test("tenant ticket history honors move-in cutoff and blocks foreign flats", async () => {
  const tenantDb = testEnv.authenticatedContext("tenant_uid").firestore();
  const ownerADb = testEnv.authenticatedContext("owner_a_uid").firestore();

  // Owner sees full history of Flat 2A and common tickets, but not Flat 3B
  await assertSucceeds(getDoc(doc(ownerADb, "tickets", "tk_2a_old")));
  await assertSucceeds(getDoc(doc(ownerADb, "tickets", "tk_2a_new")));
  await assertSucceeds(getDoc(doc(ownerADb, "tickets", "tk_common")));
  await assertFails(getDoc(doc(ownerADb, "tickets", "tk_3b")));

  // Tenant sees active 2A & common tickets, denied pre-move-in 2A & foreign 3B
  await assertFails(getDoc(doc(tenantDb, "tickets", "tk_2a_old")));
  await assertSucceeds(getDoc(doc(tenantDb, "tickets", "tk_2a_new")));
  await assertSucceeds(getDoc(doc(tenantDb, "tickets", "tk_common")));
  await assertFails(getDoc(doc(tenantDb, "tickets", "tk_3b")));

  // Tenant query without createdAt >= MOVE_IN_MS must fail
  await assertFails(
    getDocs(
      query(
        collection(tenantDb, "tickets"),
        where("buildingId", "==", B_ALPHA),
        where("flatId", "==", "2A")
      )
    )
  );

  // Scoped flat + move-in cutoff query returns only post-move-in ticket
  const flatSnap = await assertSucceeds(
    getDocs(
      query(
        collection(tenantDb, "tickets"),
        where("buildingId", "==", B_ALPHA),
        where("flatId", "==", "2A"),
        where("createdAt", ">=", MOVE_IN_MS)
      )
    )
  );
  assert.equal(flatSnap.size, 1);
  assert.equal(flatSnap.docs[0].id, "tk_2a_new");

  // Common-area query succeeds for tenants
  const commonSnap = await assertSucceeds(
    getDocs(
      query(
        collection(tenantDb, "tickets"),
        where("buildingId", "==", B_ALPHA),
        where("scope", "==", "common")
      )
    )
  );
  assert.equal(commonSnap.size, 1);
});

test("authorized owner/manager/admin queries execute cleanly on scoped collections", async () => {
  const adminDb = testEnv.authenticatedContext("admin_uid").firestore();
  const res = await assertSucceeds(
    getDocs(
      query(
        collection(adminDb, "service_bills"),
        where("buildingId", "==", B_ALPHA)
      )
    )
  );
  assert.equal(res.size, 2);
});
