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
import { getBdMobileError, normalizeBdMobileInput } from "@/lib/phoneValidation";
import Navbar from "@/components/Navbar";
import GoogleOnboardingModal from "@/components/GoogleOnboardingModal";
import { FormField, oeInputClass } from "@/components/ui/FormField";
import { StatusBanner } from "@/components/ui/StatusBanner";
import { Button } from "@/components/ui/Button";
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
  const { lang, t } = useI18n();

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
    if (loading || googleLoading) return;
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

    const phoneError = getBdMobileError(phone, lang, true);
    if (phoneError) {
      setErrorMsg(phoneError);
      return;
    }
    const normalizedPhone = normalizeBdMobileInput(phone);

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
        phone: normalizedPhone,
        role,
        flatId: assignedFlat,
        emailVerified: false,
        memberships: {},
        activeBuildingId: "",
        createdAt: now,
        updatedAt: now,
      });

      // 7. Route directly to the email verification gate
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
    if (loading || googleLoading) return;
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
    <div className="min-h-screen bg-background flex flex-col text-fg">
      <Navbar />

      <main className="flex-1 flex items-center justify-center p-4 py-12">
        <div className="w-full max-w-lg bg-surface-container-lowest rounded-card border border-outline-variant p-7 sm:p-8 shadow-sm">
          <div className="text-center mb-6">
            <div className="inline-flex p-3 rounded-icon bg-secondary-container text-primary mb-2">
              <UserPlus className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-bold text-fg tracking-tight">
              {t("createAccountTitle")}
            </h1>
            <p className="text-xs text-fg-muted mt-1">
              {t("createAccountSubtitle")}
            </p>
          </div>

          {errorMsg && (
            <div className="mb-4">
              <StatusBanner variant="error" message={errorMsg} />
            </div>
          )}

          {/* Continue with Google Button */}
          <button
            type="button"
            onClick={handleGoogleSignUp}
            disabled={googleLoading || loading}
            className="w-full min-h-touch py-2.5 px-4 border border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low text-fg font-semibold rounded-button text-xs flex items-center justify-center gap-2.5 transition-colors disabled:opacity-50"
          >
            {googleLoading ? (
              <Loader2 className="w-4 h-4 animate-spin text-primary" />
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
              <div className="w-full border-t border-outline-variant" />
            </div>
            <div className="relative flex justify-center text-[11px] uppercase">
              <span className="bg-surface-container-lowest px-2.5 text-fg-muted font-medium">
                {t("orDivider")}
              </span>
            </div>
          </div>

          <form onSubmit={handleRegister} className="space-y-4">
            <FormField id="reg-fullname" label={t("fullName")} required>
              <div className="relative">
                <input
                  id="reg-fullname"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Resident Name"
                  className={`${oeInputClass} pl-9`}
                />
                <User className="w-4 h-4 text-fg-muted absolute left-3 top-1/2 -translate-y-1/2" />
              </div>
            </FormField>

            <FormField
              id="reg-username"
              label={t("username")}
              required
              hint="Lowercase alphanumeric letters & underscores only."
            >
              <div className="relative">
                <input
                  id="reg-username"
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))}
                  placeholder="e.g. monowar_husain"
                  className={`${oeInputClass} pl-9 font-mono`}
                />
                <AtSign className="w-4 h-4 text-fg-muted absolute left-3 top-1/2 -translate-y-1/2" />
              </div>
            </FormField>

            <FormField id="reg-email" label="Email Address" required>
              <div className="relative">
                <input
                  id="reg-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="resident@example.com"
                  className={`${oeInputClass} pl-9`}
                />
                <Mail className="w-4 h-4 text-fg-muted absolute left-3 top-1/2 -translate-y-1/2" />
              </div>
            </FormField>

            <FormField id="reg-phone" label={t("phone")} required>
              <div className="relative">
                <input
                  id="reg-phone"
                  type="tel"
                  inputMode="numeric"
                  maxLength={11}
                  required
                  value={phone}
                  onChange={(e) => setPhone(normalizeBdMobileInput(e.target.value))}
                  placeholder="017XXXXXXXX"
                  className={`${oeInputClass} pl-9 tabular-nums`}
                />
                <Phone className="w-4 h-4 text-fg-muted absolute left-3 top-1/2 -translate-y-1/2" />
              </div>
            </FormField>

            <FormField id="reg-password" label={`${t("passwordLabel")} (Min. 6 characters)`} required>
              <div className="relative">
                <input
                  id="reg-password"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className={`${oeInputClass} pl-9`}
                />
                <Lock className="w-4 h-4 text-fg-muted absolute left-3 top-1/2 -translate-y-1/2" />
              </div>
            </FormField>

            <div>
              <span className="block text-xs font-semibold text-fg mb-1.5">
                Role (ভূমিকা নির্বাচন) <span className="text-danger">*</span>
              </span>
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
                    className={`min-h-touch p-3 rounded-button border text-left transition-colors ${
                      role === item.id
                        ? "border-primary bg-primary/10 text-primary font-semibold"
                        : "border-outline-variant bg-surface-container-low hover:bg-surface-container-high text-fg"
                    }`}
                  >
                    <div>{item.title}</div>
                  </button>
                ))}
              </div>
            </div>

            {role !== "manager" && (
              <FormField id="reg-flat-id" label={t("flatId")} required>
                <div className="relative">
                  <input
                    id="reg-flat-id"
                    type="text"
                    required
                    value={flatId}
                    onChange={(e) => setFlatId(e.target.value)}
                    placeholder="e.g. 4A or Unit 5B"
                    className={`${oeInputClass} pl-9 uppercase font-semibold`}
                  />
                  <Building className="w-4 h-4 text-fg-muted absolute left-3 top-1/2 -translate-y-1/2" />
                </div>
              </FormField>
            )}

            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              disabled={googleLoading}
              loading={loading}
              rightIcon={<ArrowRight className="w-4 h-4" />}
              className="mt-2"
            >
              {t("createAccountBtn")}
            </Button>
          </form>

          <div className="mt-6 text-center text-xs text-fg-muted">
            {t("alreadyHaveAccount")}{" "}
            <Link href="/login" className="font-semibold text-primary hover:underline">
              {t("navLogin")}
            </Link>
          </div>

          <div className="mt-6 pt-4 border-t border-outline-variant flex items-center justify-center gap-1.5 text-[11px] text-fg-muted">
            <ShieldCheck className="w-3.5 h-3.5 text-success" />
            <span>Built-in Firebase Authentication &amp; Security</span>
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
