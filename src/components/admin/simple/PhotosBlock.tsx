"use client";

import { useRouter } from "next/navigation";
import WorkshopPhotosPanel from "@/components/admin/agenda/WorkshopPhotosPanel";
import type { WorkshopPhoto } from "@/lib/agenda/workshop-photos";

/** Photos avant / après de l'intervention — réutilise le panneau existant, replié par défaut pour garder l'écran simple. */
export default function PhotosBlock({ appointmentId, photosAvant, photosApres }: { appointmentId: string; photosAvant: WorkshopPhoto[]; photosApres: WorkshopPhoto[] }) {
  const router = useRouter();
  const count = photosAvant.length + photosApres.length;
  return (
    <details className="group rounded-2xl border border-[#242424] bg-[#141414]">
      <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between px-4 text-[15px] font-semibold">
        Photos avant / après
        <span className="text-[13px] font-normal text-[#9a9a9a]">{count ? `${count} photo${count > 1 ? "s" : ""}` : "Ajouter"} ›</span>
      </summary>
      <div className="border-t border-[#242424] p-3">
        <WorkshopPhotosPanel appointmentId={appointmentId} photosAvant={photosAvant} photosApres={photosApres} onChanged={() => router.refresh()} />
      </div>
    </details>
  );
}
