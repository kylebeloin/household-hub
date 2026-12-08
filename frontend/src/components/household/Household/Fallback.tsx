import { FormFallback } from "../../forms/Form/Fallback";
import { TextFieldFallback } from "../../forms/TextField/Fallback";
import { LoadingRegion, Skeleton } from "../../loading";
import { MemberListFallback } from "../MemberList/Fallback";
import styles from "./styles.module.css";

export function HouseholdFallback() {
  return (
    <LoadingRegion label="Loading household">
      <div className={styles.card}>
        <FormFallback submitWidth="7.5rem">
          <TextFieldFallback />
          <TextFieldFallback />
        </FormFallback>
      </div>
      <div className={styles.card}>
        <h2 className={styles.heading}>
          <Skeleton width="6rem" />
        </h2>
        <MemberListFallback />
      </div>
    </LoadingRegion>
  );
}
