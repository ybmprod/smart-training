import type { Metadata } from "next";
import type { ReactNode } from "react";
import localFont from "next/font/local";
import { Haptics } from "@/components/Haptics";
import "./globals.css";

// Self-hosted from the locally installed SF Pro Display file so mobile devices
// receive the same font instead of falling back to a platform default.
const sfPro = localFont({
  src: "./fonts/SFProDisplay.otf",
  variable: "--font-sf-pro",
  display: "swap",
  weight: "400",
  style: "normal",
  fallback: ["-apple-system", "BlinkMacSystemFont", "Segoe UI", "system-ui", "sans-serif"],
});

// Bundled tabular typeface for countdowns, KPIs, week indices, and hashes.
const numericFont = localFont({
  src: "./fonts/JetBrainsMono-Regular.woff2",
  variable: "--font-jetbrains-mono",
  display: "swap",
  weight: "400",
  style: "normal",
  fallback: ["ui-monospace", "SFMono-Regular", "Menlo", "Consolas", "monospace"],
});

export const metadata: Metadata = {
  title: {
    default: "Smart On Job Education Training · Placement Ledger & Digital Logbook",
    template: "%s - Smart On Job Education Training",
  },
  description:
    "Smart OJET unifies pre-placement countdown matching, multi-channel application tracking, ZIMDEF compliance, and tamper-proof weekly digital logbooks for Zimbabwean polytechnic attachments.",
  icons: {
    icon: "/brand/smart-ojet-tertiary-education.png",
    apple: "/brand/smart-ojet-tertiary-education.png",
  },
};

const themeBootstrap = `try{var t=localStorage.getItem("ojet-theme");if(t==="dark")document.documentElement.dataset.theme="dark";}catch(e){}`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`${sfPro.variable} ${numericFont.variable}`}
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootstrap }} />
      </head>
      <body>
        <a className="skip-link" href="#main-content">Skip To Main Content</a>
        {children}
        <Haptics />
      </body>
    </html>
  );
}
