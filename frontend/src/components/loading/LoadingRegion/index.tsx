import type { PropsWithChildren } from "react";
import { LoadingContext } from "./LoadingContext";
import styles from "./styles.module.css";

interface ILoadingRegionProps extends PropsWithChildren {
  /** Announced in place of the skeleton, for example "Loading to-dos". */
  label: string;
  /** Layout for the skeleton, usually a class of the component it stands in for. */
  className?: string;
  /** Keep real fallback content accessible while hiding placeholders individually. */
  ariaHidden?: boolean;
}

/** The root of every fallback: a status for assistive technology and a hidden skeleton. */
export function LoadingRegion({
  label,
  className,
  ariaHidden = true,
  children,
}: ILoadingRegionProps) {
  return (
    <div role="status" aria-busy="true">
      <span className={styles.label}>{label}</span>
      <div className={className} aria-hidden={ariaHidden || undefined}>
        <LoadingContext value={true}>{children}</LoadingContext>
      </div>
    </div>
  );
}
