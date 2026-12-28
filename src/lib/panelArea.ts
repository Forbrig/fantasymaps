/** Which part of the map the open panel covers. Same sizes as AppLayout.module.scss. */
const PHONE_MAX_WIDTH_PX = 640;
const PANEL_RIGHT_EDGE_PX = 440;

const isPhone = () => window.innerWidth <= PHONE_MAX_WIDTH_PX;

/** Moves a place to the middle of the part of the map the panel leaves free. */
export const panelOffset = (): [number, number] =>
  isPhone() ? [0, -window.innerHeight / 6] : [PANEL_RIGHT_EDGE_PX / 2, 0];

/** Whether a point on the map ends up under the open panel. */
export const isUnderPanel = (x: number, y: number) =>
  isPhone() ? y > window.innerHeight / 2 - 40 : x < PANEL_RIGHT_EDGE_PX + 20;
