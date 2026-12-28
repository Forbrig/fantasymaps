import { useId } from "react";
import { nameWarning, namesOn } from "@/lib/editor/names";
import {
  type MapName,
  type MapShape,
  type Outline,
  SHAPE_KINDS,
  type ShapeKind,
} from "@/types/editorMap";
import styles from "./editor.module.scss";

/** What the author says about a shape */
export type ShapeDraft = Omit<MapShape, "id">;

interface ShapeFormProps {
  shape: ShapeDraft;
  onChange: (changes: Partial<ShapeDraft>) => void;
  names: MapName[];
  /** The other shapes on the map */
  others: Pick<MapShape, "name">[];
}

/** ShapeForm — what a shape is, and what it is called. */
export function ShapeForm({ shape, onChange, names, others }: ShapeFormProps) {
  const id = useId();
  const warning = nameWarning(shape.name.trim(), others, names);
  const nearby = nearbyNames(names, shape.outline, shape.kind);

  return (
    <>
      <fieldset className={styles.choices}>
        <legend>What is it?</legend>
        {Object.entries(SHAPE_KINDS).map(([kind, label]) => (
          <label key={kind}>
            <input
              type="radio"
              name={`${id}-kind`}
              checked={shape.kind === kind}
              onChange={() => onChange({ kind: kind as ShapeKind })}
            />
            {label}
          </label>
        ))}
      </fieldset>
      <div className={styles.field}>
        <label className={styles.field}>
          <span>Name</span>
          <input
            className={styles.input}
            value={shape.name}
            placeholder="Can stay empty"
            onChange={(event) => onChange({ name: event.target.value })}
          />
        </label>
        {warning && <p className={styles.warning}>{warning}</p>}
      </div>
      {nearby.some((name) => name !== shape.name) && (
        <div className={styles.choices} role="group" aria-label="Names written here">
          {nearby.map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={name === shape.name}
              onClick={() => onChange({ name })}
            >
              {name}
            </button>
          ))}
        </div>
      )}
    </>
  );
}

const nearbyNames = (names: MapName[], outline: Outline, kind: ShapeKind) =>
  [...new Set(namesOn(names, outline, kind))].slice(0, 4);
