import { FormFallback } from "../../forms/Form/Fallback";
import { FormGroup, FormRow } from "../../forms/FormGroup";
import { TextFieldFallback } from "../../forms/TextField/Fallback";
import { LoadingRegion } from "../../loading";

export function LoginFallback() {
  return (
    <LoadingRegion label="Checking your session">
      <FormFallback submitWidth="4.5rem">
        <FormGroup>
          <FormRow>
            <TextFieldFallback />
          </FormRow>
          <FormRow>
            <TextFieldFallback />
          </FormRow>
        </FormGroup>
      </FormFallback>
    </LoadingRegion>
  );
}
