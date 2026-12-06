import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { PreferencesProvider } from "@/context/PreferencesContext";
import { I18nProvider } from "@/context/I18nContext";
import { ToastProvider } from "@/components/ToastProvider";
import { AuthProvider } from "@/context/AuthContext";
import { WorkspaceDataProvider } from "@/context/WorkspaceDataContext";

const geistSans = localFont({
  src: "./fonts/GeistVF.woff",
  variable: "--font-geist-sans",
  weight: "100 900",
});
const geistMono = localFont({
  src: "./fonts/GeistMonoVF.woff",
  variable: "--font-geist-mono",
  weight: "100 900",
});

export const metadata: Metadata = {
  title: "BashaCare (বাসা-কেয়ার) — Residential Building Maintenance & Finance",
  description:
    "Residential Property Maintenance & Financial Governance Platform for Bangladesh Apartment Buildings",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased min-h-screen bg-[#FBFBFD] dark:bg-[#0B0B0D] text-slate-900 dark:text-zinc-100`}
      >
        <PreferencesProvider>
          <I18nProvider>
            <ToastProvider>
              <AuthProvider>
                <WorkspaceDataProvider>{children}</WorkspaceDataProvider>
              </AuthProvider>
            </ToastProvider>
          </I18nProvider>
        </PreferencesProvider>
      </body>
    </html>
  );
}
