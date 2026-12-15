"use client";

import Link from "next/link";
import { useI18n } from "@/context/I18nContext";
import Navbar from "@/components/Navbar";
import IMonoAttribution from "@/components/IMonoAttribution";
import {
  Building2,
  ShieldCheck,
  Wrench,
  ArrowRight,
  LogIn,
  Users,
  CheckCircle,
  ReceiptText,
  LayoutDashboard,
  Building,
} from "lucide-react";

export default function HomePage() {
  const { t } = useI18n();

  return (
    <div className="min-h-screen bg-background text-fg flex flex-col">
      <Navbar />

      {/* Hero Section */}
      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 py-12 w-full">
        <div className="text-center max-w-3xl mx-auto mb-14">
          <div className="flex flex-col items-center gap-2 mb-4">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-pill bg-secondary-container text-on-secondary-container text-xs font-semibold">
              <ShieldCheck className="w-4 h-4 text-primary" />
              <span>BashaCare • Residential Building Operations &amp; Ledger</span>
            </div>
            <IMonoAttribution onLightSurface />
          </div>
          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-fg leading-tight">
            {t("tagline")}
          </h1>
          <p className="mt-4 text-base sm:text-lg text-fg-muted leading-relaxed">
            A 3-role platform engineered for multi-story residential buildings in Bangladesh. Eliminating technician app friction, accounting for unvouched petty cash, and providing immutable financial transparency.
          </p>

          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link
              href="/login"
              className="min-h-touch inline-flex items-center gap-2 bg-primary hover:bg-primary-hover text-on-primary font-semibold px-5 py-3 rounded-button text-sm shadow-sm transition-colors"
            >
              <LogIn className="w-4 h-4" />
              <span>{t("navLogin")}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/register"
              className="min-h-touch inline-flex items-center gap-2 bg-surface-container-lowest hover:bg-surface-container-high border border-outline-variant text-fg font-semibold px-5 py-3 rounded-button text-sm transition-colors"
            >
              <span>{t("navRegister")}</span>
            </Link>
            <Link
              href="/dashboard"
              className="min-h-touch inline-flex items-center gap-2 bg-secondary-container hover:opacity-90 text-on-secondary-container font-semibold px-5 py-3 rounded-button text-sm transition-opacity"
            >
              <LayoutDashboard className="w-4 h-4" />
              <span>{t("navDashboard")}</span>
            </Link>
          </div>
        </div>

        {/* 3-Role Architecture Grid */}
        <div className="grid md:grid-cols-3 gap-6 mb-12">
          {/* Role 1 */}
          <div className="p-6 rounded-card bg-surface-container-lowest border border-outline-variant shadow-sm">
            <div className="w-10 h-10 rounded-icon bg-secondary-container text-on-secondary-container flex items-center justify-center mb-4">
              <Users className="w-5 h-5" />
            </div>
            <h3 className="text-lg font-bold text-fg mb-1">{t("roleOwner")} & {t("roleTenant")}</h3>
            <p className="text-xs text-fg-muted mb-4 font-medium">Native Android &amp; Resident Web Portal</p>
            <ul className="text-xs text-fg-muted space-y-2 leading-relaxed">
              <li>• Email/Username + Password &amp; SMS OTP sign-in</li>
              <li>• Tenant history isolation boundary (<code className="text-primary font-mono">tenantMoveInDate</code>)</li>
              <li>• Visit window selection (<code className="text-fg font-mono">9AM-12PM</code>, <code className="text-fg font-mono">12PM-5PM</code>, <code className="text-fg font-mono">5PM-9PM</code>)</li>
              <li>• Pre-approval gate for major private repairs (&gt; 2,000 BDT)</li>
              <li>• 4-digit Completion OTP bill locking</li>
            </ul>
          </div>

          {/* Role 2 */}
          <div className="p-6 rounded-card bg-surface-container-lowest border border-outline-variant shadow-sm">
            <div className="w-10 h-10 rounded-icon bg-tertiary-container text-on-tertiary-container flex items-center justify-center mb-4">
              <Wrench className="w-5 h-5" />
            </div>
            <h3 className="text-lg font-bold text-fg mb-1">{t("roleManager")}</h3>
            <p className="text-xs text-fg-muted mb-4 font-medium">Daily Building Operations</p>
            <ul className="text-xs text-fg-muted space-y-2 leading-relaxed">
              <li>• Proxy ticket logging for flat owners</li>
              <li>• Local <em>mistri</em> &amp; AMC vendor tracking</li>
              <li>• Itemized entry: Parts + Labor + Petty Cash (&le; 500 BDT)</li>
              <li>• Split ledger: Paid From vs. Charged To</li>
              <li>• Dual-gate repair completion verification</li>
              <li>• Generator diesel, water tank &amp; lift routine logs</li>
            </ul>
          </div>

          {/* Role 3 */}
          <div className="p-6 rounded-card bg-surface-container-lowest border border-outline-variant shadow-sm">
            <div className="w-10 h-10 rounded-icon bg-secondary-container text-primary flex items-center justify-center mb-4">
              <Building2 className="w-5 h-5" />
            </div>
            <h3 className="text-lg font-bold text-fg mb-1">{t("roleAdmin")}</h3>
            <p className="text-xs text-fg-muted mb-4 font-medium">Web Governance &amp; Ledger</p>
            <ul className="text-xs text-fg-muted space-y-2 leading-relaxed">
              <li>• Executive monthly KPIs &amp; common fund spend tracking</li>
              <li>• &gt; 2,000 BDT repair estimate &amp; emergency override queue</li>
              <li>• Append-only ledger with Treasurer Notes</li>
              <li>• Building unit registry &amp; tenant turnover directory</li>
              <li>• One-click Excel (.xlsx) and branded PDF documents</li>
            </ul>
          </div>
        </div>

        {/* Feature Banner */}
        <div className="p-6 rounded-feature bg-surface-container-low border border-outline-variant shadow-sm flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-primary text-xs font-bold uppercase tracking-wider">
              <CheckCircle className="w-4 h-4" />
              <span>Standard Firebase Client Authentication Active</span>
            </div>
            <h3 className="text-lg font-bold text-fg">
              Bilingual Email/Mobile Authentication &amp; Committee Governance
            </h3>
            <p className="text-xs text-fg-muted max-w-xl">
              Switch between English and বাংলা seamlessly anywhere in the portal. Built with Firebase Auth, role-based access control, and Easy View accessibility.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link
              href="/dashboard"
              className="min-h-touch inline-flex items-center px-4 py-2.5 bg-primary hover:bg-primary-hover text-on-primary font-semibold text-xs rounded-button transition-colors"
            >
              {t("navDashboard")}
            </Link>
            <Link
              href="/flats"
              className="min-h-touch inline-flex items-center gap-1.5 px-4 py-2.5 bg-surface-container-lowest hover:bg-surface-container-high border border-outline-variant text-fg font-semibold text-xs rounded-button transition-colors"
            >
              <Building className="w-4 h-4" />
              <span>{t("navFlats")}</span>
            </Link>
            <Link
              href="/ledger"
              className="min-h-touch inline-flex items-center gap-1.5 px-4 py-2.5 bg-surface-container-lowest hover:bg-surface-container-high border border-outline-variant text-fg font-semibold text-xs rounded-button transition-colors"
            >
              <ReceiptText className="w-4 h-4" />
              <span>{t("navLedger")}</span>
            </Link>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="mt-16 border-t border-outline-variant py-6 text-center text-xs text-fg-muted space-y-2">
        <p>BashaCare (বাসা-কেয়ার) • Residential Building Maintenance &amp; Financial Management</p>
        <div>
          <IMonoAttribution prefixText="BashaCare" onLightSurface />
        </div>
      </footer>
    </div>
  );
}
