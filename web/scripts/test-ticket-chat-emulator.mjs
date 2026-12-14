import test, { after, before, beforeEach } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const rulesPath = path.join(repoRoot, "firebase/firestore.rules");

const externalModulesRoot =
  process.env.RULES_UNIT_TESTING_ROOT || "/tmp/firebase-sec-test";
const pkgJsonTarget = path.join(externalModulesRoot, "package.json");
if (!fs.existsSync(pkgJsonTarget)) {
  console.error(
    `Missing isolated test dependencies at ${externalModulesRoot}. Install @firebase/rules-unit-testing outside the repo.`
  );
  process.exit(1);
}

const req = createRequire(pkgJsonTarget);
const { initializeTestEnvironment, assertFails, assertSucceeds } = req(
  "@firebase/rules-unit-testing"
);
const {
  collection,
  deleteDoc,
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

async function seedFixtures() {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();

    const users = [
      {
        uid: "admin_uid",
        fullName: "Admin User",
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
        fullName: "Manager User",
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
        uid: "owner_2a_uid",
        fullName: "Owner 2A",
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
        uid: "tenant_2a_uid",
        fullName: "Tenant 2A",
        role: "tenant",
        activeBuildingId: B_ALPHA,
        memberships: {
          [B_ALPHA]: {
            buildingId: B_ALPHA,
            role: "tenant",
            flatId: "2A",
            flatIds: ["2A"],
            status: "approved",
            tenantMoveInDate: MOVE_IN_MS,
          },
        },
      },
      {
        uid: "owner_3b_uid",
        fullName: "Owner 3B",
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
        uid: "former_tenant_2a_uid",
        fullName: "Former Tenant 2A",
        role: "tenant",
        activeBuildingId: B_ALPHA,
        memberships: {
          [B_ALPHA]: {
            buildingId: B_ALPHA,
            role: "tenant",
            flatId: "4C",
            flatIds: ["4C"],
            status: "approved",
            tenantMoveInDate: MOVE_IN_MS,
          },
        },
      },
      {
        uid: "beta_owner_uid",
        fullName: "Beta Owner",
        role: "owner",
        activeBuildingId: B_BETA,
        memberships: {
          [B_BETA]: {
            buildingId: B_BETA,
            role: "owner",
            flatId: "2A",
            flatIds: ["2A"],
            status: "approved",
            isFoundingOwner: false,
          },
        },
      },
    ];

    for (const u of users) {
      await setDoc(doc(db, "users", u.uid), u);
    }

    // Post-move-in flat ticket for 2A
    await setDoc(doc(db, "tickets", "tk_2a_after"), {
      id: "tk_2a_after",
      buildingId: B_ALPHA,
      flatId: "2A",
      scope: "flat",
      title: "Kitchen tap leak",
      status: "open",
      createdBy: "owner_2a_uid",
      createdAt: AFTER_MOVE_IN_MS,
    });

    // Pre-move-in flat ticket for 2A
    await setDoc(doc(db, "tickets", "tk_2a_before"), {
      id: "tk_2a_before",
      buildingId: B_ALPHA,
      flatId: "2A",
      scope: "flat",
      title: "Old pipe leak",
      status: "completed",
      isLocked: true,
      createdBy: "owner_2a_uid",
      createdAt: BEFORE_MOVE_IN_MS,
    });

    // Common-area ticket raised by owner_2a_uid
    await setDoc(doc(db, "tickets", "tk_common_2a"), {
      id: "tk_common_2a",
      buildingId: B_ALPHA,
      flatId: "COMMON",
      scope: "common",
      title: "Lift door noise",
      status: "open",
      createdBy: "owner_2a_uid",
      createdAt: AFTER_MOVE_IN_MS,
    });

    // Existing seeded thread on pre-move-in ticket + proxy flat thread + general thread
    await setDoc(doc(db, "feedback_threads", "ticket_tk_2a_before"), {
      id: "ticket_tk_2a_before",
      conversationType: "ticket",
      category: "repair_ticket",
      buildingId: B_ALPHA,
      ticketId: "tk_2a_before",
      ticketTitle: "Old pipe leak",
      ticketStatus: "completed",
      ticketScope: "flat",
      ticketCreatedAt: BEFORE_MOVE_IN_MS,
      flatNumber: "2A",
      residentUid: "owner_2a_uid",
      participantUids: ["owner_2a_uid", "former_tenant_2a_uid"],
      createdByUid: "owner_2a_uid",
      createdByName: "Owner 2A",
      createdByRole: "owner",
      subject: "Old pipe leak",
      status: "open",
      lastMessage: "Old repair note",
      lastMessageAt: BEFORE_MOVE_IN_MS + 1000,
      unreadByAdmin: false,
      unreadByResident: false,
      readAtByUid: { owner_2a_uid: BEFORE_MOVE_IN_MS + 1000 },
      createdAt: BEFORE_MOVE_IN_MS + 1000,
      updatedAt: BEFORE_MOVE_IN_MS + 1000,
    });

    await setDoc(
      doc(db, "feedback_threads", "ticket_tk_2a_before", "messages", "m1"),
      {
        id: "m1",
        senderUid: "owner_2a_uid",
        senderName: "Owner 2A",
        senderRole: "owner",
        text: "Old repair note",
        createdAt: BEFORE_MOVE_IN_MS + 1000,
      }
    );

    // Seed common-area conversation for owner_2a_uid
    await setDoc(doc(db, "feedback_threads", "ticket_tk_common_2a"), {
      id: "ticket_tk_common_2a",
      conversationType: "ticket",
      category: "repair_ticket",
      buildingId: B_ALPHA,
      ticketId: "tk_common_2a",
      ticketTitle: "Lift door noise",
      ticketStatus: "open",
      ticketScope: "common",
      ticketCreatedAt: AFTER_MOVE_IN_MS,
      flatNumber: "COMMON",
      residentUid: "owner_2a_uid",
      participantUids: ["owner_2a_uid"],
      createdByUid: "owner_2a_uid",
      createdByName: "Owner 2A",
      createdByRole: "owner",
      subject: "Lift door noise",
      status: "open",
      lastMessage: "Loud vibration at floor 4",
      lastMessageAt: AFTER_MOVE_IN_MS + 500,
      unreadByAdmin: true,
      unreadByResident: false,
      readAtByUid: { owner_2a_uid: AFTER_MOVE_IN_MS + 500 },
      createdAt: AFTER_MOVE_IN_MS + 500,
      updatedAt: AFTER_MOVE_IN_MS + 500,
    });

    // Legacy general feedback thread
    await setDoc(doc(db, "feedback_threads", "gen_3b_1"), {
      id: "gen_3b_1",
      buildingId: B_ALPHA,
      createdByUid: "owner_3b_uid",
      createdByName: "Owner 3B",
      createdByRole: "owner",
      flatNumber: "3B",
      category: "feedback",
      subject: "Main gate lighting",
      status: "open",
      lastMessage: "Need brighter LED at gate",
      lastMessageAt: AFTER_MOVE_IN_MS,
      lastSenderRole: "owner",
      unreadByAdmin: true,
      unreadByResident: false,
      createdAt: AFTER_MOVE_IN_MS,
      updatedAt: AFTER_MOVE_IN_MS,
    });
  });
}

