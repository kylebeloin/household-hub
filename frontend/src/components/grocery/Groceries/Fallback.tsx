import { useId, type ReactNode } from "react";
import { LoadingRegion, Skeleton } from "../../loading";
import { GroceryListSummary } from "../GroceryListSummary";
import styles from "./styles.module.css";

interface IGroceriesFallbackProps {
  searchForm: ReactNode;
}

export function GroceriesFallback({ searchForm }: IGroceriesFallbackProps) {
  const id = useId();

  return (
    <LoadingRegion label="Loading grocery lists" ariaHidden={false}>
      <section aria-labelledby={`${id}-open`}>
        <h2 className={styles.firstSubheading} id={`${id}-open`}>
          Open lists
        </h2>
        <ul className={styles.list}>
          {[0, 1].map((index) => (
            <li className={styles.item} key={index}>
              <GroceryListSummary />
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby={`${id}-past`}>
        <h2 className={styles.subheading} id={`${id}-past`}>
          Past trips
        </h2>
        {searchForm}
        <ul className={styles.list}>
          {[0, 1].map((index) => (
            <li className={styles.item} key={index}>
              <GroceryListSummary />
              <span className={styles.shopAgainSkeleton} aria-hidden="true">
                <Skeleton shape="control" width="6rem" />
              </span>
            </li>
          ))}
        </ul>
      </section>
    </LoadingRegion>
  );
}
