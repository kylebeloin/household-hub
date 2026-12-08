import {
  ResolveHouseholdResource,
  useResourceStore,
  type IHouseholdResource,
} from "../../../contexts/household";
import {
  ResourceBoundary,
  type IBoundaryProps,
} from "../../errors/ResourceBoundary";

export interface IHouseholdResourceLoadBoundaryProps<
  T,
  C,
  A,
> extends IBoundaryProps {
  resource: IHouseholdResource<T, C, A>;
  /** Inline text when it failed, beside the retry button. */
  failure: string;
  /** The error notification; the key keeps repeated failures to one banner. */
  notification: { key: string; message: string };
}

/** Provides `resource`'s value to `useResourceValue` once it loads, with a retry when it fails. Mount under its provider. */
export function HouseholdResourceLoadBoundary<T, C, A>({
  resource,
  failure,
  notification,
  fallback,
  refreshEvery,
  children,
}: IHouseholdResourceLoadBoundaryProps<T, C, A>) {
  const store = useResourceStore(resource);
  return (
    <ResourceBoundary
      store={store}
      fallback={fallback}
      refreshEvery={refreshEvery}
      failure={failure}
      notification={notification}
    >
      <ResolveHouseholdResource resource={resource}>
        {children}
      </ResolveHouseholdResource>
    </ResourceBoundary>
  );
}
