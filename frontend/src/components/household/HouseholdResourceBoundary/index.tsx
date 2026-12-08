import { HouseholdResourceProvider } from "../../../contexts/household";
import { HouseholdResourceLoadBoundary } from "../HouseholdResourceLoadBoundary";
import type { IHouseholdResourceLoadBoundaryProps } from "../HouseholdResourceLoadBoundary";
import { HouseholdScope } from "../HouseholdScope";

interface IHouseholdResourceBoundaryProps<
  T,
  C,
> extends IHouseholdResourceLoadBoundaryProps<T, C, void> {
  /** Ends the "set up your household" prompt, for example "to share to-dos". */
  purpose: string;
}

/** Loads the household, then `resource`, and provides both to `children`. For a resource with arguments, mount its provider and use `HouseholdResourceLoadBoundary`. */
export function HouseholdResourceBoundary<T, C>({
  resource,
  purpose,
  failure,
  notification,
  fallback,
  refreshEvery,
  children,
}: IHouseholdResourceBoundaryProps<T, C>) {
  return (
    <HouseholdScope purpose={purpose} fallback={fallback}>
      <HouseholdResourceProvider resource={resource}>
        <HouseholdResourceLoadBoundary
          resource={resource}
          failure={failure}
          notification={notification}
          fallback={fallback}
          refreshEvery={refreshEvery}
        >
          {children}
        </HouseholdResourceLoadBoundary>
      </HouseholdResourceProvider>
    </HouseholdScope>
  );
}
