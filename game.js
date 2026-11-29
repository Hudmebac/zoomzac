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
const LANES = [-23, 0, 23];
const CAR_SCALE = 1.4;

const V_MAX = 340;          // flat-out speed on a straight
const ACCEL = 300;          // px/s^2 on the throttle
const COAST = 400;          // px/s^2 when you lift off — the only way to slow down
const GRIP = 240;           // lateral grip budget -> corner speed = sqrt(GRIP / curvature)

/* One pedal, so lifting early is the whole skill. The HUD tick sits lower than
   COAST, which means it always asks for the lift a little before the last
   possible moment — a child gets warning, and following it still makes the corner. */
const GAUGE_WINDOW = 560;
const GAUGE_DECEL = 300;
/* Grip is the whole game: every bend has a fastest safe speed, and the tighter
   the bend the lower it is. Over it the tyres scrub; well over it, and still
   over it for a moment, the back end steps out. */
const SPIN_OVER = 1.26;     // how far over the grip limit the tyres will hold
const SPIN_GRACE = 0.68;    // seconds over the limit before the back end lets go
const SPIN_RUSH = 1.9;      // how much faster a really hot corner breaks away
const CORNER_SCRUB = 355;   // px/s^2 the tyres scrub off while over the limit
const SPIN_TIME = 1.05;     // seconds lost pirouetting before the tyres bite again

/* ---------------- content ---------------- */
const RACERS = [
  { name: 'Zac',     species: 'Cheetah',   emoji: '🐆', color: '#ffb020', theme: 'Savanna',
    car: { body: 'buggy', trim: '#2a1b06', livery: 'dots' } },
  { name: 'Dash',    species: 'Fox',       emoji: '🦊', color: '#ff7a3d', theme: 'Woodland',
    car: { body: 'wedge', trim: '#3d1505', livery: 'flame' } },
  { name: 'Turbo',   species: 'Turtle',    emoji: '🐢', color: '#2ecc71', theme: 'Reef',
    car: { body: 'classic', trim: '#0a3324', livery: 'split' } },
  { name: 'Rocket',  species: 'Rabbit',    emoji: '🐰', color: '#a86bff', theme: 'Meadow',
    car: { body: 'formula', trim: '#2a1a4a', livery: 'chevron' } },
  { name: 'Luna',    species: 'Lightning', emoji: '⚡', color: '#00c2ff', theme: 'Storm',
    car: { body: 'formula', trim: '#063346', livery: 'stripe' } },
  { name: 'Max',     species: 'Velocity',  emoji: '🏎️', color: '#ff2ea6', theme: 'Neon City',
    car: { body: 'gt', trim: '#20061a', livery: 'stripe' } },
  { name: 'Captain', species: 'Zoom',      emoji: '🚀', color: '#ff4d6d', theme: 'Deep Space',
    car: { body: 'wedge', trim: '#3d0a12', livery: 'chevron' } },
  { name: 'Dexter',  species: 'Dino',      emoji: '🦖', color: '#7bd137', theme: 'Jungle',
    car: { body: 'truck', trim: '#1f3d06', livery: 'split' } },
  { name: 'Bolt',    species: 'Robot',     emoji: '🤖', color: '#9fb4d6', theme: 'Future',
    car: { body: 'hover', trim: '#0a2a3d', livery: 'dots' } },
  { name: 'Coral',   species: 'Dolphin',   emoji: '🐬', color: '#22d3ee', theme: 'Ocean',
    car: { body: 'gt', trim: '#063a44', livery: 'wave' } },
  { name: 'Spike',   species: 'Hedgehog',  emoji: '🦔', color: '#d08a3c', theme: 'Garden',
    car: { body: 'buggy', trim: '#33210a', livery: 'chevron' } },
  { name: 'Nova',    species: 'Comet',     emoji: '☄️', color: '#ff8a00', theme: 'Cosmos',
    car: { body: 'formula', trim: '#3d1f00', livery: 'flame' } },
  { name: 'Frost',   species: 'Penguin',   emoji: '🐧', color: '#7dd3fc', theme: 'Ice',
    car: { body: 'classic', trim: '#0b2a3d', livery: 'split' } },
  { name: 'Ember',   species: 'Dragon',    emoji: '🐲', color: '#ff5a1f', theme: 'Volcano',
    car: { body: 'wedge', trim: '#330a04', livery: 'flame' } },
  { name: 'Pip',     species: 'Bee',       emoji: '🐝', color: '#ffd23f', theme: 'Hive',
    car: { body: 'kart', trim: '#332a00', livery: 'stripe' } },
  { name: 'Zara',    species: 'Zebra',     emoji: '🦓', color: '#dfe6ff', theme: 'Plains',
    car: { body: 'gt', trim: '#101426', livery: 'checker' } },
  { name: 'Moss',    species: 'Frog',      emoji: '🐸', color: '#4ade80', theme: 'Swamp',
    car: { body: 'buggy', trim: '#0d3318', livery: 'dots' } },
  { name: 'Blaze',   species: 'Falcon',    emoji: '🦅', color: '#f59e0b', theme: 'Cliffs',
    car: { body: 'formula', trim: '#33230a', livery: 'chevron' } },
  { name: 'Mist',    species: 'Owl',       emoji: '🦉', color: '#a78bfa', theme: 'Night Woods',
    car: { body: 'classic', trim: '#1a1233', livery: 'wave' } },
  { name: 'Sandy',   species: 'Camel',     emoji: '🐪', color: '#eab308', theme: 'Desert',
    car: { body: 'truck', trim: '#332a05', livery: 'split' } },
  { name: 'Ripple',  species: 'Octopus',   emoji: '🐙', color: '#f472b6', theme: 'Deep Sea',
    car: { body: 'hover', trim: '#3d1030', livery: 'dots' } },
  { name: 'Glitch',  species: 'Alien',     emoji: '👾', color: '#a3e635', theme: 'Arcade',
    car: { body: 'kart', trim: '#1a3305', livery: 'checker' } },
  { name: 'Snowy',   species: 'Snowman',   emoji: '⛄', color: '#bfe6ff', theme: 'Summit',
    car: { body: 'classic', trim: '#1a3a4a', livery: 'wave' } },
  { name: 'Ruby',    species: 'Phoenix',   emoji: '🔥', color: '#fb7185', theme: 'Sunset',
    car: { body: 'wedge', trim: '#3d0a1a', livery: 'flame' } },
];


/* ---------------- career: Be the Racer ----------------
   A ladder of races, two tournaments, and cars you tune with the gold you win.
   Everything a career owns lives in one `career` object, saved as one key. */
const SHELL_STATS = {
  gt:      { speed: 1.04, accel: 1.00, grip: 1.02 },
  formula: { speed: 1.12, accel: 1.06, grip: 0.90 },
  buggy:   { speed: 0.96, accel: 1.08, grip: 1.00 },
  truck:   { speed: 0.88, accel: 0.94, grip: 1.14 },
  wedge:   { speed: 1.10, accel: 0.98, grip: 0.94 },
  classic: { speed: 0.94, accel: 0.92, grip: 1.12 },
  kart:    { speed: 0.90, accel: 1.12, grip: 1.04 },
  hover:   { speed: 1.06, accel: 1.02, grip: 0.92 },
};
const SHELL_NAMES = {
  gt: 'GT', formula: 'Formula', buggy: 'Buggy', truck: 'Truck',
  wedge: 'Wedge', classic: 'Classic', kart: 'Kart', hover: 'Hover',
};
const SHELL_PRICE = {
  gt: 520, formula: 820, buggy: 380, truck: 300,
  wedge: 700, classic: 340, kart: 460, hover: 640,
};
/* ---------------- the ladder ----------------
   Fifteen ranks of ten rungs: 150 races from Bronze I to Ascendant X. The five
   hand-built circuits open Bronze; every rung after that gets its own generated
   layout, and each rank loses a little corner radius so the top of the ladder
   rewards a properly tuned car. */
const RANKS = [
  { name: 'Bronze',      color: '#d4904a' },
  { name: 'Silver',      color: '#cfdae8' },
  { name: 'Gold',        color: '#ffd257' },
  { name: 'Platinum',    color: '#a8ecff' },
  { name: 'Emerald',     color: '#4be08c' },
  { name: 'Sapphire',    color: '#5b8cff' },
  { name: 'Ruby',        color: '#ff5a72' },
  { name: 'Diamond',     color: '#d8f4ff' },
  { name: 'Master',      color: '#ff9f43' },
  { name: 'Grandmaster', color: '#e070ff' },
  { name: 'Elite',       color: '#ff3fbf' },
  { name: 'Champion',    color: '#ff6a2b' },
  { name: 'Legend',      color: '#ffe066' },
  { name: 'Mythic',      color: '#b57bff' },
  { name: 'Ascendant',   color: '#8ffaff' },
];
const LEVEL_NAMES = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
const RUNGS_PER_RANK = LEVEL_NAMES.length;
const TOTAL_RUNGS = RANKS.length * RUNGS_PER_RANK;

/* ten steps a part: enough headroom for the long ladder to keep asking. The
   steps are not equal — these tracks are decided in the corners, so cornering
   is the part that carries a long career, while top speed stays a small edge
   so a fully tuned car does not simply drive away on the straights */
const UP_STEPS = [0.04, 0.06, 0.09];
const UP_MAX = 10;
const UP_COST = [100, 150, 250, 400, 600, 850, 1150, 1500, 1900, 2400];
function upCost(level) {
  return UP_COST[Math.max(0, Math.min(UP_COST.length - 1, level))];
}
const SAVE_KEY = 'zoomzac.career.v1';

/* ---------------- generated circuits ----------------
   A seeded ring of corners with jittered angles and radii: star-shaped about
   its centre, so it can never cross itself, and each corner is rounded as far
   as the two straights either side of it allow. */
const THEME_ORDER = ['dino', 'space', 'pirate', 'jungle', 'sea'];
const MAP_FIRST = ['Sharp', 'Neon', 'Coral', 'Frost', 'Vortex', 'Cinder', 'Glacier',
  'Mirage', 'Comet', 'Basalt', 'Amber', 'Quartz', 'Solar', 'Lunar', 'Tidal'];
const MAP_LAST = ['Ring', 'Circuit', 'Loop', 'Run', 'Park', 'Bowl', 'Sprint', 'Trail', 'Mile', 'Runway'];

