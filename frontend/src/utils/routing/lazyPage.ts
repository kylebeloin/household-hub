import { lazy, type ComponentType, type LazyExoticComponent } from "react";

type PageLoader = () => Promise<unknown>;

const loaders = new Set<PageLoader>();
let preloading: Promise<void> | null = null;

/**
 * A page fetched on first render, so the first screen does not wait for every
 * page's code. `preloadPages` fetches the rest in the background.
 */
export function lazyPage<TProps extends object>(
  load: () => Promise<ComponentType<TProps>>,
): LazyExoticComponent<ComponentType<TProps>> {
  let pending: Promise<ComponentType<TProps>> | null = null;
  const loadOnce = () => {
    pending ??= load().catch((error: unknown) => {
      pending = null;
      throw error;
    });
    return pending;
  };
  loaders.add(loadOnce);
  return lazy(() => loadOnce().then((Page) => ({ default: Page })));
}

/**
 * Fetches every page one at a time, so later navigation (and, through the
 * service worker, offline navigation) does not wait for the network. Runs
 * once; a page that fails is left for its first render to retry.
 */
export function preloadPages(): Promise<void> {
  preloading ??= (async () => {
    for (const load of loaders) await load().catch(() => {});
  })();
  return preloading;
}
