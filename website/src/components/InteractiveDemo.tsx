import { useState } from 'react';
import {
  CheckCircle2,
  Lock,
  PhoneCall,
  PlusCircle,
  Bell,
  ClipboardList,
  RotateCcw,
  Share2,
  AlertCircle,
} from 'lucide-react';

type SimStatus = 'awaiting_approval' | 'in_progress' | 'completed';
type DemoTab = 'otp' | 'mobile';
type MobileLang = 'en' | 'bn';
type TextScale = 'normal' | 'large' | 'xl';

const RESIDENT_OTP = '4829';

export function InteractiveDemo() {
  const [activeTab, setActiveTab] = useState<DemoTab>('otp');

  // Tab 1 State: Ticket & OTP Lock Simulator
  const [simStatus, setSimStatus] = useState<SimStatus>('awaiting_approval');
  const [otpInput, setOtpInput] = useState('');
  const [otpError, setOtpError] = useState<string | null>(null);
  const [receiptLang, setReceiptLang] = useState<MobileLang>('en');

  // Tab 2 State: Senior-Friendly Mobile Hub Preview
  const [mobileLang, setMobileLang] = useState<MobileLang>('en');
  const [textScale, setTextScale] = useState<TextScale>('normal');
  const [tappedTile, setTappedTile] = useState<string | null>(null);

  const isLocked = simStatus === 'completed';

  const handleApproveEstimate = () => {
    if (simStatus === 'awaiting_approval') {
      setSimStatus('in_progress');
      setOtpError(null);
    }
  };

  const handleLockWithOtp = (e: React.FormEvent) => {
    e.preventDefault();
    if (simStatus !== 'in_progress') return;
    if (otpInput.trim() !== RESIDENT_OTP) {
      setOtpError(`Enter resident OTP ${RESIDENT_OTP} to verify and lock.`);
      return;
    }
    setOtpError(null);
    setSimStatus('completed');
  };

  const handleResetDemo = () => {
    setSimStatus('awaiting_approval');
    setOtpInput('');
    setOtpError(null);
  };

  const mobileLabels =
    mobileLang === 'en'
      ? {
          greeting: 'Assalamu Alaikum, Flat 4A',
          building: 'Shapla Heights • SHP-4012',
          raise: 'Raise Repair',
          tickets: 'My Tickets',
          notices: 'Notices',
          call: 'Call Manager',
          footer: 'Active: 1 repair • OTP ready',
        }
      : {
          greeting: 'আসসালামু আলাইকুম, ফ্ল্যাট ৪এ',
          building: 'শাপলা হাইটস • SHP-4012',
          raise: 'সমস্যা জানান',
          tickets: 'আমার টিকিট',
          notices: 'নোটিশ বোর্ড',
          call: 'ম্যানেজারকে কল',
          footer: 'চলমান: ১টি কাজ • ওটিপি প্রস্তুত',
        };

  const tileTitleClass =
    textScale === 'xl'
      ? 'text-[16px] leading-snug'
      : textScale === 'large'
      ? 'text-[14px] leading-snug'
      : 'text-[12px] leading-snug';

  const headerTitleClass =
    textScale === 'xl'
      ? 'text-[18px]'
      : textScale === 'large'
      ? 'text-[16px]'
      : 'text-[14px]';

  return (
    <section id="demo" className="py-16 px-4 sm:px-6">
      <div className="max-w-5xl mx-auto">
        <div className="text-center mb-8">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
            Try the Core Workflows in 5 Seconds
          </h2>
          <p className="mt-2 text-[14px] text-[#6E6E73] dark:text-[#A1A1A6]">
            Approve a repair estimate, seal it with a 4-digit OTP, or switch the mobile app into senior-friendly Bangla.
          </p>
        </div>

        {/* macOS Utilitarian Window Frame */}
        <div className="rounded-2xl border border-[#E5E5EA] dark:border-[#2C2C2E] bg-[#FFFFFF] dark:bg-[#141417] mac-window overflow-hidden">
          {/* Window Title Bar */}
          <div className="px-4 py-3 border-b border-[#E5E5EA] dark:border-[#2C2C2E] bg-[#FBFBFD] dark:bg-[#18181B] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5" aria-hidden="true">
                <span className="w-3 h-3 rounded-full bg-[#FF5F57] border border-black/10" />
                <span className="w-3 h-3 rounded-full bg-[#FEBC2E] border border-black/10" />
                <span className="w-3 h-3 rounded-full bg-[#28C840] border border-black/10" />
              </div>
              <span className="font-mono text-[12px] text-[#6E6E73] dark:text-[#A1A1A6]">
                bashacare-simulator.app
              </span>
            </div>

            {/* Segmented Tab Switcher */}
            <div className="inline-flex p-0.5 rounded-lg border border-[#E5E5EA] dark:border-[#2C2C2E] bg-[#F5F5F7] dark:bg-[#0B0B0D]">
              <button
                type="button"
                onClick={() => setActiveTab('otp')}
                className={`px-3 py-1 rounded-md text-[12px] font-medium transition-colors ${
                  activeTab === 'otp'
                    ? 'bg-[#FFFFFF] dark:bg-[#2C2C2E] text-[#1D1D1F] dark:text-[#F5F5F7] shadow-sm'
                    : 'text-[#6E6E73] dark:text-[#A1A1A6] hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7]'
                }`}
              >
                Ticket &amp; OTP Lock Simulator
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('mobile')}
                className={`px-3 py-1 rounded-md text-[12px] font-medium transition-colors ${
                  activeTab === 'mobile'
                    ? 'bg-[#FFFFFF] dark:bg-[#2C2C2E] text-[#1D1D1F] dark:text-[#F5F5F7] shadow-sm'
                    : 'text-[#6E6E73] dark:text-[#A1A1A6] hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7]'
                }`}
              >
                Senior-Friendly Mobile Hub
              </button>
            </div>
          </div>

          {/* Tab 1: Ticket & OTP Lock Simulator */}
          {activeTab === 'otp' && (
            <div className="p-5 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left Column: Ticket Breakdown */}
              <div className="lg:col-span-7 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded border border-[#E5E5EA] dark:border-[#2C2C2E] bg-[#FBFBFD] dark:bg-[#0B0B0D] text-[#6E6E73] dark:text-[#A1A1A6]">
                        SHP-4012
                      </span>
                      <span className="text-[12px] text-[#6E6E73] dark:text-[#A1A1A6]">
                        Inter-Flat Leak • Plumbing
                      </span>
                    </div>
                    <h3 className="mt-2 text-lg font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                      Flat 5B • Bathroom Ceiling Leak
                    </h3>
                  </div>

                  {/* Live Status Pill */}
                  <div>
                    {simStatus === 'awaiting_approval' && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#FF9500]/15 text-[#B26800] dark:text-[#FF9F0A] border border-[#FF9500]/30">
                        Awaiting Owner Approval (&gt; ৳2,000)
                      </span>
                    )}
                    {simStatus === 'in_progress' && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#007AFF]/12 text-[#007AFF] border border-[#007AFF]/25">
                        In Progress • Approved
                      </span>
                    )}
                    {simStatus === 'completed' && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#34C759]/15 text-[#1F8A3B] dark:text-[#30D158] border border-[#34C759]/30">
                        <Lock className="w-3 h-3" />
                        <span>Completed • Permanently Locked</span>
                      </span>
                    )}
                  </div>
                </div>

                {/* Itemized Ledger Table */}
                <div className="rounded-xl border border-[#E5E5EA] dark:border-[#2C2C2E] overflow-hidden bg-[#FBFBFD] dark:bg-[#0B0B0D]">
                  <div className="px-4 py-2.5 border-b border-[#E5E5EA] dark:border-[#2C2C2E] flex items-center justify-between text-[12px] text-[#6E6E73] dark:text-[#A1A1A6]">
                    <span>Vendor: Kamal Sanitary Mistri</span>
                    <span className="font-mono">Paid From: Petty Cash</span>
                  </div>
                  <div className="p-4 space-y-2 text-[13px]">
                    <div className="flex justify-between">
                      <span className="text-[#6E6E73] dark:text-[#A1A1A6]">Parts (GI Elbow &amp; Putty)</span>
                      <span className="font-mono font-medium">৳2,400</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#6E6E73] dark:text-[#A1A1A6]">Labor (Mozuri)</span>
                      <span className="font-mono font-medium">৳1,000</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#6E6E73] dark:text-[#A1A1A6]">Petty Cash (&le; ৳500 cap)</span>
                      <span className="font-mono font-medium">৳150</span>
                    </div>
                    <div className="pt-2.5 mt-2 border-t border-[#E5E5EA] dark:border-[#2C2C2E] flex justify-between items-center font-semibold text-[15px]">
                      <span>Total Bill</span>
                      <span className="font-mono text-[#1D1D1F] dark:text-[#F5F5F7]">৳3,550</span>
                    </div>
                  </div>
                </div>

                {/* Step 1 Action + Reset */}
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    disabled={simStatus !== 'awaiting_approval' || isLocked}
                    onClick={handleApproveEstimate}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#007AFF] hover:bg-[#0066D6] disabled:opacity-40 disabled:cursor-not-allowed text-white text-[13px] font-medium transition-colors"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Approve Estimate (&gt; ৳2,000)</span>
                  </button>

                  {simStatus !== 'awaiting_approval' && (
                    <button
                      type="button"
                      onClick={handleResetDemo}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E5E5EA] dark:border-[#2C2C2E] text-[12px] font-medium text-[#6E6E73] dark:text-[#A1A1A6] hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7] transition-colors"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Reset Simulator</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Right Column: Resident OTP & Manager Lock Box + Receipt Preview */}
              <div className="lg:col-span-5 space-y-4">
                <div className="rounded-xl border border-[#E5E5EA] dark:border-[#2C2C2E] p-4 bg-[#FBFBFD] dark:bg-[#0B0B0D] space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-[12px] font-medium text-[#6E6E73] dark:text-[#A1A1A6]">
                      Resident Verification Code
                    </span>
                    <span className="font-mono text-[18px] font-bold tracking-[0.2em] px-3 py-1 rounded-lg bg-[#FFFFFF] dark:bg-[#141417] border border-[#E5E5EA] dark:border-[#2C2C2E] text-[#007AFF]">
                      {RESIDENT_OTP}
                    </span>
                  </div>

                  <form onSubmit={handleLockWithOtp} className="space-y-3">
                    <div>
                      <label
                        htmlFor="sim-otp-input"
                        className="block text-[12px] font-medium text-[#6E6E73] dark:text-[#A1A1A6] mb-1.5"
                      >
                        Manager Completion Box (Enter 4-digit OTP)
                      </label>
                      <input
                        id="sim-otp-input"
                        type="text"
                        maxLength={4}
                        inputMode="numeric"
                        disabled={simStatus !== 'in_progress' || isLocked}
                        placeholder={
                          simStatus === 'awaiting_approval'
                            ? 'Approve estimate first'
                            : 'Type 4829'
                        }
                        value={otpInput}
                        onChange={(e) => setOtpInput(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-[#E5E5EA] dark:border-[#2C2C2E] bg-[#FFFFFF] dark:bg-[#141417] font-mono text-[15px] tracking-[0.25em] text-center disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-[#007AFF]"
                      />
                    </div>

                    {otpError && (
                      <div className="flex items-center gap-1.5 text-[12px] text-[#FF3B30] font-medium">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>{otpError}</span>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={simStatus !== 'in_progress' || isLocked}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#34C759] hover:bg-[#2EB350] disabled:opacity-40 disabled:cursor-not-allowed text-white text-[13px] font-semibold transition-colors"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      <span>
                        {isLocked ? 'Bill Locked Forever' : 'Verify OTP & Lock Bill'}
                      </span>
                    </button>
                  </form>
                </div>

                {/* Bilingual WhatsApp Receipt Preview */}
                {isLocked && (
                  <div className="rounded-xl border border-[#34C759]/40 bg-[#34C759]/5 p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#1F8A3B] dark:text-[#30D158]">
                        <Share2 className="w-3.5 h-3.5" />
                        <span>WhatsApp Receipt Preview</span>
                      </span>
                      <div className="inline-flex rounded border border-[#E5E5EA] dark:border-[#2C2C2E] bg-[#FFFFFF] dark:bg-[#141417] text-[11px] font-medium overflow-hidden">
                        <button
                          type="button"
                          onClick={() => setReceiptLang('en')}
                          className={`px-2 py-0.5 ${
                            receiptLang === 'en'
                              ? 'bg-[#007AFF] text-white'
                              : 'text-[#6E6E73] dark:text-[#A1A1A6]'
                          }`}
                        >
                          EN
                        </button>
                        <button
                          type="button"
                          onClick={() => setReceiptLang('bn')}
                          className={`px-2 py-0.5 ${
                            receiptLang === 'bn'
                              ? 'bg-[#007AFF] text-white'
                              : 'text-[#6E6E73] dark:text-[#A1A1A6]'
                          }`}
                        >
                          বাংলা
                        </button>
                      </div>
                    </div>

                    <pre className="font-mono text-[11px] leading-relaxed whitespace-pre-wrap text-[#1D1D1F] dark:text-[#F5F5F7] bg-[#FFFFFF] dark:bg-[#141417] p-3 rounded-lg border border-[#E5E5EA] dark:border-[#2C2C2E]">
                      {receiptLang === 'en'
                        ? `BashaCare Verified Receipt (SHP-4012)\nFlat 5B • Bathroom Ceiling Leak\nParts ৳2,400 + Labor ৳1,000 + Petty ৳150\nTOTAL PAID: ৳3,550\nStatus: Completed & OTP Locked (#4829)`
                        : `বাসা-কেয়ার যাচাইকৃত রসিদ (SHP-4012)\nফ্ল্যাট ৫বি • বাথরুম ছাদ লিকেজ মেরামত\nমালামাল ৳২,৪০০ + মজুরি ৳১,০০০ + পেটি ৳১৫০\nসর্বমোট বিল: ৳৩,৫৫০\nঅবস্থা: সম্পন্ন ও ওটিপি লকড (#4829)`}
                    </pre>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Tab 2: Senior-Friendly Mobile Hub Preview */}
          {activeTab === 'mobile' && (
            <div className="p-5 sm:p-8 flex flex-col lg:flex-row items-center justify-center gap-8">
              {/* Controls Panel */}
              <div className="w-full max-w-sm space-y-5">
                <div>
                  <h3 className="text-lg font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                    Designed for Parents &amp; 50+ Owners
                  </h3>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-[#6E6E73] dark:text-[#A1A1A6]">
                    No crowded menus or tiny icons. A crisp 2&times;2 Bento grid puts reporting,
                    status tracking, building notices, and calling the manager one tap away.
                  </p>
                </div>

                {/* Language Toggle */}
                <div className="space-y-1.5">
                  <span className="block text-[12px] font-medium text-[#6E6E73] dark:text-[#A1A1A6]">
                    Interface Language
                  </span>
                  <div className="inline-flex p-0.5 rounded-lg border border-[#E5E5EA] dark:border-[#2C2C2E] bg-[#F5F5F7] dark:bg-[#0B0B0D]">
                    <button
                      type="button"
                      onClick={() => setMobileLang('en')}
                      className={`px-3.5 py-1.5 rounded-md text-[12px] font-semibold transition-colors ${
                        mobileLang === 'en'
                          ? 'bg-[#007AFF] text-white'
                          : 'text-[#6E6E73] dark:text-[#A1A1A6]'
                      }`}
                    >
                      English (EN)
                    </button>
                    <button
                      type="button"
                      onClick={() => setMobileLang('bn')}
                      className={`px-3.5 py-1.5 rounded-md text-[12px] font-semibold transition-colors ${
                        mobileLang === 'bn'
                          ? 'bg-[#007AFF] text-white'
                          : 'text-[#6E6E73] dark:text-[#A1A1A6]'
                      }`}
                    >
                      বাংলা (Bangla)
                    </button>
                  </div>
                </div>

                {/* Text Scale Switcher */}
                <div className="space-y-1.5">
                  <span className="block text-[12px] font-medium text-[#6E6E73] dark:text-[#A1A1A6]">
                    Senior Text Size
                  </span>
                  <div className="inline-flex p-0.5 rounded-lg border border-[#E5E5EA] dark:border-[#2C2C2E] bg-[#F5F5F7] dark:bg-[#0B0B0D]">
                    {(['normal', 'large', 'xl'] as TextScale[]).map((size) => (
                      <button
                        key={size}
                        type="button"
                        onClick={() => setTextScale(size)}
                        className={`px-3.5 py-1.5 rounded-md text-[12px] font-semibold capitalize transition-colors ${
                          textScale === size
                            ? 'bg-[#FFFFFF] dark:bg-[#2C2C2E] text-[#1D1D1F] dark:text-[#F5F5F7] shadow-sm'
                            : 'text-[#6E6E73] dark:text-[#A1A1A6]'
                        }`}
                      >
                        {size === 'xl' ? 'XL' : size}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Phone Mockup Frame */}
              <div className="w-full max-w-[320px] rounded-[28px] border-[6px] border-[#1D1D1F] dark:border-[#2C2C2E] bg-[#FBFBFD] dark:bg-[#0B0B0D] p-4 shadow-md space-y-4">
                {/* Phone Status Strip */}
                <div className="flex items-center justify-between text-[11px] font-mono text-[#6E6E73] dark:text-[#A1A1A6]">
                  <span>9:41</span>
                  <span className="px-2 py-0.5 rounded bg-[#E5E5EA]/70 dark:bg-[#141417]">
                    {mobileLang === 'en' ? 'EN' : 'বাংলা'} • {textScale.toUpperCase()}
                  </span>
                </div>

                {/* Greeting Header */}
                <div className="rounded-xl border border-[#E5E5EA] dark:border-[#2C2C2E] bg-[#FFFFFF] dark:bg-[#141417] p-3.5">
                  <div className={`font-bold text-[#1D1D1F] dark:text-[#F5F5F7] ${headerTitleClass}`}>
                    {mobileLabels.greeting}
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] text-[#6E6E73] dark:text-[#A1A1A6]">
                    {mobileLabels.building}
                  </div>
                </div>

                {/* 2x2 Bento Home Hub */}
                <div className="grid grid-cols-2 gap-2.5">
                  {[
                    {
                      id: 'raise',
                      label: mobileLabels.raise,
                      icon: PlusCircle,
                      color: 'text-[#007AFF]',
                    },
                    {
                      id: 'tickets',
                      label: mobileLabels.tickets,
                      icon: ClipboardList,
                      color: 'text-[#FF9500]',
                    },
                    {
                      id: 'notices',
                      label: mobileLabels.notices,
                      icon: Bell,
                      color: 'text-[#34C759]',
                    },
                    {
                      id: 'call',
                      label: mobileLabels.call,
                      icon: PhoneCall,
                      color: 'text-[#FF3B30]',
                    },
                  ].map((tile) => {
                    const Icon = tile.icon;
                    const active = tappedTile === tile.id;
                    return (
                      <button
                        key={tile.id}
                        type="button"
                        onClick={() => setTappedTile(tile.id)}
                        className={`p-4 rounded-xl border text-left transition-colors flex flex-col justify-between min-h-[104px] ${
                          active
                            ? 'border-[#007AFF] bg-[#007AFF]/5'
                            : 'border-[#E5E5EA] dark:border-[#2C2C2E] bg-[#FFFFFF] dark:bg-[#141417] hover:border-[#007AFF]/50'
                        }`}
                      >
                        <Icon className={`w-6 h-6 ${tile.color}`} />
                        <span
                          className={`mt-3 font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] ${tileTitleClass}`}
                        >
                          {tile.label}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Bottom Status Bar */}
                <div className="px-3 py-2 rounded-lg border border-[#E5E5EA] dark:border-[#2C2C2E] bg-[#FFFFFF] dark:bg-[#141417] text-[11px] font-medium text-[#6E6E73] dark:text-[#A1A1A6] text-center">
                  {mobileLabels.footer}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
