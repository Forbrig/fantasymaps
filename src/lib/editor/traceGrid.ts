import { contours } from "d3-contour";
import type { Outline, Point, Ring } from "@/types/editorMap";
import { ringArea, simplify } from "./geometry";

interface Grid {
  /** Above 0 is inside, below 0 is outside */
  values: ArrayLike<number>;
  width: number;
  height: number;
  /** Size of one grid cell in picture pixels */
  cell: number;
  /** Where the grid starts on the picture */
  origin?: Point;
  /** Ignore areas smaller than this many cells */
  smallest?: number;
}

const SMALLEST_HOLE = 12;

/** Draws a line around the inside of a grid, in picture pixels. */
export function traceGrid(grid: Grid): Outline {
  const { values, width, height, cell, origin = [0, 0] } = grid;
  const areas = contours()
    .size([width, height])
    .smooth(true)
    .contour(Array.from(values), 0).coordinates as Outline;
  const biggest = Math.max(0, ...areas.map(([border]) => ringArea(border)));
  const smallest = grid.smallest ?? Math.max(6, biggest * 0.02);

  const place = (ring: Ring) =>
    simplify(ring, 0.35).map(
      ([x, y]): Point => [origin[0] + x * cell, origin[1] + y * cell],
    );
  return areas
    .filter(([border]) => ringArea(border) > smallest)
    .map(([border, ...holes]) => [
      place(border),
      ...holes.filter((hole) => ringArea(hole) > SMALLEST_HOLE).map(place),
    ]);
}
