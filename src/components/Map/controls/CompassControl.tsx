"use client";

import { useEffect, useRef } from "react";
import type { MapRef } from "react-map-gl/maplibre";
import styles from "./CompassControl.module.scss";

interface CompassControlProps {
  mapRef: React.RefObject<MapRef | null>;
}

/**
 * CompassControl — shows current bearing and resets to north on click.
 *
 * Phase 2 issue #18.
 */
export function CompassControl({ mapRef }: CompassControlProps) {
  const needleRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const map = mapRef.current?.getMap();
    if (!map) return;

    const update = () => {
      const bearing = map.getBearing();
      if (needleRef.current) {
        needleRef.current.style.transform = `rotate(${bearing}deg)`;
      }
    };

    map.on("rotate", update);
    update();

    return () => {
      map.off("rotate", update);
    };
  }, [mapRef]);

  const handleClick = () => {
    mapRef.current?.getMap().rotateTo(0, { duration: 600 });
  };

  return (
    <button
      className={styles.compass}
      onClick={handleClick}
      title="Reset north"
      aria-label="Reset north"
    >
      <div ref={needleRef} className={styles.needle} />
    </button>
  );
}
