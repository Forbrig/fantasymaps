import type { Place } from "./place";

/** Border of a region, traced on the map picture. */
export interface RegionShape {
  /** Same name as the region in the map's places */
  name: string;
  coordinates: [number, number][]; // [lng, lat] pairs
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
  /** The names are part of the picture, so the pins don't repeat them */
  hasDrawnNames?: boolean;
  places: Place[];
  regions: RegionShape[];
}
