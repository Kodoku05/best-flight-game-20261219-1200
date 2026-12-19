// Keyboard + mouse controls. Mouse position steers pitch and bank when it
// moves; arrow keys and A/D always work. Discrete actions fire callbacks.
export class Input {
  constructor(canvas, actions) {
    this.keys = new Set();
    this.mouse = { x: 0.5, y: 0.5, active: false, lastMove: 0 };
    this.actions = actions;
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(e.code);
      const a = this.actions;
      if (e.code === 'KeyC') a.camera?.();
      if (e.code === 'KeyG') a.gear?.();
      if (e.code === 'KeyF') a.flaps?.();
      if (e.code === 'Space') a.drop?.();
      if (e.code === 'KeyP' || e.code === 'Escape') a.pause?.();
      if (e.code === 'KeyM') a.sound?.();
      if (e.code === 'Enter') a.confirm?.();
      if (e.code === 'KeyR') a.restart?.();
      if (/^Digit[1-6]$/.test(e.code)) a.mission?.(Number(e.code.slice(5)) - 1);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = (e.clientX - r.left) / r.width;
      this.mouse.y = (e.clientY - r.top) / r.height;
      this.mouse.active = true;
      this.mouse.lastMove = performance.now();
    });
    canvas.addEventListener('mousedown', (e) => {
      this.actions.click?.(e);
    });
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.actions.wheel?.(e.deltaY < 0 ? 1 : -1);
    }, { passive: false });
  }

  controls() {
    const k = this.keys;
    let pitch = 0, bank = 0;
    if (k.has('ArrowUp')) pitch += 1;
    if (k.has('ArrowDown')) pitch -= 1;
    if (k.has('KeyA') || k.has('ArrowLeft')) bank -= 1;
    if (k.has('KeyD') || k.has('ArrowRight')) bank += 1;
    // mouse steers when recently moved and no keys override that axis
    if (this.mouse.active && performance.now() - this.mouse.lastMove < 4000) {
      if (pitch === 0) pitch = clampAxis((0.5 - this.mouse.y) * 2.4);
      if (bank === 0) bank = clampAxis((this.mouse.x - 0.5) * 2.4);
    }
    return {
      pitch, bank,
      rudder: (k.has('KeyE') ? 1 : 0) - (k.has('KeyQ') ? 1 : 0),
      throttleDelta: (k.has('KeyW') ? 1 : 0) - (k.has('KeyS') ? 1 : 0),
      brake: k.has('KeyB'),
      boost: k.has('ShiftLeft') || k.has('ShiftRight'),
    };
  }
}

function clampAxis(v) {
  const dead = 0.08;
  if (Math.abs(v) < dead) return 0;
  return Math.max(-1, Math.min(1, v));
}
