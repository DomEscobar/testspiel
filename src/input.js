// Eingabe: Touch (schwebender Stick + Blickflaeche + Knoepfe) und Maus/Tastatur (mit Drag-Fallback, falls Pointer-Lock gesperrt ist)
export const touch = matchMedia('(pointer:coarse)').matches || new URLSearchParams(location.search).has('touch');
export class Input {
  constructor(el) {
    this.el = el; this.mx = this.my = 0; this.lx = this.ly = 0; this.k = {}; this.b = {}; this.pressed = new Set(); this.released = new Set(); this.on = false; this.sens = 1; this.run = false; this.stick = null; this.look = null; this.lock = false;
    const K = { KeyW: 'up', ArrowUp: 'up', KeyS: 'dn', ArrowDown: 'dn', KeyA: 'lf', ArrowLeft: 'lf', KeyD: 'rt', ArrowRight: 'rt', ShiftLeft: 'run', ShiftRight: 'run', KeyC: 'crouch', ControlLeft: 'crouch', Space: 'clench', KeyF: 'fart', KeyE: 'use', KeyL: 'light', KeyT: 'light', KeyQ: 'throw', KeyG: 'throw', KeyV: 'ping', Escape: 'menu', KeyP: 'menu' };
    addEventListener('keydown', e => { if (!this.on || e.target.matches?.('input')) return; const n = K[e.code]; if (!n) return; e.preventDefault(); if (!e.repeat) this.down(n); });
    addEventListener('keyup', e => { const n = K[e.code]; if (n) this.up(n); }); addEventListener('blur', () => this.clear());
    document.addEventListener('pointerlockchange', () => { this.lock = document.pointerLockElement === el; if (!this.lock && this.on && this.wasLock) { this.wasLock = false; this.pressed.add('menu'); } if (this.lock) this.wasLock = true; });
    el.addEventListener('contextmenu', e => e.preventDefault());
    el.addEventListener('pointerdown', e => { if (!this.on) return; e.preventDefault(); if (e.pointerType === 'mouse') { if (!this.lock) { this.grab(); this.drag = [e.clientX, e.clientY]; } this.down(e.button === 2 ? 'heavy' : 'punch'); return; }
      const left = e.clientX < innerWidth * .42; if (left && !this.stick) { this.stick = { id: e.pointerId, x: e.clientX, y: e.clientY }; this.ui?.stick(e.clientX, e.clientY, 0, 0, true); } else if (!this.look) this.look = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
    addEventListener('pointermove', e => { if (!this.on) return; if (e.pointerType === 'mouse') { if (this.lock) { this.lx += Math.max(-120, Math.min(120, e.movementX)) * .0021 * this.sens; this.ly += Math.max(-120, Math.min(120, e.movementY)) * .0021 * this.sens; } else if (this.drag && e.buttons) { this.lx += (e.clientX - this.drag[0]) * .0042 * this.sens; this.ly += (e.clientY - this.drag[1]) * .0042 * this.sens; this.drag = [e.clientX, e.clientY]; } return; }
      const s = this.stick, l = this.look; if (s && e.pointerId === s.id) { let dx = e.clientX - s.x, dy = e.clientY - s.y; const d = Math.hypot(dx, dy), R = 56; this.run = d > R * 1.3; if (d > R) { dx *= R / d; dy *= R / d; } const dz = d < 7 ? 0 : 1; this.mx = dx / R * dz; this.my = dy / R * dz; this.ui?.stick(s.x, s.y, dx, dy, true, this.run); } else if (l && e.pointerId === l.id) { this.addLook(e.clientX - l.x, e.clientY - l.y); l.x = e.clientX; l.y = e.clientY; } });
    const end = e => { if (e.pointerType === 'mouse') { this.up(e.button === 2 ? 'heavy' : 'punch'); this.drag = null; return; } if (this.stick?.id === e.pointerId) { this.stick = null; this.mx = this.my = 0; this.run = false; this.ui?.stick(0, 0, 0, 0, false); } if (this.look?.id === e.pointerId) this.look = null; }; addEventListener('pointerup', end); addEventListener('pointercancel', end);
  }
  addLook(dx, dy) { const a = Math.hypot(dx, dy), g = .0046 * this.sens * (1 + Math.min(1, a / 26)); this.lx += dx * g; this.ly += dy * g * .8; }
  grab() { if (touch) return; try { const p = this.el.requestPointerLock?.(); p?.catch?.(() => { }); } catch { } }
  button(el, n) { // HUD-Knopf; Wischen auf dem Knopf dreht weiter die Kamera
    let id = null, x, y; el.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); id = e.pointerId; x = e.clientX; y = e.clientY; try { el.setPointerCapture(id); } catch { } el.classList.add('on'); this.down(n); });
    el.addEventListener('pointermove', e => { if (e.pointerId !== id) return; this.addLook(e.clientX - x, e.clientY - y); x = e.clientX; y = e.clientY; }); const u = e => { if (e.pointerId !== id) return; id = null; el.classList.remove('on'); this.up(n); }; el.addEventListener('pointerup', u); el.addEventListener('pointercancel', u); el.addEventListener('contextmenu', e => e.preventDefault());
  }
  down(n) { this.k[n] = true; this.pressed.add(n); } up(n) { if (this.k[n]) this.released.add(n); this.k[n] = false; }
  clear() { this.k = {}; this.mx = this.my = this.lx = this.ly = 0; this.stick = this.look = null; this.run = false; this.ui?.stick(0, 0, 0, 0, false); }
  move() { const k = this.k; let x = this.mx + (k.rt ? 1 : 0) - (k.lf ? 1 : 0), y = this.my + (k.dn ? 1 : 0) - (k.up ? 1 : 0); const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } return [x, y]; }
  end() { this.pressed.clear(); this.released.clear(); this.lx = this.ly = 0; }
}
