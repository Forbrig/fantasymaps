import type { Outline, Point, Ring } from "@/types/editorMap";
import { type Box, isInside, outlineBox, ringArea } from "./geometry";

type Line = [from: Point, to: Point];

const signedArea = (ring: Ring) =>
  ring.reduce((sum, [x, y], i) => {
    const [nextX, nextY] = ring[(i + 1) % ring.length];
    return sum + x * nextY - nextX * y;
  }, 0) / 2;

/**
 * Adds a painted area to a shape, or cuts it out. Only the line where the two
 * meet changes. Every other point stays exactly where it was, so an edge never
 * gets worse by painting somewhere else.
 */
export function combine(
  shape: Outline,
  painted: Outline,
  tool: "add" | "remove",
): Outline {
  // A tiny shift, different every time, so that lines never lie exactly on top
  // of each other. Without it, painting the same spot twice would go wrong.
  const [shiftX, shiftY] = [Math.random() / 100, Math.random() / 100];
  const paint = painted.map((area) =>
    area.map((ring) => ring.map(([x, y]): Point => [x + shiftX, y + shiftY])),
  );
  if (!paint.length) return shape;
  const [shapeLines, paintLines] = split(
    linesOf(shape),
    linesOf(paint),
    outlineBox(paint),
  );
  const isIn = ([[ax, ay], [bx, by]]: Line, outline: Outline) =>
    isInside([(ax + bx) / 2, (ay + by) / 2], outline);

  const kept = shapeLines.filter((line) => !isIn(line, paint));
  const added =
    tool === "add"
      ? paintLines.filter((line) => !isIn(line, shape))
      : paintLines
          .filter((line) => isIn(line, shape))
          .map(([from, to]): Line => [to, from]);
  const isPaint = new Set(added.map(([from]) => String(from)));
  // Crumbs that are too small to see. What was there before always stays.
  const isCrumb = (ring: Ring) =>
    ringArea(ring) < 1 && ring.some((point) => isPaint.has(String(point)));
  return toOutline(
    toRings([...kept, ...added]).filter((ring) => !isCrumb(ring)),
  );
}

/** Every line of an outline. The inside is always on the same side of them. */
function linesOf(outline: Outline): Line[] {
  return outline.flatMap((area) =>
    area.flatMap((ring, i) => {
      const isBorder = i === 0;
      const points = signedArea(ring) > 0 === isBorder ? ring : ring.toReversed();
      return points
        .slice(1)
        .map((to, at): Line => [points[at], to])
        .filter(([a, b]) => a[0] !== b[0] || a[1] !== b[1]);
    }),
  );
}

/** Cuts both groups of lines where they cross. `box` is around the second group. */
function split(first: Line[], second: Line[], box: Box): [Line[], Line[]] {
  const cuts = new Map<Line, { at: number; point: Point }[]>();
  const cut = (line: Line, at: number, point: Point) =>
    cuts.set(line, [...(cuts.get(line) ?? []), { at, point }]);

  for (const a of first) {
    const [[ax, ay], [bx, by]] = a;
    if (
      Math.max(ax, bx) < box.x ||
      Math.max(ay, by) < box.y ||
      Math.min(ax, bx) > box.x + box.width ||
      Math.min(ay, by) > box.y + box.height
    )
      continue;
    for (const b of second) {
      const [[cx, cy], [dx, dy]] = b;
      const cross = (bx - ax) * (dy - cy) - (by - ay) * (dx - cx);
      if (!cross) continue;
      const onA = ((cx - ax) * (dy - cy) - (cy - ay) * (dx - cx)) / cross;
      const onB = ((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / cross;
      if (onA <= 0 || onA >= 1 || onB <= 0 || onB >= 1) continue;
      const point: Point = [ax + onA * (bx - ax), ay + onA * (by - ay)];
      cut(a, onA, point);
      cut(b, onB, point);
    }
  }
  const pieces = (line: Line): Line[] => {
    const stops = (cuts.get(line) ?? []).sort((a, b) => a.at - b.at);
    const points = [line[0], ...stops.map(({ point }) => point), line[1]];
    return points.slice(1).map((to, i) => [points[i], to]);
  };
  return [first.flatMap(pieces), second.flatMap(pieces)];
}

/** Ties loose lines together, end to start */
function toRings(lines: Line[]): Ring[] {
  const from = new Map<string, Line[]>();
  for (const line of lines) {
    const key = String(line[0]);
    from.set(key, [...(from.get(key) ?? []), line]);
  }
  const rings: Ring[] = [];
  for (const line of lines) {
    const ring: Ring = [];
    let next = from.get(String(line[0]))?.pop();
    while (next) {
      ring.push(next[0]);
      next = from.get(String(next[1]))?.pop();
    }
    if (ring.length > 2) rings.push([...ring, ring[0]]);
  }
  return rings;
}

/** Finds out which rings are borders, and which are the holes in them */
function toOutline(rings: Ring[]): Outline {
  const areas: Outline = rings
    .filter((ring) => signedArea(ring) > 0)
    .sort((a, b) => ringArea(a) - ringArea(b))
    .map((border) => [border]);
  for (const hole of rings.filter((ring) => signedArea(ring) < 0))
    // The smallest one around it, because an island can lie in a lake
    areas.find(([border]) => isInside(hole[0], [[border]]))?.push(hole);
  return areas;
}
