"use client";

import { useEffect, useMemo, useState } from "react";
import { Layer, Source, useMap } from "react-map-gl/maplibre";
import {
  drawSymbol,
  isDrawn,
  type MapSymbol,
  onMap,
  SYMBOLS,
  symbolPoints,
} from "@/lib/drawnMap";
import type { WorldMap } from "@/types/worldMap";

const SIZE = 128;
const ALL = Object.keys(SYMBOLS) as MapSymbol[];

/** MapSymbols — the trees and mountains of a drawn map. */
export function MapSymbols({ worldMap }: { worldMap: WorldMap }) {
  const map = useMap().current;
  const [isReady, setIsReady] = useState(false);
  const points = useMemo(
    () => (isDrawn(worldMap) ? symbolPoints(worldMap) : null),
    [worldMap],
  );

  useEffect(() => {
    if (!map) return;
    for (const symbol of ALL)
      if (!map.hasImage(symbol)) map.addImage(symbol, drawSymbol(symbol, SIZE));
    setIsReady(true);
  }, [map]);

  if (!isReady || !points) return null;
  return (
    <Source id="symbols" type="geojson" data={points}>
      {ALL.map((symbol) => (
        <Layer
          key={symbol}
          id={symbol}
          type="symbol"
          filter={["==", ["get", "symbol"], symbol]}
          layout={{
            "icon-image": symbol,
            "icon-size": onMap(worldMap, SYMBOLS[symbol].size, 1 / SIZE),
            "icon-anchor": "bottom",
            "icon-offset": [0, SIZE * 0.35],
            "icon-allow-overlap": true,
            "icon-ignore-placement": true,
            "symbol-sort-key": ["get", "y"],
          }}
        />
      ))}
    </Source>
  );
}
