import { describe, expect, it } from "vitest";
import { ShapeFinder } from "@/lib/editor/findShapes";

const WIDTH = 400;
const HEIGHT = 300;
const nothing = new Uint8Array(WIDTH * HEIGHT);

/** Six solid ink peaks on land, with the sea in the given color on the left */
function look(sea: number[]) {
  const pixels = new Uint8ClampedArray(WIDTH * HEIGHT * 4).fill(240);
  for (let y = 0; y < HEIGHT; y++)
    for (let x = 0; x < 120; x++) pixels.set(sea, (y * WIDTH + x) * 4);
  for (let peak = 0; peak < 6; peak++)
    for (let row = 0; row < 24; row++)
      for (let x = Math.round(-row / 3); x <= row / 3; x++)
        pixels.set([20, 20, 20], ((120 + row) * WIDTH + 250 + peak * 18 + x) * 4);
  const finder = new ShapeFinder();
  return { finder, seen: finder.look(pixels, WIDTH, HEIGHT) };
}

describe("ShapeFinder", () => {
  it("uses the color of the sea, and the ink of the mountains", () => {
    const { finder, seen } = look([182, 204, 235]);
    // The AI doesn't have to search for the sea
    expect(seen.quietPoints).toEqual([]);
    const found = finder.find(nothing, null);
    expect(found.map((area) => area.kind).sort()).toEqual(["mountains", "water"]);
  });

  it("goes by the ink alone when nothing is painted", () => {
    const { finder, seen } = look([240, 240, 240]);
    expect(seen.quietPoints.length).toBeGreaterThan(0);
    expect(finder.find(nothing, null).map((area) => area.kind)).toEqual(["mountains"]);
  });
});
