"use client";

import { ReactNode } from "react";
import { MapProvider as ReactMapGLProvider } from "react-map-gl/maplibre";

interface ProvidersProps {
  children: ReactNode;
}

/**
 * Top-level providers.
 *
 * The old MapProvider context has been removed in Phase 0 and replaced
 * with a Zustand store (src/lib/stores/mapStore.ts). Zustand stores
 * don't need a provider wrapper — they're imported directly.
 *
 * The react-map-gl provider is still needed because useMap() from
 * react-map-gl requires it to share the map instance across child
 * components.
 */
export function Providers({ children }: ProvidersProps) {
  return <ReactMapGLProvider>{children}</ReactMapGLProvider>;
}
