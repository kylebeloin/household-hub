import "reflect-metadata";

const controllerPrefixKey = Symbol("controller:prefix");

/** Marks a class as a controller whose routes are mounted under `prefix`. */
export function Controller(prefix = "") {
  return function <T extends abstract new (...args: never[]) => object>(
    constructor: T,
  ): void {
    Reflect.defineMetadata(controllerPrefixKey, prefix, constructor);
  };
}

export function getControllerPrefix(target: object): string {
  return (
    (Reflect.getMetadata(controllerPrefixKey, target) as string | undefined) ??
    ""
  );
}
