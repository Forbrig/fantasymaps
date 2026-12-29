import { describe, expect, it } from "vitest";
import { visiblePlaces } from "@/lib/visiblePlaces";
import { middleEarth } from "@/data/maps/middleEarth";
import type { PlaceCategory } from "@/types/place";

const all = new Set(middleEarth.places.map((p) => p.category));
const names = (zoom: number, categories: Set<PlaceCategory> = all) =>
  visiblePlaces(middleEarth.places, zoom, categories).map((p) => p.name);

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

  it("always shows the place someone opened", () => {
    const { id } = middleEarth.places.find((p) => p.name === "Rivendell")!;
    const shown = visiblePlaces(middleEarth.places, 1, new Set(["river"]), id);
    expect(shown.map((p) => p.name)).toContain("Rivendell");
  });
});
