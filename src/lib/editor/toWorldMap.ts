import type { EditorMap, Outline, ShapeKind } from "@/types/editorMap";
import type { Place } from "@/types/place";
import type { WorldMap } from "@/types/worldMap";
import { pixelToLngLat } from "@/lib/mapBounds";
import { biggestRing, labelPoint, simplify } from "./geometry";
import { kindsOf, type NameKind } from "./nameKinds";

const KIND_OF_SHAPE: Record<ShapeKind, NameKind> = {
  water: { category: "water", rank: 3 },
  forest: { category: "forest", rank: 4 },
  mountains: { category: "mountain", rank: 4 },
  region: { category: "region", rank: 2 },
};
const WHAT_IT_IS: Record<ShapeKind, string> = {
  water: "Water",
  forest: "A forest",
  mountains: "Mountains",
  region: "A region",
};

/**
 * Turns a finished map into one that readers can open. Every named shape
 * becomes an area, and every other name becomes a place of the kind that its
 * lettering says. `picture` is the address of the map's picture.
 */
export function toWorldMap(map: EditorMap, picture: string): WorldMap {
  const { id, title, book, width, height } = map;
  const place = (
    key: string,
    name: string,
    [x, y]: [number, number],
    { category, rank }: NameKind,
    summary: string,
  ): Place => {
    const [lng, lat] = pixelToLngLat(map, x, y);
    return {
      id: `${id}-${key}`,
      name,
      lng,
      lat,
      category,
      rank,
      loreSummary: summary,
      loreBody: "",
      tags: [],
    };
  };

  const shapes = map.shapes.filter((shape) => shape.name);
  const used = new Set(shapes.map((shape) => shape.name.toLowerCase()));
  const names = (map.names ?? []).filter(
    (name) => !used.has(name.text.toLowerCase()),
  );

  const kinds = kindsOf(map.names ?? []);
  /** A shape shows as early as its name on the picture says */
  const kindOfShape = (kind: ShapeKind, text: string): NameKind => {
    const written = map.names?.find(
      (name) => name.text.toLowerCase() === text.toLowerCase(),
    );
    const usual = KIND_OF_SHAPE[kind];
    const rank = written?.style || written?.group ? kinds.get(written.id)!.rank : usual.rank;
    return { ...usual, rank };
  };

  const border = (outline: Outline) =>
    simplify(biggestRing(outline), 1)
      .slice(0, -1)
      .map(([x, y]) => pixelToLngLat(map, x, y));

  return {
    id,
    title: title || "Untitled map",
    book,
    picture,
    minimap: picture,
    width,
    height,
    drawing: {
      shapes: map.shapes.map(({ kind, outline }) => ({ kind, outline })),
      lines: [],
      ...(map.symbols && {
        symbols: map.symbols.map(({ symbol, x, y, size }) => ({ symbol, x, y, size })),
      }),
    },
    hasNamesOnPicture: !!map.names?.length,
    places: [
      ...shapes.map(({ id: key, name, kind, outline }) =>
        place(key, name, labelPoint(outline), kindOfShape(kind, name), WHAT_IT_IS[kind]),
      ),
      ...names.map((name) =>
        place(
          name.id,
          name.text,
          [name.x, name.y],
          kinds.get(name.id)!,
          "A place on this map.",
        ),
      ),
    ],
    regions: shapes.map(({ name, outline }) => ({
      name,
      coordinates: border(outline),
    })),
  };
}
