"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  updateProfile,
  signInWithPopup,
  User as FirebaseUser,
} from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { auth, db, googleProvider } from "@/lib/firebase";
import { useAuth } from "@/context/AuthContext";
import { useI18n } from "@/context/I18nContext";
import Navbar from "@/components/Navbar";
import GoogleOnboardingModal from "@/components/GoogleOnboardingModal";
import {
  UserPlus,
  User,
  AtSign,
  Mail,
  Phone,
  Lock,
  Building,
  Loader2,
  ArrowRight,
  ShieldCheck,
} from "lucide-react";

type RoleType = "owner" | "tenant" | "manager" | "admin";

export default function RegisterPage() {
  const router = useRouter();
  const { refreshProfile } = useAuth();
  const { t } = useI18n();

  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<RoleType>("owner");
  const [flatId, setFlatId] = useState("4A");

  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  // Google Onboarding Modal State
  const [pendingGoogleUser, setPendingGoogleUser] = useState<FirebaseUser | null>(null);
  const [showGoogleModal, setShowGoogleModal] = useState(false);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");

    const cleanUsername = username.toLowerCase().trim();
    const cleanEmail = email.toLowerCase().trim();
    const cleanFlatId = flatId.trim().toUpperCase();

    // 1. Validate username format (lowercase alphanumeric + underscore)
    if (!/^[a-z0-9_]{3,20}$/.test(cleanUsername)) {
      setErrorMsg("Username must be 3-20 characters long and contain only lowercase letters, numbers, or underscores.");
      return;
    }

    if (password.length < 6) {
      setErrorMsg("Password must be at least 6 characters long.");
      return;
    }

    if (!cleanEmail.includes("@")) {
      setErrorMsg("Please enter a valid email address.");
      return;
    }

    try {
      setLoading(true);

      // 2. Check username availability in `usernames/{username}`
      const usernameDocRef = doc(db, "usernames", cleanUsername);
      const usernameSnap = await getDoc(usernameDocRef);

      if (usernameSnap.exists()) {
        setErrorMsg(`Username "${cleanUsername}" is already taken. Please choose another.`);
        setLoading(false);
        return;
      }

      // 3. Create Firebase Auth user
      const userCredential = await createUserWithEmailAndPassword(auth, cleanEmail, password);
      const user = userCredential.user;

      // Update Firebase Auth displayName
      await updateProfile(user, {
        displayName: fullName.trim(),
      });

      // 4. Send official Firebase Email Verification link
      await sendEmailVerification(user);

      const now = Date.now();
      const assignedFlat = role === "manager" ? "OFFICE" : cleanFlatId;

      // 5. Reserve username mapping in `usernames/{username}`
      await setDoc(usernameDocRef, {
        username: cleanUsername,
        email: cleanEmail,
        uid: user.uid,
        createdAt: now,
      });

      // 6. Save comprehensive user profile in `users/{uid}`
      await setDoc(doc(db, "users", user.uid), {
        uid: user.uid,
        username: cleanUsername,
        email: cleanEmail,
        fullName: fullName.trim(),
        phone: phone.trim(),
        role,
        flatId: assignedFlat,
        emailVerified: false,
        memberships: {},
        activeBuildingId: null,
        createdAt: now,
        updatedAt: now,
      });

      // 7. Initialize or link flat record in `flats/{flatId}` if applicable
      if (role === "owner" || role === "tenant") {
        const flatRef = doc(db, "flats", assignedFlat);
        const flatPayload: Record<string, string | number> = {
          flatId: assignedFlat,
          updatedAt: now,
        };
        if (role === "owner") {
          flatPayload.ownerId = user.uid;
          flatPayload.ownerName = fullName.trim();
          flatPayload.ownerPhone = phone.trim();
        } else if (role === "tenant") {
          flatPayload.activeTenantId = user.uid;
          flatPayload.tenantName = fullName.trim();
          flatPayload.tenantPhone = phone.trim();
          flatPayload.tenantMoveInDate = new Date().toISOString().split("T")[0];
        }
        await setDoc(flatRef, flatPayload, { merge: true });
      }

      // 8. Route directly to the email verification gate
      router.push(`/verify-email?email=${encodeURIComponent(cleanEmail)}`);
    } catch (err: unknown) {
      console.error("Registration error:", err);
      const message = err instanceof Error ? err.message : "Registration failed";
      if (message.includes("auth/email-already-in-use")) {
        setErrorMsg("This email is already registered. Please sign in instead.");
      } else {
        setErrorMsg(message);
      }
    } finally {
      setLoading(false);
    }
  };

  // Handle Continue with Google on Registration Page
  const handleGoogleSignUp = async () => {
    try {
      setGoogleLoading(true);
      setErrorMsg("");

      const result = await signInWithPopup(auth, googleProvider);
      const gUser = result.user;

      const userDocRef = doc(db, "users", gUser.uid);
      const userSnap = await getDoc(userDocRef);

      if (userSnap.exists()) {
        // User is already registered
        await refreshProfile();
        router.push("/dashboard");
      } else {
        // First-time Google user -> trigger quick onboarding modal
        setPendingGoogleUser(gUser);
        setShowGoogleModal(true);
      }
    } catch (err: unknown) {
      console.error("Google sign-up error:", err);
      const message = err instanceof Error ? err.message : "Google sign-up failed";
      if (!message.includes("auth/popup-closed-by-user")) {
        setErrorMsg(message);
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col text-slate-900">
      <Navbar />

      <main className="flex-1 flex items-center justify-center p-4 py-12">
        <div className="w-full max-w-lg bg-white rounded-2xl shadow-xl border border-slate-200 p-8">
          <div className="text-center mb-6">
            <div className="inline-flex p-3 rounded-2xl bg-sky-100 text-sky-800 mb-2 shadow-sm">
              <UserPlus className="w-7 h-7" />
            </div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">
              {t("createAccountTitle")}
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              {t("createAccountSubtitle")}
            </p>
          </div>

          {errorMsg && (
            <div className="mb-4 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold leading-relaxed">
              {errorMsg}
            </div>
          )}

          {/* Continue with Google Button */}
          <button
            type="button"
            onClick={handleGoogleSignUp}
            disabled={googleLoading || loading}
            className="w-full py-2.5 px-4 border border-slate-300 hover:border-slate-400 bg-white hover:bg-slate-50 text-slate-800 font-bold rounded-xl text-xs flex items-center justify-center gap-2.5 transition-all shadow-sm disabled:opacity-50"
          >
            {googleLoading ? (
              <Loader2 className="w-4 h-4 animate-spin text-sky-700" />
            ) : (
              <>
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                  />
                </svg>
                <span>{t("continueWithGoogle")}</span>
              </>
            )}
          </button>

          {/* Subtle "or" divider */}
          <div className="relative my-4">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-slate-200" />
            </div>
            <div className="relative flex justify-center text-[11px] uppercase">
              <span className="bg-white px-2.5 text-slate-400 font-bold">
                {t("orDivider")}
              </span>
            </div>
          </div>

          <form onSubmit={handleRegister} className="space-y-4">
            {/* Full Name */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {t("fullName")} *
              </label>
              <div className="relative">
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Resident Name"
                  className="w-full px-3 py-2 pl-9 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-sky-600 focus:outline-none"
                />
                <User className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              </div>
            </div>

            {/* Username */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {t("username")} *
              </label>
              <div className="relative">
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))}
                  placeholder="e.g. monowar_husain"
                  className="w-full px-3 py-2 pl-9 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-sky-600 focus:outline-none font-mono"
                />
                <AtSign className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Lowercase alphanumeric letters & underscores only.
              </p>
            </div>

            {/* Email */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Email Address *
              </label>
              <div className="relative">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="resident@example.com"
                  className="w-full px-3 py-2 pl-9 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-sky-600 focus:outline-none"
                />
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              </div>
            </div>

            {/* Phone */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {t("phone")} *
              </label>
              <div className="relative">
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="01712345678"
                  className="w-full px-3 py-2 pl-9 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-sky-600 focus:outline-none"
                />
                <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              </div>
            </div>

            {/* Password */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {t("passwordLabel")} (Min. 6 characters) *
              </label>
              <div className="relative">
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3 py-2 pl-9 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-sky-600 focus:outline-none"
                />
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              </div>
            </div>

            {/* Role Selection */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Role (ভূমিকা নির্বাচন) *
              </label>
              <div className="grid grid-cols-2 gap-2 text-xs">
                {[
                  { id: "owner", title: t("roleOwner") },
                  { id: "tenant", title: t("roleTenant") },
                  { id: "manager", title: t("roleManager") },
                  { id: "admin", title: t("roleAdmin") },
                ].map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setRole(item.id as RoleType)}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      role === item.id
                        ? "border-sky-700 bg-sky-50 text-sky-950 font-bold ring-1 ring-sky-700 shadow-sm"
                        : "border-slate-200 hover:border-slate-300 text-slate-700"
                    }`}
                  >
                    <div>{item.title}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Flat ID (Optional for Manager) */}
            {role !== "manager" && (
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {t("flatId")} *
                </label>
                <div className="relative">
                  <input
                    type="text"
                    required
                    value={flatId}
                    onChange={(e) => setFlatId(e.target.value)}
                    placeholder="e.g. 4A or Unit 5B"
                    className="w-full px-3 py-2 pl-9 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-sky-600 focus:outline-none uppercase font-bold"
                  />
                  <Building className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={loading || googleLoading}
              className="w-full mt-3 py-3 bg-sky-700 hover:bg-sky-800 text-white font-bold rounded-xl text-sm flex items-center justify-center gap-2 transition-all shadow-md shadow-sky-700/25 disabled:opacity-50"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <span>{t("createAccountBtn")}</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          <div className="mt-6 text-center text-xs text-slate-500">
            {t("alreadyHaveAccount")}{" "}
            <Link href="/login" className="font-bold text-sky-700 hover:underline">
              {t("navLogin")}
            </Link>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            <span>Built-in Firebase Authentication & Security</span>
          </div>
        </div>
      </main>

      {/* First-time Google Onboarding Modal */}
      {showGoogleModal && pendingGoogleUser && (
        <GoogleOnboardingModal
          user={pendingGoogleUser}
          isOpen={showGoogleModal}
          onComplete={() => {
            setShowGoogleModal(false);
            router.push("/dashboard");
          }}
          onCancel={() => {
            setShowGoogleModal(false);
            setPendingGoogleUser(null);
          }}
        />
      )}
    </div>
  );
}
