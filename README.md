# Open Shuriken

A 3D arcade game where you throw ninja stars at **monster produce and condiments** as they march toward your dojo: Tomatoads, Carrotaurs, Picklegeists, Egg Brutes, Onionoids, Mustard Menaces, Ketchupocalypses, Chilifiends and the boss, the Melonarch.

**Swipe toward a monster to throw at it.** The angle of your swipe sets the angle of the cut. A sideways swipe slices it horizontally, and an upward flick splits it down the middle. Monsters are cut into real 3D pieces with exposed flesh on the cut faces. Tougher monsters lose a limb with each non-lethal hit. You lose a heart each time a monster crosses the red line.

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
| Enemy | `js/enemies.js` | Low-poly monsters built from separate parts (torso, googly eyes, fanged mouth, limbs), with walk, zig-zag, hop and run cycles, and limb loss |
| World | `js/world.js` | Renderer, fixed elevated perspective camera (adapts to portrait), lights and shadows, arena |
| Level manager | `js/game.js` | Wave spawning, hit/kill/dismember rules, combos, hearts, win/lose |
| Levels | `js/levels.js` | 15 wave-based levels with wooden crates and steel barrels |
| Progression | `js/progress.js` | Stars, best scores and weapon unlocks saved in localStorage |
| VFX | `js/fx.js` | Instanced juice and sparks, floor splats, slash flashes, plus a 2D overlay for the swipe trail, aim reticle and floating text |
| Audio | `js/audio.js` | All sounds synthesized with WebAudio |
| UI | `js/ui.js`, `index.html`, `css/style.css` | Menus, HUD (hearts, monsters left), weapon bar, results |
| PWA | `manifest.webmanifest`, `sw.js`, `icons/` | Installability and offline cache |

### How the swipe becomes a cut

1. Each point of the swipe path is raycast from the camera. The first monster it touches becomes the target. The aim point is kept at the height you swiped and moved to the body's center line. If you swiped empty ground, it targets the spot under your finger at torso height.
2. The throw's velocity comes from the hand to that point. Arcing weapons get a lob, and straight weapons fly direct. Moving monsters are led by their walking velocity.
3. The swipe direction is turned into a world vector (screen-right → camera right, screen-up → world up). The **cut plane** is the plane that contains both the flight direction and that swipe vector. The star spins in that plane, and when it hits, the monster is sliced along it.
4. The slicer splits every body part the plane passes through. Parts it misses (eyes, limbs on one side) break off as separate debris.

### Weapons (unlocked by clearing levels)

| Weapon | Unlock | Behavior |
|---|---|---|
| Hira Star | start | Lobbed star, cuts 1 monster |
| Fan of Stars | clear 3 | Three stars in a spread |
| Kunai | clear 6 | Straight, fast, levels out to skewer 3 in a row |
| Crescent Blade | clear 9 | Flies out and comes back, cutting both ways |
| Oni Wheel | clear 12 | Lands and rolls through the horde, double damage, smashes crates |

Wooden crates catch blades. Steel barrels make them ricochet.

### Adding content

- **A level:** add an entry to `LEVELS` in `js/levels.js` (`spawns` with time, type and lane, plus optional `obstacles`).
- **A monster:** add a type to `ENEMY_TYPES` in `js/enemies.js` (torso geometry, colors, accents, stats).
- **A weapon:** add it to `WEAPONS` in `js/weapons.js`, give it a mesh in `bladeGeometry` (`js/blades.js`) and an icon case in `drawWeapon`.

If you add a file, also list it in `ASSETS` in `sw.js` and bump `VERSION`.

To regenerate the icons: `node tools/make-icons.mjs`.
