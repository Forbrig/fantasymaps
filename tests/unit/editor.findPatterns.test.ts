import { describe, expect, it } from "vitest";
import { PatternFinder } from "@/lib/editor/findPatterns";

const WIDTH = 400;
const HEIGHT = 300;

/** A drawing on white paper with a wood on the left and a mountain range on the right */
function drawing() {
  const pixels = new Uint8ClampedArray(WIDTH * HEIGHT * 4).fill(235);
  const dot = (x: number, y: number) => pixels.fill(20, (y * WIDTH + x) * 4, (y * WIDTH + x) * 4 + 3);
  // Trees: a grid of small closed cells
  for (let y = 80; y <= 200; y++)
    for (let x = 40; x <= 160; x++) if (x % 8 < 2 || y % 8 < 2) dot(x, y);
  // Mountains: solid triangles
  for (let peak = 0; peak < 6; peak++)
    for (let row = 0; row < 24; row++)
      for (let x = -row / 3; x <= row / 3; x++)
        dot(Math.round(250 + peak * 18 + x), 120 + row);
  return pixels;
}

/** White paper with black ink wherever `isInk` says so */
const finderOf = (isInk: (x: number, y: number) => boolean) => {
  const pixels = new Uint8ClampedArray(WIDTH * HEIGHT * 4).fill(235);
  for (let y = 0; y < HEIGHT; y++)
    for (let x = 0; x < WIDTH; x++)
      if (isInk(x, y)) pixels.fill(20, (y * WIDTH + x) * 4, (y * WIDTH + x) * 4 + 3);
  return new PatternFinder(pixels, WIDTH, HEIGHT);
};