function seededRng(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* a ring is only usable if it goes round once: a star-shaped polygon with a
   couple of very sharp reflex corners wraps a turn past half a circle and stops
   closing, so the wobble is damped until every seeded ring closes cleanly */
function ringTurns(verts) {
  const n = verts.length;
  let total = 0;
  for (let i = 0; i < n; i++) {
    const p = verts[(i - 1 + n) % n];
    const c = verts[i];
    const q = verts[(i + 1) % n];
    let d = Math.atan2(q[1] - c[1], q[0] - c[0]) - Math.atan2(c[1] - p[1], c[0] - p[0]);
    while (d > Math.PI) d -= TAU;
    while (d < -Math.PI) d += TAU;
    total += d;
  }
  return total;
}

function ringVerts(seed, corners, wobble) {
  const rnd = seededRng(seed);
  const step = TAU / corners;
  const phase = rnd() * TAU;
  const phase2 = rnd() * TAU;
  const verts = [];
  let a = rnd() * TAU;
  for (let i = 0; i < corners; i++) {
    const r = 1 + wobble * Math.sin(2 * a + phase) + wobble * 0.55 * Math.sin(3 * a + phase2);
    verts.push([Math.cos(a) * 430 * r, Math.sin(a) * 330 * r]);
    a += step * (0.8 + rnd() * 0.4);
  }
  return verts;
}

function generatedShape(seed, corners, tight) {
  const wobble = 0.05 + (seed % 7) * 0.009;
  let verts = ringVerts(seed, corners, wobble);
  for (const damp of [1, 0.5, 0.25, 0]) {
    verts = ringVerts(seed, corners, wobble * damp);
    if (Math.abs(Math.abs(ringTurns(verts)) - TAU) < 0.02) break;
  }
  const edges = verts.map((v, i) => {
    const q = verts[(i + 1) % corners];
    return Math.hypot(q[0] - v[0], q[1] - v[1]);
  });
  const radii = verts.map((v, i) => {
    const p = verts[(i - 1 + corners) % corners];
    const q = verts[(i + 1) % corners];
    const inA = Math.atan2(v[1] - p[1], v[0] - p[0]);
    const outA = Math.atan2(q[1] - v[1], q[0] - v[0]);
    let d = outA - inA;
    while (d > Math.PI) d -= TAU;
    while (d < -Math.PI) d += TAU;
    // the two straights either side share the bend, so never spend more than a
    // third of the shorter one on it
    const shortest = Math.min(edges[(i - 1 + corners) % corners], edges[i]);
    const cap = (0.34 * shortest) / Math.max(0.2, Math.abs(Math.tan(d / 2)));
    // never tighter than a Twin Bend hairpin: with a 56px half-width a bend
    // much tighter than this folds the ribbon over itself
    return Math.max(80, Math.min(shortest * tight, cap, 230));
  });
  return roundedPolygon(verts, radii);
}

function generatedTrack(seed, i, rank, level) {
  const corners = Math.min(13, 5 + Math.floor(rank * 0.55) + (level >= 5 ? 1 : 0));
  const tight = Math.max(0.22, 0.34 - rank * 0.01);
  return {
    id: 'map-' + seed,
    name: MAP_FIRST[i % MAP_FIRST.length] + ' ' +
      MAP_LAST[Math.floor(i / MAP_FIRST.length) % MAP_LAST.length],
    pack: RANKS[rank].name + ' Pack',
    blurb: corners + ' corners, ' + (tight < 0.24 ? 'tight bends' : 'open sweeps'),
    theme: THEME_ORDER[rank % THEME_ORDER.length],
    narrow: true, // generated loops can pinch, so the ribbon narrows to match
    shape: () => generatedShape(seed, corners, tight),
  };
}

/* Bronze keeps the paces measured on the five hand-built circuits; after that
   every rank adds a little corner speed, up to a rival car 25% quicker. */
const FIRST_IDS = ['dash', 'round', 'clip', 'twin', 'lagoon'];
const BRONZE_PACE = [1.0, 1.02, 1.04, 1.045, 1.055];

function ladderPace(i) {
  if (i < BRONZE_PACE.length) return BRONZE_PACE[i];
  const t = (i - BRONZE_PACE.length) / (TOTAL_RUNGS - BRONZE_PACE.length - 1);
  // the purse buys tuning quicker early than late, so the rivals climb fast to
  // begin with and then hold a little above a well-tuned car to the top
  return 1.055 + 0.305 * Math.sqrt(t);
}

const CAREER_RACES = (() => {
  const out = [];
  for (let rank = 0; rank < RANKS.length; rank++) {
    for (let level = 0; level < RUNGS_PER_RANK; level++) {
      const i = rank * RUNGS_PER_RANK + level;
      const hand = i < FIRST_IDS.length;
      out.push({
        id: hand ? FIRST_IDS[i] : 'r' + (i + 1),
        name: RANKS[rank].name + ' ' + LEVEL_NAMES[level],
        rank,
        level,
        world: hand ? i : -1,
        track: hand ? null : generatedTrack(101 + i * 17, i, rank, level),
        laps: hand ? [1, 1, 2, 2, 3][i] : 1 + Math.min(2, Math.floor(rank / 5)),
        pace: ladderPace(i),
        tries: i === 0 ? 2 : 3,
      });
    }
  }
  return out;
})();

/* pace is the rivals' car: 1 is the stock grid. Each ladder race carries its
   own, so the top of the ladder can be tuned against what an upgraded car can
   do; the cups add a step per round on top of theirs. */
const CUPS = [
  { id: 'neon',  name: 'Neon Cup',  worlds: [0, 1, 3], laps: 2, need: 10, prize: 50,  runner: 20, pace: 1.02, step: 0.02 },
  { id: 'grand', name: 'Grand Prix', worlds: [2, 4, 0], laps: 3, need: 40, prize: 100, runner: 40, pace: 1.08, step: 0.02 },
];
/* a rung opens on a win, or after `tries` finishes of the one before it, so a
   player who keeps finishing third still moves on. With 150 rungs the fallback
   is what keeps the long ladder moving. */
const RACE_TRIES = 3;

/* the purse climbs with the rank, so ten rungs of it pay for a tuning step */
function raceGold(race, place, clean) {
  const rank = race ? race.rank : 0;
  const purse = [20 + 6 * rank, 10 + 3 * rank, 5 + rank][Math.max(0, Math.min(2, place - 1))];
  return purse + (clean ? 4 + rank : 0);
}
function raceTries(race) {
  return race.tries || RACE_TRIES;
}
const CUP_POINTS = [10, 6, 4];
const CUP_WIN_POINTS = 22;

function carName(i) {
  return RACERS[i].theme + ' ' + (SHELL_NAMES[RACERS[i].car.body] || 'GT');
}
function carPrice(i) {
  return SHELL_PRICE[RACERS[i].car.body] || 400;
}
function carLevels(i) {
  const l = career.ups[i];
  if (!Array.isArray(l)) return [0, 0, 0];
  return [0, 1, 2].map((k) => Math.max(0, Math.min(UP_MAX, l[k] | 0)));
}
function carStats(i) {
  const base = SHELL_STATS[RACERS[i].car.body] || SHELL_STATS.gt;
  const lv = carLevels(i);
  return {
    speed: base.speed * (1 + UP_STEPS[0] * lv[0]),
    accel: base.accel * (1 + UP_STEPS[1] * lv[1]),
    grip: base.grip * (1 + UP_STEPS[2] * lv[2]),
  };
}

function loadCareer() {
  let d = {};
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    d = raw ? JSON.parse(raw) : {};
  } catch (e) { d = {}; }
  if (!d || typeof d !== 'object') d = {};

  const gold = Number.isFinite(d.gold) ? Math.max(0, Math.round(d.gold)) : 350;
  const racer = Number.isInteger(d.racer) && d.racer >= 0 && d.racer < RACERS.length ? d.racer : 0;
  const owned = (Array.isArray(d.owned) ? d.owned : []).filter(
    (n) => Number.isInteger(n) && n >= 0 && n < RACERS.length
  );

  // progress is kept per known id, so a stale save can never invent a race
  const done = {};
  for (const r of CAREER_RACES) {
    const p = d.done && d.done[r.id];
    if (p === 1 || p === 2 || p === 3) done[r.id] = p;
  }
  const cups = {};
  for (const c of CUPS) {
    const p = d.cups && d.cups[c.id];
    if (Number.isFinite(p)) cups[c.id] = Math.max(0, Math.round(p));
  }
  // a save from before the try rule counts its finished races as tried out, so
  // the rungs it had already reached stay open
  const tries = {};
  for (const r of CAREER_RACES) {
    const n = d.tries ? d.tries[r.id] : (done[r.id] ? raceTries(r) : 0);
    if (Number.isFinite(n) && n > 0) tries[r.id] = Math.min(raceTries(r), Math.round(n));
  }

  return {
    gold,
    racer,
    owned,
    fitted: owned.includes(d.fitted) ? d.fitted : owned[0] || 0,
    ups: d.ups && typeof d.ups === 'object' ? d.ups : {},
    done,
    cups,
    tries,
    // a career with a car is already under way; otherwise setup runs first
    setup: d.setup === true || owned.length > 0,
  };
}
const career = loadCareer();

function saveCareer() {
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify({
      gold: Math.round(career.gold),
      racer: career.racer,
      owned: career.owned,
      fitted: career.fitted,
      ups: career.ups,
      done: career.done,
      cups: career.cups,
      tries: career.tries,
      setup: career.setup,
    }));
  } catch (e) { /* private mode: the garage still works for this session */ }
}

function careerDoneCount() {
  return CAREER_RACES.filter((r) => career.done[r.id]).length;
}
/* a rung opens when the one before it has been won — or after enough tries
   that a stuck race would otherwise be a dead end */
function raceUnlocked(i) {
  if (i === 0) return true;
  const prev = CAREER_RACES[i - 1];
  return career.done[prev.id] === 1 || (career.tries[prev.id] || 0) >= raceTries(prev);
}

function cupUnlocked(cup) {
  return careerDoneCount() >= cup.need;
}

function activeCarIndex() {
  return state.mode === 'career' ? career.fitted : state.racerIndex;
}
function playerTune() {
  if (state.mode !== 'career') return null;
  const s = carStats(career.fitted);
  return { top: V_MAX * s.speed, accel: ACCEL * s.accel, grip: GRIP * s.grip };
}

/* how quick the grid is in this race: stock in a quick race, a step faster for
   every ladder race, and each cup round faster again */
function rivalPace() {
  const run = state.run;
  if (!run) return 1;
  if (run.kind === 'race') return run.race.pace;
  if (run.kind === 'cup') return run.cup.pace + run.round * run.cup.step;
  return 1;
}

function rivalTune(pace) {
  return {
    // pace is mostly cornering: a fast car still wins the straights
    top: V_MAX * (1 + (pace - 1) * 0.5),
    accel: ACCEL * pace,
    // grip is squared so the corner limit itself scales with pace
    grip: GRIP * pace * pace,
  };
}

/* the two rivals also commit more of their car's limit as the ladder climbs,
   closing the gap between a careful stock grid and a quick one */
function rivalSkills(pace) {
  const lift = Math.max(0, pace - 1) * 0.4;
  return [Math.min(0.96, 0.87 + lift), Math.min(0.995, 0.93 + lift)];
}

const THEMES = {
  dino: {
    sky: ['#04180f', '#01060a'], glow: '#3dff9e', rim: '#3dff9e', lane: '#0a1614',
    dash: '#9dffcd', kerbA: '#3dff9e', kerbB: '#0e6b46',
    props: ['🌴', '🌿', '🦴', '🥚', '🌵', '🍃'],
  },
  space: {
    sky: ['#170a34', '#03010c'], glow: '#b06bff', rim: '#b06bff', lane: '#100f24',
    dash: '#e2d2ff', kerbA: '#b06bff', kerbB: '#3a1d6e',
    props: ['⭐', '🪐', '☄️', '🛸', '🌟', '🌙'],
  },
  pirate: {
    sky: ['#1c1006', '#050302'], glow: '#ffb02e', rim: '#ffb02e', lane: '#181206',
    dash: '#ffe0a3', kerbA: '#ffb02e', kerbB: '#5c3a0c',
    props: ['🏴‍☠️', '⚓', '🦜', '🗺️', '💰', '🐚'],
  },
  jungle: {
    sky: ['#08180a', '#020604'], glow: '#b6ff3d', rim: '#b6ff3d', lane: '#0d1a0e',
    dash: '#e2ffa8', kerbA: '#b6ff3d', kerbB: '#2a5c14',
    props: ['🌴', '🐒', '🦜', '🍌', '🌺', '🐍'],
  },
  sea: {
    sky: ['#031722', '#010408'], glow: '#22e8ff', rim: '#22e8ff', lane: '#08161d',
    dash: '#b9f4ff', kerbA: '#22e8ff', kerbB: '#0b3d52',
    props: ['🐠', '🐙', '🫧', '🐚', '🦑', '🌊'],
  },
  neon: {
    sky: ['#14002e', '#03000a'], glow: '#ff2ea6', rim: '#ff2ea6', lane: '#120a1f',
    dash: '#ffd0ec', kerbA: '#ff2ea6', kerbB: '#3d0f57',
    props: ['🏎️', '⚡', '💡', '🎛️', '🔮', '✨'],
  },
};

/* ---------------- state ---------------- */
const state = {
  screen: 'title',
  racerIndex: 0,
  trackIndex: 0,
  soundOn: true,
  laps: 3,
  mode: 'quick',
  run: null, // the career race or cup in progress
  viewRank: null, // which rank the garage ladder is showing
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

function loopBounds(pts) {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const [x, y] of pts) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  return { minX, maxX, minY, maxY };
}

