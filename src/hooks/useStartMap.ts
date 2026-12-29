import { useRouter } from "next/navigation";
import { useState } from "react";
import type { TEST_DRAWINGS } from "@/data/testDrawings";
import { saveMap } from "@/lib/editor/mapStorage";
import { newMap } from "@/lib/editor/newMap";
import { asset } from "@/lib/utils/asset";

type TestDrawing = (typeof TEST_DRAWINGS)[number];

/** Turns a picture into a new map and opens it in the editor. */
export function useStartMap() {
  const router = useRouter();
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const start = async (
    getPicture: () => Promise<Blob>,
    about: { title: string; book: string },
  ) => {
    setIsBusy(true);
    setError(null);
    try {
      const map = await newMap(await getPicture(), about);
      await saveMap(map);
      router.push(`/editor?id=${map.id}`);
    } catch (problem) {
      console.error(problem);
      setError(
        problem instanceof Error && problem.message
          ? problem.message
          : "This picture could not be opened.",
      );
      setIsBusy(false);
    }
  };

  const startWithFile = (file?: File) => {
    if (!file || isBusy) return;
    const title = file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ");
    void start(async () => file, { title, book: "" });
  };

  const startWithTest = ({ title, book, picture }: TestDrawing) =>
    void start(async () => {
      const response = await fetch(asset(picture));
      if (!response.ok) throw new Error("This drawing could not be downloaded.");
      return response.blob();
    }, { title, book });

  return { isBusy, error, startWithFile, startWithTest };
}
