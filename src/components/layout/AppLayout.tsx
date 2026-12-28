"use client";

import { BookmarksPanel } from "@/components/lore/BookmarksPanel";
import { LorePanel } from "@/components/lore/LorePanel";
import { Map } from "@/components/Map";
import { Search } from "@/components/Search";
import { useOpenMap } from "@/hooks/useOpenMap";
import { useMapStore } from "@/lib/stores/mapStore";
import { useUiStore } from "@/lib/stores/uiStore";
import { FilterBar } from "./FilterBar";
import { EditMapLink } from "./EditMapLink";
import { MapMessage } from "./MapMessage";
import { MapsLink } from "./MapsLink";
import { PictureButton } from "./PictureButton";
import { ThemeButton } from "./ThemeButton";
import styles from "./AppLayout.module.scss";

/**
 * AppLayout — the map fills the screen and everything else floats over it.
 *
 * Larger screens: search and panel on the left, filters on top.
 * Phones (up to 640px): search and filters on top, panel as a bottom sheet.
 */
export function AppLayout() {
  const { isLoading, ownMapId, isMissing } = useOpenMap();
  const mapId = useMapStore((s) => s.map.id);
  const openPanel = useUiStore((s) => s.openPanel);
  const setOpenPanel = useUiStore((s) => s.setOpenPanel);
  const selectPlace = useMapStore((s) => s.selectPlace);

  const closePanel = () => {
    setOpenPanel(null);
    selectPlace(null);
  };

  return (
    <main className={styles.root}>
      {!isLoading && <Map key={mapId} />}
      <MapMessage isMissing={isMissing} />

      <div className={styles.topBar}>
        <div className={styles.search}>
          <Search />
        </div>
        <div className={styles.filters}>
          <FilterBar />
        </div>
        <h1 className={styles.namePlate}>
          <span aria-hidden="true">◆</span> Fantasy Maps
        </h1>
        <div className={styles.buttons}>
          {ownMapId && <EditMapLink id={ownMapId} />}
          <PictureButton />
          <MapsLink />
          <ThemeButton />
        </div>
      </div>

      {openPanel && (
        <aside className={styles.panel}>
          {openPanel === "lore" ? (
            <LorePanel onClose={closePanel} />
          ) : (
            <BookmarksPanel onClose={closePanel} />
          )}
        </aside>
      )}
    </main>
  );
}
