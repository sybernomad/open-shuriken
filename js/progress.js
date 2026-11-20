// Progression System: completed levels, stars, best scores, unlocked weapons.
// Persisted to localStorage (wrapped so private mode never crashes the game).

import { WEAPONS } from './weapons.js';

const KEY = 'open-shuriken-save-v1';

const blank = () => ({ stars: {}, best: {}, weapon: 'hira', muted: false });

export class Progress {
  constructor() {
    this.data = blank();
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) this.data = { ...blank(), ...JSON.parse(raw) };
    } catch { /* storage unavailable */ }
  }

  save() {
    try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch { /* ignore */ }
  }

  /** Highest level number (1-based) that has been cleared. */
  get cleared() {
    let n = 0;
    while (this.data.stars[n + 1]) n++;
    return n;
  }

  isUnlocked(level) { return level <= this.cleared + 1; }
  starsFor(level) { return this.data.stars[level] || 0; }
  get totalStars() { return Object.values(this.data.stars).reduce((a, b) => a + b, 0); }

  weaponUnlocked(w) { return this.cleared >= w.unlock; }
  get weapons() { return WEAPONS.filter((w) => this.weaponUnlocked(w)); }

  /** Records a result; returns weapons newly unlocked by it. */
  complete(level, stars, score) {
    const before = new Set(this.weapons.map((w) => w.id));
    this.data.stars[level] = Math.max(this.starsFor(level), stars);
    this.data.best[level] = Math.max(this.data.best[level] || 0, score);
    this.save();
    return this.weapons.filter((w) => !before.has(w.id));
  }

  reset() { this.data = blank(); this.save(); }
}
