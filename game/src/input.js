// Ember Coast GP — input. One job: keyboard and mouse state, and the edge-triggered
// "pressed this frame" keys the menus use.
export function makeInput() {
  const keys = new Set();
  const pressed = new Set();
  const input = {
    keys, pressed,
    mouseX: 0, mouseY: 0, clicked: false,
    up: false, down: false, left: false, right: false, handbrake: false,
  };

  const KEYMAP = {
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    Space: 'handbrake',
  };

  function onKeyDown(event) {
    if (event.repeat) return;
    keys.add(event.code);
    pressed.add(event.code);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
  }
  function onKeyUp(event) {
    keys.delete(event.code);
  }
  function onMouseMove(event) {
    const rect = event.target.getBoundingClientRect();
    input.mouseX = event.clientX - rect.left;
    input.mouseY = event.clientY - rect.top;
  }
  function onMouseDown(event) {
    const rect = event.target.getBoundingClientRect();
    input.mouseX = event.clientX - rect.left;
    input.mouseY = event.clientY - rect.top;
    input.clicked = true;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  const canvas = document.getElementById('game');
  if (canvas) {
    canvas.addEventListener('mousemove', onMouseMove);
    canvas.addEventListener('mousedown', onMouseDown);
  }

  /** Refresh the held-direction flags from the key set; call once a frame. */
  input.update = function update() {
    input.up = keys.has('ArrowUp') || keys.has('KeyW');
    input.down = keys.has('ArrowDown') || keys.has('KeyS');
    input.left = keys.has('ArrowLeft') || keys.has('KeyA');
    input.right = keys.has('ArrowRight') || keys.has('KeyD');
    input.handbrake = keys.has('Space');
  };

  /** True once when the key goes down; consumed at the end of the frame. */
  input.wasPressed = function wasPressed(code) {
    return pressed.has(code);
  };

  /** Clear the per-frame edges; call at the end of every frame. */
  input.endFrame = function endFrame() {
    pressed.clear();
    input.clicked = false;
  };

  return input;
}
