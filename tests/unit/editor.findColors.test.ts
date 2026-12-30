import { describe, expect, it } from "vitest";
import { ColorFinder } from "@/lib/editor/findColors";

const WIDTH = 400;
const HEIGHT = 300;
type Rgb = [number, number, number];
const SEA: Rgb = [182, 204, 235];
const LAND: Rgb = [243, 242, 238];
const WOOD: Rgb = [204, 211, 187];
const INK: Rgb = [30, 30, 30];

const finderOf = (colorAt: (x: number, y: number) => Rgb) => {
  const pixels = new Uint8ClampedArray(WIDTH * HEIGHT * 4).fill(255);
  for (let i = 0; i < WIDTH * HEIGHT; i++)
    pixels.set(colorAt(i % WIDTH, Math.floor(i / WIDTH)), i * 4);
  return new ColorFinder(pixels, WIDTH, HEIGHT);
};
/** Land with sea around it, a wood on the left and hills with soft shading on the right */
const painted = (x: number, y: number): Rgb => {
  if (x < 40 || x > 360 || y < 40 || y > 260) return SEA;
  if (x < 140) return WOOD;
  if (x > 240) return (x + y) % 12 < 6 ? LAND : [222, 221, 215];
  return LAND;
};
const nothing = new Uint8Array(WIDTH * HEIGHT);
const middle = ({ x, width }: { x: number; width: number }) => x + width / 2;

