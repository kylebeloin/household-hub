/** What a resource store exposes to boundaries: the pending value and how to retry it. */
export interface IResourceStore<T> {
  promise: Promise<T>;
  refresh: () => void;
  isRefreshing: boolean;
}
