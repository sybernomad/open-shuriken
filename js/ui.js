// UI System: menus, level select, HUD, results. Plain DOM over the canvas.

import { LEVELS, WORLD_NAMES } from './levels.js';
import { THEMES } from './themes.js';
import { WEAPONS, weaponById, drawWeapon } from './weapons.js';
import { MAX_HEARTS } from './game.js';
import { challengeProgress } from './challenges.js';

const $ = (id) => document.getElementById(id);

export class UI {
  constructor(game, progress, audio) {
    this.game = game;
    this.progress = progress;
    this.audio = audio;
    this.current = 0;
    this.hintTimer = null;

    const tap = (id, fn) => $(id).addEventListener('click', () => { this.audio.unlock(); this.audio.click(); fn(); });
    tap('btn-play', () => this.start(Math.min(this.progress.cleared, LEVELS.length - 1)));
    tap('btn-levels', () => this.showLevels());
    tap('btn-levels-back', () => this.show('title'));
    tap('btn-mute', () => this.toggleMute());
    tap('btn-settings', () => this.showSettings());
    tap('btn-levels-settings', () => this.showSettings());
    tap('btn-settings-back', () => (this.settingsReturn === 'levels' ? this.showLevels() : this.show('title')));
    tap('btn-reset', () => {
      if (confirm('Reset all progress and unlocked weapons? Settings are kept.')) { this.progress.reset(); this.showSettings(); }
    });
    tap('btn-pause', () => this.pause());
    tap('btn-resume', () => this.resume());
    tap('btn-restart', () => this.start(this.current));
    tap('btn-quit', () => this.showLevels());
    tap('btn-retry', () => this.start(this.current));
    tap('btn-next', () => this.start(this.current + 1));
    tap('btn-result-levels', () => this.showLevels());

    game.on('hud', () => this.updateHud());
    game.on('hurt', () => {
      const v = $('hurt');
      v.classList.remove('flash'); void v.offsetWidth; v.classList.add('flash');
    });
    game.on('end', (r) => setTimeout(() => this.showResult(r), r.won ? 300 : 700));

    this.audio.setMuted(this.progress.data.muted);
    this.refreshMute();
    this.applySettings();
  }

  // ---------- settings ----------
  applySettings() {
    const st = this.progress.settings;
    this.game.world.setShadows(st.shadows);
    this.game.settings.invincible = st.devUnlock && st.invincible;
    $('fps').classList.toggle('hidden', !st.fps);
  }

  showSettings() {
    if ($('screen-settings').classList.contains('hidden')) {
      const from = ['title', 'levels'].find((n) => !$(`screen-${n}`).classList.contains('hidden'));
      this.settingsReturn = from || 'title';
    }
    const st = this.progress.settings;
    const rows = [
      ['sound', 'Sound', !this.progress.data.muted, 'Synthesized sound effects'],
      ['shadows', 'Shadows', st.shadows, 'Turn off for smoother play on older phones'],
    ];
    const dev = [
      ['devUnlock', 'Unlock everything', st.devUnlock, 'All levels and weapons available (saved progress is untouched)'],
      ['invincible', 'Invincible', st.invincible, 'Monsters crossing the line cost no hearts'],
      ['fps', 'Show FPS', st.fps, 'Frame-rate counter in the corner'],
    ];
    const row = ([key, label, on, desc], disabled = false) =>
      `<button class="toggle ${on ? 'on' : ''}" data-key="${key}" ${disabled ? 'disabled' : ''}>` +
      `<span><b>${label}</b><small>${desc}</small></span><i>${on ? 'ON' : 'OFF'}</i></button>`;
    $('settings-list').innerHTML = rows.map((r) => row(r)).join('');
    $('dev-list').innerHTML = row(dev[0]) + row(dev[1], !st.devUnlock) + row(dev[2]);
    for (const b of document.querySelectorAll('#screen-settings .toggle')) {
      b.addEventListener('click', () => {
        this.audio.unlock(); this.audio.click();
        const k = b.dataset.key;
        if (k === 'sound') this.toggleMute();
        else {
          st[k] = !st[k];
          if (k === 'devUnlock' && !st[k]) st.invincible = false;
        }
        this.progress.save();
        this.applySettings();
        this.showSettings();
      });
    }
    this.show('settings');
  }

