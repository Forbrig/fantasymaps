import { describe, expect, it } from "vitest";
import { REGIONS, regionAt } from "@/lib/regions";
import { SEED_PLACES } from "@/types/place";

const regions = SEED_PLACES.filter((p) => p.category === "region");
const place = (name: string) => SEED_PLACES.find((p) => p.name === name)!;

describe("regions", () => {
  it("has a border for every region, and lore for every border", () => {
    expect(REGIONS.map((r) => r.name).sort()).toEqual(
      regions.map((p) => p.name).sort(),
    );
  });

  it("keeps the name of each region inside its border", () => {
    for (const region of regions) {
      expect(regionAt(region.lng, region.lat)?.name).toBe(region.name);
    }
  });

  it("knows which region a place is in", () => {
    const at = (name: string) => regionAt(place(name).lng, place(name).lat);
    expect(at("Mount Doom")?.name).toBe("Mordor");
    expect(at("Hobbiton")?.name).toBe("The Shire");
    expect(at("Rivendell")).toBeUndefined();
  });
});
