import { FormFallback } from "../../forms/Form/Fallback";
import { TextFieldFallback } from "../../forms/TextField/Fallback";
import { LoadingRegion, Skeleton } from "../../loading";
import { MemberListFallback } from "../MemberList/Fallback";
import { Card } from "../../content/Card";
import styles from "./styles.module.css";

export function HouseholdFallback() {
  return (
    <LoadingRegion label="Loading household">
      <Card as="div" className={styles.formCard}>
        <FormFallback submitWidth="7.5rem">
          <TextFieldFallback />
          <TextFieldFallback />
        </FormFallback>
      </Card>
      <Card as="div" className={styles.card}>
        <h2 className={styles.heading}>
          <Skeleton width="6rem" />
        </h2>
        <MemberListFallback />
      </Card>
    </LoadingRegion>
  );
}
