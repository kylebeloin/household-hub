import { FormFallback } from "../../forms/Form/Fallback";
import { TextFieldFallback } from "../../forms/TextField/Fallback";
import { LoadingRegion } from "../../loading";

export function LoginFallback() {
  return (
    <LoadingRegion label="Checking your session">
      <FormFallback submitWidth="4.5rem">
        <TextFieldFallback />
        <TextFieldFallback />
      </FormFallback>
    </LoadingRegion>
  );
}
