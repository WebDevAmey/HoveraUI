import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Newsreader } from "next/font/google";
import { LibraryOnly } from "@/components/site/library-only";
import { SiteHeader } from "@/components/site/site-header";
import "./globals.css";

const sans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const mono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const serif = Newsreader({
  variable: "--font-newsreader",
  style: ["normal", "italic"],
  axes: ["opsz"],
  subsets: ["latin"],
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "HoveraUI — a small library of original components",
    template: "%s · HoveraUI",
  },
  description:
    "Original React components, each built around one idea. Copy the source, keep the craft.",
  openGraph: { type: "website", siteName: "HoveraUI" },
};

export const viewport: Viewport = {
  themeColor: "#f4f3f1",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // One theme for the whole library: every page and every preview is set in the light palette.
    // Browser extensions add attributes to these two tags before React loads; that is not our mismatch to report.
    <html lang="en" data-theme="light" className={`${sans.variable} ${mono.variable} ${serif.variable}`} suppressHydrationWarning>
      <body suppressHydrationWarning>
        <LibraryOnly>
          <a
            href="#main"
            className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-50 focus:rounded-md focus:bg-ink focus:px-3 focus:py-2 focus:text-canvas"
          >
            Skip to content
          </a>
          <SiteHeader />
        </LibraryOnly>
        <main id="main">{children}</main>
      </body>
    </html>
  );
}
