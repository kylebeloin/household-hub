import { useCallback, useEffect, useState } from "react";

export type ResourceState = "loading" | "success" | "error";

export function useAsyncResource<T>(load: (signal: AbortSignal) => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [state, setState] = useState<ResourceState>("loading");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal).then(
      (result) => {
        if (controller.signal.aborted) return;
        setData(result);
        setState("success");
      },
      () => {
        if (controller.signal.aborted) return;
        setData(null);
        setState("error");
      },
    );
    return () => controller.abort();
  }, [load, refreshKey]);

  const refresh = useCallback(() => {
    setState("loading");
    setRefreshKey((previous) => previous + 1);
  }, []);

  return { data, state, refresh };
}
