/** The darkest and lightest value of red, green and blue */
export type Light = [dark: number, light: number][];

/** Share of the spots that can be darker or lighter, such as dust and white borders */
const ODD_SPOTS = 0.005;
/** A picture that uses this much of 0 to 255 is fine as it is */
const ENOUGH = 170;
/** With less than this there is nothing to see, and it would only become noise */
const TOO_LITTLE = 30;

/**
 * How much of the light a picture uses. Null when it needs no change. Spots
 * outside of the picture are transparent, and don't count.
 */
export function lightOf(pixels: Uint8ClampedArray): Light | null {
  const light = [0, 1, 2].map((color): Light[number] => {
    const counts = new Uint32Array(256);
    let total = 0;
    for (let i = 0; i < pixels.length; i += 4)
      if (pixels[i + 3]) {
        counts[pixels[i + color]]++;
        total++;
      }
    const valueAt = (part: number) => {
      let sum = 0;
      return counts.findIndex((count) => (sum += count) > part * total);
    };
    return [valueAt(ODD_SPOTS), valueAt(1 - ODD_SPOTS)];
  });
  const ranges = light.map(([dark, lightest]) => lightest - dark);
  if (ranges.some((range) => range < TOO_LITTLE)) return null;
  return ranges.every((range) => range >= ENOUGH) ? null : light;
}

/**
 * Makes the darkest spots black and the lightest ones white, in every color. A
 * faded, dark or yellowed picture then looks like any other one.
 */
export function evenLight(
  pixels: Uint8ClampedArray,
  light: Light | null,
): Uint8ClampedArray {
  if (!light) return pixels;
  return pixels.map((value, i) => {
    if (i % 4 === 3 || !pixels[i - (i % 4) + 3]) return value;
    const [dark, lightest] = light[i % 4];
    return ((value - dark) * 255) / (lightest - dark);
  });
}
