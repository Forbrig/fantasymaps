import type { Place } from "@/types/place";

/** Lower is better. Matches in the name always come before matches in the tags. */
function rank(place: Place, query: string): number {
  const name = place.name.toLowerCase();
  if (name === query) return 0;
  if (name.startsWith(query)) return 1;
  if (name.includes(query)) return 2;
  if (place.tags.some((t) => t.toLowerCase().includes(query))) return 3;
  return Infinity;
}

/** Places that match a search, best match first. */
export function searchPlaces(places: Place[], text: string): Place[] {
  const query = text.trim().toLowerCase();
  if (!query) return [];
  return places
    .map((place) => ({ place, rank: rank(place, query) }))
    .filter((r) => r.rank < Infinity)
    .sort((a, b) => a.rank - b.rank)
    .map((r) => r.place);
}
