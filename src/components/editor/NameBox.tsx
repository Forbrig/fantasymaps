import { type PointerEvent, useRef } from "react";
import { type BoxPart, dragBox, turnBox } from "@/lib/editor/dragBox";
import type { StageView } from "@/lib/editor/stageView";
import type { TextBox } from "@/lib/editor/textBoxes";
import type { Point } from "@/types/editorMap";
import styles from "./NameBox.module.scss";

interface NameBoxProps {
  box: TextBox;
  map: { width: number; height: number };
  view: StageView;
  onChange: (box: TextBox) => void;
  /** The author let go */
  onDone: (box: TextBox) => void;
}

const EDGES: BoxPart[] = ["left", "right", "top", "bottom"];

/** NameBox — the box around a name on the map, to move, resize or turn by hand. */
export function NameBox({ box, map, view, onChange, onDone }: NameBoxProps) {
  const root = useRef<HTMLDivElement>(null);
  const start = useRef<{ spot: Point; box: TextBox } | null>(null);

  /** A spot on the screen, seen from the middle of the box. Turning doesn't move the middle. */
  const fromMiddle = ([x, y]: Point): Point => {
    const { left, top, width, height } = root.current!.getBoundingClientRect();
    return [x - left - width / 2, y - top - height / 2];
  };

  const handlers = (part: BoxPart | "turn") => {
    const boxAt = (event: PointerEvent) => {
      const { spot, box: old } = start.current!;
      const now: Point = [event.clientX, event.clientY];
      const by: Point = [
        (now[0] - spot[0]) / view.scale,
        (now[1] - spot[1]) / view.scale,
      ];
      if (!by[0] && !by[1]) return old;
      return part === "turn"
        ? turnBox(old, fromMiddle(spot), fromMiddle(now))
        : dragBox(old, part, by, map);
    };
    return {
      // The map below must not move along
      onPointerDown: (event: PointerEvent) => {
        if (event.button) return;
        event.stopPropagation();
        if (start.current) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        start.current = { spot: [event.clientX, event.clientY], box };
      },
      onPointerMove: (event: PointerEvent) => {
        if (start.current) onChange(boxAt(event));
      },
      onPointerUp: (event: PointerEvent) => {
        if (!start.current) return;
        const next = boxAt(event);
        const isSame = next === start.current.box;
        start.current = null;
        if (!isSame) onDone(next);
      },
      onPointerCancel: () => {
        if (start.current) onChange(start.current.box);
        start.current = null;
      },
    };
  };

  return (
    <div
      ref={root}
      className={styles.root}
      style={{
        left: box.x * view.scale + view.x,
        top: box.y * view.scale + view.y,
        width: box.width * view.scale,
        height: box.height * view.scale,
        transform: `translate(-50%, -50%) rotate(${box.angle}rad)`,
      }}
    >
      <div className={styles.all} title="Move the box" {...handlers("all")} />
      {EDGES.map((edge) => (
        <div
          key={edge}
          className={styles[edge]}
          title={`Move the ${edge} edge`}
          {...handlers(edge)}
        />
      ))}
      <div className={styles.turn} title="Turn the box" {...handlers("turn")}>
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          aria-hidden="true"
        >
          <path d="M20 12a8 8 0 1 1-2.5-5.8M20 3v5h-5" />
        </svg>
      </div>
    </div>
  );
}
