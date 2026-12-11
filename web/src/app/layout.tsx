import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { PreferencesProvider } from "@/context/PreferencesContext";
import { SeniorPreferencesProvider } from "@/context/SeniorPreferencesContext";
import { I18nProvider } from "@/context/I18nContext";
import { ToastProvider } from "@/components/ToastProvider";
import { AuthProvider } from "@/context/AuthContext";
import { WorkspaceDataProvider } from "@/context/WorkspaceDataContext";
import { NavigationLoadingProvider } from "@/components/ui/TopNavigationLoader";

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
        className={`${geistSans.variable} ${geistMono.variable} antialiased min-h-screen bg-[#F2F2F7] dark:bg-black text-[#111114] dark:text-[#F2F2F7]`}
      >
        <SeniorPreferencesProvider>
          <PreferencesProvider>
            <I18nProvider>
              <ToastProvider>
                <AuthProvider>
                  <NavigationLoadingProvider>
                    <WorkspaceDataProvider>{children}</WorkspaceDataProvider>
                  </NavigationLoadingProvider>
                </AuthProvider>
              </ToastProvider>
            </I18nProvider>
          </PreferencesProvider>
        </SeniorPreferencesProvider>
      </body>
    </html>
  );
}
