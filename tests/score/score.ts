import type { Outline, Ring, ShapeKind } from "@/types/editorMap";
import { type Mask, maskOf } from "./raster";

/** What is really on a picture, marked by hand. Only for scoring, never for making a map. */
export interface Answer {
  width: number;
  height: number;
  water: Ring[];
  /** Islands and other land inside the water */
  land: Ring[];
  mountains: Ring[];
  forest: Ring[];
}

export const KINDS = ["water", "islands", "mountains", "forest"] as const;
export type Kind = (typeof KINDS)[number];

/** Everything goes from 0 to 100 */
export interface Part {
  /** How much of what is on the picture was traced */
  found: number;
  /** How much of what was traced is on the picture */
  right: number;
  /** Both together. It is only high when both are high. */
  score: number;
  /**
   * How much of each place came out as one piece. A road through a forest hardly
   * takes any of it away, but does cut it in two. Not part of the score.
   */
  whole: number;
}

/** The middle of something, in picture pixels */
export interface Spot {
  kind: Kind;
  x: number;
  y: number;
}

export interface Score {
  total: number;
  /** null when the picture has nothing of this kind */
  parts: Record<Kind, Part | null>;
  missing: Spot[];
  madeUp: Spot[];
}

interface Grid {
  width: number;
  height: number;
}

const GRID_WIDTH = 1400;
/** An edge may be this many cells off. The marks are not exact to the pixel either. */
const SLACK = 6;
/** Bigger pieces of land are the mainland */
const LARGEST_ISLAND = 0.03;
/** Anything with fewer cells is a sliver, not a real piece */
const SMALLEST = 20;
/** How much each kind counts in the total. Islands are part of the water. */
const WEIGHTS: Record<Kind, number> = {
  water: 1,
  islands: 0.5,
  mountains: 1,
  forest: 1,
};
/** Below this share, something counts as missing or made up */
const HARDLY = 0.25;

/** Compares the shapes of a traced map with what is really on its picture. */
export function scoreMap(
  shapes: { kind: ShapeKind; outline: Outline }[],
  answer: Answer,
): Score {
  const grid = {
    width: GRID_WIDTH,
    height: Math.round((answer.height * GRID_WIDTH) / answer.width),
  };
  const paint = (outlines: Outline[]) => maskOf(outlines, answer, grid);
  const marked = (rings: Ring[]) => paint(rings.map((ring) => [[ring]]));
  const traced = (kind: ShapeKind) =>
    paint(shapes.filter((s) => s.kind === kind).map((s) => s.outline));

  const land = marked(answer.land);
  const water = marked(answer.water).map((v, i) => v & (1 - land[i]));
  const tracedWater = traced("water");
  const masks: Record<Kind, [there: Mask, drawn: Mask]> = {
    water: [water, tracedWater],
    islands: [islandsIn(water, grid), islandsIn(tracedWater, grid)],
    mountains: [marked(answer.mountains), traced("mountains")],
    forest: [marked(answer.forest), traced("forest")],
  };

  const score = { missing: [], madeUp: [] } as unknown as Score;
  score.parts = {} as Score["parts"];
  const cell = answer.width / grid.width;
  for (const kind of KINDS) {
    const [there, drawn] = masks[kind];
    const spot = ({ x, y }: Piece): Spot => ({
      kind,
      x: Math.round(x * cell),
      y: Math.round(y * cell),
    });
    const found = compare(there, drawn, grid);
    const right = compare(drawn, there, grid);
    score.missing.push(...found.hardly.map(spot));
    score.madeUp.push(...right.hardly.map(spot));
    score.parts[kind] =
      found.share === null && right.share === null
        ? null
        : {
            ...toPart(found.share ?? 0, right.share ?? 0),
            whole: Math.round(wholeness(there, drawn, grid) * 100),
          };
  }
  let sum = 0;
  let weights = 0;
  for (const kind of KINDS) {
    const part = score.parts[kind];
    if (!part) continue;
    sum += part.score * WEIGHTS[kind];
    weights += WEIGHTS[kind];
  }
  score.total = weights ? Math.round(sum / weights) : 0;
  return score;
}

