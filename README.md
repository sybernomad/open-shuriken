# Open Shuriken

A 3D arcade game where you throw ninja stars at **monster produce and condiments** as they march toward your dojo. There are 45 levels across 9 themed worlds, with 34 kinds of monster and a boss at the end of each world. Every level also has an optional challenge that earns a gem.

**Swipe toward a monster to throw at it.** The angle of your swipe sets the angle of the cut. A sideways swipe slices it horizontally, and an upward flick splits it down the middle. Monsters are cut into real 3D pieces with exposed flesh on the cut faces. You lose a heart each time a monster crosses the red line.

**Where you hit matters:**

| Zone | Effect |
|---|---|
| Head (eye line and above, including eyes, mouth, stems, caps, crowns) | **Double damage**, plus a 1.5× score bonus if it's the killing blow |
| Body | Normal damage |
| Arm or leg | Normal damage, and that limb is severed. Monsters missing a leg hop slowly. |
| Glowing weak spot (armored monsters) | **Triple damage**. The rest of an armored monster's body deflects every blade. |

Stars stay embedded in a monster (or in its severed limb) until it's defeated, then they drop out. The Crescent Blade and Oni Wheel keep going after a non-lethal hit. All blades glow electric blue.

**Knockback and bridges.** Every non-lethal hit shoves the monster in the direction you swiped, mostly sideways. Some levels have a chasm, river, canal or lava flow that monsters can only cross on bridges. They never walk off by themselves, but a sideways swipe at a monster on a bridge can knock it over the edge, for 1.5× its points.

**Shields.** Some monsters carry a wooden shield (breaks after 2 hits, blades stick in it) or a steel one (breaks after 3 hits, blades ricochet). A shield covers everything below the eyes, so headshots and lobs over the top still land. The Kunai and the Oni Wheel break a shield in one hit, and cutting off the arm that holds it drops it. Purple **iron** shields never break: go over or around them, or cut off the arm.

**Armor.** Armored monsters (Cocohulk, Artichoke Paladin, Pumpking Lich) shrug off blades everywhere except their glowing orange weak spots and their limbs.

**Monster attacks.** Throwers stop, wind up and lob things at the dojo: banana peels, toxic seeds and boss fireballs. Swipe across one, or hit it with a blade, to destroy it; if it lands you lose a heart. Cutting off the throwing arm stops the throws. Summoners call minions (Banana Babies, Sproutlings) while they walk.

**Breakable obstacles and bridges.** Blades wear down crates, walls, barrels and pillars until they smash (wood 4 hits, stone 8, steel 12; heavy blades count triple). Swipe at an obstacle with no monster in the way to aim at it. Bridges break after 6 hits, and anything standing on one falls in. The last bridge over a chasm always holds.

**Weather.** Some levels have rain, thunderstorms with lightning, blizzards, sandstorms, ashfall or thick fog.

**Challenges.** Each level has a goal such as "Land 6 headshots", "Knock 4 monsters off a bridge", "Break 8 shields", "Hit 6 glowing weak spots", "Smash 4 obstacles or bridges", "Destroy 6 thrown things in mid-air", "Slice 4 monsters with one throw", "Don't lose a heart" or "Win using only the Kunai". Progress shows under the level name, and completing it earns that level's gem (◆) in the level select.

The camera is a fixed, elevated perspective view looking down the arena. You never move a character; you only interact through 2D touch gestures.

It's built with plain JavaScript (ES modules) and [Three.js](https://threejs.org) r170, which is stored in `vendor/`. There's no build step, and it installs as an offline-capable PWA.

## Play locally

```powershell
python tools/serve.py 8173
```

Then open http://localhost:8173. This dev server turns off caching, and the service worker is skipped on localhost so your edits always show up. Add `?sw=1` to the URL to test offline mode locally.

## Deploy to GitHub Pages

1. Push this folder to a GitHub repository (the files sit at the repo root).
2. On GitHub, go to **Settings → Pages → Build and deployment**, choose **Deploy from a branch**, and pick your branch with folder `/ (root)`.
3. The game is live at `https://<user>.github.io/<repo>/`.

All paths are relative, so the game works from a project subpath. `.nojekyll` stops Jekyll from processing the files.

**When you deploy changes, bump `VERSION` in `sw.js`.** Otherwise installed copies keep serving cached files.

## Settings and developer options

