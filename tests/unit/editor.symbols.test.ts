import { describe, expect, it } from "vitest";
import { symbolPoints } from "@/lib/drawnMap";
import { packSymbols, symbolsFor, syncSymbols, unpackSymbols, withSymbols } from "@/lib/editor/symbols";
import type { EditorMap, MapShape, PlacedSymbol } from "@/types/editorMap";
import type { WorldMap } from "@/types/worldMap";

const square = (id: string, kind: MapShape["kind"], x: number, side = 200): MapShape => ({
  id,
  kind,
  name: "",
  outline: [[[[x, 100], [x + side, 100], [x + side, 100 + side], [x, 100 + side], [x, 100]]]],
});
const shapes = [square("sea", "water", 0), square("hills", "mountains", 300), square("wood", "forest", 600)];
const symbols: PlacedSymbol[] = [
  { id: "a", symbol: "peak", x: 310.5, y: 120, size: 28, name: "", area: "hills" },
  { id: "b", symbol: "tree", x: 640, y: 150.3, size: 17, name: "", area: "wood" },
  { id: "c", symbol: "peak", x: 900, y: 50, size: 60, name: "Lonely Mountain", area: null },
];
const map = { width: 1400, height: 1000, shapes };

describe("symbols in their short form", () => {
  it("come back as they were, but for their ids", () => {
    const back = unpackSymbols(packSymbols(symbols, shapes), shapes);
    expect(back.map(({ id, ...rest }) => rest)).toEqual(symbols.map(({ id, ...rest }) => rest));
  });

  it("are a few numbers each, and only landmarks carry a name", () => {
    expect(packSymbols(symbols, shapes)).toEqual({
      symbols: [[0, 310.5, 120, 28, 1], [1, 640, 150.3, 17, 2], [0, 900, 50, 60, -1]],
      named: [[2, "Lonely Mountain"]],
    });
  });

  it("keep places to a tenth of a pixel", () => {
    const [[, x, y, size]] = packSymbols([{ ...symbols[0], x: 1.2345, y: 9.99, size: 28.04 }], shapes).symbols;
    expect([x, y, size]).toEqual([1.2, 10, 28]);
  });

  it("stand alone when their area is gone", () => {
    const [first] = unpackSymbols(packSymbols(symbols, shapes), shapes);
    expect(first.area).toBe("hills");
    expect(packSymbols(symbols, [shapes[0]]).symbols.map((s) => s[4])).toEqual([-1, -1, -1]);
  });

  it("get ids that differ", () => {
    const ids = unpackSymbols(packSymbols(symbols, shapes), shapes).map((s) => s.id);
    expect(new Set(ids).size).toBe(3);
  });
});

describe("symbols for a map from before they were saved", () => {
  it("stand where the app drew them", () => {
    const world = { ...map, drawing: { shapes, lines: [] } } as unknown as WorldMap & { drawing: object };
    const drawn = symbolPoints(world as never).features;
    const made = symbolsFor(map);
    expect(made.length).toBe(drawn.length);
    expect(made.length).toBeGreaterThan(50);
    expect(made.filter((s) => s.symbol === "peak").length).toBe(drawn.filter((f) => f.properties!.symbol === "peak").length);
  });

  it("belong to their area and have the usual size", () => {
    const made = symbolsFor(map);
    for (const s of made) {
      expect(s.area).toBe(s.symbol === "peak" ? "hills" : "wood");
      expect(s.size).toBe(s.symbol === "peak" ? 28 : 17);
      expect(s.name).toBe("");
      expect(s.x).toBeGreaterThan(s.symbol === "peak" ? 300 : 600);
    }
    expect(new Set(made.map((s) => s.id)).size).toBe(made.length);
  });

  it("are bigger on a bigger picture's pixels, so they look the same", () => {
    const twice = { width: 2800, height: 2000, shapes: [square("hills", "mountains", 600, 400)] };
    const once = { width: 1400, height: 1000, shapes: [square("hills", "mountains", 300, 200)] };
    expect(symbolsFor(twice).length).toBe(symbolsFor(once).length);
    expect(symbolsFor(twice)[0].size).toBe(28);
  });

  it("fills an old map once, and leaves a new one alone", () => {
    const old = { ...map } as unknown as EditorMap;
    const filled = withSymbols(old);
    expect(filled.symbols).toEqual(symbolsFor(map));
    expect(old.symbols).toBeUndefined();
    const emptied = { ...old, symbols: [] };
    expect(withSymbols(emptied)).toBe(emptied);
  });
});

describe("symbols when the areas change", () => {
  const before = withSymbols({ ...map, symbols: undefined } as unknown as EditorMap);
  const alone: PlacedSymbol = { id: "x", symbol: "peak", x: 5, y: 5, size: 60, name: "Erebor", area: null };
  const start = { ...before, symbols: [...before.symbols!, alone] };
  const of = (result: EditorMap, area: string | null) => result.symbols!.filter((s) => s.area === area);

  it("stay the same when the areas do", () => {
    const after = { ...start, title: "New" };
    expect(syncSymbols(start, after)).toBe(after);
  });

  it("keep their places in an area that did not change", () => {
    const after = syncSymbols(start, { ...start, shapes: [...shapes, square("new", "forest", 900)] });
    expect(of(after, "hills")).toEqual(of(start, "hills"));
    expect(of(after, "wood")).toEqual(of(start, "wood"));
    expect(of(after, null)).toEqual([alone]);
  });

  it("fill a new forest with trees", () => {
    const after = syncSymbols(start, { ...start, shapes: [...shapes, square("new", "forest", 900)] });
    // About as many as the other forest of the same size
    expect(of(after, "new").length / of(start, "wood").length).toBeCloseTo(1, 1);
    expect(new Set(after.symbols!.map((s) => s.id)).size).toBe(after.symbols!.length);
  });

  it("fill an area again when its edge changed", () => {
    const smaller = square("wood", "forest", 600, 100);
    const after = syncSymbols(start, { ...start, shapes: [shapes[0], shapes[1], smaller] });
    expect(of(after, "wood").length).toBeLessThan(of(start, "wood").length);
    expect(of(after, "wood").every((s) => s.x < 700 && s.y < 200)).toBe(true);
  });

  it("turn into mountains when a forest does", () => {
    const after = syncSymbols(start, { ...start, shapes: [shapes[0], shapes[1], { ...shapes[2], kind: "mountains" }] });
    expect(of(after, "wood").every((s) => s.symbol === "peak")).toBe(true);
  });

  it("go when their area is removed", () => {
    const after = syncSymbols(start, { ...start, shapes: [shapes[0], shapes[1]] });
    expect(of(after, "wood")).toEqual([]);
    expect(of(after, "hills").length).toBeGreaterThan(0);
  });

  it("are left alone when they were changed themselves, or on a map without any", () => {
    const edited = { ...start, shapes: [shapes[0]], symbols: [alone] };
    expect(syncSymbols(start, edited)).toBe(edited);
    const old = { ...start, symbols: undefined };
    const oldAfter = { ...old, shapes: [shapes[0]] };
    expect(syncSymbols(old, oldAfter)).toBe(oldAfter);
  });
});
