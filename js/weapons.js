// Weapon System: projectile attributes & behaviors, plus 2D icons for the UI.
//
// speed   : flight speed (world units / s)
// arc     : true = ballistic lob that lands on the aim point; false = straight line
// pierce  : how many enemies it can cut through before going dull
// damage  : hp removed per hit
// spread  : yaw offsets (radians) — one blade per entry
// returns : flies to the aim point then homes back to the thrower
// rolls   : lands and keeps rolling along the ground (always a vertical cut)
// heavy   : smashes wooden crates (and shields) instead of sticking
// knock   : how hard a hit shoves a monster (enough shoves knock it off a bridge)
// passes  : keeps going after a non-lethal hit (others embed in the body)
// size    : blade radius (world units)
// unlock  : level that must be cleared to unlock it (0 = start)

export const WEAPONS = [
  {
    id: 'hira', name: 'Hira Star', short: 'Hira',
    desc: 'Classic star. Sticks in whatever it hits.',
    speed: 24, arc: true, pierce: 1, damage: 1, size: 0.32, cooldown: 0.22,
    unlock: 0, color: '#cfd8e3', knock: 1,
  },
  {
    id: 'fan', name: 'Fan of Stars', short: 'Fan',
    desc: 'Three stars in a spread.',
    speed: 24, arc: true, pierce: 1, damage: 1, size: 0.24, spread: [-0.13, 0, 0.13], cooldown: 0.35,
    unlock: 3, color: '#ffd166', knock: 0.7,
  },
  {
    id: 'kunai', name: 'Kunai', short: 'Kunai',
    desc: 'Fast, straight, armor-piercing (2 dmg). Skewers three.',
    speed: 42, arc: false, pierce: 3, damage: 2, size: 0.22, cooldown: 0.3,
    unlock: 7, color: '#9be7ff', knock: 0.6,
  },
  {
    id: 'boomerang', name: 'Crescent Blade', short: 'Crescent',
    desc: 'Flies out and comes back, slicing through everything.',
    speed: 20, arc: false, pierce: 5, damage: 1, size: 0.38, returns: true, passes: true, cooldown: 0.6,
    unlock: 12, color: '#c3a6ff', knock: 0.9,
  },
  {
    id: 'oni', name: 'Oni Wheel', short: 'Oni',
    desc: 'Heavy wheel that rolls through the horde. 3 dmg, smashes wood.',
    speed: 15, arc: true, pierce: 6, damage: 3, size: 0.55, rolls: true, heavy: true, passes: true, cooldown: 0.8,
    unlock: 17, color: '#ff8a80', knock: 1.8,
  },
];

export const weaponById = (id) => WEAPONS.find((w) => w.id === id) || WEAPONS[0];

/** Draw a projectile centered at 0,0 (caller handles translate/rotate). */
export function drawWeapon(ctx, w, size = w.size, dull = false) {
  ctx.save();
  // blades glow electric blue (see blades.js)
  const metal = dull ? '#6b7280' : '#8fd0ff';
  if (!dull) { ctx.shadowColor = '#3da5ff'; ctx.shadowBlur = size * 0.9; }
  ctx.lineJoin = 'round';
  switch (w.id) {
    case 'kunai': {
      ctx.rotate(Math.PI / 2);
      const L = size * 2.4;
      ctx.fillStyle = metal;
      ctx.beginPath();
      ctx.moveTo(0, -L);
      ctx.lineTo(size * 0.45, -L * 0.25);
      ctx.lineTo(size * 0.16, -L * 0.1);
      ctx.lineTo(-size * 0.16, -L * 0.1);
      ctx.lineTo(-size * 0.45, -L * 0.25);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#3b2f2f';
      ctx.fillRect(-size * 0.13, -L * 0.1, size * 0.26, L * 0.75);
      ctx.strokeStyle = '#c62828';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, L * 0.75, size * 0.25, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 'boomerang': {
      ctx.fillStyle = metal;
      ctx.beginPath();
      ctx.arc(0, 0, size, -Math.PI * 0.85, Math.PI * 0.85);
      ctx.arc(size * 0.45, 0, size * 0.75, Math.PI * 0.75, -Math.PI * 0.75, true);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.6)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, size - 3, -Math.PI * 0.7, Math.PI * 0.7);
      ctx.stroke();
      break;
    }
    case 'oni': {
      const spikes = 8;
      ctx.fillStyle = metal;
      ctx.beginPath();
      for (let i = 0; i < spikes * 2; i++) {
        const r = i % 2 === 0 ? size : size * 0.62;
        const a = (i / (spikes * 2)) * Math.PI * 2;
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#3a0d0d';
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.48, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    default: {
      // 4-point star (hira, fan)
      ctx.fillStyle = metal;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const r = i % 2 === 0 ? size : size * 0.3;
        const a = (i / 8) * Math.PI * 2;
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-size * 0.8, 0); ctx.lineTo(size * 0.8, 0);
      ctx.moveTo(0, -size * 0.8); ctx.lineTo(0, size * 0.8);
      ctx.stroke();
      ctx.fillStyle = '#1f2937';
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.18, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

/** Does the projectile spin like a disc (true) or fly point-first (false)? */
export const spins = (w) => w.id !== 'kunai';
