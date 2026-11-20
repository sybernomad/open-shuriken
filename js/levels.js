// Level definitions: 5 themed worlds x 5 levels. Each world ends with a boss.
// Monsters march from the gate toward the ninja; each one that crosses the
// red line costs a heart.
//
// spawn:     { t: seconds, type, x: lane (-6..6), motion?, hp?, speed?, scale?, boss? }
// obstacles: see obstacles.js — crate / barrel / wall / pillar in wood / steel / stone.

const at = (t, type, x, extra = {}) => ({ t, type, x, ...extra });
/** n monsters of a type every `gap` seconds, cycling through lanes. */
const stream = (t0, gap, type, lanes, n, extra = {}) =>
  Array.from({ length: n }, (_, i) => at(t0 + i * gap, type, lanes[i % lanes.length], extra));

const crate = (x, z, s = 1.3, kind = 'wood') => ({ shape: 'crate', kind, x, z, s });
const barrel = (x, z, s = 1.1) => ({ shape: 'barrel', kind: 'steel', x, z, s });
const pillar = (x, z, r = 0.55) => ({ shape: 'pillar', kind: 'stone', x, z, r });
/** Long wall centred at (x, z). kind: wood | steel | stone. */
const wall = (x, z, w, kind = 'wood', extra = {}) => ({ shape: 'wall', kind, x, z, w, ...extra });

export const WORLD_NAMES = ['Moonlit Dojo', 'Bamboo Grove', 'Sakura Sunset', 'Frozen Pantry', 'Hot Sauce Volcano'];

