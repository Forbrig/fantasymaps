import type { FeatureCollection } from "geojson";
import type {
  LayerSpecification,
  SourceSpecification,
  StyleSpecification,
} from "react-map-gl/maplibre";
import {
  isInside,
  labelPoint,
  outlineBox,
  ringArea,
} from "@/lib/editor/geometry";
import { pixelToLngLat, shareOfWorld } from "@/lib/mapBounds";
import type { Outline, Point, Ring, ShapeKind } from "@/types/editorMap";
import type { Drawing, WorldMap } from "@/types/worldMap";
import { roundCoast, shoreOf, wavesOf } from "./waves";

/**
 * Draws a map from its shapes instead of showing the picture, so it stays sharp
 * at every zoom. The colors are those of a paper map, in both themes.
 */
const PAPER = "#ecdfbd";
const INK = "#4a3520";
const FILLS: Record<ShapeKind, [color: string, opacity: number]> = {
  water: ["#a9c5c3", 1],
  region: ["#c9785a", 0.1],
  mountains: ["#c7ad7d", 0.55],
  forest: ["#a3b47c", 0.75],
};

/** The lines in the water: how far from the coast, on a map 1400 pixels wide */
const WAVES = [
  { away: 5, opacity: 0.4 },
  { away: 10, opacity: 0.22 },
];

type Size = Pick<WorldMap, "width" | "height">;
type DrawnMap = WorldMap & Required<Pick<WorldMap, "drawing">>;
export const isDrawn = (map: WorldMap): map is DrawnMap => !!map.drawing;

/** Small pictures that fill forests and mountains */
export type MapSymbol = "tree" | "peak";
/**
 * Their size, and how far apart they are, on a map 1400 pixels wide. They are
 * drawn in this order, so trees stand in front of mountains.
 */
export const SYMBOLS: Record<MapSymbol, { size: number; apart: number }> = {
  peak: { size: 28, apart: 20 },
  tree: { size: 17, apart: 12.5 },
};
const SYMBOL_OF: Partial<Record<ShapeKind, MapSymbol>> = {
  forest: "tree",
  mountains: "peak",
};

/** A length on a map 1400 pixels wide, in screen pixels. It grows with the zoom. */
export const onMap = (map: Size, length: number, factor = 1) => {
  const mapWidth = 512 * shareOfWorld(map);
  const at = (zoom: number) => ((length * mapWidth * 2 ** zoom) / 1400) * factor;
  return [
    "interpolate",
    ["exponential", 2],
    ["zoom"],
    -4,
    at(-4),
    6,
    at(6),
  ] as never;
};

/** How big a tree or mountain is drawn: its own size on the map, for a picture of `imageSize` pixels */
export const symbolSize = (map: Size, imageSize: number) => {
  const mapWidth = 512 * shareOfWorld(map);
  const at = (zoom: number) => [
    "*",
    ["get", "size"],
    (mapWidth * 2 ** zoom) / 1400 / imageSize,
  ];
  return [
    "interpolate",
    ["exponential", 2],
    ["zoom"],
    -4,
    at(-4),
    6,
    at(6),
  ] as never;
};

const collection = (
  features: FeatureCollection["features"],
): SourceSpecification => ({
  type: "geojson",
  data: { type: "FeatureCollection", features },
  // The default is for street maps, and rounds off small details
  tolerance: 0.1,
});

export function drawnStyle(
  map: DrawnMap,
  isMinimap = false,
): StyleSpecification {
  const { shapes, lines } = map.drawing;
  const place = (ring: Point[]) =>
    ring.map(([x, y]) => pixelToLngLat(map, x, y));
  const areas = (outline: Outline, kind?: ShapeKind) => ({
    type: "Feature" as const,
    properties: { kind: kind ?? "line" },
    geometry: {
      type: "MultiPolygon" as const,
      coordinates: outline.map((area) => area.map(place)),
    },
  });
  const path = (points: Point[], properties = {}) => ({
    type: "Feature" as const,
    properties,
    geometry: { type: "LineString" as const, coordinates: place(points) },
  });
  const water = shapes
    .filter((shape) => shape.kind === "water")
    .map(({ outline }) => roundCoast(outline, map));
  const land = shapes.filter((shape) => shape.kind !== "water");
  const shores = water.flat(2).flatMap((ring) => shoreOf(ring, map));

  const fill = (kind: ShapeKind): LayerSpecification => ({
    id: kind,
    type: "fill",
    source: "shapes",
    filter: ["==", ["get", "kind"], kind],
    paint: { "fill-color": FILLS[kind][0], "fill-opacity": FILLS[kind][1] },
  });
  const line = (
    id: string,
    source: string,
    width: number,
    paint: object = {},
    more: object = {},
  ): LayerSpecification => ({
    id,
    type: "line",
    source,
    ...more,
    layout: { "line-join": "round", "line-cap": "round" },
    paint: { "line-color": INK, "line-width": onMap(map, width), ...paint },
  });
  // Lines in the water along the coast, as on old maps
  const scale = map.width / 1400;
  const aways = WAVES.map(({ away }) => away * scale);
  const waves = isMinimap ? [] : water.map((w) => wavesOf(w, aways, map));

  return {
    version: 8,
    sources: {
      paper: collection([areas([[wholeMap(map)]])]),
      shapes: collection([
        ...water.map((outline) => areas(outline, "water")),
        ...land.map((s) => areas(s.outline, s.kind)),
      ]),
      lines: collection([areas(lines)]),
      shores: collection(shores.map((shore) => path(shore))),
      waves: collection(
        WAVES.flatMap(({ opacity }, i) =>
          waves.flatMap((lines) => lines[i].map((wave) => path(wave, { opacity }))),
        ),
      ),
    },
    layers: [
      {
        id: "paper",
        type: "fill",
        source: "paper",
        paint: { "fill-color": PAPER },
      },
      fill("water"),
      line("waves", "waves", 0.9, { "line-opacity": ["get", "opacity"] }),
      line("shore", "shores", isMinimap ? 4 : 2),
      fill("region"),
      line(
        "region-border",
        "shapes",
        1.2,
        { "line-dasharray": [3, 3], "line-opacity": 0.6 },
        { filter: ["==", ["get", "kind"], "region"] },
      ),
      {
        id: "lines",
        type: "fill",
        source: "lines",
        paint: { "fill-color": INK, "fill-opacity": 0.8 },
      },
      fill("mountains"),
      fill("forest"),
    ],
  };
}

