import { Button } from "@/components/ui/Button";
import styles from "./editor.module.scss";

interface ProgressProps {
  number: number;
  total: number;
  /** Without it there is nothing to go back to */
  onBack?: () => void;
}

/** Progress — which suggestion this is, and the way back to the one before. */
export function Progress({ number, total, onBack }: ProgressProps) {
  return (
    <div className={styles.field}>
      <div className={styles.progress}>
        <span>
          Suggestion {number} of {total}
        </span>
        {onBack && (
          <Button look="quiet" onClick={onBack}>
            Go back
          </Button>
        )}
      </div>
      <div className={styles.count} aria-hidden="true">
        {Array.from({ length: total }, (_, i) => (
          <i
            key={i}
            className={styles.dot}
            data-done={i < number ? "" : undefined}
          />
        ))}
      </div>
    </div>
  );
}
