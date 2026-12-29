import type { Outline } from "@/types/editorMap";

/**
 * The same as src/lib/editor/raster.ts, for Node. The app draws on a canvas,
 * and Node has none.
 */

export type Mask = Uint8Array;
type Size = { width: number; height: number };
interface Picture extends Size {
  data: Uint8Array;
}

/** Part of a picture, drawn at any size. Without `part`, all of it. */
export function pictureOf(
  image: Picture,
  to: Size,
  part = { x: 0, y: 0, width: image.width, height: image.height },
): Uint8ClampedArray {
  const { data } = image;
  const out = new Uint8ClampedArray(to.width * to.height * 4);
  const stepX = part.width / to.width;
  const stepY = part.height / to.height;
  const manyX = Math.max(1, Math.ceil(stepX));
  const manyY = Math.max(1, Math.ceil(stepY));
  for (let y = 0; y < to.height; y++)
    for (let x = 0; x < to.width; x++) {
      const sum = [0, 0, 0];
      let weights = 0;
      // The average of a few spots, each one mixed from the four pixels around it
      for (let j = 0; j < manyY; j++)
        for (let i = 0; i < manyX; i++) {
          const px = part.x + (x + (i + 0.5) / manyX) * stepX - 0.5;
          const py = part.y + (y + (j + 0.5) / manyY) * stepY - 0.5;
          if (px < -0.5 || py < -0.5) continue;
          if (px > image.width - 0.5 || py > image.height - 0.5) continue;
          const left = Math.max(0, Math.floor(px));
          const top = Math.max(0, Math.floor(py));
          const right = Math.min(image.width - 1, left + 1);
          const bottom = Math.min(image.height - 1, top + 1);
          const fx = Math.max(0, px - left);
          const fy = Math.max(0, py - top);
          for (const [atX, atY, weight] of [
            [left, top, (1 - fx) * (1 - fy)],
            [right, top, fx * (1 - fy)],
            [left, bottom, (1 - fx) * fy],
            [right, bottom, fx * fy],
          ]) {
            const at = (atY * image.width + atX) * 4;
            for (let c = 0; c < 3; c++) sum[c] += data[at + c] * weight;
            weights += weight;
          }
        }
      if (weights)
        out.set([...sum.map((v) => v / weights), 255], (y * to.width + x) * 4);
    }
  return out;
}

/** Paints outlines on a grid: 1 inside, 0 outside. */
export function maskOf(outlines: Outline[], map: Size, grid: Size): Mask {
  const mask = new Uint8Array(grid.width * grid.height);
  const kx = grid.width / map.width;
  const ky = grid.height / map.height;
  /** The first cell whose middle is at or after this spot */
  const cell = (at: number, end: number) =>
    Math.min(end, Math.max(0, Math.ceil(at - 0.5)));
  for (const outline of outlines) {
    // Where every row crosses the border. Between two crossings is inside.
    const rows: number[][] = Array.from({ length: grid.height }, () => []);
    for (const ring of outline.flat())
      ring.forEach(([bx, by], i) => {
        const [ax, ay] = ring.at(i - 1)!;
        const [from, to] = [Math.min(ay, by) * ky, Math.max(ay, by) * ky];
        for (let y = cell(from, grid.height); y < cell(to, grid.height); y++)
          rows[y].push(
            kx * (ax + (((y + 0.5) / ky - ay) / (by - ay)) * (bx - ax)),
          );
      });
    rows.forEach((crossings, y) => {
      crossings.sort((a, b) => a - b);
      for (let i = 0; i + 1 < crossings.length; i += 2)
        mask.fill(
          1,
          y * grid.width + cell(crossings[i], grid.width),
          y * grid.width + cell(crossings[i + 1], grid.width),
        );
    });
  }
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
