import { use } from "react";
import { OfflineStatusContext } from "./OfflineStatusContext";

export function useOfflineStatus() {
  const status = use(OfflineStatusContext);
  if (!status) throw new Error("useOfflineStatus called outside its provider");
  return status;
}