const wholeMap = ({ width, height }: Size): Ring => [
  [0, 0],
  [width, 0],
  [width, height],
  [0, height],
  [0, 0],
];

/** The trees and mountains that fill forests and mountains, in picture pixels */
export function symbolSpots<Shape extends Drawing["shapes"][number]>(
  shapes: Shape[],
  mapWidth: number,
): { symbol: MapSymbol; spot: Point; shape: Shape }[] {
  const scale = mapWidth / 1400;
  return shapes.flatMap((shape) => {
    const symbol = SYMBOL_OF[shape.kind];
    if (!symbol) return [];
    const { apart } = SYMBOLS[symbol];
    // Every area gets at least one
    return shape.outline.flatMap((area) => {
      const inside = scatter([area], apart * scale);
      const spots = inside.length ? inside : [labelPoint([area])];
      return spots.map((spot) => ({ symbol, spot, shape }));
    });
  });
}

/** Where to put the trees and mountains, from the top of the map to the bottom. */
export function symbolPoints(map: DrawnMap): FeatureCollection {
  const points =
    map.drawing.symbols?.map(({ symbol, x, y, size }) => ({
      symbol,
      spot: [x, y] as Point,
      size,
    })) ??
    symbolSpots(map.drawing.shapes, map.width).map(({ symbol, spot }) => ({
      symbol,
      spot,
      size: SYMBOLS[symbol].size,
    }));
  return {
    type: "FeatureCollection",
    features: points
      .sort((a, b) => a.spot[1] - b.spot[1])
      .map(({ symbol, spot: [x, y], size }) => ({
        type: "Feature",
        properties: { symbol, y, size },
        geometry: { type: "Point", coordinates: pixelToLngLat(map, x, y) },
      })),
  };
}

/** Points spread over an area, a little uneven so it looks drawn by hand */
function scatter(outline: Outline, apart: number): Point[] {
  if (outline.every(([border]) => ringArea(border) < apart * apart)) return [];
  const box = outlineBox(outline);
  const points: Point[] = [];
  const rows = Math.ceil(box.height / (apart * 0.72));
  const columns = Math.ceil(box.width / apart) + 1;
  for (let row = 0; row <= rows; row++)
    for (let column = 0; column <= columns; column++) {
      const x = box.x + (column + (row % 2) / 2 - 0.25) * apart;
      const y = box.y + row * apart * 0.72;
      const point: Point = [
        x + (chance(x, y) - 0.5) * apart * 0.5,
        y + (chance(y, x) - 0.5) * apart * 0.4,
      ];
      if (isInside(point, outline)) points.push(point);
    }
  return points;
}

/** Looks random, but is the same every time: 0 to 1 */
const chance = (x: number, y: number) => {
  const value = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  return value - Math.floor(value);
};

/** Draws one symbol. `size` is its width and height in pixels. */
export function drawSymbol(symbol: MapSymbol, size: number): ImageData {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const context = canvas.getContext("2d")!;
  context.scale(size / 100, size / 100);
  context.lineWidth = 5;
  context.lineJoin = context.lineCap = "round";
  context.strokeStyle = INK;
  const path = (d: string, color?: string, isLine = true) => {
    const shape = new Path2D(d);
    if (color) {
      context.fillStyle = color;
      context.fill(shape);
    }
    if (isLine) context.stroke(shape);
  };
  if (symbol === "tree") {
    path("M50 68V92");
    path(
      "M50 10C24 10 14 34 22 52C28 70 72 70 78 52C86 34 76 10 50 10Z",
      "#8a9d62",
    );
    path(
      "M58 14C80 22 84 46 72 60C64 66 56 65 52 64C66 52 68 30 58 14Z",
      "#6f8350",
      false,
    );
  } else {
    path("M6 88L46 14L94 88Z", "#efe3c4", false);
    path("M46 14L94 88H62L54 62L60 50Z", INK, false);
    path("M6 88L46 14L94 88");
    path("M34 62L28 80");
  }
  return context.getImageData(0, 0, size, size);
}
