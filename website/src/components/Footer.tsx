export function Footer() {
  return (
    <footer className="border-t border-[#E5E5EA] dark:border-[#2C2C2E] py-8 px-4 sm:px-6">
      <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-[12.5px] text-[#6E6E73] dark:text-[#A1A1A6]">
        <div>BashaCare • Open Source • Built by Monowar Husain • iMono</div>

        <div className="flex items-center gap-5 font-medium">
          <a
            href="https://bashacare-web.vercel.app/"
            target="_blank"
            rel="noreferrer"
            className="hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7] transition-colors"
          >
            Web Panel
          </a>
          <a
            href="https://github.com/MonowarHusain/BashaCare/releases"
            target="_blank"
            rel="noreferrer"
            className="hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7] transition-colors"
          >
            Releases
          </a>
          <a
            href="https://github.com/MonowarHusain/BashaCare"
            target="_blank"
            rel="noreferrer"
            className="hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7] transition-colors"
          >
            GitHub
          </a>
        </div>
      </div>
    </footer>
  );
}
