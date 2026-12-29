import { readFileSync } from "node:fs";
import { it } from "vitest";
import { answers, check } from "./check";

// An ink drawing. The Westeros in the app is another picture.
it("Westeros", async () => {
  const map = answers("westeros");
  const picture = readFileSync(`public/maps/${map.picture}`);
  await check("westeros", "Westeros", map, picture, map.names);
});
