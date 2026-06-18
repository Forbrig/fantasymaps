"use client";

import { Header } from "./Header";
import { Footer } from "./Footer";
import { LeftPanel } from "./LeftPanel";
import { Map } from "@/components/Map";
import { LoreSidebar } from "@/components/lore/LoreSidebar";
import { Search } from "@/components/Search";
import { useUiStore } from "@/lib/stores/uiStore";
import styles from "./AppLayout.module.scss";

/**
 * AppLayout — responsive 3-column layout.
 *
 * Desktop (>1024px):  240px left panel | flexible map | 400px sidebar
 * Tablet (641–1024px): flexible map | 360px sidebar (no left panel)
 * Mobile (≤640px):    single column — map fills screen, sidebar is a
 *                     bottom sheet toggled by the header button
 *
 * Phase 1 issue #15.
 */
export function AppLayout() {
  const sidebarOpen = useUiStore((s) => s.sidebarOpen);
  const toggleSidebar = useUiStore((s) => s.toggleSidebar);

  return (
    <div className={styles.root}>
      <Header onToggleSidebar={toggleSidebar} />
      <main className={styles.grid} data-sidebar-open={sidebarOpen}>
        <aside className={styles.left}>
          <LeftPanel />
        </aside>
        <section className={styles.mapArea}>
          <div className={styles.searchOverlay}>
            <Search />
          </div>
          <Map />
        </section>
        <aside className={styles.sidebar} aria-hidden={!sidebarOpen}>
          <LoreSidebar />
        </aside>
      </main>
      <Footer />
    </div>
  );
}
