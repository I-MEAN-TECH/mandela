import type { Metadata, Viewport } from "next";
import { Inter, Poppins, Geist_Mono } from "next/font/google";
import { SiteNav } from "@/components/SiteNav";
import { SiteFooter } from "@/components/SiteFooter";
import "./globals.css";

/** Same three families as the product — one voice everywhere. */
const inter = Inter({ subsets: ["latin"], variable: "--inter", display: "swap" });
const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--poppins",
  display: "swap",
});
const mono = Geist_Mono({ subsets: ["latin"], variable: "--mandela-mono", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL("https://mandela.school"),
  title: {
    default: "Mandela — school records for a supported pilot",
    template: "%s · Mandela",
  },
  description:
    "Mandela is preparing a small, founder-assisted school pilot focused on learner records, teacher attendance, and fee records.",
  openGraph: {
    type: "website",
    siteName: "Mandela",
    title: "Mandela — school records for a supported pilot",
    description:
      "A small, founder-assisted school pilot focused on learner records, teacher attendance, and fee records.",
  },
  twitter: { card: "summary_large_image" },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#102e26",
};

const ORG_JSON_LD = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "Mandela",
  applicationCategory: "BusinessApplication",
  operatingSystem: "Web",
  description:
    "Mandela is preparing a founder-assisted school pilot focused on learner records, teacher attendance, and fee records.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${poppins.variable} ${mono.variable}`}>
      <body>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(ORG_JSON_LD) }}
        />
        <SiteNav />
        <main id="main">{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}
