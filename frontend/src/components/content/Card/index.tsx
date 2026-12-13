import type { HTMLAttributes } from "react";
import { classes } from "../../../utils/styles/classes";
import styles from "./styles.module.css";

interface ICardProps extends HTMLAttributes<HTMLElement> {
  as?: "section" | "div";
}

export function Card({
  as: Element = "section",
  className,
  ...props
}: ICardProps) {
  return <Element className={classes(styles.card, className)} {...props} />;
}
