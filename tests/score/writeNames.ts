import sharp from "sharp";
import { pixelToLngLat } from "@/lib/mapBounds";
import type { MapName } from "@/types/editorMap";
import type { WorldMap } from "@/types/worldMap";

/**
 * Writes the names of a map straight over its drawing, the way many maps have
 * them. A name can cover a coast, a mountain or a wood.
 */
export async function writeNames(file: string, { places, width, height }: WorldMap) {
  const middle = pixelToLngLat({ width, height }, width / 2, height / 2);
  const [right, bottom] = pixelToLngLat({ width, height }, width, height);
  const flat = (lat: number) => Math.asinh(Math.tan((lat * Math.PI) / 180));
  const written = await Promise.all(
    places.map(async ({ id, name, lng, lat, category }) => {
      const isRegion = category === "region";
      const text = isRegion ? name.toUpperCase() : name;
      const { data, info } = await sharp({
        text: {
          text: `<span foreground="#1c1610">${text}</span>`,
          font: `serif bold ${isRegion ? 90 : 50}`,
          rgba: true,
        },
      })
        .png()
        .toBuffer({ resolveWithObject: true });
      const x = (width / 2) * (1 + (lng - middle[0]) / (right - middle[0]));
      const y = (height / 2) * (1 + flat(lat) / flat(bottom));
      const left = Math.round(Math.min(width - info.width, Math.max(0, x - info.width / 2)));
      const top = Math.round(Math.min(height - info.height, Math.max(0, y - info.height / 2)));
      const box: MapName = {
        id,
        text,
        x: left + info.width / 2,
        y: top + info.height / 2,
        // The reader leaves a little room around the letters
        width: info.width + 12,
        height: info.height + 12,
        angle: 0,
      };
      return { box, layer: { input: data, left, top } };
    }),
  );
  return {
    picture: await sharp(file)
      .composite(written.map(({ layer }) => layer))
      .png()
      .toBuffer(),
    names: written.map(({ box }) => box),
  };
}
