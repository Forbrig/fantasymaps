import type { MapName } from "@/types/editorMap";
import styles from "./editor.module.scss";

interface PictureCropProps {
  picture: string;
  width: number;
  height: number;
  name: MapName;
}

/** PictureCrop — the piece of the map where a name is written, turned level. */
export function PictureCrop({ picture, width, height, name }: PictureCropProps) {
  const pad = name.height * 0.3;
  const angle = (name.angle * 180) / Math.PI;
  const box = [
    name.x - name.width / 2 - pad,
    name.y - name.height / 2 - pad,
    name.width + pad * 2,
    name.height + pad * 2,
  ];
  return (
    <svg className={styles.crop} viewBox={box.join(" ")} aria-hidden="true">
      <image
        href={picture}
        width={width}
        height={height}
        transform={`rotate(${-angle} ${name.x} ${name.y})`}
      />
    </svg>
  );
}
