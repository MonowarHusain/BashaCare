import { ShieldCheck, Smartphone, WifiOff, Building2 } from 'lucide-react';

const features = [
  {
    icon: ShieldCheck,
    accent: 'text-[#007AFF]',
    title: 'Financial Guardrails & OTP Lock',
    description:
      'Automatic Owner approval gate for estimates over ৳2,000, ৳500 petty cash cap, emergency override audit trail, and irreversible 4-digit OTP bill locking.',
    meta: 'Ledger Integrity',
  },
  {
    icon: Smartphone,
    accent: 'text-[#34C759]',
    title: 'Built for 50+ Flat Owners',
    description:
      'High-contrast 2×2 Bento tile hub, adjustable text scaling, natural Bangladeshi Bangla (বাংলা) & English switch, 1-tap Call Manager, and WhatsApp receipt sharing.',
    meta: 'Accessible UX',
  },
  {
    icon: WifiOff,
    accent: 'text-[#FF9500]',
    title: 'Offline Basement Sync',
    description:
      'Managers log repairs and completions even with zero mobile signal in basements—Room SQLite and WorkManager flush records to Firestore automatically once back online.',
    meta: 'Zero Signal Resilient',
  },
  {
    icon: Building2,
    accent: 'text-[#007AFF]',
    title: 'Multi-Building & Tenant Privacy',
    description:
      'Apartment-code onboarding with Founding Owner approval, role-based access (no technician logins required), tenant move-in date history isolation, and .xlsx committee ledger exports.',
    meta: 'Role Governance',
  },
];

export function FeatureGrid() {
  return (
    <section id="features" className="py-20 px-4 sm:px-6 border-t border-[#E5E5EA] dark:border-[#2C2C2E]">
      <div className="max-w-5xl mx-auto">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
            Built for Everyday Dhaka Apartment Operations
          </h2>
          <p className="mt-2.5 text-[15px] text-[#6E6E73] dark:text-[#A1A1A6]">
            Every guardrail solves real cash-handling, vendor coordination, and basement connectivity gaps.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {features.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="p-6 rounded-2xl border border-[#E5E5EA] dark:border-[#2C2C2E] bg-[#FFFFFF] dark:bg-[#141417] flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-10 h-10 rounded-xl border border-[#E5E5EA] dark:border-[#2C2C2E] bg-[#FBFBFD] dark:bg-[#0B0B0D] flex items-center justify-center">
                      <Icon className={`w-5 h-5 ${item.accent}`} />
                    </div>
                    <span className="font-mono text-[11px] font-medium text-[#6E6E73] dark:text-[#A1A1A6]">
                      {item.meta}
                    </span>
                  </div>

                  <h3 className="text-[17px] font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-[14px] leading-relaxed text-[#6E6E73] dark:text-[#A1A1A6]">
                    {item.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
