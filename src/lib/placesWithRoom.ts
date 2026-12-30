import { isArea, type Place, rankOf } from "@/types/place";

/**
 * How a place shows: "title" is a big name of an area, "name" a small one,
 * "pin" has a dot too, and "dot" is a pin without room for its name.
 */
export type PlaceLook = "title" | "name" | "pin" | "dot";

interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** Width of a letter and height of everything, in pixels */
const SIZES: Record<PlaceLook, { letter: number; height: number }> = {
  title: { letter: 15, height: 24 },
  name: { letter: 9.5, height: 16 },
  pin: { letter: 9.5, height: 36 },
  dot: { letter: 0, height: 10 },
};
/** Empty space around a name, by rank. Small places need more, or they fill the map. */
const SPACE = [0, 4, 4, 4, 10, 16, 16];

/** Where a place is on a map of this zoom, in screen pixels. Moving the map changes nothing here. */
function spotOf({ lng, lat }: Place, zoom: number) {
  const world = 512 * 2 ** zoom;
  const north = Math.asinh(Math.tan((lat * Math.PI) / 180)) / (2 * Math.PI);
  return { x: (lng / 360) * world, y: -north * world };
}

function boxOf(place: Place, look: PlaceLook, zoom: number): Box {
  const { x, y } = spotOf(place, zoom);
  const { letter, height } = SIZES[look];
  const width = Math.max(place.name.length * letter, 10);
  // The dot of a pin is above the middle, and stays there without the name
  const middle = look === "dot" ? y - 9 : y;
  return {
    left: x - width / 2,
    right: x + width / 2,
    top: middle - height / 2,
    bottom: middle + height / 2,
  };
}

const touches = (a: Box, b: Box, space: number) =>
  a.left - space < b.right &&
  a.right + space > b.left &&
  a.top - space < b.bottom &&
  a.bottom + space > b.top;

/**
 * Which places show at a zoom, and how. The most important names get their
 * room first. A place without room keeps a dot, and an area shows nothing. Closer
 * in there is more room, so more names show.
 */
export function placesWithRoom(
  places: Place[],
  zoom: number,
  selectedId: string | null = null,
): { place: Place; look: PlaceLook }[] {
  // The same names stay during a small change of zoom
  const step = Math.floor(zoom * 10) / 10;
  const isSelected = ({ id }: Place) => id === selectedId;
  const order = [...places].sort(
    (a, b) =>
      Number(isSelected(b)) - Number(isSelected(a)) || rankOf(a) - rankOf(b),
  );

  const taken: Box[] = [];
  const looks = new Map<Place, PlaceLook>();
  const hasRoom = (box: Box, space: number) =>
    taken.every((other) => !touches(box, other, space));
  for (const place of order) {
    const rank = rankOf(place);
    const look = !isArea(place) ? "pin" : rank <= 2 ? "title" : "name";
    const box = boxOf(place, look, step);
    if (!isSelected(place) && !hasRoom(box, SPACE[rank])) continue;
    looks.set(place, look);
    taken.push(box);
  }
  for (const place of order) {
    if (looks.has(place) || isArea(place)) continue;
    const box = boxOf(place, "dot", step);
    if (!hasRoom(box, 2)) continue;
    looks.set(place, "dot");
    taken.push(box);
  }
  // In their own order, so the keyboard goes through them the same way at every zoom
  return places.flatMap((place) => {
    const look = looks.get(place);
    return look ? { place, look } : [];
  });
}
