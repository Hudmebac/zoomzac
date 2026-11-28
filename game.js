'use strict';

/* ============================================================
   ZoomZac — slot-car racing.
   You are locked to your lane: the only skill is how much
   speed you carry into each corner without spinning off.
   ============================================================ */

/* ---------------- canvas ---------------- */
const W = 960;
const H = 600;
const DPR = 2;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = W * DPR;
canvas.height = H * DPR;
ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

const TAU = Math.PI * 2;
const CX = 480;
const CY = 300;
const HALF = 56;            // half width of the track surface
const LANES = [-20, 0, 20];
const CAR_SCALE = 1.22;

const V_MAX = 340;          // flat-out speed on a straight
const ACCEL = 300;          // px/s^2 on the throttle
const BRAKE = 660;          // px/s^2 on the brake
const DRAG = 110;           // px/s^2 when coasting
const GRIP = 240;           // lateral grip budget -> corner speed = sqrt(GRIP / curvature)

/* the HUD pretends the car brakes more gently than it can, so the bar turns red
   before the corner instead of at the last moment. The closer this sits to
   BRAKE the later the bar asks for the brakes, so keep it within reach. */
const GAUGE_WINDOW = 500;
const GAUGE_DECEL = 300;
const SPIN_OVER = 1.75;     // how far over the grip limit before the tyres let go
const SPIN_GRACE = 0.6;     // seconds you get to put it right before they do
const CORNER_SCRUB = 460;   // px/s^2 a corner scrubs off when you arrive too hot

/* ---------------- content ---------------- */
const RACERS = [
  { name: 'Zac',     species: 'Cheetah',   emoji: '🐆', color: '#ffb020' },
  { name: 'Dash',    species: 'Fox',       emoji: '🦊', color: '#ff7a3d' },
  { name: 'Turbo',   species: 'Turtle',    emoji: '🐢', color: '#2ecc71' },
  { name: 'Rocket',  species: 'Rabbit',    emoji: '🐰', color: '#a86bff' },
  { name: 'Luna',    species: 'Lightning', emoji: '⚡', color: '#00c2ff' },
  { name: 'Max',     species: 'Velocity',  emoji: '🏎️', color: '#ff2ea6' },
  { name: 'Captain', species: 'Zoom',      emoji: '🚀', color: '#ff4d6d' },
  { name: 'Dexter',  species: 'Dino',      emoji: '🦖', color: '#7bd137' },
];

const THEMES = {
  dino: {
    sky: ['#ddf8c6', '#a6e487'], lane: '#f8f4e6', rim: '#3fb950',
    dash: '#cfc9b4', props: ['🌴', '🌿', '🦴', '🥚', '🌵', '🍃'],
  },
  space: {
    sky: ['#3a2b6e', '#150f33'], lane: '#e8e5f8', rim: '#7b61ff',
    dash: '#a99ee0', props: ['⭐', '🪐', '☄️', '🛸', '🌟', '🌙'],
  },
  pirate: {
    sky: ['#bfe6f7', '#7fc4e8'], lane: '#f3e7cf', rim: '#c98a3c',
    dash: '#c0a97f', props: ['🏴‍☠️', '⚓', '🦜', '🗺️', '💰', '🐚'],
  },
  jungle: {
    sky: ['#cdf2ab', '#5fbf5a'], lane: '#efe9d6', rim: '#2f8f4e',
    dash: '#bfae8c', props: ['🌴', '🐒', '🦜', '🍌', '🌺', '🐍'],
  },
  sea: {
    sky: ['#a7e8ff', '#2f8fd6'], lane: '#e8fbff', rim: '#1aa3c9',
    dash: '#9fd6e6', props: ['🐠', '🐙', '🫧', '🐚', '🦑', '🌊'],
  },
};

/* ---------------- state ---------------- */
const state = {
  screen: 'title',
  racerIndex: 0,
  trackIndex: 0,
  soundOn: true,
  laps: 3,
};

let race = null;

/* ---------------- track pieces ----------------
   A circuit is a chain of real slot-car pieces: straights and fixed-radius
   curves clicked nose to tail, the way a box of Scalextric goes together. */
const PIECE_STEP = 4;

function straight(len) { return { len, turn: 0 }; }
function curve(radius, deg) { return { len: 0, radius, turn: (deg * Math.PI) / 180 }; }

function tracePieces(pieces) {
  const pts = [[0, 0]];
  let x = 0, y = 0, a = 0;
  for (const p of pieces) {
    if (p.radius) {
      const sign = Math.sign(p.turn) || 1;
      const cx = x + Math.cos(a + (sign * Math.PI) / 2) * p.radius;
      const cy = y + Math.sin(a + (sign * Math.PI) / 2) * p.radius;
      const n = Math.max(8, Math.ceil((Math.abs(p.turn) * p.radius) / PIECE_STEP));
      const t0 = Math.atan2(y - cy, x - cx);
      for (let i = 1; i <= n; i++) {
        const t = t0 + (p.turn * i) / n;
        pts.push([cx + Math.cos(t) * p.radius, cy + Math.sin(t) * p.radius]);
      }
      x = cx + Math.cos(t0 + p.turn) * p.radius;
      y = cy + Math.sin(t0 + p.turn) * p.radius;
      a += p.turn;
    } else {
      if (p.len < 0.5) continue;
      const n = Math.max(2, Math.ceil(p.len / PIECE_STEP));
      for (let i = 1; i <= n; i++) {
        pts.push([x + (Math.cos(a) * p.len * i) / n, y + (Math.sin(a) * p.len * i) / n]);
      }
      x += Math.cos(a) * p.len;
      y += Math.sin(a) * p.len;
    }
  }
  // the loop ends back at the start: drop the duplicate point
  if (Math.hypot(pts[pts.length - 1][0], pts[pts.length - 1][1]) < 1.5) pts.pop();
  return pts;
}

