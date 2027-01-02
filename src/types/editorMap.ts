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

/** What a name can be: how to call it, and when it shows on the finished map */
export const NAME_GROUPS = {
  continent: { many: "Continents", one: "Continent", shown: "shown first" },
  kingdom: { many: "Kingdoms", one: "Kingdom", shown: "shown first" },
  city: { many: "Cities", one: "City", shown: "shown early" },
  sea: { many: "Seas and bays", one: "Sea or bay", shown: "shown early" },
  area: { many: "Areas and islands", one: "Area or island", shown: "shown a bit closer" },
  forest: { many: "Forests", one: "Forest", shown: "shown a bit closer" },
  mountains: { many: "Mountains", one: "Mountains", shown: "shown a bit closer" },
  town: { many: "Towns", one: "Town", shown: "shown close up" },
  river: { many: "Rivers", one: "River", shown: "shown close up" },
  road: { many: "Roads", one: "Road", shown: "hidden until roads are drawn" },
  other: { many: "Other names", one: "Something else", shown: "shown a bit closer" },
};
export type NameGroup = keyof typeof NAME_GROUPS;

/** How a name is written on the picture */
export interface NameStyle {
  /** "light" is on something dark, such as a sign. On dark water it counts as "blue" */
  color: "dark" | "blue" | "green" | "light";
  /** Height of the letters in picture pixels */
  size: number;
  isSlanted: boolean;
}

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
  /** null when it couldn't be read, and not there on maps from before it was */
  style?: NameStyle | null;
  /** What it is. Without it, the lettering decides */
  group?: NameGroup;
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

/** One mountain or tree on the map. One with a name is a landmark. */
export interface PlacedSymbol {
  id: string;
  symbol: "peak" | "tree";
  /** Where it stands, in picture pixels */
  x: number;
  y: number;
  /** Its size on a map 1400 pixels wide */
  size: number;
  /** "" unless it is a landmark */
  name: string;
  /** Id of the mountains or forest it belongs to. null when it stands alone */
  area: string | null;
}

/** A river or a road. Nothing draws them yet. */
export interface MapLine {
  id: string;
  kind: "river" | "road";
  name: string;
  points: Point[];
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
  /** Suggestions the author didn't want, so they aren't offered again */
  skipped: Outline[];
  /** Every mountain and tree. Not there on maps from before they were saved */
  symbols?: PlacedSymbol[];
  lines?: MapLine[];
  isFinished: boolean;
  updatedAt: number;
}
