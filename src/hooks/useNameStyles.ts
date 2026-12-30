import { useEffect, useRef } from "react";
import type { MapReader } from "@/lib/editor/mapReader";
import { canHaveCircle } from "@/lib/editor/names";
import { useEditorStore } from "@/lib/stores/editorStore";

/**
 * Looks at how names are written when that wasn't done yet: on maps from before
 * the app did that, where the circle of a city can also still be in its name,
 * and for names typed by hand.
 */
export function useNameStyles(reader: MapReader | null) {
  const names = useEditorStore((s) => s.map?.names);
  /** An O that is still there after a look belongs to the name */
  const looked = useRef(new Set<string>());

  useEffect(() => {
    const unseen = names?.filter(
      ({ id, text, style, isFixed }) =>
        style === undefined ||
        (!isFixed && canHaveCircle(text) && !looked.current.has(id)),
    );
    if (!reader || !names || !unseen?.length) return;
    let isOld = false;
    void reader.addStyles(unseen).then(
      (seen) => {
        // When the names changed in the meantime, the next look adds them
        if (isOld) return;
        for (const { id } of seen) looked.current.add(id);
        const changed = new Map(seen.map((name) => [name.id, name]));
        void useEditorStore
          .getState()
          .update({ names: names.map((name) => changed.get(name.id) ?? name) });
      },
      // The map works without them too
      () => {},
    );
    return () => {
      isOld = true;
    };
  }, [reader, names]);
}
