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
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <Navbar />

      {/* Hero Section */}
      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 py-12 w-full">
        <div className="text-center max-w-3xl mx-auto mb-14">
          <div className="flex flex-col items-center gap-2 mb-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sky-100 text-sky-800 text-xs font-semibold">
              <ShieldCheck className="w-4 h-4 text-sky-700" />
              <span>BashaCare • Residential Building Operations &amp; Ledger</span>
            </div>
            <IMonoAttribution onLightSurface />
          </div>
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-slate-900 leading-tight">
            {t("tagline")}
          </h1>
          <p className="mt-4 text-base sm:text-lg text-slate-600 leading-relaxed">
            A 3-role platform engineered for multi-story residential buildings in Bangladesh. Eliminating technician app friction, accounting for unvouched petty cash, and providing immutable financial transparency.
          </p>

          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link
              href="/login"
              className="inline-flex items-center gap-2 bg-sky-700 hover:bg-sky-800 text-white font-bold px-5 py-3 rounded-xl text-sm shadow-md transition-all shadow-sky-700/25"
            >
              <LogIn className="w-4 h-4" />
              <span>{t("navLogin")}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/register"
              className="inline-flex items-center gap-2 bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 font-bold px-5 py-3 rounded-xl text-sm transition-all"
            >
              <span>{t("navRegister")}</span>
            </Link>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 bg-slate-900 hover:bg-slate-800 text-white font-bold px-5 py-3 rounded-xl text-sm transition-all"
            >
              <LayoutDashboard className="w-4 h-4" />
              <span>{t("navDashboard")}</span>
            </Link>
          </div>
        </div>

        {/* 3-Role Architecture Grid */}
        <div className="grid md:grid-cols-3 gap-6 mb-12">
          {/* Role 1 */}
          <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-sm hover:shadow-md transition-all">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center mb-4">
              <Users className="w-5 h-5" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 mb-1">{t("roleOwner")} & {t("roleTenant")}</h3>
            <p className="text-xs text-slate-500 mb-4 font-medium">Native Android Mobile Client</p>
            <ul className="text-xs text-slate-600 space-y-2 leading-relaxed">
              <li>• Email/Username + Password sign-in with verified email gate</li>
              <li>• Tenant history isolation boundary (<code className="text-sky-700 font-mono">tenantMoveInDate</code>)</li>
              <li>• Visit window selection (<code className="text-slate-800">9AM-12PM</code>, <code className="text-slate-800">12PM-5PM</code>, <code className="text-slate-800">5PM-9PM</code>)</li>
              <li>• Pre-approval gate for major private repairs (&gt; 2,000 BDT)</li>
              <li>• 4-digit Completion OTP bill locking</li>
            </ul>
          </div>

          {/* Role 2 */}
          <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-sm hover:shadow-md transition-all">
            <div className="w-10 h-10 rounded-xl bg-sky-100 text-sky-800 flex items-center justify-center mb-4">
              <Wrench className="w-5 h-5" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 mb-1">{t("roleManager")}</h3>
            <p className="text-xs text-slate-500 mb-4 font-medium">Android Operational Nexus</p>
            <ul className="text-xs text-slate-600 space-y-2 leading-relaxed">
              <li>• Proxy ticket logging for elderly flat owners</li>
              <li>• Saved local <em>mistri</em> & AMC vendor directory</li>
              <li>• Itemized entry: Parts + Mozuri + Petty Cash (&le; 500 BDT)</li>
              <li>• Split ledger: Paid From vs. Charged To</li>
              <li>• Underground basement offline sync (&le; 200 KB)</li>
              <li>• Generator diesel, water tank & lift routine logs</li>
            </ul>
          </div>

          {/* Role 3 */}
          <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-sm hover:shadow-md transition-all">
            <div className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-800 flex items-center justify-center mb-4">
              <Building2 className="w-5 h-5" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 mb-1">{t("roleAdmin")}</h3>
            <p className="text-xs text-slate-500 mb-4 font-medium">Next.js 14 Web Governance & Ledger</p>
            <ul className="text-xs text-slate-600 space-y-2 leading-relaxed">
              <li>• Executive monthly KPIs & common fund spend tracking</li>
              <li>• &gt; 2,000 BDT repair estimate & emergency override queue</li>
              <li>• Immutable append-only ledger with Treasurer Notes</li>
              <li>• Building unit registry & tenant turnover directory</li>
              <li>• One-click Excel (.xlsx) and bilingual PDF exports</li>
            </ul>
          </div>
        </div>

        {/* Feature Banner */}
        <div className="p-6 rounded-2xl bg-slate-900 text-white shadow-xl flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-emerald-400 text-xs font-bold uppercase tracking-wider">
              <CheckCircle className="w-4 h-4" />
              <span>Standard Firebase Client Authentication Active</span>
            </div>
            <h3 className="text-lg font-bold text-white">
              Bilingual Email/Username Authentication & Committee Governance
            </h3>
            <p className="text-xs text-slate-400 max-w-xl">
              Switch between English and বাংলা seamlessly anywhere in the portal. Built strictly using Firebase Client SDK with built-in email verification and password reset.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link
              href="/dashboard"
              className="px-4 py-2.5 bg-sky-700 hover:bg-sky-800 text-white font-bold text-xs rounded-xl transition-all shadow-md"
            >
              {t("navDashboard")}
            </Link>
            <Link
              href="/flats"
              className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white font-bold text-xs rounded-xl transition-all flex items-center gap-1.5"
            >
              <Building className="w-4 h-4" />
              <span>{t("navFlats")}</span>
            </Link>
            <Link
              href="/ledger"
              className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white font-bold text-xs rounded-xl transition-all flex items-center gap-1.5"
            >
              <ReceiptText className="w-4 h-4" />
              <span>{t("navLedger")}</span>
            </Link>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="mt-16 border-t border-slate-200 py-6 text-center text-xs text-slate-500 space-y-2">
        <p>BashaCare (বাসা-কেয়ার) • Residential Building Maintenance &amp; Financial Management</p>
        <div>
          <IMonoAttribution prefixText="BashaCare" onLightSurface />
        </div>
      </footer>
    </div>
  );
}
