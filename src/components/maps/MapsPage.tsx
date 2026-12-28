import { ButtonLink } from "@/components/ui/Button";
import { BUILT_IN_MAPS } from "@/data/maps";
import { asset } from "@/lib/utils/asset";
import { MapCard } from "./MapCard";
import { MapsHeader } from "./MapsHeader";
import { MyMaps } from "./MyMaps";
import styles from "./MapsPage.module.scss";

/** MapsPage — every map you can open, and the ones you are making. */
export function MapsPage() {
  return (
    <main className={styles.root}>
      <MapsHeader />
      <div className={styles.heading}>
        <h1 className={styles.title}>Maps</h1>
        <ButtonLink look="primary" href="/maps/new">
          New map
        </ButtonLink>
      </div>
      <MyMaps />
      <h2 className={styles.subtitle}>Test maps</h2>
      <ul className={styles.maps}>
        {BUILT_IN_MAPS.map(({ id, title, book, minimap }) => (
          <MapCard
            key={id}
            title={title}
            book={book}
            picture={asset(minimap)}
            state="Finished"
            isFinished
          >
            <ButtonLink href={`/?map=${id}`}>Open</ButtonLink>
          </MapCard>
        ))}
      </ul>
    </main>
  );
}
