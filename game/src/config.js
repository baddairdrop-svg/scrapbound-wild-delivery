// Shared constants for SCRAPBOUND: WILD DELIVERY.
// Logical playfield is 1280x720; the canvas scales to the window while the
// world scrolls sideways, so levels can be wider than one screen.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const STEP = 1 / 60;
export const GRAVITY = 980;
export const GRID = 28;
export const SNAP_DIST = 46;
export const WORLD_W = 3600;
export const SAVE_KEY = 'scrapbound-wild-delivery-v1';
export const BLUEPRINT_KEY = 'scrapbound-blueprints-v1';
export const STATS_KEY = 'scrapbound-stats-v1';

export const COLORS = {
  ink: '#22303c',
  paper: '#fff7e6',
  wood: '#b07a3f',
  woodDark: '#7c4f24',
  steel: '#8fa3b3',
  steelDark: '#4d6478',
  rubber: '#2e3440',
  balloon: '#ff5d73',
  rocket: '#ff8c42',
  cargo: '#ffd166',
  flag: '#06d6a0',
  tnt: '#ef476f',
  water: '#3aaed8',
  grass: '#7bc950',
  rock: '#b08968',
  sand: '#f2d492',
};

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function dist2(ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  return dx * dx + dy * dy;
}
