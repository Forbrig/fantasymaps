/**
 * The AI model DINOv3 looks at a picture in patches of 16 x 16 pixels, and
 * describes each one with a list of values. What was learned from marked maps
 * says which values belong to mountains, and which to a forest.
 */
type Size = { width: number; height: number };

const PATCH = 16;
/** How many values the model gives for every patch */
export const VALUES = 384;
/** The model gets square tiles, and they overlap */
export const TILE = 768;
const STEP = 512;
/** The values were made this long before learning */
const LENGTH = 20;

export interface Patches {
  /** All values of the first patch, then of the one to its right, and so on */
  values: Float32Array;
  columns: number;
  rows: number;
}

/** The size at which a whole number of patches fits, with the longest side about this long */
export function sizeFor({ width, height }: Size, longest: number): Size {
  const scale = longest / Math.max(width, height);
  const fit = (side: number) => Math.max(1, Math.round((side * scale) / PATCH)) * PATCH;
  return { width: fit(width), height: fit(height) };
}

/** Where the tiles start along one side */
export function tileStarts(side: number): number[] {
  const starts: number[] = [];
  for (let at = 0; at < side - TILE; at += STEP) starts.push(at);
  return [...starts, Math.max(0, side - TILE)];
}

/** Collects the patches of all tiles. Where tiles overlap, the one that saw more around it counts. */
export class PatchSheet implements Patches {
  readonly values: Float32Array;
  readonly columns: number;
  readonly rows: number;
  /** How far each patch was from the edge of its tile */
  private readonly room: Float32Array;

  constructor({ width, height }: Size) {
    this.columns = width / PATCH;
    this.rows = height / PATCH;
    this.values = new Float32Array(this.columns * this.rows * VALUES);
    this.room = new Float32Array(this.columns * this.rows).fill(-1);
  }

  /** `x`, `y` and the size of the tile are in pixels. Its patches are the last in `seen`. */
  add(seen: Float32Array, x: number, y: number, { width, height }: Size) {
    const [columns, rows] = [width / PATCH, height / PATCH];
    const start = seen.length - columns * rows * VALUES;
    for (let row = 0; row < rows; row++)
      for (let column = 0; column < columns; column++) {
        const at = (row + y / PATCH) * this.columns + column + x / PATCH;
        const room = Math.min(column, row, columns - 1 - column, rows - 1 - row);
        if (room <= this.room[at]) continue;
        this.room[at] = room;
        const from = start + (row * columns + column) * VALUES;
        this.values.set(seen.subarray(from, from + VALUES), at * VALUES);
      }
  }
}

/**
 * How likely each kind is in every patch, from 0 to 1. `learned` has a weight
 * for every value of a patch, then for the average of the patches around it,
 * and then one number to add. That repeats for every kind.
 */
export function howLikely(
  { values, columns, rows }: Patches,
  learned: Float32Array,
): Float32Array[] {
  const count = columns * rows;
  const even = new Float32Array(values.length);
  for (let start = 0; start < values.length; start += VALUES) {
    let sum = 0;
    for (let i = start; i < start + VALUES; i++) sum += values[i] ** 2;
    const scale = sum ? LENGTH / Math.sqrt(sum) : 0;
    for (let i = start; i < start + VALUES; i++) even[i] = values[i] * scale;
  }
  /** The weights times the values of every patch */
  const total = (weights: Float32Array) =>
    Float32Array.from({ length: count }, (_, patch) => {
      let sum = 0;
      for (let i = 0; i < VALUES; i++) sum += even[patch * VALUES + i] * weights[i];
      return sum;
    });
  const inside = (at: number, size: number) => Math.max(0, Math.min(size - 1, at));

  const size = 2 * VALUES + 1;
  return Array.from({ length: learned.length / size }, (_, kind) => {
    const weights = learned.subarray(kind * size, (kind + 1) * size);
    const own = total(weights.subarray(0, VALUES));
    const near = total(weights.subarray(VALUES, 2 * VALUES));
    return own.map((sum, patch) => {
      const x = patch % columns;
      const y = (patch - x) / columns;
      let around = 0;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++)
          around += near[inside(y + dy, rows) * columns + inside(x + dx, columns)];
      return 1 / (1 + Math.exp(-(sum + around / 9 + weights[2 * VALUES])));
    });
  });
}

/** Makes a small picture bigger, with soft steps between its values */
export function enlarge(values: Float32Array, from: Size, to: Size): Float32Array {
  const spots = (size: number, small: number) =>
    Array.from({ length: size }, (_, i) => {
      const at = Math.max(0, Math.min(small - 1, ((i + 0.5) * small) / size - 0.5));
      const first = Math.floor(at);
      return { first, next: Math.min(small - 1, first + 1), part: at - first };
    });
  const columns = spots(to.width, from.width);
  const big = new Float32Array(to.width * to.height);
  spots(to.height, from.height).forEach((row, y) =>
    columns.forEach(({ first, next, part }, x) => {
      const mix = (line: number) => {
        const start = line * from.width;
        return values[start + first] * (1 - part) + values[start + next] * part;
      };
      big[y * to.width + x] = mix(row.first) * (1 - row.part) + mix(row.next) * row.part;
    }),
  );
  return big;
}
