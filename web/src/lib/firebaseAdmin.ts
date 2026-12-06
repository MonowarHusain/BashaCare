import { App, cert, getApp, getApps, initializeApp } from "firebase-admin/app";
import { Auth, getAuth } from "firebase-admin/auth";
import { Firestore, getFirestore } from "firebase-admin/firestore";

let cachedApp: App | null = null;

function stripWrappingQuotesAndComma(raw?: string): string {
  const trimmed = (raw ?? "").trim().replace(/,$/, "").trim();
  return trimmed.replace(/^["']|["']$/g, "").trim();
}

function normalizePrivateKey(raw?: string): string {
  const rawKey = (raw ?? "").trim().replace(/,$/, "").trim();
  const unquoted = rawKey.replace(/^["']|["']$/g, "");
  return unquoted.replace(/\\+n/g, "\n").replace(/\r/g, "");
}

/**
 * Lazy singleton initialization for Firebase Admin SDK.
 * Does not execute at module import time so `next build` succeeds without runtime secrets.
 */
export function getFirebaseAdminApp(): App {
  if (cachedApp) return cachedApp;
  if (getApps().length > 0) {
    cachedApp = getApp();
    return cachedApp;
  }

  const projectId = stripWrappingQuotesAndComma(process.env.FIREBASE_PROJECT_ID);
  const clientEmail = stripWrappingQuotesAndComma(process.env.FIREBASE_CLIENT_EMAIL);
  const privateKey = normalizePrivateKey(process.env.FIREBASE_PRIVATE_KEY);

  if (!projectId || !clientEmail || !privateKey) {
    throw new Error(
      "Missing Firebase Admin credentials (FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY)."
    );
  }

  cachedApp = initializeApp({
    credential: cert({
      projectId,
      clientEmail,
      privateKey,
    }),
  });

  return cachedApp;
}

export function getAdminAuth(): Auth {
  return getAuth(getFirebaseAdminApp());
}

export function getAdminDb(): Firestore {
  return getFirestore(getFirebaseAdminApp());
}
