// Keyboard + mouse input. Keys are read as a held set; the pointer steers
// while its button is held (mouse steering for players who prefer it).

const KEYMAP = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  Enter: 'confirm',
  NumpadEnter: 'confirm',
  Space: 'confirm',
  KeyP: 'pause',
  KeyR: 'restart',
  KeyM: 'mute',
};

export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  const pointer = { x: 0, y: 0, down: false, active: false };

  function onKeyDown(event) {
    const action = KEYMAP[event.code];
    if (!action) return;
    event.preventDefault();
    if (!event.repeat) pressed.add(action);
    held.add(action);
  }
  function onKeyUp(event) {
    const action = KEYMAP[event.code];
    if (action) held.delete(action);
  }
  function onPointerMove(event) {
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * 1280;
    pointer.y = ((event.clientY - rect.top) / rect.height) * 720;
    pointer.active = true;
  }
  function onPointerDown(event) {
    onPointerMove(event);
    pointer.down = true;
    pressed.add('confirm');
  }
  function onPointerUp() {
    pointer.down = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);

  return {
    held,
    pointer,
    /** True only on the frame the action was pressed; call once per frame. */
    wasPressed(action) {
      return pressed.has(action);
    },
    /** Clear the just-pressed set at the end of each frame. */
    endFrame() {
      pressed.clear();
    },
  };
}
