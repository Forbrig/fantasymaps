"use client";

import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import "maplibre-gl/dist/maplibre-gl.css";
import { HomePage } from "@/components/home/HomePage";

// The map is big, so the home screen doesn't wait for it. It needs a browser to draw.
const AppLayout = dynamic(
  () => import("@/components/layout/AppLayout").then((file) => file.AppLayout),
  { ssr: false },
);

/** "/" is the home screen, and "/?map=westeros" opens that map. */
function HomeOrMap() {
  return useSearchParams().get("map") ? <AppLayout /> : <HomePage />;
}

export default function Page() {
  // The address is only known in the browser
  return (
    <Suspense>
      <HomeOrMap />
    </Suspense>
  );
}