/* A circuit is a closed polygon with its corners rounded off into fixed-radius
   curves: the polygon guarantees the loop meets itself, the radii decide how
   tight each piece of track is. Tangents are matched, so it drives smooth. */
function roundedPolygon(verts, radii) {
  const n = verts.length;
  const turns = [];
  const tans = [];
  let total = 0;

  for (let i = 0; i < n; i++) {
    const p = verts[(i - 1 + n) % n];
    const c = verts[i];
    const q = verts[(i + 1) % n];
    const inAng = Math.atan2(c[1] - p[1], c[0] - p[0]);
    const outAng = Math.atan2(q[1] - c[1], q[0] - c[0]);
    let d = outAng - inAng;
    while (d > Math.PI) d -= TAU;
    while (d < -Math.PI) d += TAU;
    turns.push(d);
    tans.push(Math.abs(radii[i] * Math.tan(d / 2)));
    total += d;
  }
  if (Math.abs(Math.abs(total) - TAU) > 1e-6) console.warn('layout is not a closed loop');

  const pieces = [];
  for (let i = 0; i < n; i++) {
    const from = verts[i];
    const to = verts[(i + 1) % n];
    const edge = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const next = (i + 1) % n;
    const len = edge - tans[i] - tans[next];
    if (len < 0) console.warn('track piece too short:', len.toFixed(1));
    pieces.push(straight(Math.max(0, len)));
    pieces.push(curve(radii[next], (turns[next] * 180) / Math.PI));
  }
  return pieces;
}

/* scale the finished loop to fill the canvas, band included */
function fitLoop(pts) {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const [x, y] of pts) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const pad = HALF + 34;
  const scale = Math.min((W - pad * 2) / (maxX - minX), (H - pad * 2) / (maxY - minY), 1.35);
  const ox = CX - ((minX + maxX) / 2) * scale;
  const oy = CY - ((minY + maxY) / 2) * scale;
  return pts.map(([x, y]) => [x * scale + ox, y * scale + oy]);
}

const TRACKS = [
  {
    id: 'speedway', name: 'Speedway Oval', pack: 'Dinosaur Pack', theme: 'dino',
    blurb: 'Long straights, wide sweeps',
    shape: () => roundedPolygon([[0, 0], [700, 0], [700, 380], [0, 380]], [190, 190, 190, 190]),
  },
  {
    id: 'roundabout', name: 'Roundabout', pack: 'Space Pack', theme: 'space',
    blurb: 'Five corners, two long straights',
    shape: () => roundedPolygon(
      [[0, 0], [740, 0], [860, 210], [740, 420], [0, 420]],
      [130, 110, 110, 110, 130]
    ),
  },
  {
    id: 'paperclip', name: 'Paperclip Park', pack: 'Pirate Pack', theme: 'pirate',
    blurb: 'Big straights, four tight corners',
    shape: () => roundedPolygon([[0, 0], [760, 0], [760, 300], [0, 300]], [96, 96, 96, 96]),
  },
  {
    id: 'twinbend', name: 'Twin Bend', pack: 'Jungle Pack', theme: 'jungle',
    blurb: 'An L of six tight corners',
    shape: () => roundedPolygon(
      [[0, 0], [820, 0], [820, 450], [590, 450], [590, 230], [0, 230]],
      [95, 95, 95, 95, 95, 95]
    ),
  },
  {
    id: 'lagoon', name: 'Lagoon Loop', pack: 'Underwater Pack', theme: 'sea',
    blurb: 'Two tight bends, four fast ones',
    shape: () => roundedPolygon(
      [[-240, 0], [240, 0], [540, 260], [240, 520], [-240, 520], [-540, 260]],
      [200, 230, 105, 200, 230, 105]
    ),
  },
];

/* ---------------- geometry ---------------- */
function limitFor(kappa) {
  return Math.min(V_MAX, Math.sqrt(GRIP / Math.max(Math.abs(kappa), 1e-4)));
}

