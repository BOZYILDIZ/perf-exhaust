import Link from "next/link";
import { ChevronRight } from "lucide-react";

export interface MenuRow {
  href: string;
  mono: string;
  tone: "blue" | "green" | "amber" | "grey";
  label: string;
  hint?: string;
  value?: string;
  external?: boolean;
  danger?: boolean;
}

const TONES = {
  blue: "bg-[#0f2a57] text-[#a9c9ff]",
  green: "bg-[#0f3a24] text-[#7fe0a8]",
  amber: "bg-[#3a2a10] text-[#ffc46b]",
  grey: "bg-[#1f1f1f] text-[#cfcfcf]",
};

/** Liste groupée façon réglages iPhone — utilisée par la page « Plus ». */
export default function MenuList({ title, rows }: { title: string; rows: MenuRow[] }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="ml-1 text-xs uppercase tracking-[1.5px] text-[#9a9a9a]">{title}</h2>
      <div className="overflow-hidden rounded-[18px] border border-[#232323] bg-[#121212]">
        {rows.map((r, i) => {
          const content = (
            <>
              <span className={`flex h-[34px] w-[34px] flex-shrink-0 items-center justify-center rounded-[10px] font-oswald text-[15px] font-semibold ${TONES[r.tone]}`}>{r.mono}</span>
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className={`text-base font-semibold ${r.danger ? "text-[#ff9a9a]" : ""}`}>{r.label}</span>
                {r.hint ? <span className="text-xs text-[#9a9a9a]">{r.hint}</span> : null}
              </span>
              {r.value ? <span className="whitespace-nowrap text-[13px] text-[#9a9a9a]">{r.value}</span> : null}
              <ChevronRight size={16} className="flex-shrink-0 text-[#6a6a6a]" aria-hidden />
            </>
          );
          const cls = `flex min-h-[60px] items-center gap-3 px-3.5 py-3 ${i ? "border-t border-[#222]" : ""}`;
          return r.external ? (
            <a key={r.href} href={r.href} target="_blank" rel="noopener noreferrer" className={cls}>{content}</a>
          ) : (
            <Link key={r.href} href={r.href} className={cls}>{content}</Link>
          );
        })}
      </div>
    </section>
  );
}
