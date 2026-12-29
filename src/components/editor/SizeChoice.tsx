import type { Outline } from "@/types/editorMap";
import styles from "./editor.module.scss";

interface SizeChoiceProps {
  /** From small to big */
  sizes: Outline[];
  current: Outline;
  onChange: (outline: Outline) => void;
}

/** SizeChoice — how much of the map around a pressed spot belongs to the shape. */
export function SizeChoice({ sizes, current, onChange }: SizeChoiceProps) {
  const labels =
    sizes.length === 2 ? ["Small", "Large"] : ["Small", "Medium", "Large"];
  return (
    <div className={styles.choices} role="group" aria-label="Size">
      {sizes.map((outline, i) => (
        <button
          key={labels[i]}
          type="button"
          aria-pressed={outline === current}
          onClick={() => onChange(outline)}
        >
          {labels[i]}
        </button>
      ))}
    </div>
  );
}
