import type { ShapeKind } from "@/types/editorMap";

/** 1 where something is, 0 where it isn't */
export type Mask = Uint8Array;

export interface FoundArea {
  kind: ShapeKind;
  isSea?: boolean;
  /** Its edge is already as good as it gets */
  isExact?: boolean;
  /** Something of another kind can be in the same place */
  canOverlap?: boolean;
  /** Soft-edged picture of the area: above 0 is inside */
  values: Float32Array;
  width: number;
  height: number;
  x: number;
  y: number;
  /** Number of pixels */
  size: number;
}

export interface Part {
  pixels: number[];
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** What the finders share: working with masks of one picture. */
export class MaskTools {
  constructor(
    readonly width: number,
    readonly height: number,
  ) {}

  /** How much of an area is in a mask, from 0 to 1 */
  protected share = ({ pixels }: Part, mask: Mask) =>
    pixels.reduce((sum, i) => sum + mask[i], 0) / pixels.length;

  /** Close to a Gaussian blur, made of three quick box blurs */
  protected blur(source: ArrayLike<number>, sigma: number): Float32Array {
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
  protected countNear(mask: Mask, r: number): Int32Array {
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

  protected grow = (mask: Mask, r: number): Mask =>
    Uint8Array.from(this.countNear(mask, r), (n) => (n > 0 ? 1 : 0));

  protected shrink = (mask: Mask, r: number): Mask =>
    Uint8Array.from(
      this.countNear(
        mask.map((v) => 1 - v),
        r,
      ),
      (n) => (n > 0 ? 0 : 1),
    );

  /** Fills small gaps */
  protected close = (mask: Mask, r: number) => this.shrink(this.grow(mask, r), r);
  /** Removes thin and small bits */
  protected open = (mask: Mask, r: number) => this.grow(this.shrink(mask, r), r);

  protected fillHoles(mask: Mask, biggest = Infinity): Mask {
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
  protected parts(mask: Mask, diagonal = false): Part[] {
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
  protected cut(part: Part, kind: ShapeKind, soften = 2): FoundArea {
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
