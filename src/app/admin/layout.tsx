import type { Metadata } from "next";

export const metadata: Metadata = { manifest: "/admin.webmanifest", appleWebApp: { capable: true, title: "Camarote" }, robots: { index: false, follow: false } };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
