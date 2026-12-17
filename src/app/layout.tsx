import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "BookPilot AI — Autonomous Book Publishing & Marketing Agent",
  description:
    "Autonomous AI business management platform for ZERO TO AI AGENCY OWNER and digital publishing products.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-slate-950 text-slate-100 antialiased">{children}</body>
    </html>
  );
}
