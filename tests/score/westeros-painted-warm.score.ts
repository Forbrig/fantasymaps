import sharp from "sharp";
import { it } from "vitest";
import { answers, check } from "./check";

// Many fantasy maps look like old, yellowed paper
it("Westeros, painted, yellowed", async () => {
  const map = answers("westeros-painted");
  const warm = await sharp(`public/maps/${map.picture}`)
    .removeAlpha()
    .linear([1.05, 0.95, 0.7], [0, 0, 0])
    .png()
    .toBuffer();
  await check("westeros-painted-warm", "Westeros, painted, yellowed", map, warm, map.names);
});
