import { contours } from "d3-contour";
import type { Outline, Point } from "@/types/editorMap";
import type { WorldMap } from "@/types/worldMap";
import { simplify } from "./editor/geometry";

type Size = Pick<WorldMap, "width" | "height">;

/** How many squares wide the grid is on which distances are measured */
const COLUMNS = 900;

/**
 * Lines in the water that follow the coast, all at the same distance from it.
 * Moving the coast sideways would be simpler, but then the lines cross themselves
 * in corners and narrow bays.
 */
export function wavesOf(water: Outline, away: number, map: Size): Point[][] {
  const cell = map.width / COLUMNS;
  const rows = Math.ceil(map.height / cell);
  const far = away + cell * 3;
  const distances = new Float32Array(COLUMNS * rows).fill(far);
  const coast = water.flat().flatMap((ring) => shoreOf(ring, map));
  for (const line of coast)
    for (let i = 1; i < line.length; i++)
      measure(distances, line[i - 1], line[i], cell, far);
  leaveOutLand(distances, water, cell);

  const rings = contours()
    .size([COLUMNS, rows])
    .contour(Array.from(distances), away).coordinates.flat() as Point[][];
  return rings
    .map((ring) => ring.map(([x, y]): Point => [x * cell, y * cell]))
    .flatMap((ring) => shoreOf(ring, map))
    .filter((line) => lengthOf(line) > away * 3)
    .map((line) => simplify(line, cell * 0.12));
}

const lengthOf = (line: Point[]) =>
  line.slice(1).reduce((sum, [x, y], i) => {
    const [fromX, fromY] = line[i];
    return sum + Math.hypot(x - fromX, y - fromY);
  }, 0);

/** The same water with fewer points and soft corners, as if drawn with a pen */
export function roundCoast(water: Outline, map: Size): Outline {
  const scale = map.width / 1400;
  return water.map((area) =>
    area.map((ring) => {
      let round = simplify(ring, 0.8 * scale).slice(0, -1);
      for (const cut of [5, 1.7]) round = cutCorners(round, cut * scale, map);
      return [...round, round[0]];
    }),
  );
}

/** Replaces every corner by two softer ones. `most` is how much may be cut off. */
function cutCorners(ring: Point[], most: number, map: Size): Point[] {
  return ring.flatMap((corner, i) => {
    if (isOnEdge(corner, map)) return [corner];
    const towards = ([x, y]: Point): Point => {
      const [dx, dy] = [x - corner[0], y - corner[1]];
      const part = Math.min(0.3, most / (Math.hypot(dx, dy) || 1));
      return [corner[0] + dx * part, corner[1] + dy * part];
    };
    return [towards(ring.at(i - 1)!), towards(ring[(i + 1) % ring.length])];
  });
}

/** Notes how far each square near a piece of coast is from it */
function measure(
  distances: Float32Array,
  [ax, ay]: Point,
  [bx, by]: Point,
  cell: number,
  far: number,
) {
  const rows = distances.length / COLUMNS;
  const [dx, dy] = [bx - ax, by - ay];
  const length = dx * dx + dy * dy || 1;
  const first = (v: number) => Math.max(0, Math.floor((v - far) / cell));
  const last = (v: number, count: number) =>
    Math.min(count - 1, Math.ceil((v + far) / cell));
  for (let row = first(Math.min(ay, by)); row <= last(Math.max(ay, by), rows); row++)
    for (
      let column = first(Math.min(ax, bx));
      column <= last(Math.max(ax, bx), COLUMNS);
      column++
    ) {
      const [x, y] = [(column + 0.5) * cell - ax, (row + 0.5) * cell - ay];
      const along = Math.max(0, Math.min(1, (x * dx + y * dy) / length));
      const distance = Math.hypot(x - along * dx, y - along * dy);
      const i = row * COLUMNS + column;
      if (distance < distances[i]) distances[i] = distance;
    }
}

/** Land counts as distance 0, so no line is drawn there */
function leaveOutLand(distances: Float32Array, water: Outline, cell: number) {
  const rings = water.flat();
  for (let row = 0; row < distances.length / COLUMNS; row++) {
    const y = (row + 0.5) * cell;
    // Going from left to right, every border switches between land and water
    const borders = rings
      .flatMap((ring) =>
        ring.slice(1).flatMap(([bx, by], i) => {
          const [ax, ay] = ring[i];
          return ay > y === by > y ? [] : [ax + ((bx - ax) * (y - ay)) / (by - ay)];
        }),
      )
      .sort((a, b) => a - b);
    let passed = 0;
    for (let column = 0; column < COLUMNS; column++) {
      while (borders[passed] <= (column + 0.5) * cell) passed++;
      if (passed % 2 === 0) distances[row * COLUMNS + column] = 0;
    }
  }
}

const isOnEdge = ([x, y]: Point, { width, height }: Size) => {
  const near = Math.max(width, height) * 0.006;
  return x < near || y < near || x > width - near || y > height - near;
};

/** The coast of a water shape: its border, without the parts along the edge of the picture. */
export function shoreOf(ring: Point[], map: Size): Point[][] {
  const pieces: Point[][] = [];
  let piece: Point[] = [];
  for (const point of ring) {
    if (!isOnEdge(point, map)) {
      piece.push(point);
      continue;
    }
    // The line still has to reach the edge
    if (piece.some((p) => !isOnEdge(p, map))) pieces.push([...piece, point]);
    piece = [point];
  }
  if (piece.length > 1) pieces.push(piece);
  return pieces;
}
