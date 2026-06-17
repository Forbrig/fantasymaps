import { describe, it, expect, beforeEach } from "vitest";
import { useUiStore } from "@/lib/stores/uiStore";

describe("uiStore", () => {
  beforeEach(() => {
    useUiStore.setState({ sidebarOpen: true });
  });

  it("toggles sidebarOpen via toggleSidebar", () => {
    expect(useUiStore.getState().sidebarOpen).toBe(true);
    useUiStore.getState().toggleSidebar();
    expect(useUiStore.getState().sidebarOpen).toBe(false);
    useUiStore.getState().toggleSidebar();
    expect(useUiStore.getState().sidebarOpen).toBe(true);
  });

  it("sets sidebarOpen explicitly via setSidebarOpen", () => {
    useUiStore.getState().setSidebarOpen(false);
    expect(useUiStore.getState().sidebarOpen).toBe(false);
    useUiStore.getState().setSidebarOpen(true);
    expect(useUiStore.getState().sidebarOpen).toBe(true);
  });
});
