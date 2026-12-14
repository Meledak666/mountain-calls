// main.js — boot: seed from the URL, staged screenshot scenes, keyboard turns.
import { newRun, act } from "./engine.js";
import { render } from "./render.js";
import { bindInput } from "./input.js";
import { stageShot } from "./shots.js";

const params = new URLSearchParams(window.__params || location.search);
const seed = params.get("seed") || "ANDY-1";
const els = {
  map: document.getElementById("map"),
  panel: document.getElementById("panel"),
  log: document.getElementById("log"),
  keys: document.getElementById("keys"),
};

let state = newRun(seed);
const shot = params.get("shot");
if (shot) stageShot(shot, state);
render(state, els);
window.__mountain = state;

bindInput(
  (action) => { act(state, action); render(state, els); window.__mountain = state; },
  () => {
    const next = `ANDY-${Math.floor(Math.random() * 100000)}`;
    state = newRun(next);
    render(state, els);
    window.__mountain = state;
  },
);