Open **Settings** from the title screen or the level select.

- **Sound** and **Shadows**: turn shadows off for smoother play on older phones.
- **Developer → Unlock everything**: makes every level and weapon available for testing. It doesn't change your saved progress, so turning it off restores the normal locks.
- **Developer → Invincible**: monsters crossing the line cost no hearts (available while Unlock everything is on).
- **Developer → Show FPS**: shows a frame-rate counter in the corner.
- **Reset progress**: clears stars and unlocks but keeps your settings.

## Install on Android

Open the Pages URL in Chrome. Then tap **Install app** on the title screen, or use Chrome's ⋮ menu → **Install app / Add to Home screen**. The game runs fullscreen in portrait mode and works offline.

## Architecture

| System | File | Responsibility |
|---|---|---|
| Input / Gesture | `js/input.js` | Pointer down / drag path / release in screen pixels |
| Aim mapping | `js/game.js` (`computeAim`, `cutNormal`) | Raycasts the swipe path into the 3D scene, locks onto the first monster it crosses, leads moving targets, and turns the swipe angle into a cut plane |
| Projectile | `js/blades.js` | Blade meshes, ballistic and straight launches, boomerang return, rolling wheel, sub-stepped sweep collisions |
| Cutting engine | `js/slicer.js` | Splits a triangle mesh by a plane and caps both halves with "flesh" faces |
| Fragment physics | `js/debris.js` | Sliced halves and severed limbs tumble, bounce, drip and can be re-sliced in mid-air |
| Enemy | `js/enemies.js` | 17 low-poly monsters built from separate parts (torso, googly eyes, fanged mouth, limbs, accents), with walk, zig-zag, hop and run cycles, hit zones and limb loss |
| Obstacles | `js/obstacles.js` | Crates, barrels, long walls and pillars in wood, steel or stone, plus steering that slides monsters around them |
| Chasms | `js/chasms.js` | Gaps across the arena with bridges: steering to the best bridge, keeping walkers on the deck, and knock-off detection |
| Challenges | `js/challenges.js` | Per-level goals, HUD progress text and completion checks |
| Projectiles | `js/projectiles.js` | Peels, seeds and fireballs that monsters throw at the dojo |
| Weather | `js/weather.js` | Rain, thunderstorms with lightning, blizzards, sandstorms, ashfall and fog |
| Themes | `js/themes.js` | Per-world sky, fog, floor, lighting, scenery and ambient particles |
| World | `js/world.js` | Renderer, fixed elevated perspective camera (adapts to portrait), lights and shadows, arena |
| Level manager | `js/game.js` | Wave spawning, hit/kill/dismember rules, combos, hearts, win/lose |
| Levels | `js/levels.js` | 45 wave-based levels in 9 worlds, each ending in a boss, each with a challenge (and optional weather) |
| Progression | `js/progress.js` | Stars, gems, best scores, weapon unlocks and settings saved in localStorage |
| VFX | `js/fx.js` | Instanced juice and sparks, floor splats, slash flashes, plus a 2D overlay for the swipe trail, aim reticle and floating text |
| Audio | `js/audio.js` | All sounds synthesized with WebAudio |
| UI | `js/ui.js`, `index.html`, `css/style.css` | Menus, HUD (hearts, monsters left), weapon bar, results |
| PWA | `manifest.webmanifest`, `sw.js`, `icons/` | Installability and offline cache |

### How the swipe becomes a cut

1. Each point of the swipe path is raycast from the camera. The first monster it touches becomes the target. The aim point is kept at the height you swiped and moved to the body's center line. If you swiped empty ground, it targets the spot under your finger at torso height.
2. The throw's velocity comes from the hand to that point. Arcing weapons get a lob, and straight weapons fly direct. Moving monsters are led by their walking velocity.
3. The swipe direction is turned into a world vector (screen-right → camera right, screen-up → world up). The **cut plane** is the plane that contains both the flight direction and that swipe vector. The star spins in that plane, and when it hits, the monster is sliced along it.
4. The slicer splits every body part the plane passes through. Parts it misses (eyes, limbs on one side) break off as separate debris.

### Worlds

