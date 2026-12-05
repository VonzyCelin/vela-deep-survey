// main.js — boots VELA: sizes the canvas, wires input and audio, runs the
// game loop, and freezes a screenshot scene when ?shot= is in the URL.

import { createGame, stepGame } from './game.js';
import { createInput, bindInput, consumeFrame } from './input.js';
import { createAudio, resumeAudio, updateThrustHum } from './audio.js';
import { renderFrame, computeCamera } from './render.js';
import { setupShot } from './shots.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const ctx = canvas.getContext('2d');

const game = createGame();
const input = createInput();
const audio = createAudio();
bindInput(input, canvas);

// First gesture unlocks sound (browsers block audio before one).
const unlock = () => resumeAudio(audio);
window.addEventListener('pointerdown', unlock, { once: true });
window.addEventListener('keydown', unlock, { once: true });

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
let shotTarget = null;
if (shotName) {
  shotTarget = setupShot(game, shotName);
  // A still: the world keeps animating, but the mission does not run.
  game.frozen = true;
}

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
resize();
window.addEventListener('resize', resize);

let last = performance.now();

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const w = window.innerWidth;
  const h = window.innerHeight;

  if (!game.frozen) {
    // Camera first: clicks need it to map screen points into the world.
    const view = computeCamera(game, w, h);
    game.view = view;
    stepGame(game, input, audio, dt);
    updateThrustHum(audio, game.ship.thrusting, game.ship.boosting);
  } else {
    // A screenshot scene: keep the world breathing, nothing else moving.
    game.time += dt;
    if (game.banner) {
      game.banner.t += dt * 0.2;
      if (game.banner.t > game.banner.ttl) game.banner.t = 0;
    }
  }

  // Camera for this frame.
  let view;
  if (shotTarget) {
    view = {
      camX: shotTarget.x - w / 2 / 0.85,
      camY: shotTarget.y - h / 2 / 0.85,
      zoom: 0.85,
    };
    game.view = view;
  } else {
    view = computeCamera(game, w, h);
    game.view = view;
  }

  renderFrame(ctx, game, view, w, h);

  // Screen-reader status line.
  if (statusEl) {
    statusEl.textContent =
      game.phase === 'title'
        ? 'VELA, a space exploration game. Press any key to launch.'
        : `Fuel ${Math.round(game.ship.fuel)}, hull ${Math.round(game.ship.hull)}, score ${game.score}.`;
  }

  consumeFrame(input);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