export const LEVELS = [
  // ───────────── World 1: Moonlit Dojo ─────────────
  {
    world: 0, name: 'First Cut',
    hint: 'Swipe at a monster to throw. Head shots deal DOUBLE damage!',
    spawns: stream(0.5, 3, 'tomato', [-2, 2, 0, -3, 3, 1], 6),
  },
  {
    world: 0, name: 'Carrot March',
    hint: 'Your swipe angle is the cut angle — swipe sideways to take off a head.',
    spawns: [...stream(0.5, 2.6, 'carrot', [-3, 3, 0, -1.5, 1.5], 6), ...stream(4, 3, 'tomato', [4, -4], 3)],
  },
  {
    world: 0, name: 'Pickle Haunt',
    hint: 'Hit a leg or arm to sever it. One-legged monsters hop slowly!',
    spawns: [...stream(0.5, 2.4, 'pickle', [-2, 2, 0, -4, 4, 1], 6), ...stream(7, 2.5, 'tomato', [0, -3, 3], 3)],
  },
  {
    world: 0, name: 'Crate Yard',
    hint: 'New weapon: Fan of Stars! Tap the weapon bar to switch. Crates catch blades.',
    obstacles: [crate(-2.6, -9), crate(2.8, -13), wall(0, -17, 3.5)],
    spawns: [...stream(0.5, 1.8, 'tomato', [-4, 4, 0, -2, 2], 6), ...stream(5, 2.2, 'onion', [-3, 3, 0], 5)],
  },
  {
    world: 0, name: 'BOSS: Gourdzilla',
    hint: 'The great pumpkin stomps in. Aim for its head!',
    obstacles: [crate(-4, -8), crate(4, -8)],
    spawns: [
      at(0.5, 'pumpkin', 0),
      ...stream(2, 2.4, 'tomato', [-5, 5, -3, 3], 6), ...stream(9, 2.5, 'carrot', [-2, 2], 4),
    ],
  },

  // ───────────── World 2: Bamboo Grove ─────────────
  {
    world: 1, name: 'Shroom Bloom',
    hint: 'Shroomlings hop fast. A wall splits the path in two.',
    obstacles: [wall(0, -11, 5)],
    spawns: [...stream(0.5, 1.6, 'mushroom', [-1, 1, -3, 3], 8), ...stream(6, 2.4, 'onion', [-4, 4], 4)],
  },
  {
    world: 1, name: 'Fence Line',
    hint: 'Walls funnel the horde through the gap — but heads poke over the top!',
    obstacles: [wall(-4.2, -10, 6.4), wall(4.2, -10, 6.4)],
    spawns: [
      ...stream(0.5, 1.8, 'carrot', [-5, 5, -2, 2], 6), ...stream(4, 2.2, 'corn', [-3, 3, 0], 5),
      ...stream(9, 2, 'pickle', [0, -4, 4], 4),
    ],
  },
  {
    world: 1, name: 'Corn Rows',
    hint: 'New weapon: Kunai — armor-piercing, 2 damage, skewers three in a row.',
    obstacles: [pillar(-3, -7), pillar(3, -7), pillar(-3, -14), pillar(3, -14), wall(0, -18, 3, 'stone')],
    spawns: [
      ...stream(0.5, 1.2, 'corn', [0, 0, -1, 1], 6), ...stream(5, 2.6, 'eggplant', [-3, 3], 3),
      ...stream(8, 1.4, 'mushroom', [-5, 5, -2, 2], 6),
    ],
  },
  {
    world: 1, name: 'Chili Chase',
    hint: 'Chilifiends sprint. Zig-zag walls slow them down.',
    obstacles: [wall(-2.5, -8, 6, 'wood', { slide: -1 }), wall(2.5, -15, 6, 'wood', { slide: 1 })],
    spawns: [...stream(1, 1.8, 'chili', [-4, 4, 0, -2, 2], 9), ...stream(3, 2.4, 'mushroom', [0, -3, 3], 5)],
  },
  {
    world: 1, name: 'BOSS: Broccolossus',
    hint: 'A walking forest. Chop its florets — they count as head shots.',
    obstacles: [wall(-5, -12, 4), wall(5, -12, 4), pillar(0, -6)],
    spawns: [
      at(0.5, 'broccoli', 0),
      ...stream(2, 1.8, 'corn', [-4, 4], 6), ...stream(6, 1.6, 'mushroom', [-2, 2, -5, 5], 8),
    ],
  },

  // ───────────── World 3: Sakura Sunset ─────────────
  {
    world: 2, name: 'Garlic Garden',
    hint: 'Garlic Ghouls weave between the stone pillars.',
    obstacles: [pillar(-4, -8), pillar(0, -10), pillar(4, -8), pillar(-2, -15), pillar(2, -15)],
    spawns: [...stream(0.5, 1.8, 'garlic', [-3, 3, 0, -5, 5], 8), ...stream(4, 2.2, 'onion', [-1, 1], 5)],
  },
  {
    world: 2, name: 'Lemon Rush',
    hint: 'Steel walls ricochet blades — bank shots around the corner!',
    obstacles: [wall(-3.6, -9, 4.5, 'steel', { rot: 0.35 }), wall(3.6, -9, 4.5, 'steel', { rot: -0.35 })],
    spawns: [...stream(0.5, 1.3, 'lemon', [-5, 5, 0, -2, 2], 10), ...stream(5, 2, 'chili', [-4, 4], 4)],
  },
  {
    world: 2, name: 'Condiment Court',
    hint: 'New weapon: Crescent Blade — flies out and back, slicing everything twice.',
    obstacles: [wall(-5.5, -11, 3.5), wall(0, -11, 3.5), wall(5.5, -11, 3.5)],
    spawns: [
      ...stream(0.5, 3, 'mustard', [-3, 3, 0], 3), ...stream(1.8, 3, 'ketchup', [3, -3, 0], 3),
      ...stream(5, 1.4, 'lemon', [-5, 5, -1, 1], 6),
    ],
  },
  {
    world: 2, name: 'Petal Storm',
    hint: 'A maze of walls and a storm of snacks.',
    obstacles: [
      wall(-4.5, -7, 4, 'stone'), wall(4.5, -7, 4, 'stone'), wall(0, -12, 5),
      wall(-5, -17, 3.5, 'steel'), wall(5, -17, 3.5, 'steel'),
    ],
    spawns: [
      ...stream(0.5, 1.2, 'garlic', [-2, 2, 0], 6), ...stream(3, 1.4, 'lemon', [-5, 5], 6),
      ...stream(7, 2.5, 'eggplant', [-3, 3], 3), ...stream(10, 1.3, 'tomato', [-4, 4, -1, 1], 8),
    ],
  },
  {
    world: 2, name: 'BOSS: Pineapplord',
    hint: 'His crown is his weak spot. Bring the Kunai.',
    obstacles: [pillar(-3.5, -9), pillar(3.5, -9), wall(0, -15, 4, 'steel')],
    spawns: [
      at(0.5, 'pineapple', 0),
      ...stream(2, 1.8, 'garlic', [-5, 5], 6), ...stream(7, 1.4, 'lemon', [-3, 3, -5, 5], 8),
    ],
  },

  // ───────────── World 4: Frozen Pantry ─────────────
  {
    world: 3, name: 'Cold Storage',
    hint: 'Mayo Golems are slow but tough. Frozen shelves block the way.',
    obstacles: [wall(-3, -8, 6, 'stone'), wall(3.5, -14, 6, 'stone')],
    spawns: [...stream(0.5, 3.5, 'mayo', [-2, 2, 0], 4), ...stream(2, 1.6, 'garlic', [-5, 5, -3, 3], 8)],
  },
  {
    world: 3, name: 'Ice Maze',
    hint: 'They snake through the maze. Catch them on the straightaways.',
    obstacles: [
      wall(-1.8, -6.5, 9, 'stone', { slide: 1 }),
      wall(1.8, -12, 9, 'stone', { slide: -1 }),
      wall(-1.8, -17.5, 9, 'stone', { slide: 1 }),
    ],
    spawns: [
      ...stream(0.5, 1.4, 'tomato', [-3, 0, 3], 8), ...stream(4, 1.8, 'corn', [-2, 2], 6),
      ...stream(9, 2.4, 'eggplant', [0], 3),
    ],
  },
  {
    world: 3, name: 'Frostbite',
    hint: 'New weapon: Oni Wheel — 3 damage, rolls through the horde, smashes wood.',
    obstacles: [barrel(-4, -7), barrel(4, -7), wall(0, -10, 4), wall(-5, -15, 3.5), wall(5, -15, 3.5)],
    spawns: [
      ...stream(0.5, 1, 'mushroom', [-5, -2, 2, 5], 10), ...stream(5, 2.4, 'mayo', [-3, 3], 4),
      ...stream(8, 1.4, 'pickle', [0, -4, 4], 6),
    ],
  },
  {
    world: 3, name: 'Deep Freeze',
    hint: 'Stampede through the ice! Fan and Oni Wheel are your friends.',
    obstacles: [crate(-5.5, -6), crate(5.5, -6), pillar(0, -9)],
    spawns: [
      ...stream(0.5, 0.45, 'tomato', [-5, -3, -1, 1, 3, 5], 14),
      ...stream(6, 0.7, 'lemon', [-4, 0, 4], 8),
      ...stream(10, 1.6, 'mayo', [-2, 2], 3),
    ],
  },
  {
    world: 3, name: 'BOSS: Mega Mayo',
    hint: 'A colossal jar of mayonnaise. Pop the lid!',
    obstacles: [wall(-4.5, -10, 4, 'stone'), wall(4.5, -10, 4, 'stone')],
    spawns: [
      at(0.5, 'mayo', 0, { boss: true, scale: 2.1, hp: 18, speed: 0.75 }),
      ...stream(2, 2.2, 'mustard', [-5, 5], 4), ...stream(3, 2.2, 'ketchup', [5, -5], 4),
      ...stream(8, 1.5, 'garlic', [-2, 2], 6),
    ],
  },

  // ───────────── World 5: Hot Sauce Volcano ─────────────
  {
    world: 4, name: 'Lava Flow',
    hint: 'The heat makes everything faster.',
    obstacles: [pillar(-4.5, -8), pillar(4.5, -8), pillar(-1.5, -13), pillar(1.5, -13)],
    spawns: [
      ...stream(0.5, 1.1, 'chili', [-5, 5, -2, 2, 0], 12, { speed: 3.6 }),
      ...stream(4, 1.3, 'lemon', [-3, 3], 8),
    ],
  },
  {
    world: 4, name: 'Pepper Fortress',
    hint: 'Heavy walls, heavy hitters. Lob over the top for head shots.',
    obstacles: [
      wall(-4.8, -7, 4.6, 'stone'), wall(4.8, -7, 4.6, 'stone'),
      wall(0, -12, 5.5, 'steel'), wall(-5, -17, 4), wall(5, -17, 4),
    ],
    spawns: [
      ...stream(0.5, 2.6, 'eggplant', [-2, 2, 0], 5), ...stream(1.5, 2.6, 'mustard', [3, -3], 4),
      ...stream(4, 1.3, 'chili', [-5, 5], 8), ...stream(12, 2, 'mayo', [-1, 1], 3),
    ],
  },
  {
    world: 4, name: 'Twin Terrors',
    hint: 'Gourdzilla and Broccolossus return — together.',
    obstacles: [pillar(0, -7), wall(-5, -13, 3.5, 'stone'), wall(5, -13, 3.5, 'stone')],
    spawns: [
      at(0.5, 'pumpkin', -3, { hp: 10 }), at(2, 'broccoli', 3, { hp: 9 }),
      ...stream(4, 1.6, 'mushroom', [-5, 5, -1, 1], 10), ...stream(10, 1.8, 'corn', [-3, 3], 6),
    ],
  },
  {
    world: 4, name: 'Inferno',
    hint: 'Everything the pantry has left. Survive!',
    obstacles: [crate(-5, -6), crate(5, -6), wall(0, -10, 4, 'steel'), pillar(-4, -15), pillar(4, -15)],
    spawns: [
      ...stream(0.5, 0.6, 'tomato', [-5, -2, 2, 5], 10), ...stream(4, 0.9, 'chili', [-4, 0, 4], 9),
      ...stream(8, 1.5, 'garlic', [-3, 3], 6), ...stream(12, 2.5, 'mayo', [-2, 2], 4),
      ...stream(14, 1, 'lemon', [-5, 5, 0], 9),
    ],
  },
  {
    world: 4, name: 'FINAL BOSS: Melonarch',
    hint: 'The tyrant of the produce aisle and his royal court. Topple the crown!',
    obstacles: [wall(-5, -9, 4, 'stone'), wall(5, -9, 4, 'stone'), barrel(0, -6)],
    spawns: [
      at(0.5, 'melon', 0),
      ...stream(2, 1.4, 'tomato', [-5, 5, -3, 3], 10),
      ...stream(8, 1.5, 'chili', [-4, 4], 6),
      at(14, 'pineapple', -3, { hp: 10, scale: 1.4 }),
      ...stream(16, 1.2, 'lemon', [-5, 5, -2, 2], 8),
    ],
  },
];
