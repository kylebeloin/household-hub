import { Suspense, useEffect } from "react";
import { Outlet } from "react-router";
import { preloadPages } from "../../../utils/routing";
import { PageFallback } from "../../loading";

/** Starts fetching the other pages once the current one has rendered. */
function PreloadPages() {
  useEffect(() => {
    if (typeof requestIdleCallback === "function") {
      const handle = requestIdleCallback(() => void preloadPages());
      return () => cancelIdleCallback(handle);
    }
    const timer = setTimeout(() => void preloadPages(), 1_000);
    return () => clearTimeout(timer);
  }, []);
  return null;
}

/**
 * The matched route, with a page skeleton while its code loads. Other pages
 * are fetched in the background only after it renders, so they never delay it.
 */
export function PageOutlet() {
  return (
    <Suspense fallback={<PageFallback />}>
      <Outlet />
      <PreloadPages />
    </Suspense>
  );
}
