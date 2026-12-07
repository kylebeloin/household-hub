import { useTransition } from "react";
import { useSearchParams } from "react-router";

/** The past-trip search, kept in the URL so it survives a reload. */
export function useGrocerySearchViewModel() {
  const [params, setParams] = useSearchParams();
  const [isSearching, startSearch] = useTransition();
  const query = params.get("q")?.trim() ?? "";

  return {
    query,
    isSearching,
    search: (next: string) => {
      const q = next.trim();
      startSearch(() => setParams(q ? { q } : {}));
    },
  };
}
