import { describe, expect, it } from "vitest";
import { BUILT_IN_MAPS } from "@/data/maps";
import { middleEarth } from "@/data/maps/middleEarth";
import { regionAt } from "@/lib/regions";

describe.each(BUILT_IN_MAPS)("regions of $title", (map) => {
  const regions = map.places.filter((p) => p.category === "region");

  it("has lore for every border", () => {
    expect(regions.map((p) => p.name)).toEqual(
      expect.arrayContaining(map.regions.map((r) => r.name)),
    );
  });

  it("keeps the name of each region inside its border", () => {
    for (const { name } of map.regions) {
      const region = regions.find((p) => p.name === name)!;
      expect(regionAt(map, region.lng, region.lat)?.name).toBe(region.name);
    }
  });
});

it("has a border for every region of Middle-earth", () => {
  const regions = middleEarth.places.filter((p) => p.category === "region");
  expect(middleEarth.regions).toHaveLength(regions.length);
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
