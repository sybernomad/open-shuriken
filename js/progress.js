// Progression System: completed levels, stars, best scores, unlocked weapons.
// Persisted to localStorage (wrapped so private mode never crashes the game).

import { WEAPONS } from './weapons.js';

const KEY = 'open-shuriken-save-v1';

export const DEFAULT_SETTINGS = { shadows: true, devUnlock: false, invincible: false, fps: false };

const blank = () => ({ stars: {}, best: {}, gems: {}, weapon: 'hira', muted: false, settings: { ...DEFAULT_SETTINGS } });

export class Progress {
  constructor() {
    this.data = blank();
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const saved = JSON.parse(raw);
        this.data = { ...blank(), ...saved, settings: { ...DEFAULT_SETTINGS, ...(saved.settings || {}) } };
      }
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

  get settings() { return this.data.settings; }
  /** Developer option: every level and weapon available for testing. */
  get dev() { return !!this.data.settings.devUnlock; }

  isUnlocked(level) { return this.dev || level <= this.cleared + 1; }
  starsFor(level) { return this.data.stars[level] || 0; }
  get totalStars() { return Object.values(this.data.stars).reduce((a, b) => a + b, 0); }
  /** Gems: one per level, for completing its challenge. */
  hasGem(level) { return !!this.data.gems[level]; }
  get totalGems() { return Object.values(this.data.gems).filter(Boolean).length; }

  weaponUnlocked(w) { return this.dev || this.cleared >= w.unlock; }
  get weapons() { return WEAPONS.filter((w) => this.weaponUnlocked(w)); }

  /** Records a result; returns weapons newly unlocked by it. */
  complete(level, stars, score, gem = false) {
    const before = new Set(this.weapons.map((w) => w.id));
    this.data.stars[level] = Math.max(this.starsFor(level), stars);
    if (gem) this.data.gems[level] = true;
    this.data.best[level] = Math.max(this.data.best[level] || 0, score);
    this.save();
    return this.weapons.filter((w) => !before.has(w.id));
  }

  /** Clears progress but keeps settings. */
  reset() {
    const settings = this.data.settings;
    this.data = { ...blank(), muted: this.data.muted, settings };
    this.save();
  }
}
