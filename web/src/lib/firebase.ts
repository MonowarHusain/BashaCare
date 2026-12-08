import { initializeApp, getApps, getApp, FirebaseApp } from "firebase/app";
import { getAuth, Auth, GoogleAuthProvider, connectAuthEmulator } from "firebase/auth";
import { getFirestore, Firestore } from "firebase/firestore";

function sanitizeEnvValue(raw: string | undefined, fallback: string): string {
  const cleaned = raw?.trim().replace(/^["']|["']$/g, "");
  return cleaned && cleaned.length > 0 ? cleaned : fallback;
}

const firebaseConfig = {
  apiKey: sanitizeEnvValue(process.env.NEXT_PUBLIC_FIREBASE_API_KEY, "your_firebase_api_key_here"),
  authDomain: sanitizeEnvValue(process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN, "your_project_id.firebaseapp.com"),
  projectId: sanitizeEnvValue(process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID, "your_project_id"),
  storageBucket: sanitizeEnvValue(process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET, "your_project_id.firebasestorage.app"),
  messagingSenderId: sanitizeEnvValue(process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID, "123456789"),
  appId: sanitizeEnvValue(process.env.NEXT_PUBLIC_FIREBASE_APP_ID, "1:123456789:web:abcdef"),
};

// Singleton Firebase Client initialization (text & numeric records only)
const app: FirebaseApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth: Auth = getAuth(app);
if (typeof window !== "undefined" && process.env.NEXT_PUBLIC_USE_EMULATOR === "true") {
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
}
const db: Firestore = getFirestore(app);

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

export { app, auth, db, googleProvider, firebaseConfig };
