import type { Metadata } from "next";
import Script from "next/script";
import "./globals.css";
import { I18nProvider } from "@/i18n";
import { AuthProvider } from "@/contexts/auth-context";
import { DemoModeProvider } from "@/contexts/demo-mode-context";
import { InvestorDataProvider } from "@/contexts/investor-data-context";
import { NAVDataProvider } from "@/contexts/nav-data-context";
import { Toaster } from "@/components/ui/sonner";
import { DemoModeSwitcher } from "@/components/common/demo-mode-switcher";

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
      <Script
        id="theme-console-shim"
        strategy="afterInteractive"
        dangerouslySetInnerHTML={{
          __html: `
              (function() {
                if (typeof CSS !== 'undefined' && typeof CSS.registerProperty === 'undefined') {
                  CSS.registerProperty = function() {};
                }
                var getThemeColors = function() {
                  return { exportedColors: {}, themes: {}, activeTheme: 'light' };
                };
                window.getThemeColors = getThemeColors;
                document.getThemeColors = getThemeColors;
                var originalConsoleError = console.error;
                console.error = function() {
                  var args = Array.prototype.slice.call(arguments);
                  var firstArg = args[0];
                  var msg = typeof firstArg === 'string' ? firstArg : (firstArg && firstArg.message ? firstArg.message : '');
                  if (msg.indexOf('getThemeColors') !== -1 || msg.indexOf('exportedColors') !== -1 || msg.indexOf('Cannot destructure property') !== -1) {
                    return;
                  }
                  return originalConsoleError.apply(console, args);
                };
                var originalOnError = window.onerror;
                window.onerror = function(event, source, lineno, colno, error) {
                  var msg = typeof event === 'string' ? event : (event && event.message ? event.message : '');
                  if (msg.indexOf('getThemeColors') !== -1 || msg.indexOf('exportedColors') !== -1) {
                    return true;
                  }
                  if (originalOnError) {
                    return originalOnError.call(window, event, source, lineno, colno, error);
                  }
                  return false;
                };
                window.addEventListener('unhandledrejection', function(event) {
                  var reason = event.reason;
                  var msg = reason && reason.message ? reason.message : '';
                  if (msg.indexOf('getThemeColors') !== -1 || msg.indexOf('exportedColors') !== -1) {
                    event.preventDefault();
                  }
                });
              })();
            `,
        }}
      />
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
