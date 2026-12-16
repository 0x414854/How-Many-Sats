import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "How Many Sats? — Bitcoin Through Time",
  description: "See how many satoshis your dollars could buy today, or could have bought on any day in Bitcoin's market history.",
  metadataBase: new URL("https://how-many-sats.vercel.app"),
  openGraph: {
    title: "How Many Sats? — Bitcoin Through Time",
    description: "One dollar. Every Bitcoin era. See how many sats you could get.",
    type: "website"
  },
  twitter: {
    card: "summary_large_image",
    title: "How Many Sats? — Bitcoin Through Time",
    description: "One dollar. Every Bitcoin era. See how many sats you could get."
  }
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
