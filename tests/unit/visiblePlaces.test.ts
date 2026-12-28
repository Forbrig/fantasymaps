import { describe, expect, it } from "vitest";
import { visiblePlaces } from "@/lib/visiblePlaces";
import { SEED_PLACES } from "@/types/place";
import type { PlaceCategory } from "@/types/place";

const all = new Set(SEED_PLACES.map((p) => p.category));
const names = (zoom: number, categories: Set<PlaceCategory> = all) =>
  visiblePlaces(SEED_PLACES, zoom, categories).map((p) => p.name);

describe("visiblePlaces", () => {
  it("shows villages only when zoomed in", () => {
    expect(names(1)).toContain("Rivendell");
    expect(names(1)).not.toContain("Hobbiton");
    expect(names(3)).toContain("Hobbiton");
  });

  it("shows only the chosen categories", () => {
    const regions = names(3, new Set<PlaceCategory>(["region"]));
    expect(regions).toContain("Mordor");
    expect(regions).not.toContain("Rivendell");
  });
});