| World | Levels | Look | Boss |
|---|---|---|---|
| Moonlit Dojo | 1–5 | Purple night, red torii, lanterns, fireflies | Gourdzilla (pumpkin) |
| Bamboo Grove | 6–10 | Misty green, bamboo forest, stone lanterns | Broccolossus |
| Sakura Sunset | 11–15 | Orange sunset, cherry trees, falling petals | Pineapplord |
| Frozen Pantry | 16–20 | Icy floor, ice crystals, snowfall | Mega Mayo |
| Hot Sauce Volcano | 21–25 | Lava rivers, erupting volcano, embers | Melonarch |
| Wasabi Canyon | 26–30 | Sandstone mesas, rope bridges over a canyon, drifting dust | Cabbage Khan |
| Night Market | 31–35 | Food stalls, paper lanterns, canals | Durian Dread |
| Haunted Patch | 36–40 | Graveyard, dead trees, jack-o'-lanterns, thunderstorm | Banana Matriarch |
| Toxic Swamp | 41–45 | Glowing mushrooms, toxic drums, reeds, rain | Pumpking Lich (final boss) |

### Monsters

Tomatoad (2 HP), Carrotaur (2), Picklegeist (3, zig-zags), Onionoid (2, hops), Shroomling (2, hops fast), Lemonster (2, sprints), Chilifiend (2, sprints), Cornhusker (3), Garlic Ghoul (3, zig-zags), Egg Brute (4), Mustard Menace (4), Ketchupocalypse (4), Mayo Golem (6). Grapeling (1, tiny, hops in swarms), Wasabeast (2, sprints), Bananarchist (3, zig-zags), Spud Knight (4, wooden shield), Radish Ronin (3, steel shield) and Soy Sentry (5, steel shield). New in the Haunted Patch and Toxic Swamp: Banana Bruiser (8, throws peels), Banana Matriarch (12, summons Banana Babies), Banana Baby (1, tiny sprinter), Mutomato (7, mutant, spits seeds), Toxic Turnip (8, mutant, iron shield, summons Sproutlings), Sproutling (1, hops), Cocohulk (6, armored) and Artichoke Paladin (6, armored). The bosses are Gourdzilla (12), Broccolossus (10), Pineapplord (16), Mega Mayo (18), Melonarch (20), Cabbage Khan (22, steel shield), Durian Dread (28) and Pumpking Lich (24, armored, throws fireballs, summons). Any monster can be given a shield in a level with `shield: 'wood'`, `'steel'` or `'iron'`.

### Obstacles

| Material | Blade behavior |
|---|---|
| Wood (crates, fences) | Blades stick in it. Breaks after 4 hits; the Oni Wheel smashes it at once. |
| Steel (barrels, plates) | Blades ricochet. Breaks after 12 hits. |
| Stone (pillars, walls) | Blades clink off and drop. Breaks after 8 hits. |

Add `unbreakable: true` to an obstacle in `js/levels.js` to keep it standing.

Walls are about chest height, so heads poke over the top. Lob a star over a wall for a headshot.

Chasms (`chasm(z, [[x, width], ...])` in `js/levels.js`) take the look of their world: a dark void, a stream, icy water, a canal or lava.

### Weapons (unlocked by clearing levels)

| Weapon | Unlock | Damage | Behavior |
|---|---|---|---|
| Hira Star | start | 1 | Lobbed star that embeds in the body |
| Fan of Stars | clear 3 | 1 ×3 | Three stars in a spread |
| Kunai | clear 7 | 2 | Straight, fast, armor-piercing, skewers 3 in a row |
| Crescent Blade | clear 12 | 1 | Flies out and comes back, slicing everything both ways |
| Oni Wheel | clear 17 | 3 | Lands and rolls through the horde, smashes wood |

### Adding content

- **A level:** add an entry to `LEVELS` in `js/levels.js` (`spawns` with time, type and lane, plus optional `obstacles`).
- **A monster:** add a type to `ENEMY_TYPES` in `js/enemies.js` (torso geometry, colors, accents, stats). Set `boss: true` for a health bar and a boss entrance.
- **A world:** add a theme to `THEMES` in `js/themes.js` and a scenery builder to `PROPS`, then set `world` on its levels.
- **A weapon:** add it to `WEAPONS` in `js/weapons.js`, give it a mesh in `bladeGeometry` (`js/blades.js`) and an icon case in `drawWeapon`.

If you add a file, also list it in `ASSETS` in `sw.js` and bump `VERSION`.

To regenerate the icons: `node tools/make-icons.mjs`.
