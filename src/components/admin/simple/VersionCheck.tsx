"use client";

import { useState } from "react";
import { isNewVersionAvailable, reloadToLatest } from "./UpdateBanner";
import { btn } from "./ui";

export default function VersionCheck() {
  const [state, setState] = useState<"idle" | "checking" | "latest" | "new">("idle");
  return (
    <div className="flex flex-col gap-2">
      {state === "new" ? (
        <button type="button" className={btn.blue} onClick={reloadToLatest}>Mettre à jour maintenant</button>
      ) : (
        <button type="button" className={btn.primary} disabled={state === "checking"} onClick={async () => {
          setState("checking");
          setState((await isNewVersionAvailable()) ? "new" : "latest");
        }}>
          {state === "checking" ? "Vérification…" : "Vérifier les mises à jour"}
        </button>
      )}
      {state === "latest" ? <div className="text-center text-sm text-[#7fe0a8]">Tu as déjà la dernière version ✓</div> : null}
      {state === "new" ? <div className="text-center text-sm text-[#ffc46b]">Une nouvelle version est disponible.</div> : null}
    </div>
  );
}
