// input.js — keyboard and mouse, kept in one place so the game loop never
// touches the DOM directly. WASD and arrows thrust, Shift boosts, E scans,
// M toggles sound, P pauses, H shows help, Esc closes panels.

/** Live input state. `keys` holds the held movement keys by name. */
export function createInput() {
  return {
    keys: { up: false, down: false, left: false, right: false, shift: false },
    pressed: new Set(), // keys pressed since the last frame was consumed
    click: null, // {x, y} in canvas pixels, consumed by the game loop
    hover: { x: 0, y: 0 },
    anyKey: false,
  };
}

const KEYMAP = {
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
  ShiftLeft: 'shift', ShiftRight: 'shift',
};

/** Wire the listeners onto the window and canvas. Returns a cleanup function. */
export function bindInput(input, canvas) {
  const onKeyDown = (e) => {
    const mapped = KEYMAP[e.code];
    if (mapped) {
      input.keys[mapped] = true;
      e.preventDefault();
    }
    if (!e.repeat) {
      input.pressed.add(e.code);
      input.anyKey = true;
    }
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
  };
  const onKeyUp = (e) => {
    const mapped = KEYMAP[e.code];
    if (mapped) input.keys[mapped] = false;
  };
  const onMouseMove = (e) => {
    const rect = canvas.getBoundingClientRect();
    input.hover.x = e.clientX - rect.left;
    input.hover.y = e.clientY - rect.top;
  };
  const onClick = (e) => {
    const rect = canvas.getBoundingClientRect();
    input.click = { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('click', onClick);
  return () => {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    canvas.removeEventListener('mousemove', onMouseMove);
    canvas.removeEventListener('click', onClick);
  };
}

/** True if the key was pressed since the last consume. */
export function wasPressed(input, code) {
  return input.pressed.has(code);
}

/** Clear the per-frame press and click state after the game loop reads it. */
export function consumeFrame(input) {
  input.pressed.clear();
  input.click = null;
  input.anyKey = false;
}
