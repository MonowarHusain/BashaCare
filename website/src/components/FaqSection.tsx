import { ChevronDown } from 'lucide-react';

const faqs = [
  {
    q: 'Do plumbers or electricians need to install the app?',
    a: 'No—the building manager logs vendor details, costs, and completions on their behalf.',
  },
  {
    q: 'What happens if the manager is in the basement with no internet?',
    a: 'Room + WorkManager queue the update locally and sync automatically when signal returns.',
  },
  {
    q: 'Can a completed repair bill be edited later?',
    a: "No—once verified with the resident's 4-digit OTP, isLocked freezes the record permanently.",
  },
  {
    q: 'Can a building use BashaCare in Bangla?',
    a: 'Yes—every screen, status badge, and WhatsApp receipt supports instant EN / বাংলা switching.',
  },
  {
    q: 'What about emergency repairs over ৳2,000?',
    a: 'Managers can trigger an Emergency Override with a mandatory documented reason that appears clearly on the committee ledger.',
  },
];

export function FaqSection() {
  return (
    <section
      id="faq"
      className="py-20 px-4 sm:px-6 border-t border-[#E5E5EA] dark:border-[#2C2C2E]"
    >
      <div className="max-w-3xl mx-auto">
        <div className="text-center mb-10">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
            Frequently Asked Questions
          </h2>
          <p className="mt-2 text-[14px] text-[#6E6E73] dark:text-[#A1A1A6]">
            Practical answers for apartment committees, owners, and caretakers.
          </p>
        </div>

        <div className="rounded-2xl border border-[#E5E5EA] dark:border-[#2C2C2E] bg-[#FFFFFF] dark:bg-[#141417] divide-y divide-[#E5E5EA] dark:divide-[#2C2C2E] overflow-hidden">
          {faqs.map((item) => (
            <details key={item.q} className="group">
              <summary className="list-none cursor-pointer px-5 py-4 flex items-center justify-between gap-4 text-[14.5px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] hover:bg-[#FBFBFD] dark:hover:bg-[#18181B] transition-colors">
                <span>{item.q}</span>
                <ChevronDown className="w-4 h-4 text-[#6E6E73] dark:text-[#A1A1A6] shrink-0 transition-transform duration-200 group-open:rotate-180" />
              </summary>
              <div className="px-5 pb-4 pt-0 text-[13.5px] leading-relaxed text-[#6E6E73] dark:text-[#A1A1A6]">
                {item.a}
              </div>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
