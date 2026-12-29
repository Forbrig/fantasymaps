import { Button } from "@/components/ui/Button";
import { type MapShape, SHAPE_KINDS } from "@/types/editorMap";
import { EyeButton } from "./EyeButton";
import styles from "./editor.module.scss";

interface ShapeListProps {
  shapes: MapShape[];
  shownId: string | null;
  onShow: (id: string | null) => void;
  hoveredId: string | null;
  onHover: (id: string | null) => void;
  onChange: (shape: MapShape) => void;
}

/** ShapeList — every shape on the map. */
export function ShapeList(props: ShapeListProps) {
  const { shapes, shownId, onShow, hoveredId, onHover, onChange } = props;
  return (
    <ul className={styles.list}>
      {shapes.map((shape) => (
        <li
          key={shape.id}
          className={styles.row}
          data-hovered={hoveredId === shape.id ? "" : undefined}
          onPointerEnter={() => onHover(shape.id)}
          onPointerLeave={() => onHover(null)}
        >
          <EyeButton
            name={shape.name || "this shape"}
            isOn={shownId === shape.id}
            onClick={() => onShow(shownId === shape.id ? null : shape.id)}
          />
          <div className={styles.rowText}>
            <strong>{shape.name || "No name yet"}</strong>
            <span className={styles.hint}>{SHAPE_KINDS[shape.kind]}</span>
          </div>
          <Button
            look="quiet"
            aria-label={`Change ${shape.name || "this shape"}`}
            onClick={() => onChange(shape)}
          >
            Change
          </Button>
        </li>
      ))}
    </ul>
  );
}
