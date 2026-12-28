/** editorStore — the map someone is making now, saved in the browser after every change. */
import { create } from "zustand";
import { loadMap, saveMap } from "@/lib/editor/mapStorage";
import type { EditorMap } from "@/types/editorMap";

interface EditorState {
  /** undefined while it loads, null when there is no such map */
  map: EditorMap | null | undefined;
  /** Whether the last change is on the disk */
  saved: "yes" | "saving" | "failed";
  open: (id: string | null) => Promise<void>;
  update: (changes: Partial<EditorMap>) => Promise<void>;
}

export const useEditorStore = create<EditorState>((set, get) => ({
  map: undefined,
  saved: "yes",

  open: async (id) => {
    set({ map: undefined, saved: "yes" });
    const map = id ? await loadMap(id).catch(() => undefined) : undefined;
    set({ map: map ?? null });
  },

  update: async (changes) => {
    const { map } = get();
    if (!map) return;
    const next = { ...map, ...changes, updatedAt: Date.now() };
    set({ map: next, saved: "saving" });
    const isSaved = await saveMap(next).then(
      () => true,
      () => false,
    );
    // Something newer may be on its way already
    if (get().map === next) set({ saved: isSaved ? "yes" : "failed" });
  },
}));
