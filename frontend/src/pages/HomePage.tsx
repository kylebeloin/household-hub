import { PageTitle } from "../components/navigation/PageTitle";
import { TodayCard } from "../components/today";

export function HomePage() {
  return (
    <>
      <PageTitle>Welcome home.</PageTitle>
      <TodayCard />
    </>
  );
}
