import type { Metadata } from "next";
import Link from "next/link";
import "@rainbow-me/rainbowkit/styles.css";
import "./globals.css";
import { AppProviders } from "@/components/providers/AppProviders";
import { isEnvValid, missingConfigKeys } from "@/lib/env";

export const metadata: Metadata = {
  title: "FlexToken",
  description: "Acquire and manage FlexToken baskets on Sepolia"
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen bg-slate-950 text-slate-50">
        <AppProviders>
          {!isEnvValid ? (
            <div className="bg-red-600 text-white text-center text-sm px-4 py-2">
              Missing environment configuration: {missingConfigKeys.join(", ")}
            </div>
          ) : null}
          <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 pb-16 pt-10">
            <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <Link href="/" className="text-lg font-semibold text-white">
                FlexToken
              </Link>
              <nav className="flex items-center gap-4 text-sm text-slate-300">
                <Link href="/" className="hover:text-slate-50">
                  Dashboard
                </Link>
                <Link href="/faq" className="hover:text-slate-50">
                  FAQ
                </Link>
                <Link href="/admin" className="hover:text-slate-50">
                  Admin
                </Link>
              </nav>
            </header>
            {children}
          </div>
        </AppProviders>
      </body>
    </html>
  );
}
