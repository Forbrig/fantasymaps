import type { Mask } from "./findPatterns";

/** Whether an area is as light as the sea, on a map where the land isn't */
export function isSameTone(mask: Mask, sea: Mask, tones: Uint8ClampedArray) {
  const mean = (isIn: (i: number) => boolean) => {
    let sum = 0;
    let count = 0;
    for (let i = 0; i < tones.length; i += 7)
      // Dark pixels are ink
      if (tones[i] > 110 && isIn(i)) {
        sum += tones[i];
        count++;
      }
    return sum / Math.max(1, count);
  };
  const water = mean((i) => !!sea[i]);
  const other = mean((i) => !!mask[i]);
  const rest = mean((i) => !mask[i] && !sea[i]);
  return Math.abs(water - other) < 5 && Math.abs(water - rest) > 8;
}

/** Whether an area reaches the picture's edge and has lines along its other border */
export function isOpenSea(mask: Mask, lines: Mask, width: number) {
  const count = mask.length;
  let size = 0;
  let onEdge = 0;
  let nearLines = 0;
  for (let i = 0; i < count; i++) {
    if (!mask[i]) continue;
    size++;
    const x = i % width;
    if (x < 3 || x > width - 4 || i < width * 3 || i > count - width * 3)
      onEdge++;
    else if (!mask[i - 1] || !mask[i + 1])
      for (let step = -14; step <= 14; step += 2)
        if (lines[i + step]) {
          nearLines++;
          break;
        }
  }
  return (
    size > count * 0.04 && size < count * 0.7 && onEdge > 200 && nearLines > 80
  );
}
