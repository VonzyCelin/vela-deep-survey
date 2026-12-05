// render.js — everything the pilot sees: the starfield, the planets, the ship,
// the HUD, the log, the minimap and every screen of the mission. All drawing
// is canvas 2D, all art is code: no image files, nothing to load.

import { CONFIG } from './config.js';
import { chartFraction, dist } from './world.js';
import { shipSpeed } from './ship.js';
import { recentLog, formatSol } from './log.js';
import { solsLeft, missionStatus, currentSol } from './game.js';

const TAU = Math.PI * 2;

/** Camera: follows the ship, clamped to the world, with shake. */
export function computeCamera(game, viewW, viewH) {
  const zoom = 0.85;
  const ship = game.ship;
  let camX = ship.x - viewW / 2 / zoom;
  let camY = ship.y - viewH / 2 / zoom;
  camX = Math.max(-200, Math.min(CONFIG.worldSize - viewW / zoom + 200, camX));
  camY = Math.max(-200, Math.min(CONFIG.worldSize - viewH / zoom + 200, camY));
  if (game.shake > 0) {
    camX += (Math.random() - 0.5) * game.shake * 18;
    camY += (Math.random() - 0.5) * game.shake * 18;
  }
  return { camX, camY, zoom };
}

/** Draw one frame. `view` is {camX, camY, zoom}; `w`,`h` are canvas pixels. */
export function renderFrame(ctx, game, view, w, h) {
  const world = game.world;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#05070f';
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.translate(-view.camX * view.zoom, -view.camY * view.zoom);
  ctx.scale(view.zoom, view.zoom);
  drawNebulae(ctx, world, view);
  drawStars(ctx, world, view, game.time);
  drawStar(ctx, world, game);
  for (const body of world.planets) drawPlanet(ctx, body, game.time, game.scan && game.scan.body === body);
  for (const a of world.anomalies) drawAnomaly(ctx, a, game.time);
  drawBelt(ctx, world, view, game.time);
  drawRelay(ctx, world.relay, game.time);
  for (const r of world.raiders) drawRaider(ctx, r);
  drawShipTrail(ctx, game.ship);
  drawShip(ctx, game.ship);
  if (game.scan) drawScanRing(ctx, game);
  if (game.ship.target) drawCourseLine(ctx, game.ship);
  ctx.restore();

  if (game.phase === 'title') {
    drawTitleScreen(ctx, game, w, h);
    return;
  }
  drawHud(ctx, game, w, h);
  drawLogPanel(ctx, game, w, h);
  drawMinimap(ctx, game, w, h);
  if (game.banner) drawBanner(ctx, game, w, h);
  if (game.phase === 'paused') drawPaused(ctx, w, h);
  if (game.helpOpen) drawHelp(ctx, w, h);
  if (game.phase === 'complete' || game.phase === 'failed') drawEndScreen(ctx, game, w, h);
  if (game.flare.warn || game.flare.active) drawFlareWarning(ctx, game, w, h);
}

// --- space ---

function drawNebulae(ctx, world, view) {
  for (const n of world.nebulae) {
    const sx = (n.x - view.camX) * view.zoom;
    const sy = (n.y - view.camY) * view.zoom;
    if (sx < -n.r || sy < -n.r || sx > 2000 || sy > 2000) continue;
    const g = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
    g.addColorStop(0, n.color + '55');
    g.addColorStop(1, n.color + '00');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(n.x, n.y, n.r, 0, TAU);
    ctx.fill();
  }
}

