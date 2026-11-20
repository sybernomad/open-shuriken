// UI System: menus, level select, HUD, results. Plain DOM over the canvas.

import { LEVELS } from './levels.js';
import { WEAPONS, weaponById, drawWeapon } from './weapons.js';
import { MAX_HEARTS } from './game.js';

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
    tap('btn-reset', () => {
      if (confirm('Reset all progress and unlocked weapons?')) { this.progress.reset(); this.showLevels(); }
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
  }

  show(name) {
    for (const s of ['title', 'levels', 'pause', 'result']) $(`screen-${s}`).classList.toggle('hidden', s !== name);
    const inGame = name === null || name === 'pause' || name === 'result';
    $('hud').classList.toggle('hidden', !inGame);
    if (name === 'title' || name === 'levels') this.game.state = 'idle';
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
    LEVELS.forEach((L, i) => {
      const n = i + 1;
      const b = document.createElement('button');
      b.className = 'level-btn';
      if (i === LEVELS.length - 1) b.classList.add('boss');
      const unlocked = this.progress.isUnlocked(n);
      const stars = this.progress.starsFor(n);
      b.innerHTML = unlocked
        ? `${n}<span class="s">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</span>`
        : `🔒`;
      b.title = L.name;
      if (!unlocked) b.classList.add('locked');
      else b.addEventListener('click', () => { this.audio.unlock(); this.audio.click(); this.start(i); });
      grid.appendChild(b);
    });
    $('stars-total').textContent = `★ ${this.progress.totalStars} / ${LEVELS.length * 3}`;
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
    this.flashHint(LEVELS[i].hint);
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
    $('hud-level').textContent = `Level ${g.levelIndex + 1}`;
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
    for (const b of $('weapon-bar').children) b.classList.toggle('active', b.dataset.id === g.weapon.id);
  }

  showResult(r) {
    const level = this.current + 1;
    $('result-title').textContent = r.won ? (level === LEVELS.length ? 'Tyrant toppled!' : 'Level cleared!') : 'Level failed';
    const starsEl = $('result-stars');
    starsEl.innerHTML = '<i></i><i></i><i></i>';
    starsEl.classList.toggle('hidden', !r.won);
    let unlocked = [];
    if (r.won) {
      unlocked = this.progress.complete(level, r.stars, r.score);
      [...starsEl.children].forEach((s, i) => {
        if (i < r.stars) setTimeout(() => { s.classList.add('on'); this.audio.combo(i + 1); }, 350 + i * 300);
      });
      const best = this.progress.data.best[level];
      $('result-detail').textContent =
        `Score ${r.score.toLocaleString()}${r.bonus ? `  (+${r.bonus} heart bonus)` : ''}\n` +
        `Hearts left: ${r.hearts} / ${MAX_HEARTS} · Blades thrown: ${r.thrown}\nBest: ${best.toLocaleString()}`;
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