  show(name) {
    for (const s of ['title', 'levels', 'pause', 'result', 'settings']) $(`screen-${s}`).classList.toggle('hidden', s !== name);
    const inGame = name === null || name === 'pause' || name === 'result';
    $('hud').classList.toggle('hidden', !inGame);
    if (name === 'title' || name === 'levels' || name === 'settings') this.game.state = 'idle';
  }

  toggleMute() {
    this.progress.data.muted = !this.progress.data.muted;
    this.progress.save();
    this.audio.setMuted(this.progress.data.muted);
    this.refreshMute();
  }

  refreshMute() { $('btn-mute').textContent = `Sound: ${this.progress.data.muted ? 'Off' : 'On'}`; }

  showLevels() {
    const grid = $('level-grid');
    grid.innerHTML = '';
    const perWorld = new Map();
    LEVELS.forEach((L, i) => {
      if (!perWorld.has(L.world)) perWorld.set(L.world, []);
      perWorld.get(L.world).push(i);
    });
    for (const [w, idxs] of perWorld) {
      const theme = THEMES[w];
      const sec = document.createElement('div');
      sec.className = 'world';
      sec.style.setProperty('--world', theme.accent);
      sec.style.setProperty('--world-bg', theme.bg);
      sec.innerHTML = `<h3>World ${w + 1} · ${WORLD_NAMES[w]}</h3>`;
      const row = document.createElement('div');
      row.className = 'level-row';
      for (const i of idxs) {
        const L = LEVELS[i], n = i + 1;
        const b = document.createElement('button');
        b.className = 'level-btn';
        if (/BOSS/.test(L.name)) b.classList.add('boss');
        const unlocked = this.progress.isUnlocked(n);
        const stars = this.progress.starsFor(n);
        const gem = this.progress.hasGem(n) ? '<span class="gem on">◆</span>' : L.challenge ? '<span class="gem">◇</span>' : '';
        b.innerHTML = unlocked ? `${n}<span class="s">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</span>${gem}` : '🔒';
        b.title = L.challenge ? `${L.name}\nChallenge: ${L.challenge.text}` : L.name;
        if (!unlocked) b.classList.add('locked');
        else b.addEventListener('click', () => { this.audio.unlock(); this.audio.click(); this.start(i); });
        row.appendChild(b);
      }
      sec.appendChild(row);
      grid.appendChild(sec);
    }
    const gems = LEVELS.filter((L) => L.challenge).length;
    $('stars-total').textContent = `★ ${this.progress.totalStars} / ${LEVELS.length * 3}   ◆ ${this.progress.totalGems} / ${gems}` + (this.progress.dev ? '  ·  DEV UNLOCK ON' : '');
    $('arsenal').innerHTML = WEAPONS.map((w) => {
      const ok = this.progress.weaponUnlocked(w);
      return `<span class="w ${ok ? '' : 'locked'}">${ok ? w.name : `🔒 ${w.name} · clear ${w.unlock}`}</span>`;
    }).join('');
    this.show('levels');
  }

  start(i) {
    if (i >= LEVELS.length) { this.showLevels(); return; }
    this.current = i;
    const weapons = this.progress.weapons;
    let w = weaponById(this.progress.data.weapon);
    if (!weapons.includes(w)) w = weapons[0];
    this.game.load(i, w);
    this.show(null);
    this.buildWeaponBar();
    this.updateHud();
    const L = LEVELS[i];
    this.flashHint(L.challenge ? `${L.hint}\n◆ Challenge: ${L.challenge.text}` : L.hint);
  }

  pause() {
    if (this.game.state !== 'play') return;
    this.game.state = 'paused';
    this.show('pause');
  }

  resume() {
    this.game.state = 'play';
    this.show(null);
  }

  flashHint(text) {
    const h = $('hint');
    clearTimeout(this.hintTimer);
    if (!text) { h.classList.remove('show'); return; }
    h.textContent = text;
    h.classList.add('show');
    this.hintTimer = setTimeout(() => h.classList.remove('show'), 4500);
  }

