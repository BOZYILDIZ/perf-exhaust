import PushNotificationSettings from "@/components/admin/PushNotificationSettings";
import { Page, BackLink, Title } from "@/components/admin/simple/ui";

export default function NotificationsPage() {
  return (
    <Page>
      <BackLink href="/admin/plus" label="Plus" />
      <Title sub="Une alerte sur ton téléphone à chaque nouvelle demande">Notifications</Title>
      <div className="mb-4 rounded-2xl border border-[#242424] bg-[#141414] p-4 text-[15px] leading-relaxed text-[#cfcfcf]">
        Sur iPhone, les notifications marchent seulement depuis l&apos;appli installée sur l&apos;écran d&apos;accueil (pas depuis Safari). Ouvre l&apos;appli, puis active-les ci-dessous et accepte quand l&apos;iPhone te le demande.
      </div>
      <PushNotificationSettings />
    </Page>
  );
}
