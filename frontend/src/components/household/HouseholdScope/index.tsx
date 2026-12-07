import { Fragment } from "react";
import { Link } from "react-router";
import {
  CurrentHouseholdContext,
  useHousehold,
  useHouseholdStore,
} from "../../../contexts/household";
import {
  ResourceBoundary,
  type IBoundaryProps,
} from "../../errors/ResourceBoundary";
import styles from "./styles.module.css";

interface IHouseholdScopeProps extends IBoundaryProps {
  /** Ends the "set up your household" prompt, for example "to share to-dos". */
  purpose: string;
}

function ResolvedHousehold({
  purpose,
  children,
}: Omit<IHouseholdScopeProps, "fallback">) {
  const household = useHousehold();
  if (!household) {
    return (
      <p>
        No household yet.{" "}
        <Link className={styles.link} to="/household">
          Set up your household
        </Link>{" "}
        {purpose}.
      </p>
    );
  }
  return (
    <CurrentHouseholdContext value={household}>
      {/* Keyed so data scoped to one household never shows under another. */}
      <Fragment key={household.id}>{children}</Fragment>
    </CurrentHouseholdContext>
  );
}

/** Loads the household and provides it to `useCurrentHousehold`; prompts to set one up when there is none. */
export function HouseholdScope({
  purpose,
  fallback,
  children,
}: IHouseholdScopeProps) {
  const store = useHouseholdStore();
  return (
    <ResourceBoundary
      store={store}
      fallback={fallback}
      failure="Unable to load your household."
      notification={{
        key: "household-unavailable",
        message: "We couldn't load your household. Please try again.",
      }}
    >
      <ResolvedHousehold purpose={purpose}>{children}</ResolvedHousehold>
    </ResourceBoundary>
  );
}
