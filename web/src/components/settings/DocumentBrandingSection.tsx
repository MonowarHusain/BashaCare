"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/ToastProvider";
import type { BuildingBrandingConfig, ResolvedBuildingBranding } from "@/types/documents";
import { Building2, Check, Loader2, Stamp } from "lucide-react";

interface DocumentBrandingSectionProps {
  buildingId: string;
  lang: "en" | "bn";
}

export default function DocumentBrandingSection({
  buildingId,
  lang,
}: DocumentBrandingSectionProps) {
  const { user } = useAuth();
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<number>(0);

  const [buildingNameOverride, setBuildingNameOverride] = useState("");
  const [buildingAddress, setBuildingAddress] = useState("");
  const [committeeName, setCommitteeName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [signatoryName, setSignatoryName] = useState("");
  const [signatoryTitle, setSignatoryTitle] = useState("");
  const [documentPrefix, setDocumentPrefix] = useState("BC");

  useEffect(() => {
    let cancelled = false;
    if (!user || !buildingId) {
      setLoading(false);
      return;
    }

    const loadBranding = async () => {
      try {
        setLoading(true);
        const token = await user.getIdToken();
        const res = await fetch(
          `/api/documents/branding?buildingId=${encodeURIComponent(buildingId)}`,
          {
            method: "GET",
            headers: { Authorization: `Bearer ${token}` },
            cache: "no-store",
          }
        );
        if (!res.ok) return;
        const data = (await res.json()) as { branding?: ResolvedBuildingBranding };
        if (cancelled || !data.branding) return;

        const b = data.branding;
        setBuildingNameOverride(b.buildingName || "");
        setBuildingAddress(b.buildingAddress || "");
        setCommitteeName(b.committeeName || "");
        setContactPhone(b.contactPhone || "");
        setContactEmail(b.contactEmail || "");
        setLogoUrl(b.logoUrl.startsWith("data:") ? "" : b.logoUrl);
        setSignatoryName(b.signatoryName || "");
        setSignatoryTitle(b.signatoryTitle || "");
        setDocumentPrefix(b.documentPrefix || "BC");
      } catch {
        // Non-blocking initial load
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void loadBranding();
    return () => {
      cancelled = true;
    };
  }, [user, buildingId]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !buildingId || saving) return;

    setSaving(true);
    try {
      const token = await user.getIdToken();
      const payload: BuildingBrandingConfig = {
        buildingNameOverride: buildingNameOverride.trim(),
        buildingAddress: buildingAddress.trim(),
        committeeName: committeeName.trim(),
        contactPhone: contactPhone.trim(),
        contactEmail: contactEmail.trim(),
        logoUrl: logoUrl.trim(),
        signatoryName: signatoryName.trim(),
        signatoryTitle: signatoryTitle.trim(),
        documentPrefix: documentPrefix.trim() || "BC",
      };

      const res = await fetch("/api/documents/branding", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ buildingId, branding: payload }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || data.code || "Failed to save document branding.");
      }
      setSavedAt(Date.now());
      toast.success(
        lang === "bn"
          ? "নথির ব্র্যান্ডিং সংরক্ষণ করা হয়েছে।"
          : "Document branding saved."
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not save document branding."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="rounded-2xl border border-outline-variant bg-surface-container-lowest overflow-hidden">
      <div className="px-5 py-4 border-b border-outline-variant bg-surface-container-low flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-secondary-container text-primary flex items-center justify-center shrink-0">
            <Stamp className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-on-surface">
              {lang === "bn"
                ? "অফিশিয়াল পিডিএফ ও রসিদ ব্র্যান্ডিং"
                : "Official PDF & Document Branding"}
            </h2>
            <p className="text-xs text-on-surface-variant">
              {lang === "bn"
                ? "মাসিক বিল, রসিদ এবং স্টেটমেন্টে ব্যবহৃত ভবনের নাম, ঠিকানা ও স্বাক্ষর তথ্য"
                : "Configure header, address, prefix, and authorized signatory shown on generated PDFs"}
            </p>
          </div>
        </div>
        {savedAt > 0 && (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-pill bg-primary-container text-on-primary-container text-[11px] font-semibold">
            <Check className="w-3 h-3" />
            <span>{lang === "bn" ? "সংরক্ষিত" : "Saved"}</span>
          </span>
        )}
      </div>

      {loading ? (
        <div className="p-6 flex items-center gap-2 text-xs text-on-surface-variant">
          <Loader2 className="w-4 h-4 animate-spin text-primary" />
          <span>{lang === "bn" ? "ব্র্যান্ডিং লোড হচ্ছে..." : "Loading branding settings..."}</span>
        </div>
      ) : (
        <form onSubmit={handleSave} className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-on-surface">
                {lang === "bn" ? "ভবনের প্রদর্শিত নাম" : "Building Display Name"}
              </label>
              <input
                type="text"
                maxLength={120}
                value={buildingNameOverride}
                onChange={(e) => setBuildingNameOverride(e.target.value)}
                placeholder="Shapla Nibash"
                className="w-full min-h-[44px] px-3 rounded-xl border border-outline-variant bg-background text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-focus-ring"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-on-surface">
                {lang === "bn" ? "কমিটির নাম" : "Committee Name"}
              </label>
              <input
                type="text"
                maxLength={120}
                value={committeeName}
                onChange={(e) => setCommitteeName(e.target.value)}
                placeholder="Shapla Flat Owners Welfare Committee"
                className="w-full min-h-[44px] px-3 rounded-xl border border-outline-variant bg-background text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-focus-ring"
              />
            </div>

            <div className="space-y-1 sm:col-span-2">
              <label className="block text-xs font-semibold text-on-surface">
                {lang === "bn" ? "ভবনের ঠিকানা" : "Building Address"}
              </label>
              <input
                type="text"
                maxLength={240}
                value={buildingAddress}
                onChange={(e) => setBuildingAddress(e.target.value)}
                placeholder="House 14, Road 6, Dhanmondi, Dhaka 1205"
                className="w-full min-h-[44px] px-3 rounded-xl border border-outline-variant bg-background text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-focus-ring"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-on-surface">
                {lang === "bn" ? "অফিস ফোন" : "Contact Phone"}
              </label>
              <input
                type="text"
                maxLength={40}
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="017XXXXXXXX"
                className="w-full min-h-[44px] px-3 rounded-xl border border-outline-variant bg-background text-sm font-mono text-on-surface focus:outline-none focus:ring-2 focus:ring-focus-ring"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-on-surface">
                {lang === "bn" ? "অফিস ইমেইল" : "Contact Email"}
              </label>
              <input
                type="email"
                maxLength={120}
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                placeholder="committee@building.org"
                className="w-full min-h-[44px] px-3 rounded-xl border border-outline-variant bg-background text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-focus-ring"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-on-surface">
                {lang === "bn" ? "অনুমোদিত স্বাক্ষরকারীর নাম" : "Signatory Name"}
              </label>
              <input
                type="text"
                maxLength={100}
                value={signatoryName}
                onChange={(e) => setSignatoryName(e.target.value)}
                placeholder="M. Rahman"
                className="w-full min-h-[44px] px-3 rounded-xl border border-outline-variant bg-background text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-focus-ring"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-on-surface">
                {lang === "bn" ? "পদবি" : "Signatory Title"}
              </label>
              <input
                type="text"
                maxLength={100}
                value={signatoryTitle}
                onChange={(e) => setSignatoryTitle(e.target.value)}
                placeholder="Treasurer / General Secretary"
                className="w-full min-h-[44px] px-3 rounded-xl border border-outline-variant bg-background text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-focus-ring"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-on-surface">
                {lang === "bn" ? "নথি নম্বর প্রিফিক্স (সর্বোচ্চ ১০ অক্ষর)" : "Document Prefix (A–Z / 0–9)"}
              </label>
              <input
                type="text"
                maxLength={10}
                value={documentPrefix}
                onChange={(e) =>
                  setDocumentPrefix(
                    e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 10)
                  )
                }
                placeholder="BC"
                className="w-full min-h-[44px] px-3 rounded-xl border border-outline-variant bg-background text-sm font-mono font-bold text-on-surface focus:outline-none focus:ring-2 focus:ring-focus-ring"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-on-surface">
                {lang === "bn" ? "লোগো HTTPS URL (ঐচ্ছিক)" : "Building Logo HTTPS URL (Optional)"}
              </label>
              <input
                type="url"
                maxLength={500}
                value={logoUrl}
                onChange={(e) => setLogoUrl(e.target.value)}
                placeholder="https://ik.imagekit.io/.../logo.png"
                className="w-full min-h-[44px] px-3 rounded-xl border border-outline-variant bg-background text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-focus-ring"
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 pt-2 border-t border-outline-variant">
            <span className="text-[11px] text-on-surface-variant flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 shrink-0" />
              <span>
                {lang === "bn"
                  ? "পূর্বের যাচাইকৃত পেমেন্ট রসিদের আর্থিক তথ্য অপরিবর্তিত থাকবে।"
                  : "Historical verified payment receipt figures stay locked and immutable."}
              </span>
            </span>

            <button
              type="submit"
              disabled={saving}
              className="min-h-[48px] px-5 rounded-xl bg-primary hover:bg-primary-hover text-on-primary text-xs font-semibold inline-flex items-center gap-2 transition-colors disabled:opacity-50 shrink-0"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{lang === "bn" ? "ব্র্যান্ডিং সংরক্ষণ করুন" : "Save Branding"}</span>
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
