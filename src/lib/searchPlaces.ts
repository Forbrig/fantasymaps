import type { Place } from "@/types/place";

/** The way people type: "Lothlórien" is "lothlorien", and "Helm's Deep" is "helms deep". */
export const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f'’*]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

/** Lower is better. Names come before tags, and tags before the text about a place. */
function rank(place: Place, query: string): number {
  const name = plain(place.name);
  if (name === query) return 0;
  if (name.startsWith(query)) return 1;
  if (name.includes(query)) return 2;
  if (place.tags.some((tag) => plain(tag).includes(query))) return 3;
  // Only from the start of a word, and not for the first few letters
  if (query.length < 4) return Infinity;
  if (` ${plain(place.loreSummary)}`.includes(` ${query}`)) return 4;
  if (` ${plain(place.loreBody)}`.includes(` ${query}`)) return 5;
  return Infinity;
}

/** Places that match a search, best match first. */
export function searchPlaces(places: Place[], text: string): Place[] {
  const query = plain(text);
  if (!query) return [];
  return places
    .map((place) => ({ place, rank: rank(place, query) }))
    .filter((r) => r.rank < Infinity)
    .sort((a, b) => a.rank - b.rank)
    .map((r) => r.place);
}
