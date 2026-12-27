/** Value of a design token, for places that can't read CSS variables (MapLibre). */
export const cssToken = (name: `--${string}`) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim();
