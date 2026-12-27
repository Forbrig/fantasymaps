import { describe, it, expect, beforeEach } from "vitest";
import { useUiStore } from "@/lib/stores/uiStore";

describe("uiStore", () => {
  beforeEach(() => {
    useUiStore.setState({ openPanel: null });
  });

  it("starts with no panel open", () => {
    expect(useUiStore.getState().openPanel).toBeNull();
  });

  it("opens one panel at a time and closes it", () => {
    useUiStore.getState().setOpenPanel("lore");
    useUiStore.getState().setOpenPanel("bookmarks");
    expect(useUiStore.getState().openPanel).toBe("bookmarks");
    useUiStore.getState().setOpenPanel(null);
    expect(useUiStore.getState().openPanel).toBeNull();
  });
});