describe("PatternFinder", () => {
  const finder = new PatternFinder(drawing(), WIDTH, HEIGHT);
  const nothing = new Uint8Array(WIDTH * HEIGHT);

  it("tells a wood from mountains", () => {
    const found = finder.find(nothing, null);
    const forest = found.find((area) => area.kind === "forest")!;
    const mountains = found.find((area) => area.kind === "mountains")!;
    expect(forest.x + forest.width / 2).toBeCloseTo(100, -1.5);
    expect(mountains.x + mountains.width / 2).toBeCloseTo(295, -1.5);
  });

  it("doesn't offer what is already on the map", () => {
    const done = nothing.map((_, i) => (i % WIDTH < 200 ? 1 : 0));
    const kinds = finder.find(done, null).map((area) => area.kind);
    expect(kinds).not.toContain("forest");
    expect(kinds).toContain("mountains");
  });

  it("finds nothing on empty paper", () => {
    const empty = new Uint8ClampedArray(WIDTH * HEIGHT * 4).fill(235);
    expect(new PatternFinder(empty, WIDTH, HEIGHT).find(nothing, null)).toEqual([]);
  });

  it("doesn't take a wide river or a wall for mountains", () => {
    const wall = finderOf((x, y) => x > 80 && x < 300 && Math.abs(y - 150 - x / 8) < 6);
    expect(wall.find(nothing, null)).toEqual([]);
  });

  describe("on a sharper picture", () => {
    const isPeak = (x: number, y: number) =>
      y >= 100 && y < 122 && Math.abs(x - 200) <= (y - 100) * 0.6;

    it("finds a mountain that stands alone, also with a river at its foot", () => {
      const isRiver = (x: number, y: number) => y >= 120 && Math.abs(x - 200) < 3;
      for (const lone of [finderOf(isPeak), finderOf((x, y) => isPeak(x, y) || isRiver(x, y))]) {
        const found = lone.findRest(nothing, null);
        expect(found.map((area) => area.kind)).toEqual(["mountains"]);
        expect(found[0].x + found[0].width / 2).toBeCloseTo(200, -1.5);
        expect(found[0].height).toBeLessThan(60);
      }
    });

    it("doesn't take the dot of a city for a mountain, also with a road above it", () => {
      const city = finderOf(
        (x, y) =>
          Math.hypot(x - 200, y - 150) < 9 || (x > 192 && x < 200 && y > 128 && y < 145 && Math.abs(x - 196) < 2),
      );
      expect(city.findRest(nothing, null)).toEqual([]);
    });

    it("doesn't take the lines of a marsh for mountains", () => {
      const marsh = finderOf(
        (x, y) => x > 120 && x < 260 && y > 120 && y < 170 && (y + Math.round(4 * Math.sin(x / 12))) % 10 < 4,
      );
      expect(marsh.findRest(nothing, null)).toEqual([]);
    });

    it("tells a small wood from mountains", () => {
      // Five by four trees, drawn with a thick pen
      const wood = finderOf(
        (x, y) => x >= 150 && x <= 204 && y >= 120 && y <= 164 && (x % 10 < 4 || y % 10 < 4),
      );
      expect(wood.findRest(nothing, null).map((area) => area.kind)).toEqual(["forest"]);
    });

    it("doesn't take a thick river for a mountain", () => {
      const river = finderOf((x, y) => Math.abs(y - 150 - 20 * Math.sin(x / 30)) < 4);
      expect(river.findRest(nothing, null)).toEqual([]);
    });
  });

  it("fills small empty gaps in the sea, but keeps islands", () => {
    const isIn = (x: number, y: number, side: number, i: number) =>
      Math.abs((i % WIDTH) - x) < side / 2 && Math.abs(Math.floor(i / WIDTH) - y) < side / 2;
    const sea = nothing.map((_, i) =>
      i % WIDTH < 300 && !isIn(80, 80, 22, i) && !isIn(200, 200, 60, i) ? 1 : 0,
    );
    const empty = new Uint8ClampedArray(WIDTH * HEIGHT * 4).fill(235);
    const [water] = new PatternFinder(empty, WIDTH, HEIGHT).find(nothing, sea);
    const isWater = (x: number, y: number) =>
      water.values[(y - water.y) * water.width + x - water.x] > 0;
    expect(isWater(80, 80)).toBe(true);
    expect(isWater(200, 200)).toBe(false);
  });

  describe("next to the sea", () => {
    /** On the border of a square, `thick` pixels wide */
    const isAround = (x: number, y: number, middle: [number, number], side: number, thick: number) => {
      const away = Math.max(Math.abs(x - middle[0]), Math.abs(y - middle[1]));
      return away <= side / 2 && away > side / 2 - thick;
    };
    const isIn = (x: number, y: number, middle: [number, number], side: number) =>
      Math.max(Math.abs(x - middle[0]), Math.abs(y - middle[1])) <= side / 2;
    const waterOf = (found: ReturnType<PatternFinder["find"]>) => {
      const water = found.find((area) => area.isSea)!;
      return (x: number, y: number) =>
        x < water.x + water.width &&
        water.values[(y - water.y) * water.width + x - water.x] > 0;
    };
    const gap: [number, number] = [80, 80];
    const island: [number, number] = [180, 200];
    const sea = nothing.map((_, i) => {
      const [x, y] = [i % WIDTH, Math.floor(i / WIDTH)];
      return x < 280 && !isIn(x, y, gap, 40) && !isIn(x, y, island, 40) ? 1 : 0;
    });

    it("tells a gap between thin waves from an island with a bold coast", () => {
      const map = finderOf(
        (x, y) =>
          (x >= 280 && x < 285) || isAround(x, y, gap, 40, 2) || isAround(x, y, island, 40, 5),
      );
      const isWater = waterOf(map.find(nothing, sea));
      expect(isWater(...gap)).toBe(true);
      expect(isWater(...island)).toBe(false);
    });

    it("does the same for a gap at the edge of the picture", () => {
      const isInGap = (x: number, y: number) => x > 60 && x < 110 && y < 30;
      const map = finderOf(
        (x, y) => (x >= 280 && x < 285) || (isInGap(x, y) && !(x > 62 && x < 108 && y < 28)),
      );
      const water = nothing.map((_, i) =>
        i % WIDTH < 280 && !isInGap(i % WIDTH, Math.floor(i / WIDTH)) ? 1 : 0,
      );
      expect(waterOf(map.find(nothing, water))(85, 8)).toBe(true);
    });

    it("keeps every island when the whole map is drawn with thin lines", () => {
      const map = finderOf(
        (x, y) =>
          (x >= 280 && x < 282) || isAround(x, y, gap, 40, 2) || isAround(x, y, island, 40, 2),
      );
      const isWater = waterOf(map.find(nothing, sea));
      expect(isWater(...gap)).toBe(false);
      expect(isWater(...island)).toBe(false);
    });

    it("doesn't cut a cape in two where a ridge touches the coast with one end", () => {
      const isLand = (x: number, y: number) => x >= 60 && y >= 100 && y <= 126;
      const shore = nothing.map((_, i) => (isLand(i % WIDTH, Math.floor(i / WIDTH)) ? 0 : 1));
      const map = finderOf(
        (x, y) =>
          (isLand(x, y) && (x < 63 || y < 102 || y > 124)) ||
          (x > 200 && x < 235 && Math.abs(y - 107 - (x - 200) / 3) < 2),
      );
      const isWater = waterOf(map.find(nothing, shore));
      for (let x = 100; x < 300; x += 5) {
        const heights = [...Array(26).keys()].map((y) => y + 100);
        expect(heights.some((y) => !isWater(x, y)), `land at ${x}`).toBe(true);
      }
    });

    it("keeps a wood at the coast out of the sea", () => {
      const shore = nothing.map((_, i) => (i % WIDTH < 100 ? 1 : 0));
      const map = finderOf(
        (x, y) =>
          (x >= 100 && x < 103) ||
          (x >= 106 && x <= 200 && y >= 100 && y <= 180 && (x % 8 < 2 || y % 8 < 2)),
      );
      const found = map.find(nothing, shore);
      const wood = found.find((area) => area.kind === "forest")!;
      expect(wood.width).toBeGreaterThan(80);
      expect(waterOf(found)(120, 140)).toBe(false);
    });
  });
});
