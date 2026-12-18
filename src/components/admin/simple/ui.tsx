import Link from "next/link";
import { ChevronLeft, Phone } from "lucide-react";
import { telHref } from "@/lib/simple/format";

/** Petites briques visuelles partagées par toutes les pages de l'admin simplifié (charte noir / bleu #1266EA de la maquette validée). */

export function Page({ children, wide = false }: { children: React.ReactNode; wide?: boolean }) {
  return <div className={`mx-auto w-full px-[18px] pb-10 pt-3 [overflow-wrap:anywhere] ${wide ? "max-w-[1440px] lg:px-8" : "max-w-xl"}`}>{children}</div>;
}

export function BackLink({ href, label = "Retour" }: { href: string; label?: string }) {
  return (
    <Link href={href} className="-ml-2 inline-flex min-h-[44px] items-center gap-1.5 px-2 text-[15px] text-[#cfcfcf]">
      <ChevronLeft size={18} aria-hidden /> {label}
    </Link>
  );
}

export function Title({ children, sub }: { children: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <div className="mb-4">
      <h1 className="font-oswald text-[30px] font-semibold leading-tight">{children}</h1>
      {sub ? <div className="mt-0.5 text-[15px] text-[#9a9a9a]">{sub}</div> : null}
    </div>
  );
}

export function SectionTitle({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="mb-2.5 flex min-h-[44px] items-center justify-between gap-3">
      <h2 className="flex items-center gap-2 text-[13px] uppercase tracking-[1.5px] text-[#9a9a9a]">{children}</h2>
      {right}
    </div>
  );
}

export function Count({ n }: { n: number }) {
  return <span className="rounded-full bg-[#1266EA] px-2.5 py-0.5 text-xs text-white">{n}</span>;
}

export function Card({ children, className = "", tone = "default" }: { children: React.ReactNode; className?: string; tone?: "default" | "amber" }) {
  return (
    <div className={`rounded-2xl border bg-[#141414] ${tone === "amber" ? "border-[#3a2a10]" : "border-[#242424]"} ${className}`}>{children}</div>
  );
}

export function Label({ children }: { children: React.ReactNode }) {
  return <div className="mb-1.5 text-xs uppercase tracking-[1.2px] text-[#9a9a9a]">{children}</div>;
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <div className="rounded-2xl border border-dashed border-[#2a2a2a] p-[18px] text-sm text-[#9a9a9a]">{children}</div>;
}

export function CallButton({ phone, big = false, name }: { phone: string; big?: boolean; name?: string }) {
  if (!phone) return null;
  if (big) {
    return (
      <a href={telHref(phone)} className="flex min-h-[56px] items-center justify-center gap-2.5 rounded-[14px] bg-[#1266EA] text-[17px] font-bold text-white">
        <Phone size={20} aria-hidden /> Appeler {phone}
      </a>
    );
  }
  return (
    <a href={telHref(phone)} aria-label={`Appeler ${name ?? ""}`.trim()} className="flex w-16 flex-shrink-0 items-center justify-center border-l border-[#242424]">
      <span className="flex h-[46px] w-[46px] items-center justify-center rounded-full bg-[#1266EA] text-white">
        <Phone size={20} aria-hidden />
      </span>
    </a>
  );
}

export function DateBadge({ day, num, tone = "blue" }: { day: string; num: string; tone?: "blue" | "red" }) {
  return (
    <span className={`flex h-[58px] w-[54px] flex-shrink-0 flex-col items-center justify-center rounded-xl ${tone === "red" ? "bg-[#3a1414]" : "bg-[#0f2a57]"}`}>
      <span className={`text-[11px] uppercase ${tone === "red" ? "text-[#ff9a9a]" : "text-[#a9c9ff]"}`}>{day}</span>
      <span className="font-oswald text-[22px] font-semibold">{num}</span>
    </span>
  );
}

/** Barre d'actions collée en bas de l'écran (au-dessus de la barre d'accueil de l'iPhone). */
export function BottomBar({ children }: { children: React.ReactNode }) {
  return (
    <div className="sticky bottom-0 z-10 -mx-[18px] mt-6 flex flex-col gap-2 border-t border-[#1e1e1e] bg-[#0d0d0d]/95 px-[18px] pt-3 backdrop-blur" style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 14px)" }}>
      {children}
    </div>
  );
}

export const btn = {
  primary: "flex min-h-[56px] w-full items-center justify-center gap-2 rounded-[14px] bg-[#f2f2f2] text-[17px] font-bold text-[#0a0a0a] disabled:opacity-50",
  blue: "flex min-h-[56px] w-full items-center justify-center gap-2 rounded-[14px] bg-[#1266EA] text-[17px] font-bold text-white disabled:bg-[#1c1c1c] disabled:text-[#8a8a8a]",
  green: "flex min-h-[56px] w-full items-center justify-center gap-2 rounded-[14px] bg-[#1f9d55] text-[17px] font-bold text-white disabled:opacity-50",
  secondary: "flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-[#2a2a2a] bg-[#1a1a1a] text-[15px] text-[#e6e6e6] disabled:opacity-50",
  danger: "flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-[#2a2a2a] bg-[#1a1a1a] text-[15px] text-[#ff9a9a] disabled:opacity-50",
  ghost: "flex min-h-[44px] w-full items-center justify-center text-[15px] text-[#9a9a9a] disabled:opacity-50",
};

export const input =
  "w-full rounded-xl border border-[#2c2c2c] bg-[#0a0a0a] px-3.5 text-base text-[#f2f2f2] placeholder:text-[#6f6f6f] focus:border-[#1266EA] focus:outline-none";
