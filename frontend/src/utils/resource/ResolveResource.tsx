import { use, useMemo, type Context, type ReactNode } from "react";
import type { IResolved } from "./IResolved";

interface IResolveResourceProps<T> {
  promise: Promise<T>;
  context: Context<IResolved<T> | null>;
  children: ReactNode;
}

/**
 * Reads `promise` once and provides its value to `children` through `context`,
 * so readers below neither suspend nor handle a pending state. Render it under
 * Suspense and an ErrorBoundary.
 */
export function ResolveResource<T>({
  promise,
  context: ResolvedContext,
  children,
}: IResolveResourceProps<T>) {
  const value = use(promise);
  const resolved = useMemo(() => ({ value }), [value]);
  return <ResolvedContext value={resolved}>{children}</ResolvedContext>;
}
