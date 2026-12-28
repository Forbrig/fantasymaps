"use client";

import { Suspense } from "react";
import "maplibre-gl/dist/maplibre-gl.css";
import { AppLayout } from "@/components/layout/AppLayout";

export default function Home() {
  // The map to open is in the address, which is only known in the browser
  return (
    <Suspense>
      <AppLayout />
    </Suspense>
  );
}
