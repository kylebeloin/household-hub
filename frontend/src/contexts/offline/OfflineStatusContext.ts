import { createContext } from "react";
import type { IOfflineStatus } from "../../services/offline-status";

export const OfflineStatusContext = createContext<IOfflineStatus | null>(null);
