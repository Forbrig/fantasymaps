import { describe, expect, it } from "vitest";
import { BUILT_IN_MAPS } from "@/data/maps";
import { placesWithRoom } from "@/lib/placesWithRoom";
import type { Place, PlaceCategory, PlaceRank } from "@/types/place";

const place = (
  name: string, lng: number, category: PlaceCategory = "town", rank?: PlaceRank,
): Place => ({
  id: name, name, lng, lat: 0, category, rank, loreSummary: "", loreBody: "", tags: [],
});
const looks = (...args: Parameters<typeof placesWithRoom>) =>
  placesWithRoom(...args).map(({ place, look }) => `${place.name}: ${look}`);

describe("which names show", () => {
  const north = place("The North", 0, "region");
  const hornwood = place("Hornwood", 20);
  const winterfell = place("Winterfell", 18, "city");

  it("gives room to the most important names first", () => {
    // At zoom 0 the whole world is 512 pixels wide
    expect(looks([hornwood, north, winterfell], 0)).toEqual(["The North: title"]);
    expect(looks([hornwood, winterfell], 2)).toEqual(["Winterfell: pin"]);
  });

  it("shows more names closer in, and a dot before there is room for the name", () => {
    const towns = [winterfell, place("Hornwood", 28)];
    expect(looks(towns, 1)).toEqual(["Winterfell: pin"]);
    expect(looks(towns, 2)).toEqual(["Winterfell: pin", "Hornwood: dot"]);
    expect(looks(towns, 3)).toEqual(["Winterfell: pin", "Hornwood: pin"]);
  });

  it("always shows the selected place, with its name", () => {
    expect(looks([hornwood, north], 0, "Hornwood")).toEqual(["Hornwood: pin"]);
  });

  it("follows the rank of a place before its category", () => {
    const small = place("Mander", 0, "water", 5);
    expect(looks([small, place("Oldtown", 1, "city")], 0)).toEqual(["Oldtown: pin"]);
    expect(looks([place("Westeros", 0, "region", 1), north], 0)).toEqual(["Westeros: title"]);
  });

  it("never loses a place of a built-in map when zoomed in", () => {
    for (const { places } of BUILT_IN_MAPS)
      expect(placesWithRoom(places, 6)).toHaveLength(places.length);
  });
});
