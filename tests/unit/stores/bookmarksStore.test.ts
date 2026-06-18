import { describe, it, expect, beforeEach } from "vitest";
import { useBookmarksStore } from "@/lib/stores/bookmarksStore";

describe("bookmarksStore", () => {
  beforeEach(() => {
    useBookmarksStore.setState({ bookmarks: [] });
  });

  it("adds a bookmark via addBookmark", () => {
    useBookmarksStore.getState().addBookmark("1");
    expect(useBookmarksStore.getState().bookmarks).toEqual(["1"]);
  });

  it("does not add duplicate bookmarks", () => {
    useBookmarksStore.getState().addBookmark("1");
    useBookmarksStore.getState().addBookmark("1");
    expect(useBookmarksStore.getState().bookmarks).toEqual(["1"]);
  });

  it("removes a bookmark via removeBookmark", () => {
    useBookmarksStore.getState().addBookmark("1");
    useBookmarksStore.getState().addBookmark("2");
    useBookmarksStore.getState().removeBookmark("1");
    expect(useBookmarksStore.getState().bookmarks).toEqual(["2"]);
  });

  it("checks bookmark status via isBookmarked", () => {
    useBookmarksStore.getState().addBookmark("1");
    expect(useBookmarksStore.getState().isBookmarked("1")).toBe(true);
    expect(useBookmarksStore.getState().isBookmarked("2")).toBe(false);
  });

  it("clears all bookmarks via clearAll", () => {
    useBookmarksStore.getState().addBookmark("1");
    useBookmarksStore.getState().addBookmark("2");
    useBookmarksStore.getState().addBookmark("3");
    useBookmarksStore.getState().clearAll();
    expect(useBookmarksStore.getState().bookmarks).toEqual([]);
  });

  it("syncToServer is a no-op that resolves successfully", async () => {
    await expect(useBookmarksStore.getState().syncToServer()).resolves.toBeUndefined();
  });
});
