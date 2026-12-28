import { useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { builtInMap, DEFAULT_MAP } from "@/data/maps";
import { useMapStore } from "@/lib/stores/mapStore";
import { useUiStore } from "@/lib/stores/uiStore";

/** Opens the map named in the address, such as "?map=westeros". */
export function useOpenMap() {
  const id = useSearchParams().get("map");
  const openMap = useMapStore((s) => s.openMap);
  const setOpenPanel = useUiStore((s) => s.setOpenPanel);

  useEffect(() => {
    openMap(builtInMap(id) ?? DEFAULT_MAP);
    setOpenPanel(null);
  }, [id, openMap, setOpenPanel]);
}