before(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules: fs.readFileSync(rulesPath, "utf8"),
    },
  });
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  await seedFixtures();
});

after(async () => {
  if (testEnv) {
    await testEnv.cleanup();
  }
});

test("F1-W.03.1 Authorized resident creates 1-to-1 ticket thread & sends valid message; spoofed ticketId rejected", async () => {
  const ownerDb = testEnv.authenticatedContext("owner_2a_uid").firestore();

  await assertSucceeds(
    setDoc(doc(ownerDb, "feedback_threads", "ticket_tk_2a_after"), {
      id: "ticket_tk_2a_after",
      conversationType: "ticket",
      category: "repair_ticket",
      buildingId: B_ALPHA,
      ticketId: "tk_2a_after",
      ticketTitle: "Kitchen tap leak",
      ticketStatus: "open",
      ticketScope: "flat",
      ticketCreatedAt: AFTER_MOVE_IN_MS,
      flatNumber: "2A",
      residentUid: "owner_2a_uid",
      participantUids: ["owner_2a_uid"],
      createdByUid: "owner_2a_uid",
      createdByName: "Owner 2A",
      createdByRole: "owner",
      subject: "Kitchen tap leak",
      status: "open",
      lastMessage: "Still dripping",
      lastMessageAt: AFTER_MOVE_IN_MS + 1000,
      unreadByAdmin: true,
      unreadByResident: false,
      readAtByUid: { owner_2a_uid: AFTER_MOVE_IN_MS + 1000 },
      createdAt: AFTER_MOVE_IN_MS + 1000,
      updatedAt: AFTER_MOVE_IN_MS + 1000,
    })
  );

  // Duplicate arbitrary ID pointing to ticket is denied
  await assertFails(
    setDoc(doc(ownerDb, "feedback_threads", "ticket_spoof_id"), {
      id: "ticket_spoof_id",
      conversationType: "ticket",
      category: "repair_ticket",
      buildingId: B_ALPHA,
      ticketId: "tk_2a_after",
      ticketCreatedAt: AFTER_MOVE_IN_MS,
      flatNumber: "2A",
      createdByUid: "owner_2a_uid",
      status: "open",
      subject: "Spoof",
    })
  );

  // Non-existent ticket is denied
  await assertFails(
    setDoc(doc(ownerDb, "feedback_threads", "ticket_does_not_exist"), {
      id: "ticket_does_not_exist",
      conversationType: "ticket",
      category: "repair_ticket",
      buildingId: B_ALPHA,
      ticketId: "does_not_exist",
      ticketCreatedAt: AFTER_MOVE_IN_MS,
      flatNumber: "2A",
      createdByUid: "owner_2a_uid",
      status: "open",
      subject: "Missing ticket",
    })
  );
});