function buildTrack(def) {
  const dense = fitLoop(tracePieces(def.shape()));
  const n = dense.length;

  const cum = [0];
  let total = 0;
  for (let i = 1; i <= n; i++) {
    const a = dense[i - 1];
    const b = dense[i % n];
    total += Math.hypot(b[0] - a[0], b[1] - a[1]);
    cum.push(total);
  }

  const count = Math.max(120, Math.round(total / 3));
  const step = total / count;
  const xs = new Float32Array(count);
  const ys = new Float32Array(count);
  const ang = new Float32Array(count);

  let j = 0;
  for (let i = 0; i < count; i++) {
    const target = i * step;
    while (j < n - 1 && cum[j + 1] < target) j++;
    const seg = cum[j + 1] - cum[j] || 1;
    const t = (target - cum[j]) / seg;
    const a = dense[j];
    const b = dense[(j + 1) % n];
    xs[i] = a[0] + (b[0] - a[0]) * t;
    ys[i] = a[1] + (b[1] - a[1]) * t;
  }

  for (let i = 0; i < count; i++) {
    const p = (i - 1 + count) % count;
    const q = (i + 1) % count;
    ang[i] = Math.atan2(ys[q] - ys[p], xs[q] - xs[p]);
  }

  const raw = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const p = (i - 1 + count) % count;
    const q = (i + 1) % count;
    let d = ang[q] - ang[p];
    while (d > Math.PI) d -= TAU;
    while (d < -Math.PI) d += TAU;
    raw[i] = d / (2 * step);
  }

  // smooth the corners so the grip limit does not flicker sample to sample
  const kappa = new Float32Array(count);
  const R = 6;
  for (let i = 0; i < count; i++) {
    let sum = 0;
    for (let o = -R; o <= R; o++) sum += raw[(i + o + count) % count];
    kappa[i] = sum / (2 * R + 1);
  }

  // start/finish always sits in the middle of the longest straight, so the grid lines up
  let bestStart = 0, bestLen = 0, run = 0, runStart = 0;
  for (let i = 0; i < count * 2 && run <= count; i++) {
    if (Math.abs(kappa[i % count]) < 0.0018) {
      if (run === 0) runStart = i;
      run++;
      if (run > bestLen) { bestLen = run; bestStart = runStart; }
    } else {
      run = 0;
    }
  }
  const rot = bestLen > 30 ? (bestStart + Math.floor(Math.min(bestLen, count) / 2)) % count : 0;
  if (rot) {
    for (const arr of [xs, ys, ang, kappa]) {
      const copy = arr.slice();
      for (let i = 0; i < arr.length; i++) arr[i] = copy[(i + rot) % arr.length];
    }
  }

  const path = new Path2D();
  path.moveTo(xs[0], ys[0]);
  for (let i = 1; i < count; i++) path.lineTo(xs[i], ys[i]);
  path.closePath();

  const tr = {
    id: def.id,
    name: def.name,
    pack: def.pack,
    blurb: def.blurb,
    theme: THEMES[def.theme],
    xs, ys, ang, kappa, count, step, L: total, path,
  };
  tr.props = makeProps(tr);
  tr.warnings = findWarnings(tr);
  tr.svg = trackSvg(tr);
  return tr;
}

function indexAt(tr, s) {
  return Math.floor((((s % tr.L) + tr.L) % tr.L) / tr.step) % tr.count;
}

function curvatureAt(tr, s) {
  return tr.kappa[indexAt(tr, s)];
}

function trackAt(tr, s) {
  const i = indexAt(tr, s);
  return { x: tr.xs[i], y: tr.ys[i], ang: tr.ang[i] };
}

/* fastest you can be going now and still slow down for the next corner:
   with braking distance included, a straight can be taken flat out */
function safeSpeed(tr, s, window, decel) {
  const brake = decel || BRAKE;
  let best = V_MAX;
  for (let d = 0; d <= window; d += tr.step * 6) {
    const lim = limitFor(curvatureAt(tr, s + d));
    const allowed = Math.sqrt(lim * lim + 2 * brake * d);
    if (allowed < best) best = allowed;
  }
  return best;
}

function makeProps(tr) {
  const list = [];
  const props = tr.theme.props;
  let tries = 0;
  while (list.length < 26 && tries < 600) {
    tries++;
    const x = 40 + Math.random() * (W - 80);
    const y = 28 + Math.random() * (H - 56);
    let clear = true;
    for (let i = 0; i < tr.count; i += 8) {
      const dx = x - tr.xs[i];
      const dy = y - tr.ys[i];
      if (dx * dx + dy * dy < 92 * 92) { clear = false; break; }
    }
    if (!clear) continue;
    list.push({
      x, y,
      ch: props[Math.floor(Math.random() * props.length)],
      size: 18 + Math.random() * 14,
      rot: (Math.random() - 0.5) * 0.7,
    });
  }
  return list;
}

/* brake boards before the tight corners */
function findWarnings(tr) {
  const slow = V_MAX * 0.74;
  const spots = [];
  for (let i = 0; i < tr.count; i++) {
    if (limitFor(tr.kappa[i]) > slow) continue;
    const s = i * tr.step;
    const last = spots[spots.length - 1];
    if (last !== undefined && s - last < 300) continue;
    spots.push(s);
  }
  return spots.map((s) => {
    const at = trackAt(tr, s - 90);
    const off = -Math.sign(curvatureAt(tr, s) || 1) * (HALF + 24);
    return {
      x: at.x + Math.cos(at.ang + Math.PI / 2) * off,
      y: at.y + Math.sin(at.ang + Math.PI / 2) * off,
    };
  });
}

/* small outline for the track card */
function trackSvg(tr) {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (let i = 0; i < tr.count; i++) {
    if (tr.xs[i] < minX) minX = tr.xs[i];
    if (tr.xs[i] > maxX) maxX = tr.xs[i];
    if (tr.ys[i] < minY) minY = tr.ys[i];
    if (tr.ys[i] > maxY) maxY = tr.ys[i];
  }
  const pad = 9;
  const boxW = 132 - pad * 2;
  const boxH = 68 - pad * 2;
  const scale = Math.min(boxW / (maxX - minX), boxH / (maxY - minY));
  const offX = pad + (boxW - (maxX - minX) * scale) / 2;
  const offY = pad + (boxH - (maxY - minY) * scale) / 2;

  let d = '';
  for (let i = 0; i < tr.count; i += 8) {
    const x = (offX + (tr.xs[i] - minX) * scale).toFixed(1);
    const y = (offY + (tr.ys[i] - minY) * scale).toFixed(1);
    d += (i === 0 ? 'M' : 'L') + x + ',' + y;
  }
  return '<svg viewBox="0 0 132 68" class="track-shape" aria-hidden="true">' +
    '<path d="' + d + 'Z" fill="none" stroke="' + tr.theme.rim + '" stroke-width="6" ' +
    'stroke-linejoin="round" stroke-linecap="round" opacity="0.85"/>' +
    '<circle cx="' + (offX + (tr.xs[0] - minX) * scale).toFixed(1) + '" cy="' +
    (offY + (tr.ys[0] - minY) * scale).toFixed(1) + '" r="3.4" fill="#151a30"/></svg>';
}

