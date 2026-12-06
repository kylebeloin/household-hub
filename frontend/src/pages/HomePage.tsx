import { HealthCard, MyTodosCard, PageIntro } from "../components";

export function HomePage() {
  return (
    <>
      <PageIntro
        title="Welcome home."
        description="A shared space for your household, all in one place."
      />
      <HealthCard />
      <MyTodosCard />
    </>
  );
}
