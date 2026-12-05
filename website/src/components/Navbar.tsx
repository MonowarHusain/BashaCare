import { Github, Moon, Sun, ArrowUpRight } from 'lucide-react';
import { BashaCareLogo } from './BashaCareLogo';

interface NavbarProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}

const navLinks = [
  { href: '#demo', label: 'Demo' },
  { href: '#features', label: 'Features' },
  { href: '#workflow', label: 'Workflow' },
  { href: '#architecture', label: 'Architecture' },
  { href: '#faq', label: 'FAQ' },
];

export function Navbar({ theme, onToggleTheme }: NavbarProps) {
  return (
    <header className="sticky top-0 z-50 border-b border-[#E5E5EA] dark:border-[#2C2C2E] bg-[#FBFBFD]/85 dark:bg-[#0B0B0D]/85 backdrop-blur-xl">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
        {/* Left: App Icon + Wordmark */}
        <a
          href="#"
          className="flex items-center gap-2.5 text-[#1D1D1F] dark:text-[#F5F5F7] font-semibold tracking-tight text-[15px]"
        >
          <BashaCareLogo className="w-7 h-7" />
          <span>BashaCare</span>
        </a>

        {/* Center: Section Links */}
        <nav className="hidden md:flex items-center gap-6">
          {navLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="text-[13px] font-medium text-[#6E6E73] dark:text-[#A1A1A6] hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7] transition-colors"
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* Right: Theme Toggle + GitHub + Primary CTA */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="p-2 rounded-lg border border-[#E5E5EA] dark:border-[#2C2C2E] bg-[#FFFFFF] dark:bg-[#141417] text-[#6E6E73] dark:text-[#A1A1A6] hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7] transition-colors"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <a
            href="https://github.com/MonowarHusain/BashaCare"
            target="_blank"
            rel="noreferrer"
            aria-label="View source on GitHub"
            className="p-2 rounded-lg border border-[#E5E5EA] dark:border-[#2C2C2E] bg-[#FFFFFF] dark:bg-[#141417] text-[#6E6E73] dark:text-[#A1A1A6] hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7] transition-colors"
          >
            <Github className="w-4 h-4" />
          </a>

          <a
            href="https://bashacare-web.vercel.app/"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#007AFF] hover:bg-[#0066D6] text-white text-[13px] font-medium transition-colors"
          >
            <span>Open Web Panel</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>
    </header>
  );
}