/* scale the finished loop to fill the canvas, band included */
function fitLoop(pts) {
  let box = loopBounds(pts);

  // the builder boards are taller than they are wide, and so are most loops
  // drawn on them: turn one on its side so it fills a wide screen instead of
  // shrinking to fit the height
  if ((box.maxX - box.minX) / Math.max(1, box.maxY - box.minY) < 0.9) {
    pts = pts.map(([x, y]) => [-y, x]);
    box = loopBounds(pts);
  }

  const pad = HALF + 34;
  const scale = Math.min(
    (W - pad * 2) / (box.maxX - box.minX),
    (H - pad * 2) / (box.maxY - box.minY),
    1.35
  );
  const ox = CX - ((box.minX + box.maxX) / 2) * scale;
  const oy = CY - ((box.minY + box.maxY) / 2) * scale;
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
function limitFor(kappa, car) {
  const grip = (car && car.grip) || GRIP;
  const top = (car && car.top) || V_MAX;
  return Math.min(top, Math.sqrt(grip / Math.max(Math.abs(kappa), 1e-4)));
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
  // a fine builder grid means short pieces, and a short piece cannot carry a
  // full-width bend, so that circuit is drawn as a narrower ribbon: the same
  // set, just a smaller scale
  // (the raw curvature, not the smoothed one, or a hairpin reads as gentler
  // than it is and the rails would overlap through the apex)
  let tightest = 0;
  for (let i = 0; i < count; i++) tightest = Math.max(tightest, Math.abs(raw[i]));
  const bendR = tightest > 0 ? 1 / tightest : 999;
  const half = def.fineGrid || def.narrow ? Math.max(9, Math.min(HALF, bendR * 0.8)) : HALF;
  tr.half = half;
  tr.lanes = LANES.map((lane) => lane * (half / HALF));
  tr.carScale = Math.max(0.16, Math.min(CAR_SCALE, CAR_SCALE * (half / HALF)));
  // finely built circuits are small in track units, so the view zooms in until
  // they read at the same size as the five worlds: about six pieces across
  tr.zoom = Math.max(1, Math.min(8, HALF / half));

  tr.props = makeProps(tr);
  tr.warnings = findWarnings(tr);
  tr.svg = trackSvg(tr);

  // trackside lamps, lit in turn while the race runs
  tr.lights = [];
  for (let i = 0, s = 70; s < tr.L - 50; s += 128, i++) {
    const at = trackAt(tr, s);
    const off = (i % 2 ? 1 : -1) * (tr.half + 17);
    tr.lights.push({
      x: at.x + Math.cos(at.ang + Math.PI / 2) * off,
      y: at.y + Math.sin(at.ang + Math.PI / 2) * off,
      ph: (i * 0.9) % TAU,
    });
  }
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

/* fastest you can be going now and still coast down for the next corner:
   with the coasting distance included, a straight can be taken flat out */
function safeSpeed(tr, s, window, decel, car) {
  const coast = decel || COAST;
  const top = (car && car.top) || V_MAX;
  let best = top;
  for (let d = 0; d <= window; d += tr.step * 6) {
    const lim = limitFor(curvatureAt(tr, s + d), car);
    const allowed = Math.sqrt(lim * lim + 2 * coast * d);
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

/* warning boards before the tight corners */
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
    const dir = Math.sign(curvatureAt(tr, s) || 1); // +1 bends right, -1 bends left
    const off = -dir * (tr.half + 24);
    return {
      x: at.x + Math.cos(at.ang + Math.PI / 2) * off,
      y: at.y + Math.sin(at.ang + Math.PI / 2) * off,
      ang: at.ang,
      dir,
    };
  });
}

/* small outline for the track card */
function trackSvg(tr, width, height) {
  const w = width || 132;
  const h = height || 68;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (let i = 0; i < tr.count; i++) {
    if (tr.xs[i] < minX) minX = tr.xs[i];
    if (tr.xs[i] > maxX) maxX = tr.xs[i];
    if (tr.ys[i] < minY) minY = tr.ys[i];
    if (tr.ys[i] > maxY) maxY = tr.ys[i];
  }
  const pad = w * 0.07;
  const boxW = w - pad * 2;
  const boxH = h - pad * 2;
  const scale = Math.min(boxW / (maxX - minX), boxH / (maxY - minY));
  const offX = pad + (boxW - (maxX - minX) * scale) / 2;
  const offY = pad + (boxH - (maxY - minY) * scale) / 2;

  let d = '';
  for (let i = 0; i < tr.count; i += 8) {
    const x = (offX + (tr.xs[i] - minX) * scale).toFixed(1);
    const y = (offY + (tr.ys[i] - minY) * scale).toFixed(1);
    d += (i === 0 ? 'M' : 'L') + x + ',' + y;
  }
  const sx = (offX + (tr.xs[0] - minX) * scale).toFixed(1);
  const sy = (offY + (tr.ys[0] - minY) * scale).toFixed(1);

  // a wide dim stroke behind a thin bright one reads as neon at card size
  return '<svg viewBox="0 0 ' + w + ' ' + h + '" class="track-shape" aria-hidden="true">' +
    '<path d="' + d + 'Z" fill="none" stroke="' + tr.theme.rim + '" stroke-opacity="0.26" ' +
    'stroke-width="9" stroke-linejoin="round" stroke-linecap="round"/>' +
    '<path d="' + d + 'Z" fill="none" stroke="' + tr.theme.rim + '" stroke-width="3.6" ' +
    'stroke-linejoin="round" stroke-linecap="round"/>' +
    '<circle cx="' + sx + '" cy="' + sy + '" r="3.4" fill="#b6ff3d"/></svg>';
}

const BUILT = TRACKS.map(buildTrack);

/* ---------------- drawing helpers ----------------
   Everything in here paints either the live canvas or the cached scene, so
   each helper takes the context it should draw into. */

function pathRound(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

/* "#22e8ff" + 0.4 -> "rgba(34,232,255,0.4)", so one neon colour can be laid
   down at any strength instead of carrying a second palette */
function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
}

const FONT = '"Baloo 2", "Segoe UI", system-ui, sans-serif';

function neonText(g, text, x, y, size, fill) {
  g.save();
  g.font = '900 ' + size + 'px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.shadowColor = fill;
  g.shadowBlur = size * 0.62;
  g.lineWidth = size * 0.15;
  g.strokeStyle = 'rgba(4,6,14,0.9)';
  g.strokeText(text, x, y);
  g.fillStyle = fill;
  g.fillText(text, x, y);
  g.shadowBlur = 0;
  g.globalAlpha = 0.42;
  g.fillStyle = '#ffffff';
  g.fillText(text, x, y);
  g.restore();
}

function bigText(text, x, y, size, fill) {
  neonText(ctx, text, x, y, size, fill);
}

/* The circuit shifted sideways: rails, lane slots and guides all ride on these. */
function offsetPath(tr, off) {
  const p = new Path2D();
  for (let i = 0; i < tr.count; i += 2) {
    const nx = Math.cos(tr.ang[i] + Math.PI / 2) * off;
    const ny = Math.sin(tr.ang[i] + Math.PI / 2) * off;
    if (i === 0) p.moveTo(tr.xs[i] + nx, tr.ys[i] + ny);
    else p.lineTo(tr.xs[i] + nx, tr.ys[i] + ny);
  }
  p.closePath();
  return p;
}

const BG_DOTS = Array.from({ length: 46 }, () => ({
  x: Math.random() * W,
  y: Math.random() * H,
  r: 0.6 + Math.random() * 2.2,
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

/* ---------------- input ----------------
   One pedal: hold to go, let go to slow down. */
const input = { gas: false };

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
  // the old brake keys do nothing now, but keep them from scrolling the page
  const oldBrake = e.code === 'ArrowDown' || e.code === 'KeyS';
  if (gas) setPedal('gas', true);
  if ((gas || oldBrake) && state.screen === 'race') e.preventDefault();
  if (e.code === 'Escape' || e.code === 'KeyP') togglePause();
});

document.addEventListener('keyup', (e) => {
  if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') setPedal('gas', false);
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden && state.screen === 'race' && race && !race.paused && race.phase !== 'finished') {
    togglePause();
  }
});

/* ---------------- race setup ---------------- */
function makeCar(racer, lane, dist, isPlayer, skill, tune, carIndex) {
  const t = tune || { top: V_MAX, accel: ACCEL, grip: GRIP };
  return {
    racer,
    look: carIndex === undefined ? racer : RACERS[carIndex],
    lane,
    dist,
    v: 0,
    top: t.top,
    accel: t.accel,
    grip: t.grip,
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

function startRace(track) {
  const tr = track || activeTrack();
  const [rivalA, rivalB] = pickRivals();

  const grid = rivalTune(rivalPace());
  const [skillA, skillB] = rivalSkills(rivalPace());
  const cars = [
    makeCar(RACERS[state.racerIndex], 1, 0, true, 1, playerTune(), activeCarIndex()),
    makeCar(rivalA, 0, -46, false, skillA, grid),
    makeCar(rivalB, 2, -92, false, skillB, grid),
  ];

  race = {
    track: tr,
    cam: { x: CX, y: CY },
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
  document.getElementById('pause-overlay').hidden = true;

  updateCamera(1); // start already looking at the grid, no swoop in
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
  const limitNow = limitFor(kNow, car);

  if (car.spin > 0) {
    car.spin -= dt;
    car.spinAngle += dt * 8;
    // a spin costs a moment of time, not the whole race: the car keeps rolling,
    // but slowly enough that you lose the corner and the run out of it
    car.v = Math.max(limitNow * 0.22, car.v - 360 * dt);
    car.over = 0;
    car.slip = 0;
    car.skidding = false;
  } else {
    if (car.isPlayer) {
      // one pedal: on the gas you speed up, off it you coast down
      if (input.gas) car.v += car.accel * dt;
      else car.v -= COAST * dt;
    } else {
      const target = Math.min(car.top, safeSpeed(tr, car.dist, 300, null, car) * car.skill) * rubberBand(car);
      if (car.v < target) car.v = Math.min(target, car.v + car.accel * 0.95 * dt);
      else car.v = Math.max(target, car.v - COAST * dt);
    }
    car.v = Math.max(0, Math.min(car.top, car.v));

    if (car.v > limitNow) {
      const over = car.v / limitNow;
      car.slip += (-Math.sign(kNow || 1) - car.slip) * Math.min(1, dt * 7);

      if (!car.skidding) {
        car.skidding = true;
        if (car.isPlayer) Sound.screech();
      }
      // Arriving a bit hot only scrubs speed, but the further over the limit
      // you are the quicker the tyres give up — so a long sweeper can be taken
      // nearly flat while a hairpin has to be lifted for properly.
      const excess = over - SPIN_OVER;
      if (excess > 0) car.over += dt * (0.6 + excess * SPIN_RUSH);
      else car.over = Math.max(0, car.over - dt * 2.2);

      if (car.over > SPIN_GRACE) {
        // a spin has to cost real time, or flat-out would simply be the fast way
        car.spin = SPIN_TIME;
        car.spinAngle = 0;
        car.spins++;
        car.over = 0;
        car.v = Math.max(limitNow * 0.22, car.v * 0.45);
        if (car.isPlayer) {
          Sound.spinOut();
          race.shake = 8;
          race.oops = 1.2;
          burst(car.dist, race.track.lanes[car.lane] + car.slip * 14 * (race.track.half / HALF), ['#c9c3b2', '#efe9d6', '#8a8574'], 12);
        }
      }

      // Scrubbing tyres: you lose the corner but stay on the slot. There is no
      // floor under this, so holding the throttle through the bend keeps you
      // over the limit — which is exactly how a slot car spins out.
      car.v = Math.max(0, car.v - CORNER_SCRUB * dt);
    } else {
      car.over = Math.max(0, car.over - dt * 2);
      car.slip += (0 - car.slip) * Math.min(1, dt * 4);
      car.skidding = false;
    }
  }

  car.dist += car.v * dt;

  if (car.skidding && car.v > 40) {
    const p = trackAt(tr, car.dist);
    const off = race.track.lanes[car.lane] + car.slip * 14 * (race.track.half / HALF);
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

/* The camera looks through a window sized by the circuit's zoom: a small loop
   keeps the whole thing in shot, a big finely built one is followed at a fixed
   scale so it reads like a full-size track instead of a squashed diagram. */
function updateCamera(dt) {
  const r = race;
  const cam = r.cam;
  const zoom = r.track.zoom;
  if (zoom <= 1) {
    cam.x = CX;
    cam.y = CY;
    return;
  }
  const viewW = W / zoom;
  const viewH = H / zoom;
  const viewMin = Math.min(viewW, viewH);
  // Look a little way down the track rather than along the nose: a lead that
  // turns with the car whips the view through every bend (all of it visible at
  // this zoom), while a point on the track slides smoothly along the racing line.
  const lead = Math.min(r.player.v * 0.35, viewMin * 0.4);
  const at = trackAt(r.track, r.player.dist + lead);
  let tx = Math.max(viewW / 2, Math.min(W - viewW / 2, at.x));
  let ty = Math.max(viewH / 2, Math.min(H - viewH / 2, at.y));
  const k = Math.min(1, dt * 12);
  cam.x += (tx - cam.x) * k;
  cam.y += (ty - cam.y) * k;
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
    updateCamera(dt);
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
  updateCamera(dt);
  updateHud();
}

/* ---------------- the static scene ----------------
   Rails, kerbs, joints, lights and props never move, so they are painted once
   into an offscreen canvas. That is what makes the heavy neon glow affordable
   on a phone: the frame loop only blits it. */
function paintScene(g, tr) {
  const th = tr.theme;

  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, th.sky[0]);
  sky.addColorStop(1, th.sky[1]);
  g.fillStyle = sky;
  g.fillRect(-80, -80, W + 160, H + 160);

  // the world's colour bleeding up off the track
  const haze = g.createRadialGradient(CX, H * 0.62, 30, CX, H * 0.62, H * 1.05);
  haze.addColorStop(0, hexA(th.glow, 0.2));
  haze.addColorStop(0.55, hexA(th.glow, 0.06));
  haze.addColorStop(1, hexA(th.glow, 0));
  g.fillStyle = haze;
  g.fillRect(0, 0, W, H);

  // arcade floor grid running to the horizon
  const horizon = H * 0.58;
  g.save();
  g.strokeStyle = th.glow;
  g.lineWidth = 1;
  for (let i = 0; i < 12; i++) {
    const t = i / 11;
    const y = horizon + Math.pow(t, 2.4) * (H - horizon) * 1.05;
    g.globalAlpha = 0.035 + t * 0.12;
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(W, y);
    g.stroke();
  }
  for (let i = -12; i <= 12; i++) {
    g.globalAlpha = 0.085;
    g.beginPath();
    g.moveTo(CX + i * 22, horizon);
    g.lineTo(CX + i * 165, H);
    g.stroke();
  }
  g.restore();

  // motes of light hanging in the air
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (const dot of BG_DOTS) {
    const r = dot.r * 3.4;
    const gl = g.createRadialGradient(dot.x, dot.y, 0, dot.x, dot.y, r);
    gl.addColorStop(0, hexA(th.glow, 0.55));
    gl.addColorStop(1, hexA(th.glow, 0));
    g.fillStyle = gl;
    g.beginPath();
    g.arc(dot.x, dot.y, r, 0, TAU);
    g.fill();
  }
  g.restore();

  // world props, lit from underneath
  g.save();
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.globalAlpha = 0.82;
  if ('filter' in g) g.filter = 'drop-shadow(0 0 12px ' + hexA(th.glow, 0.65) + ')';
  for (const prop of tr.props) {
    g.save();
    g.translate(prop.x, prop.y);
    g.rotate(prop.rot);
    g.font = prop.size + 'px "Segoe UI Emoji", system-ui, sans-serif';
    g.fillText(prop.ch, 0, 0);
    g.restore();
  }
  g.restore();

  paintTrack(g, tr);
  paintStart(g, tr);
  for (const w of tr.warnings) paintWarning(g, w);
}

// a circuit that fits on one screen is painted once and blitted every frame;
// a zoomed-in one is painted live so it stays sharp
function sceneOf(tr) {
  if (!tr.scene) {
    const scene = document.createElement('canvas');
    scene.width = W * DPR;
    scene.height = H * DPR;
    const g = scene.getContext('2d');
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    paintScene(g, tr);
    tr.scene = scene;
  }
  return tr.scene;
}

function paintTrack(g, tr) {
  const th = tr.theme;
  const half = tr.half;
  const lanes = tr.lanes;
  const railW = Math.max(3, half * 0.11);
  const kerbW = Math.max(2.5, half * 0.09);
  const kerbDash = Math.max(9, half * 0.29);

  g.save();
  g.lineJoin = 'round';
  g.lineCap = 'round';

  // the light the whole circuit throws on the floor
  g.save();
  g.shadowColor = th.glow;
  g.shadowBlur = Math.max(16, half * 0.8);
  g.strokeStyle = hexA(th.glow, 0.55);
  g.lineWidth = half * 2 + Math.max(10, half * 0.42);
  g.stroke(tr.path);
  g.restore();

  g.save();
  g.shadowColor = th.rim;
  g.shadowBlur = 14;
  g.strokeStyle = hexA(th.rim, 0.9);
  g.lineWidth = half * 2 + Math.max(5, half * 0.2);
  g.stroke(tr.path);
  g.restore();

  // black plastic base of the track piece
  g.strokeStyle = '#05070e';
  g.lineWidth = half * 2 + Math.max(2.5, half * 0.09);
  g.stroke(tr.path);

  // running surface, with a faint sheen across it
  const face = g.createLinearGradient(0, CY - 330, 0, CY + 330);
  face.addColorStop(0, '#0d1224');
  face.addColorStop(0.45, th.lane);
  face.addColorStop(1, '#0d1224');
  g.strokeStyle = face;
  g.lineWidth = half * 2;
  g.stroke(tr.path);

  // the slot every car is pinned into
  g.save();
  g.strokeStyle = '#02030a';
  g.lineWidth = Math.max(2, half * 0.065);
  for (const lane of lanes) g.stroke(offsetPath(tr, lane));
  g.strokeStyle = hexA(th.dash, 0.3);
  g.lineWidth = 1;
  for (const lane of lanes) g.stroke(offsetPath(tr, lane + Math.max(2, half * 0.05)));
  g.restore();

  // dashed lane dividers, halfway between the slots
  const gap = lanes.length > 1 ? (lanes[1] - lanes[0]) / 2 : half * 0.18;
  g.save();
  g.setLineDash([half * 0.23, half * 0.36]);
  g.lineWidth = Math.max(1, half * 0.035);
  g.strokeStyle = hexA(th.dash, 0.22);
  g.stroke(offsetPath(tr, -gap));
  g.stroke(offsetPath(tr, gap));
  g.restore();

  // neon rails: alternating kerb blocks with a glow underneath
  for (const side of [-1, 1]) {
    const rail = offsetPath(tr, side * (half - railW * 0.5));

    g.save();
    g.shadowColor = th.glow;
    g.shadowBlur = Math.max(8, half * 0.32);
    g.strokeStyle = th.rim;
    g.lineWidth = railW;
    g.stroke(rail);
    g.restore();

    g.save();
    g.lineWidth = kerbW;
    g.setLineDash([kerbDash, kerbDash]);
    g.strokeStyle = th.kerbA;
    g.stroke(rail);
    g.lineDashOffset = kerbDash;
    g.strokeStyle = th.kerbB;
    g.stroke(rail);
    g.restore();
  }

  // chrome clips where one piece clicks into the next
  const joints = Math.max(6, Math.round(tr.L / 170));
  for (let i = 0; i < joints; i++) {
    const at = trackAt(tr, (i * tr.L) / joints);
    g.save();
    g.translate(at.x, at.y);
    g.rotate(at.ang);
    g.fillStyle = 'rgba(3,5,12,0.8)';
    g.fillRect(-Math.max(1.2, half * 0.05), -half + half * 0.06, Math.max(2.4, half * 0.1), half * 1.88);
    g.fillStyle = hexA(th.dash, 0.8);
    for (const sy of [-1, 1]) {
      pathRound(g, -Math.max(2, half * 0.07), sy * half * 0.96 - half * 0.09,
        Math.max(4, half * 0.14), Math.max(5, half * 0.18), Math.max(1.5, half * 0.05));
      g.fill();
    }
    g.restore();
  }

  // trackside lamp posts; the bulbs themselves are lit every frame
  for (const l of tr.lights) {
    g.fillStyle = 'rgba(3,5,12,0.9)';
    g.beginPath();
    g.arc(l.x, l.y, Math.max(2, half * 0.1), 0, TAU);
    g.fill();
    g.strokeStyle = hexA(th.glow, 0.55);
    g.lineWidth = Math.max(1, half * 0.027);
    g.stroke();
  }

  g.restore();
}

function paintStart(g, tr) {
  const th = tr.theme;
  const half = tr.half;
  const p = trackAt(tr, 0);

  // chequered line across the surface
  g.save();
  g.translate(p.x, p.y);
  g.rotate(p.ang);
  const cells = 8;
  const cellH = (half * 2) / cells;
  const bandW = Math.max(6, half * 0.28);
  for (let i = 0; i < cells; i++) {
    for (let j = 0; j < 2; j++) {
      g.fillStyle = (i + j) % 2 ? '#0b0d16' : '#f2f6ff';
      g.fillRect(-bandW / 2 + (j * bandW) / 2, -half + i * cellH, bandW / 2, cellH);
    }
  }
  g.restore();

  // neon light strips either side of the line
  const strip = Math.max(2, half * 0.14);
  const out = Math.max(4, half * 0.18);
  for (const side of [-1, 1]) {
    g.save();
    g.translate(
      p.x + Math.cos(p.ang + Math.PI / 2) * side * (half + out),
      p.y + Math.sin(p.ang + Math.PI / 2) * side * (half + out)
    );
    g.rotate(p.ang);
    g.shadowColor = th.glow;
    g.shadowBlur = Math.max(8, half * 0.32);
    g.fillStyle = th.glow;
    pathRound(g, -strip / 2, -half, strip, half * 2, strip / 2);
    g.fill();
    g.restore();
  }

  // start gantry: a lit bar across the grid just behind the line
  const q = trackAt(tr, tr.L - Math.max(10, half * 0.5));
  const arm = Math.max(6, half * 0.36);
  g.save();
  g.translate(q.x, q.y);
  g.rotate(q.ang);
  g.fillStyle = '#05070e';
  g.fillRect(-Math.max(1.2, half * 0.05), -half - arm, Math.max(2.4, half * 0.11), half * 2 + arm * 2);
  g.shadowColor = th.glow;
  g.shadowBlur = Math.max(10, half * 0.36);
  g.fillStyle = th.glow;
  g.fillRect(-Math.max(0.6, half * 0.024), -half - arm * 0.9, Math.max(1.2, half * 0.048), half * 2 + arm * 1.8);
  g.restore();
}

function paintWarning(g, w) {
  g.save();
  g.translate(w.x, w.y);
  // the sign stands square to the road, so its chevrons can point into the bend
  g.rotate(w.ang || 0);
  g.fillStyle = '#0a0c18';
  pathRound(g, -16, -13, 32, 26, 7);
  g.fill();
  g.shadowColor = '#ffd23f';
  g.shadowBlur = 14;
  g.strokeStyle = '#ffd23f';
  g.lineWidth = 2;
  g.stroke();
  g.shadowBlur = 0;
  g.strokeStyle = '#ffd23f';
  g.lineWidth = 3;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  // in this frame +y is the driver's right: flip the chevrons for a left-hander
  g.scale(1, w.dir || 1);
  for (let i = 0; i < 3; i++) {
    const x = -8 + i * 8;
    g.beginPath();
    g.moveTo(x - 5, -5);
    g.lineTo(x, 5);
    g.lineTo(x + 5, -5);
    g.stroke();
  }
  g.restore();
}

/* start lights, the way a real slot-car grid counts you in */
function drawStartLights(lit, green) {
  const w = 176;
  const h = 64;
  const x = CX - w / 2;
  const y = CY - h / 2;
  const col = green ? '#3dff9e' : '#ff3b6b';
  ctx.save();
  pathRound(ctx, x, y, w, h, 18);
  ctx.fillStyle = 'rgba(7,9,20,0.92)';
  ctx.fill();
  ctx.shadowColor = col;
  ctx.shadowBlur = green ? 30 : 14;
  ctx.strokeStyle = col;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.shadowBlur = 0;
  for (let i = 0; i < 3; i++) {
    const cx = x + w * (0.22 + i * 0.28);
    const on = green || i < lit;
    ctx.beginPath();
    ctx.arc(cx, CY, 14, 0, TAU);
    ctx.fillStyle = on ? col : 'rgba(255,255,255,0.07)';
    if (on) {
      ctx.shadowColor = col;
      ctx.shadowBlur = 24;
    }
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();
}

/* ---------------- cars ----------------
   Every racer brings their own car: a shell, a trim colour and a livery.
   They are all drawn nose-first along +x and are about 40 units long, so the
   same shell code works for a kart, a buggy or a formula car. */
function roundPathTo(p, x, y, w, h, r) {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  p.moveTo(x + rr, y);
  p.lineTo(x + w - rr, y);
  p.arcTo(x + w, y, x + w, y + rr, rr);
  p.lineTo(x + w, y + h - rr);
  p.arcTo(x + w, y + h, x + w - rr, y + h, rr);
  p.lineTo(x + rr, y + h);
  p.arcTo(x, y + h, x, y + h - rr, rr);
  p.lineTo(x, y + rr);
  p.arcTo(x, y, x + rr, y, rr);
  p.closePath();
}

function carShape(build) {
  const p = new Path2D();
  build(p);
  return p;
}

const CAR_SHELLS = {
  gt: {
    path: carShape((p) => roundPathTo(p, -17, -11, 34, 22, 9)),
    wheels: [[-13, -13, 9, 6], [7, -13, 9, 6], [-13, 7, 9, 6], [7, 7, 9, 6]],
    cockpit: [5, -7, 7, 14],
  },
  formula: {
    path: carShape((p) => {
      roundPathTo(p, -15, -5, 28, 10, 4);
      p.moveTo(13, -4);
      p.lineTo(21, 0);
      p.lineTo(13, 4);
      p.closePath();
    }),
    wing: [
      carShape((p) => roundPathTo(p, 16, -12, 5, 24, 2)),
      carShape((p) => roundPathTo(p, -22, -13, 5, 26, 2)),
    ],
    wheels: [[-16, -15, 10, 7], [8, -15, 10, 7], [-16, 8, 10, 7], [8, 8, 10, 7]],
    cockpit: [1, -3.5, 7, 7],
    lights: [[13, -2.5], [13, 2.5]],
  },
  buggy: {
    path: carShape((p) => roundPathTo(p, -13, -9, 26, 18, 7)),
    wheels: [[-16, -13, 11, 9], [9, -11, 8, 7], [-16, 4, 11, 9], [9, 4, 8, 7]],
    cockpit: [0, -6, 7, 12],
    cage: true,
  },
  truck: {
    path: carShape((p) => {
      roundPathTo(p, -18, -10, 20, 20, 4);
      roundPathTo(p, 0, -11, 13, 22, 5);
    }),
    wheels: [[-15, -13, 10, 7], [8, -13, 9, 6], [-15, 6, 10, 7], [8, 7, 9, 6]],
    cockpit: [3, -6.5, 5, 13],
  },
  wedge: {
    path: carShape((p) => {
      p.moveTo(20, 0);
      p.lineTo(7, -10);
      p.lineTo(-16, -11);
      p.lineTo(-17, 0);
      p.lineTo(-16, 11);
      p.lineTo(7, 10);
      p.closePath();
    }),
    wing: [carShape((p) => roundPathTo(p, -21, -12, 5, 24, 2))],
    wheels: [[-14, -12, 10, 7], [7, -11, 9, 6], [-14, 5, 10, 7], [7, 5, 9, 6]],
    cockpit: [3, -6, 7, 12],
  },
  classic: {
    path: carShape((p) => roundPathTo(p, -16, -10, 32, 20, 8)),
    wheels: [[-14, -12, 9, 7], [7, -12, 9, 7], [-14, 5, 9, 7], [7, 5, 9, 7]],
    cockpit: [2, -6, 8, 12],
    chrome: true,
  },
  kart: {
    path: carShape((p) => {
      roundPathTo(p, -11, -7, 22, 14, 5);
      roundPathTo(p, -4, -10, 9, 4, 2);
      roundPathTo(p, -4, 6, 9, 4, 2);
    }),
    wheels: [[-12, -10, 8, 6], [7, -10, 8, 6], [-12, 4, 8, 6], [7, 4, 8, 6]],
    cockpit: [-1, -4, 7, 8],
  },
  hover: {
    path: carShape((p) => {
      p.moveTo(19, 0);
      p.quadraticCurveTo(10, -10, -12, -10);
      p.quadraticCurveTo(-19, -9, -19, 0);
      p.quadraticCurveTo(-19, 9, -12, 10);
      p.quadraticCurveTo(10, 10, 19, 0);
      p.closePath();
    }),
    wheels: [],
    cockpit: [1, -6, 9, 12],
    hover: true,
  },
};

/* the livery is painted inside the shell, so it can run over the edges */
function paintLivery(g, kind, trim) {
  g.fillStyle = trim;
  if (kind === 'split') {
    g.fillRect(-2, -16, 28, 32);
  } else if (kind === 'chevron') {
    for (let i = 0; i < 3; i++) {
      const x = 12 - i * 6;
      g.beginPath();
      g.moveTo(x, -7);
      g.lineTo(x + 4, 0);
      g.lineTo(x, 7);
      g.lineTo(x - 3, 7);
      g.lineTo(x + 1, 0);
      g.lineTo(x - 3, -7);
      g.closePath();
      g.fill();
    }
  } else if (kind === 'checker') {
    for (let row = 0; row < 2; row++) {
      for (let i = 0; i < 5; i++) {
        if ((i + row) % 2) continue;
        g.fillRect(-14 + i * 5, -6 + row * 6, 5, 6);
      }
    }
  } else if (kind === 'flame') {
    g.beginPath();
    g.moveTo(18, 0);
    for (let i = 0; i < 4; i++) {
      const x = 17 - i * 6;
      g.lineTo(x - 3, -6 - (i % 2) * 2);
      g.lineTo(x - 5, 0);
      g.lineTo(x - 3, 6 + (i % 2) * 2);
    }
    g.lineTo(-8, 0);
    g.closePath();
    g.fill();
  } else if (kind === 'dots') {
    for (let i = 0; i < 3; i++) {
      g.beginPath();
      g.arc(8 - i * 7, 0, 2.2, 0, TAU);
      g.fill();
    }
  } else if (kind === 'wave') {
    g.beginPath();
    g.moveTo(-20, -8);
    g.quadraticCurveTo(2, -2, 20, -8);
    g.lineTo(20, -4);
    g.quadraticCurveTo(2, 2, -20, -4);
    g.closePath();
    g.fill();
  } else {
    g.fillRect(-22, -3.5, 46, 3);
    g.fillRect(-22, 2, 46, 1.4);
  }
}

function drawCarShell(g, racer, speed) {
  const setup = racer.car || {};
  const spec = CAR_SHELLS[setup.body] || CAR_SHELLS.gt;
  const trim = setup.trim || '#f4f8ff';
  const livery = setup.livery || 'stripe';

  // wheels tuck under the shell, so they go down first
  if (spec.wheels.length) {
    g.fillStyle = '#04060d';
    for (const [x, y, w, h] of spec.wheels) roundPathTo(g, x, y, w, h, 2.4);
    g.fill();
    g.fillStyle = 'rgba(190,215,255,0.5)';
    for (const [x, y, w, h] of spec.wheels) {
      g.fillRect(x + w * 0.28, y + h * 0.34, w * 0.34, h * 0.32);
    }
  }

  // the hover car floats on a pair of glowing skids instead
  if (spec.hover) {
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.fillStyle = hexA(trim, 0.45);
    roundPathTo(g, -17, -9, 28, 5, 2.5);
    g.fill();
    roundPathTo(g, -17, 4, 28, 5, 2.5);
    g.fill();
    g.restore();
  }

  // wings and bumpers wear the trim colour
  if (spec.wing) {
    g.fillStyle = trim;
    for (const w of spec.wing) g.fill(w);
    g.strokeStyle = 'rgba(2,4,10,0.55)';
    g.lineWidth = 1.2;
    for (const w of spec.wing) g.stroke(w);
  }

  // shell: bright top edge, the racer's colour, a shaded skirt
  const grad = g.createLinearGradient(0, -12, 0, 12);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.16, racer.color);
  grad.addColorStop(0.62, racer.color);
  grad.addColorStop(1, 'rgba(4,6,14,0.92)');
  g.fillStyle = grad;
  g.fill(spec.path);
  g.strokeStyle = 'rgba(2,4,10,0.7)';
  g.lineWidth = 2;
  g.stroke(spec.path);

  // livery, panel lines and a highlight, all clipped to the shell
  g.save();
  g.clip(spec.path);
  paintLivery(g, livery, trim);
  g.strokeStyle = 'rgba(4,7,16,0.28)';
  g.lineWidth = 0.8;
  g.beginPath();
  g.moveTo(-2, -13);
  g.lineTo(-2, 13);
  g.moveTo(11, -13);
  g.lineTo(11, 13);
  g.stroke();
  g.fillStyle = 'rgba(255,255,255,0.3)';
  g.beginPath();
  g.ellipse(-1, -8.5, 12, 1.7, 0, 0, TAU);
  g.fill();
  g.restore();

  // canopy, with a windscreen glint
  const [cx, cy, cw, ch] = spec.cockpit;
  g.fillStyle = 'rgba(8,14,32,0.82)';
  roundPathTo(g, cx, cy, cw, ch, Math.min(3, ch / 3));
  g.fill();
  g.fillStyle = 'rgba(160,225,255,0.45)';
  g.fillRect(cx + cw * 0.62, cy + ch * 0.2, 1.6, ch * 0.6);

  // nose lights
  const lights = spec.lights || [[15, -5], [15, 5]];
  g.fillStyle = 'rgba(255,248,214,0.95)';
  for (const [lx, ly] of lights) {
    g.beginPath();
    g.arc(lx, ly, 1.5, 0, TAU);
    g.fill();
  }

  // a roll cage on the buggy
  if (spec.cage) {
    g.strokeStyle = 'rgba(6,9,18,0.85)';
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(-6, -9);
    g.lineTo(-6, 9);
    g.moveTo(0, -9);
    g.lineTo(0, 9);
    g.stroke();
  }

  // chrome bumpers on the classic
  if (spec.chrome) {
    g.fillStyle = trim;
    roundPathTo(g, 15, -8, 3, 16, 1.5);
    g.fill();
    roundPathTo(g, -19, -8, 3, 16, 1.5);
    g.fill();
  }

  // exhaust glow when it is really flying
  if (speed > 0.55) {
    g.save();
    g.globalCompositeOperation = 'lighter';
    const flare = g.createRadialGradient(-20, 0, 1, -20, 0, 6 + speed * 7);
    flare.addColorStop(0, hexA(trim, 0.55 * speed));
    flare.addColorStop(1, hexA(trim, 0));
    g.fillStyle = flare;
    g.beginPath();
    g.arc(-20, 0, 6 + speed * 7, 0, TAU);
    g.fill();
    g.restore();
  }
}

function drawCar(car) {
  const tr = race.track;
  const scale = tr.carScale;
  const p = trackAt(tr, car.dist);
  const off = tr.lanes[car.lane] + car.slip * 14 * (tr.half / HALF);
  const x = p.x + Math.cos(p.ang + Math.PI / 2) * off;
  const y = p.y + Math.sin(p.ang + Math.PI / 2) * off;
  const rot = p.ang + (car.spin > 0 ? car.spinAngle : car.slip * 0.22);
  const c = car.look || car.racer;
  const speed = Math.min(1, Math.max(0, car.v / (car.top || V_MAX)));

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(scale, scale);

  // light rides on top of the scene, so these are all additive
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  const head = ctx.createLinearGradient(16, 0, 96, 0);
  head.addColorStop(0, 'rgba(255,246,214,0.3)');
  head.addColorStop(1, 'rgba(255,246,214,0)');
  ctx.fillStyle = head;
  ctx.beginPath();
  ctx.moveTo(15, -8);
  ctx.lineTo(96, -28 - speed * 14);
  ctx.lineTo(96, 28 + speed * 14);
  ctx.lineTo(15, 8);
  ctx.closePath();
  ctx.fill();

  const under = ctx.createRadialGradient(-2, 3, 2, -2, 3, 30);
  under.addColorStop(0, hexA(c.color, 0.6));
  under.addColorStop(1, hexA(c.color, 0));
  ctx.fillStyle = under;
  ctx.beginPath();
  ctx.ellipse(-2, 3, 30, 22, 0, 0, TAU);
  ctx.fill();

  // tail lights, brighter the faster it is going
  const tail = ctx.createRadialGradient(-19, 0, 1, -19, 0, 12 + speed * 6);
  tail.addColorStop(0, 'rgba(255,64,96,' + (0.55 + speed * 0.4) + ')');
  tail.addColorStop(1, 'rgba(255,64,96,0)');
  ctx.fillStyle = tail;
  ctx.beginPath();
  ctx.arc(-19, 0, 12 + speed * 6, 0, TAU);
  ctx.fill();
  ctx.restore();

  // shadow, then the racer's own car
  ctx.beginPath();
  ctx.ellipse(1, 5, 18, 12, 0, 0, TAU);
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fill();

  drawCarShell(ctx, c, speed);

  // the car you are driving wears a glowing ring
  if (car.isPlayer) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'rgba(182,255,61,0.85)';
    ctx.lineWidth = 1.8;
    ctx.shadowColor = '#b6ff3d';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.ellipse(0, 1, 23, 17, 0, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

function render() {
  const r = race;
  if (!r) return;
  const tr = r.track;
  const th = tr.theme;
  const zoom = tr.zoom;
  const viewW = W / zoom;
  const viewH = H / zoom;
  const left = Math.max(0, Math.min(W - viewW, r.cam.x - viewW / 2));
  const top = Math.max(0, Math.min(H - viewH, r.cam.y - viewH / 2));

  ctx.save();
  if (r.shake > 0.4) {
    ctx.translate((Math.random() - 0.5) * r.shake, (Math.random() - 0.5) * r.shake);
  }

  if (zoom > 1) {
    ctx.save();
    ctx.translate(-left * zoom, -top * zoom);
    ctx.scale(zoom, zoom);
    paintScene(ctx, tr);
    ctx.restore();
  } else {
    ctx.drawImage(sceneOf(tr), 0, 0, W, H);
  }

  // everything on the circuit is drawn in track coordinates
  ctx.save();
  ctx.translate(-left * zoom, -top * zoom);
  ctx.scale(zoom, zoom);

  // the lamps chase each other around the circuit
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = th.glow;
  for (const l of tr.lights) {
    const pulse = 0.5 + 0.5 * Math.sin(r.time * 3.4 + l.ph);
    ctx.globalAlpha = 0.12 + pulse * 0.22;
    ctx.beginPath();
    ctx.arc(l.x, l.y, 7 + pulse * 5, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 0.55 + pulse * 0.45;
    ctx.beginPath();
    ctx.arc(l.x, l.y, 1.6 + pulse * 1.6, 0, TAU);
    ctx.fill();
  }
  ctx.restore();

  ctx.lineCap = 'round';
  for (const mark of r.marks) {
    ctx.globalAlpha = Math.min(0.34, mark.life * 0.16);
    ctx.strokeStyle = '#a9c4ea';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(mark.x - Math.cos(mark.ang) * 4, mark.y - Math.sin(mark.ang) * 4);
    ctx.lineTo(mark.x + Math.cos(mark.ang) * 4, mark.y + Math.sin(mark.ang) * 4);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  for (const car of r.cars) if (!car.isPlayer) drawCar(car);
  drawCar(r.player);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const p of r.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  ctx.globalAlpha = 1;
  ctx.restore();

  if (r.phase === 'countdown') {
    drawStartLights(Math.max(0, Math.min(3, 4 - Math.ceil(r.countdown))), false);
  } else if (r.goFlash > 0) {
    drawStartLights(3, true);
    ctx.save();
    ctx.globalAlpha = Math.min(1, r.goFlash * 1.6);
    bigText('GO!', CX, CY + 116, 82, '#3dff9e');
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
    bigText('OOPS!', CX, 150, 86, '#ff2ea6');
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
  const coming = safeSpeed(race.track, p.dist, GAUGE_WINDOW, GAUGE_DECEL, p);
  const top = p.top || V_MAX;

  hudLap.textContent = lap + '/' + state.laps;
  hudPos.textContent = ordinal(rankOf(p));
  gaugeFill.style.width = Math.round(Math.min(1, p.v / top) * 100) + '%';
  gaugeTick.style.left = Math.round(Math.min(1, coming / top) * 100) + '%';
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
  if (screen === 'track') buildTrackGrid();
  if (screen === 'garage') openGarage();
  if (screen === 'setup') openSetup();
  if (screen === 'builder') updateBuilder();
  if (screen === 'race') input.gas = false;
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
    card.className = 'card racer-card';
    card.dataset.index = String(i);
    // each racer carries their own theme colour: chip, avatar, glow, selection
    card.style.setProperty('--rc', r.color);
    card.style.setProperty('--rc-glow', r.color + '66');
    card.style.setProperty('--rc-wash', r.color + '33');
    card.innerHTML =
      `<span class="avatar" style="background:radial-gradient(circle at 32% 24%, ${r.color}aa, ${r.color}2e 62%, rgba(5, 7, 14, 0.96));` +
      ` border-color:${r.color}99; box-shadow:0 0 22px ${r.color}55, inset 0 0 18px ${r.color}30">${r.emoji}</span>` +
      `<span class="card-theme">${r.theme}</span>` +
      `<span class="card-name">${r.name}</span>` +
      `<span class="card-sub">the ${r.species}</span>`;
    // a little portrait of the car they turn up in
    const thumb = document.createElement('canvas');
    thumb.className = 'car-thumb';
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    thumb.width = Math.round(84 * dpr);
    thumb.height = Math.round(36 * dpr);
    const tg = thumb.getContext('2d');
    tg.setTransform(dpr, 0, 0, dpr, 0, 0);
    tg.translate(42, 18);
    tg.scale(1.15, 1.15);
    drawCarShell(tg, r, 0);
    card.insertBefore(thumb, card.querySelector('.card-theme'));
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

  // your own circuit, or the way into the builder if you have not laid one yet
  const mine = document.createElement('button');
  mine.type = 'button';
  mine.className = 'card track-card card-build';
  mine.dataset.index = '-1';
  mine.innerHTML =
    `<span class="track-chip">${customTrack ? trackSvg(customTrack) : '🔧'}</span>` +
    `<span class="card-pack">Builder Kit</span>` +
    `<span class="card-name">My Track</span>` +
    `<span class="card-sub">${customTrack ? 'Race the circuit you built' : 'Build your own neon circuit'}</span>`;
  mine.addEventListener('click', () => {
    Sound.click();
    if (customTrack) selectTrack(-1);
    else go('builder');
  });
  trackGrid.appendChild(mine);

  trackGrid.querySelectorAll('.card').forEach((el) => {
    el.classList.toggle('is-selected', Number(el.dataset.index) === state.trackIndex);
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
    .slice(0, 12)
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
    (p.spins ? ` · ${p.spins} spin${p.spins > 1 ? 's' : ''} — lift off earlier next time!` : ' · no spins, smooth driving!');

  document.getElementById('result-place').textContent = ordinal(place);
  document.getElementById('result-time').textContent = p.finishedAt.toFixed(1) + 's';
  document.getElementById('result-lap').textContent = best ? best.toFixed(1) + 's' : '—';

  const goldEl = document.getElementById('result-gold');
  const cupEl = document.getElementById('result-cup');
  const garageBtn = document.getElementById('btn-garage');
  const newWorldBtn = document.getElementById('btn-newtrack');
  const againBtn = document.getElementById('btn-again');
  const nextBtn = document.getElementById('btn-nextrace');
  const run = state.run;
  const careerMode = state.mode === 'career';

  document.querySelector('#screen-result .result-stats').hidden = false;
  goldEl.hidden = true;
  cupEl.hidden = true;
  garageBtn.hidden = !careerMode;
  newWorldBtn.hidden = careerMode;
  nextBtn.hidden = true;
  againBtn.textContent = 'Race again';
  againBtn.classList.add('btn-go');

  if (careerMode) {
    // every career race pays a purse; a spin-free run pays a bonus on top
    const clean = p.spins === 0;
    const purse = raceGold(run && run.kind === 'race' ? run.race : null, place, clean);
    career.gold += purse;
    goldEl.hidden = false;
    goldEl.textContent = '🪙 +' + purse + ' gold' + (clean ? ' · clean race bonus' : '');
    if (run && run.kind === 'race') {
      if (place < (career.done[run.race.id] || 4)) career.done[run.race.id] = place;
      career.tries[run.race.id] = Math.min(raceTries(run.race), (career.tries[run.race.id] || 0) + 1);
    }
    saveCareer();
  }

  // a win (or the third try) opens the next rung, so offer it here
  if (careerMode && run && run.kind === 'race') {
    const at = CAREER_RACES.indexOf(run.race);
    const next = CAREER_RACES[at + 1];
    if (next && raceUnlocked(at + 1)) {
      nextBtn.hidden = false;
      againBtn.classList.remove('btn-go');
    } else if (next) {
      cupEl.hidden = false;
      cupEl.textContent = 'Try ' + career.tries[run.race.id] + ' of ' + raceTries(run.race) +
        ' · ' + next.name + ' opens on a win or ' + raceTries(run.race) + ' tries';
    }
  }

  if (run && run.kind === 'cup') {
    run.places.push(place);
    run.points += CUP_POINTS[Math.min(2, place - 1)];
    if (run.round < run.cup.worlds.length - 1) {
      cupEl.hidden = false;
      cupEl.textContent = '🏆 ' + run.cup.name + ' · race ' + (run.round + 1) +
        ' of ' + run.cup.worlds.length + ' · ' + run.points + ' pts';
      againBtn.textContent = 'Next race ›';
    } else {
      paintCupResult(run);
    }
  }

  go('result');
}

/* ---------------- track builder ----------------
   A board of track pieces: every tap lays the next piece nose to tail and the
   loop closes by itself the moment the nose comes back beside the tail. The
   boxes become the vertices of the same rounded-polygon circuit the worlds
   use, so a track you built races exactly like one out of the box.

   Four board sizes. A finer grid means shorter pieces, so the finished
   circuit is drawn as a narrower ribbon — that is what buildTrack works out. */
const BUILD_SIZES = [
  { id: 'small', label: 'Small', cols: 10, rows: 20 },
  { id: 'medium', label: 'Medium', cols: 20, rows: 40 },
  { id: 'large', label: 'Large', cols: 40, rows: 80 },
  { id: 'huge', label: 'Huge', cols: 80, rows: 160 },
];

const BUILD = {
  size: BUILD_SIZES[0],
  cols: BUILD_SIZES[0].cols,
  rows: BUILD_SIZES[0].rows,
  cell: 170,
  path: [],
};

let customTrack = null;

function activeTrack() {
  if (state.trackIndex < 0 && customTrack) return customTrack;
  return BUILT[Math.max(0, state.trackIndex)];
}

const builderBoard = document.getElementById('builder-board');
const boardCtx = builderBoard.getContext('2d');
const boardWrap = document.getElementById('builder-board-wrap');
const builderSvg = document.getElementById('builder-svg');
const builderStats = document.getElementById('builder-stats');
const builderSizes = document.getElementById('builder-sizes');
const btnBuilderRace = document.getElementById('btn-builder-race');

let boardPitch = 18;
let painting = false;

function startCell() {
  return { c: Math.floor(BUILD.cols / 2), r: Math.floor(BUILD.rows / 2) };
}

BUILD.path = [startCell()];

function pathHas(c, r) {
  return BUILD.path.some((p) => p.c === c && p.r === r);
}

function touching(a, b) {
  return Math.abs(a.c - b.c) + Math.abs(a.r - b.r) === 1;
}

function loopClosed() {
  const p = BUILD.path;
  return p.length >= 4 && touching(p[p.length - 1], p[0]);
}

function buildCustomLoop() {
  const cell = BUILD.cell;
  const verts = BUILD.path.map((p) => [p.c * cell, p.r * cell]);
  const n = verts.length;
  // every bend takes the biggest radius the two pieces either side allow
  const radii = verts.map((v, i) => {
    const prev = verts[(i - 1 + n) % n];
    const next = verts[(i + 1) % n];
    const a = Math.hypot(v[0] - prev[0], v[1] - prev[1]);
    const b = Math.hypot(next[0] - v[0], next[1] - v[1]);
    return Math.min(a, b) * 0.45;
  });
  customTrack = buildTrack({
    id: 'custom',
    name: 'My Neon Track',
    pack: 'Builder Kit',
    blurb: BUILD.path.length + ' pieces you laid yourself',
    theme: 'neon',
    fineGrid: true,
    shape: () => roundedPolygon(verts, radii),
  });
}

/* ---------------- the board ----------------
   Drawn on a canvas: even the huge board is 12,800 pieces, which is far too
   many buttons. Cells stay at a tappable size and the board scrolls. */
/* When the panel is wider than it is tall — a phone on its side, a desktop
   window — an upright board is mostly empty space, so it is laid on its side
   and the cells stay big. Nothing moves in the game itself: only the way the
   board is drawn, and the way a tap maps back to a cell. */
function boardDims() {
  const wide = boardWrap.clientWidth > boardWrap.clientHeight * 1.15;
  const rotate = wide && BUILD.rows > BUILD.cols;
  return rotate
    ? { rotate: true, cols: BUILD.rows, rows: BUILD.cols }
    : { rotate: false, cols: BUILD.cols, rows: BUILD.rows };
}

let boardView = boardDims();

function cellPos(p) {
  return boardView.rotate ? [BUILD.rows - 1 - p.r, p.c] : [p.c, p.r];
}

function boardPitchFor() {
  const availW = Math.max(120, boardWrap.clientWidth - 12);
  const availH = Math.max(120, boardWrap.clientHeight - 12);
  const fit = Math.min(availW / boardView.cols, availH / boardView.rows);
  return Math.max(11, Math.min(30, fit));
}

function neighbours(p) {
  return [
    { c: p.c + 1, r: p.r },
    { c: p.c - 1, r: p.r },
    { c: p.c, r: p.r + 1 },
    { c: p.c, r: p.r - 1 },
  ].filter((n) => n.c >= 0 && n.r >= 0 && n.c < BUILD.cols && n.r < BUILD.rows);
}

function paintBoard() {
  boardView = boardDims();
  boardPitch = boardPitchFor();
  const pitch = boardPitch;
  const cssW = boardView.cols * pitch;
  const cssH = boardView.rows * pitch;
  // a huge board keeps a 1:1 backing store so it stays a sensible size in memory
  const zoom = cssW * cssH > 480000 ? 1 : Math.min(2, window.devicePixelRatio || 1);

  builderBoard.width = Math.round(cssW * zoom);
  builderBoard.height = Math.round(cssH * zoom);
  builderBoard.style.width = cssW + 'px';
  builderBoard.style.height = cssH + 'px';

  const g = boardCtx;
  g.setTransform(zoom, 0, 0, zoom, 0, 0);
  g.fillStyle = '#05070f';
  g.fillRect(0, 0, cssW, cssH);

  // the peg grid the pieces snap onto
  g.strokeStyle = 'rgba(120,190,255,0.16)';
  g.lineWidth = 1;
  g.beginPath();
  for (let c = 1; c < boardView.cols; c++) {
    const x = Math.round(c * pitch) + 0.5;
    g.moveTo(x, 0);
    g.lineTo(x, cssH);
  }
  for (let r = 1; r < boardView.rows; r++) {
    const y = Math.round(r * pitch) + 0.5;
    g.moveTo(0, y);
    g.lineTo(cssW, y);
  }
  g.stroke();

  const closed = loopClosed();
  const head = BUILD.path[BUILD.path.length - 1];
  const cx = (p) => (cellPos(p)[0] + 0.5) * pitch;
  const cy = (p) => (cellPos(p)[1] + 0.5) * pitch;

  // boxes the next piece can go in
  if (!closed) {
    g.fillStyle = 'rgba(34,232,255,0.10)';
    for (const n of neighbours(head)) {
      if (!pathHas(n.c, n.r)) {
        const spot = cellPos(n);
        g.fillRect(spot[0] * pitch + 1, spot[1] * pitch + 1, pitch - 2, pitch - 2);
      }
    }
  }

  // the pieces laid so far, drawn as one strip of track
  if (BUILD.path.length > 1) {
    g.beginPath();
    BUILD.path.forEach((p, i) => (i ? g.lineTo(cx(p), cy(p)) : g.moveTo(cx(p), cy(p))));
    if (closed) g.closePath();
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.strokeStyle = 'rgba(255,46,166,0.35)';
    g.lineWidth = Math.max(5, pitch * 1.05);
    g.stroke();
    g.strokeStyle = '#ff6fc4';
    g.lineWidth = Math.max(1.5, pitch * 0.3);
    g.stroke();
  }

  // the start box, and a ring around the piece you lay from
  g.fillStyle = '#b6ff3d';
  g.beginPath();
  g.arc(cx(BUILD.path[0]), cy(BUILD.path[0]), Math.max(3, pitch * 0.28), 0, TAU);
  g.fill();
  if (!closed) {
    g.strokeStyle = '#ffffff';
    g.lineWidth = Math.max(1.5, pitch * 0.14);
    g.beginPath();
    g.arc(cx(head), cy(head), Math.max(3.5, pitch * 0.36), 0, TAU);
    g.stroke();
  }
}

function builderPreview() {
  const cell = BUILD.cell;
  const pts = BUILD.path.map((p) => [p.c * cell, p.r * cell]);
  const closed = loopClosed();
  if (closed) buildCustomLoop();

  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const [x, y] of pts) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const pad = 22;
  const boxW = 300;
  const boxH = 150;
  const spanX = Math.max(maxX - minX, 1);
  const spanY = Math.max(maxY - minY, 1);
  const scale = Math.min((boxW - pad * 2) / spanX, (boxH - pad * 2) / spanY);
  const offX = pad + (boxW - pad * 2 - spanX * scale) / 2;
  const offY = pad + (boxH - pad * 2 - spanY * scale) / 2;
  const mapped = pts.map(([x, y]) => [
    offX + (x - minX) * scale,
    offY + (y - minY) * scale,
  ]);

  let d = mapped.map(([x, y], i) => (i ? 'L' : 'M') + x.toFixed(1) + ',' + y.toFixed(1)).join(' ');
  if (closed) d += ' Z';
  const rim = THEMES.neon.rim;

  let dots = '';
  mapped.forEach(([x, y], i) => {
    dots += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' +
      (i === 0 ? 5 : 3) + '" fill="' + (i === 0 ? '#b6ff3d' : '#ff2ea6') + '"/>';
  });

  builderSvg.innerHTML =
    '<svg viewBox="0 0 300 150" class="track-shape" aria-hidden="true">' +
    '<path d="' + d + '" fill="none" stroke="' + rim + '" stroke-opacity="0.18" stroke-width="18" ' +
    'stroke-linejoin="round" stroke-linecap="round"/>' +
    '<path d="' + d + '" fill="none" stroke="' + rim + '" stroke-width="6" ' +
    'stroke-linejoin="round" stroke-linecap="round" ' +
    (closed ? '' : 'stroke-dasharray="11 9"') + '/>' +
    dots + '</svg>';

  builderStats.textContent = closed
    ? BUILD.size.label + ' board · ' + BUILD.path.length + ' pieces · loop closed — ready to race!'
    : BUILD.size.label + ' board · ' + BUILD.path.length + ' piece' +
      (BUILD.path.length === 1 ? '' : 's') + ' · tap or drag beside the white ring';
  btnBuilderRace.disabled = !closed;
}

function revealHead() {
  const p = BUILD.path[BUILD.path.length - 1];
  const spot = cellPos(p);
  const x = (spot[0] + 0.5) * boardPitch;
  const y = (spot[1] + 0.5) * boardPitch;
  const pad = boardPitch * 2;
  if (x < boardWrap.scrollLeft + pad) boardWrap.scrollLeft = Math.max(0, x - pad);
  else if (x > boardWrap.scrollLeft + boardWrap.clientWidth - pad) {
    boardWrap.scrollLeft = x - boardWrap.clientWidth + pad;
  }
  if (y < boardWrap.scrollTop + pad) boardWrap.scrollTop = Math.max(0, y - pad);
  else if (y > boardWrap.scrollTop + boardWrap.clientHeight - pad) {
    boardWrap.scrollTop = y - boardWrap.clientHeight + pad;
  }
}

function updateBuilder() {
  paintBoard();
  builderPreview();
  revealHead();
}

function tapCell(c, r, drag) {
  if (c < 0 || r < 0 || c >= BUILD.cols || r >= BUILD.rows) return;

  if (loopClosed()) {
    if (!drag && BUILD.path[0].c === c && BUILD.path[0].r === r) {
      Sound.click();
      resetBuilder();
    }
    return;
  }

  const head = BUILD.path[BUILD.path.length - 1];
  if (head.c === c && head.r === r) {
    if (!drag && BUILD.path.length > 1) {
      BUILD.path.pop();
      Sound.beep(300, 0.08);
      updateBuilder();
    }
    return;
  }

  if (touching(head, { c, r }) && !pathHas(c, r)) {
    BUILD.path.push({ c, r });
    if (!drag) Sound.click();
  } else if (!drag && pathHas(c, r)) {
    const i = BUILD.path.findIndex((p) => p.c === c && p.r === r);
    BUILD.path.length = i + 1;
    Sound.beep(360, 0.08);
  } else {
    return;
  }

  if (loopClosed() && !drag) Sound.beep(880, 0.16);
  updateBuilder();
}

function resetBuilder() {
  BUILD.path = [startCell()];
  updateBuilder();
}

function cellAt(clientX, clientY) {
  const rect = builderBoard.getBoundingClientRect();
  const col = Math.floor((clientX - rect.left) / boardPitch);
  const row = Math.floor((clientY - rect.top) / boardPitch);
  return boardView.rotate
    ? { c: row, r: BUILD.rows - 1 - col }
    : { c: col, r: row };
}

function renderSizeChips() {
  builderSizes.innerHTML = '';
  BUILD_SIZES.forEach((size) => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'size-chip' + (size.id === BUILD.size.id ? ' is-active' : '');
    chip.innerHTML = size.label + '<small>' + size.cols + ' × ' + size.rows + '</small>';
    chip.addEventListener('click', () => {
      if (size.id === BUILD.size.id) return;
      Sound.click();
      setBoardSize(size);
    });
    builderSizes.appendChild(chip);
  });
}

function setBoardSize(size) {
  BUILD.size = size;
  BUILD.cols = size.cols;
  BUILD.rows = size.rows;
  BUILD.path = [startCell()];
  renderSizeChips();
  updateBuilder();
  const spot = cellPos(BUILD.path[0]);
  boardWrap.scrollLeft = Math.max(0, (spot[0] + 0.5) * boardPitch - boardWrap.clientWidth / 2);
  boardWrap.scrollTop = Math.max(0, (spot[1] + 0.5) * boardPitch - boardWrap.clientHeight / 2);
}

builderBoard.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  painting = true;
  const cell = cellAt(e.clientX, e.clientY);
  tapCell(cell.c, cell.r);
  // keep receiving the drag even when the finger slides off the board
  try { builderBoard.setPointerCapture?.(e.pointerId); } catch (err) { /* no live pointer */ }
});

builderBoard.addEventListener('pointermove', (e) => {
  if (!painting) return;
  const cell = cellAt(e.clientX, e.clientY);
  tapCell(cell.c, cell.r, true);
});

['pointerup', 'pointercancel', 'pointerleave'].forEach((type) => {
  builderBoard.addEventListener(type, () => { painting = false; });
});

window.addEventListener('resize', () => {
  if (state.screen === 'builder') updateBuilder();
  if (state.screen === 'setup') paintSetupCars();
  if (state.screen === 'garage') {
    paintGarageCar();
    paintCarArts(garageCarsEl);
    paintCarArts(garageShopEl);
  }
});

document.getElementById('btn-open-builder').addEventListener('click', () => {
  Sound.click();
  go('builder');
});

document.getElementById('btn-builder-undo').addEventListener('click', () => {
  // on a closed loop this pulls the last piece off and reopens it for editing
  if (BUILD.path.length < 2) return;
  BUILD.path.pop();
  Sound.click();
  updateBuilder();
});

document.getElementById('btn-builder-clear').addEventListener('click', () => {
  Sound.click();
  resetBuilder();
});

btnBuilderRace.addEventListener('click', () => {
  if (!customTrack) return;
  Sound.click();
  state.trackIndex = -1;
  startRace();
  go('race');
});

renderSizeChips();
updateBuilder();

/* ---------------- wiring ---------------- */
document.getElementById('btn-play').addEventListener('click', () => {
  Sound.click();
  state.mode = 'quick';
  state.run = null;
  setLaps(3, true);
  go('racer');
});

document.getElementById('btn-career').addEventListener('click', () => {
  Sound.click();
  state.mode = 'career';
  state.run = null;
  go(career.setup ? 'garage' : 'setup');
});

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


/* ---------------- garage: the career hub ----------------
   The driver, the fitted car on a lit stage, its three tuning bars, the career
   ladder, the tournaments, the cars you own, the shop and a way to start over. */
const garageCanvas = document.getElementById('garage-car');
const garageRacersEl = document.getElementById('garage-racers');
const garageCarsEl = document.getElementById('garage-cars');
const garageShopEl = document.getElementById('garage-shop');
const garageCareerEl = document.getElementById('garage-career');
const garageRanksEl = document.getElementById('garage-ranks');
const garageCupsEl = document.getElementById('garage-cups');
const garageBarsEl = document.getElementById('garage-bars');
const garageGoldEl = document.getElementById('garage-gold');
const garageShopGoldEl = document.getElementById('garage-shop-gold');
const garageCarCountEl = document.getElementById('garage-car-count');
const garageProgressEl = document.getElementById('garage-progress');
const garageAvatarEl = document.getElementById('garage-avatar');
const garageRacerNameEl = document.getElementById('garage-racer-name');
const garageRacerThemeEl = document.getElementById('garage-racer-theme');
const garageCarNameEl = document.getElementById('garage-car-name');
const garageCarTagEl = document.getElementById('garage-car-tag');
const garageScreenEl = document.getElementById('screen-garage');
const garageResetRow = document.getElementById('garage-reset-row');
const garageResetConfirm = document.getElementById('garage-reset-confirm');

function statPct(v) {
  // ten tuning steps can double a part, so the bar is square-rooted to keep the
  // stock cars readable instead of leaving them all in the first fifth
  const t = Math.max(0, Math.min(1, (v - 0.8) / 1.2));
  return Math.round(Math.max(6, 100 * Math.sqrt(t)));
}

/* the car itself, drawn into any canvas: the garage stage and each card on the
   first-car picker use the same painter so a car looks the same in both */
function paintCarPreview(cvs, car) {
  const w = cvs.clientWidth;
  const h = cvs.clientHeight;
  if (!w || !h) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if (cvs.width !== Math.round(w * dpr) || cvs.height !== Math.round(h * dpr)) {
    cvs.width = Math.round(w * dpr);
    cvs.height = Math.round(h * dpr);
  }
  const g = cvs.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, h);
  const glow = g.createRadialGradient(w / 2, h * 0.6, 10, w / 2, h * 0.6, Math.max(w * 0.45, 90));
  glow.addColorStop(0, hexA(car.color, 0.24));
  glow.addColorStop(1, hexA(car.color, 0));
  g.fillStyle = glow;
  g.fillRect(0, 0, w, h);
  g.save();
  g.translate(w / 2, h * 0.58);
  const fit = Math.min(w / 78, h / 42);
  g.scale(fit, fit);
  g.fillStyle = 'rgba(0, 0, 0, 0.55)';
  g.beginPath();
  g.ellipse(0, 7, 25, 12, 0, 0, TAU);
  g.fill();
  drawCarShell(g, car, 0);
  g.restore();
}

function paintGarageCar() {
  paintCarPreview(garageCanvas, RACERS[career.fitted] || RACERS[0]);
}

function paintCarArts(root) {
  for (const cvs of root.querySelectorAll('[data-car-art]')) {
    paintCarPreview(cvs, RACERS[Number(cvs.dataset.carArt)] || RACERS[0]);
  }
}

function paintSetupCars() {
  paintCarArts(setupCarsEl);
}

function raceTrackName(race) {
  return race.track ? race.track.name : TRACKS[race.world].name;
}

function currentRung() {
  const at = CAREER_RACES.findIndex((r) => !career.done[r.id]);
  return at < 0 ? CAREER_RACES.length - 1 : at;
}

function rankChip(rank, i) {
  const first = i * RUNGS_PER_RANK;
  const won = CAREER_RACES.slice(first, first + RUNGS_PER_RANK)
    .filter((r) => career.done[r.id]).length;
  const locked = !raceUnlocked(first);
  return '<button class="rank-chip' + (i === state.viewRank ? ' is-on' : '') +
    (locked ? ' is-locked' : '') + '" type="button" data-rank="' + i + '"' +
    (locked ? ' disabled' : '') + ' style="--rank:' + RANKS[i].color + '">' +
    '<b>' + RANKS[i].name + '</b><small>' +
    (locked ? '🔒' : won + '/' + RUNGS_PER_RANK) + '</small></button>';
}

function careerRow(race, i) {
  const best = career.done[race.id];
  const prev = i > 0 ? CAREER_RACES[i - 1] : null;
  const locked = !raceUnlocked(i);
  const badge = locked ? '🔒' : best ? ['🥇', '🥈', '🥉'][best - 1] : '▶';
  const budget = locked ? raceTries(prev) : 0;
  const left = locked ? budget - (career.tries[prev.id] || 0) : 0;
  const sub = locked
    ? 'Win ' + prev.name + (left < budget
        ? ' · or ' + left + ' more ' + (left === 1 ? 'try' : 'tries')
        : ' to unlock')
    : raceTrackName(race) + ' · ' + race.laps + (race.laps > 1 ? ' laps' : ' lap') +
      (best ? ' · best ' + ordinal(best) : '');
  return '<button class="career-race' + (locked ? ' is-locked' : '') + '" type="button" data-race="' + i + '"' +
    (locked ? ' disabled' : '') + '>' +
    '<span class="cr-badge">' + badge + '</span>' +
    '<span class="cr-text"><b>' + race.name + '</b><small>' + sub + '</small></span>' +
    '<span class="cr-go">' + (locked ? 'Locked' : 'Race') + '</span>' +
  '</button>';
}

function cupCard(cup) {
  const locked = !cupUnlocked(cup);
  const best = career.cups[cup.id] || 0;
  const status = locked
    ? 'Finish ' + cup.need + ' career races to unlock'
    : best >= CUP_WIN_POINTS
      ? '🏆 won · best ' + best + ' pts'
      : best
        ? 'best ' + best + ' pts · ' + CUP_WIN_POINTS + ' wins it'
        : 'not raced yet · ' + CUP_WIN_POINTS + ' pts wins it';
  return '<button class="career-cup' + (locked ? ' is-locked' : '') + '" type="button" data-cup="' + cup.id + '"' +
    (locked ? ' disabled' : '') + '>' +
    '<b>🏆 ' + cup.name + '</b>' +
    '<small>' + cup.worlds.length + ' races · ' + cup.laps + ' laps each · win ' + cup.prize + '🪙</small>' +
    '<span>' + status + '</span>' +
  '</button>';
}

function carChip(i) {
  const fitted = i === career.fitted;
  return '<button class="gr-car is-owned' + (fitted ? ' is-on is-fitted' : '') + '" type="button" data-car="' + i + '">' +
    '<canvas class="gr-car-art" data-car-art="' + i + '" aria-hidden="true"></canvas>' +
    '<b>' + carName(i) + '</b><small>' + (fitted ? 'fitted' : 'tap to fit') + '</small></button>';
}

function shopCard(i) {
  const price = carPrice(i);
  const st = carStats(i);
  const afford = career.gold >= price;
  return '<button class="shop-car" type="button" data-buy="' + i + '"' + (afford ? '' : ' disabled') + '>' +
    '<canvas class="shop-car-art" data-car-art="' + i + '" aria-hidden="true"></canvas>' +
    '<b>' + carName(i) + '</b>' +
    '<span class="shop-bars"><i style="width:' + statPct(st.speed) + '%"></i>' +
      '<i style="width:' + statPct(st.accel) + '%"></i>' +
      '<i style="width:' + statPct(st.grip) + '%"></i></span>' +
    '<span class="shop-price">🪙 ' + price + '</span>' +
  '</button>';
}

function renderGarage() {
  const idx = career.fitted;
  const driver = RACERS[state.racerIndex];
  const st = carStats(idx);
  const lv = carLevels(idx);

  garageGoldEl.textContent = Math.round(career.gold);
  garageShopGoldEl.textContent = Math.round(career.gold);
  garageAvatarEl.textContent = driver.emoji;
  garageAvatarEl.style.background =
    'radial-gradient(circle at 35% 30%, ' + hexA(driver.color, 0.8) + ', ' +
    hexA(driver.color, 0.24) + ' 62%, rgba(6, 9, 18, 0.95))';
  garageRacerNameEl.textContent = driver.name;
  garageRacerThemeEl.textContent = driver.theme + ' · the ' + driver.species;
  garageCarNameEl.textContent = carName(idx);
  garageCarTagEl.textContent = 'fitted · ready to race';
  garageScreenEl.style.setProperty('--rc', RACERS[idx].color);
  garageCarCountEl.textContent = career.owned.length + ' of ' + RACERS.length;
  garageProgressEl.textContent = careerDoneCount() + ' of ' + CAREER_RACES.length + ' races · ' +
    CUPS.filter((c) => (career.cups[c.id] || 0) >= CUP_WIN_POINTS).length + ' of ' + CUPS.length + ' cups';

  const rows = [
    ['speed', 'Top speed', st.speed, lv[0]],
    ['accel', 'Acceleration', st.accel, lv[1]],
    ['grip', 'Cornering', st.grip, lv[2]],
  ];
  garageBarsEl.innerHTML = rows.map((row) => {
    const level = row[3];
    const maxed = level >= UP_MAX;
    const cost = upCost(level);
    const canUp = !maxed && career.gold >= cost;
    return '<div class="stat-line">' +
      '<span class="stat-label">' + row[1] + '</span>' +
      '<span class="stat-bar"><i style="width:' + statPct(row[2]) + '%"></i></span>' +
      '<span class="stat-pips" aria-label="level ' + level + ' of ' + UP_MAX + '">Lv ' +
        level + '/' + UP_MAX + '</span>' +
      '<button class="stat-up" type="button" data-up="' + row[0] + '"' + (canUp ? '' : ' disabled') + '>' +
        (maxed ? 'MAX' : cost + '🪙') + '</button>' +
    '</div>';
  }).join('');

  const view = state.viewRank == null ? Math.floor(currentRung() / RUNGS_PER_RANK) : state.viewRank;
  const first = view * RUNGS_PER_RANK;
  garageRanksEl.innerHTML = RANKS.map(rankChip).join('');
  garageCareerEl.innerHTML = CAREER_RACES.slice(first, first + RUNGS_PER_RANK)
    .map((race, k) => careerRow(race, first + k)).join('');
  garageCupsEl.innerHTML = CUPS.map(cupCard).join('');
  garageCarsEl.innerHTML = career.owned.map(carChip).join('');
  const forSale = RACERS.map((r, i) => i).filter((i) => !career.owned.includes(i));
  garageShopEl.innerHTML = forSale.length
    ? forSale.map(shopCard).join('')
    : '<p class="garage-empty">You own every car — legend! 🏆</p>';
  requestAnimationFrame(() => {
    paintCarArts(garageCarsEl);
    paintCarArts(garageShopEl);
  });

  for (let i = 0; i < garageRacersEl.children.length; i++) {
    garageRacersEl.children[i].classList.toggle('is-on', i === state.racerIndex);
  }
  paintGarageCar();
}

function openGarage() {
  if (!career.setup) {
    go('setup');
    return;
  }
  state.viewRank = Math.floor(currentRung() / RUNGS_PER_RANK);
  garageResetRow.hidden = false;
  garageResetConfirm.hidden = true;
  buildShelves();
  renderGarage();
  requestAnimationFrame(paintGarageCar);
}

function raceTrack(race) {
  if (!race.track) return BUILT[Math.max(0, race.world)];
  if (!race.built) race.built = buildTrack(race.track);
  return race.built;
}

function startCareerRace(race) {
  Sound.click();
  state.mode = 'career';
  state.run = { kind: 'race', race };
  if (race.world >= 0) state.trackIndex = race.world;
  setLaps(race.laps, true);
  startRace(raceTrack(race));
  go('race');
}

function startCup(cup) {
  Sound.click();
  state.mode = 'career';
  state.run = { kind: 'cup', cup, round: 0, points: 0, places: [] };
  state.trackIndex = cup.worlds[0];
  setLaps(cup.laps, true);
  startRace();
  go('race');
}

function advanceCup() {
  const run = state.run;
  run.round += 1;
  state.trackIndex = run.cup.worlds[run.round];
  setLaps(run.cup.laps, true);
  startRace();
  go('race');
}

/* the last cup race is in: pay the prize and make the results card the
   tournament's scoreboard */
function paintCupResult(run) {
  const cup = run.cup;
  const max = CUP_POINTS[0] * cup.worlds.length;
  const won = run.points >= CUP_WIN_POINTS;
  const prize = won ? cup.prize : cup.runner;
  career.gold += prize;
  career.cups[cup.id] = Math.max(career.cups[cup.id] || 0, run.points);
  state.run = { kind: 'cupDone', cup };
  saveCareer();

  document.getElementById('result-emoji').textContent = won ? '🏆' : '🥈';
  document.getElementById('result-title').textContent = cup.name + (won ? ' won!' : ' — runner-up!');
  document.getElementById('result-sub').textContent =
    run.places.map(ordinal).join(', ') + ' · ' + run.points + ' of ' + max + ' points';
  document.querySelector('#screen-result .result-stats').hidden = true;
  const goldEl = document.getElementById('result-gold');
  goldEl.hidden = false;
  goldEl.textContent = '🪙 +' + prize + ' cup prize';
  const cupEl = document.getElementById('result-cup');
  cupEl.hidden = false;
  cupEl.textContent = '🏆 ' + cup.name + (won ? ' · in the trophy cabinet' : ' · ' + CUP_WIN_POINTS + ' points wins it');
  document.getElementById('btn-garage').hidden = true;
  document.getElementById('btn-newtrack').hidden = true;
  document.getElementById('btn-nextrace').hidden = true;
  document.getElementById('btn-again').textContent = 'Back to garage';
}

/* the racer shelf in the garage */
function buildShelves() {
  if (garageRacersEl.children.length) return;
  garageRacersEl.innerHTML = RACERS.map((r, i) =>
    '<button class="gr-racer" type="button" data-racer="' + i + '" title="' + r.name + ' · ' + r.theme + '">' + r.emoji + '</button>'
  ).join('');
}

/* ---------------- career setup: racer, then first car ---------------- */
const setupRacersEl = document.getElementById('setup-racers');
const setupCarsEl = document.getElementById('setup-cars');
const setupStepEl = document.getElementById('setup-step');
const setupNoteEl = document.getElementById('setup-note');
const setupNextBtn = document.getElementById('setup-next');
const setupBackBtn = document.getElementById('setup-back');
const setupGoldEl = document.getElementById('setup-gold');

let setupStep = 1;
let setupRacer = -1;
let setupCar = -1;

function openSetup() {
  setupStep = 1;
  setupRacer = -1;
  setupCar = -1;
  setupRacersEl.innerHTML = RACERS.map((r, i) =>
    '<button class="setup-racer" type="button" data-pick-racer="' + i + '">' +
      '<span class="sr-emoji">' + r.emoji + '</span>' +
      '<b>' + r.name + '</b>' +
      '<small>' + r.theme + ' · the ' + r.species + '</small>' +
    '</button>'
  ).join('');
  setupCarsEl.innerHTML = RACERS.map((r, i) => {
    const st = carStats(i);
    return '<button class="setup-car" type="button" data-pick-car="' + i + '">' +
      '<canvas class="setup-car-art" data-car-art="' + i + '" aria-hidden="true"></canvas>' +
      '<b>' + carName(i) + '</b>' +
      '<small>' + (SHELL_NAMES[r.car.body] || 'GT') + ' · free' + '</small>' +
      '<span class="setup-bars"><i style="width:' + statPct(st.speed) + '%"></i>' +
        '<i style="width:' + statPct(st.accel) + '%"></i>' +
        '<i style="width:' + statPct(st.grip) + '%"></i></span>' +
    '</button>';
  }).join('');
  renderSetup();
}

function renderSetup() {
  const first = setupStep === 1;
  setupRacersEl.hidden = !first;
  setupCarsEl.hidden = first;
  if (!first) requestAnimationFrame(paintSetupCars);
  setupStepEl.textContent = first ? 'Step 1 of 2 · Pick your racer' : 'Step 2 of 2 · Pick your first car';
  setupNoteEl.textContent = first
    ? 'Who is driving your career?'
    : 'Your first car is free — pick the one you like best.';
  setupBackBtn.hidden = first;
  setupNextBtn.textContent = first ? 'Next ›' : 'Start my career ✓';
  setupNextBtn.disabled = first ? setupRacer < 0 : setupCar < 0;
  setupGoldEl.textContent = Math.round(career.gold);
  const racers = setupRacersEl.children;
  for (let i = 0; i < racers.length; i++) {
    racers[i].classList.toggle('is-on', i === setupRacer);
  }
  const cars = setupCarsEl.children;
  for (let i = 0; i < cars.length; i++) {
    cars[i].classList.toggle('is-on', i === setupCar);
  }
}

function finishSetup(carIndex) {
  Sound.click();
  career.setup = true;
  career.racer = state.racerIndex;
  career.owned = [carIndex];
  career.fitted = carIndex;
  career.ups = {};
  saveCareer();
  state.mode = 'career';
  state.run = null;
  go('garage');
}

function startNewCareer() {
  career.gold = 350;
  career.owned = [];
  career.fitted = 0;
  career.ups = {};
  career.done = {};
  career.cups = {};
  career.tries = {};
  career.racer = 0;
  career.setup = false;
  saveCareer();
  state.mode = 'career';
  state.run = null;
  state.racerIndex = 0;
  selectRacer(0, true);
  go('setup');
}

setupRacersEl.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-pick-racer]');
  if (!btn) return;
  Sound.click();
  setupRacer = Number(btn.dataset.pickRacer);
  state.racerIndex = setupRacer;
  selectRacer(setupRacer, true);
  renderSetup();
});

setupCarsEl.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-pick-car]');
  if (!btn) return;
  Sound.click();
  setupCar = Number(btn.dataset.pickCar);
  renderSetup();
});

setupBackBtn.addEventListener('click', () => {
  Sound.click();
  setupStep = 1;
  renderSetup();
  window.scrollTo(0, 0);
});

setupNextBtn.addEventListener('click', () => {
  if (setupStep === 1) {
    if (setupRacer < 0) return;
    Sound.click();
    setupStep = 2;
    renderSetup();
    window.scrollTo(0, 0);
  } else if (setupCar >= 0) {
    finishSetup(setupCar);
  }
});

/* ---------------- garage wiring ---------------- */
garageCarsEl.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-car]');
  if (!btn) return;
  const i = Number(btn.dataset.car);
  if (i === career.fitted) return;
  Sound.click();
  career.fitted = i;
  saveCareer();
  renderGarage();
});

