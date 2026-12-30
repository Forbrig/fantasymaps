import { type FoundArea, type Mask, MaskTools } from "./maskTools";

/** What the ground can be */
const [UNKNOWN, WATER, FOREST, HILLS, LAND] = [0, 1, 2, 3, 4];

/**
 * Finds water, forests and mountains on a painted map by their color:
 *   water = blue, forest = green, mountains = land with soft shading.
 * Names, roads and rivers are drawn over the ground and hide it. Under them the
 * ground goes on, so they don't cut a shape in two. No AI needed. The sizes below fit a picture of about 1400 pixels wide.
 */
export class ColorFinder extends MaskTools {
  /** Whether the sea is painted blue. An ink drawing has no blue at all. */
  readonly isPainted: boolean;
  private readonly blue: Mask;
  /** Blue without rivers, which are too thin */
  private readonly lakes: Mask;
  private readonly green: Mask;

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
    this.lakes = this.open(this.close(this.blue, 2), 3);
    // The edge of an orange road can look green too, but is only a thin line
    this.green = this.open(
      this.where((r, g, b) => g - r >= 2 && g - b > 12),
      2,
    );
  }

  /** `done` is where shapes already are, `names` where letters were wiped */
  find(done: Mask, names?: Mask | null): FoundArea[] {
    const taken = this.grow(done, 2);
    const without = (mask: Mask, other: Mask) =>
      mask.map((v, i) => (v && !other[i] ? 1 : 0));

    const covered = this.findCovered(names);
    const ground = this.fillCovered(covered);
    const is = (kind: number) => ground.map((v) => (v === kind ? 1 : 0));
    // A letter that was left over makes a tiny hole in the sea, and an island a bigger one
    const water = this.fillHoles(this.open(is(WATER), 3), 60);
    const forest = without(
      this.fillHoles(this.open(this.close(is(FOREST), 4), 4), 250),
      water,
    );
    // Hills go on under a forest
    const hills = without(this.findHills(water, forest, covered), water);

    return [
      ...this.areas(without(water, taken), 500).map((part) => ({
        ...this.cut(part, "water"),
        isExact: true,
        isSea: part.pixels.length > water.length * 0.02,
      })),
      ...this.areas(without(forest, taken), 900).map((part) => ({
        ...this.cut(part, "forest"),
        canOverlap: true,
      })),
      ...this.areas(without(hills, taken), 2500).map((part) => ({
        ...this.cut(part, "mountains"),
        canOverlap: true,
      })),
    ].sort((a, b) => b.size - a.size);
  }

  /** What is drawn over the ground: names, roads, rivers, borders and the dots of cities */
  private findCovered(names?: Mask | null): Mask {
    const isRiver = this.blue.map((v, i) => (v && !this.lakes[i] ? 1 : 0));
    const wiped = names && this.grow(names, 2);
    const isOdd = this.where((r, g, b, i) => {
      if (this.blue[i] || this.green[i] || wiped?.[i]) return false;
      const isDark = 0.299 * r + 0.587 * g + 0.114 * b < 175;
      const isColorful = Math.max(r, g, b) - Math.min(r, g, b) > 30;
      return isDark || isColorful;
    });
    // Anything wide is not drawn over the ground, but is the ground
    const wide = this.open(isOdd, 7);
    const drawn = isOdd.map((v, i) => (v && !wide[i]) || isRiver[i] ? 1 : 0);
    // Next to a road, or a sign with a name on it, the colors are mixed and could
    // be taken for bare land. A coast line is too thin for that, and a small
    // island has little else.
    const roads = this.open(drawn, 1);
    const atName = wiped && this.grow(wiped, 1);
    const mixed = this.grow(
      drawn.map((v, i) => (roads[i] || (v && atName?.[i]) ? 1 : 0)),
      2,
    );
    return mixed.map((v, i) => {
      const isClear = this.lakes[i] || this.green[i];
      return drawn[i] || wiped?.[i] || (v && !isClear) ? 1 : 0;
    });
  }

  /** What the ground is everywhere. A covered spot is the same as the nearest one that isn't. */
  private fillCovered(covered: Mask): Uint8Array {
    return this.spread(
      Uint8Array.from(covered, (v, i) => {
        if (v) return UNKNOWN;
        if (this.lakes[i]) return WATER;
        return this.green[i] ? FOREST : LAND;
      }),
    );
  }

  /** Gives every unknown spot what is nearest to it */
  private spread(known: Uint8Array): Uint8Array {
    const { width, height } = this;
    const ground = known.slice();
    let edge: number[] = [];
    for (let i = 0; i < ground.length; i++) if (ground[i]) edge.push(i);
    // Every round reaches one pixel further
    while (edge.length) {
      const next: number[] = [];
      for (const i of edge) {
        const x = i % width;
        const reach = (at: number) => {
          if (ground[at]) return;
          ground[at] = ground[i];
          next.push(at);
        };
        if (x > 0) reach(i - 1);
        if (x < width - 1) reach(i + 1);
        if (i >= width) reach(i - width);
        if (i < width * (height - 1)) reach(i + width);
      }
      edge = next;
    }
    return ground;
  }

  /** Flat land has one color. On hills the light and dark sides change it all the time. */
  private findHills(water: Mask, forest: Mask, covered: Mask): Mask {
    const { pixels } = this;
    const grey = Float32Array.from(
      water,
      (_, i) =>
        0.299 * pixels[i * 4] + 0.587 * pixels[i * 4 + 1] + 0.114 * pixels[i * 4 + 2],
    );
    // The soft edge of a river is a little blue
    const isRiverside = this.where((r, _, b) => b - r > 6);
    // A forest is darker than land. That is no hill, so look at each by itself.
    const grounds = [this.green, this.green.map((v) => 1 - v)].map((mask) =>
      this.shrink(
        mask.map((v, i) => (v && !water[i] && !covered[i] && !isRiverside[i] ? 1 : 0)),
        3,
      ),
    );
    const change = new Float32Array(grey.length);
    for (const ground of grounds) {
      const around = this.averages(ground);
      const near = around(grey, 1.5);
      const wide = around(grey, 9);
      ground.forEach((v, i) => {
        if (v) change[i] = Math.abs(near[i] - wide[i]);
      });
    }
    const known = grounds[0].map((v, i) => v | grounds[1][i]);
    const changes = this.averages(known)(change, 9);
    const share = this.blur(known, 9);
    // Flat land stays under 0.5, and hills are around 4
    const isHilly = Uint8Array.from(changes, (v, i) => {
      if (share[i] <= 0.05) return UNKNOWN;
      return v > 2.5 ? HILLS : LAND;
    });
    const hills = this.spread(isHilly).map((v) => (v === HILLS ? 1 : 0));
    return this.open(this.close(hills, 8), 9);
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
