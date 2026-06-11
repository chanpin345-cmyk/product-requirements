import type { Metadata } from "next";
import "./globals.css";
import { I18nProvider } from "@/i18n";
import { AuthProvider } from "@/contexts/auth-context";
import { DemoModeProvider } from "@/contexts/demo-mode-context";
import { InvestorDataProvider } from "@/contexts/investor-data-context";
import { NAVDataProvider } from "@/contexts/nav-data-context";
import { DemoModeSwitcher } from "@/components/demo/demo-mode-switcher";
import { Toaster } from "@/components/ui/sonner";

export const metadata: Metadata = {
  title: "RWA Asset Platform - Digital Asset Issuance & Management",
  description: "A comprehensive platform for tokenizing and managing real world assets with blockchain technology",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="font-sans antialiased">
        <DemoModeProvider>
          <AuthProvider>
            <I18nProvider>
              <InvestorDataProvider>
                <NAVDataProvider>
                  {children}
                  <Toaster richColors position="top-right" />
                  <DemoModeSwitcher />
                </NAVDataProvider>
              </InvestorDataProvider>
            </I18nProvider>
          </AuthProvider>
        </DemoModeProvider>
      </body>
    </html>
  );
}
