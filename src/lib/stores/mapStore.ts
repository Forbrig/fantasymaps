/**
 * mapStore — replaces the old React Context MapProvider.
 */
import { create } from "zustand";
import type { StyleSpecification } from "react-map-gl/maplibre";
import type { Place, PlaceCategory } from "@/types/place";

interface PendingFlyTo {
  longitude: number;
  latitude: number;
  zoom?: number;
}

interface MapState {
  // Map style
  mapStyle: StyleSpecification | undefined;
  setMapStyle: (style: StyleSpecification | undefined) => void;

  // View state
  zoom: number;
  setZoom: (zoom: number) => void;
  cursor: string;
  setCursor: (cursor: string) => void;

  // Selection
  selectedPlaceId: string | null;
  selectPlace: (id: string | null) => void;

  // Places data
  places: Place[];
  setPlaces: (places: Place[]) => void;

  // Layer filtering (Phase 2 issue #16)
  enabledCategories: Set<PlaceCategory>;
  toggleCategory: (cat: PlaceCategory) => void;
  setEnabledCategories: (cats: Set<PlaceCategory>) => void;

  // Camera control
  pendingFlyTo: PendingFlyTo | null;
  flyTo: (opts: PendingFlyTo) => void;
  clearFlyTo: () => void;
}

export const useMapStore = create<MapState>((set) => ({
  mapStyle: undefined,
  setMapStyle: (style) => set({ mapStyle: style }),

  zoom: 0,
  setZoom: (zoom) => set({ zoom }),
  cursor: "default",
  setCursor: (cursor) => set({ cursor }),

  selectedPlaceId: null,
  selectPlace: (id) => set({ selectedPlaceId: id }),

  places: [],
  setPlaces: (places) => set({ places }),

  // Layer filtering — default: all categories enabled
  enabledCategories: new Set<PlaceCategory>([
    "city", "town", "village", "landmark",
    "ruin", "dungeon", "region", "mountain", "river",
  ]),
  toggleCategory: (cat) =>
    set((state) => {
      const next = new Set(state.enabledCategories);
      if (next.has(cat)) next.delete(cat);
      else next.add(cat);
      return { enabledCategories: next };
    }),
  setEnabledCategories: (cats) => set({ enabledCategories: cats }),

  pendingFlyTo: null,
  flyTo: (opts) => set({ pendingFlyTo: opts }),
  clearFlyTo: () => set({ pendingFlyTo: null }),
}));
