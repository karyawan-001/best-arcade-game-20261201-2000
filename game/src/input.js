// STARSHARD — game/src/input.js
// One job: read the keyboard and the mouse into one plain state object
// the world update can consume every frame. No game logic lives here.

// Keys that scroll the page when the game runs; the page must swallow them.
const SWALLOWED = new Set([
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space',
]);

/**
 * Create a fresh input state and wire it to a canvas element.
 * Returns { keys, pressed, mouse, attach, detach, endFrame }.
 *
 * - keys:    Set of KeyboardEvent.code currently held down.
 * - pressed: Set of codes pressed since the last endFrame() call
 *            (edge-triggered: Enter to start, P to pause, M to mute).
 * - mouse:   { x, y } in canvas pixels, plus `down` while a button is held.
 */
export function createInput() {
  const input = {
    keys: new Set(),
    pressed: new Set(),
    mouse: { x: 640, y: 300, down: false },
    attach,
    detach,
    endFrame,
  };

  let target = null;

  function onKeyDown(event) {
    if (SWALLOWED.has(event.code)) event.preventDefault();
    if (!event.repeat) input.pressed.add(event.code);
    input.keys.add(event.code);
  }

  function onKeyUp(event) {
    input.keys.delete(event.code);
  }

  function onBlur() {
    input.keys.clear();
    input.mouse.down = false;
  }

  function onMouseMove(event) {
    if (!target) return;
    const rect = target.getBoundingClientRect();
    const scaleX = target.width / rect.width;
    const scaleY = target.height / rect.height;
    input.mouse.x = (event.clientX - rect.left) * scaleX;
    input.mouse.y = (event.clientY - rect.top) * scaleY;
  }

  function onMouseDown(event) {
    if (event.button === 0) input.mouse.down = true;
    onMouseMove(event);
  }

  function onMouseUp(event) {
    if (event.button === 0) input.mouse.down = false;
  }

  function attach(canvas) {
    target = canvas;
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    canvas.addEventListener('mousemove', onMouseMove);
    canvas.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  function detach() {
    if (!target) return;
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', onBlur);
    target.removeEventListener('mousemove', onMouseMove);
    target.removeEventListener('mousedown', onMouseDown);
    window.removeEventListener('mouseup', onMouseUp);
    target = null;
  }

  /** Drop the edge-triggered presses; call once per frame after consuming. */
  function endFrame() {
    input.pressed.clear();
  }

  return input;
}

/** Was a code pressed since the last endFrame()? */
export function wasPressed(input, code) {
  return input.pressed.has(code);
}

/** Is a code held right now? */
export function isHeld(input, code) {
  return input.keys.has(code);
}

/** Movement axis from WASD or arrow keys: -1, 0 or 1 per axis. */
export function moveAxis(input) {
  let x = 0;
  let y = 0;
  if (isHeld(input, 'KeyA') || isHeld(input, 'ArrowLeft')) x -= 1;
  if (isHeld(input, 'KeyD') || isHeld(input, 'ArrowRight')) x += 1;
  if (isHeld(input, 'KeyW') || isHeld(input, 'ArrowUp')) y -= 1;
  if (isHeld(input, 'KeyS') || isHeld(input, 'ArrowDown')) y += 1;
  if (x !== 0 && y !== 0) {
    const inv = 1 / Math.SQRT2;
    x *= inv;
    y *= inv;
  }
  return { x, y };
}
