import { describe, expect, it } from "vitest";
import { combine } from "@/lib/editor/combine";
import { isInside, outlineArea, ringArea } from "@/lib/editor/geometry";
import type { Outline, Point, Ring } from "@/types/editorMap";

const ring = (points: Point[]): Ring => [...points, points[0]];
const square = (x: number, y: number, size: number): Outline => [
  [ring([[x, y], [x + size, y], [x + size, y + size], [x, y + size]])],
];
/** A coast with many small bends */
const coast: Outline = [
  [
    ring(
      Array.from({ length: 300 }, (_, i): Point => {
        const turn = (i / 300) * 2 * Math.PI;
        const far = 500 + 20 * Math.sin(i * 1.7);
        return [600 + far * Math.cos(turn), 600 + far * Math.sin(turn)];
      }),
    ),
  ],
];
const area = (outline: Outline) =>
  outline.reduce(
    (sum, [border, ...holes]) =>
      sum + ringArea(border) - holes.reduce((all, hole) => all + ringArea(hole), 0),
    0,
  );

describe("combining a shape with a brush stroke", () => {
  it("keeps every point that the brush didn't touch, however often it paints", () => {
    let shape = coast;
    for (let i = 0; i < 30; i++)
      shape = combine(shape, square(1080 + i * 0.7, 590 + i * 0.3, 60), i % 2 ? "remove" : "add");
    const points = new Set(shape.flat(2).map(String));
    const far = coast[0][0].filter(([x]) => x < 1000);
    expect(far.length).toBeGreaterThan(200);
    expect(far.every((point) => points.has(String(point)))).toBe(true);
  });

  it("adds to the edge, and cuts from it", () => {
    const shape = square(0, 0, 100);
    const more = combine(shape, square(80, 40, 40), "add");
    expect(more).toHaveLength(1);
    expect(area(more)).toBeCloseTo(100 * 100 + 20 * 40, 0);
    const less = combine(shape, square(80, 40, 40), "remove");
    expect(area(less)).toBeCloseTo(100 * 100 - 20 * 40, 0);
    expect(isInside([90, 60], less)).toBe(false);
  });

  it("makes a hole, and fills it again", () => {
    const holed = combine(square(0, 0, 100), square(40, 40, 20), "remove");
    expect(holed).toHaveLength(1);
    expect(holed[0]).toHaveLength(2);
    expect(isInside([50, 50], holed)).toBe(false);
    const filled = combine(holed, square(35, 35, 30), "add");
    expect(filled[0]).toHaveLength(1);
    expect(outlineArea(filled)).toBeCloseTo(100 * 100, 0);
  });

  it("cuts a shape in two, and joins it again", () => {
    const bar: Outline = [[ring([[45, -10], [55, -10], [55, 110], [45, 110]])]];
    const halves = combine(square(0, 0, 100), bar, "remove");
    expect(halves).toHaveLength(2);
    expect(combine(halves, square(40, 40, 20), "add")).toHaveLength(1);
  });

  it("adds a separate part, and leaves nothing when all of it is wiped", () => {
    expect(combine(square(0, 0, 100), square(200, 0, 20), "add")).toHaveLength(2);
    expect(combine(square(0, 0, 100), square(-10, -10, 150), "remove")).toEqual([]);
  });

  it("can paint the same spot twice", () => {
    const once = combine(square(0, 0, 100), square(90, 20, 30), "add");
    const twice = combine(once, square(90, 20, 30), "add");
    expect(area(once)).toBeCloseTo(100 * 100 + 20 * 30, -1);
    expect(area(twice)).toBeCloseTo(area(once), -1);
    expect(twice).toHaveLength(1);
  });
});
