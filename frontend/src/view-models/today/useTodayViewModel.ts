import { useState } from "react";
import { TodayTab } from "./TodayTab";

/** Which checklist the home page card shows. */
export function useTodayViewModel() {
  const [tab, setTab] = useState<TodayTab>(TodayTab.Tasks);
  return { tab, setTab };
}
