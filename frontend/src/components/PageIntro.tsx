import styles from "./PageIntro.module.css";

interface IPageIntroProps {
  title: string;
  description: string;
}

export function PageIntro({ title, description }: IPageIntroProps) {
  return (
    <>
      <p className={styles.eyebrow}>Household Hub</p>
      <h1 className={styles.title}>{title}</h1>
      <p className={styles.description}>{description}</p>
    </>
  );
}