test("F1-W.03.2 Common-area ticket conversation strictly excludes other same-building residents (owner_3b)", async () => {
  const owner2aDb = testEnv.authenticatedContext("owner_2a_uid").firestore();
  const owner3bDb = testEnv.authenticatedContext("owner_3b_uid").firestore();
  const mgrDb = testEnv.authenticatedContext("mgr_uid").firestore();

  await assertSucceeds(
    getDoc(doc(owner2aDb, "feedback_threads", "ticket_tk_common_2a"))
  );
  await assertSucceeds(
    getDoc(doc(mgrDb, "feedback_threads", "ticket_tk_common_2a"))
  );
  await assertFails(
    getDoc(doc(owner3bDb, "feedback_threads", "ticket_tk_common_2a"))
  );
  await assertFails(
    setDoc(
      doc(owner3bDb, "feedback_threads", "ticket_tk_common_2a", "messages", "bad1"),
      {
        id: "bad1",
        senderUid: "owner_3b_uid",
        senderName: "Owner 3B",
        senderRole: "owner",
        text: "Peeking common chat",
        createdAt: AFTER_MOVE_IN_MS + 1000,
      }
    )
  );
});

test("F1-W.03.3 Cross-flat, cross-building, pre-move-in tenant, and former flat tenant are all denied", async () => {
  const owner3bDb = testEnv.authenticatedContext("owner_3b_uid").firestore();
  const betaOwnerDb = testEnv.authenticatedContext("beta_owner_uid").firestore();
  const tenant2aDb = testEnv.authenticatedContext("tenant_2a_uid").firestore();
  const formerTenantDb = testEnv
    .authenticatedContext("former_tenant_2a_uid")
    .firestore();

  // Pre-move-in tenant cannot read or write thread before move-in date
  await assertFails(
    getDoc(doc(tenant2aDb, "feedback_threads", "ticket_tk_2a_before"))
  );
  await assertFails(
    getDoc(
      doc(tenant2aDb, "feedback_threads", "ticket_tk_2a_before", "messages", "m1")
    )
  );

  // Former tenant moved from 2A to 4C: even if listed in participantUids, flat no longer matches
  await assertFails(
    getDoc(doc(formerTenantDb, "feedback_threads", "ticket_tk_2a_before"))
  );

  // Cross-flat and cross-building residents denied
  await assertFails(
    getDoc(doc(owner3bDb, "feedback_threads", "ticket_tk_2a_before"))
  );
  await assertFails(
    getDoc(doc(betaOwnerDb, "feedback_threads", "ticket_tk_2a_before"))
  );
});

