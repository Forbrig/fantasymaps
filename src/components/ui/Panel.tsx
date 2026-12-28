import type { ReactNode } from "react";
import styles from "./Panel.module.scss";

interface PanelProps {
  overline: string;
  title: string;
  /** Without it there is no close button */
  onClose?: () => void;
  children: ReactNode;
}

/** Framed parchment card with a title and a close button. */
export function Panel({ overline, title, onClose, children }: PanelProps) {
  return (
    <section className={styles.root} aria-label={title}>
      <span className={styles.corners} aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
      </span>
      <div className={styles.content}>
        <header className={styles.header}>
          <div>
            <p className={styles.overline}>{overline}</p>
            <h2 className={styles.title}>{title}</h2>
          </div>
          {onClose && <button
            type="button"
            className={styles.close}
            onClick={onClose}
            aria-label="Close"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>}
        </header>
        {children}
      </div>
    </section>
  );
}

/** Thin line with a diamond in the middle. */
export function Divider() {
  return (
    <div className={styles.divider} aria-hidden="true">
      <i />
    </div>
  );
}
