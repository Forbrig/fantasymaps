import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { builtInMap, DEFAULT_MAP } from "@/data/maps";
import { loadMap } from "@/lib/editor/mapStorage";
import { toWorldMap } from "@/lib/editor/toWorldMap";
import { useMapStore } from "@/lib/stores/mapStore";
import { useUiStore } from "@/lib/stores/uiStore";

/**
 * Opens the map named in the address, such as "?map=westeros". It is one of the
 * maps of the app, or one that was made in this browser.
 */
export function useOpenMap() {
  const id = useSearchParams().get("map");
  const openMap = useMapStore((s) => s.openMap);
  const setOpenPanel = useUiStore((s) => s.setOpenPanel);
  const isBuiltIn = !id || !!builtInMap(id);
  const [ownMapId, setOwnMapId] = useState<string | null>(null);
  const [isMissing, setIsMissing] = useState(false);

  useEffect(() => {
    setOpenPanel(null);
    setIsMissing(false);
    setOwnMapId(null);
    if (isBuiltIn) return openMap(builtInMap(id) ?? DEFAULT_MAP);

    let picture: string | undefined;
    let isLeaving = false;
    void loadMap(id)
      .catch(() => undefined)
      .then((map) => {
        if (isLeaving) return;
        if (map) {
          picture = URL.createObjectURL(map.picture);
          openMap(toWorldMap(map, picture));
          setOwnMapId(map.id);
        } else {
          openMap(DEFAULT_MAP);
          setIsMissing(true);
        }
      });
    return () => {
      isLeaving = true;
      if (picture) URL.revokeObjectURL(picture);
    };
  }, [id, isBuiltIn, openMap, setOpenPanel]);

  return {
    isLoading: !isBuiltIn && !ownMapId && !isMissing,
    /** Set when the map was made here, so it can be edited */
    ownMapId,
    isMissing,
  };
}
