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
});
