import { LoadingRegion } from "../LoadingRegion";
import { Skeleton } from "../Skeleton";
import { SkeletonText } from "../SkeletonText";
import { Card } from "../../content/Card";
import styles from "./styles.module.css";

/** A heading and a card, for a page whose content is not known yet. */
export function PageFallback() {
  return (
    <LoadingRegion label="Loading page">
      <div className={styles.heading}>
        <Skeleton width="12rem" />
      </div>
      <Card as="div" className={styles.card}>
        <SkeletonText lines={3} />
      </Card>
    </LoadingRegion>
  );
}
