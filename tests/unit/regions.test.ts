import { describe, expect, it } from "vitest";
import { BUILT_IN_MAPS } from "@/data/maps";
import { middleEarth } from "@/data/maps/middleEarth";
import { regionAt } from "@/lib/regions";

describe.each(BUILT_IN_MAPS)("regions of $title", (map) => {
  const regions = map.places.filter((p) => p.category === "region");

  it("has a border for every region, and lore for every border", () => {
    expect(map.regions.map((r) => r.name).sort()).toEqual(
      regions.map((p) => p.name).sort(),
    );
  });

  it("keeps the name of each region inside its border", () => {
    for (const region of regions) {
      expect(regionAt(map, region.lng, region.lat)?.name).toBe(region.name);
    }
  });
});

it("knows which region a place is in", () => {
  const at = (name: string) => {
    const place = middleEarth.places.find((p) => p.name === name)!;
    return regionAt(middleEarth, place.lng, place.lat)?.name;
  };
  expect(at("Mount Doom")).toBe("Mordor");
  expect(at("Hobbiton")).toBe("The Shire");
  expect(at("Rivendell")).toBeUndefined();
});
