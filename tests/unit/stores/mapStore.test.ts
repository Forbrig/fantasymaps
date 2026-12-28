import { beforeEach, describe, expect, it } from "vitest";
import { westeros } from "@/data/maps/westeros";
import { useMapStore } from "@/lib/stores/mapStore";

const start = useMapStore.getState();
const store = () => useMapStore.getState();

describe("mapStore", () => {
  beforeEach(() => useMapStore.setState(start, true));

  it("starts on Middle-earth", () => {
    expect(store().map.title).toBe("Middle-earth");
  });

  it("opens another map with nothing selected", () => {
    store().selectPlace("1");
    store().flyTo({ longitude: 1, latitude: 2 });
    store().openMap(westeros);
    expect(store()).toMatchObject({
      map: westeros,
      selectedPlaceId: null,
      pendingFlyTo: null,
    });
  });

  it("selects and deselects a place", () => {
    store().selectPlace("1");
    expect(store().selectedPlaceId).toBe("1");
    store().selectPlace(null);
    expect(store().selectedPlaceId).toBeNull();
  });

  it("asks the camera to move, once", () => {
    store().flyTo({ longitude: 10, latitude: 20, zoom: 3 });
    expect(store().pendingFlyTo).toEqual({ longitude: 10, latitude: 20, zoom: 3 });
    store().clearFlyTo();
    expect(store().pendingFlyTo).toBeNull();
  });

  it("changes which kinds of places are shown", () => {
    store().setEnabledCategories(new Set(["city"]));
    expect([...store().enabledCategories]).toEqual(["city"]);
  });
});
