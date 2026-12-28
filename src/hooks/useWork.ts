import { useCallback, useEffect, useRef, useState } from "react";
import type { Work } from "@/components/editor/Working";
import type { OnStatus } from "@/lib/editor/mapReader";

/** Runs one slow job at a time, and keeps what to tell the author about it. */
export function useWork() {
  const [work, setWork] = useState<Work | null>(null);
  const current = useRef(0);

  // Whatever is still running when the screen closes is forgotten
  useEffect(() => () => void current.current++, []);

  /** The result, or undefined when it failed or was cancelled. */
  const run = useCallback(
    async <T>(
      job: (onStatus: OnStatus) => Promise<T>,
      whenItFails: string,
    ): Promise<T | undefined> => {
      const id = ++current.current;
      const isCurrent = () => id === current.current;
      try {
        const result = await job((text, part) => {
          if (isCurrent()) setWork({ text, part });
        });
        if (!isCurrent()) return undefined;
        setWork(null);
        return result;
      } catch (error) {
        console.error(error);
        if (isCurrent()) setWork({ text: "", error: whenItFails });
        return undefined;
      }
    },
    [],
  );

  const cancel = useCallback(() => {
    current.current++;
    setWork(null);
  }, []);

  return { work, isBusy: !!work && !work.error, run, cancel };
}
