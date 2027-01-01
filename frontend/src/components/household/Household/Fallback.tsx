import { FormFallback } from "../../forms/Form/Fallback";
import { FormGroup, FormRow } from "../../forms/FormGroup";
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
          <FormGroup>
            <FormRow>
              <TextFieldFallback />
            </FormRow>
            <FormRow>
              <TextFieldFallback />
            </FormRow>
          </FormGroup>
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
