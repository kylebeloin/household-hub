import { createContext } from "react";

/** Where `PageTitle` renders: `undefined` outside the app frame, `null` until the frame has mounted. */
export const PageTitleSlot = createContext<HTMLElement | null | undefined>(
  undefined,
);
