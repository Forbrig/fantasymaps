import type { ShapeKind } from "@/types/editorMap";
import { type FoundArea, type Mask, MaskTools, type Part } from "./maskTools";

/**
 * Finds forests, mountains and lakes in an ink drawing by their pattern:
 *   forest = many small closed cells, mountains = ink with solid shading,
 *   water = ink made only of thin lines.
 * No AI needed. The sizes below fit a picture of about 1400 pixels wide.
 */

export class PatternFinder extends MaskTools {
  /** Where the thin lines are, such as coasts and rivers */
  readonly lines: Mask;
  private readonly ink: Mask;
  /** Ink without its edge */
  private readonly solid: Mask;
  /** Only the ink that is thicker than a line */
  private readonly strokes: Mask;
  /** The middle of every small closed cell */
  private readonly trees: Mask;
  private readonly forest: Mask;
  private readonly mountains: Mask;

  /** `pixels` are the red, green, blue and alpha of every pixel */
  constructor(
    pixels: Uint8ClampedArray,
    width: number,
    height: number,
  ) {
    super(width, height);
    const grey = new Float32Array(width * height);
    for (let i = 0; i < grey.length; i++)
      grey[i] =
        0.299 * pixels[i * 4] +
        0.587 * pixels[i * 4 + 1] +
        0.114 * pixels[i * 4 + 2];

    const paper = this.blur(grey, 25);
    this.ink = Uint8Array.from(grey, (g, i) => (paper[i] - g > 38 ? 1 : 0));
    const density = this.blur(this.ink, 5);
    this.solid = this.shrink(this.ink, 1);
    const solid = this.blur(this.solid, 5);
    this.strokes = this.open(this.ink, 2);

    this.trees = this.cells();
    const isDense = this.blur(this.trees, 9);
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
      ...this.parts(this.open(free(this.mountains), 3))
        .filter(
          (part) =>
            part.pixels.length >= 330 && !isCoast(part) && !this.isBar(part),
        )
        .map((part) => this.cut(part, "mountains")),
      ...water.areas,
    ].sort((a, b) => b.size - a.size);
  }

  /**
   * A second look, meant for a sharper picture: only what is still empty. The same
   * patterns, but smaller, and mountains that stand alone.
   */
  findRest(done: Mask, sea: Mask | null): FoundArea[] {
    const near = this.grow(done, 14);
    const coast = sea && this.grow(sea, 40);
    const free = (mask: Mask) =>
      mask.map((v, i) => (v && !near[i] && !coast?.[i] ? 1 : 0));
    const small = (mask: Mask) =>
      this.parts(this.open(free(mask), 6)).filter(
        (part) => part.pixels.length > 380,
      );
    const isWood = (part: Part) => this.share(part, this.trees) > 0.007;
    const dense = small(this.mountains);
    const forests = [...small(this.forest), ...dense.filter(isWood)];
    // Lines are thicker on a sharper picture, so ask for thicker ink too
    const mountains = dense.filter(
      (part) =>
        !isWood(part) &&
        !this.isBar(part) &&
        this.share(part, this.strokes) > 0.06 &&
        // One spot alone has to look like a peak, see below
        this.thickSpots(part).length > 1,
    );
    const found = new Uint8Array(this.ink.length);
    for (const { pixels } of [...forests, ...mountains])
      for (const i of pixels) found[i] = 1;
    const peaks = this.lonePeaks(free(this.ink).map((v, i) => v && !found[i] ? 1 : 0));
    return [
      ...forests.map((part) => this.cut(part, "forest")),
      ...[...mountains, ...peaks].map((part) => this.cut(part, "mountains")),
    ].sort((a, b) => b.size - a.size);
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

  private thickSpots(area: Part): Part[] {
    const mask = new Uint8Array(this.ink.length);
    for (const i of area.pixels) mask[i] = this.strokes[i];
    return this.parts(mask, true);
  }

  /** One long thick stroke, such as a wide river or a wall. Mountains have many short ones. */
  private isBar(area: Part): boolean {
    return this.thickSpots(area).some((stroke) => {
      const size = stroke.pixels.length;
      const length = Math.hypot(
        stroke.right - stroke.left + 1,
        stroke.bottom - stroke.top + 1,
      );
      return size > area.pixels.length * 0.2 && length * length > size * 5;
    });
  }

  /**
   * Solid ink that is narrow at the top and wide at the foot. The dot of a city
   * is just as solid, but as wide at the top as at the bottom.
   */
  private lonePeaks(ink: Mask): Part[] {
    const { width } = this;
    return this.parts(this.open(ink, 3), true).flatMap((core) => {
      const isNear = (i: number) => {
        const x = i % width;
        const y = (i - x) / width;
        return (
          x > core.left - 12 && x < core.right + 12 &&
          y > core.top - 12 && y < core.bottom + 8
        );
      };
      const inside = new Set(core.pixels);
      const peak = this.parts(
        ink.map((v, i) => (v && isNear(i) ? 1 : 0)),
        true,
      ).find(({ pixels }) => pixels.some((i) => inside.has(i)))!;

      const height = peak.bottom - peak.top + 1;
      const widest = (from: number, to: number, part = peak) => {
        const height = part.bottom - part.top + 1;
        const rows = new Map<number, [number, number]>();
        for (const i of part.pixels) {
          const x = i % width;
          const y = (i - x) / width - part.top;
          if (y < height * from || y >= height * to) continue;
          const [left, right] = rows.get(y) ?? [x, x];
          rows.set(y, [Math.min(left, x), Math.max(right, x)]);
        }
        return Math.max(0, ...[...rows.values()].map(([l, r]) => r - l + 1));
      };
      const foot = widest(0.5, 1);
      // A dot is round, so it gets narrow again at the bottom
      const isRound = widest(0.85, 1, core) < widest(0, 1, core) * 0.65;
      const isPeak =
        !isRound && height >= 14 && foot >= 14 && foot < 60 && foot > widest(0, 0.35) * 1.3;
      if (!isPeak) return [];
      const mask = new Uint8Array(ink.length);
      for (const i of peak.pixels) mask[i] = 1;
      return this.parts(this.grow(this.close(mask, 5), 2)).slice(0, 1);
    });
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
    // Every sea is big. Islands stay holes in it, but not the paper between waves.
    const waves = this.open(this.fillHoles(this.close(shore, 6), 260), 3);
    const boldest = this.boldness(waves);
    const isGap = (part: Part) => {
      if (this.share(part, this.forest) > 0.1) return false;
      const hole = new Uint8Array(this.ink.length);
      for (const i of part.pixels) hole[i] = 1;
      const bold = this.boldness(hole);
      return bold === null || (!!boldest && bold < boldest * 0.25);
    };
    const water = Uint8Array.from(waves);
    for (const part of this.parts(waves.map((v) => 1 - v)))
      if (part.pixels.length < 3000 && isGap(part))
        for (const i of part.pixels) water[i] = 1;
    const seas = this.parts(water)
      .filter((part) => part.pixels.length > this.ink.length * 0.02)
      .filter(isFree)
      .map((part) => ({ ...this.cut(part, "water"), isSea: true }));
    return { areas: [...lakes, ...seas], sea: water };
  }

  /**
   * How much of the ink along the border of an area is thicker than a thin line, or null without
   * any ink. Coasts are drawn bolder than the waves next to them.
   */
  private boldness(area: Mask): number | null {
    const outside = this.grow(area, 4);
    const inside = this.shrink(area, 4);
    let ink = 0;
    let bold = 0;
    for (let i = 0; i < area.length; i++)
      if (outside[i] && !inside[i]) {
        ink += this.ink[i];
        bold += this.solid[i];
      }
    return ink ? bold / ink : null;
  }

  /** Old maps draw several lines along the coast. Each one touches the one before it. */
  private addCoastLines(sea: Mask): Mask {
    const water = Uint8Array.from(sea);
    // The edge of a wood is thin ink too, but not a coast
    const woods = this.grow(this.forest, 14);
    const thin = this.ink.map((v, i) =>
      !woods[i] && ((v && !this.mountains[i]) || this.lines[i]) ? 1 : 0,
    );
    let lines = this.parts(thin, true).filter(
      ({ left, right, top, bottom }) =>
        Math.hypot(right - left, bottom - top) > 25,
    );
    for (let round = 0; round < 6; round++) {
      const near = this.grow(water, 8);
      // A short line has to run along the water. A ridge only touches it with one end.
      const touches = (part: Part) =>
        part.pixels.length < 150
          ? this.share(part, near) > 0.5
          : part.pixels.some((i) => near[i]);
      const found = lines.filter(touches);
      if (!found.length) break;
      for (const { pixels } of found) for (const i of pixels) water[i] = 1;
      lines = lines.filter((part) => !found.includes(part));
    }
    return water;
  }

  /** Marks the middle of every small closed cell, such as a drawn tree */
  private cells(): Mask {
    const marks = new Uint8Array(this.ink.length);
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
}
