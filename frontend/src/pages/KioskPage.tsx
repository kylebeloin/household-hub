import { HealthCard, PageIntro } from "../components";

export function KioskPage() {
  return (
    <>
      <PageIntro
        title="Kiosk"
        description="A shared display for your household is coming soon."
      />
      <HealthCard />
    </>
  );
}
