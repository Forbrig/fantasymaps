import { readFileSync } from "node:fs";
import { it } from "vitest";
import { answers, check } from "./check";

it("Westeros, painted", async () => {
  const map = answers("westeros-painted");
  const picture = readFileSync(`public/maps/${map.picture}`);
  await check("westeros-painted", "Westeros, painted", map, picture, map.names);
});
