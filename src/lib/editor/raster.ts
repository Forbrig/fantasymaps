import type { Outline, Point } from "@/types/editorMap";
import type { Mask } from "./findPatterns";
import { boxOf, outlinePath } from "./geometry";
import { traceGrid } from "./traceGrid";

type Size = { width: number; height: number };

function canvas(width: number, height: number) {
  const element = document.createElement("canvas");
  element.width = width;
  element.height = height;
  return element.getContext("2d", { willReadFrequently: true })!;
}

/** Part of a picture, drawn at any size. Without `part`, all of it. */
export function pictureOf(
  image: ImageBitmap,
  to: Size,
  part = { x: 0, y: 0, width: image.width, height: image.height },
): Uint8ClampedArray {
  const context = canvas(to.width, to.height);
  context.imageSmoothingQuality = "high";
  context.scale(to.width / part.width, to.height / part.height);
  context.drawImage(image, -part.x, -part.y);
  return context.getImageData(0, 0, to.width, to.height).data;
}

/** Paints outlines on a grid: 1 inside, 0 outside. */
export function maskOf(outlines: Outline[], map: Size, grid: Size): Mask {
  const context = canvas(grid.width, grid.height);
  context.scale(grid.width / map.width, grid.height / map.height);
  for (const outline of outlines)
    context.fill(new Path2D(outlinePath(outline)), "evenodd");
  const { data } = context.getImageData(0, 0, grid.width, grid.height);
  const mask = new Uint8Array(grid.width * grid.height);
  for (let i = 0; i < mask.length; i++) mask[i] = data[i * 4 + 3] > 127 ? 1 : 0;
  return mask;
}

/** Share of `area` that is also in `other`, from 0 to 1 */
export function shareIn(area: Mask, other: Mask): number {
  let size = 0;
  let both = 0;
  for (let i = 0; i < area.length; i++) {
    size += area[i];
    both += area[i] & other[i];
  }
  return size ? both / size : 0;
}

/** SVG path of a brush stroke. A single point still leaves a dot. */
export const strokePath = (points: Point[]) => {
  const [[x, y]] = points;
  const line = points.length > 1 ? points : [points[0], [x + 0.1, y]];
  return `M${line.map((p) => p.map((v) => v.toFixed(1)).join(" ")).join("L")}`;
};

/** Adds a brush stroke to an outline, or cuts it out. */
export function brushOutline(
  outline: Outline | null,
  stroke: Point[],
  size: number,
  tool: "add" | "remove",
  map: Size,
): Outline {
  const reach = stroke.flatMap(([x, y]): Point[] => [
    [x - size / 2, y - size / 2],
    [x + size / 2, y + size / 2],
  ]);
  // The grid covers only what changes, so small areas get fine detail
  const box = boxOf([
    ...(outline ?? []).flatMap(([border]) => border),
    ...reach,
  ]);
  const scale = Math.min(8, 2000 / Math.max(box.width, box.height));
  const pad = 3;
  const width = Math.ceil(box.width * scale) + pad * 2;
  const height = Math.ceil(box.height * scale) + pad * 2;
  const origin: Point = [box.x - pad / scale, box.y - pad / scale];

  const context = canvas(width, height);
  context.scale(scale, scale);
  context.translate(-origin[0], -origin[1]);
  if (outline) context.fill(new Path2D(outlinePath(outline)), "evenodd");
  // Nothing outside the picture counts
  context.beginPath();
  context.rect(0, 0, map.width, map.height);
  context.clip();
  context.globalCompositeOperation =
    tool === "add" ? "source-over" : "destination-out";
  context.lineCap = context.lineJoin = "round";
  context.lineWidth = size;
  context.stroke(new Path2D(strokePath(stroke)));

  const { data } = context.getImageData(0, 0, width, height);
  const values = new Float32Array(width * height);
  for (let i = 0; i < values.length; i++) values[i] = data[i * 4 + 3] - 128;
  return traceGrid({
    values,
    width,
    height,
    cell: 1 / scale,
    origin,
    smallest: 30,
  });
}
