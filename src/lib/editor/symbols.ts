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
    id: `${shape.id}-${n}`,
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

/**
 * After the areas of a map changed: a new or changed forest or mountains is
 * filled again, and the symbols of a removed one go. Everything else stays
 * where the author put it.
 */
export function syncSymbols(before: EditorMap, after: EditorMap): EditorMap {
  const { symbols } = after;
  if (!symbols || symbols !== before.symbols || after.shapes === before.shapes) return after;
  const old = new Map(before.shapes.map((shape) => [shape.id, shape]));
  const isSame = (shape: MapShape) =>
    old.get(shape.id)?.outline === shape.outline && old.get(shape.id)?.kind === shape.kind;
  const kept = new Set(after.shapes.filter(isSame).map((shape) => shape.id));
  const changed = after.shapes.filter((shape) => !kept.has(shape.id));
  return {
    ...after,
    symbols: [
      ...symbols.filter((s) => s.area === null || kept.has(s.area)),
      ...symbolsFor({ shapes: changed, width: after.width }),
    ],
  };
}
