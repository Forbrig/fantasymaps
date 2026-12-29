import { readFileSync } from "node:fs";
import { it } from "vitest";
import type { Drawing } from "@/types/worldMap";
import { answers, check, read } from "./check";
import { scoreMap } from "./score";

it("Middle-earth", async () => {
  const map = answers("middle-earth");
  const picture = readFileSync(`public/maps/${map.picture}`);
  await check("middle-earth", "Middle-earth", map, picture, map.names);
  const inApp = read<Drawing>("src/data/maps/middle-earth.drawing.json");
  console.log(`The map in the app now: ${scoreMap(inApp.shapes, map).total}`);
});