test("F1-W.03.4 Message spoofing, update/delete, and peer readAtByUid tampering are denied; self readAtByUid update allowed", async () => {
  const owner2aDb = testEnv.authenticatedContext("owner_2a_uid").firestore();
  const mgrDb = testEnv.authenticatedContext("mgr_uid").firestore();
  const adminDb = testEnv.authenticatedContext("admin_uid").firestore();

  // Owner cannot spoof senderRole: "admin"
  await assertFails(
    setDoc(
      doc(owner2aDb, "feedback_threads", "ticket_tk_common_2a", "messages", "spoof_role"),
      {
        id: "spoof_role",
        senderUid: "owner_2a_uid",
        senderName: "Owner 2A",
        senderRole: "admin",
        text: "Pretending to be admin",
        createdAt: AFTER_MOVE_IN_MS + 1000,
      }
    )
  );

  // Manager sends legitimate reply
  await assertSucceeds(
    setDoc(
      doc(mgrDb, "feedback_threads", "ticket_tk_common_2a", "messages", "mgr_msg_1"),
      {
        id: "mgr_msg_1",
        senderUid: "mgr_uid",
        senderName: "Manager User",
        senderRole: "manager",
        text: "Technician dispatched.",
        createdAt: AFTER_MOVE_IN_MS + 2000,
      }
    )
  );

  // Messages are immutable (cannot update or delete)
  await assertFails(
    updateDoc(
      doc(mgrDb, "feedback_threads", "ticket_tk_common_2a", "messages", "mgr_msg_1"),
      { text: "Edited text" }
    )
  );
  await assertFails(
    deleteDoc(
      doc(adminDb, "feedback_threads", "ticket_tk_common_2a", "messages", "mgr_msg_1")
    )
  );

  // Manager can stamp ONLY their own readAtByUid entry without touching owner_2a_uid
  await assertSucceeds(
    updateDoc(doc(mgrDb, "feedback_threads", "ticket_tk_common_2a"), {
      "readAtByUid.mgr_uid": AFTER_MOVE_IN_MS + 3000,
      updatedAt: AFTER_MOVE_IN_MS + 3000,
    })
  );

  // Manager cannot forge admin's readAtByUid key
  await assertFails(
    updateDoc(doc(mgrDb, "feedback_threads", "ticket_tk_common_2a"), {
      "readAtByUid.admin_uid": AFTER_MOVE_IN_MS + 3000,
      updatedAt: AFTER_MOVE_IN_MS + 3000,
    })
  );
});

test("F1-W.03.5 Legacy general feedback threads remain backward compatible for residents and managers", async () => {
  const owner3bDb = testEnv.authenticatedContext("owner_3b_uid").firestore();
  const owner2aDb = testEnv.authenticatedContext("owner_2a_uid").firestore();
  const mgrDb = testEnv.authenticatedContext("mgr_uid").firestore();

  await assertSucceeds(
    getDocs(
      query(
        collection(owner3bDb, "feedback_threads"),
        where("buildingId", "==", B_ALPHA),
        where("createdByUid", "==", "owner_3b_uid")
      )
    )
  );

  // Unscoped resident query across building is denied; scoped participantUids query succeeds
  await assertFails(
    getDocs(
      query(
        collection(owner3bDb, "feedback_threads"),
        where("buildingId", "==", B_ALPHA)
      )
    )
  );
  await assertSucceeds(
    getDocs(
      query(
        collection(owner2aDb, "feedback_threads"),
        where("buildingId", "==", B_ALPHA),
        where("participantUids", "array-contains", "owner_2a_uid")
      )
    )
  );

  await assertFails(getDoc(doc(owner2aDb, "feedback_threads", "gen_3b_1")));

  await assertSucceeds(
    updateDoc(doc(mgrDb, "feedback_threads", "gen_3b_1"), {
      status: "resolved",
      unreadByAdmin: false,
      updatedAt: AFTER_MOVE_IN_MS + 5000,
    })
  );
});

