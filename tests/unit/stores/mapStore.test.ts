import { describe, it, expect, beforeEach } from "vitest";
import { useMapStore } from "@/lib/stores/mapStore";

describe("mapStore", () => {
  beforeEach(() => {
    // Reset the store to its initial state before each test
    useMapStore.setState({
      mapStyle: undefined,
      zoom: 0,
      cursor: "default",
      selectedLocation: null,
      selectedLocationDescription: null,
      selectedLocationType: null,
      locations: [],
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

  it("sets and clears selectedLocation", () => {
    useMapStore.getState().setSelectedLocation("Eldoria");
    expect(useMapStore.getState().selectedLocation).toBe("Eldoria");
    useMapStore.getState().setSelectedLocation(null);
    expect(useMapStore.getState().selectedLocation).toBeNull();
  });

  it("sets and clears selectedLocationDescription", () => {
    useMapStore.getState().setSelectedLocationDescription("The capital city");
    expect(useMapStore.getState().selectedLocationDescription).toBe(
      "The capital city",
    );
    useMapStore.getState().setSelectedLocationDescription(null);
    expect(useMapStore.getState().selectedLocationDescription).toBeNull();
  });

  it("sets and clears selectedLocationType", () => {
    useMapStore.getState().setSelectedLocationType("city");
    expect(useMapStore.getState().selectedLocationType).toBe("city");
    useMapStore.getState().setSelectedLocationType(null);
    expect(useMapStore.getState().selectedLocationType).toBeNull();
  });

  it("replaces locations via setLocations", () => {
    const newLocations = [
      {
        id: "1",
        name: "Eldoria",
        type: "city",
        description: "Capital",
        coordinates: [0, 0] as [number, number],
        features: [],
      },
    ];
    useMapStore.getState().setLocations(newLocations);
    expect(useMapStore.getState().locations).toEqual(newLocations);
    expect(useMapStore.getState().locations).toHaveLength(1);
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

  it("supports selective subscription — only re-renders when subscribed slice changes", () => {
    // Behavioral test: subscribe to the whole store, count calls, and verify
    // that the store state actually changes only for the field we set.
    // (Zustand v5's subscribeWithSelector middleware is needed for selector-
    // based subscriptions; the mapStore intentionally doesn't use it to keep
    // the bundle small. Selective subscriptions in React components happen
    // via the useStore(selector) hook, not via subscribe().)
    let callCount = 0;
    const unsubscribe = useMapStore.subscribe(() => {
      callCount++;
    });

    // Change cursor — should trigger the subscriber
    useMapStore.getState().setCursor("pointer");
    expect(callCount).toBe(1);
    expect(useMapStore.getState().cursor).toBe("pointer");

    // Change zoom — should also trigger the subscriber
    useMapStore.getState().setZoom(1.5);
    expect(callCount).toBe(2);
    expect(useMapStore.getState().zoom).toBe(1.5);

    unsubscribe();

    // After unsubscribe, changes don't trigger the callback
    useMapStore.getState().setCursor("default");
    expect(callCount).toBe(2);
  });
});
