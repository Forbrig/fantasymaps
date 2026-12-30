import sharp from "sharp";
import { it } from "vitest";
import { middleEarth } from "@/data/maps/middleEarth";
import { answers, check } from "./check";
import { writeNames } from "./writeNames";

// Old pictures have lost their black and white
it("Middle-earth with names, faded", async () => {
  const map = answers("middle-earth");
  const { picture, names } = await writeNames(`public/maps/${map.picture}`, middleEarth);
  const faded = await sharp(picture).removeAlpha().linear(0.55, 100).png().toBuffer();
  await check("middle-earth-names-faded", "Middle-earth, with names, faded", map, faded, names);
});
