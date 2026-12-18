import { useEffect, useSyncExternalStore, type PropsWithChildren } from "react";
import { OfflineStatusService } from "../../services/offline-status";
import { OfflineStatusContext } from "./OfflineStatusContext";

export function OfflineStatusProvider({ children }: PropsWithChildren) {
  const status = useSyncExternalStore(
    OfflineStatusService.subscribe,
    OfflineStatusService.getSnapshot,
  );

  useEffect(() => OfflineStatusService.watchConnectivity(), []);

  return <OfflineStatusContext value={status}>{children}</OfflineStatusContext>;
}
