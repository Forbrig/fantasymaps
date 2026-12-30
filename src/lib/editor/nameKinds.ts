import type { MapName, NameGroup, NameStyle } from "@/types/editorMap";
import type { PlaceCategory, PlaceRank } from "@/types/place";

/** What a name belongs to, and how early it shows on the map */
export interface NameKind {
  category: PlaceCategory;
  rank: PlaceRank;
}
export type SortedKind = NameKind & { group: NameGroup };

const KIND_OF_GROUP: Record<NameGroup, NameKind> = {
  continent: { category: "region", rank: 1 },
  kingdom: { category: "region", rank: 2 },
  city: { category: "city", rank: 3 },
  sea: { category: "water", rank: 3 },
  area: { category: "region", rank: 4 },
  forest: { category: "forest", rank: 4 },
  mountains: { category: "mountain", rank: 4 },
  town: { category: "town", rank: 5 },
  river: { category: "water", rank: 5 },
  road: { category: "road", rank: 6 },
  other: { category: "landmark", rank: 4 },
};

const middle = (values: number[]) =>
  [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

/** White letters mean a road only when the names say so too */
const ROAD_WORDS = /road|way|pass\b|street|path|trail/i;
/** Not "hill", because many towns are called that */
const MOUNTAIN_WORDS = /mountains?\b|hills\b|\bered\b|\bephel\b|\bdowns\b|\bpeaks?\b|\bmount\b/i;
/** Only these look the same as the names of mountains */
const CAN_BE_MOUNTAINS: NameGroup[] = ["kingdom", "area", "other"];

/**
 * What each name is, from how it is written. Only a difference says something:
 * blue names are water on a map where most names are black. When all names look
 * the same, only their size counts. What the author says always goes first.
 */
export function kindsOf(names: MapName[]): Map<string, SortedKind> {
  const styled = names.filter((name) => name.style);
  const share = (isSo: (style: NameStyle) => boolean) =>
    styled.filter((name) => isSo(name.style!)).length / styled.length;
  const stands = (color: NameStyle["color"]) => {
    const part = share((style) => style.color === color);
    return part > 0 && part < 0.5;
  };
  const isDarkMap = share((style) => style.color === "dark") >= 0.5;
  const hasBlue = isDarkMap && stands("blue");
  const hasGreen = isDarkMap && stands("green");
  const light = styled.filter((name) => name.style!.color === "light");
  const hasRoads =
    isDarkMap &&
    stands("light") &&
    light.filter((name) => ROAD_WORDS.test(name.text)).length >= light.length / 2;
  // Areas in slanted letters leave the upright ones to cities and towns
  const slanted = share((style) => style.color === "dark" && style.isSlanted);
  const hasAreas = isDarkMap && slanted > 0 && slanted < 0.5;

  const plain = names.filter(
    ({ style }) => !hasAreas || (style?.color === "dark" && !style.isSlanted),
  );
  // Without a style, the box around the name tells its size
  const sizeOf = (name: MapName) =>
    styled.length ? name.style?.size : name.height;
  const usual = middle(plain.flatMap((name) => sizeOf(name) ?? []));

  const byLettering = (name: MapName): NameGroup => {
    const { style } = name;
    const size = (sizeOf(name) ?? usual) / usual;
    if (style?.color === "light" && hasRoads) return "road";
    // The names of rivers are smaller than those of seas
    if (style?.color === "blue" && hasBlue) return size > 0.95 ? "sea" : "river";
    if (style?.color === "green" && hasGreen) return "forest";
    if (size > 2.5) return "continent";
    if (!hasAreas) return size > 1.25 ? "kingdom" : "other";
    if (style?.isSlanted) return "area";
    if (size > 1.65) return "kingdom";
    return size > 1.18 ? "city" : "town";
  };
  const kindOf = (name: MapName): SortedKind => {
    const written = byLettering(name);
    const isMountains =
      CAN_BE_MOUNTAINS.includes(written) && MOUNTAIN_WORDS.test(name.text);
    const group = name.group ?? (isMountains ? "mountains" : written);
    const { category, rank } = KIND_OF_GROUP[group];
    // Mountains in big letters show as early as other names of that size
    const early = group === "mountains" ? KIND_OF_GROUP[written].rank : rank;
    return { group, category, rank: early < rank ? early : rank };
  };
  return new Map(names.map((name) => [name.id, kindOf(name)]));
}

/**
 * Writes down the group of every name. Lettering is compared with the other
 * names, so without this a name could change when others are removed.
 */
export function keepGroups(names: MapName[]): MapName[] {
  // The lettering of an older map is still being read
  if (names.some(({ style }) => style === undefined)) return names;
  const kinds = kindsOf(names);
  return names.map((name) => ({ ...name, group: kinds.get(name.id)!.group }));
}
