import { describe, expect, it } from "vitest";
import { BUILT_IN_MAPS } from "@/data/maps";
import { drawnStyle, isDrawn, SYMBOLS, symbolPoints } from "@/lib/drawnMap";
import { shoreOf } from "@/lib/waves";
import type { Outline, Point } from "@/types/editorMap";
import type { WorldMap } from "@/types/worldMap";

const square = (x: number, y: number, size: number): Outline => [
  [[[x, y], [x + size, y], [x + size, y + size], [x, y + size], [x, y]]],
];
const base: WorldMap = {
  id: "m", title: "M", book: "", picture: "/p.jpg", minimap: "/p.jpg",
  width: 1400, height: 1000, places: [], regions: [],
};
const map = {
  ...base,
  drawing: {
    shapes: [
      { kind: "forest" as const, outline: square(100, 100, 100) },
      { kind: "mountains" as const, outline: square(400, 400, 4) },
      { kind: "water" as const, outline: square(700, 700, 200) },
    ],
    lines: square(10, 10, 5),
  },
};

describe("a drawn map", () => {
  it("never needs the picture", () => {
    expect(JSON.stringify(drawnStyle(map))).not.toContain("p.jpg");
  });

  it("fills forests with trees, and gives even a tiny mountain one peak", () => {
    const symbols = symbolPoints(map).features.map((f) => f.properties!.symbol);
    expect(symbols.filter((s) => s === "tree").length).toBeGreaterThan(30);
    expect(symbols.filter((s) => s === "peak")).toHaveLength(1);
  });

  it("draws the front trees over the ones behind", () => {
    const rows = symbolPoints(map).features.map((f) => f.properties!.y);
    expect(rows).toEqual([...rows].sort((a, b) => a - b));
  });

  it("draws trees over mountains, because the last symbol ends up on top", () => {
    expect(Object.keys(SYMBOLS)).toEqual(["peak", "tree"]);
  });

  it("draws no coast along the edge of the map", () => {
    const sea: Point[] = [[0, 0], [500, 0], [520, 400], [480, 700], [500, 1000], [0, 1000], [0, 0]];
    expect(shoreOf(sea, map)).toEqual([
      [[500, 0], [520, 400], [480, 700], [500, 1000]],
    ]);
  });

  it("keeps lines as thick as the picture shows them, also when it is tall", () => {
    const widthAtMostZoom = (size: { width: number; height: number }) => {
      const layer = drawnStyle({ ...map, ...size }).layers.find((l) => l.id === "shore")!;
      return (layer.paint as { "line-width": number[] })["line-width"].at(-1)!;
    };
    const wide = widthAtMostZoom({ width: 1400, height: 1000 });
    expect(widthAtMostZoom({ width: 1400, height: 2800 })).toBeCloseTo(wide / 2);
  });

  it("is what the built-in maps are", () => {
    expect(BUILT_IN_MAPS.every(isDrawn)).toBe(true);
  });
});
