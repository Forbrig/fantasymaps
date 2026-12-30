import { describe, expect, it } from "vitest";
import { isInside } from "@/lib/editor/geometry";
import { roundCoast, wavesOf } from "@/lib/waves";
import type { Outline, Point } from "@/types/editorMap";

const map = { width: 1400, height: 1000 };
/** Sea on the left, with a narrow bay that runs into the land */
const coast: Point[] = [
  [600, 0], [600, 400], [900, 420], [600, 440], [500, 700], [620, 1000],
];
const sea: Outline = [[[[0, 0], ...coast, [0, 1000], [0, 0]]]];

const toCoast = ([x, y]: Point) =>
  Math.min(
    ...coast.slice(1).map(([bx, by], i) => {
      const [ax, ay] = coast[i];
      const [dx, dy] = [bx - ax, by - ay];
      const t = ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy);
      const along = Math.max(0, Math.min(1, t));
      return Math.hypot(x - ax - along * dx, y - ay - along * dy);
    }),
  );

describe("wavesOf", () => {
  const waves = wavesOf(sea, [10], map)[0];

  it("stays the same distance from the coast everywhere, also in a narrow bay", () => {
    expect(waves.length).toBeGreaterThan(0);
    for (const point of waves.flat()) {
      expect(Math.abs(toCoast(point) - 10)).toBeLessThan(1);
    }
  });

  it("is only in the water", () => {
    for (const point of waves.flat()) expect(isInside(point, sea)).toBe(true);
  });

  it("doesn't follow the edge of the map", () => {
    const xs = waves.flat().map(([x]) => x);
    expect(Math.min(...xs)).toBeGreaterThan(400);
  });

  it("goes around an island", () => {
    const island: Point[] = [[200, 200], [260, 200], [260, 260], [200, 260], [200, 200]];
    const withIsland = wavesOf([[sea[0][0], island]], [10], map)[0];
    expect(withIsland).toHaveLength(waves.length + 1);
  });

  it("draws lines at several distances at once, the same as one by one", () => {
    expect(wavesOf(sea, [5, 10], map)).toEqual([wavesOf(sea, [5], map)[0], waves]);
  });

  it("leaves out tiny pieces, such as in the tip of a bay", () => {
    const pond: Outline = [[[[300, 300], [322, 300], [322, 322], [300, 322], [300, 300]]]];
    expect(wavesOf(pond, [10], map)[0]).toEqual([]);
  });
});

describe("roundCoast", () => {
  const [[ring]] = roundCoast(sea, map);

  it("softens every corner, even the tip of a needle-thin bay", () => {
    const sharpest = Math.max(
      ...ring.slice(1, -1).map(([x, y], i) => {
        const [before, after] = [ring[i], ring[i + 2]];
        const turn =
          Math.atan2(after[1] - y, after[0] - x) -
          Math.atan2(y - before[1], x - before[0]);
        const isCoast = x > 5 && y > 5 && y < 995;
        return isCoast ? Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) : 0;
      }),
    );
    expect(sharpest).toBeLessThan(Math.PI / 2);
  });

  it("stays close to the real coast, and still fills the corners of the map", () => {
    for (const point of ring.filter(([x]) => x > 300))
      expect(toCoast(point)).toBeLessThan(5);
    expect(ring).toContainEqual([0, 0]);
    expect(ring).toContainEqual([0, 1000]);
  });

  it("ends where it starts", () => {
    expect(ring.at(-1)).toEqual(ring[0]);
  });
});
