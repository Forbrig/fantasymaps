"use client";

import { useEffect, useState } from "react";
import { ButtonLink } from "@/components/ui/Button";
import { usePictureUrl } from "@/hooks/usePictureUrl";
import { listMaps } from "@/lib/editor/mapStorage";
import { EDITOR_STEPS, type EditorMap } from "@/types/editorMap";
import { MapCard } from "./MapCard";
import styles from "./MapsPage.module.scss";

/** MyMaps — the maps someone made in this browser. */
export function MyMaps() {
  const [maps, setMaps] = useState<EditorMap[] | null>(null);
  const [isBroken, setIsBroken] = useState(false);
  useEffect(() => {
    listMaps().then(setMaps, () => setIsBroken(true));
  }, []);

  return (
    <>
      <h2 className={styles.subtitle}>My maps</h2>
      {isBroken ? (
        <p className={styles.note} role="alert">
          This browser doesn&apos;t let the site save maps.
        </p>
      ) : maps?.length ? (
        <ul className={styles.maps}>
          {maps.map((map) => (
            <MyMap key={map.id} map={map} />
          ))}
        </ul>
      ) : (
        maps && (
          <p className={styles.note}>
            Nothing here yet. Turn a drawing into your first map.
          </p>
        )
      )}
    </>
  );
}

function MyMap({ map }: { map: EditorMap }) {
  const picture = usePictureUrl(map.picture);
  const step = EDITOR_STEPS.indexOf(map.step) + 1;

  return (
    <MapCard
      title={map.title || "Untitled map"}
      book={map.book}
      picture={picture ?? undefined}
      state={map.isFinished ? "Finished" : `Step ${step} of 3`}
      isFinished={map.isFinished}
    >
      {map.isFinished && <ButtonLink href={`/?map=${map.id}`}>Open</ButtonLink>}
      <ButtonLink href={`/editor?id=${map.id}`}>
        {map.isFinished ? "Edit" : "Continue"}
      </ButtonLink>
    </MapCard>
  );
}
