// Level definitions: 9 themed worlds x 5 levels. Each world ends with a boss.
// Monsters march from the gate toward the ninja; each one that crosses the
// red line costs a heart.
//
// spawn:     { t: seconds, type, x: lane (-6..6), motion?, hp?, speed?, scale?, boss?, shield? }
//            shield: 'wood' | 'steel' | 'iron' (iron never breaks)
// weather:   optional 'rain' | 'storm' | 'blizzard' | 'sandstorm' | 'fog' | 'ashfall' (weather.js);
//            defaults to the world's weather, null for clear skies.
// obstacles: see obstacles.js — crate / barrel / wall / pillar in wood / steel / stone —
//            plus chasms with bridges (chasms.js).
// challenge: optional goal for the level's gem (challenges.js).
import { CH } from './challenges.js';

const at = (t, type, x, extra = {}) => ({ t, type, x, ...extra });
/** n monsters of a type every `gap` seconds, cycling through lanes. */
const stream = (t0, gap, type, lanes, n, extra = {}) =>
  Array.from({ length: n }, (_, i) => at(t0 + i * gap, type, lanes[i % lanes.length], extra));

const crate = (x, z, s = 1.3, kind = 'wood') => ({ shape: 'crate', kind, x, z, s });
const barrel = (x, z, s = 1.1) => ({ shape: 'barrel', kind: 'steel', x, z, s });
const pillar = (x, z, r = 0.55) => ({ shape: 'pillar', kind: 'stone', x, z, r });
/** Long wall centred at (x, z). kind: wood | steel | stone. */
const wall = (x, z, w, kind = 'wood', extra = {}) => ({ shape: 'wall', kind, x, z, w, ...extra });
/** Chasm across the arena at z (d deep), crossable only on the bridges: [x, width?] pairs. */
const chasm = (z, bridges, d = 3) => ({ shape: 'chasm', z, d, bridges: bridges.map(([x, w]) => ({ x, w })) });

export const WORLD_NAMES = [
  'Moonlit Dojo', 'Bamboo Grove', 'Sakura Sunset', 'Frozen Pantry', 'Hot Sauce Volcano', 'Wasabi Canyon', 'Night Market',
  'Haunted Patch', 'Toxic Swamp',
];

