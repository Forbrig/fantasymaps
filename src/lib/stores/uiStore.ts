/**
 * uiStore — UI-only state (sidebar toggle, mobile menu, etc.)
 *
 * Intentionally separate from mapStore so UI toggles don't trigger
 * map re-renders (which are expensive due to MapLibre).
 */
import { create } from "zustand";

/** The panel that floats over the map. "lore" shows the selected place. */
export type OpenPanel = "lore" | "bookmarks" | null;

interface UiState {
  openPanel: OpenPanel;
  setOpenPanel: (panel: OpenPanel) => void;
  sidebarOpen: boolean;
  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;
}

export const useUiStore = create<UiState>((set) => ({
  openPanel: null,
  setOpenPanel: (panel) => set({ openPanel: panel }),
  // Default to open on desktop, closed on mobile
  sidebarOpen:
    typeof window !== "undefined" ? window.innerWidth > 640 : true,
  toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
  setSidebarOpen: (open) => set({ sidebarOpen: open }),
}));
