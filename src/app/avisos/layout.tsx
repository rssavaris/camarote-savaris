import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Avisos · Camarote Savaris",
  manifest: "/avisos.webmanifest",
  appleWebApp: { capable: true, title: "Avisos Camarote" },
  robots: { index: false },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
