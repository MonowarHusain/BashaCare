import type { Metadata } from "next";
import {
  Hedvig_Letters_Sans,
  Lato,
  Noto_Sans_Bengali,
  Spline_Sans_Mono,
} from "next/font/google";
import "./globals.css";
import { PreferencesProvider } from "@/context/PreferencesContext";
import { I18nProvider } from "@/context/I18nContext";
import { ToastProvider } from "@/components/ToastProvider";
import { AuthProvider } from "@/context/AuthContext";
import { WorkspaceDataProvider } from "@/context/WorkspaceDataContext";
import { NavigationLoadingProvider } from "@/components/ui/TopNavigationLoader";
import { PREFERENCE_BOOT_SCRIPT } from "@/lib/preferencesMigration";

const hedvigLettersSans = Hedvig_Letters_Sans({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-hedvig-letters-sans",
  display: "swap",
  adjustFontFallback: false,
});

const lato = Lato({
  weight: ["400", "700", "900"],
  subsets: ["latin"],
  variable: "--font-lato",
  display: "swap",
});

const splineSansMono = Spline_Sans_Mono({
  weight: ["400", "600", "700"],
  subsets: ["latin"],
  variable: "--font-spline-sans-mono",
  display: "swap",
});

const notoSansBengali = Noto_Sans_Bengali({
  weight: ["400", "500", "600", "700"],
  subsets: ["bengali", "latin"],
  variable: "--font-noto-sans-bengali",
  display: "swap",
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
    <html
      lang="en"
      suppressHydrationWarning
      className={`${hedvigLettersSans.variable} ${lato.variable} ${splineSansMono.variable} ${notoSansBengali.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: PREFERENCE_BOOT_SCRIPT }} />
      </head>
      <body className="antialiased min-h-screen bg-background text-foreground font-sans">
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
      </body>
    </html>
  );
}
