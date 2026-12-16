import { Suspense } from "react";
import type { Metadata } from "next";
import "./globals.css";
import Navbar from "./components/Navbar";

export const metadata: Metadata = {
  title: "Their New Leash Dog Shelter Management System",
  description: "Offline source review copy",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        <Suspense fallback={null}><Navbar /></Suspense>
        <main className="children flex-1">{children}</main>
      </body>
    </html>
  );
}
