import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SupplyShield | Intelligent Supplier Due Diligence",
  description: "Explainable supplier risk assessment, evidence verification, and approval workflows for automotive procurement.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
