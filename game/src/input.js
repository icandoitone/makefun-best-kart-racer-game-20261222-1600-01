// Keyboard, mouse and touch input. Held keys are read every step; one-shot
// actions (confirm, pause, restart, mute, item) are queued for the main loop.
// On-screen touch pedals are drawn by the renderer and hit-tested here.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_MUTE = 8;
export const ACTION_ITEM = 16;
export const ACTION_LEFT = 32;
export const ACTION_RIGHT = 64;

/** Touch / mouse pedal zones in logical 1280x720 coordinates. */
export const PEDALS = [
  { id: 'left', x: 24, y: 596, w: 96, h: 96, label: '◀' },
  { id: 'right', x: 136, y: 596, w: 96, h: 96, label: '▶' },
  { id: 'brake', x: 1016, y: 596, w: 104, h: 96, label: 'BRAKE' },
  { id: 'gas', x: 1136, y: 596, w: 120, h: 96, label: 'GAS' },
  { id: 'item', x: 1136, y: 476, w: 120, h: 96, label: 'ITEM' },
];

const KEY_ACTIONS = {
  Enter: ACTION_CONFIRM,
  Space: ACTION_CONFIRM,
  KeyP: ACTION_PAUSE,
  Escape: ACTION_PAUSE,
  KeyR: ACTION_RESTART,
  KeyM: ACTION_MUTE,
  KeyE: ACTION_ITEM,
  KeyX: ACTION_ITEM,
  ShiftRight: ACTION_ITEM,
};

export function createInput(canvas, toLogical) {
  const held = new Set();
  const pedalsDown = new Set();
  let queued = 0;
  let pointer = null; // last click/tap in logical coords, for menu buttons

  function pedalAt(x, y) {
    return PEDALS.find((p) => x >= p.x && x <= p.x + p.w && y >= p.y && y <= p.y + p.h) ?? null;
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    held.add(event.code);
    const action = KEY_ACTIONS[event.code];
    if (action) queued |= action;
    if (event.code === 'ArrowLeft' || event.code === 'KeyA') queued |= ACTION_LEFT;
    if (event.code === 'ArrowRight' || event.code === 'KeyD') queued |= ACTION_RIGHT;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => {
    held.clear();
    pedalsDown.clear();
  });

  canvas.addEventListener('pointerdown', (event) => {
    const point = toLogical(event);
    pointer = point;
    const pedal = pedalAt(point.x, point.y);
    if (pedal) {
      pedalsDown.add(pedal.id);
      if (pedal.id === 'item') queued |= ACTION_ITEM;
    }
    canvas.setPointerCapture?.(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (pedalsDown.size === 0) return;
    const point = toLogical(event);
    const pedal = pedalAt(point.x, point.y);
    pedalsDown.clear();
    if (pedal) pedalsDown.add(pedal.id);
  });
  const release = () => pedalsDown.clear();
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);

  const down = (...codes) => codes.some((code) => held.has(code));

  return {
    /** -1, 0 or 1 steering from keys or the touch arrows. */
    steer() {
      let value = 0;
      if (down('ArrowLeft', 'KeyA') || pedalsDown.has('left')) value -= 1;
      if (down('ArrowRight', 'KeyD') || pedalsDown.has('right')) value += 1;
      return value;
    },
    gas() {
      return down('ArrowUp', 'KeyW') || pedalsDown.has('gas');
    },
    brake() {
      return down('ArrowDown', 'KeyS') || pedalsDown.has('brake');
    },
    drift() {
      return down('ShiftLeft', 'KeyZ', 'KeyC');
    },
    anyPedalDown() {
      return pedalsDown.size > 0;
    },
    pedalIsDown(id) {
      return pedalsDown.has(id);
    },
    takeActions() {
      const actions = queued;
      queued = 0;
      return actions;
    },
    takePointer() {
      const point = pointer;
      pointer = null;
      return point;
    },
  };
}
