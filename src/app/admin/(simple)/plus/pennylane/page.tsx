import { Page, BackLink, Title } from "@/components/admin/simple/ui";
import { isPennylaneV2Configured } from "@/lib/pennylane-v2/config";

export default function PennylanePage() {
  const connected = isPennylaneV2Configured();
  return (
    <Page>
      <BackLink href="/admin/plus" label="Plus" />
      <Title sub="Tes factures">Pennylane</Title>
      <div className="flex flex-col gap-3 rounded-[18px] border border-[#232323] bg-[#121212] p-4 text-[15px] leading-relaxed">
        <div className="flex items-center gap-2 font-bold">
          <span className={`h-2.5 w-2.5 rounded-full ${connected ? "bg-[#3ddc84]" : "bg-[#ffb347]"}`} aria-hidden />
          {connected ? "Connecté — clients créés automatiquement" : "Connexion automatique non configurée"}
        </div>
        <ol className="flex list-decimal flex-col gap-1.5 pl-5 text-[#cfcfcf]">
          <li>Chaque client qui fait une demande sur le site est créé tout seul dans Pennylane.</li>
          <li>Quand le travail est payé, ouvre le dossier dans « Terminés — facture à faire » et touche <b>Ouvrir Pennylane</b>.</li>
          <li>Fais la facture sur la fiche du client, déjà prête.</li>
          <li>Client ajouté toi-même avec le « + » et absent de Pennylane : touche <b>Copier ses infos</b> et colle-les en créant le client.</li>
          <li>Reviens et touche <b>Facture faite</b> : le dossier est clôturé.</li>
        </ol>
        <div className="text-[13px] text-[#9a9a9a]">Les devis restent à l&apos;oral.</div>
      </div>
      <a href="https://app.pennylane.com" target="_blank" rel="noopener noreferrer" className="mt-4 flex min-h-[52px] items-center justify-center rounded-[14px] bg-[#f2f2f2] text-base font-bold text-[#0a0a0a]">Ouvrir Pennylane</a>
    </Page>
  );
}
