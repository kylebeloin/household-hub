import { HealthCard, PageIntro } from "../components";
import { MyTodosCard } from "../components/todo/MyTodosCard";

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
