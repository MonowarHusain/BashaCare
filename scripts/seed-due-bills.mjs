#!/usr/bin/env node
/**
 * One-off local Firestore seeder creating unpaid service_bills for bKash Sandbox testing.
 * Usage: node scripts/seed-due-bills.mjs
 * Never modifies existing bills whose status === "paid".
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";

function loadFirebaseAdmin() {
  const candidates = [
    import.meta.url,
    new URL("../web/package.json", import.meta.url),
  ];

  for (const base of candidates) {
    try {
      const req = createRequire(base);
      const appMod = req("firebase-admin/app");
      const firestoreMod = req("firebase-admin/firestore");
      return {
        initializeApp: appMod.initializeApp,
        cert: appMod.cert,
        getApps: appMod.getApps,
        getFirestore: firestoreMod.getFirestore,
      };
    } catch {
      // Try next candidate
    }
  }

  throw new Error(
    "Could not resolve 'firebase-admin'. Run npm install in web/ first."
  );
}

function parseDotEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return {};
  const out = {};
  const lines = fs.readFileSync(filePath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx <= 0) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    out[key] = val;
  }
  return out;
}

function normalizePrivateKey(raw) {
  return String(raw || "")
    .trim()
    .replace(/,$/, "")
    .trim()
    .replace(/^["']|["']$/g, "")
    .replace(/\\+n/g, "\n")
    .replace(/\r/g, "");
}

function loadAdminCredential(certFn) {
  const repoRoot = path.resolve(
    path.dirname(new URL(import.meta.url).pathname),
    ".."
  );
  const envLocal = parseDotEnvFile(path.join(repoRoot, "web", ".env.local"));

  // 1. Explicit Firebase Admin env vars (process.env or web/.env.local)
  const projectId =
    process.env.FIREBASE_PROJECT_ID || envLocal.FIREBASE_PROJECT_ID || "";
  const clientEmail =
    process.env.FIREBASE_CLIENT_EMAIL || envLocal.FIREBASE_CLIENT_EMAIL || "";
  const privateKey = normalizePrivateKey(
    process.env.FIREBASE_PRIVATE_KEY || envLocal.FIREBASE_PRIVATE_KEY || ""
  );
  if (projectId && clientEmail && privateKey) {
    return certFn({ projectId, clientEmail, privateKey });
  }

  // 2. Explicit GOOGLE_APPLICATION_CREDENTIALS or local serviceAccountKey.json
  const candidateFiles = [];
  if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    candidateFiles.push(process.env.GOOGLE_APPLICATION_CREDENTIALS);
  }
  candidateFiles.push(path.join(repoRoot, "serviceAccountKey.json"));
  candidateFiles.push(path.join(process.cwd(), "serviceAccountKey.json"));

  // 3. Matching firebase-adminsdk JSON in ~/Downloads for expected project ID
  const targetProjectId =
    envLocal.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "bashacare-2f65e";
  const downloadsDir = path.join(os.homedir(), "Downloads");
  if (fs.existsSync(downloadsDir)) {
    const files = fs
      .readdirSync(downloadsDir)
      .filter(
        (f) =>
          f.endsWith(".json") &&
          f.includes("firebase-adminsdk") &&
          f.includes(targetProjectId)
      )
      .sort()
      .reverse();
    for (const f of files) {
      candidateFiles.push(path.join(downloadsDir, f));
    }
  }

  for (const filePath of candidateFiles) {
    if (!filePath || !fs.existsSync(filePath)) continue;
    try {
      const parsed = JSON.parse(fs.readFileSync(filePath, "utf8"));
      if (parsed?.project_id && parsed?.client_email && parsed?.private_key) {
        return certFn(parsed);
      }
    } catch {
      // Skip unreadable JSON
    }
  }

  throw new Error(
    "No Firebase Admin credentials found. Set GOOGLE_APPLICATION_CREDENTIALS or FIREBASE_PROJECT_ID/CLIENT_EMAIL/PRIVATE_KEY."
  );
}

function isResidentialFlat(raw) {
  const clean = String(raw || "").trim().toUpperCase();
  return clean !== "" && clean !== "OFFICE" && clean !== "COMMON";
}

function collectFlatsFromMembership(mem) {
  const set = new Set();
  if (Array.isArray(mem?.flatIds)) {
    for (const f of mem.flatIds) {
      const clean = String(f || "").trim().toUpperCase();
      if (isResidentialFlat(clean)) set.add(clean);
    }
  }
  const single = String(mem?.flatId || "").trim().toUpperCase();
  if (isResidentialFlat(single)) set.add(single);
  return Array.from(set);
}

const ROLE_PRIORITY = {
  owner: 1,
  tenant: 2,
  admin: 3,
  manager: 4,
};

const BILL_TEMPLATES = {
  standard: {
    baseCharge: 1500,
    wasaShare: 250,
    generatorShare: 200,
    otherCharge: 50,
    isVacant: false,
    vacantDiscountPercent: 0,
    totalDue: 2000,
  },
  smallSandbox: {
    baseCharge: 100,
    wasaShare: 0,
    generatorShare: 0,
    otherCharge: 0,
    isVacant: false,
    vacantDiscountPercent: 0,
    totalDue: 100,
  },
  vacantDiscount: {
    baseCharge: 1500,
    wasaShare: 0,
    generatorShare: 100,
    otherCharge: 0,
    isVacant: true,
    vacantDiscountPercent: 25,
    totalDue: 1225,
  },
};

async function main() {
  const { initializeApp, cert, getApps, getFirestore } = loadFirebaseAdmin();
  const credential = loadAdminCredential(cert);

  if (getApps().length === 0) {
    initializeApp({ credential });
  }

  const db = getFirestore();
  const buildingsSnap = await db.collection("buildings").get();
  if (buildingsSnap.empty) {
    console.log("No buildings found in Firestore.");
    return;
  }

  const now = Date.now();
  const seededRows = [];
  const skippedPaidRows = [];

  for (const bDoc of buildingsSnap.docs) {
    const buildingId = bDoc.id;
    const bData = bDoc.data() || {};
    const buildingLabel = bData.name || bData.buildingName || buildingId;

    const [usersSnap, flatsSnap] = await Promise.all([
      db
        .collection("users")
        .where(`memberships.${buildingId}.status`, "==", "approved")
        .get(),
      db.collection("flats").where("buildingId", "==", buildingId).get(),
    ]);

    const flatPriorityMap = new Map();

    usersSnap.forEach((uDoc) => {
      const u = uDoc.data() || {};
      const mem = u.memberships?.[buildingId];
      if (!mem) return;
      const role = String(mem.role || "tenant").trim().toLowerCase();
      const prio = mem.isFoundingOwner ? 3 : ROLE_PRIORITY[role] || 5;
      for (const flatNo of collectFlatsFromMembership(mem)) {
        const prev = flatPriorityMap.get(flatNo);
        if (!prev || prio < prev.priority) {
          flatPriorityMap.set(flatNo, { flatNumber: flatNo, priority: prio, role });
        }
      }
    });

    flatsSnap.forEach((fDoc) => {
      const f = fDoc.data() || {};
      const flatNo = String(f.flatNumber || f.flatId || "").trim().toUpperCase();
      if (!isResidentialFlat(flatNo)) return;
      if (!flatPriorityMap.has(flatNo)) {
        flatPriorityMap.set(flatNo, { flatNumber: flatNo, priority: 10, role: "flat_doc" });
      }
    });

    const targetFlats = Array.from(flatPriorityMap.values())
      .sort((a, b) =>
        a.priority !== b.priority
          ? a.priority - b.priority
          : a.flatNumber.localeCompare(b.flatNumber)
      )
      .slice(0, 4);

    if (targetFlats.length === 0) {
      console.log(`Skipping building ${buildingLabel} (${buildingId}): no residential flats found.`);
      continue;
    }

    let smallTestAssigned = false;
    let vacantAssigned = false;

    for (let flatIdx = 0; flatIdx < targetFlats.length; flatIdx++) {
      const { flatNumber } = targetFlats[flatIdx];
      const decId = `${buildingId}_2026-12_${flatNumber}`;
      const decSnap = await db.collection("service_bills").doc(decId).get();
      const isDecPaid = decSnap.exists && decSnap.data()?.status === "paid";

      const targetMonths = isDecPaid
        ? ["2026-11", "2026-10"]
        : ["2026-12", "2026-11"];

      for (const monthKey of targetMonths) {
        const billId = `${buildingId}_${monthKey}_${flatNumber}`;
        const billRef = db.collection("service_bills").doc(billId);
        const existingSnap = await billRef.get();

        if (existingSnap.exists && existingSnap.data()?.status === "paid") {
          skippedPaidRows.push({
            billId,
            buildingId,
            flatNumber,
            monthKey,
            totalDue: existingSnap.data()?.totalDue || 0,
            status: "paid (skipped)",
          });
          continue;
        }

        let tpl = BILL_TEMPLATES.standard;
        if (!smallTestAssigned && monthKey === targetMonths[0]) {
          tpl = BILL_TEMPLATES.smallSandbox;
          smallTestAssigned = true;
        } else if (
          !vacantAssigned &&
          targetFlats.length > 1 &&
          flatIdx > 0 &&
          monthKey === "2026-11"
        ) {
          tpl = BILL_TEMPLATES.vacantDiscount;
          vacantAssigned = true;
        }

        const payload = {
          id: billId,
          buildingId,
          monthKey,
          flatNumber,
          baseCharge: tpl.baseCharge,
          wasaShare: tpl.wasaShare,
          generatorShare: tpl.generatorShare,
          otherCharge: tpl.otherCharge,
          isVacant: tpl.isVacant,
          vacantDiscountPercent: tpl.vacantDiscountPercent,
          totalDue: tpl.totalDue,
          status: "unpaid",
          paymentMethod: "",
          trxId: "",
          paidByUid: "",
          paidByName: "",
          submittedAt: 0,
          verifiedByUid: "",
          verifiedByName: "",
          verifiedAt: 0,
          receiptNumber: "",
          createdAt: now,
        };

        await billRef.set(payload);
        seededRows.push({
          billId,
          buildingId,
          flatNumber,
          monthKey,
          totalDue: tpl.totalDue,
          status: "unpaid",
        });
      }
    }
  }

  console.log(`\nSeeded ${seededRows.length} unpaid service bill(s):`);
  if (seededRows.length > 0) {
    console.table(seededRows);
  }
  if (skippedPaidRows.length > 0) {
    console.log(`\nSkipped ${skippedPaidRows.length} existing paid bill(s):`);
    console.table(skippedPaidRows);
  }
}

main().catch((err) => {
  console.error("Failed seeding due bills:", err.message || err);
  process.exit(1);
});