export const LEVELS = [
  // ───────────── World 1: Moonlit Dojo ─────────────
  {
    world: 0, name: 'First Cut', challenge: CH.headshots(2),
    hint: 'Swipe at a monster to throw. Head shots deal DOUBLE damage!',
    spawns: stream(0.5, 3, 'tomato', [-2, 2, 0, -3, 3, 1], 6),
  },
  {
    world: 0, name: 'Carrot March', challenge: CH.flawless(),
    hint: 'Your swipe angle is the cut angle — swipe sideways to take off a head.',
    spawns: [...stream(0.5, 2.6, 'carrot', [-3, 3, 0, -1.5, 1.5], 6), ...stream(4, 3, 'tomato', [4, -4], 3)],
  },
  {
    world: 0, name: 'Pickle Haunt', challenge: CH.limbs(3),
    hint: 'Hit a leg or arm to sever it. One-legged monsters hop slowly!',
    spawns: [...stream(0.5, 2.4, 'pickle', [-2, 2, 0, -4, 4, 1], 6), ...stream(7, 2.5, 'tomato', [0, -3, 3], 3)],
  },
  {
    world: 0, name: 'Crate Yard', challenge: CH.combo(2),
    hint: 'New weapon: Fan of Stars! Tap the weapon bar to switch. Crates catch blades.',
    obstacles: [crate(-2.6, -9), crate(2.8, -13), wall(0, -17, 3.5)],
    spawns: [...stream(0.5, 1.8, 'tomato', [-4, 4, 0, -2, 2], 6), ...stream(5, 2.2, 'onion', [-3, 3, 0], 5)],
  },
  {
    world: 0, name: 'BOSS: Gourdzilla', challenge: CH.headshots(6),
    hint: 'The great pumpkin stomps in. Aim for its head!',
    obstacles: [crate(-4, -8), crate(4, -8)],
    spawns: [
      at(0.5, 'pumpkin', 0),
      ...stream(2, 2.4, 'tomato', [-5, 5, -3, 3], 6), ...stream(9, 2.5, 'carrot', [-2, 2], 4),
    ],
  },

  // ───────────── World 2: Bamboo Grove ─────────────
  {
    world: 1, name: 'Shroom Bloom', challenge: CH.drops(2),
    hint: 'A stream with two bridges! Swipe sideways to shove monsters into the water.',
    obstacles: [wall(0, -8, 5), chasm(-15, [[-3.5], [3.5]])],
    spawns: [...stream(0.5, 1.6, 'mushroom', [-1, 1, -3, 3], 8), ...stream(6, 2.4, 'onion', [-4, 4], 4)],
  },
  {
    world: 1, name: 'Fence Line', challenge: CH.headshots(5),
    hint: 'Walls funnel the horde through the gap — but heads poke over the top!',
    obstacles: [wall(-4.2, -10, 6.4), wall(4.2, -10, 6.4)],
    spawns: [
      ...stream(0.5, 1.8, 'carrot', [-5, 5, -2, 2], 6), ...stream(4, 2.2, 'corn', [-3, 3, 0], 5),
      ...stream(9, 2, 'pickle', [0, -4, 4], 4),
    ],
  },
  {
    world: 1, name: 'Corn Rows', challenge: CH.combo(3),
    hint: 'New weapon: Kunai — armor-piercing, 2 damage, skewers three in a row.',
    obstacles: [pillar(-3, -7), pillar(3, -7), pillar(-3, -14), pillar(3, -14), wall(0, -18, 3, 'stone')],
    spawns: [
      ...stream(0.5, 1.2, 'corn', [0, 0, -1, 1], 6), ...stream(5, 2.6, 'eggplant', [-3, 3], 3),
      ...stream(8, 1.4, 'mushroom', [-5, 5, -2, 2], 6),
    ],
  },
  {
    world: 1, name: 'Chili Chase', weather: 'rain', challenge: CH.flawless(),
    hint: 'Chilifiends sprint. Zig-zag walls slow them down.',
    obstacles: [wall(-2.5, -8, 6, 'wood', { slide: -1 }), wall(2.5, -15, 6, 'wood', { slide: 1 })],
    spawns: [...stream(1, 1.8, 'chili', [-4, 4, 0, -2, 2], 9), ...stream(3, 2.4, 'mushroom', [0, -3, 3], 5)],
  },
  {
    world: 1, name: 'BOSS: Broccolossus', weather: 'storm', challenge: CH.headshots(8),
    hint: 'A walking forest. Chop its florets — they count as head shots.',
    obstacles: [wall(-5, -12, 4), wall(5, -12, 4), pillar(0, -6)],
    spawns: [
      at(0.5, 'broccoli', 0),
      ...stream(2, 1.8, 'corn', [-4, 4], 6), ...stream(6, 1.6, 'mushroom', [-2, 2, -5, 5], 8),
    ],
  },

  // ───────────── World 3: Sakura Sunset ─────────────
  {
    world: 2, name: 'Garlic Garden', challenge: CH.drops(3),
    hint: 'A koi stream with three bridges. Garlic Ghouls weave — and wobble near the edge.',
    obstacles: [pillar(-4, -7), pillar(0, -8.5), pillar(4, -7), chasm(-13, [[-5], [0], [5]]), pillar(-2.5, -18), pillar(2.5, -18)],
    spawns: [...stream(0.5, 1.8, 'garlic', [-3, 3, 0, -5, 5], 8), ...stream(4, 2.2, 'onion', [-1, 1], 5)],
  },
  {
    world: 2, name: 'Lemon Rush', challenge: CH.accuracy(70),
    hint: 'Steel walls ricochet blades — bank shots around the corner!',
    obstacles: [wall(-3.6, -9, 4.5, 'steel', { rot: 0.35 }), wall(3.6, -9, 4.5, 'steel', { rot: -0.35 })],
    spawns: [...stream(0.5, 1.3, 'lemon', [-5, 5, 0, -2, 2], 10), ...stream(5, 2, 'chili', [-4, 4], 4)],
  },
  {
    world: 2, name: 'Condiment Court', challenge: CH.shields(3),
    hint: 'New weapon: Crescent Blade! Some Mustard Menaces carry wooden shields — two hits breaks one.',
    obstacles: [wall(-5.5, -11, 3.5), wall(0, -11, 3.5), wall(5.5, -11, 3.5)],
    spawns: [
      ...stream(0.5, 3, 'mustard', [-3, 3, 0], 3, { shield: 'wood' }), ...stream(1.8, 3, 'ketchup', [3, -3, 0], 3),
      ...stream(5, 1.4, 'lemon', [-5, 5, -1, 1], 6),
    ],
  },
  {
    world: 2, name: 'Petal Storm', weather: 'fog', challenge: CH.limbs(6),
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
    world: 2, name: 'BOSS: Pineapplord', challenge: CH.only('kunai'),
    hint: 'His crown is his weak spot. Bring the Kunai.',
    obstacles: [pillar(-3.5, -9), pillar(3.5, -9), wall(0, -15, 4, 'steel')],
    spawns: [
      at(0.5, 'pineapple', 0),
      ...stream(2, 1.8, 'garlic', [-5, 5], 6), ...stream(7, 1.4, 'lemon', [-3, 3, -5, 5], 8),
    ],
  },

  // ───────────── World 4: Frozen Pantry ─────────────
  {
    world: 3, name: 'Cold Storage', challenge: CH.headshots(8),
    hint: 'Mayo Golems are slow but tough. Frozen shelves block the way.',
    obstacles: [wall(-3, -8, 6, 'stone'), wall(3.5, -14, 6, 'stone')],
    spawns: [...stream(0.5, 3.5, 'mayo', [-2, 2, 0], 4), ...stream(2, 1.6, 'garlic', [-5, 5, -3, 3], 8)],
  },
  {
    world: 3, name: 'Ice Maze', challenge: CH.throws(35),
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
    world: 3, name: 'Frostbite', weather: 'blizzard', challenge: CH.combo(4),
    hint: 'New weapon: Oni Wheel — 3 damage, rolls through the horde, smashes wood.',
    obstacles: [barrel(-4, -7), barrel(4, -7), wall(0, -10, 4), wall(-5, -15, 3.5), wall(5, -15, 3.5)],
    spawns: [
      ...stream(0.5, 1, 'mushroom', [-5, -2, 2, 5], 10), ...stream(5, 2.4, 'mayo', [-3, 3], 4),
      ...stream(8, 1.4, 'pickle', [0, -4, 4], 6),
    ],
  },
  {
    world: 3, name: 'Deep Freeze', challenge: CH.drops(4),
    hint: 'Stampede over the icy river! Fan and Oni Wheel are your friends.',
    obstacles: [crate(-5.5, -6), crate(5.5, -6), pillar(0, -8.5), chasm(-14, [[-5], [0], [5]])],
    spawns: [
      ...stream(0.5, 0.45, 'tomato', [-5, -3, -1, 1, 3, 5], 14),
      ...stream(6, 0.7, 'lemon', [-4, 0, 4], 8),
      ...stream(10, 1.6, 'mayo', [-2, 2], 3),
    ],
  },
  {
    world: 3, name: 'BOSS: Mega Mayo', weather: 'blizzard', challenge: CH.flawless(),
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
    world: 4, name: 'Lava Flow', challenge: CH.drops(5),
    hint: 'The heat makes everything faster. Knock them into the lava!',
    obstacles: [pillar(-4.5, -7), pillar(4.5, -7), chasm(-12, [[-3], [3]]), pillar(0, -17)],
    spawns: [
      ...stream(0.5, 1.1, 'chili', [-5, 5, -2, 2, 0], 12, { speed: 3.6 }),
      ...stream(4, 1.3, 'lemon', [-3, 3], 8),
    ],
  },
  {
    world: 4, name: 'Pepper Fortress', challenge: CH.headshots(12),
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
    world: 4, name: 'Twin Terrors', challenge: CH.limbs(8),
    hint: 'Gourdzilla and Broccolossus return — together.',
    obstacles: [pillar(0, -7), wall(-5, -13, 3.5, 'stone'), wall(5, -13, 3.5, 'stone')],
    spawns: [
      at(0.5, 'pumpkin', -3, { hp: 10 }), at(2, 'broccoli', 3, { hp: 9 }),
      ...stream(4, 1.6, 'mushroom', [-5, 5, -1, 1], 10), ...stream(10, 1.8, 'corn', [-3, 3], 6),
    ],
  },
  {
    world: 4, name: 'Inferno', weather: 'ashfall', challenge: CH.combo(5),
    hint: 'Everything the pantry has left. Survive!',
    obstacles: [crate(-5, -6), crate(5, -6), wall(0, -10, 4, 'steel'), pillar(-4, -15), pillar(4, -15)],
    spawns: [
      ...stream(0.5, 0.6, 'tomato', [-5, -2, 2, 5], 10), ...stream(4, 0.9, 'chili', [-4, 0, 4], 9),
      ...stream(8, 1.5, 'garlic', [-3, 3], 6), ...stream(12, 2.5, 'mayo', [-2, 2], 4),
      ...stream(14, 1, 'lemon', [-5, 5, 0], 9),
    ],
  },
  {
    world: 4, name: 'BOSS: Melonarch', weather: 'ashfall', challenge: CH.flawless(),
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

  // ───────────── World 6: Wasabi Canyon ─────────────
  {
    world: 5, name: 'Rope Bridge', challenge: CH.drops(4),
    hint: 'One bridge over the canyon. Swipe sideways across a monster to shove it off!',
    obstacles: [chasm(-12, [[0, 2.6]])],
    spawns: [
      ...stream(0.5, 1.6, 'wasabi', [-4, 4, -1, 1], 8), ...stream(4, 0.7, 'grape', [-5, -2, 2, 5], 10),
      ...stream(10, 2.2, 'carrot', [-3, 3], 4),
    ],
  },
  {
    world: 5, name: 'Spud Patrol', challenge: CH.shields(4),
    hint: 'Spud Knights carry wooden shields. Break them, lob over them, or cut off the arm holding one.',
    obstacles: [chasm(-13, [[-4], [4]]), crate(0, -8)],
    spawns: [
      ...stream(0.5, 3, 'potato', [-4, 4, 0], 6), ...stream(2, 1.5, 'wasabi', [-2, 2], 6),
      ...stream(9, 0.8, 'grape', [-5, 5, 0], 9),
    ],
  },
  {
    world: 5, name: 'Twin Gorges', challenge: CH.drops(6),
    hint: 'Two gorges, bridges on opposite sides. Radish Ronin hide behind steel.',
    obstacles: [chasm(-8, [[-3.5]], 2.6), chasm(-16, [[3.5]], 2.6)],
    spawns: [
      ...stream(0.5, 1.7, 'banana', [-3, 3, 0], 8), ...stream(3, 2.6, 'radish', [-4, 4], 5),
      ...stream(9, 1.4, 'chili', [-5, 5, 0], 6),
    ],
  },
  {
    world: 5, name: 'Grape Avalanche', weather: 'sandstorm', challenge: CH.combo(4),
    hint: 'A landslide of Grapelings! Three narrow bridges — line them up.',
    obstacles: [chasm(-11, [[-5, 1.9], [0, 1.9], [5, 1.9]])],
    spawns: [
      ...stream(0.5, 0.35, 'grape', [-5, -3, -1, 1, 3, 5], 30),
      ...stream(5, 1.6, 'wasabi', [-4, 4, 0], 6), ...stream(9, 2.6, 'potato', [-2, 2], 3),
    ],
  },
  {
    world: 5, name: 'BOSS: Cabbage Khan', weather: 'sandstorm', challenge: CH.headshots(6),
    hint: 'His steel shield turns blades. Crack it with the Kunai or Oni Wheel — or shove him into the canyon!',
    obstacles: [chasm(-12, [[0, 3.6], [-6, 2.2], [6, 2.2]])],
    spawns: [
      at(0.5, 'cabbage', 0),
      ...stream(2, 2.4, 'soy', [-5, 5], 4), ...stream(4, 1.4, 'wasabi', [-3, 3, -6, 6], 8),
      ...stream(11, 0.6, 'grape', [-5, 0, 5], 9),
    ],
  },

  // ───────────── World 7: Night Market ─────────────
  {
    world: 6, name: 'Lantern Alley', challenge: CH.accuracy(75),
    hint: 'The market canal has one stone bridge. Soy Sentries are slow but well armored.',
    obstacles: [wall(-5, -7, 3.5), wall(5, -7, 3.5), chasm(-14, [[0, 3]])],
    spawns: [
      ...stream(0.5, 3, 'soy', [-2, 2], 4), ...stream(1.5, 1.4, 'banana', [-5, 5, -1, 1], 8),
      ...stream(8, 1.2, 'lemon', [-4, 4], 6),
    ],
  },
  {
    world: 6, name: 'Shield Wall', challenge: CH.shields(8),
    hint: 'A phalanx of shields. Kunai and Oni Wheel punch straight through them.',
    obstacles: [barrel(-4, -9), barrel(4, -9), wall(0, -15, 4, 'steel')],
    spawns: [
      ...stream(0.5, 2, 'potato', [-4, 4, 0], 5), ...stream(1.5, 2.2, 'radish', [-2, 2], 5),
      ...stream(4, 2.5, 'carrot', [-5, 5, 0], 5, { shield: 'wood' }), ...stream(9, 3, 'soy', [-3, 3], 3),
    ],
  },
  {
    world: 6, name: 'Canal Crossing', weather: 'rain', challenge: CH.drops(8),
    hint: 'Two canals, four bridges. Every shove counts!',
    obstacles: [chasm(-7.5, [[-5], [2]], 2.4), chasm(-15, [[-2], [5]], 2.4)],
    spawns: [
      ...stream(0.5, 1.2, 'banana', [-4, 4, 0], 9), ...stream(3, 1.5, 'tomato', [-5, 5, -2, 2], 8),
      ...stream(7, 2.6, 'potato', [-3, 3], 4), ...stream(10, 0.6, 'grape', [-5, 0, 5], 9),
    ],
  },
  {
    world: 6, name: 'Rush Hour', challenge: CH.flawless(),
    hint: 'Closing time and everyone is in a hurry.',
    obstacles: [crate(-5, -8), crate(5, -8), chasm(-13, [[-4], [0], [4]])],
    spawns: [
      ...stream(0.5, 0.8, 'wasabi', [-5, -2, 2, 5], 10), ...stream(3, 0.9, 'chili', [-4, 0, 4], 9),
      ...stream(6, 0.8, 'lemon', [-3, 3], 8), ...stream(10, 1.8, 'radish', [-2, 2], 4),
      ...stream(13, 0.4, 'grape', [-5, -3, -1, 1, 3, 5], 18),
    ],
  },
  {
    world: 6, name: 'BOSS: Durian Dread', weather: 'storm', challenge: CH.headshots(10),
    hint: 'The King of Fruits, and he smells terrible. Only the spikes on his crown count as head shots!',
    obstacles: [chasm(-12, [[0, 3.8], [-6, 2.2], [6, 2.2]]), wall(-4.5, -7, 3, 'stone'), wall(4.5, -7, 3, 'stone')],
    spawns: [
      at(0.5, 'durian', 0),
      ...stream(2, 1.6, 'wasabi', [-6, 6], 6), ...stream(6, 2.5, 'potato', [-3, 3], 4),
      at(12, 'cabbage', -5, { hp: 12, scale: 1.5 }),
      ...stream(14, 0.5, 'grape', [-5, -2, 2, 5], 12), ...stream(18, 2, 'soy', [-6, 6], 4),
    ],
  },
  // ───────────── World 8: Haunted Patch (thunderstorm) ─────────────
  {
    world: 7, name: 'Graveyard Shift', challenge: CH.deflects(4),
    hint: 'Banana Bruisers throw peels at you! Swipe across a peel (or hit it) to slice it before it lands.',
    obstacles: [crate(-4, -10), crate(4, -12)],
    spawns: [
      ...stream(0.5, 1.8, 'tomato', [-3, 3, 0], 5), ...stream(3, 4, 'banana_bruiser', [-2, 2], 4),
      ...stream(8, 1.5, 'carrot', [-5, 5, -1, 1], 6),
    ],
  },
  {
    world: 7, name: 'Iron Wall', challenge: CH.limbs(5),
    hint: 'Purple IRON shields never break. Lob a blade over the top, hit from the side, or cut off the shield arm!',
    spawns: [
      ...stream(0.5, 3, 'turnip', [-3, 3, 0], 3), ...stream(2, 1.4, 'banana', [-5, 5, -1, 1], 6),
      ...stream(8, 3, 'potato', [-4, 4], 4, { shield: 'iron' }), ...stream(12, 2, 'mutomato', [0], 2),
    ],
  },
  {
    world: 7, name: 'Coconut Crypt', challenge: CH.weak(6),
    hint: 'ARMORED monsters shrug off blades. Hit the glowing orange weak spot — or take off their limbs.',
    obstacles: [pillar(-3, -9), pillar(3, -9), pillar(0, -15)],
    spawns: [
      ...stream(0.5, 3, 'coconut', [-2, 2, 0], 4), ...stream(4, 3.2, 'artichoke', [-4, 4], 4),
      ...stream(6, 1, 'grape', [-5, 0, 5], 6),
    ],
  },
  {
    world: 7, name: 'Crumbling Crossing', challenge: CH.broken(4),
    hint: 'Bridges and crates break! Smash a bridge while monsters are on it. The last bridge always holds.',
    obstacles: [chasm(-11, [[-5], [0], [5]]), crate(-2.5, -6, 1.2), crate(2.5, -6, 1.2), wall(0, -17, 4)],
    spawns: [
      ...stream(0.5, 1.2, 'tomato', [-5, 0, 5], 9), ...stream(4, 2, 'potato', [-5, 5, 0], 6),
      ...stream(9, 3.5, 'banana_bruiser', [-3, 3], 3), ...stream(12, 1.2, 'onion', [-4, 4, 0], 6),
    ],
  },
  {
    world: 7, name: 'BOSS: Banana Matriarch', challenge: CH.combo(4),
    hint: 'She keeps calling her babies. Slice them in bunches — or end it at the source.',
    obstacles: [wall(-4, -9, 3), wall(4, -9, 3)],
    spawns: [
      at(0.5, 'banana_mama', 0, { boss: true, hp: 20, scale: 1.9 }),
      ...stream(3, 4, 'banana_bruiser', [-5, 5], 4), ...stream(6, 1.6, 'banana', [-3, 3], 6),
    ],
  },
  // ───────────── World 9: Toxic Swamp (rain) ─────────────
  {
    world: 8, name: 'Sludge Sprouts', challenge: CH.deflects(6),
    hint: 'Mutomatoes spit glowing seeds. Swat them out of the air!',
    spawns: [
      ...stream(0.5, 2.6, 'mutomato', [-3, 3, 0], 5), ...stream(3, 1.2, 'sprout', [-5, 5, -1, 1], 8),
      ...stream(9, 2, 'chili', [-4, 4], 4),
    ],
  },
  {
    world: 8, name: 'Rotten Ramparts', challenge: CH.broken(5), weather: 'fog',
    hint: 'A fort of rotten crates and walls. Smash your way through: wood breaks fastest, steel slowest.',
    obstacles: [
      wall(-4, -8, 3.5), wall(4, -8, 3.5, 'stone'), crate(0, -11), crate(-6, -13), crate(6, -13),
      wall(0, -16, 5, 'steel'),
    ],
    spawns: [
      ...stream(0.5, 2.5, 'artichoke', [-2, 2], 4), ...stream(2, 1.4, 'mutomato', [-5, 5, 0], 4),
      ...stream(5, 2.4, 'coconut', [-4, 4, 0], 3), ...stream(8, 1, 'grape', [-3, 3, 0], 9),
    ],
  },
  {
    world: 8, name: 'Mutant Mire', challenge: CH.weak(8),
    hint: 'Toxic Turnips raise sprouts behind their iron shields. Armor everywhere — find the weak spots!',
    obstacles: [barrel(-4, -10), barrel(4, -10)],
    spawns: [
      ...stream(0.5, 4, 'turnip', [-3, 3], 3), ...stream(2, 2.4, 'coconut', [0, -5, 5], 4),
      ...stream(6, 2.6, 'artichoke', [-2, 2], 4), ...stream(10, 3, 'mutomato', [-4, 4], 3),
    ],
  },
  {
    world: 8, name: 'Swamp Bridges', challenge: CH.drops(8), weather: 'storm',
    hint: 'Rickety bridges over toxic goo. Knock them off — or knock the bridge out from under them.',
    obstacles: [chasm(-7.5, [[-4], [4]], 2.4), chasm(-15, [[-5], [0], [5]], 2.4)],
    spawns: [
      ...stream(0.5, 1.3, 'banana', [-4, 4, 0], 8), ...stream(3, 3.5, 'banana_bruiser', [-4, 4], 4),
      ...stream(7, 2.2, 'potato', [-5, 5], 4, { shield: 'iron' }), ...stream(10, 0.5, 'banana_baby', [-4, 0, 4], 12),
    ],
  },
  {
    world: 8, name: 'FINAL BOSS: Pumpking Lich', challenge: CH.weak(10), weather: 'storm',
    hint: 'Armored, hurling fireballs and raising sprouts. Swat the fireballs and strike its three glowing weak spots!',
    obstacles: [chasm(-13, [[-5, 2.6], [0, 3.4], [5, 2.6]]), crate(-4, -7), crate(4, -7)],
    spawns: [
      at(0.5, 'pumpking', 0),
      ...stream(3, 3, 'mutomato', [-6, 6], 4), ...stream(8, 3, 'turnip', [-3, 3], 2),
      ...stream(12, 3, 'coconut', [-5, 5], 4), ...stream(16, 4, 'banana_bruiser', [-2, 2], 4),
    ],
  },
];
