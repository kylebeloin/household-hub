import { Suspense } from "react";
import { Outlet } from "react-router";

export function Layout() {
  return (
    <Suspense fallback={<p>Loading…</p>}>
      <Outlet />
    </Suspense>
  );
}
