"use client";

import { useEffect, useRef, useState } from "react";

/** Zone « Mes notes » enregistrée toute seule (800 ms après la dernière frappe) — aucun bouton à penser. */
export default function NotesBox({ initial, saveUrl, placeholder }: { initial: string; saveUrl: string; placeholder: string }) {
  const [value, setValue] = useState(initial);
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const timer = useRef<number | undefined>(undefined);
  const last = useRef(initial);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const save = async (text: string) => {
    if (text === last.current) return;
    setState("saving");
    try {
      const res = await fetch(saveUrl, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ notes: text }) });
      if (!res.ok) throw new Error();
      last.current = text;
      setState("saved");
    } catch {
      setState("error");
    }
  };

  return (
    <label className="block">
      <span className="mb-1.5 flex items-center justify-between text-xs uppercase tracking-[1.2px] text-[#9a9a9a]">
        Mes notes
        <span className="normal-case tracking-normal">
          {state === "saving" ? "Enregistrement…" : state === "saved" ? "Enregistré ✓" : state === "error" ? <span className="text-[#ff9a9a]">Non enregistré</span> : ""}
        </span>
      </span>
      <textarea
        rows={3}
        value={value}
        maxLength={2000}
        placeholder={placeholder}
        onChange={(e) => {
          const text = e.target.value;
          setValue(text);
          window.clearTimeout(timer.current);
          timer.current = window.setTimeout(() => void save(text), 800);
        }}
        onBlur={() => void save(value)}
        className="w-full resize-none rounded-xl border border-[#2a2a2a] bg-[#141414] p-3 text-[15px] text-[#f2f2f2] placeholder:text-[#6f6f6f] focus:border-[#1266EA] focus:outline-none"
      />
    </label>
  );
}