garageShopEl.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-buy]');
  if (!btn) return;
  const i = Number(btn.dataset.buy);
  const price = carPrice(i);
  if (career.owned.includes(i) || career.gold < price) return;
  Sound.click();
  career.gold -= price;
  career.owned.push(i);
  career.fitted = i;
  saveCareer();
  renderGarage();
});

garageRacersEl.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-racer]');
  if (!btn) return;
  Sound.click();
  state.racerIndex = Number(btn.dataset.racer);
  career.racer = state.racerIndex;
  saveCareer();
  renderGarage();
});

garageBarsEl.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-up]');
  if (!btn) return;
  const key = btn.dataset.up === 'speed' ? 0 : btn.dataset.up === 'accel' ? 1 : 2;
  const lv = carLevels(career.fitted);
  if (lv[key] >= UP_MAX) return;
  const cost = upCost(lv[key]);
  if (career.gold < cost) return;
  career.gold -= cost;
  lv[key] += 1;
  career.ups[career.fitted] = lv;
  Sound.click();
  saveCareer();
  renderGarage();
});

garageRanksEl.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-rank]');
  if (!btn) return;
  Sound.click();
  state.viewRank = Number(btn.dataset.rank);
  renderGarage();
});

garageCareerEl.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-race]');
  if (!btn) return;
  const i = Number(btn.dataset.race);
  if (raceUnlocked(i)) startCareerRace(CAREER_RACES[i]);
});

