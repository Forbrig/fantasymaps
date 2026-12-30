import { describe, expect, it } from "vitest";
import { visiblePlaces } from "@/lib/visiblePlaces";
import { middleEarth } from "@/data/maps/middleEarth";
import type { PlaceCategory } from "@/types/place";

const { places } = middleEarth;

describe("visiblePlaces", () => {
  it("shows only the chosen categories", () => {
    const shown = visiblePlaces(places, new Set<PlaceCategory>(["region"]));
    expect(shown.map((p) => p.name)).toContain("Mordor");
    expect(shown.map((p) => p.name)).not.toContain("Rivendell");
  });

  it("always shows the place someone opened", () => {
    const { id } = places.find((p) => p.name === "Rivendell")!;
    const shown = visiblePlaces(places, new Set(["river"]), id);
    expect(shown.map((p) => p.name)).toContain("Rivendell");
  });
});
