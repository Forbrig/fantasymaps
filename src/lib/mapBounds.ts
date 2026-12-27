/**
 * The map picture is wider than it is tall (3525 x 2475), so it covers every
 * longitude but only part of the latitudes. Keep in sync with styles.json.
 */
export const MAP_MAX_LAT = 77.43;
export const MAP_MAX_LNG = 180;
export const MAP_ASPECT_RATIO = 3525 / 2475;

/**
 * [west, south, east, north]. Just inside 180 degrees: MapLibre reads 180 as
 * -180, which would make the map zero wide.
 */
export const MAP_BOUNDS: [number, number, number, number] = [
  -179.999,
  -MAP_MAX_LAT,
  179.999,
  MAP_MAX_LAT,
];

/** Corners of the picture, clockwise from the top left */
export const MAP_CORNERS: [
  [number, number],
  [number, number],
  [number, number],
  [number, number],
] = [
  [-MAP_MAX_LNG, MAP_MAX_LAT],
  [MAP_MAX_LNG, MAP_MAX_LAT],
  [MAP_MAX_LNG, -MAP_MAX_LAT],
  [-MAP_MAX_LNG, -MAP_MAX_LAT],
];

/** Zoom used when moving the map to a place */
export const FOCUS_ZOOM = 2.5;
