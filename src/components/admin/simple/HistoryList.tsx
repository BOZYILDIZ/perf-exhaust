"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { SimpleHistoryItem } from "@/lib/simple/data";
import { shortDate } from "@/lib/simple/format";
import { input } from "./ui";

const PILL: Record<SimpleHistoryItem["status"], string> = {
  "Terminé": "bg-[#0f3a24] text-[#7fe0a8]",
  "Sans suite": "bg-[#1f1f1f] text-[#cfcfcf]",
  "Annulé": "bg-[#3a1414] text-[#ff9a9a]",
  "Absent": "bg-[#3a2a10] text-[#ffc46b]",
};

export default function HistoryList({ items }: { items: SimpleHistoryItem[] }) {
  const [q, setQ] = useState("");
  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? items.filter((i) => `${i.name} ${i.vehicle}`.toLowerCase().includes(s)) : items;
  }, [items, q]);
  return (
    <div className="flex flex-col gap-2.5">
      <label className="mb-1 flex flex-col gap-1.5 text-[13px] text-[#b5b5b5]">
        Chercher un client ou une voiture
        <input type="search" className={`${input} h-12`} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ex : Golf, Karim…" />
      </label>
      {shown.length === 0 ? <div className="p-3 text-center text-sm text-[#9a9a9a]">Aucun résultat</div> : null}
      {shown.map((i) => {
        const body = (
          <>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="truncate text-[15px] font-bold">{i.name}</span>
              <span className="truncate text-[13px] text-[#9a9a9a]">{i.vehicle} · {shortDate(i.date)}</span>
            </span>
            <span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${PILL[i.status]}`}>{i.status}</span>
          </>
        );
        const cls = "flex items-center gap-2.5 rounded-[14px] border border-[#242424] bg-[#141414] px-3.5 py-3";
        return i.href ? <Link key={i.key} href={i.href} className={cls}>{body}</Link> : <div key={i.key} className={cls}>{body}</div>;
      })}
    </div>
  );
}
