import { Button } from "@/components/ui/Button";
import styles from "./editor.module.scss";

export interface Work {
  text: string;
  /** From 0 to 1, when it is known */
  part?: number;
  error?: string;
}

interface WorkingProps {
  work: Work;
  onRetry?: () => void;
}

/** Working — what the computer is doing now, or what went wrong. */
export function Working({ work, onRetry }: WorkingProps) {
  if (work.error)
    return (
      <div className={styles.error} role="alert">
        <p>{work.error}</p>
        {onRetry && <Button onClick={onRetry}>Try again</Button>}
      </div>
    );
  return (
    <div className={styles.working} role="status">
      <p>{work.text}</p>
      <progress value={work.part} aria-label="Progress" />
    </div>
  );
}
