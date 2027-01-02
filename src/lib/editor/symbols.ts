import { SYMBOLS, symbolSpots } from "@/lib/drawnMap";
import type { EditorMap, MapShape, PlacedSymbol } from "@/types/editorMap";

/**
 * How the mountains and trees of a map are kept. A big map has thousands, so
 * in a file each one is only a few numbers.
 */
export interface PackedSymbols {
  /** 1 for a tree and 0 for a mountain, where it is, its size, and the number of its area (-1 for none) */
  symbols: [tree: number, x: number, y: number, size: number, area: number][];
  /** The few that have a name: their number in the list, and the name */
  named: [index: number, name: string][];
}

const short = (value: number) => Math.round(value * 10) / 10;

export function packSymbols(symbols: PlacedSymbol[], shapes: MapShape[]): PackedSymbols {
  const numbers = new Map(shapes.map((shape, n) => [shape.id, n]));
  return {
    symbols: symbols.map((s) => [
      s.symbol === "tree" ? 1 : 0,
      short(s.x),
      short(s.y),
      short(s.size),
      numbers.get(s.area ?? "") ?? -1,
    ]),
    named: symbols.flatMap((s, n): PackedSymbols["named"] => (s.name ? [[n, s.name]] : [])),
  };
}

export function unpackSymbols({ symbols, named }: PackedSymbols, shapes: MapShape[]): PlacedSymbol[] {
  const names = new Map(named);
  return symbols.map(([tree, x, y, size, area], n) => ({
    id: `s${n}`,
    symbol: tree ? "tree" : "peak",
    x,
    y,
    size,
    name: names.get(n) ?? "",
    area: shapes[area]?.id ?? null,
  }));
}

/** The mountains and trees of a map that has only areas, where the app drew them before they were saved */
export const symbolsFor = ({ shapes, width }: Pick<EditorMap, "shapes" | "width">): PlacedSymbol[] =>
  symbolSpots(shapes, width).map(({ symbol, spot: [x, y], shape }, n) => ({
    id: `s${n}`,
    symbol,
    x,
    y,
    size: SYMBOLS[symbol].size,
    name: "",
    area: shape.id,
  }));

/** A map from before symbols were saved gets them. Any other map stays as it is. */
export const withSymbols = (map: EditorMap): EditorMap =>
  map.symbols ? map : { ...map, symbols: symbolsFor(map) };
