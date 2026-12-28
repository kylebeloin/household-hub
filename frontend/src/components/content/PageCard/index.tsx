import { useId, type ReactNode } from "react";
import { PageTitle } from "../../navigation/PageTitle";
import { Card } from "../Card";

interface IPageCardProps {
  title: ReactNode;
  className?: string;
  children: ReactNode;
}

/** A page's main `Card`, labelled by its `PageTitle`. */
export function PageCard({ title, className, children }: IPageCardProps) {
  const id = useId();
  return (
    <Card animateHeight className={className} aria-labelledby={id}>
      <PageTitle id={id}>{title}</PageTitle>
      {children}
    </Card>
  );
}
