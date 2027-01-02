import type { Outline, ShapeKind } from "./editorMap";
import type { Place } from "./place";

/** Border of a region, traced on the map picture. */
export interface RegionShape {
  /** Same name as the region in the map's places */
  name: string;
  coordinates: [number, number][]; // [lng, lat] pairs
}

/** The parts of a drawn map, in picture pixels */
export interface Drawing {
  shapes: { kind: ShapeKind; outline: Outline }[];
  /** Rivers, roads and other lines */
  lines: Outline;
  /** Every mountain and tree. Without it, they fill the mountains and forests evenly */
  symbols?: { symbol: "peak" | "tree"; x: number; y: number; size: number }[];
}

/** One map of a book or world: its picture and everything on it. */
export interface WorldMap {
  id: string;
  title: string;
  /** The book, series or game it belongs to */
  book: string;
  /** Address of the picture. "/..." is a file of this site */
  picture: string;
  /** Small copy of the picture, for the overview in the corner */
  minimap: string;
  /** Size of the picture in pixels */
  width: number;
  height: number;
  /** What the map is drawn from. Without it, the picture is the map. */
  drawing?: Drawing;
  /** The picture has the names on it, so pins would cover them */
  hasNamesOnPicture?: boolean;
  places: Place[];
  regions: RegionShape[];
}
