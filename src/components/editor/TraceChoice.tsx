import { Button } from "@/components/ui/Button";
import type { Outline } from "@/types/editorMap";
import { SizeChoice } from "./SizeChoice";
import styles from "./editor.module.scss";

interface TraceChoiceProps {
  /** From small to big */
  sizes: Outline[];
  current: Outline;
  before: unknown[];
  /** There is nothing else to try */
  isDone?: boolean;
  error?: string;
  onChange: (outline: Outline) => void;
  onTryAgain: () => void;
  onGoBack: () => void;
}

/** TraceChoice — what to do when the AI traced a pressed place wrong. */
export function TraceChoice(props: TraceChoiceProps) {
  const { sizes, current, before, isDone, error } = props;
  return (
    <div className={styles.details}>
      {sizes.length > 1 && (
        <>
          <p className={styles.hint}>Too much or too little? Pick another size.</p>
          <SizeChoice sizes={sizes} current={current} onChange={props.onChange} />
        </>
      )}
      <p className={styles.hint} role={error ? "alert" : undefined}>
        {error ??
          (isDone
            ? "The AI has no other idea for this place. You can fix the edge yourself."
            : "Still not right? The AI can look closer at this place.")}
      </p>
      <div className={styles.tries}>
        {before.length > 0 && <Button onClick={props.onGoBack}>Go back</Button>}
        {!isDone && <Button onClick={props.onTryAgain}>Try again</Button>}
      </div>
    </div>
  );
}
