import type { StyleSpecification } from "react-map-gl/maplibre";
import type { WorldMap } from "@/types/worldMap";
import { asset } from "@/lib/utils/asset";

type LngLat = [number, number];
type Size = Pick<WorldMap, "width" | "height">;

/**
 * A map picture always covers every longitude. How much of the latitudes it
 * covers depends on its proportions.
 */
export const MAP_MAX_LNG = 180;

const degrees = (radians: number) => (radians * 180) / Math.PI;
const latitudeAt = (part: number) => degrees(Math.atan(Math.sinh(part)));

export const mapMaxLat = ({ width, height }: Size) =>
  latitudeAt((Math.PI * height) / width);

/** Where a pixel of the picture is on the map. */
export const pixelToLngLat = (
  { width, height }: Size,
  x: number,
  y: number,
): LngLat => [
  (x / width) * 360 - 180,
  latitudeAt((Math.PI * (height - 2 * y)) / width),
];

/**
 * [west, south, east, north]. Just inside 180 degrees: MapLibre reads 180 as
 * -180, which would make the map zero wide.
 */
export const mapBounds = (map: Size): [number, number, number, number] => [
  -179.999,
  -mapMaxLat(map),
  179.999,
  mapMaxLat(map),
];

/** Corners of the picture, clockwise from the top left */
const mapCorners = (map: Size): [LngLat, LngLat, LngLat, LngLat] => {
  const lat = mapMaxLat(map);
  return [
    [-MAP_MAX_LNG, lat],
    [MAP_MAX_LNG, lat],
    [MAP_MAX_LNG, -lat],
    [-MAP_MAX_LNG, -lat],
  ];
};

const pictureStyle = (
  map: Size,
  url: string,
  paint = {},
): StyleSpecification => ({
  version: 8,
  sources: {
    picture: { type: "image", url: asset(url), coordinates: mapCorners(map) },
  },
  layers: [
    {
      id: "background",
      type: "background",
      paint: { "background-color": "#000" },
    },
    { id: "picture", type: "raster", source: "picture", paint },
  ],
});

/** What MapLibre needs to draw the map. A little more contrast keeps the ink sharp. */
export const mapStyle = (map: WorldMap) =>
  pictureStyle(map, map.picture, {
    "raster-brightness-min": 0.12,
    "raster-contrast": 0.25,
    "raster-saturation": -0.15,
  });

export const minimapStyle = (map: WorldMap) => pictureStyle(map, map.minimap);

/** Zoom used when moving the map to a place */
export const FOCUS_ZOOM = 2.5;
