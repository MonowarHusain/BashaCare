import { useEffect, useState } from 'react';
import { Navbar } from './components/Navbar';
import { Hero } from './components/Hero';
import { InteractiveDemo } from './components/InteractiveDemo';
import { FeatureGrid } from './components/FeatureGrid';
import { SetupGuide } from './components/SetupGuide';
import { ArchitectureSection } from './components/ArchitectureSection';
import { FaqSection } from './components/FaqSection';
import { Footer } from './components/Footer';

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof document !== 'undefined') {
      return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
    }
    return 'light';
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem('bashacare-theme', theme);
    } catch {
      // ignore storage restrictions
    }
  }, [theme]);

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FBFBFD] text-[#1D1D1F] dark:bg-[#0B0B0D] dark:text-[#F5F5F7]">
      <Navbar theme={theme} onToggleTheme={handleToggleTheme} />
      <main className="flex-1">
        <Hero />
        <InteractiveDemo />
        <FeatureGrid />
        <SetupGuide />
        <ArchitectureSection />
        <FaqSection />
      </main>
      <Footer />
    </div>
  );
}
