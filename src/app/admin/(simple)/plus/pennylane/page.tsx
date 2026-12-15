import { Page, BackLink, Title } from "@/components/admin/simple/ui";

export default function PennylanePage() {
  return (
    <Page>
      <BackLink href="/admin/plus" label="Plus" />
      <Title sub="Tes factures">Pennylane</Title>
      <div className="flex flex-col gap-3 rounded-[18px] border border-[#232323] bg-[#121212] p-4 text-[15px] leading-relaxed">
        <div className="flex items-center gap-2 font-bold"><span className="h-2.5 w-2.5 rounded-full bg-[#3ddc84]" aria-hidden /> Mode manuel actif</div>
        <ol className="flex list-decimal flex-col gap-1.5 pl-5 text-[#cfcfcf]">
          <li>Quand un travail est fini, il arrive dans « Terminés — facture à faire ».</li>
          <li>Après le paiement, ouvre-le et touche <b>Copier pour Pennylane</b>.</li>
          <li>Dans Pennylane, crée la facture et colle les infos du client.</li>
          <li>Reviens et touche <b>Facture faite</b> : le dossier est clôturé.</li>
        </ol>
        <div className="text-[13px] text-[#9a9a9a]">Rien à régler ici. Les devis restent à l&apos;oral.</div>
      </div>
      <a href="https://app.pennylane.com" target="_blank" rel="noopener noreferrer" className="mt-4 flex min-h-[52px] items-center justify-center rounded-[14px] bg-[#f2f2f2] text-base font-bold text-[#0a0a0a]">Ouvrir Pennylane</a>
    </Page>
  );
}
