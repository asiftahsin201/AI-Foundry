import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

export const metadata: Metadata = {
  title: "AI Foundry for the Students’ Union (prototype)",
  description:
    "Team H07 Beta Build prototype: the LSBU AI Foundry request and pipeline manager for Students’ Union staff. Test data only.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB" className={inter.variable}>
      <body className="min-h-screen font-sans antialiased">
        <a
          href="#main"
          className="sr-only z-50 rounded-lg bg-white p-3 font-semibold text-brand focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:outline-3 focus:outline-focus"
        >
          Skip to main content
        </a>
        {children}
      </body>
    </html>
  );
}