describe("ColorFinder", () => {
  it("finds the sea, a wood and hills by their color", () => {
    const found = finderOf(painted).find(nothing);
    expect(found.map((area) => area.kind).sort()).toEqual(["forest", "mountains", "water"]);
    const byKind = (kind: string) => found.find((area) => area.kind === kind)!;
    expect(byKind("water").isSea).toBe(true);
    expect(Math.abs(middle(byKind("forest")) - 90)).toBeLessThan(8);
    expect(Math.abs(middle(byKind("mountains")) - 300)).toBeLessThan(12);
  });

  it("knows when the sea isn't painted blue", () => {
    expect(finderOf(painted).isPainted).toBe(true);
    // An ink drawing, and one on bluish paper
    expect(finderOf((x) => (x % 40 < 3 ? INK : LAND)).isPainted).toBe(false);
    expect(finderOf((x) => (x % 40 < 1 ? INK : SEA)).isPainted).toBe(false);
  });

  it("doesn't take roads, rivers and letters on flat land for hills", () => {
    const busy = finderOf((x, y) => {
      const ground = painted(x, y);
      if (ground !== LAND && x <= 240) return ground;
      if (x < 40 || x > 360 || y < 40 || y > 260) return SEA;
      if (x % 30 < 3) return [246, 170, 60];
      if (y % 40 < 2) return [170, 205, 240];
      return x % 30 > 12 && x % 30 < 16 && y % 40 > 15 && y % 40 < 25 ? INK : LAND;
    });
    expect(busy.find(nothing).map((area) => area.kind)).not.toContain("mountains");
  });

  it("doesn't look for hills where a name was wiped", () => {
    const finder = finderOf(painted);
    const names = nothing.map((_, i) => (i % WIDTH > 235 ? 1 : 0));
    expect(finder.find(nothing, names).map((area) => area.kind)).not.toContain("mountains");
  });

  describe("what is drawn over the ground", () => {
    const at = (area: { x: number; y: number; width: number; values: Float32Array }, x: number, y: number) =>
      area.values[(y - area.y) * area.width + x - area.x] > 0;
    const PURPLE: Rgb = [105, 104, 176];
    const woods = (areas: { kind: string }[]) => areas.filter(({ kind }) => kind === "forest");

    it("doesn't cut a wood in two, such as a road or a river", () => {
      const found = finderOf((x, y) => {
        if (x > 60 && x < 130 && Math.abs(y - 100) < 3) return [246, 170, 60];
        if (x >= 40 && x < 140 && Math.abs(y - 200) < 2) return [170, 205, 240];
        return painted(x, y);
      }).find(nothing);
      expect(woods(found)).toHaveLength(1);
    });

    it("doesn't make a hole in a wood, such as the sign with the name of a road", () => {
      const sign = (x: number, y: number, room = 0) =>
        Math.abs(x - 90) <= 30 + room && Math.abs(y - 150) <= 11 + room;
      // Its edge is mixed with the color of the wood
      const finder = finderOf((x, y) =>
        sign(x, y) ? PURPLE : sign(x, y, 1) ? [189, 191, 207] : painted(x, y),
      );
      const names = nothing.map((_, i) =>
        Math.abs((i % WIDTH) - 90) < 27 && Math.abs(Math.floor(i / WIDTH) - 150) < 8 ? 1 : 0,
      );
      const [wood] = finder.find(nothing, names).filter(({ kind }) => kind === "forest");
      expect(at(wood, 90, 150)).toBe(true);
    });

    it("doesn't make land in the sea, such as the white edge of a name", () => {
      const isName = (x: number, y: number) => x > 361 && x < 392 && Math.abs(y - 150) < 8;
      const finder = finderOf((x, y) => (isName(x, y) ? LAND : painted(x, y)));
      const names = nothing.map((_, i) => (isName(i % WIDTH, Math.floor(i / WIDTH)) ? 1 : 0));
      const [sea] = finder.find(nothing, names);
      expect(at(sea, 380, 150)).toBe(true);
    });

    it("lets hills go on under a wood", () => {
      const shaded = (x: number, y: number): Rgb => {
        const ground = painted(x, y);
        if (ground === SEA || x < 200) return ground;
        const isWood = x > 270 && y > 100 && y < 200;
        const isDark = (x + y) % 12 < 6;
        if (isWood) return isDark ? [184, 191, 167] : WOOD;
        return isDark ? [222, 221, 215] : LAND;
      };
      const found = finderOf(shaded).find(nothing);
      const hills = found.filter(({ kind }) => kind === "mountains");
      expect(hills).toHaveLength(1);
      expect(at(hills[0], 310, 150)).toBe(true);
      expect(woods(found)).toHaveLength(2);
    });
  });

  it("keeps small islands", () => {
    const isle = (x: number, y: number) => Math.abs(x - 20) < 6 && Math.abs(y - 150) < 6;
    const [sea] = finderOf((x, y) => (isle(x, y) ? LAND : painted(x, y))).find(nothing);
    expect(sea.kind).toBe("water");
    expect(sea.values[(150 - sea.y) * sea.width + 20 - sea.x]).toBeLessThan(0);
  });

  it("doesn't offer what is already on the map", () => {
    const done = nothing.map((_, i) => (i % WIDTH < 200 ? 1 : 0));
    const kinds = finderOf(painted).find(done).map((area) => area.kind);
    expect(kinds).not.toContain("forest");
    expect(kinds).toContain("mountains");
  });

  describe("a green forest without drawn trees", () => {
    const flatForest = (colorAt: (x: number, y: number) => Rgb) => {
      const { water, flatForest } = finderOf(colorAt).findFlat(nothing);
      return { water: water.includes(1), forest: flatForest.includes(1) };
    };

    it("counts when it is flat", () => {
      expect(flatForest(painted)).toEqual({ water: true, forest: true });
    });

    it("doesn't count when it has a texture, or when nearly all land is green", () => {
      const rough = (x: number, y: number): Rgb => {
        const color = painted(x, y);
        return color === WOOD && (x + y) % 4 < 2 ? [150, 160, 130] : color;
      };
      expect(flatForest(rough)).toEqual({ water: true, forest: false });
      const green = (x: number, y: number) => (painted(x, y) === SEA ? SEA : WOOD);
      expect(flatForest(green)).toEqual({ water: true, forest: false });
    });
  });
});
