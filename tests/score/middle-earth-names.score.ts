import { it } from "vitest";
import { middleEarth } from "@/data/maps/middleEarth";
import { answers, check } from "./check";
import { writeNames } from "./writeNames";

it("Middle-earth with names", async () => {
  const map = answers("middle-earth");
  const file = `public/maps/${map.picture}`;
  const { picture, names } = await writeNames(file, middleEarth);
  await check("middle-earth-names", "Middle-earth, with names over it", map, picture, names);
});