test("F1-W.03.6 Closed ticket chat allows follow-up messages & resolution toggles without mutating locked repair ticket; invalid payloads denied", async () => {
  const owner2aDb = testEnv.authenticatedContext("owner_2a_uid").firestore();
  const mgrDb = testEnv.authenticatedContext("mgr_uid").firestore();
  const adminDb = testEnv.authenticatedContext("admin_uid").firestore();

  // Owner and Admin can exchange post-closure messages on locked ticket_tk_2a_before
  await assertSucceeds(
    setDoc(
      doc(owner2aDb, "feedback_threads", "ticket_tk_2a_before", "messages", "post_lock_1"),
      {
        id: "post_lock_1",
        senderUid: "owner_2a_uid",
        senderName: "Owner 2A",
        senderRole: "owner",
        text: "Follow-up after closure: drip returned slightly.",
        createdAt: AFTER_MOVE_IN_MS + 6000,
      }
    )
  );
  await assertSucceeds(
    setDoc(
      doc(adminDb, "feedback_threads", "ticket_tk_2a_before", "messages", "post_lock_2"),
      {
        id: "post_lock_2",
        senderUid: "admin_uid",
        senderName: "Admin User",
        senderRole: "admin",
        text: "Acknowledged. Plumber will inspect under warranty.",
        createdAt: AFTER_MOVE_IN_MS + 7000,
      }
    )
  );

  // Empty or oversized (>2000 chars) messages denied by rules
  await assertFails(
    setDoc(
      doc(owner2aDb, "feedback_threads", "ticket_tk_2a_before", "messages", "empty_msg"),
      {
        id: "empty_msg",
        senderUid: "owner_2a_uid",
        senderName: "Owner 2A",
        senderRole: "owner",
        text: "",
        createdAt: AFTER_MOVE_IN_MS + 8000,
      }
    )
  );
  await assertFails(
    setDoc(
      doc(owner2aDb, "feedback_threads", "ticket_tk_2a_before", "messages", "huge_msg"),
      {
        id: "huge_msg",
        senderUid: "owner_2a_uid",
        senderName: "Owner 2A",
        senderRole: "owner",
        text: "a".repeat(2001),
        createdAt: AFTER_MOVE_IN_MS + 8001,
      }
    )
  );

  // Resident cannot resolve thread directly; Manager can toggle open/resolved cleanly; immutable fields protected
  await assertFails(
    updateDoc(doc(owner2aDb, "feedback_threads", "ticket_tk_2a_before"), {
      status: "resolved",
      updatedAt: AFTER_MOVE_IN_MS + 9000,
    })
  );
  await assertSucceeds(
    updateDoc(doc(mgrDb, "feedback_threads", "ticket_tk_2a_before"), {
      status: "resolved",
      updatedAt: AFTER_MOVE_IN_MS + 9100,
    })
  );
  await assertFails(
    updateDoc(doc(mgrDb, "feedback_threads", "ticket_tk_2a_before"), {
      ticketId: "tampered_ticket",
      updatedAt: AFTER_MOVE_IN_MS + 9200,
    })
  );

  // Locked ticket remains 100% immutable
  const ticketSnap = await getDoc(doc(adminDb, "tickets", "tk_2a_before"));
  assert.equal(ticketSnap.data()?.isLocked, true);
  assert.equal(ticketSnap.data()?.status, "completed");
});
