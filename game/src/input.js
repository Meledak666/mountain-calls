// input.js — keyboard turns only: every key is one decision, then the foes answer.
const KEYS = {
  ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down",
  a: "left", d: "right", w: "up", s: "down",
  h: "left", l: "right", k: "up", j: "down",
  ".": "wait", " ": "wait", f: "eat", F: "eat",
  1: "gear1", 2: "gear2", 3: "gear3", 4: "gear4", 5: "gear5", 6: "gear6",
};

export function bindInput(onAction, onRestart) {
  window.addEventListener("keydown", (event) => {
    if (event.key === "r" || event.key === "R") { onRestart(); return; }
    const action = KEYS[event.key];
    if (action) { event.preventDefault(); onAction(action); }
  });
}
