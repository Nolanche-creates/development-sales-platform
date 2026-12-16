import type { Metadata, Viewport } from "next";
import { Dancing_Script, Geist } from "next/font/google";
import { copy } from "@/copy/en";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const script = Dancing_Script({ variable: "--font-script", subsets: ["latin"], weight: ["600", "700"] });

export const metadata: Metadata = {
  title: copy.platformName,
  description: copy.home.intro,
  // Nothing is indexed by search engines until launch.
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#000000",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-ZA" className={`${geistSans.variable} ${script.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
