import { fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppLayout } from "@/components/layout/AppLayout";
import { useBookmarksStore } from "@/lib/stores/bookmarksStore";
import { useMapStore } from "@/lib/stores/mapStore";
import { useUiStore } from "@/lib/stores/uiStore";

// The test browser can't draw a real map, so this one only holds the pins.
const camera = vi.hoisted(() => ({ flyTo: vi.fn(), fitBounds: vi.fn() }));
const address = vi.hoisted(() => ({ query: "" }));
vi.mock("react-map-gl/maplibre", async () => {
  const { useImperativeHandle } = await import("react");
  type Props = { children?: ReactNode; ref?: never; onClick?: (e: unknown) => void };
  return {
    Map: ({ children, ref, onClick }: Props) => {
      useImperativeHandle(ref, () => ({
        ...camera,
        project: () => ({ x: 900, y: 200 }),
      }));
      return (
        <div>
          <button onClick={() => onClick?.({ lngLat: { lng: 170, lat: 70 } })}>
            Empty part of the map
          </button>
          {children}
        </div>
      );
    },
    Marker: ({ children, onClick }: Props) => (
      <div onClick={(e) => onClick?.({ originalEvent: e })}>{children}</div>
    ),
    AttributionControl: () => null,
    NavigationControl: () => null,
  };
});
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(address.query),
}));
vi.mock("@/components/Map/controls/MinimapControl", () => ({
  MinimapControl: () => null,
}));
vi.mock("@/components/Map/RegionsOverlay", () => ({
  RegionsOverlay: () => null,
}));

const first = { map: useMapStore.getState(), ui: useUiStore.getState() };

const openApp = (query = "") => {
  address.query = query;
  render(<AppLayout />);
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  useMapStore.setState(first.map, true);
  useUiStore.setState(first.ui, true);
  useBookmarksStore.setState({ bookmarks: [] });
});

const button = (name: string) => screen.getByRole("button", { name });
const panel = () => screen.queryByRole("complementary");
const searchFor = (text: string) => {
  const input = screen.getByRole("combobox");
  fireEvent.change(input, { target: { value: text } });
  return input;
};

describe("a reader", () => {
  it("searches for a place, sees its lore and the map moves there", () => {
    openApp();
    fireEvent.keyDown(searchFor("rivend"), { key: "Enter" });
    expect(within(panel()!).getByRole("heading", { name: "Rivendell" })).toBeVisible();
    expect(camera.flyTo).toHaveBeenCalledWith(
      expect.objectContaining({ center: [-2.74, 50.16] }),
    );
  });

  it("is told when nothing matches the search", () => {
    openApp();
    searchFor("narnia");
    expect(screen.getByText("No results found")).toBeVisible();
  });

  it("opens a place from its pin, and closes it by pressing the map", () => {
    openApp();
    fireEvent.click(button("Rivendell"));
    expect(button("Rivendell")).toHaveAttribute("aria-pressed", "true");
    expect(panel()).toHaveTextContent("Hidden valley of the Elves");
    fireEvent.click(button("Empty part of the map"));
    expect(panel()).toBeNull();
  });

  it("saves a bookmark, finds it again and removes it", () => {
    openApp();
    fireEvent.click(button("Rivendell"));
    fireEvent.click(button("Add bookmark"));
    fireEvent.click(button("Bookmarks"));
    expect(within(panel()!).getByText("Rivendell")).toBeVisible();
    fireEvent.click(button("Remove bookmark for Rivendell"));
    expect(panel()).toHaveTextContent("Nothing saved yet");
  });

  it("filters the places on the map", () => {
    openApp();
    fireEvent.click(button("Regions"));
    expect(button("Mordor")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Rivendell" })).toBeNull();
    fireEvent.click(button("Regions"));
    expect(button("Rivendell")).toBeVisible();
  });

  it("opens another map from its address", () => {
    openApp("map=westeros");
    expect(button("Winterfell")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Rivendell" })).toBeNull();
    fireEvent.keyDown(searchFor("lannister"), { key: "Enter" });
    expect(within(panel()!).getByRole("heading")).toHaveTextContent("Casterly Rock");
  });
});
