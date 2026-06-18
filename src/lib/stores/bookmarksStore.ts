/**
 * bookmarksStore — saves bookmarked place IDs to localStorage.
 *
 * Phase 2 issue #20. Designed with the Phase 3 migration path in mind:
 * the syncToServer action is a no-op now but will POST to Supabase when
 * authentication lands in Phase 3.
 */
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

interface BookmarksState {
  bookmarks: string[]; // Array of placeIds
  addBookmark: (placeId: string) => void;
  removeBookmark: (placeId: string) => void;
  isBookmarked: (placeId: string) => boolean;
  clearAll: () => void;
  // Phase 3 hook — no-op for now
  syncToServer: () => Promise<void>;
}

export const useBookmarksStore = create<BookmarksState>()(
  persist(
    (set, get) => ({
      bookmarks: [],
      addBookmark: (placeId) =>
        set((s) =>
          s.bookmarks.includes(placeId)
            ? s
            : { bookmarks: [...s.bookmarks, placeId] },
        ),
      removeBookmark: (placeId) =>
        set((s) => ({
          bookmarks: s.bookmarks.filter((id) => id !== placeId),
        })),
      isBookmarked: (placeId) => get().bookmarks.includes(placeId),
      clearAll: () => set({ bookmarks: [] }),
      syncToServer: async () => {
        // TODO Phase 3: POST bookmarks to Supabase 'user_bookmarks' table
        // For now this is a no-op so the UI can call it without breaking.
      },
    }),
    {
      name: "fantasymaps-bookmarks",
      storage: createJSONStorage(() => localStorage),
    },
  ),
);
