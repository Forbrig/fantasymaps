/**
 * uiStore — UI-only state (sidebar toggle, mobile menu, etc.)
 *
 * Intentionally separate from mapStore so UI toggles don't trigger
 * map re-renders (which are expensive due to MapLibre).
 */
import { create } from "zustand";

interface UiState {
  sidebarOpen: boolean;
  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;
}

export const useUiStore = create<UiState>((set) => ({
  // Default to open on desktop, closed on mobile
  sidebarOpen:
    typeof window !== "undefined" ? window.innerWidth > 640 : true,
  toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
  setSidebarOpen: (open) => set({ sidebarOpen: open }),
}));
