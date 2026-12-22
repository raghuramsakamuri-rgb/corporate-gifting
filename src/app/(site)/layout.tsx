import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { WhatsAppButton, WhatsAppTab } from "@/components/whatsapp-button";
import { BottomBar } from "@/components/bottom-bar";
import { ScrollMotion } from "@/components/motion";
import { PageActivity } from "@/components/page-activity";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Header />
      <main id="main">{children}</main>
      <Footer />
      <WhatsAppButton />
      <BottomBar whatsapp={<WhatsAppTab />} />
      <ScrollMotion />
      <PageActivity />
    </>
  );
}
