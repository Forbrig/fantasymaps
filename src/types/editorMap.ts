export type Point = [x: number, y: number];
/** Closed line: the last point is the first one again */
export type Ring = Point[];
/** One or more areas in picture pixels. In each, the first ring is the border and the others are holes */
export type Outline = Ring[][];

export type ShapeKind = "water" | "forest" | "mountains" | "region";

export const SHAPE_KINDS: Record<ShapeKind, string> = {
  water: "Water",
  forest: "Forest",
  mountains: "Mountains",
  region: "Region",
};

/** A name written on the picture. The box is tilted when the text is */
export interface MapName {
  id: string;
  text: string;
  /** Middle of the box */
  x: number;
  y: number;
  width: number;
  height: number;
  /** Tilt in radians */
  angle: number;
  /** The reader wasn't sure, so a person should check it */
  isDoubtful?: boolean;
  /** The author has corrected it */
  isFixed?: boolean;
}

export interface MapShape {
  id: string;
  kind: ShapeKind;
  name: string;
  outline: Outline;
}

export const EDITOR_STEPS = ["names", "shapes", "finish"] as const;
export type EditorStep = (typeof EDITOR_STEPS)[number];

export const STEP_NAMES: Record<EditorStep, string> = {
  names: "Names",
  shapes: "Shapes",
  finish: "Finish",
};

/** A map that someone is making from a picture. */
export interface EditorMap {
  id: string;
  title: string;
  book: string;
  picture: Blob;
  /** Size of the picture in pixels */
  width: number;
  height: number;
  step: EditorStep;
  /** null until the names were read or skipped */
  names: MapName[] | null;
  shapes: MapShape[];
  /** Rivers, roads and other lines, traced when the shapes are done */
  lines?: Outline;
  /** Suggestions the author didn't want, so they aren't offered again */
  skipped: Outline[];
  isFinished: boolean;
  updatedAt: number;
}
