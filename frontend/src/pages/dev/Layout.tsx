import { Suspense } from "react";
import { Outlet } from "react-router";
import { PageFallback } from "../../components/loading";

export function Layout() {
  return (
    <Suspense fallback={<PageFallback />}>
      <Outlet />
    </Suspense>
  );
}
