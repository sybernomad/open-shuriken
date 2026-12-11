// Level challenges: one optional goal per level, on top of simply surviving.
// Completing it earns that level's gem (shown in the level select).
import { weaponById } from './weapons.js';

const C = (type, n, text) => ({ type, n, text });

/** Builders used by levels.js. */
export const CH = {
  headshots: (n) => C('headshots', n, `Land ${n} headshots`),
  drops: (n) => C('drops', n, `Knock ${n} monster${n > 1 ? 's' : ''} off a bridge`),
  limbs: (n) => C('limbs', n, `Sever ${n} limbs`),
  shields: (n) => C('shields', n, `Break ${n} shields`),
  combo: (n) => C('combo', n, `Slice ${n} monsters with one throw`),
  flawless: () => C('flawless', 0, "Don't lose a heart"),
  throws: (n) => C('throws', n, `Win with ${n} throws or fewer`),
  accuracy: (n) => C('accuracy', n, `Hit something with ${n}% of throws`),
  broken: (n) => C('broken', n, `Smash ${n} obstacles or bridges`),
  weak: (n) => C('weak', n, `Hit ${n} glowing weak spots`),
  deflects: (n) => C('deflects', n, `Destroy ${n} thrown things in mid-air`),
  only: (id) => C('only', id, `Win using only the ${weaponById(id).name}`),
};

/** Current value toward the goal (for the HUD). */
export function challengeValue(c, g) {
  const s = g.stats;
  switch (c.type) {
    case 'headshots': return s.headshots;
    case 'drops': return s.drops;
    case 'limbs': return s.limbs;
    case 'shields': return s.shields;
    case 'broken': return s.broken;
    case 'weak': return s.weak;
    case 'deflects': return s.deflects;
    case 'combo': return s.maxCombo;
    case 'throws': return g.thrown;
    case 'accuracy': return g.thrown ? Math.round((s.hitThrows.size / g.thrown) * 100) : 100;
    default: return 0;
  }
}

/** Short progress text, e.g. "Headshots 2/5". */
export function challengeProgress(c, g) {
  const v = challengeValue(c, g);
  switch (c.type) {
    case 'flawless': return g.hearts === 3 ? 'No hearts lost' : 'Heart lost ✗';
    case 'only': return [...g.stats.weapons].every((w) => w === c.n) ? `${weaponById(c.n).short} only` : 'Other weapon used ✗';
    case 'throws': return `Throws ${v}/${c.n}${v > c.n ? ' ✗' : ''}`;
    case 'accuracy': return `Accuracy ${v}% / ${c.n}%`;
    case 'combo': return `Best throw ${v}/${c.n}${v >= c.n ? ' ✓' : ''}`;
    default: {
      const label = { headshots: 'Headshots', drops: 'Knocked off', limbs: 'Limbs', shields: 'Shields', broken: 'Smashed', weak: 'Weak spots', deflects: 'Swatted' }[c.type];
      return `${label} ${Math.min(v, c.n)}/${c.n}${v >= c.n ? ' ✓' : ''}`;
    }
  }
}

/** Was the challenge met? (checked when the level is won) */
export function challengeMet(c, g) {
  const v = challengeValue(c, g);
  switch (c.type) {
    case 'flawless': return g.hearts === 3;
    case 'only': return g.stats.weapons.size > 0 && [...g.stats.weapons].every((w) => w === c.n);
    case 'throws': return v <= c.n;
    case 'accuracy': return v >= c.n;
    default: return v >= c.n;
  }
}
