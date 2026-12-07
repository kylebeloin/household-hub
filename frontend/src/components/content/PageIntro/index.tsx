import { PageTitle } from "../../navigation/PageTitle";
import styles from "./styles.module.css";

interface IPageIntroProps {
  title: string;
  description: string;
}

export function PageIntro({ title, description }: IPageIntroProps) {
  return (
    <>
      <PageTitle>{title}</PageTitle>
      <p className={styles.description}>{description}</p>
    </>
  );
}