function drawStars(ctx, world, view, time) {
  for (const s of world.stars) {
    const par = [0.25, 0.55, 1][s.layer];
    const sx = s.x * par + view.camX * (1 - par);
    const sy = s.y * par + view.camY * (1 - par);
    // Stars live in a wrapped tile so parallax never runs out of sky.
    const wx = ((sx % CONFIG.worldSize) + CONFIG.worldSize) % CONFIG.worldSize;
    const wy = ((sy % CONFIG.worldSize) + CONFIG.worldSize) % CONFIG.worldSize;
    const tw = 0.6 + 0.4 * Math.sin(time * 1.5 + s.twinkle);
    ctx.globalAlpha = tw * (0.5 + s.layer * 0.25);
    ctx.fillStyle = s.warm ? '#ffd9a0' : '#dfe9ff';
    ctx.beginPath();
    ctx.arc(wx, wy, s.size, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawStar(ctx, world, game) {
  const { cx, cy } = world;
  const r = CONFIG.starRadius;
  const flare = game.flare.active ? 1 + 0.12 * Math.sin(game.time * 9) : 1;
  const glow = ctx.createRadialGradient(cx, cy, r * 0.2, cx, cy, r * 3.2);
  glow.addColorStop(0, 'rgba(255, 190, 90, 0.55)');
  glow.addColorStop(0.35, 'rgba(255, 120, 40, 0.18)');
  glow.addColorStop(1, 'rgba(255, 120, 40, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 3.2, 0, TAU);
  ctx.fill();
  const body = ctx.createRadialGradient(cx - r * 0.25, cy - r * 0.25, r * 0.1, cx, cy, r * flare);
  body.addColorStop(0, '#fff3c4');
  body.addColorStop(0.55, '#ffb347');
  body.addColorStop(1, '#e85d04');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(cx, cy, r * flare, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('KESTREL', cx, cy + r + 26);
}

// --- bodies ---

function drawPlanet(ctx, p, time, beingScanned) {
  // Atmosphere halo.
  const halo = ctx.createRadialGradient(p.x, p.y, p.radius * 0.8, p.x, p.y, p.radius * 1.5);
  halo.addColorStop(0, p.color + '44');
  halo.addColorStop(1, p.color + '00');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.radius * 1.5, 0, TAU);
  ctx.fill();

  // Rings for the ringed giants.
  if (p.ring) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.ringTilt);
    ctx.strokeStyle = p.color + 'aa';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(0, 0, p.radius * 1.9, p.radius * 0.5, 0, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff55';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, p.radius * 1.65, p.radius * 0.42, 0, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }

  // Body: lit from the star, dark on the far side.
  const grad = ctx.createRadialGradient(p.x - p.radius * 0.4, p.y - p.radius * 0.4, p.radius * 0.1, p.x, p.y, p.radius);
  grad.addColorStop(0, lighten(p.color, 70));
  grad.addColorStop(0.6, p.color);
  grad.addColorStop(1, darken(p.color, 55));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.radius, 0, TAU);
  ctx.fill();

  // Surface marks.
  for (const m of p.marks) {
    const mx = p.x + Math.cos(m.a) * m.d;
    const my = p.y + Math.sin(m.a) * m.d;
    ctx.fillStyle = m.shade === 'dark' ? 'rgba(0,0,0,0.22)' : 'rgba(255,255,255,0.16)';
    ctx.beginPath();
    ctx.arc(mx, my, m.r, 0, TAU);
    ctx.fill();
  }

  // Surveyed worlds wear a green ring and a tick.
  if (p.surveyed) {
    ctx.strokeStyle = '#7dffa8';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius + 9, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = '#7dffa8';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('✓', p.x, p.y - p.radius - 14);
  }

  // Name label — skipped while a scan is running: the scan banner names it.
  if (!beingScanned) {
    ctx.fillStyle = 'rgba(230, 238, 255, 0.92)';
    ctx.font = '600 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(p.name.toUpperCase(), p.x, p.y + p.radius + 22);
    ctx.fillStyle = 'rgba(160, 175, 205, 0.75)';
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText(p.kind, p.x, p.y + p.radius + 38);
  }
}

function drawAnomaly(ctx, a, time) {
  const pulse = 0.6 + 0.4 * Math.sin(time * 2 + a.pulse);
  const glow = ctx.createRadialGradient(a.x, a.y, 2, a.x, a.y, 46);
  glow.addColorStop(0, `rgba(190, 140, 255, ${0.5 * pulse})`);
  glow.addColorStop(1, 'rgba(190, 140, 255, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(a.x, a.y, 46, 0, TAU);
  ctx.fill();
  // A diamond marker: something here is not natural.
  ctx.save();
  ctx.translate(a.x, a.y);
  ctx.rotate(Math.PI / 4 + Math.sin(time * 0.7 + a.pulse) * 0.15);
  ctx.strokeStyle = a.surveyed ? '#7dffa8' : '#c9a2ff';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(-11, -11, 22, 22);
  ctx.restore();
  ctx.fillStyle = a.surveyed ? '#7dffa8' : '#e3ccff';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(a.surveyed ? '✓ ' + a.name.toUpperCase() : '? ' + a.name.toUpperCase(), a.x, a.y + 42);
}

function drawBelt(ctx, world, view, time) {
  const left = view.camX - 60;
  const top = view.camY - 60;
  const right = view.camX + 1400;
  const bottom = view.camY + 1000;
  for (const a of world.asteroids) {
    if (a.x < left || a.x > right || a.y < top || a.y > bottom) continue;
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(a.rot + time * a.spin);
    ctx.fillStyle = `rgb(${a.gray}, ${a.gray}, ${a.gray + 8})`;
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < a.verts.length; i++) {
      const ang = (i / a.verts.length) * TAU;
      const rr = a.r * a.verts[i];
      if (i === 0) ctx.moveTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
      else ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

function drawRelay(ctx, relay, time) {
  // Haven Relay: a ring station with a blinking beacon.
  ctx.save();
  ctx.translate(relay.x, relay.y);
  ctx.rotate(time * 0.15);
  ctx.strokeStyle = '#8fb8ff';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = '#4a6ea8';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 22, 0, TAU);
  ctx.stroke();
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 22, Math.sin(a) * 22);
    ctx.lineTo(Math.cos(a) * 34, Math.sin(a) * 34);
    ctx.stroke();
  }
  ctx.restore();
  const blink = 0.5 + 0.5 * Math.sin(time * 4);
  ctx.fillStyle = `rgba(125, 255, 168, ${0.4 + 0.6 * blink})`;
  ctx.beginPath();
  ctx.arc(relay.x, relay.y, 5, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(230, 238, 255, 0.92)';
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HAVEN RELAY', relay.x, relay.y + 58);
  ctx.fillStyle = 'rgba(160, 175, 205, 0.75)';
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText('dock · sell data · refuel · repair', relay.x, relay.y + 74);
}

function drawRaider(ctx, r) {
  ctx.save();
  ctx.translate(r.x, r.y);
  ctx.rotate(r.heading + Math.PI / 2);
  ctx.fillStyle = r.state === 'chase' ? '#ff5a4a' : '#c25a4a';
  ctx.beginPath();
  ctx.moveTo(0, -16);
  ctx.lineTo(11, 12);
  ctx.lineTo(0, 6);
  ctx.lineTo(-11, 12);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  if (r.state === 'chase') {
    ctx.fillStyle = '#ff8a7a';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('RAIDER', r.x, r.y - 26);
  }
}

// --- the ship ---

function drawShipTrail(ctx, ship) {
  if (ship.trail.length < 2) return;
  for (let i = 1; i < ship.trail.length; i++) {
    const p = ship.trail[i];
    ctx.strokeStyle = `rgba(120, 200, 255, ${p.life * 0.35})`;
    ctx.lineWidth = 3 * p.life;
    ctx.beginPath();
    ctx.moveTo(ship.trail[i - 1].x, ship.trail[i - 1].y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
  }
}

function drawShip(ctx, ship) {
  ctx.save();
  ctx.translate(ship.x, ship.y);
  // Engine flame.
  if (ship.flame > 0.05) {
    const len = 26 * ship.flame + Math.random() * 8;
    const flame = ctx.createLinearGradient(0, 10, 0, 10 + len);
    flame.addColorStop(0, 'rgba(255, 220, 120, 0.95)');
    flame.addColorStop(0.5, 'rgba(255, 140, 60, 0.7)');
    flame.addColorStop(1, 'rgba(255, 80, 40, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-6, 10);
    ctx.lineTo(0, 10 + len);
    ctx.lineTo(6, 10);
    ctx.closePath();
    ctx.fill();
  }
  ctx.rotate(ship.heading);
  // Hull: a swept survey ship, white with a teal stripe.
  ctx.fillStyle = '#e8eef7';
  ctx.beginPath();
  ctx.moveTo(0, -17);
  ctx.lineTo(11, 12);
  ctx.lineTo(4, 8);
  ctx.lineTo(-4, 8);
  ctx.lineTo(-11, 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2dd4bf';
  ctx.fillRect(-2.5, -8, 5, 12);
  ctx.fillStyle = '#12324a';
  ctx.beginPath();
  ctx.arc(0, -6, 3.5, 0, TAU);
  ctx.fill();
  ctx.restore();
  // Soft glow under the ship so it reads against dark space.
  const glow = ctx.createRadialGradient(ship.x, ship.y, 2, ship.x, ship.y, 40);
  glow.addColorStop(0, 'rgba(140, 220, 255, 0.18)');
  glow.addColorStop(1, 'rgba(140, 220, 255, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(ship.x, ship.y, 40, 0, TAU);
  ctx.fill();
}

function drawScanRing(ctx, game) {
  const { body, t } = game.scan;
  const frac = t / CONFIG.surveySeconds;
  ctx.strokeStyle = '#7dd3fc';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(body.x, body.y, body.radius + 16 + Math.sin(game.time * 3) * 4, 0, TAU);
  ctx.stroke();
  // Progress arc.
  ctx.strokeStyle = '#7dffa8';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(body.x, body.y, body.radius + 26, -Math.PI / 2, -Math.PI / 2 + frac * TAU);
  ctx.stroke();
  ctx.fillStyle = '#dff3ff';
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`SCANNING ${body.name.toUpperCase()}… ${Math.round(frac * 100)}%`, body.x, body.y - body.radius - 34);
}

function drawCourseLine(ctx, ship) {
  ctx.setLineDash([6, 8]);
  ctx.strokeStyle = 'rgba(125, 211, 252, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(ship.x, ship.y);
  ctx.lineTo(ship.target.x, ship.target.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(125, 211, 252, 0.9)';
  ctx.beginPath();
  ctx.arc(ship.target.x, ship.target.y, 8, 0, TAU);
  ctx.stroke();
}

// --- HUD ---

function panel(ctx, x, y, w, h, alpha = 0.72) {
  ctx.fillStyle = `rgba(8, 14, 28, ${alpha})`;
  ctx.strokeStyle = 'rgba(120, 160, 220, 0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
}

function drawHud(ctx, game, w, h) {
  const ship = game.ship;
  const chartPct = Math.round(chartFraction(game.world) * 100);
  panel(ctx, 12, 10, w - 24, 46);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = '#e8eef7';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText('VELA', 26, 33);
  ctx.fillStyle = '#7dd3fc';
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText('DEEP SURVEY · KESTREL REACH', 78, 34);

  let x = 300;
  const bar = (label, value, max, color, text) => {
    ctx.fillStyle = '#93a4c0';
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText(label, x, 24);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(x, 30, 110, 8);
    ctx.fillStyle = color;
    ctx.fillRect(x, 30, 110 * Math.max(0, Math.min(1, value / max)), 8);
    ctx.fillStyle = '#e8eef7';
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.fillText(text, x + 118, 34);
    x += 215;
  };
  bar('FUEL', ship.fuel, CONFIG.fuelCapacity, ship.fuel < 25 ? '#ff6b5a' : '#f5b942', `${Math.round(ship.fuel)}`);
  bar('HULL', ship.hull, CONFIG.hullMax, ship.hull < 30 ? '#ff6b5a' : '#7dffa8', `${Math.round(ship.hull)}`);

  ctx.fillStyle = '#93a4c0';
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText('CREDITS', x, 24);
  ctx.fillStyle = '#ffd166';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText(`${Math.round(game.credits)} cr`, x, 40);
  x += 110;
  ctx.fillStyle = '#93a4c0';
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText('DATA', x, 24);
  ctx.fillStyle = '#c9a2ff';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText(`${game.dataCarried} ⬆ ${game.dataBanked}`, x, 40);
  x += 120;

  ctx.fillStyle = '#93a4c0';
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText('CHART', x, 24);
  ctx.fillStyle = '#7dffa8';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText(`${chartPct}%`, x, 40);
  x += 70;
  ctx.fillStyle = '#93a4c0';
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText('TIME', x, 24);
  const left = solsLeft(game);
  ctx.fillStyle = left < 2 ? '#ff6b5a' : '#e8eef7';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText(`${left.toFixed(1)} sol`, x, 40);

  // Score, right-aligned.
  ctx.textAlign = 'right';
  ctx.fillStyle = '#93a4c0';
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText('SCORE', w - 26, 24);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.fillText(`${game.score.toLocaleString('en-US')}`, w - 26, 41);
  ctx.textAlign = 'left';

  // Objective line under the bar.
  ctx.fillStyle = 'rgba(230, 238, 255, 0.85)';
  ctx.font = '12px system-ui, sans-serif';
  let objective;
  if (game.phase === 'complete') objective = 'Mission complete — the Kestrel Reach is charted.';
  else if (game.phase === 'failed') objective = game.failReason || 'Mission failed.';
  else if (chartPct >= 100) objective = 'All sites charted — dock at Haven Relay to complete the mission.';
  else objective = `Chart the Reach: ${game.discoveries}/10 sites surveyed. E scans a world in range.`;
  ctx.fillText(objective, 26, 72);

  // Scan prompt, bottom centre.
  if (game.nearest && !game.nearest.body.surveyed && !game.scan) {
    const b = game.nearest.body;
    const msg = `Press E to scan ${b.name} — ${b.kind} · worth ${b.value} data`;
    ctx.font = '600 14px system-ui, sans-serif';
    const tw = ctx.measureText(msg).width;
    panel(ctx, w / 2 - tw / 2 - 16, h - 84, tw + 32, 34, 0.8);
    ctx.fillStyle = '#dff3ff';
    ctx.textAlign = 'center';
    ctx.fillText(msg, w / 2, h - 66);
    ctx.textAlign = 'left';
  }
  if (game.ship.fuel <= 0) {
    const msg = 'FUEL DRY — press R for the rescue tug (−150 cr, −½ sol) or drift to the relay';
    ctx.font = '600 13px system-ui, sans-serif';
    const tw = ctx.measureText(msg).width;
    panel(ctx, w / 2 - tw / 2 - 16, h - 124, tw + 32, 30, 0.8);
    ctx.fillStyle = '#ffb4a8';
    ctx.textAlign = 'center';
    ctx.fillText(msg, w / 2, h - 108);
    ctx.textAlign = 'left';
  }
  // Speed readout, bottom right.
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(200, 214, 240, 0.8)';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(`${Math.round(shipSpeed(ship))} m/s${ship.boosting ? ' · BOOST' : ''}`, w - 26, h - 18);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

function drawLogPanel(ctx, game, w, h) {
  const entries = recentLog(game.log, 7);
  const panelW = 300;
  const panelH = 34 + entries.length * 22;
  const x = w - panelW - 12;
  const y = 66;
  panel(ctx, x, y, panelW, Math.max(panelH, 60));
  ctx.fillStyle = '#7dd3fc';
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SURVEY LOG', x + 12, y + 21);
  ctx.fillStyle = '#93a4c0';
  ctx.font = '10px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(missionStatus(game), x + panelW - 12, y + 21);
  ctx.textAlign = 'left';
  const colors = { info: '#c7d2e8', discovery: '#7dffa8', warning: '#ffd166', sale: '#ffd166', danger: '#ff8a7a' };
  entries.forEach((e, i) => {
    const ey = y + 44 + i * 22;
    ctx.fillStyle = colors[e.kind] || '#c7d2e8';
    ctx.font = '12px system-ui, sans-serif';
    const label = `S${e.sol} `;
    ctx.fillText(label, x + 12, ey);
    const tw = ctx.measureText(label).width;
    ctx.fillStyle = '#dbe4f5';
    let text = e.text;
    const maxW = panelW - 24 - tw;
    while (ctx.measureText(text).width > maxW && text.length > 4) text = text.slice(0, -4) + '…';
    ctx.fillText(text, x + 12 + tw, ey);
  });
  if (entries.length === 0) {
    ctx.fillStyle = '#93a4c0';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText('Nothing found yet. Fly out and scan.', x + 12, y + 44);
  }
}

function drawMinimap(ctx, game, w, h) {
  const size = 150;
  const x = 12;
  const y = h - size - 12;
  const scale = size / CONFIG.worldSize;
  panel(ctx, x - 6, y - 22, size + 12, size + 28, 0.66);
  ctx.fillStyle = '#7dd3fc';
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.fillText('KESTREL REACH', x, y - 8);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, size, size);
  ctx.clip();
  ctx.fillStyle = 'rgba(10, 16, 32, 0.9)';
  ctx.fillRect(x, y, size, size);
  // Star.
  ctx.fillStyle = '#ffb347';
  ctx.beginPath();
  ctx.arc(x + game.world.cx * scale, y + game.world.cy * scale, 5, 0, TAU);
  ctx.fill();
  // Planets.
  for (const p of game.world.planets) {
    ctx.fillStyle = p.surveyed ? '#7dffa8' : p.color;
    ctx.beginPath();
    ctx.arc(x + p.x * scale, y + p.y * scale, p.surveyed ? 3.5 : 3, 0, TAU);
    ctx.fill();
  }
  // Anomalies.
  for (const a of game.world.anomalies) {
    ctx.fillStyle = a.surveyed ? '#7dffa8' : '#c9a2ff';
    ctx.fillRect(x + a.x * scale - 2.5, y + a.y * scale - 2.5, 5, 5);
  }
  // Relay.
  ctx.strokeStyle = '#8fb8ff';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x + game.world.relay.x * scale - 3, y + game.world.relay.y * scale - 3, 6, 6);
  // Ship.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x + game.ship.x * scale, y + game.ship.y * scale, 3.5, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.beginPath();
  ctx.arc(x + game.ship.x * scale, y + game.ship.y * scale, 6, 0, TAU);
  ctx.stroke();
  ctx.restore();
  // Viewport box.
  ctx.strokeStyle = 'rgba(125, 211, 252, 0.35)';
  ctx.strokeRect(x, y, size, size);
}

function drawBanner(ctx, game, w, h) {
  const b = game.banner;
  const fadeIn = Math.min(1, b.t / 0.3);
  const fadeOut = Math.min(1, (b.ttl - b.t) / 0.5);
  const alpha = Math.max(0, Math.min(fadeIn, fadeOut));
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 34px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(125, 211, 252, 0.8)';
  ctx.shadowBlur = 18;
  ctx.fillText(b.title, w / 2, h * 0.24);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#c7d2e8';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText(b.sub, w / 2, h * 0.24 + 28);
  ctx.restore();
  ctx.textAlign = 'left';
}

function drawFlareWarning(ctx, game, w, h) {
  const active = game.flare.active;
  const msg = active
    ? '⚠ SOLAR FLARE — get clear of Kestrel!'
    : '⚠ Solar flare building — keep clear of the inner system';
  ctx.font = '700 14px system-ui, sans-serif';
  const tw = ctx.measureText(msg).width;
  panel(ctx, w / 2 - tw / 2 - 16, 66, tw + 32, 32, 0.85);
  ctx.fillStyle = active ? '#ff8a7a' : '#ffd166';
  ctx.textAlign = 'center';
  ctx.fillText(msg, w / 2, 87);
  ctx.textAlign = 'left';
}

// --- screens ---

function drawTitleScreen(ctx, game, w, h) {
  // Dim the vista behind the title.
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, 'rgba(5, 7, 15, 0.25)');
  g.addColorStop(0.6, 'rgba(5, 7, 15, 0.55)');
  g.addColorStop(1, 'rgba(5, 7, 15, 0.85)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#7dd3fc';
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillText('M A K E . F U N   ·   S P A C E   E X P L O R A T I O N', w / 2, h * 0.2);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 92px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(125, 211, 252, 0.9)';
  ctx.shadowBlur = 30;
  ctx.fillText('VELA', w / 2, h * 0.2 + 96);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#dbe4f5';
  ctx.font = '600 22px system-ui, sans-serif';
  ctx.fillText('Deep Survey of the Kestrel Reach', w / 2, h * 0.2 + 136);
  ctx.fillStyle = '#93a4c0';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('Chart seven planets and three anomalies. Mind your fuel, mind the flares,', w / 2, h * 0.2 + 168);
  ctx.fillText('and bring the data home to Haven Relay before the window closes.', w / 2, h * 0.2 + 190);

  // Controls card.
  const cardW = 560;
  const cardX = w / 2 - cardW / 2;
  const cardY = h * 0.2 + 220;
  panel(ctx, cardX, cardY, cardW, 118, 0.8);
  ctx.fillStyle = '#e8eef7';
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.textAlign = 'left';
  const rows = [
    ['WASD / Arrows', 'thrust'],
    ['Shift', 'boost — fast, but thirsty'],
    ['E', 'scan a world in range (hold still)'],
    ['Click', 'set an autopilot course'],
    ['P · H · M', 'pause · help · mute'],
  ];
  rows.forEach((r, i) => {
    const y = cardY + 26 + i * 18;
    ctx.fillStyle = '#7dd3fc';
    ctx.fillText(r[0], cardX + 24, y);
    ctx.fillStyle = '#c7d2e8';
    ctx.fillText(r[1], cardX + 190, y);
  });

  ctx.textAlign = 'center';
  const pulse = 0.65 + 0.35 * Math.sin(game.time * 3);
  ctx.fillStyle = `rgba(255, 255, 255, ${pulse})`;
  ctx.font = '700 18px system-ui, sans-serif';
  ctx.fillText('Press any key or click to launch', w / 2, cardY + 158);
  ctx.fillStyle = '#93a4c0';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('12 sols on the clock · 10 sites to chart · 1 ship · no second chances', w / 2, cardY + 184);
  ctx.textAlign = 'left';
}

function drawPaused(ctx, w, h) {
  ctx.fillStyle = 'rgba(5, 7, 15, 0.6)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 40px system-ui, sans-serif';
  ctx.fillText('PAUSED', w / 2, h / 2 - 8);
  ctx.fillStyle = '#c7d2e8';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('Press P to keep flying', w / 2, h / 2 + 24);
  ctx.textAlign = 'left';
}

function drawHelp(ctx, w, h) {
  const cardW = 520;
  const cardH = 300;
  const x = w / 2 - cardW / 2;
  const y = h / 2 - cardH / 2;
  panel(ctx, x, y, cardW, cardH, 0.94);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 18px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('How to survey the Reach', x + 24, y + 36);
  const lines = [
    'Fly to a planet or anomaly and press E to scan it.',
    'Hold still and stay close until the scan ring closes.',
    'Surveyed data is worth credits only once sold at Haven Relay.',
    'Fuel burns on thrust and four times faster on boost.',
    'Skim Kestrel to scoop free fuel — flares burn near the star.',
    'Asteroids and raiders cost hull. The relay repairs and refuels.',
    'Out of fuel? Press R for the rescue tug (−150 cr, −½ sol).',
    'Chart all 10 sites, then dock at the relay to finish.',
  ];
  ctx.fillStyle = '#c7d2e8';
  ctx.font = '13px system-ui, sans-serif';
  lines.forEach((l, i) => ctx.fillText('·  ' + l, x + 24, y + 66 + i * 24));
  ctx.fillStyle = '#7dd3fc';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillText('Press H to close', x + 24, y + cardH - 20);
}

function drawEndScreen(ctx, game, w, h) {
  const s = game.endStats;
  if (!s) return;
  ctx.fillStyle = 'rgba(5, 7, 15, 0.62)';
  ctx.fillRect(0, 0, w, h);
  const cardW = 560;
  const cardH = 380;
  const x = w / 2 - cardW / 2;
  const y = h / 2 - cardH / 2;
  panel(ctx, x, y, cardW, cardH, 0.95);
  ctx.textAlign = 'center';
  ctx.fillStyle = s.won ? '#7dffa8' : '#ff8a7a';
  ctx.font = '800 34px system-ui, sans-serif';
  ctx.fillText(s.won ? 'MISSION COMPLETE' : 'MISSION FAILED', w / 2, y + 58);
  if (!s.won && game.failReason) {
    ctx.fillStyle = '#c7d2e8';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText(game.failReason, w / 2, y + 86);
  } else if (s.won) {
    ctx.fillStyle = '#c7d2e8';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText('The Kestrel Reach is charted. Vela comes home.', w / 2, y + 86);
  }
  const rows = [
    ['Final score', s.score.toLocaleString('en-US')],
    ['System charted', `${s.chartPct}%`],
    ['Discoveries', `${s.discoveries} / 10`],
    ['Data banked', `${s.dataBanked}`],
    ['Credits', `${s.credits} cr`],
    ['Time to spare', `${s.solsLeft} sols`],
    ['Completion bonus', s.bonus > 0 ? `+${s.bonus.toLocaleString('en-US')}` : '—'],
  ];
  ctx.textAlign = 'left';
  rows.forEach((r, i) => {
    const ry = y + 122 + i * 30;
    ctx.fillStyle = '#93a4c0';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText(r[0], x + 48, ry);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(r[1], x + cardW - 48, ry);
    ctx.textAlign = 'left';
  });
  ctx.textAlign = 'center';
  const pulse = 0.65 + 0.35 * Math.sin(game.time * 3);
  ctx.fillStyle = `rgba(255, 255, 255, ${pulse})`;
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText('Press R to fly again', w / 2, y + cardH - 22);
  ctx.textAlign = 'left';
}

// --- colour helpers ---

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function lighten(hex, amount) {
  const [r, g, b] = hexToRgb(hex);
  return `rgb(${Math.min(255, r + amount)}, ${Math.min(255, g + amount)}, ${Math.min(255, b + amount)})`;
}

function darken(hex, amount) {
  const [r, g, b] = hexToRgb(hex);
  return `rgb(${Math.max(0, r - amount)}, ${Math.max(0, g - amount)}, ${Math.max(0, b - amount)})`;
}
