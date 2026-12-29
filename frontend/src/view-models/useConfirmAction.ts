import { useState } from "react";

/** Keeps a confirmation open with the command's error until it succeeds or is cancelled. */
export function useConfirmAction(run: () => Promise<string | null>) {
  const [error, setError] = useState<string | null>(null);

  return {
    ask: () => setError(""),
    dialog: {
      open: error !== null,
      error: error ?? "",
      onCancel: () => setError(null),
      onConfirm: async () => {
        const failure = await run();
        setError((current) => (current === null ? null : failure));
      },
    },
  };
}
