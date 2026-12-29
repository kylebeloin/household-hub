import { use, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { PageTitleSlot } from "./PageTitleSlot";
import styles from "./styles.module.css";

interface IPageTitleProps {
  id?: string;
  children: ReactNode;
}

/** The page's `h1`. Inside the app frame it shows in the app bar, so it stays visible while the content scrolls. */
export function PageTitle({ id, children }: IPageTitleProps) {
  const slot = use(PageTitleSlot);
  const title = (
    <h1 className={styles.title} id={id}>
      {children}
    </h1>
  );
  if (slot === undefined) return title;
  return slot && createPortal(title, slot);
}

/** Replace the visible title with page controls, leaving the h1 as the page's accessible name. */
export function PageToolbar({ children }: { children: ReactNode }) {
  const slot = use(PageTitleSlot);
  const toolbar = <div className={styles.toolbar}>{children}</div>;
  if (slot === undefined) return toolbar;
  return slot && createPortal(toolbar, slot);
}
