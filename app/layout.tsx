import type { Metadata } from "next";
import "./globals.css";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "MeterSift — find out what your LLM APIs should cost",
    template: "%s | MeterSift",
  },
  description:
    "A free audit that shows what your LLM API workloads cost today, which cheaper models meet your quality bar, and which pricing levers you are missing.",
  openGraph: {
    type: "website",
    siteName: "MeterSift",
    title: "MeterSift — find out what your LLM APIs should cost",
    description:
      "Describe your LLM workloads in plain English and get a sourced, deterministic savings report.",
  },
  twitter: {
    card: "summary_large_image",
    title: "MeterSift — find out what your LLM APIs should cost",
    description:
      "Describe your LLM workloads in plain English and get a sourced, deterministic savings report.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[var(--color-canvas)] text-[var(--color-ink)] antialiased">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:shadow"
        >
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
