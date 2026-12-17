import { PageIntro } from "../../components/content/PageIntro";
import { RouteList } from "../../components/navigation/RouteList";

export interface IDevPageSummary {
  path: string;
  title: string;
  description: string;
}

export function DevPage({ pages }: { pages: IDevPageSummary[] }) {
  return (
    <>
      <PageIntro
        title="Developer tools"
        description="Pages for exercising the app. These are not available in production."
      />
      <RouteList
        routes={pages.map(({ path, title, description }) => ({
          to: `/dev/${path}`,
          title,
          description,
        }))}
      />
    </>
  );
}
