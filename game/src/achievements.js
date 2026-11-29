// Achievements and player statistics (P4).
// Every achievement has a concrete, testable condition evaluated from
// delivery facts and cumulative stats. Rewards are titles and fanfare
// only — no gameplay part is ever locked behind an achievement.
import { STATS_KEY } from './config.js';

export const ACHIEVEMENTS = [
  { id: 'first', icon: '📦', name: 'First Delivery', desc: 'Deliver your first crate to a flag.', test: (s) => s.deliveries >= 1 },
  { id: 'perfect', icon: '✨', name: 'Perfect Delivery', desc: 'Deliver a crate without damaging it.', test: (s) => s.perfect >= 1 },
  { id: 'engineer', icon: '🔧', name: 'Scrap Engineer', desc: 'Deliver with a rig using 12+ different part kinds.', test: (s) => s.bestKinds >= 12 },
  { id: 'sky', icon: '🎈', name: 'Sky Master', desc: 'Deliver with a rig carrying a balloon or wing.', test: (s) => s.airDeliveries >= 1 },
  { id: 'heavy', icon: '🚛', name: 'Heavy Hauler', desc: 'Deliver with a rig weighing 8+ mass units.', test: (s) => s.heaviest >= 8 },
  { id: 'explosive', icon: '💥', name: 'Explosion Expert', desc: 'Complete the Explosive Route delivery.', test: (s) => s.explosiveDone === true },
  { id: 'creative', icon: '🎨', name: 'Creative Genius', desc: 'Deliver with a rig mixing 3+ link types.', test: (s) => s.bestLinkTypes >= 3 },
  { id: 'master', icon: '🏆', name: 'Master Builder', desc: 'Collect all 45 campaign stars.', test: (s, totalStars) => totalStars >= 45 },
];

export function defaultStats() {
  return {
    runs: 0,
    deliveries: 0,
    perfect: 0,
    partsPlaced: 0,
    kindsUsed: [],
    bestKinds: 0,
    heaviest: 0,
    airDeliveries: 0,
    explosiveDone: false,
    bestLinkTypes: 0,
    unlocked: [],
  };
}

export function loadStats() {
  try {
    const raw = JSON.parse(localStorage.getItem(STATS_KEY) || 'null');
    if (!raw || typeof raw !== 'object') return defaultStats();
    return { ...defaultStats(), ...raw };
  } catch {
    return defaultStats();
  }
}

export function saveStats(stats) {
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
  } catch {
    // Stats stay in memory when storage is blocked.
  }
}

// Returns the achievements newly unlocked by the current stats.
export function newlyUnlocked(stats, totalStars) {
  const fresh = [];
  for (const ach of ACHIEVEMENTS) {
    if (!stats.unlocked.includes(ach.id) && ach.test(stats, totalStars)) {
      stats.unlocked.push(ach.id);
      fresh.push(ach);
    }
  }
  return fresh;
}
