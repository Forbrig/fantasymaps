import { middleEarth } from "./middleEarth";
import { westeros } from "./westeros";

/** The maps that come with the app, for now as test data (#41). */
export const BUILT_IN_MAPS = [middleEarth, westeros];

export const DEFAULT_MAP = middleEarth;

export const builtInMap = (id: string | null) =>
  BUILT_IN_MAPS.find((map) => map.id === id);
