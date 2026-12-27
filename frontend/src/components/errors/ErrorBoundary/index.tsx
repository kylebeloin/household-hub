import { Component, type ErrorInfo, type ReactNode } from "react";
import { errorFields, LogService } from "../../../services/logging";

type ErrorBoundaryState =
  { didCatch: true; error: unknown } | { didCatch: false; error: null };

type ErrorBoundaryFallback =
  ReactNode | ((error: unknown, reset: () => void) => ReactNode);

interface IErrorBoundaryProps {
  children?: ReactNode;
  /** Rendered when a descendant throws or a promise passed to `use` rejects. */
  fallback?: ErrorBoundaryFallback;
  /** The boundary resets itself when any of these values change between renders. */
  resetKeys?: readonly unknown[];
  onError?: (error: unknown, errorInfo: ErrorInfo) => void;
}

function haveKeysChanged(
  previous: readonly unknown[] = [],
  next: readonly unknown[] = [],
): boolean {
  return (
    previous.length !== next.length ||
    previous.some((key, index) => !Object.is(key, next[index]))
  );
}

export class ErrorBoundary extends Component<
  IErrorBoundaryProps,
  ErrorBoundaryState
> {
  override state: ErrorBoundaryState = { didCatch: false, error: null };

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return { didCatch: true, error };
  }

  override componentDidCatch(error: unknown, errorInfo: ErrorInfo): void {
    if (this.props.onError) this.props.onError(error, errorInfo);
    else
      LogService.instance.error("ui.error_boundary", {
        ...errorFields(error),
        "exception.component_stacktrace": errorInfo.componentStack?.slice(
          0,
          1500,
        ),
      });
  }

  override componentDidUpdate(previousProps: IErrorBoundaryProps): void {
    if (
      this.state.didCatch &&
      haveKeysChanged(previousProps.resetKeys, this.props.resetKeys)
    ) {
      this.reset();
    }
  }

  private reset = (): void => {
    this.setState({ didCatch: false, error: null });
  };

  override render(): ReactNode {
    const { children, fallback } = this.props;
    if (!this.state.didCatch) return children;
    return typeof fallback === "function"
      ? fallback(this.state.error, this.reset)
      : fallback;
  }
}
