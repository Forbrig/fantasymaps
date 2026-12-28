import { Button } from "@/components/ui/Button";
import type { Outline } from "@/types/editorMap";
import styles from "./editor.module.scss";

/** Widths on the screen */
const SIZES = { Small: 14, Medium: 36, Large: 80 };

/** An edge that the author is painting */
export interface Edge {
  outline: Outline | null;
  /** How it was before each stroke */
  before: (Outline | null)[];
  tool: "add" | "remove";
  size: number;
}

export const newEdge = (outline: Outline | null): Edge => ({
  outline,
  before: [],
  tool: "add",
  size: SIZES.Medium,
});

interface EdgeToolsProps {
  edge: Edge;
  onChange: (edge: Edge) => void;
  onConfirm: (outline: Outline) => void;
  onCancel: () => void;
}

/** EdgeTools — the brush, right on the map where it is used. */
export function EdgeTools(props: EdgeToolsProps) {
  const { edge, onChange, onConfirm, onCancel } = props;
  const { outline, before, tool, size } = edge;

  return (
    <>
      <div className={styles.choices} role="group" aria-label="Brush">
        <button
          type="button"
          aria-pressed={tool === "add"}
          onClick={() => onChange({ ...edge, tool: "add" })}
        >
          Add
        </button>
        <button
          type="button"
          aria-pressed={tool === "remove"}
          onClick={() => onChange({ ...edge, tool: "remove" })}
        >
          Remove
        </button>
      </div>
      <div className={styles.choices} role="group" aria-label="Brush size">
        {Object.entries(SIZES).map(([name, value]) => (
          <button
            key={name}
            type="button"
            aria-label={name}
            aria-pressed={size === value}
            onClick={() => onChange({ ...edge, size: value })}
          >
            <span
              className={styles.brushSize}
              style={{ width: value / 4 + 3, height: value / 4 + 3 }}
            />
          </button>
        ))}
      </div>
      <Button
        disabled={!before.length}
        onClick={() =>
          onChange({
            ...edge,
            outline: before.at(-1)!,
            before: before.slice(0, -1),
          })
        }
      >
        Undo
      </Button>
      <Button onClick={onCancel}>Cancel</Button>
      <Button
        look="primary"
        disabled={!outline?.length}
        onClick={() => onConfirm(outline!)}
      >
        Confirm
      </Button>
    </>
  );
}
