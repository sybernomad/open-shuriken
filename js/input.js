// Input / Gesture Controller
// Captures touch/mouse start, drag path, direction & distance, and release
// in SCREEN pixels. The game maps the 2D gesture into the 3D world.

export const MIN_DRAG = 24; // px before a drag counts as a throw

export class GestureController {
  constructor(el) {
    this.el = el;
    this.enabled = false;
    this.active = null; // {id, start, current, path, t0}
    this.onAim = null;
    this.onThrow = null;
    this.onCancel = null;
    this.onFirstTouch = null;

    const opts = { passive: false };
    el.addEventListener('pointerdown', (e) => this.down(e), opts);
    window.addEventListener('pointermove', (e) => this.move(e), opts);
    window.addEventListener('pointerup', (e) => this.up(e), opts);
    window.addEventListener('pointercancel', () => this.cancel(), opts);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  point(e) {
    const r = this.el.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  down(e) {
    if (this.onFirstTouch) { this.onFirstTouch(); this.onFirstTouch = null; }
    if (!this.enabled || this.active) return;
    e.preventDefault();
    const p = this.point(e);
    this.active = { id: e.pointerId, start: p, current: p, path: [p], t0: performance.now() };
    try { this.el.setPointerCapture(e.pointerId); } catch { /* ignore */ }
  }

  move(e) {
    if (!this.active || e.pointerId !== this.active.id) return;
    e.preventDefault();
    const p = this.point(e);
    this.active.current = p;
    const last = this.active.path[this.active.path.length - 1];
    if (Math.hypot(p.x - last.x, p.y - last.y) > 4) this.active.path.push(p);
    if (this.active.path.length > 40) this.active.path.shift();
    this.onAim?.(this.gesture());
  }

  up(e) {
    if (!this.active || e.pointerId !== this.active.id) return;
    e.preventDefault();
    this.active.current = this.point(e);
    this.active.path.push(this.active.current);
    const g = this.gesture();
    this.active = null;
    if (g.valid && this.enabled) this.onThrow?.(g);
    else this.onCancel?.();
  }

  cancel() {
    this.active = null;
    this.onCancel?.();
  }

  gesture() {
    const a = this.active;
    const dx = a.current.x - a.start.x, dy = a.current.y - a.start.y;
    const dist = Math.hypot(dx, dy);
    return {
      start: a.start,
      end: a.current,
      path: a.path.slice(),
      dir: dist > 0 ? { x: dx / dist, y: dy / dist } : { x: 0, y: -1 },
      dist,
      valid: dist >= MIN_DRAG,
      ms: performance.now() - a.t0,
    };
  }
}
