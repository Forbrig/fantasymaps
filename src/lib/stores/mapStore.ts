/** mapStore — which map is open, what is selected on it and what is shown. */
import { create } from "zustand";
import { DEFAULT_MAP } from "@/data/maps";
import type { PlaceCategory } from "@/types/place";
import type { WorldMap } from "@/types/worldMap";

interface PendingFlyTo {
  longitude: number;
  latitude: number;
  zoom?: number;
}

interface MapState {
  map: WorldMap;
  /** Opens another map, with nothing selected */
  openMap: (map: WorldMap) => void;

  /** The original picture covers the drawn map */
  isPictureShown: boolean;
  togglePicture: () => void;

  zoom: number;
  setZoom: (zoom: number) => void;

  selectedPlaceId: string | null;
  selectPlace: (id: string | null) => void;

  /** Kinds of places to show (issue #16) */
  enabledCategories: Set<PlaceCategory>;
  setEnabledCategories: (cats: Set<PlaceCategory>) => void;

  /** Set to move the camera. The map clears it once it starts moving */
  pendingFlyTo: PendingFlyTo | null;
  flyTo: (opts: PendingFlyTo) => void;
  clearFlyTo: () => void;
}

export const useMapStore = create<MapState>((set) => ({
  map: DEFAULT_MAP,
  openMap: (map) =>
    set({
      map,
      selectedPlaceId: null,
      pendingFlyTo: null,
      isPictureShown: false,
    }),

  isPictureShown: false,
  togglePicture: () => set((s) => ({ isPictureShown: !s.isPictureShown })),

  zoom: 0,
  setZoom: (zoom) => set({ zoom }),

  selectedPlaceId: null,
  selectPlace: (id) => set({ selectedPlaceId: id }),

  enabledCategories: new Set<PlaceCategory>([
    "city", "town", "village", "landmark",
    "ruin", "dungeon", "region", "mountain", "river",
  ]),
  setEnabledCategories: (cats) => set({ enabledCategories: cats }),

  pendingFlyTo: null,
  flyTo: (opts) => set({ pendingFlyTo: opts }),
  clearFlyTo: () => set({ pendingFlyTo: null }),
}));
