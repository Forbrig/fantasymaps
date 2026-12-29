import type { StyleSpecification } from "react-map-gl/maplibre";
import type { WorldMap } from "@/types/worldMap";
import { asset } from "@/lib/utils/asset";

type LngLat = [number, number];
type Size = Pick<WorldMap, "width" | "height">;

/**
 * MapLibre only draws inside a square world. The longest side of a picture fills
 * it, so a wide map covers every longitude, and a tall one every latitude.
 */
const longestSide = ({ width, height }: Size) => Math.max(width, height);

const degrees = (radians: number) => (radians * 180) / Math.PI;
const latitudeAt = (part: number) => degrees(Math.atan(Math.sinh(part)));

export const mapMaxLat = (map: Size) =>
  latitudeAt((Math.PI * map.height) / longestSide(map));

/** How much of the world's width the map takes, from 0 to 1. Less than 1 when it is tall. */
export const shareOfWorld = (map: Size) => map.width / longestSide(map);
export const mapMaxLng = (map: Size) => 180 * shareOfWorld(map);

/** Where a pixel of the picture is on the map. */
export const pixelToLngLat = (map: Size, x: number, y: number): LngLat => [
  (180 * (2 * x - map.width)) / longestSide(map),
  latitudeAt((Math.PI * (map.height - 2 * y)) / longestSide(map)),
];

/**
 * [west, south, east, north]. Just inside 180 degrees: MapLibre reads 180 as
 * -180, which would make the map zero wide.
 */
export const mapBounds = (map: Size): [number, number, number, number] => {
  const lng = Math.min(179.999, mapMaxLng(map));
  const lat = mapMaxLat(map);
  return [-lng, -lat, lng, lat];
};

/** Corners of the picture, clockwise from the top left */
export const mapCorners = (map: Size): [LngLat, LngLat, LngLat, LngLat] => {
  const lng = mapMaxLng(map);
  const lat = mapMaxLat(map);
  return [
    [-lng, lat],
    [lng, lat],
    [lng, -lat],
    [-lng, -lat],
  ];
};

/** Size of the overview in the corner. A tall one would cover the zoom buttons above it. */
export const minimapSize = ({ width, height }: Size) => {
  const scale = Math.min(194 / width, 146 / height);
  return { width: width * scale, height: height * scale };
};

export const pictureStyle = (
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

/** What MapLibre needs to show the picture as the map. A little more contrast keeps the ink sharp. */
export const pictureMapStyle = (map: WorldMap) =>
  pictureStyle(map, map.picture, {
    "raster-brightness-min": 0.12,
    "raster-contrast": 0.25,
    "raster-saturation": -0.15,
  });


/** Zoom used when moving the map to a place */
export const FOCUS_ZOOM = 2.5;
