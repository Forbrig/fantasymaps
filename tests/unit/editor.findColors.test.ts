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
});
