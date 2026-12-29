import { pixelToLngLat } from "@/lib/mapBounds";
import type { Point } from "@/types/editorMap";
import type { Box } from "./geometry";

/** Which part of the picture the editor shows: screen = picture × scale + (x, y) */
export interface StageView {
  x: number;
  y: number;
  scale: number;
}

const MIN_SCALE = 0.05;
const MAX_SCALE = 8;

/** Fits a part of the picture in the space there is, in the middle. */
export function fitBox(
  box: Box,
  width: number,
  height: number,
  maxScale = MAX_SCALE,
): StageView {
  const margin = 24;
  const fits = Math.min(
    (width - margin * 2) / box.width,
    (height - margin * 2) / box.height,
  );
  const scale = Math.max(MIN_SCALE, Math.min(maxScale, fits));
  return {
    scale,
    x: width / 2 - (box.x + box.width / 2) * scale,
    y: height / 2 - (box.y + box.height / 2) * scale,
  };
}

/** Zooms in or out while the spot under the finger or mouse stays in place. */
export function zoomAt(view: StageView, by: number, [x, y]: Point): StageView {
  const scale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, view.scale * by));
  const change = scale / view.scale;
  return {
    scale,
    x: x - (x - view.x) * change,
    y: y - (y - view.y) * change,
  };
}

type Size = { width: number; height: number };

/** The same view for MapLibre, so a finished map lies exactly over its picture. */
export function sameViewOnMap(view: StageView, map: Size, screen: Size) {
  const [longitude, latitude] = pixelToLngLat(
    map,
    (screen.width / 2 - view.x) / view.scale,
    (screen.height / 2 - view.y) / view.scale,
  );
  // At zoom 0 the longest side is 512 pixels
  const zoom = Math.log2((Math.max(map.width, map.height) * view.scale) / 512);
  return { longitude, latitude, zoom };
}
