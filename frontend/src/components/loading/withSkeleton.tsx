import { useContext, type ComponentType } from "react";
import { LoadingContext } from "./LoadingRegion/LoadingContext";

type EmptyProps<P> = { [K in keyof P]?: never };
type RequiredProp<P> = {
  [K in keyof P]-?: object extends Pick<P, K> ? never : K;
}[keyof P];

function hasContentProps<P extends object>(
  props: P | EmptyProps<P>,
  requiredProp: RequiredProp<P>,
): props is P {
  return props[requiredProp] !== undefined;
}

/** Allows a prop-free placeholder inside a LoadingRegion and requires real props elsewhere. */
export function withSkeleton<P extends object>(
  Content: ComponentType<P>,
  Placeholder: ComponentType<{ "aria-hidden": true }>,
  requiredProp: RequiredProp<P>,
) {
  return function WithSkeleton(props: P | EmptyProps<P>) {
    if (useContext(LoadingContext)) return <Placeholder aria-hidden={true} />;
    if (!hasContentProps<P>(props, requiredProp)) {
      throw new Error(
        `Missing "${String(requiredProp)}" prop outside a LoadingRegion.`,
      );
    }
    return <Content {...props} />;
  };
}
