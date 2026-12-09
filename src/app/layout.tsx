import type { Metadata } from "next";
import { JetBrains_Mono, Manrope } from "next/font/google";
import "./globals.css";

const manrope = Manrope({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-ui",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "RelayGrid · Civic-to-Relief Supply Chain Swarm",
  description:
    "Autonomous hyperlocal civic-to-relief supply chain coordination for Hyderabad flash-flood response.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${manrope.variable} ${jetbrainsMono.variable} h-full dark antialiased`}
    >
      <body className="h-full overflow-hidden bg-[var(--canvas)] text-[var(--text)]">
        {children}
      </body>
    </html>
  );
}
