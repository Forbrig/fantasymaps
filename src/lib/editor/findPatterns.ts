import type { ShapeKind } from "@/types/editorMap";

/**
 * Finds forests, mountains and lakes in an ink drawing by their pattern:
 *   forest = many small closed cells, mountains = ink with solid shading,
 *   water = ink made only of thin lines.
 * No AI needed. The sizes below fit a picture of about 1400 pixels wide.
 */

/** 1 where something is, 0 where it isn't */
export type Mask = Uint8Array;

export interface FoundArea {
  kind: ShapeKind;
  isSea?: boolean;
  /** Soft-edged picture of the area: above 0 is inside */
  values: Float32Array;
  width: number;
  height: number;
  x: number;
  y: number;
  /** Number of pixels */
  size: number;
}

interface Part {
  pixels: number[];
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export class PatternFinder {
  /** Where the thin lines are, such as coasts and rivers */
  readonly lines: Mask;
  private readonly ink: Mask;
  private readonly forest: Mask;
  private readonly mountains: Mask;

  /** `pixels` are the red, green, blue and alpha of every pixel */
  constructor(
    pixels: Uint8ClampedArray,
    readonly width: number,
    readonly height: number,
  ) {
    const grey = new Float32Array(width * height);
    for (let i = 0; i < grey.length; i++)
      grey[i] =
        0.299 * pixels[i * 4] +
        0.587 * pixels[i * 4 + 1] +
        0.114 * pixels[i * 4 + 2];

    const paper = this.blur(grey, 25);
    this.ink = Uint8Array.from(grey, (g, i) => (paper[i] - g > 38 ? 1 : 0));
    const density = this.blur(this.ink, 5);
    const solid = this.blur(this.shrink(this.ink, 1), 5);

    const isDense = this.blur(this.cells(), 9);
    this.forest = this.open(
      this.close(Uint8Array.from(isDense, (v) => (v > 0.0085 ? 1 : 0)), 4),
      5,
    );
    const inky = this.close(
      Uint8Array.from(density, (v) => (v > 0.3 ? 1 : 0)),
      4,
    );
    this.mountains = this.open(
      this.close(
        inky.map((v, i) =>
          v && !this.forest[i] && solid[i] / (density[i] + 0.001) > 0.07 ? 1 : 0,
        ),
        5,
      ),
      3,
    );
    this.lines = inky.map((v, i) =>
      v && !this.forest[i] && !this.mountains[i] ? 1 : 0,
    );
  }

  /** The clear areas. `done` is where shapes already are, `sea` the open sea if it is known. */
  find(done: Mask, sea: Mask | null): FoundArea[] {
    const taken = this.grow(done, 2);
    const free = (mask: Mask) => mask.map((v, i) => (v && !taken[i] ? 1 : 0));
    const water = this.findWater(taken, sea);
    // Close to the sea, dense ink is the coast and not a forest or mountain
    const coast = water.sea && this.grow(water.sea, 9);
    const isCoast = ({ pixels }: Part) =>
      !!coast &&
      pixels.reduce((sum, i) => sum + coast[i], 0) > pixels.length * 0.35;
    const areas = (mask: Mask, kind: ShapeKind, smallest: number) =>
      this.parts(free(mask))
        .filter((part) => part.pixels.length >= smallest && !isCoast(part))
        .map((part) => this.cut(part, kind));

    return [
      ...areas(this.forest, "forest", 350),
      ...areas(this.open(free(this.mountains), 3), "mountains", 330),
      ...water.areas,
    ].sort((a, b) => b.size - a.size);
  }

  /**
   * Later tries, meant for a sharper picture: only what is still empty.
   *   2 = the same patterns, but smaller
   *   3 = any other marks standing close together, such as a marsh
   */
  findRest(done: Mask, sea: Mask | null, attempt: 2 | 3): FoundArea[] {
    const near = this.grow(done, 14);
    const coast = sea && this.grow(sea, 40);
    const free = (mask: Mask) =>
      mask.map((v, i) => (v && !near[i] && !coast?.[i] ? 1 : 0));

    if (attempt === 2)
      return (
        [
          [this.forest, "forest"],
          [this.mountains, "mountains"],
        ] as const
      )
        .flatMap(([mask, kind]) =>
          this.parts(this.open(free(mask), 6))
            .filter((part) => part.pixels.length > 380)
            .map((part) => this.cut(part, kind)),
        )
        .sort((a, b) => b.size - a.size);

    const marks = Uint8Array.from(this.blur(this.ink, 11), (v) =>
      v > 0.13 ? 1 : 0,
    );
    return this.parts(this.open(this.close(free(marks), 9), 11))
      .filter((part) => part.pixels.length > 1200)
      .map((part) => this.cut(part, this.mostly(part)))
      .sort((a, b) => b.size - a.size);
  }

  /**
   * Long thin lines, such as rivers, roads and walls. `done` is where shapes and
   * names are, and `sea` is all water on the map.
   */
  findLines(done: Mask, sea: Mask): FoundArea[] {
    const near = this.grow(done, 4);
    const coast = this.grow(sea, 16);
    const { width, height } = this;
    const free = this.ink.map((v, i) => {
      const x = i % width;
      const isEdge = x < 8 || x > width - 9 || i < width * 8 || i > width * (height - 8);
      return v && !near[i] && !coast[i] && !isEdge ? 1 : 0;
    });
    return this.parts(free, true)
      .filter(({ pixels, left, right, top, bottom }) => {
        const length = Math.hypot(right - left, bottom - top);
        return length > 45 && pixels.length < length * 16;
      })
      .map((part) => this.cut(part, "region", 1));
  }

  /** Points in quiet places, where the open sea could be */
  quietPoints(): [number, number][] {
    const { width, height } = this;
    const density = this.blur(this.ink, 14);
    const points: [number, number][] = [];
    for (let y = height / 12; y < height; y += height / 6)
      for (let x = width / 16; x < width; x += width / 8)
        if (density[Math.floor(y) * width + Math.floor(x)] < 0.012)
          points.push([x, y]);
    return points;
  }

  private mostly({ pixels }: Part): ShapeKind {
    const share = (mask: Mask) =>
      pixels.reduce((sum, i) => sum + mask[i], 0) / pixels.length;
    if (share(this.forest) > 0.3) return "forest";
    return share(this.mountains) > 0.3 ? "mountains" : "region";
  }

  /** Lines that touch the sea belong to it. Other closed groups of lines are lakes. */
  private findWater(
    taken: Mask,
    sea: Mask | null,
  ): { areas: FoundArea[]; sea: Mask | null } {
    const shore = sea && this.addCoastLines(sea);
    const coast = shore && this.grow(shore, 6);
    const isFree = ({ pixels }: Part) =>
      pixels.reduce((sum, i) => sum + taken[i], 0) < pixels.length * 0.3;
    const lakes: FoundArea[] = [];

    for (const { pixels } of this.parts(this.lines, true)) {
      if (pixels.length < 900 || (shore && pixels.some((i) => shore[i])))
        continue;
      const mask = new Uint8Array(this.ink.length);
      for (const i of pixels) mask[i] = 1;
      for (const lake of this.parts(
        this.open(this.fillHoles(this.close(mask, 5)), 6),
      )) {
        const room = (lake.right - lake.left) * (lake.bottom - lake.top);
        const touchesSea = coast && lake.pixels.some((i) => coast[i]);
        if (
          lake.pixels.length > Math.max(1200, 0.35 * room) &&
          !touchesSea &&
          isFree(lake)
        )
          lakes.push(this.cut(lake, "water"));
      }
    }

    if (!shore) return { areas: lakes, sea: null };
    // Every sea is big. Islands stay holes in it.
    const water = this.open(this.fillHoles(this.close(shore, 6), 260), 3);
    const seas = this.parts(water)
      .filter((part) => part.pixels.length > this.ink.length * 0.02)
      .filter(isFree)
      .map((part) => ({ ...this.cut(part, "water"), isSea: true }));
    return { areas: [...lakes, ...seas], sea: water };
  }

  /** Old maps draw several lines along the coast. Each one touches the one before it. */
  private addCoastLines(sea: Mask): Mask {
    const water = Uint8Array.from(sea);
    const thin = this.ink.map((v, i) =>
      (v && !this.forest[i] && !this.mountains[i]) || this.lines[i] ? 1 : 0,
    );
    let lines = this.parts(thin, true).filter(
      ({ left, right, top, bottom }) =>
        Math.hypot(right - left, bottom - top) > 25,
    );
    for (let round = 0; round < 6; round++) {
      const near = this.grow(water, 8);
      const touches = ({ pixels }: Part) => pixels.some((i) => near[i]);
      const found = lines.filter(touches);
      if (!found.length) break;
      for (const { pixels } of found) for (const i of pixels) water[i] = 1;
      lines = lines.filter((part) => !found.includes(part));
    }
    return water;
  }

  /** Marks the middle of every small closed cell, such as a drawn tree */
  private cells(): Float32Array {
    const marks = new Float32Array(this.ink.length);
    for (const part of this.parts(this.ink.map((v) => 1 - v))) {
      const width = part.right - part.left + 1;
      const height = part.bottom - part.top + 1;
      const [short, long] = [Math.min(width, height), Math.max(width, height)];
      const size = part.pixels.length;
      if (size < 5 || size > 90 || long > 16 || long > 2.8 * short) continue;
      const x = Math.round((part.left + part.right) / 2);
      const y = Math.round((part.top + part.bottom) / 2);
      marks[y * this.width + x] = 1;
    }
    return marks;
  }

  /** Close to a Gaussian blur, made of three quick box blurs */
  private blur(source: ArrayLike<number>, sigma: number): Float32Array {
    const { width, height } = this;
    const a = Float32Array.from(source);
    const b = new Float32Array(a.length);
    const r = Math.max(
      1,
      Math.round((Math.sqrt(4 * sigma * sigma + 1) - 1) / 2),
    );
    const n = 2 * r + 1;
    for (let round = 0; round < 3; round++) {
      for (let y = 0; y < height; y++) {
        const row = y * width;
        let sum = 0;
        for (let x = -r; x <= r; x++)
          sum += a[row + Math.max(0, Math.min(width - 1, x))];
        for (let x = 0; x < width; x++) {
          b[row + x] = sum / n;
          sum +=
            a[row + Math.min(width - 1, x + r + 1)] - a[row + Math.max(0, x - r)];
        }
      }
      for (let x = 0; x < width; x++) {
        let sum = 0;
        for (let y = -r; y <= r; y++)
          sum += b[Math.max(0, Math.min(height - 1, y)) * width + x];
        for (let y = 0; y < height; y++) {
          a[y * width + x] = sum / n;
          sum +=
            b[Math.min(height - 1, y + r + 1) * width + x] -
            b[Math.max(0, y - r) * width + x];
        }
      }
    }
    return a;
  }

  /** How many pixels are set in the square around each pixel */
  private countNear(mask: Mask, r: number): Int32Array {
    const { width, height } = this;
    const rows = new Int32Array(mask.length);
    const counts = new Int32Array(mask.length);
    for (let y = 0; y < height; y++) {
      const row = y * width;
      let sum = 0;
      for (let x = 0; x <= r; x++) sum += mask[row + x];
      for (let x = 0; x < width; x++) {
        rows[row + x] = sum;
        if (x + r + 1 < width) sum += mask[row + x + r + 1];
        if (x - r >= 0) sum -= mask[row + x - r];
      }
    }
    for (let x = 0; x < width; x++) {
      let sum = 0;
      for (let y = 0; y <= r; y++) sum += rows[y * width + x];
      for (let y = 0; y < height; y++) {
        counts[y * width + x] = sum;
        if (y + r + 1 < height) sum += rows[(y + r + 1) * width + x];
        if (y - r >= 0) sum -= rows[(y - r) * width + x];
      }
    }
    return counts;
  }

  private grow = (mask: Mask, r: number): Mask =>
    Uint8Array.from(this.countNear(mask, r), (n) => (n > 0 ? 1 : 0));

  private shrink = (mask: Mask, r: number): Mask =>
    Uint8Array.from(
      this.countNear(
        mask.map((v) => 1 - v),
        r,
      ),
      (n) => (n > 0 ? 0 : 1),
    );

  /** Fills small gaps */
  private close = (mask: Mask, r: number) => this.shrink(this.grow(mask, r), r);
  /** Removes thin and small bits */
  private open = (mask: Mask, r: number) => this.grow(this.shrink(mask, r), r);

  private fillHoles(mask: Mask, biggest = Infinity): Mask {
    const filled = Uint8Array.from(mask);
    for (const hole of this.parts(mask.map((v) => 1 - v)))
      if (
        hole.pixels.length <= biggest &&
        hole.left > 0 &&
        hole.top > 0 &&
        hole.right < this.width - 1 &&
        hole.bottom < this.height - 1
      )
        for (const i of hole.pixels) filled[i] = 1;
    return filled;
  }

  /** Splits a mask into connected areas. `diagonal` also connects corners. */
  private parts(mask: Mask, diagonal = false): Part[] {
    const { width, height } = this;
    const seen = new Uint8Array(mask.length);
    const found: Part[] = [];
    const stack: number[] = [];
    for (let start = 0; start < mask.length; start++) {
      if (!mask[start] || seen[start]) continue;
      const part: Part = {
        pixels: [],
        left: width,
        top: height,
        right: 0,
        bottom: 0,
      };
      seen[start] = 1;
      stack.push(start);
      while (stack.length) {
        const i = stack.pop()!;
        const x = i % width;
        const y = (i - x) / width;
        part.pixels.push(i);
        part.left = Math.min(part.left, x);
        part.right = Math.max(part.right, x);
        part.top = Math.min(part.top, y);
        part.bottom = Math.max(part.bottom, y);
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            if (!diagonal && dx && dy) continue;
            const [nx, ny] = [x + dx, y + dy];
            const next = ny * width + nx;
            if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
            if (!mask[next] || seen[next]) continue;
            seen[next] = 1;
            stack.push(next);
          }
      }
      found.push(part);
    }
    return found;
  }

  /** One area as a small soft-edged picture, ready to be traced */
  private cut(part: Part, kind: ShapeKind, soften = 2): FoundArea {
    const pad = 6;
    const x0 = part.left - pad;
    const y0 = part.top - pad;
    const width = part.right - part.left + 1 + pad * 2;
    const height = part.bottom - part.top + 1 + pad * 2;
    const mask = new Uint8Array(width * height);
    for (const i of part.pixels) {
      const x = i % this.width;
      mask[((i - x) / this.width - y0) * width + x - x0] = 1;
    }
    const values = new Float32Array(width * height);
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) {
        let sum = 0;
        let count = 0;
        for (let ny = Math.max(0, y - soften); ny <= Math.min(height - 1, y + soften); ny++)
          for (let nx = Math.max(0, x - soften); nx <= Math.min(width - 1, x + soften); nx++) {
            sum += mask[ny * width + nx];
            count++;
          }
        values[y * width + x] = sum / count - 0.5;
      }
    return { kind, values, width, height, x: x0, y: y0, size: part.pixels.length };
  }
}
