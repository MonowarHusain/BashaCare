import { useEffect, useState } from 'react';
import { ArrowUpRight, Download, Github } from 'lucide-react';

interface ReleaseInfo {
  tag: string | null;
  apkUrl: string;
}

const FALLBACK_RELEASES_URL = 'https://github.com/MonowarHusain/BashaCare/releases';

export function Hero() {
  const [release, setRelease] = useState<ReleaseInfo>({
    tag: null,
    apkUrl: FALLBACK_RELEASES_URL,
  });

  useEffect(() => {
    let active = true;
    fetch('https://api.github.com/repos/MonowarHusain/BashaCare/releases/latest', {
      headers: { Accept: 'application/vnd.github+json' },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        const assets: Array<{ name?: string; browser_download_url?: string }> =
          Array.isArray(data.assets) ? data.assets : [];
        const apkAsset = assets.find((a) =>
          typeof a.name === 'string' && a.name.toLowerCase().endsWith('.apk')
        );
        setRelease({
          tag: typeof data.tag_name === 'string' ? data.tag_name : null,
          apkUrl: apkAsset?.browser_download_url || data.html_url || FALLBACK_RELEASES_URL,
        });
      })
      .catch(() => {
        // Fallback link remains GitHub releases page
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <section className="pt-16 pb-14 sm:pt-24 sm:pb-18 px-4 sm:px-6">
      <div className="max-w-4xl mx-auto text-center">
        {/* Centered Pill Badge */}
        <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full border border-[#E5E5EA] dark:border-[#2C2C2E] bg-[#FFFFFF] dark:bg-[#141417] text-[12px] font-medium text-[#6E6E73] dark:text-[#A1A1A6] mb-6">
          <span className="w-1.5 h-1.5 rounded-full bg-[#34C759]" />
          <span>Android (Kotlin Compose) • Next.js Web • EN / বাংলা</span>
        </div>

        {/* Crisp Headline */}
        <h1 className="text-4xl sm:text-5xl md:text-[56px] font-bold tracking-[-0.03em] leading-[1.08] text-[#1D1D1F] dark:text-[#F5F5F7]">
          Apartment Maintenance Without Bill Disputes.
        </h1>

        {/* Plain-English Subheadline */}
        <p className="mt-5 text-[16px] sm:text-[18px] leading-relaxed text-[#6E6E73] dark:text-[#A1A1A6] max-w-2xl mx-auto">
          Transparent apartment repair, bill verification, and committee management — built for
          everyday Dhaka flats. Every repair above{' '}
          <span className="font-mono text-[#1D1D1F] dark:text-[#F5F5F7]">৳2,000</span> requires owner
          approval, every final bill is sealed with a 4-digit resident OTP lock, and basement
          maintenance logs sync automatically offline.
        </p>

        {/* Primary & Secondary CTAs */}
        <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
          <a
            href="https://bashacare-web.vercel.app/"
            target="_blank"
            rel="noreferrer"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#007AFF] hover:bg-[#0066D6] text-white text-[14px] font-semibold transition-colors"
          >
            <span>Open Web Panel</span>
            <ArrowUpRight className="w-4 h-4" />
          </a>

          <a
            href={release.apkUrl}
            target="_blank"
            rel="noreferrer"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl border border-[#E5E5EA] dark:border-[#2C2C2E] bg-[#FFFFFF] dark:bg-[#141417] hover:bg-[#F5F5F7] dark:hover:bg-[#1C1C20] text-[#1D1D1F] dark:text-[#F5F5F7] text-[14px] font-semibold transition-colors"
          >
            <Download className="w-4 h-4 text-[#007AFF]" />
            <span>Download Android APK</span>
            {release.tag && (
              <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-[#F5F5F7] dark:bg-[#2C2C2E] text-[#6E6E73] dark:text-[#A1A1A6]">
                {release.tag}
              </span>
            )}
          </a>
        </div>

        {/* Tertiary Source Link */}
        <div className="mt-4">
          <a
            href="https://github.com/MonowarHusain/BashaCare"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#6E6E73] dark:text-[#A1A1A6] hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7] transition-colors"
          >
            <Github className="w-3.5 h-3.5" />
            <span>View Source on GitHub</span>
          </a>
        </div>

        {/* Compact Trust Strip */}
        <div className="mt-8 pt-6 border-t border-[#E5E5EA] dark:border-[#2C2C2E] max-w-xl mx-auto flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[12px] font-medium text-[#6E6E73] dark:text-[#A1A1A6]">
          <span>Offline Basement Sync</span>
          <span className="text-[#E5E5EA] dark:text-[#2C2C2E]">•</span>
          <span>4-Digit OTP Bill Lock</span>
          <span className="text-[#E5E5EA] dark:text-[#2C2C2E]">•</span>
          <span>Free &amp; Open Source</span>
        </div>
      </div>
    </section>
  );
}
