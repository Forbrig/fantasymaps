import type { Point } from "@/types/editorMap";
import type { TextBox } from "./textBoxes";

/** An edge of the box, as seen when the text is level, or all of it */
export type BoxPart = "left" | "right" | "top" | "bottom" | "all";

const SMALLEST = 5;
const clamp = (value: number, end: number) => Math.max(0, Math.min(end, value));

/** The box after dragging one part of it, in picture pixels. The other edges stay. */
export function dragBox(
  box: TextBox,
  part: BoxPart,
  [dx, dy]: Point,
  map: { width: number; height: number },
): TextBox {
  if (part === "all")
    return {
      ...box,
      x: clamp(box.x + dx, map.width),
      y: clamp(box.y + dy, map.height),
    };

  const cos = Math.cos(box.angle);
  const sin = Math.sin(box.angle);
  const isSide = part === "left" || part === "right";
  const outward = part === "right" || part === "bottom" ? 1 : -1;
  const dragged = isSide ? dx * cos + dy * sin : dy * cos - dx * sin;
  const old = isSide ? box.width : box.height;
  const size = Math.max(SMALLEST, old + dragged * outward);
  // The middle moves half as far as the edge
  const moved = ((size - old) / 2) * outward;
  return isSide
    ? { ...box, width: size, x: box.x + moved * cos, y: box.y + moved * sin }
    : { ...box, height: size, x: box.x - moved * sin, y: box.y + moved * cos };
}

/** The box after turning it by hand. Both spots are seen from the middle of the box. */
export function turnBox(
  box: TextBox,
  [fromX, fromY]: Point,
  [toX, toY]: Point,
): TextBox {
  const angle = box.angle + Math.atan2(toY, toX) - Math.atan2(fromY, fromX);
  // The same angle, but never more than half a turn
  return { ...box, angle: Math.atan2(Math.sin(angle), Math.cos(angle)) };
}
