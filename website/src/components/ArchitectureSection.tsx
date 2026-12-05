import { ArrowUpRight, DatabaseZap, EyeOff, Shield } from 'lucide-react';

const pillars = [
  {
    icon: Shield,
    title: 'Strict Firestore Security Rules',
    description:
      'Multi-building membership isolation and immutable locked bills (resource.data.isLocked != true) are enforced server-side inside Cloud Firestore.',
    linkLabel: 'Inspect firebase/firestore.rules',
    href: 'https://github.com/MonowarHusain/BashaCare/blob/main/firebase/firestore.rules',
  },
  {
    icon: EyeOff,
    title: 'Tenant Move-In Privacy',
    description:
      'Tenants never see prior owner repair history or flat expenses dated before their official move-in timestamp, while flat owners keep continuous records.',
    linkLabel: 'Inspect Android Client (android/)',
    href: 'https://github.com/MonowarHusain/BashaCare/tree/main/android',
  },
  {
    icon: DatabaseZap,
    title: 'Zero-Bloat Stack',
    description:
      'Engineered to stay lightweight on Firebase Spark tier with zero image-storage overhead, no technician accounts, and no unnecessary device permissions.',
    linkLabel: 'Inspect Web Panel (web/)',
    href: 'https://github.com/MonowarHusain/BashaCare/tree/main/web',
  },
];

export function ArchitectureSection() {
  return (
    <section
      id="architecture"
      className="py-20 px-4 sm:px-6 border-t border-[#E5E5EA] dark:border-[#2C2C2E]"
    >
      <div className="max-w-5xl mx-auto">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
            Trust &amp; Open Architecture
          </h2>
          <p className="mt-2.5 text-[15px] text-[#6E6E73] dark:text-[#A1A1A6]">
            Open-source monorepo pairing native Kotlin Jetpack Compose with Next.js App Router and Firestore rules.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {pillars.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="p-6 rounded-2xl border border-[#E5E5EA] dark:border-[#2C2C2E] bg-[#FFFFFF] dark:bg-[#141417] flex flex-col justify-between space-y-5"
              >
                <div>
                  <div className="w-9 h-9 rounded-lg border border-[#E5E5EA] dark:border-[#2C2C2E] bg-[#FBFBFD] dark:bg-[#0B0B0D] flex items-center justify-center mb-4">
                    <Icon className="w-4 h-4 text-[#007AFF]" />
                  </div>
                  <h3 className="text-[16px] font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-[13.5px] leading-relaxed text-[#6E6E73] dark:text-[#A1A1A6]">
                    {item.description}
                  </p>
                </div>

                <a
                  href={item.href}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[#007AFF] hover:underline"
                >
                  <span>{item.linkLabel}</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </a>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
