import type { MapName, Outline, Point, Ring } from "@/types/editorMap";

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export const ringArea = (ring: Ring) =>
  Math.abs(
    ring.reduce((sum, [x, y], i) => {
      const [nextX, nextY] = ring[(i + 1) % ring.length];
      return sum + x * nextY - nextX * y;
    }, 0) / 2,
  );

/** Size of an outline, without looking at its holes */
export const outlineArea = (outline: Outline) =>
  outline.reduce((sum, [border]) => sum + ringArea(border), 0);

export const biggestRing = (outline: Outline): Ring =>
  outline.reduce((a, b) => (ringArea(a[0]) >= ringArea(b[0]) ? a : b))[0];

export function boxOf(points: Point[]): Box {
  let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y] of points) {
    left = Math.min(left, x);
    top = Math.min(top, y);
    right = Math.max(right, x);
    bottom = Math.max(bottom, y);
  }
  return { x: left, y: top, width: right - left, height: bottom - top };
}

export const outlineBox = (outline: Outline) =>
  boxOf(outline.flatMap(([border]) => border));

export const middleOf = ({ x, y, width, height }: Box): Point => [
  x + width / 2,
  y + height / 2,
];

const middle = ([ax, ay]: Point, [bx, by]: Point): Point => [
  (ax + bx) / 2,
  (ay + by) / 2,
];

function distanceToLine([x, y]: Point, [ax, ay]: Point, [bx, by]: Point) {
  const [dx, dy] = [bx - ax, by - ay];
  const along = ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1);
  const t = Math.max(0, Math.min(1, along));
  return Math.hypot(ax + t * dx - x, ay + t * dy - y);
}

/** Drops points that hardly change the line (Ramer-Douglas-Peucker). */
export function simplify(line: Point[], tolerance: number): Point[] {
  if (line.length < 3) return line;
  const first = line[0];
  const last = line[line.length - 1];
  let farthest = 0;
  let index = 0;
  for (let i = 1; i < line.length - 1; i++) {
    const distance = distanceToLine(line[i], first, last);
    if (distance > farthest) [farthest, index] = [distance, i];
  }
  if (farthest <= tolerance) return [first, last];
  return [
    ...simplify(line.slice(0, index + 1), tolerance).slice(0, -1),
    ...simplify(line.slice(index), tolerance),
  ];
}

const isInsideRing = ([x, y]: Point, ring: Ring) => {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, ay] = ring[i];
    const [bx, by] = ring[j];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax)
      inside = !inside;
  }
  return inside;
};

export const isInside = (point: Point, outline: Outline) =>
  outline.some(
    ([border, ...holes]) =>
      isInsideRing(point, border) &&
      !holes.some((hole) => isInsideRing(point, hole)),
  );

/** The inside point farthest from the border, so a name put there never falls outside. */
export function labelPoint(outline: Outline): Point {
  const ring = biggestRing(outline);
  const { x, y, width, height } = boxOf(ring);
  const steps = 16;
  let best: Point = [x + width / 2, y + height / 2];
  let farthest = -1;
  for (let i = 1; i < steps; i++)
    for (let j = 1; j < steps; j++) {
      const point: Point = [x + (width * i) / steps, y + (height * j) / steps];
      if (!isInsideRing(point, ring)) continue;
      const distance = Math.min(
        ...ring.map((p, n) =>
          distanceToLine(point, p, ring[(n + 1) % ring.length]),
        ),
      );
      if (distance > farthest) [farthest, best] = [distance, point];
    }
  return best;
}

const turnAt = (before: Point, at: Point, after: Point) => {
  const turn = Math.abs(
    Math.atan2(after[1] - at[1], after[0] - at[0]) -
      Math.atan2(at[1] - before[1], at[0] - before[0]),
  );
  return Math.min(turn, 2 * Math.PI - turn);
};

/** SVG path of an outline. Gentle bends become curves, and sharp corners stay sharp. */
export function outlinePath(outline: Outline): string {
  const write = (p: Point) => p.map((v) => v.toFixed(1)).join(" ");
  const ringPath = (ring: Ring) => {
    const points = ring.slice(0, -1);
    const count = points.length;
    const start = write(middle(points[count - 1], points[0]));
    const lines = points.map((point, i) => {
      const after = points[(i + 1) % count];
      const end = write(middle(point, after));
      const isSharp =
        turnAt(points[(i + count - 1) % count], point, after) > 1.3;
      return isSharp ? `L${write(point)}L${end}` : `Q${write(point)} ${end}`;
    });
    return `M${start}${lines.join("")}Z`;
  };
  return outline.flat().map(ringPath).join("");
}

/** Corners of the box around a name, clockwise. `grow` makes the box bigger, in text heights. */
export function nameCorners(
  name: Pick<MapName, "x" | "y" | "width" | "height" | "angle">,
  grow = 0,
): Point[] {
  const cos = Math.cos(name.angle);
  const sin = Math.sin(name.angle);
  const halfWidth = (name.width + name.height * grow) / 2;
  const halfHeight = (name.height * (1 + grow)) / 2;
  return [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([i, j]) => [
    name.x + i * halfWidth * cos - j * halfHeight * sin,
    name.y + i * halfWidth * sin + j * halfHeight * cos,
  ]);
}

export function nameOutline(
  name: Pick<MapName, "x" | "y" | "width" | "height" | "angle">,
  grow = 0,
): Outline {
  const corners = nameCorners(name, grow);
  return [[[...corners, corners[0]]]];
}

/** The areas of all names. `grow` makes them bigger, in parts of the text height. */
export const nameAreas = (names: MapName[], grow = 0): Outline[] =>
  names.map((name) => nameOutline(name, grow));
