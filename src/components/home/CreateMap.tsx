import { TEST_DRAWINGS } from "@/data/testDrawings";
import { useStartMap } from "@/hooks/useStartMap";
import { asset } from "@/lib/utils/asset";
import { DropArea } from "./DropArea";
import { ImportMap } from "./ImportMap";
import styles from "./CreateMap.module.scss";

interface CreateMapProps {
  isShort: boolean;
  onImported: () => void;
}

/** CreateMap — start from your drawing, a test drawing or a map file. */
export function CreateMap({ isShort, onImported }: CreateMapProps) {
  const { isBusy, error, startWithFile, startWithTest } = useStartMap();

  return (
    <>
      <DropArea isShort={isShort} isBusy={isBusy} onPick={startWithFile} />
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}

      <div>
        <h3 className={styles.heading}>No drawing? Start from one of these</h3>
        <ul className={styles.tests}>
          {TEST_DRAWINGS.map((drawing) => (
            <li key={drawing.title}>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => startWithTest(drawing)}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- small local file */}
                <img src={asset(drawing.minimap)} alt="" />
                <span>
                  <strong>{drawing.title}</strong>
                  {drawing.book}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      <ImportMap onImported={onImported} />
    </>
  );
}
