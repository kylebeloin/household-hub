import { Suspense, useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router";
import { preloadPages } from "../../../utils/routing";
import { Button } from "../../actions/Button";
import { ErrorBoundary } from "../../errors/ErrorBoundary";
import { PageFallback } from "../../loading";
import { errorFields, LogService } from "../../../services/logging";
import styles from "./styles.module.css";

function SlowPageFallback() {
  useEffect(() => {
    const timer = setTimeout(
      () =>
        LogService.instance.warn("resource.slow", { "resource.name": "page" }),
      8_000,
    );
    return () => clearTimeout(timer);
  }, []);
  return <PageFallback />;
}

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

function PageLoadFailure({ reference }: { reference: string | null }) {
  return (
    <div className={styles.error}>
      <p role="alert">Couldn't load this page.</p>
      {reference && <p>Reference: {reference}</p>}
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
  const [failure, setFailure] = useState<{
    pathname: string;
    reference: string;
  } | null>(null);
  const reference = failure?.pathname === pathname ? failure.reference : null;
  return (
    <ErrorBoundary
      resetKeys={[pathname]}
      onError={(error, errorInfo) => {
        setFailure({
          pathname,
          reference: LogService.instance.error("chunk_load_failed", {
            ...errorFields(error),
            "exception.component_stacktrace": errorInfo.componentStack?.slice(
              0,
              1500,
            ),
          }),
        });
      }}
      fallback={<PageLoadFailure reference={reference} />}
    >
      <Suspense fallback={<SlowPageFallback />}>
        <Outlet />
        <PreloadPages />
      </Suspense>
    </ErrorBoundary>
  );
}
