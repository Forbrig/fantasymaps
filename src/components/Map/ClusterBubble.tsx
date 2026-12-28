import type { Cluster } from "@/lib/clusterPlaces";
import styles from "./ClusterBubble.module.scss";

interface ClusterBubbleProps {
  cluster: Cluster;
  onOpen: (cluster: Cluster) => void;
}

/** ClusterBubble — the number of places in a group. Pressing it zooms in on them. */
export function ClusterBubble({ cluster, onOpen }: ClusterBubbleProps) {
  const { x, y, places } = cluster;

  return (
    <button
      type="button"
      className={styles.root}
      style={{ left: x, top: y }}
      onClick={() => onOpen(cluster)}
      aria-label={`Zoom in on ${places.map((p) => p.name).join(", ")}`}
    >
      {places.length}
    </button>
  );
}
