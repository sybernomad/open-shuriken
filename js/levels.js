// Level definitions: timed waves of walkers that march from the torii gate
// toward the ninja. Lose a heart for every monster that crosses the red line.
//
// spawn: { t: seconds after start, type, x: lane (-6..6), motion?, hp?, speed? }
// obstacles: { kind: 'wood' | 'steel', x, z, s: size }
//   wood crates catch blades, steel barrels ricochet them.

const at = (t, type, x, extra = {}) => ({ t, type, x, ...extra });
/** n monsters of a type, every `gap` seconds, cycling through lanes. */
const stream = (t0, gap, type, lanes, n, extra = {}) =>
  Array.from({ length: n }, (_, i) => at(t0 + i * gap, type, lanes[i % lanes.length], extra));

export const LEVELS = [
  {
    name: 'First Cut',
    hint: 'Swipe toward a monster to throw. The angle of your swipe sets the angle of the cut!',
    spawns: stream(0.5, 2.6, 'tomato', [-2, 2, 0, -3, 3], 5),
  },
  {
    name: 'Carrot March',
    hint: 'Swipe sideways across a monster for a horizontal cut, flick upward for a vertical one.',
    spawns: [...stream(0.5, 2.2, 'carrot', [-3, 3, 0, -1.5, 1.5], 5), ...stream(3, 3, 'tomato', [4, -4], 2)],
  },
  {
    name: 'Pickle Haunt',
    hint: 'Picklegeists zig-zag. Swipe through where they will be.',
    spawns: [...stream(0.5, 2, 'pickle', [-2, 2, 0, -4, 4, 1], 6), ...stream(6, 2.5, 'tomato', [0, -3, 3], 3)],
  },
  {
    name: 'Crate Yard',
    hint: 'New weapon: Fan of Stars! Tap the weapon bar to switch. Crates catch your blades.',
    obstacles: [{ kind: 'wood', x: -2.2, z: -9, s: 1.4 }, { kind: 'wood', x: 2.4, z: -13, s: 1.4 }],
    spawns: [...stream(0.5, 1.6, 'tomato', [-4, 4, 0, -2, 2], 6), ...stream(5, 2, 'onion', [-3, 3, 0], 4)],
  },
  {
    name: 'Onion Hop',
    hint: 'Onionoids bounce — time your throw for the landing.',
    spawns: [...stream(0.5, 1.4, 'onion', [-4, -1, 2, 4, 0], 8), ...stream(4, 2.4, 'carrot', [0, 3, -3], 3)],
  },
  {
    name: 'Brute Squad',
    hint: 'Egg Brutes take two hits. The first one knocks off a limb!',
    spawns: [
      at(0.5, 'eggplant', 0), ...stream(2, 1.6, 'tomato', [-4, 4, -2, 2], 4),
      at(6, 'eggplant', -3), at(7.5, 'eggplant', 3), ...stream(9, 1.5, 'pickle', [0, -2, 2], 3),
    ],
  },
  {
    name: 'Steel Garden',
    hint: 'New weapon: Kunai — flies straight and pierces three in a row. Steel barrels ricochet blades.',
    obstacles: [{ kind: 'steel', x: -3, z: -8, s: 1.1 }, { kind: 'steel', x: 3, z: -8, s: 1.1 }, { kind: 'wood', x: 0, z: -15, s: 1.5 }],
    spawns: [...stream(0.5, 1.2, 'carrot', [0, 0, 0, -1, 1], 6), ...stream(5, 1.6, 'pickle', [-4, 4, 0], 5)],
  },
  {
    name: 'Condiment Gang',
    hint: 'Bottles are tough. Aim true.',
    spawns: [
      ...stream(0.5, 3, 'mustard', [-3, 3, 0], 3), ...stream(1.5, 3, 'ketchup', [3, -3, 0], 3),
      ...stream(4, 1.2, 'tomato', [-5, 5, -1, 1], 6),
    ],
  },
  {
    name: 'Pepper Panic',
    hint: 'Chilifiends sprint! Take them down first.',
    spawns: [...stream(1, 2.2, 'chili', [-4, 4, 0, -2, 2], 7), ...stream(2, 3, 'onion', [0, -3, 3], 4)],
  },
  {
    name: 'Fortress',
    hint: 'New weapon: Crescent Blade — it flies out and comes back, cutting both ways.',
    obstacles: [
      { kind: 'wood', x: -3.5, z: -10, s: 1.4 }, { kind: 'wood', x: 0, z: -11, s: 1.4 },
      { kind: 'wood', x: 3.5, z: -10, s: 1.4 }, { kind: 'steel', x: 0, z: -4, s: 0.9 },
    ],
    spawns: [
      ...stream(0.5, 1.3, 'tomato', [-2, 2, -5, 5], 8), at(4, 'eggplant', 0),
      ...stream(7, 1.6, 'carrot', [-1.5, 1.5], 4), at(10, 'mustard', 0),
    ],
  },
  {
    name: 'Conga Line',
    hint: 'A single file of snacks — line up a kunai.',
    spawns: [
      ...stream(0.5, 0.9, 'pickle', [0], 6, { motion: 'walk' }),
      ...stream(7, 0.9, 'carrot', [-3], 5), ...stream(7.4, 0.9, 'carrot', [3], 5),
      ...stream(13, 1.5, 'onion', [-4, 4, 0], 3),
    ],
  },
  {
    name: 'Stampede',
    hint: 'They come all at once. Fan out!',
    spawns: [
      ...stream(0.5, 0.35, 'tomato', [-5, -3, -1, 1, 3, 5], 12),
      ...stream(6, 0.6, 'chili', [-4, 0, 4], 6),
      ...stream(10, 1.5, 'eggplant', [-2, 2], 2),
    ],
  },
  {
    name: 'Swarm',
    hint: 'New weapon: Oni Wheel — lob it and it rolls through the whole horde.',
    obstacles: [{ kind: 'wood', x: -4.5, z: -6, s: 1.3 }, { kind: 'wood', x: 4.5, z: -6, s: 1.3 }],
    spawns: [
      ...stream(0.5, 0.5, 'onion', [-3, -1, 1, 3], 10),
      ...stream(4, 0.7, 'pickle', [-4, 0, 4], 8),
      ...stream(9, 1.4, 'ketchup', [-2, 2], 3), ...stream(9.7, 1.4, 'mustard', [2, -2], 3),
    ],
  },
  {
    name: 'Crossfire',
    hint: 'Steel everywhere — bank your shots.',
    obstacles: [
      { kind: 'steel', x: -2, z: -7, s: 1 }, { kind: 'steel', x: 2, z: -7, s: 1 },
      { kind: 'steel', x: -4.5, z: -13, s: 1 }, { kind: 'steel', x: 4.5, z: -13, s: 1 },
      { kind: 'wood', x: 0, z: -16, s: 1.6 },
    ],
    spawns: [
      ...stream(0.5, 0.9, 'chili', [-5, 5, 0], 6), ...stream(2, 1.8, 'eggplant', [-3, 3], 4),
      ...stream(6, 0.8, 'carrot', [-1, 1, -4, 4], 8), ...stream(11, 1.2, 'ketchup', [0, -3, 3], 3),
    ],
  },
  {
    name: 'Melonarch',
    hint: 'The tyrant of the produce aisle marches with his court. Six hits to topple the crown!',
    spawns: [
      at(0.5, 'melon', 0, { speed: 0.7 }),
      ...stream(1.5, 1.2, 'tomato', [-5, 5, -3, 3], 8),
      ...stream(6, 1.4, 'chili', [-4, 4], 4),
      ...stream(10, 2, 'eggplant', [-2, 2], 2),
      ...stream(14, 0.8, 'onion', [-4, -2, 2, 4], 6),
    ],
  },
];
