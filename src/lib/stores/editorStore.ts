/** editorStore — the map someone is making now, saved in the browser after every change. */
import { create } from "zustand";
import { loadMap, saveMap } from "@/lib/editor/mapStorage";
import { syncSymbols, withSymbols } from "@/lib/editor/symbols";
import type { EditorMap } from "@/types/editorMap";

interface EditorState {
  /** undefined while it loads, null when there is no such map */
  map: EditorMap | null | undefined;
  /** Whether the last change is on the disk */
  saved: "yes" | "saving" | "failed";
  open: (id: string | null) => Promise<void>;
  /** `undoText` says what was done, such as "Removed Bree". It can be undone until the next change. */
  update: (changes: Partial<EditorMap>, undoText?: string) => Promise<void>;
  lastStep: { text: string; before: EditorMap } | null;
  undo: () => Promise<void>;
}

export const useEditorStore = create<EditorState>((set, get) => ({
  map: undefined,
  saved: "yes",
  lastStep: null,

  open: async (id) => {
    set({ map: undefined, saved: "yes", lastStep: null });
    const map = id ? await loadMap(id).catch(() => undefined) : undefined;
    // A map from before mountains and trees were saved gets them now
    set({ map: map ? withSymbols(map) : null });
  },

  undo: async () => {
    const { lastStep, update } = get();
    if (lastStep) await update(lastStep.before);
  },

  update: async (changes, undoText) => {
    const { map } = get();
    if (!map) return;
    const next = syncSymbols(map, { ...map, ...changes, updatedAt: Date.now() });
    set({
      map: next,
      saved: "saving",
      lastStep: undoText ? { text: undoText, before: map } : null,
    });
    const isSaved = await saveMap(next).then(
      () => true,
      () => false,
    );
    // Something newer may be on its way already
    if (get().map === next) set({ saved: isSaved ? "yes" : "failed" });
  },
}));
