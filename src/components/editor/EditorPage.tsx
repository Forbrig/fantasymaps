"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ButtonLink } from "@/components/ui/Button";
import { useNameStyles } from "@/hooks/useNameStyles";
import { usePictureUrl } from "@/hooks/usePictureUrl";
import { MapReader } from "@/lib/editor/mapReader";
import { useEditorStore } from "@/lib/stores/editorStore";
import { FinishStep } from "./FinishStep";
import { NamesStep } from "./NamesStep";
import { ShapesStep } from "./ShapesStep";
import styles from "./EditorPage.module.scss";

/** EditorPage — works on the map named in the address: "/editor?id=…". */
export function EditorPage() {
  const id = useSearchParams().get("id");
  const map = useEditorStore((s) => s.map);
  const open = useEditorStore((s) => s.open);
  useEffect(() => void open(id), [id, open]);

  // Saved maps come out of the disk with a new Blob, but it never changes after
  const blob = map?.picture;
  const { width, height } = map ?? {};
  const picture = usePictureUrl(blob);
  const [reader, setReader] = useState<MapReader | null>(null);
  useEffect(() => {
    if (!blob || !width || !height) return;
    const newReader = new MapReader(blob, width, height);
    setReader(newReader);
    return () => newReader.stop();
  }, [blob, width, height]);

  useNameStyles(reader);

  if (map === null)
    return (
      <main className={styles.empty}>
        <h1>This map isn&apos;t here</h1>
        <p>Maps are saved in the browser where they were made.</p>
        <ButtonLink look="primary" href="/">
          Go to all maps
        </ButtonLink>
      </main>
    );
  if (!map || !picture || !reader)
    return (
      <main className={styles.empty}>
        <p role="status">Opening your map…</p>
      </main>
    );

  const props = { map, picture, reader };
  if (map.step === "names") return <NamesStep {...props} />;
  if (map.step === "shapes") return <ShapesStep {...props} />;
  return <FinishStep {...props} />;
}
