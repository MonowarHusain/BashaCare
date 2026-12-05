import { Copy, KeyRound, UserCheck } from 'lucide-react';

export function SetupGuide() {
  return (
    <section
      id="workflow"
      className="py-20 px-4 sm:px-6 border-t border-[#E5E5EA] dark:border-[#2C2C2E]"
    >
      <div className="max-w-5xl mx-auto">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
            From Apartment Onboarding to Locked Ledger
          </h2>
          <p className="mt-2.5 text-[15px] text-[#6E6E73] dark:text-[#A1A1A6]">
            Three predictable steps align owners, tenants, caretakers, and the building committee.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* Step 1 */}
          <div className="p-6 rounded-2xl border border-[#E5E5EA] dark:border-[#2C2C2E] bg-[#FFFFFF] dark:bg-[#141417] flex flex-col justify-between space-y-5">
            <div>
              <span className="font-mono text-[11px] font-semibold text-[#007AFF]">
                STEP 01
              </span>
              <h3 className="mt-1.5 text-[16px] font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                Create Apartment &amp; Share Code
              </h3>
              <p className="mt-2 text-[13.5px] leading-relaxed text-[#6E6E73] dark:text-[#A1A1A6]">
                The Founding Owner registers the building once and receives a short monospace
                Apartment Code to share on the building noticeboard or WhatsApp group.
              </p>
            </div>

            <div className="p-3.5 rounded-xl border border-[#E5E5EA] dark:border-[#2C2C2E] bg-[#FBFBFD] dark:bg-[#0B0B0D] flex items-center justify-between">
              <div>
                <div className="text-[11px] text-[#6E6E73] dark:text-[#A1A1A6]">
                  Shapla Heights
                </div>
                <div className="font-mono text-[15px] font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                  SHP-4012
                </div>
              </div>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#E5E5EA] dark:border-[#2C2C2E] bg-[#FFFFFF] dark:bg-[#141417] text-[11px] font-medium text-[#007AFF]">
                <Copy className="w-3 h-3" />
                <span>Share</span>
              </span>
            </div>
          </div>

          {/* Step 2 */}
          <div className="p-6 rounded-2xl border border-[#E5E5EA] dark:border-[#2C2C2E] bg-[#FFFFFF] dark:bg-[#141417] flex flex-col justify-between space-y-5">
            <div>
              <span className="font-mono text-[11px] font-semibold text-[#007AFF]">
                STEP 02
              </span>
              <h3 className="mt-1.5 text-[16px] font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                Approve Members &amp; Run Repairs
              </h3>
              <p className="mt-2 text-[13.5px] leading-relaxed text-[#6E6E73] dark:text-[#A1A1A6]">
                Flat Owners and Tenants join via code and pass the approval gate. The Building
                Manager handles local <em>mistris</em> and logs costs—no technician logins needed.
              </p>
            </div>

            <div className="p-3.5 rounded-xl border border-[#E5E5EA] dark:border-[#2C2C2E] bg-[#FBFBFD] dark:bg-[#0B0B0D] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <UserCheck className="w-4 h-4 text-[#34C759]" />
                <div>
                  <div className="text-[12px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                    Flat 5B • Approved
                  </div>
                  <div className="text-[11px] text-[#6E6E73] dark:text-[#A1A1A6]">
                    Tenant Move-In: Nov 1
                  </div>
                </div>
              </div>
              <span className="font-mono text-[11px] font-semibold text-[#34C759]">ACTIVE</span>
            </div>
          </div>

          {/* Step 3 */}
          <div className="p-6 rounded-2xl border border-[#E5E5EA] dark:border-[#2C2C2E] bg-[#FFFFFF] dark:bg-[#141417] flex flex-col justify-between space-y-5">
            <div>
              <span className="font-mono text-[11px] font-semibold text-[#007AFF]">
                STEP 03
              </span>
              <h3 className="mt-1.5 text-[16px] font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                Seal Bills with 4-Digit OTP
              </h3>
              <p className="mt-2 text-[13.5px] leading-relaxed text-[#6E6E73] dark:text-[#A1A1A6]">
                Residents verify completed repairs by reading out their 4-digit OTP, freezing the
                expense permanently on both Android and the Web Committee Ledger.
              </p>
            </div>

            <div className="p-3.5 rounded-xl border border-[#E5E5EA] dark:border-[#2C2C2E] bg-[#FBFBFD] dark:bg-[#0B0B0D] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <KeyRound className="w-4 h-4 text-[#007AFF]" />
                <div>
                  <div className="font-mono text-[14px] font-bold tracking-[0.15em] text-[#1D1D1F] dark:text-[#F5F5F7]">
                    4829
                  </div>
                  <div className="text-[11px] text-[#6E6E73] dark:text-[#A1A1A6]">
                    isLocked: true
                  </div>
                </div>
              </div>
              <span className="font-mono text-[12px] font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                ৳3,550
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
