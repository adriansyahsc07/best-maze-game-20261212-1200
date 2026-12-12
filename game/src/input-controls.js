// Keyboard and mouse: WASD/arrows to move, Shift to dash, Q compass pulse,
// C chalk, M atlas, P pause, R restart — and click any tile to walk there.

const KEY_DIRECTIONS = {
  ArrowLeft: "left", KeyA: "left",
  ArrowRight: "right", KeyD: "right",
  ArrowUp: "up", KeyW: "up",
  ArrowDown: "down", KeyS: "down",
};

export function attachInputControls(canvas, game, handlers) {
  window.addEventListener("keydown", (event) => {
    const direction = KEY_DIRECTIONS[event.code];
    if (direction) {
      game.keysHeld.add(direction);
      event.preventDefault();
      handlers.onAnyInput();
      return;
    }
    if (event.repeat) return;
    handlers.onAnyInput();
    switch (event.code) {
      case "ShiftLeft": case "ShiftRight": game.dashHeld = true; break;
      case "KeyQ": handlers.onCompassPulse(); break;
      case "KeyC": handlers.onChalkMark(); break;
      case "KeyM": handlers.onToggleAtlas(); break;
      case "KeyP": case "Escape": handlers.onTogglePause(); break;
      case "KeyR": handlers.onRestart(); break;
      case "Enter": case "Space": handlers.onConfirm(); event.preventDefault(); break;
      case "Digit1": case "Digit2": case "Digit3": case "Digit4":
        handlers.onModeShortcut(Number(event.code.slice(-1)) - 1);
        break;
      case "BracketLeft": handlers.onLevelStep(-1); break;
      case "BracketRight": handlers.onLevelStep(1); break;
    }
  });
  window.addEventListener("keyup", (event) => {
    const direction = KEY_DIRECTIONS[event.code];
    if (direction) game.keysHeld.delete(direction);
    if (event.code === "ShiftLeft" || event.code === "ShiftRight") game.dashHeld = false;
  });
  window.addEventListener("blur", () => { game.keysHeld.clear(); game.dashHeld = false; });

  canvas.addEventListener("pointerdown", (event) => {
    handlers.onAnyInput();
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) * (canvas.width / rect.width);
    const y = (event.clientY - rect.top) * (canvas.height / rect.height);
    handlers.onCanvasClick(x, y);
  });
}
