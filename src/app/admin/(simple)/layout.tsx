import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { isAdminAuthenticated, isAdminConfigured } from "@/lib/admin-auth";
import PwaBootstrap from "@/components/admin/PwaBootstrap";
import UpdateBanner from "@/components/admin/simple/UpdateBanner";

export const metadata: Metadata = {
  title: "Atelier — PERF'EXHAUST",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

/**
 * Admin simplifié (2026-12) — l'interface quotidienne de l'atelier, pensée
 * pour le téléphone : pas de barre latérale, pas de menu du bas, de gros
 * boutons. L'ancienne interface complète reste accessible depuis
 * « Plus › Interface complète » (groupe (panel), inchangé).
 */
export default async function SimpleAdminLayout({ children }: { children: React.ReactNode }) {
  if (!isAdminConfigured() || !(await isAdminAuthenticated())) {
    redirect("/admin/login");
  }
  return (
    <div className="min-h-screen text-[#f2f2f2]" style={{ background: "#0a0a0a", paddingTop: "env(safe-area-inset-top)", paddingBottom: "env(safe-area-inset-bottom)" }}>
      <PwaBootstrap />
      <UpdateBanner />
      {children}
    </div>
  );
}
