import { PageIntro, RouteList } from "../../components";

export interface IDevPageSummary {
  path: string;
  title: string;
  description: string;
}

export function DevIndexPage({ pages }: { pages: IDevPageSummary[] }) {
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