garageCupsEl.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-cup]');
  if (!btn) return;
  const cup = CUPS.find((c) => c.id === btn.dataset.cup);
  if (cup && cupUnlocked(cup)) startCup(cup);
});

document.getElementById('garage-reset').addEventListener('click', () => {
  Sound.click();
  garageResetRow.hidden = true;
  garageResetConfirm.hidden = false;
});

document.getElementById('garage-reset-no').addEventListener('click', () => {
  Sound.click();
  garageResetConfirm.hidden = true;
  garageResetRow.hidden = false;
});

document.getElementById('garage-reset-yes').addEventListener('click', () => {
  Sound.click();
  startNewCareer();
});

/* the results button is the whole flow: next cup round, go again, or leave */
document.getElementById('btn-again').addEventListener('click', () => {
  Sound.click();
  const run = state.run;
  if (!run) {
    startRace();
    go('race');
  } else if (run.kind === 'cup') {
    advanceCup();
  } else if (run.kind === 'cupDone') {
    state.run = null;
    go('garage');
  } else {
    startCareerRace(run.race);
  }
});

document.getElementById('btn-nextrace').addEventListener('click', () => {
  const run = state.run;
  if (!run || run.kind !== 'race') return;
  const next = CAREER_RACES[CAREER_RACES.indexOf(run.race) + 1];
  if (next) startCareerRace(next);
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
  if (race.paused) Sound.beep(300, 0.1);
}

document.getElementById('btn-pause').addEventListener('click', togglePause);
document.getElementById('btn-resume').addEventListener('click', togglePause);
document.getElementById('btn-quit').addEventListener('click', () => {
  Sound.click();
  race.paused = false;
  pauseOverlay.hidden = true;
  state.run = null;
  go(state.mode === 'career' ? 'garage' : 'track');
});

const pedals = {
  gas: document.getElementById('btn-gas'),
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
selectRacer(career.racer, true);
selectTrack(0, true);
setLaps(state.laps, true);
requestAnimationFrame(loop);
