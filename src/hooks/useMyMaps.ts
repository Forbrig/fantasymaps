import { useCallback, useEffect, useState } from "react";
import { listMaps } from "@/lib/editor/mapStorage";
import type { EditorMap } from "@/types/editorMap";

/** The maps someone made in this browser. */
export function useMyMaps() {
  /** null until they are loaded */
  const [maps, setMaps] = useState<EditorMap[] | null>(null);
  const [isBroken, setIsBroken] = useState(false);

  const reload = useCallback(
    () => listMaps().then(setMaps, () => setIsBroken(true)),
    [],
  );
  useEffect(() => void reload(), [reload]);

  return { maps, isBroken, reload };
}
