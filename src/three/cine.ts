/** Shared by the 3D camera and the page's film layer: how fast the camera is flying and how far it is from the hero. */
export const cine = {
  /** Stations per second, smoothed. */
  vel: 0,
  /** 0 parked on a station, 1 halfway between two. */
  swoop: 0,
  /** 0 on the hero, 1 once you have scrolled past it, so the opening screen stays as it was. */
  away: 0,
  /** The camera's current field of view, for the viewfinder readout. */
  fov: 50,
};
