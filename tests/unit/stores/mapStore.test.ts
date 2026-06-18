import { describe, it, expect, beforeEach } from "vitest";
import { useMapStore } from "@/lib/stores/mapStore";

describe("mapStore", () => {
  beforeEach(() => {
    useMapStore.setState({
      mapStyle: undefined,
      zoom: 0,
      cursor: "default",
      selectedPlaceId: null,
      places: [],
      enabledCategories: new Set([
        "city", "town", "village", "landmark",
        "ruin", "dungeon", "region", "mountain", "river",
      ]),
      pendingFlyTo: null,
    });
  });

  it("updates zoom via setZoom", () => {
    useMapStore.getState().setZoom(2.5);
    expect(useMapStore.getState().zoom).toBe(2.5);
  });

  it("updates cursor via setCursor", () => {
    useMapStore.getState().setCursor("pointer");
    expect(useMapStore.getState().cursor).toBe("pointer");
  });

  it("updates mapStyle via setMapStyle", () => {
    const fakeStyle = { version: 8, sources: {}, layers: [] } as never;
    useMapStore.getState().setMapStyle(fakeStyle);
    expect(useMapStore.getState().mapStyle).toBe(fakeStyle);
  });

  it("selects and deselects a place via selectPlace", () => {
    useMapStore.getState().selectPlace("abc-123");
    expect(useMapStore.getState().selectedPlaceId).toBe("abc-123");
    useMapStore.getState().selectPlace(null);
    expect(useMapStore.getState().selectedPlaceId).toBeNull();
  });

  it("replaces places via setPlaces", () => {
    const newPlaces = [
      {
        id: "1",
        name: "Eldoria",
        lng: 0,
        lat: 0,
        category: "city" as const,
        loreSummary: "Capital",
        loreBody: "",
        tags: [],
      },
    ];
    useMapStore.getState().setPlaces(newPlaces);
    expect(useMapStore.getState().places).toEqual(newPlaces);
    expect(useMapStore.getState().places).toHaveLength(1);
  });

  it("sets pendingFlyTo via flyTo and clears it via clearFlyTo", () => {
    useMapStore.getState().flyTo({ longitude: 10, latitude: 20, zoom: 8 });
    expect(useMapStore.getState().pendingFlyTo).toEqual({
      longitude: 10,
      latitude: 20,
      zoom: 8,
    });
    useMapStore.getState().clearFlyTo();
    expect(useMapStore.getState().pendingFlyTo).toBeNull();
  });

  it("flyTo works without explicit zoom (defaults to undefined)", () => {
    useMapStore.getState().flyTo({ longitude: 0, latitude: 0 });
    expect(useMapStore.getState().pendingFlyTo).toEqual({
      longitude: 0,
      latitude: 0,
      zoom: undefined,
    });
  });

  it("supports subscribe/unsubscribe", () => {
    let callCount = 0;
    const unsubscribe = useMapStore.subscribe(() => {
      callCount++;
    });

    useMapStore.getState().setCursor("pointer");
    expect(callCount).toBe(1);

    useMapStore.getState().setZoom(1.5);
    expect(callCount).toBe(2);

    unsubscribe();

    useMapStore.getState().setCursor("default");
    expect(callCount).toBe(2);
  });

  // ─── Layer filtering tests (Phase 2) ───
  it("toggles a category via toggleCategory", () => {
    expect(useMapStore.getState().enabledCategories.has("city")).toBe(true);
    useMapStore.getState().toggleCategory("city");
    expect(useMapStore.getState().enabledCategories.has("city")).toBe(false);
    useMapStore.getState().toggleCategory("city");
    expect(useMapStore.getState().enabledCategories.has("city")).toBe(true);
  });

  it("replaces enabled categories via setEnabledCategories", () => {
    const onlyCitiesAndRegions = new Set(["city", "region"] as const);
    useMapStore.getState().setEnabledCategories(onlyCitiesAndRegions);
    expect(useMapStore.getState().enabledCategories.has("city")).toBe(true);
    expect(useMapStore.getState().enabledCategories.has("region")).toBe(true);
    expect(useMapStore.getState().enabledCategories.has("village")).toBe(false);
  });
});
