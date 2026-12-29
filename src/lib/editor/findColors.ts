import { type FoundArea, type Mask, MaskTools } from "./maskTools";

/**
 * Finds water, forests and mountains on a painted map by their color:
 *   water = blue, forest = green, mountains = land with soft shading.
 * No AI needed. The sizes below fit a picture of about 1400 pixels wide.
 */
export class ColorFinder extends MaskTools {
  /** Whether the sea is painted blue. An ink drawing has no blue at all. */
  readonly isPainted: boolean;
  private readonly blue: Mask;

  /** `pixels` are the red, green, blue and alpha of every pixel */
  constructor(
    private readonly pixels: Uint8ClampedArray,
    width: number,
    height: number,
  ) {
    super(width, height);
    this.blue = this.where((r, g, b) => b - r > 25 && b - g > 5 && g - r > 5);
    const share = this.blue.reduce((sum, v) => sum + v, 0) / this.blue.length;
    // Blue all over is only the paper
    this.isPainted = share > 0.05 && share < 0.95;
  }

  /** `done` is where shapes already are, `names` where letters were wiped */
  find(done: Mask, names?: Mask | null): FoundArea[] {
    const taken = this.grow(done, 2);
    const without = (mask: Mask, ...others: Mask[]) =>
      mask.map((v, i) => (v && !others.some((other) => other[i]) ? 1 : 0));

    // A letter that was left over makes a tiny hole in the sea, and an island a bigger one
    const water = this.fillHoles(this.open(this.close(this.blue, 2), 3), 60);
    const green = this.where((r, g, b) => g - r >= 2 && g - b > 12);
    const forest = without(
      this.fillHoles(this.open(this.close(without(green, water), 6), 6), 250),
      water,
    );
    const hills = without(this.findHills(water, forest, names), water, forest);

    return [
      ...this.areas(without(water, taken), 500).map((part) => ({
        ...this.cut(part, "water"),
        isExact: true,
        isSea: part.pixels.length > water.length * 0.02,
      })),
      ...this.areas(without(forest, taken), 900).map((part) => this.cut(part, "forest")),
      ...this.areas(without(hills, taken), 2500).map((part) => this.cut(part, "mountains")),
    ].sort((a, b) => b.size - a.size);
  }

  /** Flat land has one color. On hills the light and dark sides change it all the time. */
  private findHills(water: Mask, forest: Mask, names?: Mask | null): Mask {
    const grey = new Float32Array(water.length);
    // Letters, roads, rivers and borders change the color too, so look only between them
    const drawn = this.where((r, g, b, i) => {
      grey[i] = 0.299 * r + 0.587 * g + 0.114 * b;
      const isColorful = Math.max(r, g, b) - Math.min(r, g, b) > 30;
      const isTaken = !!(water[i] || forest[i] || names?.[i]);
      return isTaken || grey[i] < 175 || isColorful || b - r > 6;
    });
    const ground = this.shrink(drawn.map((v) => 1 - v), 3);
    const around = this.averages(ground);
    const near = around(grey, 1.5);
    const wide = around(grey, 9);
    const change = around(near.map((v, i) => Math.abs(v - wide[i])), 9);
    const known = this.blur(ground, 9);
    // Flat land stays under 0.5, and hills are around 4
    const hills = change.map((v, i) => (v > 2.5 && known[i] > 0.05 ? 1 : 0));
    return this.open(this.close(Uint8Array.from(hills), 8), 9);
  }

  /** The average around every pixel, counting only the pixels in a mask */
  private averages(mask: Mask) {
    return (values: Float32Array, sigma: number): Float32Array => {
      const sums = this.blur(values.map((v, i) => v * mask[i]), sigma);
      const counts = this.blur(mask, sigma);
      return sums.map((sum, i) => sum / Math.max(counts[i], 0.02));
    };
  }

  private areas = (mask: Mask, smallest: number) =>
    this.parts(mask).filter(({ pixels }) => pixels.length >= smallest);

  private where(
    test: (r: number, g: number, b: number, i: number) => boolean,
  ): Mask {
    const { pixels } = this;
    const mask = new Uint8Array(this.width * this.height);
    for (let i = 0; i < mask.length; i++)
      if (test(pixels[i * 4], pixels[i * 4 + 1], pixels[i * 4 + 2], i)) mask[i] = 1;
    return mask;
  }
}