const toPart = (found: number, right: number) => ({
  found: Math.round(found * 100),
  right: Math.round(right * 100),
  score: Math.round(found + right && (200 * found * right) / (found + right)),
});

/** How much of `mask` is also in `other`, piece by piece. */
function compare(mask: Mask, other: Mask, grid: Grid) {
  const near = grow(other, grid);
  let sum = 0;
  let weights = 0;
  const hardly: Piece[] = [];
  for (const piece of piecesOf(mask, grid)) {
    const share =
      piece.cells.reduce((n, at) => n + near[at], 0) / piece.cells.length;
    // Big pieces count more, but a small lake still matters next to the sea
    const weight = Math.sqrt(piece.cells.length);
    sum += share * weight;
    weights += weight;
    if (share < HARDLY) hardly.push(piece);
  }
  return { share: weights ? sum / weights : null, hardly };
}

/** For every place that was found: how much of that is in its biggest piece */
function wholeness(there: Mask, drawn: Mask, grid: Grid): number {
  const pieceAt = new Int32Array(drawn.length);
  piecesOf(drawn, grid).forEach(({ cells }, i) => {
    for (const at of cells) pieceAt[at] = i + 1;
  });
  let sum = 0;
  let weights = 0;
  for (const { cells } of piecesOf(there, grid)) {
    const sizes = new Map<number, number>();
    for (const at of cells)
      if (pieceAt[at]) sizes.set(pieceAt[at], (sizes.get(pieceAt[at]) ?? 0) + 1);
    if (!sizes.size) continue;
    const all = [...sizes.values()];
    const weight = Math.sqrt(cells.length);
    sum += (Math.max(...all) / all.reduce((a, b) => a + b)) * weight;
    weights += weight;
  }
  return weights ? sum / weights : 0;
}

/** Small pieces of land with water all around */
function islandsIn(water: Mask, grid: Grid): Mask {
  const islands = new Uint8Array(water.length);
  if (!water.includes(1)) return islands;
  const land = water.map((v) => 1 - v);
  for (const { cells } of piecesOf(land, grid))
    if (
      cells.length < land.length * LARGEST_ISLAND &&
      !cells.some((at) => isOnEdge(at, grid))
    )
      for (const at of cells) islands[at] = 1;
  return islands;
}

const isOnEdge = (at: number, { width, height }: Grid) => {
  const x = at % width;
  const y = (at - x) / width;
  return !x || !y || x === width - 1 || y === height - 1;
};

interface Piece {
  cells: number[];
  /** The middle */
  x: number;
  y: number;
}

/** The separate pieces of a mask, the biggest one first. Slivers are left out. */
function piecesOf(mask: Mask, { width }: Grid): Piece[] {
  const left = mask.slice();
  const pieces: Piece[] = [];
  for (let start = 0; start < left.length; start++) {
    if (!left[start]) continue;
    const cells = [start];
    left[start] = 0;
    let [x, y] = [0, 0];
    // The list grows while it is read
    for (let i = 0; i < cells.length; i++) {
      const at = cells[i];
      const column = at % width;
      x += column + 0.5;
      y += (at - column) / width + 0.5;
      for (const next of [
        column ? at - 1 : -1,
        column < width - 1 ? at + 1 : -1,
        at - width,
        at + width,
      ])
        if (left[next]) {
          left[next] = 0;
          cells.push(next);
        }
    }
    if (cells.length >= SMALLEST)
      pieces.push({ cells, x: x / cells.length, y: y / cells.length });
  }
  return pieces.sort((a, b) => b.cells.length - a.cells.length);
}

/** Makes everything a little bigger, first sideways and then up and down */
function grow(mask: Mask, { width, height }: Grid): Mask {
  const wide = new Uint8Array(mask.length);
  const grown = new Uint8Array(mask.length);
  for (let i = 0; i < mask.length; i++)
    if (mask[i]) {
      const x = i % width;
      wide.fill(1, i - Math.min(SLACK, x), i + Math.min(SLACK, width - 1 - x) + 1);
    }
  for (let i = 0; i < mask.length; i++)
    if (wide[i])
      for (let by = -SLACK; by <= SLACK; by++) {
        const at = i + by * width;
        if (at >= 0 && at < width * height) grown[at] = 1;
      }
  return grown;
}