const BUILT = TRACKS.map(buildTrack);

/* ---------------- drawing helpers ---------------- */
function pathRound(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bigText(text, x, y, size, fill) {
  ctx.save();
  ctx.font = `900 ${size}px "Baloo 2", "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = size * 0.16;
  ctx.strokeStyle = '#151a30';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
  ctx.restore();
}

const BG_DOTS = Array.from({ length: 34 }, () => ({
  x: Math.random() * W,
  y: Math.random() * H,
  r: 1 + Math.random() * 3,
}));

/* ---------------- sound ---------------- */
const Sound = {
  ctx: null,
  lastScreech: 0,
  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try { this.ctx = new AC(); } catch (e) { return null; }
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  },
  /* only ever plays once a gesture has created the context, so a race never
     pokes the audio device on its own */
  tone(freq, dur, type, vol, slideTo, delay) {
    if (!state.soundOn) return;
    const ac = this.ctx;
    if (!ac || ac.state !== 'running') return;
    const t0 = ac.currentTime + (delay || 0);
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol || 0.16, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  },
  click() { this.ensure(); this.tone(720, 0.06, 'triangle', 0.09); },
  beep(freq, dur) { this.tone(freq || 520, dur || 0.12, 'square', 0.1); },
  screech() {
    if (performance.now() - this.lastScreech < 260) return;
    this.lastScreech = performance.now();
    this.tone(1150, 0.16, 'sawtooth', 0.05, 620);
  },
  spinOut() {
    this.tone(240, 0.3, 'square', 0.11, 90);
    this.tone(150, 0.35, 'triangle', 0.09, 70, 0.07);
  },
  win() {
    [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.24, 'triangle', 0.15, null, i * 0.13));
  },
};

/* ---------------- input ---------------- */
const input = { gas: false, brake: false };

function setPedal(kind, on) {
  if (state.screen !== 'race' || !race || race.paused) {
    input[kind] = false;
    return;
  }
  input[kind] = on;
  if (on) Sound.ensure();
}

document.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  const gas = e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW';
  const brake = e.code === 'ArrowDown' || e.code === 'KeyS';
  if (gas) setPedal('gas', true);
  if (brake) setPedal('brake', true);
  if ((gas || brake) && state.screen === 'race') e.preventDefault();
  if (e.code === 'Escape' || e.code === 'KeyP') togglePause();
});

document.addEventListener('keyup', (e) => {
  if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') setPedal('gas', false);
  if (e.code === 'ArrowDown' || e.code === 'KeyS') setPedal('brake', false);
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden && state.screen === 'race' && race && !race.paused && race.phase !== 'finished') {
    togglePause();
  }
});

/* ---------------- race setup ---------------- */
function makeCar(racer, lane, dist, isPlayer, skill) {
  return {
    racer,
    lane,
    dist,
    v: 0,
    isPlayer,
    skill: skill || 1,
    spin: 0,
    spinAngle: 0,
    spins: 0,
    slip: 0,
    over: 0,
    skidding: false,
    lap: 0,
    laps: [],
    lastLapAt: 0,
    finishedAt: 0,
    place: 0,
  };
}

function pickRivals() {
  const pool = RACERS.filter((_, i) => i !== state.racerIndex);
  const first = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
  return [first, pool[Math.floor(Math.random() * pool.length)]];
}

function startRace() {
  const track = BUILT[state.trackIndex];
  const [rivalA, rivalB] = pickRivals();

  const cars = [
    makeCar(RACERS[state.racerIndex], 1, 0, true, 1),
    makeCar(rivalA, 0, -46, false, 0.87),
    makeCar(rivalB, 2, -92, false, 0.93),
  ];

  race = {
    track,
    phase: 'countdown',
    countdown: 3,
    time: 0,
    paused: false,
    shake: 0,
    goFlash: 0,
    finishTimer: 0,
    oops: 0,
    finalLap: 0,
    cars,
    player: cars[0],
    particles: [],
    marks: [],
  };

  input.gas = false;
  input.brake = false;
  document.getElementById('pause-overlay').hidden = true;

  updateHud();
  render();
}

/* ---------------- driving ---------------- */
function rubberBand(car) {
  const gap = race.player.dist - car.dist;
  return 1 + Math.max(-0.05, Math.min(0.07, gap / 6000));
}

function updateCar(car, dt) {
  const tr = race.track;
  const kNow = curvatureAt(tr, car.dist + 6);
  const limitNow = limitFor(kNow);

  if (car.spin > 0) {
    car.spin -= dt;
    car.spinAngle += dt * 8;
    // a spin costs a moment of time, not the whole race: the car keeps rolling
    car.v = Math.max(limitNow * 0.55, car.v - 240 * dt);
    car.over = 0;
    car.slip = 0;
    car.skidding = false;
  } else {
    if (car.isPlayer) {
      if (input.brake) car.v -= BRAKE * dt;
      else if (input.gas) car.v += ACCEL * dt;
      else car.v -= DRAG * dt;
    } else {
      const target = Math.min(V_MAX, safeSpeed(tr, car.dist, 260) * car.skill) * rubberBand(car);
      if (car.v < target) car.v = Math.min(target, car.v + ACCEL * 0.95 * dt);
      else car.v = Math.max(target, car.v - BRAKE * 0.9 * dt);
    }
    car.v = Math.max(0, Math.min(V_MAX, car.v));

    if (car.v > limitNow) {
      const over = car.v / limitNow;
      car.slip += (-Math.sign(kNow || 1) - car.slip) * Math.min(1, dt * 7);

      if (!car.skidding) {
        car.skidding = true;
        if (car.isPlayer) Sound.screech();
      }
      // arriving a bit hot only scrubs speed: the car has to be well over
      // the limit, and stay there, before the back end steps out
      if (over > SPIN_OVER) car.over += dt;
      else car.over = Math.max(0, car.over - dt * 2);

      if (car.over > SPIN_GRACE) {
        car.spin = 0.55;
        car.spinAngle = 0;
        car.spins++;
        car.over = 0;
        car.v = Math.max(limitNow * 0.55, car.v * 0.7);
        if (car.isPlayer) {
          Sound.spinOut();
          race.shake = 8;
          race.oops = 1.2;
          burst(car.dist, LANES[car.lane] + car.slip * 14, ['#c9c3b2', '#efe9d6', '#8a8574'], 12);
        }
      }

      // scrubbing tyres: lose the corner but stay on the slot
      car.v = Math.max(limitNow * 0.9, car.v - CORNER_SCRUB * dt);
    } else {
      car.over = Math.max(0, car.over - dt * 2);
      car.slip += (0 - car.slip) * Math.min(1, dt * 4);
      car.skidding = false;
    }
  }

  car.dist += car.v * dt;

  if (car.skidding && car.v > 40) {
    const p = trackAt(tr, car.dist);
    const off = LANES[car.lane] + car.slip * 14;
    race.marks.push({
      x: p.x + Math.cos(p.ang + Math.PI / 2) * off,
      y: p.y + Math.sin(p.ang + Math.PI / 2) * off,
      ang: p.ang,
      life: 5,
    });
    if (race.marks.length > 260) race.marks.shift();
    if (Math.random() < 0.25) {
      race.particles.push({
        x: p.x, y: p.y,
        vx: (Math.random() - 0.5) * 60 - Math.cos(p.ang) * 30,
        vy: (Math.random() - 0.5) * 60 - Math.sin(p.ang) * 30,
        life: 0.4, max: 0.4, size: 2 + Math.random() * 3, color: '#d8d2c0',
      });
    }
  }

  const lap = Math.floor(car.dist / tr.L);
  if (lap > car.lap) {
    car.lap = lap;
    if (car.isPlayer) {
      car.laps.push(race.time - car.lastLapAt);
      car.lastLapAt = race.time;
      if (state.laps - lap === 1) race.finalLap = 1.8;
    }
  }
}

function checkFinish() {
  const goal = state.laps * race.track.L;
  for (const car of race.cars) {
    if (!car.finishedAt && car.dist >= goal) {
      car.finishedAt = race.time;
      car.place = 1 + race.cars.filter((c) => c !== car && c.finishedAt).length;
    }
  }
  if (race.phase === 'racing' && race.player.finishedAt) {
    race.phase = 'finished';
    race.finishTimer = 1.4;
    Sound.win();
  }
}

function burst(dist, offset, colors, count) {
  const p = trackAt(race.track, dist);
  const x = p.x + Math.cos(p.ang + Math.PI / 2) * offset;
  const y = p.y + Math.sin(p.ang + Math.PI / 2) * offset;
  for (let i = 0; i < count; i++) {
    const a = Math.random() * TAU;
    const sp = 40 + Math.random() * 120;
    race.particles.push({
      x, y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      life: 0.45 + Math.random() * 0.3,
      max: 0.75,
      size: 2 + Math.random() * 4,
      color: colors[Math.floor(Math.random() * colors.length)],
    });
  }
}

function updateEffects(dt) {
  for (let i = race.particles.length - 1; i >= 0; i--) {
    const p = race.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.93;
    p.vy *= 0.93;
    p.life -= dt;
    if (p.life <= 0) race.particles.splice(i, 1);
  }
  for (let i = race.marks.length - 1; i >= 0; i--) {
    race.marks[i].life -= dt * 0.5;
    if (race.marks[i].life <= 0) race.marks.splice(i, 1);
  }
}

function updateRace(dt) {
  if (!race || race.paused) return;

  if (race.phase === 'countdown') {
    const before = Math.ceil(race.countdown);
    race.countdown = Math.max(0, race.countdown - dt);
    const after = Math.ceil(race.countdown);
    if (after !== before && after > 0) Sound.beep(420 + (3 - after) * 110, 0.1);
    if (race.countdown <= 0) {
      race.phase = 'racing';
      race.goFlash = 0.85;
      Sound.beep(920, 0.22);
    }
    return;
  }

  race.time += dt;
  race.goFlash = Math.max(0, race.goFlash - dt);
  race.oops = Math.max(0, race.oops - dt);
  race.finalLap = Math.max(0, race.finalLap - dt);
  race.shake = Math.max(0, race.shake - dt * 45);

  if (race.phase === 'racing') {
    for (const car of race.cars) updateCar(car, dt);
    checkFinish();
  } else {
    race.finishTimer -= dt;
    if (race.finishTimer <= 0) { showResults(); return; }
  }

  updateEffects(dt);
  updateHud();
}

/* ---------------- rendering ---------------- */
function drawTrack(tr) {
  const theme = tr.theme;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  ctx.save();
  ctx.translate(4, 7);
  ctx.strokeStyle = 'rgba(10,14,30,0.16)';
  ctx.lineWidth = HALF * 2 + 26;
  ctx.stroke(tr.path);
  ctx.restore();

  ctx.strokeStyle = theme.rim;
  ctx.lineWidth = HALF * 2 + 20;
  ctx.stroke(tr.path);

  ctx.strokeStyle = theme.lane;
  ctx.lineWidth = HALF * 2;
  ctx.stroke(tr.path);

  ctx.setLineDash([16, 22]);
  ctx.strokeStyle = theme.dash;
  ctx.lineWidth = 3;
  ctx.stroke(tr.path);
  ctx.setLineDash([]);
  ctx.restore();

  for (let s = 70; s < tr.L; s += 250) {
    const p = trackAt(tr, s);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.ang);
    ctx.globalAlpha = 0.22;
    ctx.strokeStyle = theme.rim;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-6, -9);
    ctx.lineTo(5, 0);
    ctx.lineTo(-6, 9);
    ctx.stroke();
    ctx.restore();
  }
}

function drawStartLine(tr) {
  const p = trackAt(tr, 0);
  const bandW = 15;
  const cells = 8;
  const cellH = (HALF * 2) / cells;

  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.ang);
  for (let i = 0; i < cells; i++) {
    for (let j = 0; j < 2; j++) {
      ctx.fillStyle = (i + j) % 2 === 0 ? '#ffffff' : '#2b2f3a';
      ctx.fillRect(-bandW / 2 + (j * bandW) / 2, -HALF + i * cellH, bandW / 2, cellH);
    }
  }
  ctx.restore();
}

function drawWarning(w) {
  ctx.save();
  ctx.translate(w.x, w.y);
  ctx.beginPath();
  ctx.moveTo(0, -13);
  ctx.lineTo(12, 10);
  ctx.lineTo(-12, 10);
  ctx.closePath();
  ctx.fillStyle = '#ffd23f';
  ctx.fill();
  ctx.strokeStyle = '#151a30';
  ctx.lineWidth = 2.5;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.fillStyle = '#151a30';
  ctx.font = '900 12px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('!', 0, 1);
  ctx.restore();
}

/* start lights, the way a real slot-car grid counts you in */
function drawStartLights(lit, green) {
  const w = 168;
  const h = 60;
  const x = CX - w / 2;
  const y = CY - h / 2;
  ctx.save();
  pathRound(x, y, w, h, 16);
  ctx.fillStyle = 'rgba(16,20,38,0.92)';
  ctx.fill();
  ctx.strokeStyle = '#151a30';
  ctx.lineWidth = 4;
  ctx.stroke();
  for (let i = 0; i < 3; i++) {
    const cx = x + w * (0.2 + i * 0.3);
    ctx.beginPath();
    ctx.arc(cx, CY, 15, 0, TAU);
    const on = green || i < lit;
    ctx.fillStyle = on ? (green ? '#3ddc84' : '#ff3b30') : 'rgba(255,255,255,0.13)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(21,26,48,0.8)';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  ctx.restore();
}

function drawCar(car) {
  const tr = race.track;
  const p = trackAt(tr, car.dist);
  const off = LANES[car.lane] + car.slip * 14;
  const x = p.x + Math.cos(p.ang + Math.PI / 2) * off;
  const y = p.y + Math.sin(p.ang + Math.PI / 2) * off;
  const rot = p.ang + (car.spin > 0 ? car.spinAngle : car.slip * 0.22);
  const c = car.racer;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(CAR_SCALE, CAR_SCALE);

  if (car.isPlayer) {
    ctx.beginPath();
    ctx.ellipse(0, 2, 24, 18, 0, 0, TAU);
    ctx.fillStyle = 'rgba(255,210,63,0.42)';
    ctx.fill();
  }

  ctx.beginPath();
  ctx.ellipse(1, 4, 18, 12, 0, 0, TAU);
  ctx.fillStyle = 'rgba(10,14,30,0.22)';
  ctx.fill();

  ctx.fillStyle = '#20263c';
  [[-13, -13], [7, -13], [-13, 7], [7, 7]].forEach(([wx, wy]) => {
    pathRound(wx, wy, 9, 6, 2.5);
    ctx.fill();
  });

  ctx.fillStyle = c.color;
  pathRound(-17, -11, 34, 22, 9);
  ctx.fill();
  ctx.strokeStyle = 'rgba(10,14,30,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  pathRound(-13, -3, 25, 6, 3);
  ctx.fill();

  ctx.fillStyle = 'rgba(18,28,60,0.45)';
  pathRound(6, -7.5, 6, 15, 2.5);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(-3, -5.4, 3.4, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(-3, 5.4, 3.4, 0, TAU); ctx.fill();
  ctx.fillStyle = '#20263c';
  ctx.beginPath(); ctx.arc(-1.4, -5.4, 1.6, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(-1.4, 5.4, 1.6, 0, TAU); ctx.fill();

  ctx.restore();
}

function render() {
  const r = race;
  if (!r) return;
  const tr = r.track;

  ctx.save();
  if (r.shake > 0.4) {
    ctx.translate((Math.random() - 0.5) * r.shake, (Math.random() - 0.5) * r.shake);
  }

  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, tr.theme.sky[0]);
  bg.addColorStop(1, tr.theme.sky[1]);
  ctx.fillStyle = bg;
  ctx.fillRect(-24, -24, W + 48, H + 48);

  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  for (const dot of BG_DOTS) {
    ctx.beginPath();
    ctx.arc(dot.x, dot.y, dot.r, 0, TAU);
    ctx.fill();
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const prop of tr.props) {
    ctx.save();
    ctx.translate(prop.x, prop.y);
    ctx.rotate(prop.rot);
    ctx.globalAlpha = 0.96;
    ctx.font = `${prop.size}px "Segoe UI Emoji", system-ui, sans-serif`;
    ctx.fillText(prop.ch, 0, 0);
    ctx.restore();
  }

  drawTrack(tr);
  drawStartLine(tr);
  for (const w of tr.warnings) drawWarning(w);

  ctx.lineCap = 'round';
  for (const mark of r.marks) {
    ctx.globalAlpha = Math.min(0.35, mark.life * 0.16);
    ctx.strokeStyle = '#2b2f3a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(mark.x - Math.cos(mark.ang) * 4, mark.y - Math.sin(mark.ang) * 4);
    ctx.lineTo(mark.x + Math.cos(mark.ang) * 4, mark.y + Math.sin(mark.ang) * 4);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  for (const car of r.cars) if (!car.isPlayer) drawCar(car);
  drawCar(r.player);

  for (const p of r.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  if (r.phase === 'countdown') {
    drawStartLights(Math.max(0, Math.min(3, 4 - Math.ceil(r.countdown))), false);
  } else if (r.goFlash > 0) {
    drawStartLights(3, true);
    ctx.save();
    ctx.globalAlpha = Math.min(1, r.goFlash * 1.6);
    bigText('GO!', CX, CY + 116, 82, '#3ddc84');
    ctx.restore();
  }

  if (r.finalLap > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, r.finalLap * 1.5);
    bigText('FINAL LAP', CX, CY, 58, '#ffd23f');
    ctx.restore();
  }

  if (r.oops > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, r.oops);
    bigText('OOPS!', CX, 150, 86, '#ff8a3d');
    ctx.restore();
  }

  if (r.finishTimer > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, r.finishTimer);
    bigText('FINISH!', CX, CY, 96, '#ffd23f');
    ctx.restore();
  }

  ctx.restore();
}

/* ---------------- hud ---------------- */
const hudLap = document.getElementById('hud-lap');
const hudPos = document.getElementById('hud-pos');
const gaugeFill = document.getElementById('gauge-fill');
const gaugeTick = document.getElementById('gauge-tick');

function ordinal(n) {
  return n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : n + 'th';
}

function rankOf(car) {
  return 1 + race.cars.filter((c) => c.dist > car.dist).length;
}

function updateHud() {
  if (!race) return;
  const p = race.player;
  const lap = Math.min(state.laps, Math.max(1, Math.floor(Math.max(0, p.dist) / race.track.L) + 1));
  const coming = safeSpeed(race.track, p.dist, GAUGE_WINDOW, GAUGE_DECEL);

  hudLap.textContent = lap + '/' + state.laps;
  hudPos.textContent = ordinal(rankOf(p));
  gaugeFill.style.width = Math.round((p.v / V_MAX) * 100) + '%';
  gaugeTick.style.left = Math.round(Math.min(1, coming / V_MAX) * 100) + '%';
  gaugeFill.classList.toggle('over', p.v > coming * 1.02);
}

/* ---------------- screens ---------------- */
function go(screen) {
  state.screen = screen;
  document.body.classList.toggle('is-racing', screen === 'race');
  document.querySelectorAll('.screen').forEach((el) => {
    el.classList.toggle('is-active', el.id === 'screen-' + screen);
  });
  // stop a hidden menu button from catching Space while racing
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  if (screen === 'race') { input.gas = false; input.brake = false; }
}

const racerGrid = document.getElementById('racer-grid');
const trackGrid = document.getElementById('track-grid');
const btnRacerNext = document.getElementById('btn-racer-next');
const btnTrackStart = document.getElementById('btn-track-start');

function buildRacerGrid() {
  racerGrid.innerHTML = '';
  RACERS.forEach((r, i) => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'card';
    card.dataset.index = String(i);
    card.innerHTML =
      `<span class="avatar" style="background:${r.color}33">${r.emoji}</span>` +
      `<span class="card-name">${r.name}</span>` +
      `<span class="card-sub">the ${r.species}</span>`;
    card.addEventListener('click', () => selectRacer(i));
    racerGrid.appendChild(card);
  });
}

function selectRacer(i, quiet) {
  state.racerIndex = i;
  if (!quiet) Sound.click();
  racerGrid.querySelectorAll('.card').forEach((el) => {
    el.classList.toggle('is-selected', Number(el.dataset.index) === i);
  });
  btnRacerNext.disabled = false;
}

function buildTrackGrid() {
  trackGrid.innerHTML = '';
  BUILT.forEach((t, i) => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'card track-card';
    card.dataset.index = String(i);
    card.innerHTML =
      `<span class="track-chip">${t.svg}</span>` +
      `<span class="card-pack">${t.pack}</span>` +
      `<span class="card-name">${t.name}</span>` +
      `<span class="card-sub">${t.blurb}</span>`;
    card.addEventListener('click', () => selectTrack(i));
    trackGrid.appendChild(card);
  });
}

function selectTrack(i, quiet) {
  state.trackIndex = i;
  if (!quiet) Sound.click();
  trackGrid.querySelectorAll('.card').forEach((el) => {
    el.classList.toggle('is-selected', Number(el.dataset.index) === i);
  });
  btnTrackStart.disabled = false;
}

function buildRosterStrip() {
  const strip = document.getElementById('title-roster');
  strip.innerHTML = RACERS
    .map((r, i) => `<span style="animation-delay:${(i * 0.13).toFixed(2)}s">${r.emoji}</span>`)
    .join('');
}

/* ---------------- laps ---------------- */
const LAP_MIN = 1;
const LAP_MAX = 9;
const lapCountEl = document.getElementById('lap-count');
const lapNoteEl = document.getElementById('laps-note');
const lapDownBtn = document.getElementById('btn-laps-down');
const lapUpBtn = document.getElementById('btn-laps-up');

function lapNote(n) {
  if (n === 1) return 'One flying lap';
  if (n === 2) return 'Short and sweet';
  if (n <= 3) return 'A quick race';
  if (n <= 5) return 'A proper race';
  return 'Endurance!';
}

function setLaps(n, quiet) {
  state.laps = Math.max(LAP_MIN, Math.min(LAP_MAX, n));
  lapCountEl.textContent = state.laps;
  lapNoteEl.textContent = lapNote(state.laps);
  lapDownBtn.disabled = state.laps <= LAP_MIN;
  lapUpBtn.disabled = state.laps >= LAP_MAX;
  hudLap.textContent = '1/' + state.laps;
  if (!quiet) Sound.click();
}

lapDownBtn.addEventListener('click', () => setLaps(state.laps - 1));
lapUpBtn.addEventListener('click', () => setLaps(state.laps + 1));

/* ---------------- results ---------------- */
function showResults() {
  const p = race.player;
  const place = p.place || rankOf(p);
  const emoji = place === 1 ? '🥇' : place === 2 ? '🥈' : '🥉';
  const best = p.laps.length ? Math.min(...p.laps) : null;

  document.getElementById('result-emoji').textContent = emoji;
  document.getElementById('result-title').textContent =
    place === 1 ? 'You win!' : place === 2 ? 'So close — 2nd!' : '3rd place — good job!';
  document.getElementById('result-sub').textContent =
    `${p.racer.name} on ${race.track.name}` +
    (p.spins ? ` · ${p.spins} spin${p.spins > 1 ? 's' : ''} — brake earlier next time!` : ' · no spins, smooth driving!');

  document.getElementById('result-place').textContent = ordinal(place);
  document.getElementById('result-time').textContent = p.finishedAt.toFixed(1) + 's';
  document.getElementById('result-lap').textContent = best ? best.toFixed(1) + 's' : '—';

  go('result');
}

/* ---------------- wiring ---------------- */
document.querySelectorAll('[data-go]').forEach((btn) => {
  btn.addEventListener('click', () => {
    Sound.click();
    go(btn.dataset.go);
  });
});

btnRacerNext.addEventListener('click', () => { Sound.click(); go('track'); });
btnTrackStart.addEventListener('click', () => {
  Sound.click();
  startRace();
  go('race');
});

document.getElementById('btn-again').addEventListener('click', () => {
  Sound.click();
  startRace();
  go('race');
});

document.getElementById('btn-newtrack').addEventListener('click', () => {
  Sound.click();
  go('track');
});

const pauseOverlay = document.getElementById('pause-overlay');

function togglePause() {
  if (state.screen !== 'race' || !race) return;
  if (race.phase === 'finished') return;
  race.paused = !race.paused;
  pauseOverlay.hidden = !race.paused;
  input.gas = false;
  input.brake = false;
  if (race.paused) Sound.beep(300, 0.1);
}

document.getElementById('btn-pause').addEventListener('click', togglePause);
document.getElementById('btn-resume').addEventListener('click', togglePause);
document.getElementById('btn-quit').addEventListener('click', () => {
  Sound.click();
  race.paused = false;
  pauseOverlay.hidden = true;
  go('track');
});

const pedals = {
  gas: document.getElementById('btn-gas'),
  brake: document.getElementById('btn-brake'),
};

Object.entries(pedals).forEach(([kind, el]) => {
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    el.setPointerCapture?.(e.pointerId);
    el.classList.add('is-down');
    setPedal(kind, true);
  });
  const release = () => {
    el.classList.remove('is-down');
    input[kind] = false;
  };
  el.addEventListener('pointerup', release);
  el.addEventListener('pointercancel', release);
  el.addEventListener('pointerleave', release);
});

/* tap and hold the track to accelerate */
canvas.addEventListener('pointerdown', (e) => { e.preventDefault(); setPedal('gas', true); });
canvas.addEventListener('pointerup', () => { input.gas = false; });
canvas.addEventListener('pointercancel', () => { input.gas = false; });

const soundBtn = document.getElementById('btn-sound');
soundBtn.addEventListener('click', () => {
  state.soundOn = !state.soundOn;
  soundBtn.textContent = state.soundOn ? '🔊' : '🔇';
  if (state.soundOn) Sound.click();
});

/* ---------------- main loop ---------------- */
let lastTime = 0;

function loop(ts) {
  requestAnimationFrame(loop);
  if (!lastTime) lastTime = ts;
  const dt = Math.min(0.05, (ts - lastTime) / 1000);
  lastTime = ts;

  if (state.screen !== 'race' || !race) return;

  updateRace(dt);
  if (state.screen === 'race') render();
}

/* ---------------- boot ---------------- */
buildRosterStrip();
buildRacerGrid();
buildTrackGrid();
selectRacer(0, true);
selectTrack(0, true);
setLaps(state.laps, true);
requestAnimationFrame(loop);
