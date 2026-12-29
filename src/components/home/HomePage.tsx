"use client";

import { useMyMaps } from "@/hooks/useMyMaps";
import { CreateMap } from "./CreateMap";
import { MyMaps } from "./MyMaps";
import { ReadyMaps } from "./ReadyMaps";
import styles from "./HomePage.module.scss";

/** HomePage — the first screen: read with a map, or create your own. */
export function HomePage() {
  const { maps, isBroken, reload } = useMyMaps();
  const hasMaps = !!maps?.length;

  return (
    <main className={styles.root}>
      <section className={styles.read}>
        <h1 className={styles.brand}>
          <span aria-hidden="true">◆</span> Fantasy Maps
        </h1>
        <header className={styles.heading}>
          <h2>Read with a map</h2>
          <p>Pick a world and keep it open while you read.</p>
        </header>
        <ReadyMaps isShort={hasMaps} />
        {hasMaps && <MyMaps maps={maps} onDeleted={() => void reload()} />}
      </section>

      <section className={styles.create}>
        <header className={styles.heading}>
          <h2>Create your own map</h2>
          <p>
            Add a drawing. We read its names and trace its shapes, and you fix the
            rest.
          </p>
        </header>
        <CreateMap isShort={hasMaps} onImported={reload} />
        {isBroken && (
          <p className={styles.error} role="alert">
            This browser doesn&apos;t let the site save maps.
          </p>
        )}
      </section>
    </main>
  );
}
