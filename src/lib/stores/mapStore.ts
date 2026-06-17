/**
 * mapStore — replaces the old React Context MapProvider.
 *
 * Why Zustand over Context:
 *   1. Selective subscriptions — components that only care about `zoom`
 *      don't re-render when `selectedPlaceId` changes.
 *   2. Middleware support — `persist` for localStorage (Phase 2 bookmarks),
 *      `devtools` for debugging.
 *   3. No provider boilerplate — import and use directly.
 *
 * The flyTo pattern: instead of holding a MapLibre instance in the store
 * (which would break SSR), we store a `pendingFlyTo` request that the
 * MapView component consumes on its next render cycle.
 */
import { create } from "zustand";
import type { StyleSpecification } from "react-map-gl/maplibre";

export interface MapLocation {
  id: string;
  name?: string;
  type?: string;
  description?: string;
  coordinates?: [number, number];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  features: any[];
}

interface PendingFlyTo {
  longitude: number;
  latitude: number;
  zoom?: number;
}

interface MapState {
  // Map style (loaded from /styles.json — replaced by Supabase fetch in Phase 3)
  mapStyle: StyleSpecification | undefined;
  setMapStyle: (style: StyleSpecification | undefined) => void;

  // View state
  zoom: number;
  setZoom: (zoom: number) => void;
  cursor: string;
  setCursor: (cursor: string) => void;

  // Selection
  selectedLocation: string | null;
  setSelectedLocation: (name: string | null) => void;
  selectedLocationDescription: string | null;
  setSelectedLocationDescription: (desc: string | null) => void;
  selectedLocationType: string | null;
  setSelectedLocationType: (type: string | null) => void;

  // Locations data (loaded from /styles.json — replaced by Supabase in Phase 3)
  locations: MapLocation[];
  setLocations: (locations: MapLocation[]) => void;

  // Camera control — MapView consumes this on next render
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

  selectedLocation: null,
  setSelectedLocation: (name) => set({ selectedLocation: name }),
  selectedLocationDescription: null,
  setSelectedLocationDescription: (desc) =>
    set({ selectedLocationDescription: desc }),
  selectedLocationType: null,
  setSelectedLocationType: (type) => set({ selectedLocationType: type }),

  locations: [],
  setLocations: (locations) => set({ locations }),

  pendingFlyTo: null,
  flyTo: (opts) => set({ pendingFlyTo: opts }),
  clearFlyTo: () => set({ pendingFlyTo: null }),
}));
