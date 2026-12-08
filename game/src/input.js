// Keyboard + mouse input. Exposes held keys and one-shot action events.
export function createInput(canvas, onAction) {
  const held = new Set();
  const mouse = { x: 640, y: 420, down: false };
  const prevent = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab']);
  const actionFor = {
    KeyJ: 'pass', KeyI: 'through', KeyU: 'through',
    KeyK: 'shootStart', Space: 'shootStart',
    KeyL: 'switch', Tab: 'switch', KeyP: 'pause', Escape: 'pause',
    KeyM: 'mute', Enter: 'confirm', Digit1: 'difficulty1',
    Digit2: 'difficulty2', Digit3: 'difficulty3', KeyR: 'restart',
    KeyC: 'cup', KeyS: 'single', KeyH: 'help',
    ArrowUp: 'navUp', ArrowDown: 'navDown',
  };
  window.addEventListener('keydown', (event) => {
    if (prevent.has(event.code)) event.preventDefault();
    if (event.repeat) return;
    held.add(event.code);
    const action = actionFor[event.code];
    if (action) onAction(action);
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
    if (event.code === 'KeyK' || event.code === 'Space') onAction('shootRelease');
  });
  function toCanvas(event) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    mouse.y = ((event.clientY - rect.top) / rect.height) * canvas.height;
  }
  canvas.addEventListener('mousemove', toCanvas);
  canvas.addEventListener('mousedown', (event) => {
    toCanvas(event);
    mouse.down = true;
    onAction('click', { x: mouse.x, y: mouse.y });
  });
  window.addEventListener('mouseup', () => { mouse.down = false; });
  window.addEventListener('blur', () => { held.clear(); mouse.down = false; });
  return {
    mouse,
    axis() {
      let x = 0; let y = 0;
      if (held.has('KeyA') || held.has('ArrowLeft')) x -= 1;
      if (held.has('KeyD') || held.has('ArrowRight')) x += 1;
      if (held.has('KeyW') || held.has('ArrowUp')) y -= 1;
      if (held.has('KeyS') || held.has('ArrowDown')) y += 1;
      const len = Math.hypot(x, y) || 1;
      return { x: x / len, y: y / len, active: x !== 0 || y !== 0 };
    },
    sprinting() { return held.has('ShiftLeft') || held.has('ShiftRight'); },
    shootHeld() { return held.has('KeyK') || held.has('Space'); },
  };
}
