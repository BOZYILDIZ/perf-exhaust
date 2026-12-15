import { Page, BackLink, Title } from "@/components/admin/simple/ui";
import VersionCheck from "@/components/admin/simple/VersionCheck";

const STEPS = [
  "Balaie vers le haut depuis le bas de l'écran et garde le doigt posé une seconde : toutes les applis ouvertes s'affichent.",
  "Trouve l'appli PERF Admin et pousse-la vers le haut pour la fermer complètement.",
  "Rouvre-la depuis l'icône sur ton écran d'accueil : elle charge la dernière version.",
];

export default function UpdatePage() {
  return (
    <Page>
      <BackLink href="/admin/plus" label="Plus" />
      <Title sub={`Version installée : ${process.env.APP_VERSION ?? "dev"}`}>Mise à jour de l&apos;appli</Title>
      <div className="flex flex-col gap-4">
        <div className="rounded-[18px] border border-[#232323] bg-[#121212] p-4 text-[15px] leading-relaxed text-[#cfcfcf]">
          Normalement tu n&apos;as rien à faire : quand une nouvelle version est en ligne, un bandeau bleu <b className="text-white">« Nouvelle version disponible »</b> apparaît en haut de l&apos;écran. Touche-le et c&apos;est à jour.
        </div>
        <VersionCheck />
        <div className="rounded-[18px] border border-[#232323] bg-[#121212] p-4">
          <div className="mb-2 text-[15px] font-bold">Si rien ne change sur iPhone</div>
          <ol className="flex list-decimal flex-col gap-2 pl-5 text-[15px] leading-relaxed text-[#cfcfcf]">
            {STEPS.map((s) => <li key={s}>{s}</li>)}
          </ol>
        </div>
      </div>
    </Page>
  );
}
