import { contours } from "d3-contour";
import type { Outline, Point } from "@/types/editorMap";
import type { WorldMap } from "@/types/worldMap";
import { outlineBox, simplify } from "./editor/geometry";

type Size = Pick<WorldMap, "width" | "height">;

/** How many squares wide the grid is on which distances are measured */
const COLUMNS = 900;

/** The part of the map around one water shape. All its numbers are in squares. */
interface Grid {
  distances: number[];
  left: number;
  top: number;
  columns: number;
  rows: number;
  /** How big a square is on the map */
  cell: number;
}

/**
 * Lines in the water that follow the coast, one group for every distance in `aways`.
 * Moving the coast sideways would be simpler, but then the lines cross themselves
 * in corners and narrow bays.
 */
export function wavesOf(water: Outline, aways: number[], map: Size): Point[][][] {
  const cell = map.width / COLUMNS;
  const far = Math.max(...aways) + cell * 3;
  const grid = gridAround(water, map, cell, far);
  const coast = water.flat().flatMap((ring) => shoreOf(ring, map));
  for (const line of coast)
    for (let i = 1; i < line.length; i++)
      measure(grid, line[i - 1], line[i], far);
  leaveOutLand(grid, water);

  const { distances, left, top, columns, rows } = grid;
  const contour = contours().size([columns, rows]);
  return aways.map((away) =>
    (contour.contour(distances, away).coordinates.flat() as Point[][])
      .map((ring) =>
        ring.map(([x, y]): Point => [(x + left) * cell, (y + top) * cell]),
      )
      .flatMap((ring) => shoreOf(ring, map))
      .filter((line) => lengthOf(line) > away * 3)
      .map((line) => simplify(line, cell * 0.12)),
  );
}

/** Only as big as the water, so a small lake is quick */
function gridAround(water: Outline, map: Size, cell: number, far: number): Grid {
  const { x, y, width, height } = outlineBox(water);
  const left = Math.max(0, Math.floor(x / cell) - 1);
  const top = Math.max(0, Math.floor(y / cell) - 1);
  const right = Math.min(COLUMNS, Math.ceil((x + width) / cell) + 1);
  const bottom = Math.min(
    Math.ceil(map.height / cell),
    Math.ceil((y + height) / cell) + 1,
  );
  const [columns, rows] = [right - left, bottom - top];
  const distances = new Array<number>(columns * rows).fill(far);
  return { distances, left, top, columns, rows, cell };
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
function measure(grid: Grid, [ax, ay]: Point, [bx, by]: Point, far: number) {
  const { distances, left, top, columns, rows, cell } = grid;
  const [dx, dy] = [bx - ax, by - ay];
  const length = dx * dx + dy * dy || 1;
  const first = (v: number, start: number) =>
    Math.max(0, Math.floor((v - far) / cell) - start);
  const last = (v: number, start: number, count: number) =>
    Math.min(count - 1, Math.ceil((v + far) / cell) - start);
  const [fromRow, toRow] = [first(Math.min(ay, by), top), last(Math.max(ay, by), top, rows)];
  const fromColumn = first(Math.min(ax, bx), left);
  const toColumn = last(Math.max(ax, bx), left, columns);
  for (let row = fromRow; row <= toRow; row++)
    for (let column = fromColumn; column <= toColumn; column++) {
      const x = (column + left + 0.5) * cell - ax;
      const y = (row + top + 0.5) * cell - ay;
      const along = Math.max(0, Math.min(1, (x * dx + y * dy) / length));
      const distance = Math.hypot(x - along * dx, y - along * dy);
      const i = row * columns + column;
      if (distance < distances[i]) distances[i] = distance;
    }
}

/** Land counts as distance 0, so no line is drawn there */
function leaveOutLand(grid: Grid, water: Outline) {
  const { distances, left, top, columns, rows, cell } = grid;
  const middle = (row: number) => (row + top + 0.5) * cell;
  // Where the borders cross the middle of each row
  const borders = Array.from({ length: rows }, (): number[] => []);
  for (const ring of water.flat())
    for (let i = 1; i < ring.length; i++) {
      const [[ax, ay], [bx, by]] = [ring[i - 1], ring[i]];
      const [low, high] = [Math.min(ay, by), Math.max(ay, by)];
      let row = Math.max(0, Math.floor(low / cell - 0.5) - top);
      for (; row < rows && middle(row) < high; row++) {
        const y = middle(row);
        if (y >= low) borders[row].push(ax + ((bx - ax) * (y - ay)) / (by - ay));
      }
    }
  borders.forEach((crossings, row) => {
    crossings.sort((a, b) => a - b);
    // Going from left to right, every border switches between land and water
    let passed = 0;
    for (let column = 0; column < columns; column++) {
      while (crossings[passed] <= (column + left + 0.5) * cell) passed++;
      if (passed % 2 === 0) distances[row * columns + column] = 0;
    }
  });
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
