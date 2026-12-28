import type { EditorMap, Outline, ShapeKind } from "@/types/editorMap";
import type { Place, PlaceCategory } from "@/types/place";
import type { WorldMap } from "@/types/worldMap";
import { pixelToLngLat } from "@/lib/mapBounds";
import { biggestRing, labelPoint, simplify } from "./geometry";

const WHAT_IT_IS: Record<ShapeKind, string> = {
  water: "Water",
  forest: "A forest",
  mountains: "Mountains",
  region: "A region",
};

/**
 * Turns a finished map into one that readers can open. Every named shape
 * becomes a region, and every other name becomes a place. `picture` is the
 * address of the map's picture.
 */
export function toWorldMap(map: EditorMap, picture: string): WorldMap {
  const { id, title, book, width, height } = map;
  const place = (
    key: string,
    name: string,
    [x, y]: [number, number],
    category: PlaceCategory,
    summary: string,
  ): Place => {
    const [lng, lat] = pixelToLngLat(map, x, y);
    return {
      id: `${id}-${key}`,
      name,
      lng,
      lat,
      category,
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
    hasDrawnNames: !!map.names?.length,
    places: [
      ...shapes.map(({ id: key, name, kind, outline }) =>
        place(key, name, labelPoint(outline), "region", WHAT_IT_IS[kind]),
      ),
      // The pin goes right under the name, so it doesn't cover it
      ...names.map(({ id: key, text, x, y, height: size }) =>
        place(key, text, [x, Math.min(height, y + size)], "landmark", "A place on this map."),
      ),
    ],
    regions: shapes.map(({ name, outline }) => ({
      name,
      coordinates: border(outline),
    })),
  };
}
