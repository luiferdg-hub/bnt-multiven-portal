import type { ReactNode } from "react";
import { AdminNav } from "@/components/admin-nav";

export const metadata = { robots: { index: false, follow: false }, title: "Agent console" };

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-full">
      <AdminNav />
      <div className="mx-auto w-full max-w-6xl px-4 py-6">{children}</div>
    </div>
  );
}
