import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BUILT_IN_MAPS } from "@/data/maps";
import { mapBounds, mapMaxLat, pixelToLngLat } from "@/lib/mapBounds";

describe.each(BUILT_IN_MAPS)("$title", (map) => {
  it("has its pictures", () => {
    expect(existsSync("public" + map.picture)).toBe(true);
    expect(existsSync("public" + map.minimap)).toBe(true);
  });

  it("keeps every place on the picture", () => {
    const [west, south, east, north] = mapBounds(map);
    for (const { lng, lat } of map.places) {
      expect(lng > west && lng < east && lat > south && lat < north).toBe(true);
    }
  });
});

it("never uses the same place id twice, so bookmarks stay apart", () => {
  const ids = BUILT_IN_MAPS.flatMap((m) => m.places.map((p) => p.id));
  expect(new Set(ids).size).toBe(ids.length);
});

it("turns picture pixels into map positions", () => {
  const size = { width: 3525, height: 2475 };
  expect(mapMaxLat(size)).toBeCloseTo(77.43, 1);
  expect(pixelToLngLat(size, 0, 0)).toEqual([-180, mapMaxLat(size)]);
  const [lng, lat] = pixelToLngLat(size, 3525 / 2, 2475 / 2);
  expect(lng).toBeCloseTo(0);
  expect(lat).toBeCloseTo(0);
});
