import { describe, expect, it } from "vitest";
import {
  isInside,
  labelPoint,
  nameAreas,
  outlineArea,
  outlinePath,
  simplify,
} from "@/lib/editor/geometry";
import { traceGrid } from "@/lib/editor/traceGrid";
import type { Outline, Point } from "@/types/editorMap";

const square = (x: number, y: number, size: number): Point[] => [
  [x, y],
  [x + size, y],
  [x + size, y + size],
  [x, y + size],
  [x, y],
];
const withHole: Outline = [[square(0, 0, 10), square(4, 4, 2)]];

describe("geometry", () => {
  it("knows what is inside, and that a hole isn't", () => {
    expect(isInside([1, 1], withHole)).toBe(true);
    expect(isInside([5, 5], withHole)).toBe(false);
    expect(isInside([11, 5], withHole)).toBe(false);
  });

  it("puts a label inside a bent shape, not in its empty middle", () => {
    const corner: Outline = [
      [[[0, 0], [10, 0], [10, 2], [2, 2], [2, 10], [0, 10], [0, 0]]],
    ];
    expect(isInside(labelPoint(corner), corner)).toBe(true);
  });

  it("drops points that don't change a line", () => {
    expect(simplify([[0, 0], [5, 0.1], [10, 0]], 1)).toEqual([[0, 0], [10, 0]]);
    expect(simplify([[0, 0], [5, 4], [10, 0]], 1)).toHaveLength(3);
  });

  it("writes a closed path for every ring", () => {
    expect(outlinePath(withHole).match(/Z/g)).toHaveLength(2);
  });
});

describe("traceGrid", () => {
  it("draws around the filled cells, in picture pixels", () => {
    const values = Array.from({ length: 400 }, (_, i) => {
      const [x, y] = [i % 20, Math.floor(i / 20)];
      return x >= 5 && x < 15 && y >= 5 && y < 15 ? 1 : -1;
    });
    const outline = traceGrid({
      values, width: 20, height: 20, cell: 3, origin: [100, 200],
    });
    expect(outline).toHaveLength(1);
    expect(outlineArea(outline)).toBeGreaterThan(800);
    expect(outlineArea(outline)).toBeLessThan(1000);
    expect(isInside([130, 230], outline)).toBe(true);
  });

  it("finds nothing in an empty grid", () => {
    const values = new Array(100).fill(-1);
    expect(traceGrid({ values, width: 10, height: 10, cell: 1 })).toEqual([]);
  });
});

describe("nameAreas", () => {
  it("gives every name its own size, wherever it is in the list", () => {
    const name = { id: "", text: "", x: 50, y: 50, width: 40, height: 10, angle: 0 };
    const areas = nameAreas(Array.from({ length: 30 }, () => name));
    expect(areas.map(outlineArea)).toEqual(Array(30).fill(400));
  });
});
