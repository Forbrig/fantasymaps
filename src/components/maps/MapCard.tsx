import type { ReactNode } from "react";
import styles from "./MapCard.module.scss";

interface MapCardProps {
  title: string;
  book: string;
  /** Address of the picture to show on top */
  picture?: string;
  /** For example "Finished" */
  state: string;
  isFinished?: boolean;
  /** The buttons */
  children: ReactNode;
}

/** MapCard — one map in the list of maps. */
export function MapCard(props: MapCardProps) {
  const { title, book, picture, state, isFinished, children } = props;

  return (
    <li className={styles.root}>
      {/* eslint-disable-next-line @next/next/no-img-element -- small local file */}
      <img src={picture} alt="" className={styles.picture} />
      <div className={styles.about}>
        <h2 className={styles.title}>{title}</h2>
        <p className={styles.book}>{book}</p>
        <p className={isFinished ? styles.finished : styles.state}>{state}</p>
        <div className={styles.actions}>{children}</div>
      </div>
    </li>
  );
}
