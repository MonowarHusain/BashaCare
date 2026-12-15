import process from "node:process";
import { initializeApp, getApps } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

const AUTH_HOST = process.env.FIREBASE_AUTH_EMULATOR_HOST || "127.0.0.1:9099";
const FS_HOST = process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8080";

process.env.FIRESTORE_EMULATOR_HOST = FS_HOST;
process.env.FIREBASE_AUTH_EMULATOR_HOST = AUTH_HOST;

const projectId = process.env.FIREBASE_PROJECT_ID || "bashacare-2f65e";
const app = getApps().length === 0 ? initializeApp({ projectId }) : getApps()[0];
const db = getFirestore(app);
const adminAuthSdk = getAuth(app);

async function ensureSyntheticUser(email, password, displayName) {
  try {
    const existing = await adminAuthSdk.getUserByEmail(email);
    await adminAuthSdk.deleteUser(existing.uid);
  } catch (_) {}

  const created = await adminAuthSdk.createUser({
    email,
    password,
    displayName,
    emailVerified: true
  });
  return created;
}

async function main() {
  console.log("Seeding synthetic test accounts & data to emulators...");

  const adminAuth = await ensureSyntheticUser("admin@bashacare.test", "Password123!", "Demo Admin");
  const mgrAuth = await ensureSyntheticUser("manager@bashacare.test", "Password123!", "Demo Manager");
  const ownerAuth = await ensureSyntheticUser("owner@bashacare.test", "Password123!", "Demo Owner");
  const tenantAuth = await ensureSyntheticUser("tenant@bashacare.test", "Password123!", "Demo Tenant");

  const adminToken = await adminAuthSdk.createCustomToken(adminAuth.uid);
  const mgrToken = await adminAuthSdk.createCustomToken(mgrAuth.uid);
  const ownerToken = await adminAuthSdk.createCustomToken(ownerAuth.uid);
  const tenantToken = await adminAuthSdk.createCustomToken(tenantAuth.uid);

  console.log("Synthetic uids:", {
    admin: adminAuth.uid,
    manager: mgrAuth.uid,
    owner: ownerAuth.uid,
    tenant: tenantAuth.uid
  });

  const bId = "bldg_demo";
  const now = Date.now();

  // Building
  await db.collection("buildings").doc(bId).set({
    buildingId: bId,
    apartmentCode: "DEMO1234",
    name: "Green Heights Apartment",
    address: "House 12, Road 5, Dhanmondi, Dhaka",
    createdBy: adminAuth.uid,
    createdAt: now,
  });

  // Users
  await db.collection("users").doc(adminAuth.uid).set({
    uid: adminAuth.uid,
    fullName: "Demo Admin",
    username: "demo_admin",
    email: "admin@bashacare.test",
    phone: "01711111111",
    customToken: adminToken,
    activeBuildingId: bId,
    mustChangePassword: false,
    memberships: {
      [bId]: { buildingId: bId, role: "admin", flatId: "OFFICE", flatIds: ["OFFICE"], status: "approved", isFoundingOwner: true }
    }
  });

  await db.collection("users").doc(mgrAuth.uid).set({
    uid: mgrAuth.uid,
    fullName: "Demo Manager",
    username: "demo_manager",
    email: "manager@bashacare.test",
    phone: "01722222222",
    customToken: mgrToken,
    activeBuildingId: bId,
    mustChangePassword: false,
    memberships: {
      [bId]: { buildingId: bId, role: "manager", flatId: "MGR1", flatIds: ["MGR1"], status: "approved" }
    }
  });

  await db.collection("users").doc(ownerAuth.uid).set({
    uid: ownerAuth.uid,
    fullName: "Demo Owner",
    username: "demo_owner",
    email: "owner@bashacare.test",
    phone: "01733333333",
    customToken: ownerToken,
    activeBuildingId: bId,
    mustChangePassword: false,
    memberships: {
      [bId]: { buildingId: bId, role: "owner", flatId: "4A", flatIds: ["4A"], status: "approved" }
    }
  });

  await db.collection("users").doc(tenantAuth.uid).set({
    uid: tenantAuth.uid,
    fullName: "Demo Tenant",
    username: "demo_tenant",
    email: "tenant@bashacare.test",
    phone: "01744444444",
    customToken: tenantToken,
    activeBuildingId: bId,
    mustChangePassword: false,
    memberships: {
      [bId]: {
        buildingId: bId,
        role: "tenant",
        flatId: "4A",
        flatIds: ["4A"],
        status: "approved",
        tenantMoveInDate: now - 30 * 86400000
      }
    }
  });

  // Flats
  await db.collection("flats").doc(`${bId}_4A`).set({
    docId: `${bId}_4A`,
    buildingId: bId,
    flatNumber: "4A",
    ownerId: ownerAuth.uid,
    activeTenantId: tenantAuth.uid,
    tenantMoveInDate: now - 30 * 86400000
  });

  // Tickets
  await db.collection("tickets").doc("tk_repair_101").set({
    id: "tk_repair_101",
    buildingId: bId,
    flatId: "4A",
    title: "Water leakage in kitchen sink",
    description: "Pipe joint is leaking under kitchen sink",
    category: "Plumbing",
    scope: "flat",
    isInterFlat: false,
    status: "open",
    createdBy: tenantAuth.uid,
    createdAt: now - 3600000,
    completionOtp: "4829",
    partsCost: 0,
    laborCost: 0,
    totalCost: 0,
    chargedTo: "flat",
    paidFrom: "petty_cash"
  });

  await db.collection("tickets").doc("tk_interflat_102").set({
    id: "tk_interflat_102",
    buildingId: bId,
    flatId: "4A",
    title: "Seepage from flat 5A bathroom",
    description: "Ceiling dampness in master bathroom",
    category: "Civil",
    scope: "flat",
    isInterFlat: true,
    status: "awaiting_approval",
    createdBy: tenantAuth.uid,
    createdAt: now - 7200000,
    completionOtp: "1234",
    partsCost: 2000,
    laborCost: 1000,
    totalCost: 3000,
    vendorName: "Kamal Plumber",
    vendorPhone: "01711223344",
    chargedTo: "flat",
    paidFrom: "petty_cash"
  });

  // Bills
  await db.collection("service_bills").doc("bill_4a_2026_12_paid").set({
    id: "bill_4a_2026_12_paid",
    buildingId: bId,
    monthKey: "2026-12",
    flatNumber: "4A",
    baseCharge: 4000,
    wasaShare: 500,
    generatorShare: 400,
    otherCharge: 100,
    totalDue: 5000,
    status: "paid",
    paymentMethod: "bKash (Sandbox)",
    receiptNumber: "DEMO-RCP-202612-001",
    paidByName: "Demo Owner",
    verifiedByName: "Demo Admin",
    verifiedAt: now - 1000,
    createdAt: now - 86400000
  });

  await db.collection("service_bills").doc("bill_4a_2026_11_unpaid").set({
    id: "bill_4a_2026_11_unpaid",
    buildingId: bId,
    monthKey: "2026-11",
    flatNumber: "4A",
    baseCharge: 4000,
    wasaShare: 500,
    generatorShare: 400,
    otherCharge: 0,
    totalDue: 4900,
    status: "unpaid",
    createdAt: now - 30 * 86400000
  });

  // Feedback Threads & Conversations
  await db.collection("feedback_threads").doc("conv_tk_repair_101").set({
    id: "conv_tk_repair_101",
    ticketId: "tk_repair_101",
    buildingId: bId,
    category: "future_issue",
    subject: "Kitchen Sink Leak Followup",
    createdByUid: tenantAuth.uid,
    residentUid: tenantAuth.uid,
    residentName: "Demo Tenant",
    status: "open",
    unreadByAdmin: true,
    unreadByResident: false,
    updatedAt: now - 60000,
    lastMessage: "Hi Manager, when will the plumber visit?"
  });

  await db.collection("feedback_threads").doc("conv_tk_repair_101").collection("messages").doc("msg_1").set({
    id: "msg_1",
    senderUid: tenantAuth.uid,
    senderName: "Demo Tenant",
    senderRole: "tenant",
    text: "Hi Manager, when will the plumber visit?",
    createdAt: now - 60000,
    readAtByUid: { [tenantAuth.uid]: now - 60000 }
  });

  console.log("Seeding completed successfully!");
  console.log("Synthetic Accounts:");
  console.log("  Admin:   admin@bashacare.test   / Password123!");
  console.log("  Manager: manager@bashacare.test / Password123!");
  console.log("  Owner:   owner@bashacare.test   / Password123!");
  console.log("  Tenant:  tenant@bashacare.test  / Password123!");
}

main().catch(err => {
  console.error("Seeding failed:", err);
  process.exit(1);
});
