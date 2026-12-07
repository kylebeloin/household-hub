import { FormFallback } from "../../forms/Form/Fallback";
import { TextFieldFallback } from "../../forms/TextField/Fallback";
import { LoadingRegion, Skeleton } from "../../loading";
import { MemberListFallback } from "../MemberList/Fallback";
import styles from "./styles.module.css";

export function HouseholdFallback() {
  return (
    <LoadingRegion label="Loading household">
      <p />
      <div className={styles.card}>
        <h2>
          <Skeleton width="11rem" />
        </h2>
        <FormFallback submitWidth="7.5rem">
          <TextFieldFallback />
          <TextFieldFallback help />
        </FormFallback>
      </div>
      <div className={styles.card}>
        <h2>
          <Skeleton width="6rem" />
        </h2>
        <MemberListFallback />
      </div>
    </LoadingRegion>
  );
}
