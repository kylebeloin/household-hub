import type { ZodType } from "zod";
import { zodValidate } from "./zodValidate";

type AsyncMethod<TThis, TArgs extends unknown[], TResult> = (
  this: TThis,
  ...args: TArgs
) => Promise<TResult>;

type IValidationSchemas<TResult> = readonly [
  input?: ZodType<unknown>,
  output?: ZodType<TResult>,
];

interface IMethodValidation<TThis, TArgs extends unknown[], TResult> {
  validateInput(args: TArgs): void;
  loadWithValidatedOutput: AsyncMethod<TThis, TArgs, TResult>;
  outputSchema?: ZodType<TResult>;
}

const methodValidation = new WeakMap<object, object>();

/** Lets an outer decorator validate arguments before using them itself. */
export function getMethodValidation<TThis, TArgs extends unknown[], TResult>(
  method: AsyncMethod<TThis, TArgs, TResult>,
): IMethodValidation<TThis, TArgs, TResult> | undefined {
  // Only validate registers entries, using the same signature as the wrapper.
  return methodValidation.get(method) as
    IMethodValidation<TThis, TArgs, TResult> | undefined;
}

/** Validates a method's argument tuple before its call and its result afterward. */
export function validate<TResult = unknown>([
  input,
  output,
]: IValidationSchemas<TResult>) {
  return function <
    TThis,
    TArgs extends unknown[],
    TMethodResult extends TResult,
  >(
    method: AsyncMethod<TThis, TArgs, TMethodResult>,
  ): AsyncMethod<TThis, TArgs, TMethodResult> {
    function validateInput(args: TArgs): void {
      if (input) {
        const [, error] = zodValidate(args, input);
        if (error) throw error;
      }
    }

    async function loadWithValidatedOutput(
      this: TThis,
      ...args: TArgs
    ): Promise<TMethodResult> {
      const result = await method.apply(this, args);
      if (output) {
        const [, error] = zodValidate(result, output);
        if (error) throw error;
      }
      return result;
    }

    const validated = async function (this: TThis, ...args: TArgs) {
      validateInput(args);
      return loadWithValidatedOutput.apply(this, args);
    };
    methodValidation.set(validated, {
      validateInput,
      loadWithValidatedOutput,
      outputSchema: output,
    } satisfies IMethodValidation<TThis, TArgs, TResult>);
    return validated;
  };
}