  buildWeaponBar() {
    const bar = $('weapon-bar');
    bar.innerHTML = '';
    const weapons = this.progress.weapons;
    if (weapons.length < 2) return;
    for (const w of weapons) {
      const b = document.createElement('button');
      b.dataset.id = w.id;
      const c = document.createElement('canvas');
      c.width = c.height = 68;
      const g = c.getContext('2d');
      g.translate(34, 34);
      g.scale(1.6, 1.6);
      if (w.id === 'kunai') { g.rotate(-Math.PI / 4); g.translate(-3, 0); }
      drawWeapon(g, w, w.id === 'kunai' ? 9 : w.id === 'oni' ? 16 : 15);
      b.appendChild(c);
      b.appendChild(document.createTextNode(w.short));
      b.addEventListener('pointerdown', (e) => e.stopPropagation());
      b.addEventListener('click', () => {
        this.audio.unlock(); this.audio.click();
        this.game.setWeapon(w);
        this.progress.data.weapon = w.id;
        this.progress.save();
        this.flashHint(`${w.name}: ${w.desc}`);
      });
      bar.appendChild(b);
    }
  }

  updateHud() {
    const g = this.game;
    if (!g.level) return;
    $('hud-level').textContent = `Level ${g.levelIndex + 1} · ${WORLD_NAMES[g.level.world || 0]}`;
    $('hud-name').textContent = g.level.name;
    $('hud-score').textContent = g.score.toLocaleString();
    const hearts = $('hud-ammo');
    if (hearts.childElementCount !== MAX_HEARTS) {
      hearts.innerHTML = '';
      for (let i = 0; i < MAX_HEARTS; i++) hearts.appendChild(document.createElement('b'));
    }
    [...hearts.children].forEach((el, i) => el.classList.toggle('lost', i >= g.hearts));
    const left = g.queue.length + g.enemies.filter((e) => e.alive).length;
    $('hud-left').textContent = `${left} left`;
    const c = g.level.challenge;
    $('hud-challenge').textContent = c && g.stats ? `◆ ${challengeProgress(c, g)}` : '';
    for (const b of $('weapon-bar').children) b.classList.toggle('active', b.dataset.id === g.weapon.id);
  }

  showResult(r) {
    const level = this.current + 1;
    $('result-title').textContent = r.won ? (level === LEVELS.length ? 'The pantry is saved!' : /BOSS/.test(this.game.level.name) ? 'Boss defeated!' : 'Level cleared!') : 'Level failed';
    const starsEl = $('result-stars');
    starsEl.innerHTML = '<i></i><i></i><i></i>';
    starsEl.classList.toggle('hidden', !r.won);
    let unlocked = [];
    if (r.won) {
      unlocked = this.progress.complete(level, r.stars, r.score, r.challenge?.met);
      [...starsEl.children].forEach((s, i) => {
        if (i < r.stars) setTimeout(() => { s.classList.add('on'); this.audio.combo(i + 1); }, 350 + i * 300);
      });
      const best = this.progress.data.best[level];
      $('result-detail').textContent =
        `Score ${r.score.toLocaleString()}${r.bonus ? `  (+${r.bonus} heart bonus)` : ''}\n` +
        `Hearts left: ${r.hearts} / ${MAX_HEARTS} · Blades thrown: ${r.thrown}\nBest: ${best.toLocaleString()}` +
        (r.challenge ? `\n${r.challenge.met ? '◆ Challenge complete' : '◇ Challenge missed'}: ${r.challenge.text}` : '');
    } else {
      $('result-detail').textContent = `${r.reason}\nSliced ${r.kills} of ${r.total} · Score ${r.score.toLocaleString()}`;
    }
    const un = $('result-unlock');
    un.classList.toggle('hidden', unlocked.length === 0);
    if (unlocked.length) un.innerHTML = `<b>New weapon unlocked!</b><br>${unlocked.map((w) => `${w.name} — ${w.desc}`).join('<br>')}`;
    $('btn-next').classList.toggle('hidden', !r.won || level >= LEVELS.length);
    this.show('result');
  }
}
