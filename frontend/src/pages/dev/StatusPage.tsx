import { PageIntro } from "../../components/content/PageIntro";
import { HealthCard } from "../../components/health/HealthCard";

export function StatusPage() {
  return (
    <>
      <PageIntro
        title="System status"
        description="Whether the API and its database are reachable."
      />
      <HealthCard />
    </>
  );
}
