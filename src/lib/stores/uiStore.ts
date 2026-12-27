/**
 * uiStore — UI-only state (which panel is open).
 *
 * Intentionally separate from mapStore so UI changes don't trigger
 * map re-renders (which are expensive due to MapLibre).
 */
import { create } from "zustand";

/** The panel that floats over the map. "lore" shows the selected place. */
export type OpenPanel = "lore" | "bookmarks" | null;

interface UiState {
  openPanel: OpenPanel;
  setOpenPanel: (panel: OpenPanel) => void;
}

export const useUiStore = create<UiState>((set) => ({
  openPanel: null,
  setOpenPanel: (panel) => set({ openPanel: panel }),
}));
