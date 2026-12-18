import { Suspense, useEffect } from "react";
import { Outlet, useLocation } from "react-router";
import { preloadPages } from "../../../utils/routing";
import { Button } from "../../actions/Button";
import { ErrorBoundary } from "../../errors/ErrorBoundary";
import { PageFallback } from "../../loading";
import styles from "./styles.module.css";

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

function PageLoadFailure() {
  return (
    <div className={styles.error}>
      <p role="alert">Couldn't load this page.</p>
      <Button type="button" onClick={() => window.location.reload()}>
        Reload page
      </Button>
    </div>
  );
}

/**
 * The matched route, with a page skeleton while its code loads. Other pages
 * are fetched in the background only after it renders, so they never delay it.
 */
export function PageOutlet() {
  const { pathname } = useLocation();
  return (
    <ErrorBoundary resetKeys={[pathname]} fallback={<PageLoadFailure />}>
      <Suspense fallback={<PageFallback />}>
        <Outlet />
        <PreloadPages />
      </Suspense>
    </ErrorBoundary>
  );
}
