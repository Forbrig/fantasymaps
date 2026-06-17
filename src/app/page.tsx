"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import Link from "next/link";
import { useMapStore } from "@/lib/stores/mapStore";
import { Map } from "@/components/Map";
import { Search } from "@/components/Search";
import styles from "./page.module.scss";

export default function Home() {
  // Selective subscriptions — only re-render when these specific values change
  const zoom = useMapStore((s) => s.zoom);
  const selectedLocation = useMapStore((s) => s.selectedLocation);
  const selectedLocationType = useMapStore((s) => s.selectedLocationType);
  const selectedLocationDescription = useMapStore(
    (s) => s.selectedLocationDescription,
  );

  return (
    <div className={styles.page}>
      <div className={styles.zoomInfo}>Zoom: {zoom.toFixed(2)}</div>

      <Link href="/editor" className={styles.editorLink}>
        Open Editor
      </Link>

      <div className={styles.search}>
        <Search />
      </div>

      {selectedLocation && (
        <div className={styles.location}>
          <div className={styles.title}>{selectedLocation}</div>
          <div className={styles.type}>{selectedLocationType || "Unknown"}</div>
          <div className={styles.info}>
            {selectedLocationDescription || "No description available."}
          </div>
        </div>
      )}

      <Map />
    </div>
  );
}
