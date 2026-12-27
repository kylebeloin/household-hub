import { HealthService } from "../health";
import { LogService } from "../logging";

export interface IOfflineStatus {
  isOffline: boolean;
  lastUpdatedAt: string | null;
}

function latestTimestamp(
  current: string | null,
  candidate: string,
): string | null {
  const candidateTime = Date.parse(candidate);
  if (!Number.isFinite(candidateTime)) return current;
  if (!current || candidateTime > Date.parse(current)) return candidate;
  return current;
}

const RECHECK_INTERVAL_MS = 30_000;

class OfflineStatusService {
  private snapshot: IOfflineStatus = {
    isOffline: typeof navigator !== "undefined" && !navigator.onLine,
    lastUpdatedAt: null,
  };
  private readonly listeners = new Set<() => void>();
  private pendingCheck: Promise<boolean> | null = null;

  readonly getSnapshot = (): IOfflineStatus => this.snapshot;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  markOffline(savedAt?: string): void {
    this.update({
      isOffline: true,
      lastUpdatedAt: savedAt
        ? latestTimestamp(this.snapshot.lastUpdatedAt, savedAt)
        : this.snapshot.lastUpdatedAt,
    });
  }

  markOnline(): void {
    this.update({ ...this.snapshot, isOffline: false });
  }

  recordSavedRead(savedAt: string): void {
    this.update({
      ...this.snapshot,
      lastUpdatedAt: latestTimestamp(this.snapshot.lastUpdatedAt, savedAt),
    });
  }

  clearSavedReadTime(): void {
    this.update({ ...this.snapshot, lastUpdatedAt: null });
  }

  /**
   * `navigator.onLine` only reports a network interface, not a reachable API,
   * so a browser `offline` event marks the app offline but recovery waits for
   * the API to answer: on the `online` event and periodically while offline.
   */
  watchConnectivity(): () => void {
    const controller = new AbortController();
    const recheck = () => {
      if (this.snapshot.isOffline && navigator.onLine)
        void this.checkConnectivity(controller.signal);
    };
    const goOffline = () => this.markOffline();
    window.addEventListener("online", recheck);
    window.addEventListener("offline", goOffline);
    const timer = setInterval(recheck, RECHECK_INTERVAL_MS);
    if (!navigator.onLine) goOffline();
    return () => {
      controller.abort();
      clearInterval(timer);
      window.removeEventListener("online", recheck);
      window.removeEventListener("offline", goOffline);
    };
  }

  /** Marks the app online only when the API responds. */
  checkConnectivity(signal?: AbortSignal): Promise<boolean> {
    this.pendingCheck ??= HealthService.getHealth(signal)
      .then(() => {
        this.markOnline();
        return true;
      })
      .catch(() => false)
      .finally(() => {
        this.pendingCheck = null;
      });
    return this.pendingCheck;
  }

  private update(snapshot: IOfflineStatus): void {
    if (
      snapshot.isOffline === this.snapshot.isOffline &&
      snapshot.lastUpdatedAt === this.snapshot.lastUpdatedAt
    )
      return;
    const changed = snapshot.isOffline !== this.snapshot.isOffline;
    this.snapshot = snapshot;
    if (changed) {
      const fields = { "client.online": !snapshot.isOffline };
      if (snapshot.isOffline)
        LogService.instance.warn("offline.status_changed", fields);
      else LogService.instance.info("offline.status_changed", fields);
    }
    this.listeners.forEach((listener) => listener());
  }
}

export const offlineStatusService = new OfflineStatusService();
