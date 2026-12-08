import type { ReactNode } from "react";
import { ResolveResource } from "../../utils/resource";
import type { IHouseholdResource } from "./IHouseholdResource";
import { useResourceStore } from "./useResourceStore";

interface IResolveHouseholdResourceProps<T, C, A> {
  resource: IHouseholdResource<T, C, A>;
  children: ReactNode;
}

/** Waits for `resource` and provides its value to `useResourceValue`. Render under Suspense and an ErrorBoundary. */
export function ResolveHouseholdResource<T, C, A>({
  resource,
  children,
}: IResolveHouseholdResourceProps<T, C, A>) {
  const { promise } = useResourceStore(resource);
  return (
    <ResolveResource promise={promise} context={resource.valueContext}>
      {children}
    </ResolveResource>
  );
}
