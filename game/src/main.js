// BRINEWAKE GRAND PRIX — a coastal kart racer.
// Hook: drift a ripple gate to lay a wake ribbon across the next apex,
// then cut through your own ribbon for a Wake Sling slingshot.
// 20 circuits / 40 layouts / 16 karts / 16 drivers / 160 named corners /
// 6 cups / 24 rounds / 72 medals / 8 items / 6 surfaces / 6 weathers.
import { CIRCUITS, KARTS, DRIVERS, ITEMS, CUPS, MODES, MEDALS, SURFACES, WEATHERS, COUNTS } from './data.js';

const cv = document.getElementById('game');
const ctx = cv.getContext('2d');
const statusEl = document.getElementById('status');
let W = 1280, H = 720;
function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  W = window.innerWidth; H = window.innerHeight;
  cv.width = W * dpr; cv.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize); resize();

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2;
function rng(seed) { let s = seed * 2654435761 >>> 0; return () => ((s = s * 1664525 + 1013904223 >>> 0) / 4294967296); }
function fmtTime(t) {
  if (!isFinite(t) || t == null) return '--:--.-';
  const m = Math.floor(t / 60), s = t - m * 60;
  return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1);
}

// ---------- save ----------
const save = JSON.parse(localStorage.getItem('brinewake') || '{}');
save.medals = save.medals || {}; save.best = save.best || {};
save.kart = save.kart ?? 12; save.driver = save.driver ?? 0;
function persist() { localStorage.setItem('brinewake', JSON.stringify(save)); }

// ---------- audio (synthesised, no files) ----------
let AC = null, engineOsc = null, engineGain = null, muted = false;
function audio() {
  if (AC) { if (AC.state === 'suspended') AC.resume(); return AC; }
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    engineOsc = AC.createOscillator(); engineGain = AC.createGain();
    engineOsc.type = 'sawtooth'; engineOsc.frequency.value = 60; engineGain.gain.value = 0;
    const f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 700;
    engineOsc.connect(f).connect(engineGain).connect(AC.destination); engineOsc.start();
  } catch (e) { AC = null; }
  return AC;
}
function beep(freq, dur, type = 'sine', vol = 0.12, slide = 0) {
  if (!audio() || muted) return;
  const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime;
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(AC.destination); o.start(t); o.stop(t + dur);
}
const sfx = {
  pickup: () => beep(880, 0.12, 'sine', 0.1, 440),
  pearl: () => beep(1320, 0.08, 'sine', 0.06, 220),
  boost: () => beep(220, 0.45, 'sawtooth', 0.1, 660),
  sling: () => { beep(520, 0.3, 'triangle', 0.14, 900); beep(1040, 0.35, 'sine', 0.1, 800); },
  gate: () => beep(660, 0.18, 'triangle', 0.1, 330),
  bump: () => beep(110, 0.15, 'square', 0.1, -60),
  spin: () => beep(900, 0.5, 'sine', 0.1, -700),
  count: () => beep(440, 0.15, 'square', 0.08),
  go: () => beep(880, 0.4, 'square', 0.1),
  finish: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => beep(f, 0.3, 'triangle', 0.12), i * 140)),
  click: () => beep(700, 0.05, 'sine', 0.05),
};

// ---------- track building (segment pseudo-3D) ----------
const SEG = 200;              // segment length (world units)
const RUMBLE = 3;
const ROAD_W = 2100;
const CAM_H = 1150, CAM_D = 0.84;
const DRAW = 170;

function buildTrack(circuitIdx, reverse) {
  const c = CIRCUITS[circuitIdx];
  const rand = rng(c.seed * (reverse ? 7 : 1) + 3);
  const corners = reverse
    ? [...c.corners].reverse().map(k => ({ name: k.name, curve: -k.curve, hill: k.hill }))
    : c.corners;
  const segs = [];
  let y = 0;
  const push = (curve, dy, meta) => {
    const n = segs.length;
    segs.push({
      i: n, curve, y1: y, y2: y + dy, sprites: [], items: [], pearls: [],
      gate: false, corner: meta?.corner ?? -1, cornerName: meta?.name ?? null,
      start: false, finish: false, color: Math.floor(n / RUMBLE) % 2,
    });
    y += dy;
  };
  // start straight with grid + finish line
  for (let i = 0; i < 44; i++) push(0, 0);
  segs[6].finish = true; segs[6].start = true;
  corners.forEach((corner, ci) => {
    const straight = 38 + Math.floor(rand() * 26);
    for (let i = 0; i < straight; i++) push(corner.curve * 0.12, corner.hill * 6);
    const len = 62 + Math.abs(corner.curve) * 11;
    for (let i = 0; i < len; i++) {
      const t = i / len, ease = Math.sin(t * Math.PI);
      push(corner.curve * ease, corner.hill * 26 * Math.cos(t * Math.PI),
        i === Math.floor(len / 2) ? { corner: ci, name: corner.name } : null);
    }
    // ripple gate at the corner exit: drift it to lay your wake ribbon
    segs[segs.length - 3].gate = true;
    segs[segs.length - 3].cornerName = corner.name;
    for (let i = 0; i < 18; i++) push(corner.curve * 0.2, 0);
  });
  for (let i = 0; i < 36; i++) push(0, -y / 36);
  // close the loop heights
  const total = segs.length;
  segs.forEach((s, i) => { s.y1 = lerp(s.y1, 0, i / total * 0.0); });
  // scenery, item rows, pearl lines (deterministic per circuit)
  const prop = c.theme.prop;
  segs.forEach((s, i) => {
    if (i % 4 === 0 && rand() < 0.85) s.sprites.push({ kind: prop, off: -(1.65 + rand() * 1.9), s: 0.8 + rand() * 0.9 });
    if (i % 4 === 2 && rand() < 0.85) s.sprites.push({ kind: prop, off: 1.65 + rand() * 1.9, s: 0.8 + rand() * 0.9 });
    if (i % 43 === 20) s.sprites.push({ kind: 'sign', off: s.curve >= 0 ? -2.2 : 2.2, s: 1, text: c.corners[Math.floor(i / 43) % 8].name });
    if (i % 96 === 60) for (let k = -1; k <= 1; k++) s.items.push({ x: k * 0.55, taken: false });
    if (i % 114 === 40) for (let k = 0; k < 5; k++) {
      const seg = segs[(i + k) % total];
      seg.pearls.push({ x: Math.sin(k * 1.2) * 0.5, taken: false });
    }
  });
  // minimap outline: closed loop whose radius follows each named corner
  const radii = corners.map(k => 0.66 + Math.abs(k.curve) * 0.075 + k.hill * 0.03);
  const norm = [];
  for (let i = 0; i < total; i++) {
    const f = i / total, pos = f * 8, i0 = Math.floor(pos) % 8, i1 = (i0 + 1) % 8;
    const r = lerp(radii[i0], radii[i1], pos - Math.floor(pos));
    const a = -Math.PI / 2 + f * TAU;
    norm.push([0.5 + Math.cos(a) * r * 0.46, 0.5 + Math.sin(a) * r * 0.46]);
  }
  return { circuit: c, idx: circuitIdx, reverse, segs, total, length: total * SEG, map: norm, corners };
}

// ---------- race state ----------
const S = {
  screen: 'title', mode: 'cup', cup: 0, round: 0, circuit: 0, reverse: false,
  difficulty: 1, // 0 rookie 1 pro 2 legend
  track: null, racers: [], player: null, time: 0, countdown: 0, state: 'menu',
  message: '', messageT: 0, cupPoints: {}, results: null, wakeScore: 0, wakeTimer: 0,
  buttons: [], hover: -1, shot: null, paused: false, finalStandings: null,
};
const DIFF = [
  { name: 'Rookie', ai: 0.92, rubber: 0.06 },
  { name: 'Pro', ai: 1.00, rubber: 0.045 },
  { name: 'Legend', ai: 1.05, rubber: 0.03 },
];
const POINTS = [15, 12, 10, 8, 6, 4, 2, 1];

function freshRacer(i, kart, driver, seed, randIn) {
  const rand = randIn || rng(seed);
  return {
    i, kart, driver, isPlayer: i === 0,
    dist: -i * SEG * 2.2, x: (i % 2 === 0 ? -0.45 : 0.45), speed: 0,
    lap: 1, finished: false, finishTime: 0, item: null, itemT: 0,
    boostT: 0, shieldT: 0, spinT: 0, slowT: 0, drift: 0, drifting: false,
    pearls: 0, slings: 0, chain: 0, ribbon: null, lapStart: 0, lapTimes: [],
    aiOff: (rand() - 0.5) * 0.9, aiSkill: 0.96 + rand() * 0.10, place: i + 1,
    hopT: 0, magnetT: 0, dazzleT: 0, trail: [],
  };
}
function makeRacers() {
  const racers = [];
  // a cup keeps the same 8 entrants (kart + driver) for all 4 rounds, so
  // championship points accumulate against the same rivals every round
  if (S.mode === 'cup' && S.cupRoster) {
    return S.cupRoster.map((entry, i) => freshRacer(i, KARTS[entry.kart], DRIVERS[entry.driver], entry.seed));
  }
  const usedKart = new Set([save.kart]), usedDriver = new Set([save.driver]);
  const rand = rng(S.circuit * 31 + S.round * 7 + 5);
  for (let i = 0; i < 8; i++) {
    let kart, driver;
    if (i === 0) { kart = KARTS[save.kart]; driver = DRIVERS[save.driver]; }
    else {
      do { kart = KARTS[Math.floor(rand() * 16)]; } while (usedKart.has(kart.id));
      do { driver = DRIVERS[Math.floor(rand() * 16)]; } while (usedDriver.has(driver.id));
      usedKart.add(kart.id); usedDriver.add(driver.id);
    }
    racers.push(freshRacer(i, kart, driver, S.circuit * 31 + i * 13 + 5, rand));
  }
  return racers;
}

function startRace(circuitIdx, reverse, mode) {
  S.circuit = circuitIdx; S.reverse = reverse; S.mode = mode;
  S.track = buildTrack(circuitIdx, reverse);
  if (mode !== 'cup') S.cupRoster = null;
  if (mode === 'cup' && S.round === 0) S.cupRoster = null; // fresh championship
  S.racers = makeRacers();
  if (mode === 'cup' && !S.cupRoster) {
    S.cupRoster = S.racers.map((r, i) => ({ kart: r.kart.id, driver: r.driver.id, seed: circuitIdx * 31 + i * 13 + 5 }));
  }
  S.player = S.racers[0];
  S.time = 0; S.countdown = 3.6; S.state = 'countdown'; S.paused = false;
  S.message = ''; S.results = null; S.wakeScore = 0; S.wakeTimer = 90; S.finishWait = 0;
  S.hazards = [];
  S.screen = 'race';
  statusEl.textContent = `Race at ${S.track.circuit.name}. ${S.track.circuit.place}.`;
}

function segAt(dist) {
  const t = S.track;
  const i = ((Math.floor(dist / SEG) % t.total) + t.total) % t.total;
  return t.segs[i];
}
function progressOf(r) { return (r.lap - 1) * S.track.length + r.dist; }
function updatePlaces() {
  [...S.racers].sort((a, b) => progressOf(b) - progressOf(a))
    .forEach((r, i) => { r.place = i + 1; });
}
function toast(msg, dur = 2.4) { S.message = msg; S.messageT = dur; }

function awardMedal(id) {
  if (!save.medals[id]) {
    save.medals[id] = true; persist();
    const m = MEDALS.find(m => m.id === id);
    if (m) toast('🏅 Medal: ' + m.name, 3.2);
  }
}

// ---------- input ----------
const keys = {};
window.addEventListener('keydown', e => {
  keys[e.code] = true; audio();
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (e.code === 'KeyM') muted = !muted;
  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (S.screen === 'race' && S.state === 'racing') S.paused = !S.paused;
    else if (S.screen !== 'title') S.screen = 'title';
  }
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyE') useItem(S.player);
  menuKeys(e.code);
});
window.addEventListener('keyup', e => { keys[e.code] = false; });
const touch = { left: false, right: false, gas: false, brake: false, drift: false };
let mouse = { x: 0, y: 0 };
cv.addEventListener('pointermove', e => { mouse = { x: e.clientX, y: e.clientY }; });
cv.addEventListener('pointerdown', e => {
  audio(); mouse = { x: e.clientX, y: e.clientY };
  for (const b of S.buttons) {
    if (mouse.x >= b.x && mouse.x <= b.x + b.w && mouse.y >= b.y && mouse.y <= b.y + b.h) {
      sfx.click(); b.fn(); return;
    }
  }
  touchPress(e.clientX, e.clientY, true);
});
cv.addEventListener('pointerup', e => touchPress(e.clientX, e.clientY, false));
function touchPress(x, y, down) {
  if (S.screen !== 'race') return;
  const zone = (zx, zy, zw, zh) => x >= zx && x <= zx + zw && y >= zy && y <= zy + zh;
  touch.left = down && zone(10, H - 130, 90, 90);
  touch.right = down && zone(115, H - 130, 90, 90);
  touch.drift = down && zone(W - 320, H - 130, 90, 90);
  touch.brake = down && zone(W - 215, H - 130, 90, 90);
  touch.gas = down && zone(W - 110, H - 130, 90, 90);
  if (down && zone(W - 320, H - 240, 90, 90)) useItem(S.player);
}

// ---------- items ----------
function giveItem(r) {
  if (r.item) return;
  // trailing racers draw stronger items, leaders draw defensive ones
  const pool = r.place <= 2 ? ['bubble', 'buoy', 'gale', 'magnet']
    : r.place <= 5 ? ITEMS.map(i => i.id)
    : ['gale', 'gale', 'spring', 'whirl', 'anchor', 'lantern', 'magnet', 'bubble'];
  r.item = pool[Math.floor(Math.random() * pool.length)];
  r.itemT = 0.6; // roulette spin
  if (r.isPlayer) sfx.pickup();
}
function useItem(r) {
  if (!r || !r.item || r.itemT > 0 || S.state !== 'racing') return;
  const id = r.item; r.item = null;
  const ahead = [...S.racers].filter(o => o !== r && progressOf(o) > progressOf(r))
    .sort((a, b) => progressOf(a) - progressOf(b))[0];
  const nearest = [...S.racers].filter(o => o !== r)
    .sort((a, b) => Math.abs(progressOf(a) - progressOf(r)) - Math.abs(progressOf(b) - progressOf(r)))[0];
  if (id === 'gale') { r.boostT = Math.max(r.boostT, 1.6); if (r.isPlayer) sfx.boost(); }
  if (id === 'spring') { r.hopT = 0.55; r.boostT = Math.max(r.boostT, 1.1); if (r.isPlayer) sfx.boost(); }
  if (id === 'bubble') r.shieldT = 6;
  if (id === 'magnet') r.magnetT = 6;
  if (id === 'buoy') S.hazards.push({ dist: r.dist - SEG, x: r.x, lap: r.lap, owner: r.i });
  if (id === 'anchor' && ahead) hitRacer(ahead, 'slow');
  if (id === 'whirl' && nearest) hitRacer(nearest, 'spin');
  if (id === 'lantern') S.racers.forEach(o => { if (o !== r) o.dazzleT = 2.2; });
  if (r.isPlayer) toast(ITEMS.find(i => i.id === id).name + '!', 1.4);
}
function hitRacer(r, kind) {
  if (r.shieldT > 0) { r.shieldT = 0; if (r.isPlayer) toast('Bubble Guard blocked it!', 1.6); return; }
  if (kind === 'spin') { r.spinT = 1.4; if (r.isPlayer) { sfx.spin(); toast('Whirlpool spin!', 1.6); } }
  if (kind === 'slow') { r.slowT = 2.4; if (r.isPlayer) toast('Anchor Snare!', 1.6); }
}

// ---------- Wake Sling ----------
// Drift through a ripple gate -> a wake ribbon is laid across the next
// apex (ahead of you, offset to the racing line). Cut through the ribbon
// zone and the slingshot fires. Miss it and the ribbon fades.
function layRibbon(r, gateSeg) {
  const aheadSegs = 55 + Math.floor(Math.random() * 25);
  const target = S.track.segs[(gateSeg.i + aheadSegs) % S.track.total];
  const apexX = clamp(-target.curve * 0.14, -0.65, 0.65);
  r.ribbon = {
    // absolute race progress (lap included) so a ribbon laid across the
    // start/finish line stays reachable after r.dist wraps to the next lap
    abs: progressOf(r) + aheadSegs * SEG, x: apexX, w: 0.62,
    born: S.time, corner: target.cornerName || 'the next apex',
  };
  if (r.isPlayer) { sfx.gate(); toast('Wake ribbon laid — cut it at ' + r.ribbon.corner + '!', 2.2); }
}
function checkRibbon(r) {
  if (!r.ribbon) return;
  const rb = r.ribbon;
  if (progressOf(r) >= rb.abs) {
    if (Math.abs(r.x - rb.x) <= rb.w) {
      r.chain++; r.slings++;
      r.boostT = Math.max(r.boostT, 1.5 + Math.min(1.2, r.chain * 0.25));
      if (r.isPlayer) {
        sfx.sling();
        S.wakeScore += 100 * r.chain;
        toast(`WAKE SLING x${r.chain}! +${Math.round(18 + r.chain * 4)} km/h`, 2.0);
      }
    } else if (r.isPlayer) { toast('Ribbon missed — chain lost', 1.4); r.chain = 0; }
    r.ribbon = null;
  }
}

// ---------- physics ----------
const MAXSPEED = 11800; // world units/s  (~212 km/h display)
function gripNow() {
  const c = S.track.circuit;
  return SURFACES[c.surface].grip * WEATHERS[c.weather].grip;
}
function updateRacer(r, dt) {
  const kart = r.kart;
  const seg = segAt(r.dist);
  const grip = gripNow() * (0.72 + kart.grip * 0.045);
  const topSpeed = MAXSPEED * (0.82 + kart.spd * 0.024) *
    (r.boostT > 0 ? 1.32 : 1) * (r.slowT > 0 ? 0.55 : 1) * (r.dazzleT > 0 ? 0.8 : 1);
  const accel = MAXSPEED * (0.16 + kart.acc * 0.02);
  r.boostT = Math.max(0, r.boostT - dt); r.shieldT = Math.max(0, r.shieldT - dt);
  r.slowT = Math.max(0, r.slowT - dt); r.dazzleT = Math.max(0, r.dazzleT - dt);
  r.magnetT = Math.max(0, r.magnetT - dt); r.hopT = Math.max(0, r.hopT - dt);
  r.itemT = Math.max(0, r.itemT - dt);

  if (r.spinT > 0) {
    r.spinT -= dt; r.speed = Math.max(0, r.speed - MAXSPEED * 0.9 * dt);
    r.drift = Math.sin(S.time * 14) * 1.4;
  } else if (r.isPlayer) {
    const gas = keys.ArrowUp || keys.KeyW || touch.gas;
    const brake = keys.ArrowDown || keys.KeyS || touch.brake;
    const left = keys.ArrowLeft || keys.KeyA || touch.left;
    const right = keys.ArrowRight || keys.KeyD || touch.right;
    const wantDrift = (keys.Space || touch.drift) && (left || right) && r.speed > MAXSPEED * 0.35;
    r.drifting = !!wantDrift;
    if (gas) r.speed += accel * dt * (r.boostT > 0 ? 1.5 : 1);
    else r.speed -= MAXSPEED * 0.10 * dt;
    if (brake) r.speed -= MAXSPEED * 0.55 * dt;
    const steer = (right ? 1 : 0) - (left ? 1 : 0);
    const steerPower = (r.drifting ? 2.5 + kart.drift * 0.16 : 1.55) * grip;
    r.x += steer * steerPower * dt * clamp(r.speed / MAXSPEED, 0, 1.15);
    r.drift = lerp(r.drift, r.drifting ? steer * (0.7 + kart.drift * 0.05) : steer * 0.25, dt * 8);
    if (r.drifting) r.speed -= MAXSPEED * 0.045 * dt; // drift scrubs a little speed
  } else {
    // AI: chase the racing line, pace from kart+driver+difficulty, mild rubber-band
    const diff = DIFF[S.difficulty];
    const gap = progressOf(S.player) - progressOf(r);
    const rubber = clamp(gap / (SEG * 220), -1, 1) * diff.rubber;
    const aiTop = topSpeed * diff.ai * r.aiSkill * r.driver.pace * (1 + rubber);
    const curveSlow = 1 - clamp(Math.abs(seg.curve) * 0.028, 0, 0.16) / grip;
    if (r.speed < aiTop * curveSlow) r.speed += accel * 0.92 * dt;
    else r.speed -= MAXSPEED * 0.22 * dt;
    const lineX = clamp(-seg.curve * 0.13 + r.aiOff, -0.85, 0.85);
    r.x += clamp(lineX - r.x, -dt * 1.4, dt * 1.4);
    r.drifting = Math.abs(seg.curve) > 2.6 && r.speed > MAXSPEED * 0.5;
    r.drift = lerp(r.drift, r.drifting ? Math.sign(seg.curve) * 0.8 : 0, dt * 5);
    if (r.item && Math.random() < dt * 0.25) useItem(r);
  }
  // centrifugal push + offroad
  r.x -= seg.curve * clamp(r.speed / MAXSPEED, 0, 1.2) * dt * (r.drifting ? 0.10 : 0.30) / grip;
  const offroad = Math.abs(r.x) > 1.05 && r.hopT <= 0;
  if (offroad) r.speed -= MAXSPEED * (0.34 + SURFACES[S.track.circuit.surface].drag) * dt;
  r.x = clamp(r.x, -2.1, 2.1);
  r.speed = clamp(r.speed, 0, topSpeed * 1.05);
  const prevDist = r.dist;
  r.dist += r.speed * dt;
  // ripple gate: drifting through it lays the ribbon
  const gateSeg = segAt(r.dist);
  if (gateSeg.gate && segAt(prevDist).i !== gateSeg.i && r.drifting && !r.ribbon) layRibbon(r, gateSeg);
  checkRibbon(r);
  // pickups on the segment we are crossing
  for (const it of gateSeg.items) {
    if (!it.taken && Math.abs(r.x - it.x) < 0.34) { it.taken = true; giveItem(r); }
  }
  for (const p of gateSeg.pearls) {
    const reach = r.magnetT > 0 ? 0.8 : 0.3;
    if (!p.taken && Math.abs(r.x - p.x) < reach) {
      p.taken = true; r.pearls++;
      if (r.isPlayer) { sfx.pearl(); if (r.pearls % 10 === 0) toast(r.pearls + ' brine pearls — top speed up!', 1.6); }
    }
  }
  if (r.isPlayer && r.pearls > 0) r.speed += Math.min(10, r.pearls) * 6 * dt;
  // decoy buoys
  for (const hz of S.hazards) {
    if (hz.owner !== r.i && hz.lap === r.lap && Math.abs(r.dist - hz.dist) < SEG * 0.6 && Math.abs(r.x - hz.x) < 0.3) {
      hitRacer(r, 'spin'); hz.dist = -99999;
    }
  }
  // kart-to-kart bumps
  for (const o of S.racers) {
    if (o === r) continue;
    const dz = progressOf(o) - progressOf(r);
    if (Math.abs(dz) < SEG * 0.9 && Math.abs(o.x - r.x) < 0.34) {
      r.x += (r.x < o.x ? -1 : 1) * dt * 1.6;
      if (dz > 0 && r.speed > o.speed) r.speed = Math.max(o.speed * 0.96, r.speed - MAXSPEED * 0.2 * dt);
      if (r.isPlayer && Math.random() < dt * 6) sfx.bump();
    }
  }
  // lap / finish
  if (r.dist >= S.track.length) {
    r.dist -= S.track.length;
    r.lapTimes.push(S.time - r.lapStart); r.lapStart = S.time;
    // reset pickups each lap
    S.track.segs.forEach(s => { s.items.forEach(i => i.taken = false); s.pearls.forEach(p => p.taken = false); });
    if (r.lap >= 3 && !r.finished) {
      r.finished = true; r.finishTime = S.time;
      if (r.isPlayer && S.mode !== 'wake') {
        // do not freeze the classification: rivals keep racing until they
        // finish or the 30s completion window closes
        S.finishWait = 30;
        toast('🏁 Finished P' + r.place + ' — waiting for rivals…', 3.0);
        sfx.finish();
      }
    } else {
      r.lap++;
      if (r.isPlayer) {
        toast(r.lap === 3 ? 'FINAL LAP!' : 'Lap ' + r.lap + ' / 3', 2.0);
        sfx.count();
      }
    }
  }
  // wake trail points for the ribbon visual
  if (r.drifting && r.speed > MAXSPEED * 0.3) {
    r.trail.push({ dist: r.dist, x: r.x, lap: r.lap, born: S.time });
    if (r.trail.length > 90) r.trail.shift();
  }
  r.trail = r.trail.filter(p => S.time - p.born < 2.2);
}

function finishRace() {
  updatePlaces();
  const order = [...S.racers].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1; if (b.finished) return 1;
    return progressOf(b) - progressOf(a);
  });
  order.forEach((r, i) => { r.place = i + 1; });
  const me = S.player;
  S.results = order;
  sfx.finish();
  // medals + best lap
  if (S.mode !== 'time' && S.mode !== 'wake') {
    if (me.place === 1) awardMedal('win-' + S.circuit);
    if (me.place <= 3) awardMedal('pod-' + S.circuit);
    if (me.slings >= 3) awardMedal('sling-' + S.circuit);
  }
  const bestLap = Math.min(...me.lapTimes.filter(t => t > 5), Infinity);
  if (isFinite(bestLap) && (!save.best[S.circuit] || bestLap < save.best[S.circuit])) {
    save.best[S.circuit] = bestLap; persist();
  }
  if (S.mode === 'cup') {
    order.forEach((r, i) => {
      const key = r.driver.name;
      S.cupPoints[key] = (S.cupPoints[key] || 0) + POINTS[i];
    });
  }
  S.message = ''; S.messageT = 0;
  S.state = 'finished';
  statusEl.textContent = `Finished ${me.place} of 8 at ${S.track.circuit.name}.`;
}

function updateRace(dt) {
  if (S.paused) return;
  if (S.state === 'countdown') {
    const before = Math.ceil(S.countdown);
    S.countdown -= dt;
    const after = Math.ceil(S.countdown);
    if (after !== before && after > 0) sfx.count();
    if (S.countdown <= 0) { S.state = 'racing'; sfx.go(); toast('GO!', 1.0); S.racers.forEach(r => r.lapStart = 0); }
    return;
  }
  if (S.state !== 'racing') return;
  S.time += dt;
  S.messageT = Math.max(0, S.messageT - dt);
  if (S.mode === 'wake') {
    S.wakeTimer -= dt;
    if (S.wakeTimer <= 0 && !S.player.finished) { S.player.finished = true; finishRace(); }
  }
  for (const r of S.racers) {
    if (S.mode === 'time' && !r.isPlayer) continue; // solo
    if (!r.finished) updateRacer(r, dt);
    else if (r.isPlayer && S.finishWait > 0) {
      // victory cruise: auto-drive the racing line while rivals finish
      const seg = segAt(r.dist);
      r.x += clamp(clamp(-seg.curve * 0.13, -0.7, 0.7) - r.x, -dt, dt);
      r.speed = lerp(r.speed, MAXSPEED * 0.55, dt * 0.8);
      r.dist += r.speed * dt;
      if (r.dist >= S.track.length) r.dist -= S.track.length;
    }
    else { r.dist += r.speed * dt * 0.6; r.speed *= (1 - dt * 0.4); if (r.dist >= S.track.length) r.dist -= S.track.length; }
  }
  updatePlaces();
  if (S.player.finished && S.mode !== 'wake' && S.state === 'racing') {
    S.finishWait = Math.max(0, (S.finishWait ?? 30) - dt);
    const allDone = S.mode === 'time' || S.racers.every(r => r.finished);
    if (allDone || S.finishWait <= 0) finishRace();
  }
  if (engineGain && !muted) {
    engineGain.gain.value = 0.015 + clamp(S.player.speed / MAXSPEED, 0, 1) * 0.03;
    engineOsc.frequency.value = 55 + clamp(S.player.speed / MAXSPEED, 0, 1.3) * 165 + (S.player.drifting ? 25 : 0);
  } else if (engineGain) engineGain.gain.value = 0;
}

// ---------- rendering ----------
function poly(points, color) {
  ctx.fillStyle = color; ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
  ctx.closePath(); ctx.fill();
}
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp(((n >> 16) & 255) * f, 0, 255), g = clamp(((n >> 8) & 255) * f, 0, 255), b = clamp((n & 255) * f, 0, 255);
  return `rgb(${r|0},${g|0},${b|0})`;
}

function drawSky(theme, weather, curveShift) {
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  g.addColorStop(0, theme.skyA); g.addColorStop(1, theme.skyB);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const horizon = H * 0.52;
  // sun / moon
  const sunX = W * 0.78 - curveShift * 30, sunY = weather === 'night' ? H * 0.16 : H * 0.20;
  ctx.fillStyle = weather === 'night' ? '#f4f6ff' : '#fff3b0';
  ctx.beginPath(); ctx.arc(sunX, sunY, weather === 'night' ? 30 : 44, 0, TAU); ctx.fill();
  if (weather !== 'night') {
    ctx.fillStyle = 'rgba(255,220,120,0.35)';
    ctx.beginPath(); ctx.arc(sunX, sunY, 74, 0, TAU); ctx.fill();
  }
  // clouds
  ctx.fillStyle = weather === 'storm' || weather === 'rain' ? 'rgba(90,100,115,0.85)' : 'rgba(255,255,255,0.85)';
  const rand = rng(99);
  for (let i = 0; i < 9; i++) {
    const cx = ((rand() * 1.4 - curveShift * 0.05) % 1.2) * W, cy = 24 + rand() * H * 0.16, s = 15 + rand() * 26;
    ctx.beginPath();
    ctx.ellipse(cx, cy, s * 1.7, s * 0.55, 0, 0, TAU);
    ctx.ellipse(cx + s * 0.7, cy + 6, s * 1.1, s * 0.45, 0, 0, TAU);
    ctx.fill();
  }
  // sea band + distant islands + lighthouse silhouette
  ctx.fillStyle = theme.sea; ctx.fillRect(0, horizon - H * 0.10, W, H * 0.10);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  for (let i = 0; i < 26; i++) ctx.fillRect((i * 173 + (S.time * 22) % 173) % W, horizon - H * 0.09 + (i % 5) * 9, 34, 2);
  ctx.fillStyle = shade(theme.sea, 0.55);
  const isl = (x, w, h) => { ctx.beginPath(); ctx.moveTo(x, horizon - H * 0.10); ctx.quadraticCurveTo(x + w / 2, horizon - H * 0.10 - h, x + w, horizon - H * 0.10); ctx.fill(); };
  isl(W * 0.04 - curveShift * 18, W * 0.20, 44); isl(W * 0.62 - curveShift * 26, W * 0.26, 60); isl(W * 0.88 - curveShift * 14, W * 0.14, 34);
  // lighthouse on the middle island
  const lx = W * 0.72 - curveShift * 26, ly = horizon - H * 0.10 - 52;
  ctx.fillStyle = '#f8f9fa'; ctx.fillRect(lx - 7, ly - 46, 14, 48);
  ctx.fillStyle = '#e63946'; ctx.fillRect(lx - 7, ly - 34, 14, 9); ctx.fillRect(lx - 7, ly - 16, 14, 9);
  ctx.fillStyle = '#ffe66d'; ctx.beginPath(); ctx.arc(lx, ly - 52, 7, 0, TAU); ctx.fill();
  if (weather === 'night' || weather === 'fog') {
    ctx.fillStyle = 'rgba(255,230,140,0.20)';
    ctx.beginPath(); ctx.moveTo(lx, ly - 52); ctx.lineTo(lx - 190, ly + 26); ctx.lineTo(lx + 190, ly + 26); ctx.closePath(); ctx.fill();
  }
  return horizon;
}

function project(worldX, worldY, worldZ, camX, camY, camZ) {
  const dz = Math.max(1, worldZ - camZ);
  const scale = CAM_D / dz;
  return {
    x: W / 2 + scale * (worldX - camX) * W / 2,
    y: H * 0.52 - scale * (worldY - camY) * H / 2,
    w: scale * ROAD_W * W / 2,
    scale,
  };
}

function drawProp(kind, x, y, s, theme, text) {
  ctx.save(); ctx.translate(x, y);
  const u = s;
  if (kind === 'palm' || kind === 'reed' || kind === 'pine') {
    ctx.strokeStyle = '#7a5230'; ctx.lineWidth = Math.max(1, u * 0.06);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(u * 0.12, -u * 0.6, u * 0.3, -u * 1.05); ctx.stroke();
    ctx.strokeStyle = kind === 'pine' ? '#2d6a4f' : '#2f9e44'; ctx.lineWidth = Math.max(1, u * 0.05);
    for (let i = 0; i < 6; i++) {
      const a = -0.4 - i * 0.45;
      ctx.beginPath(); ctx.moveTo(u * 0.3, -u * 1.05);
      ctx.quadraticCurveTo(u * 0.3 + Math.cos(a) * u * 0.5, -u * 1.05 + Math.sin(a) * u * 0.4 - u * 0.18,
        u * 0.3 + Math.cos(a) * u * 0.85, -u * 1.05 + Math.sin(a) * u * 0.55 + u * 0.22);
      ctx.stroke();
    }
  } else if (kind === 'lantern') {
    ctx.fillStyle = '#3a3f4a'; ctx.fillRect(-u * 0.03, -u * 1.1, u * 0.06, u * 1.1);
    ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(0, -u * 1.18, u * 0.17, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,209,102,0.30)'; ctx.beginPath(); ctx.arc(0, -u * 1.18, u * 0.42, 0, TAU); ctx.fill();
  } else if (kind === 'lighthouse' || kind === 'bell') {
    ctx.fillStyle = '#f1fa8c'; ctx.fillRect(-u * 0.16, -u * 1.5, u * 0.32, u * 1.5);
    ctx.fillStyle = '#e63946'; ctx.fillRect(-u * 0.16, -u * 1.15, u * 0.32, u * 0.24); ctx.fillRect(-u * 0.16, -u * 0.6, u * 0.32, u * 0.24);
    ctx.fillStyle = '#ffe66d'; ctx.beginPath(); ctx.arc(0, -u * 1.62, u * 0.15, 0, TAU); ctx.fill();
  } else if (kind === 'arch') {
    ctx.fillStyle = shade(theme.accent, 0.85);
    ctx.fillRect(-u * 0.07, -u * 1.25, u * 0.14, u * 1.25);
    ctx.fillRect(-u * 0.42, -u * 1.32, u * 0.84, u * 0.13);
    ctx.fillRect(-u * 0.30, -u * 1.02, u * 0.60, u * 0.09);
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, -u * 1.46, u * 0.12, 0, TAU); ctx.fill();
  } else if (kind === 'umbrella') {
    ctx.strokeStyle = '#8a6d3b'; ctx.lineWidth = Math.max(1, u * 0.04);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(u * 0.1, -u * 0.8); ctx.stroke();
    ctx.fillStyle = theme.accent;
    ctx.beginPath(); ctx.moveTo(u * 0.1 - u * 0.75, -u * 0.72);
    ctx.quadraticCurveTo(u * 0.1, -u * 1.35, u * 0.1 + u * 0.75, -u * 0.72); ctx.closePath(); ctx.fill();
  } else if (kind === 'stall' || kind === 'crate') {
    ctx.fillStyle = '#a9744f'; ctx.fillRect(-u * 0.55, -u * 0.62, u * 1.1, u * 0.62);
    ctx.fillStyle = theme.accent;
    ctx.beginPath(); ctx.moveTo(-u * 0.68, -u * 0.62); ctx.lineTo(0, -u * 1.12); ctx.lineTo(u * 0.68, -u * 0.62); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillRect(-u * 0.4, -u * 0.5, u * 0.22, u * 0.22); ctx.fillRect(u * 0.05, -u * 0.5, u * 0.22, u * 0.22);
  } else if (kind === 'wreck' || kind === 'rock' || kind === 'coral' || kind === 'buoy') {
    ctx.fillStyle = kind === 'coral' ? '#ff8fa3' : kind === 'buoy' ? '#e63946' : '#7d8590';
    ctx.beginPath();
    ctx.moveTo(-u * 0.6, 0); ctx.lineTo(-u * 0.3, -u * 0.75); ctx.lineTo(u * 0.15, -u * 1.0);
    ctx.lineTo(u * 0.55, -u * 0.45); ctx.lineTo(u * 0.65, 0); ctx.closePath(); ctx.fill();
    if (kind === 'buoy') { ctx.fillStyle = '#fff'; ctx.fillRect(-u * 0.28, -u * 0.62, u * 0.56, u * 0.18); }
  } else if (kind === 'sign') {
    ctx.fillStyle = '#5a4632'; ctx.fillRect(-u * 0.04, -u * 0.9, u * 0.08, u * 0.9);
    ctx.fillStyle = '#12355b';
    const tw = Math.max(u * 1.5, (text || '').length * u * 0.11);
    ctx.fillRect(-tw / 2, -u * 1.45, tw, u * 0.52);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(1, u * 0.03); ctx.strokeRect(-tw / 2, -u * 1.45, tw, u * 0.52);
    if (u > 26 && text) {
      ctx.fillStyle = '#fff'; ctx.font = `bold ${Math.max(9, u * 0.21)}px system-ui`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(text.toUpperCase(), 0, -u * 1.18);
    }
  }
  ctx.restore();
}

function drawKart(r, x, y, s, isPlayerKart) {
  // s = kart width in px; drawn from behind, leaning with drift
  const c = r.kart.color, hop = r.hopT > 0 ? Math.sin((0.55 - r.hopT) / 0.55 * Math.PI) * s * 0.35 : 0;
  ctx.save(); ctx.translate(x, y - hop); ctx.rotate(r.drift * 0.16);
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath(); ctx.ellipse(0, hop + s * 0.06, s * 0.58, s * 0.13, 0, 0, TAU); ctx.fill();
  // boost flames
  if (r.boostT > 0) {
    ctx.fillStyle = '#ff9f1c';
    for (const fx of [-0.22, 0.22]) {
      ctx.beginPath(); ctx.moveTo(s * fx - s * 0.09, -s * 0.08);
      ctx.lineTo(s * fx, s * (0.42 + Math.random() * 0.3)); ctx.lineTo(s * fx + s * 0.09, -s * 0.08); ctx.fill();
    }
    ctx.fillStyle = '#ffe66d';
    for (const fx of [-0.22, 0.22]) {
      ctx.beginPath(); ctx.moveTo(s * fx - s * 0.05, -s * 0.08);
      ctx.lineTo(s * fx, s * 0.3); ctx.lineTo(s * fx + s * 0.05, -s * 0.08); ctx.fill();
    }
  }
  // wheels
  ctx.fillStyle = '#1b1e26';
  for (const [wx, wy, ww, wh] of [[-0.52, -0.30, 0.20, 0.34], [0.32, -0.30, 0.20, 0.34], [-0.44, -0.62, 0.15, 0.26], [0.29, -0.62, 0.15, 0.26]]) {
    ctx.beginPath(); ctx.roundRect(s * wx, s * wy, s * ww, s * wh, s * 0.06); ctx.fill();
  }
  ctx.fillStyle = '#e9ecef';
  for (const wx of [-0.42, 0.42]) { ctx.beginPath(); ctx.arc(s * wx, -s * 0.13, s * 0.055, 0, TAU); ctx.fill(); }
  // body
  ctx.fillStyle = shade(c, 0.82);
  ctx.beginPath(); ctx.roundRect(-s * 0.46, -s * 0.52, s * 0.92, s * 0.42, s * 0.14); ctx.fill();
  ctx.fillStyle = c;
  ctx.beginPath(); ctx.roundRect(-s * 0.40, -s * 0.66, s * 0.80, s * 0.34, s * 0.14); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(-s * 0.07, -s * 0.66, s * 0.14, s * 0.30);
  // spoiler
  ctx.fillStyle = shade(c, 0.65);
  ctx.fillRect(-s * 0.52, -s * 0.86, s * 1.04, s * 0.11);
  ctx.fillRect(-s * 0.30, -s * 0.78, s * 0.09, s * 0.22);
  ctx.fillRect(s * 0.21, -s * 0.78, s * 0.09, s * 0.22);
  // seat + driver
  ctx.fillStyle = '#2b2d42';
  ctx.beginPath(); ctx.roundRect(-s * 0.24, -s * 0.88, s * 0.48, s * 0.34, s * 0.12); ctx.fill();
  ctx.fillStyle = r.driver.skin;
  ctx.beginPath(); ctx.arc(0, -s * 0.98, s * 0.21, 0, TAU); ctx.fill(); // helmet
  ctx.fillStyle = shade(c, 1.15);
  ctx.beginPath(); ctx.arc(0, -s * 1.02, s * 0.21, Math.PI * 1.05, Math.PI * 1.95); ctx.fill();
  ctx.fillStyle = '#14213d';
  ctx.fillRect(-s * 0.17, -s * 1.04, s * 0.34, s * 0.09); // visor
  // arms to wheel
  ctx.strokeStyle = shade(c, 0.9); ctx.lineWidth = Math.max(1.5, s * 0.09); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-s * 0.2, -s * 0.78); ctx.lineTo(-s * 0.3, -s * 0.58); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(s * 0.2, -s * 0.78); ctx.lineTo(s * 0.3, -s * 0.58); ctx.stroke();
  // shield bubble
  if (r.shieldT > 0) {
    ctx.strokeStyle = 'rgba(125,249,255,0.9)'; ctx.lineWidth = Math.max(1.5, s * 0.035);
    ctx.fillStyle = 'rgba(125,249,255,0.14)';
    ctx.beginPath(); ctx.arc(0, -s * 0.55, s * 0.78, 0, TAU); ctx.fill(); ctx.stroke();
  }
  // spin stars
  if (r.spinT > 0) {
    ctx.fillStyle = '#ffe66d'; ctx.font = `${Math.max(10, s * 0.24)}px system-ui`; ctx.textAlign = 'center';
    for (let i = 0; i < 3; i++) {
      const a = S.time * 7 + i * TAU / 3;
      ctx.fillText('✦', Math.cos(a) * s * 0.4, -s * 1.35 + Math.sin(a) * s * 0.12);
    }
  }
  ctx.restore();
  if (!isPlayerKart && s > 34) {
    ctx.fillStyle = 'rgba(10,18,32,0.72)';
    const label = r.driver.name.split(' ')[0] + ' · P' + r.place;
    ctx.font = `bold ${clamp(s * 0.17, 10, 17)}px system-ui`;
    const tw = ctx.measureText(label).width + 14;
    ctx.beginPath(); ctx.roundRect(x - tw / 2, y - s * 1.62, tw, clamp(s * 0.26, 16, 24), 8); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, x, y - s * 1.62 + clamp(s * 0.13, 8, 12));
  }
}

function drawRace() {
  const t = S.track, theme = t.circuit.theme, weather = WEATHERS[t.circuit.weather].id;
  const p = S.player;
  const baseSeg = segAt(p.dist);
  const basePct = (p.dist % SEG) / SEG;
  const playerY = lerp(baseSeg.y1, baseSeg.y2, basePct);
  const camZ = p.dist - SEG * 6.2;
  const camX = p.x * ROAD_W * 0.82;
  const camY = playerY + CAM_H;
  let x = 0, dx = -(baseSeg.curve * basePct);
  drawSky(theme, weather, dx);
  // ground base
  ctx.fillStyle = theme.gB; ctx.fillRect(0, H * 0.42, W, H * 0.58);

  const drawn = [];
  let maxY = H;
  const view = Math.floor(DRAW * WEATHERS[t.circuit.weather].view) + 40;
  for (let n = 0; n < view; n++) {
    const seg = t.segs[(baseSeg.i + n) % t.total];
    const looped = seg.i < baseSeg.i;
    const segZ = (baseSeg.i + n) * SEG;
    const fog = Math.pow(n / view, 1.6);
    const p1 = project(x, seg.y1, segZ, camX, camY, camZ - (looped ? 0 : 0));
    const p2 = project(x + dx, seg.y2, segZ + SEG, camX, camY, camZ);
    x += dx; dx += seg.curve;
    if (p1.y >= maxY || p2.y >= p1.y) { drawn.push(null); continue; }
    maxY = p1.y;
    const alt = seg.color;
    // ground strip
    ctx.fillStyle = alt ? theme.gA : theme.gB;
    ctx.fillRect(0, p2.y, W, p1.y - p2.y + 1);
    // kerbs + road
    const kerbW1 = p1.w * 0.14, kerbW2 = p2.w * 0.14;
    poly([[p1.x - p1.w - kerbW1, p1.y], [p1.x - p1.w, p1.y], [p2.x - p2.w, p2.y], [p2.x - p2.w - kerbW2, p2.y]],
      alt ? theme.kerb : '#f8f9fa');
    poly([[p1.x + p1.w, p1.y], [p1.x + p1.w + kerbW1, p1.y], [p2.x + p2.w + kerbW2, p2.y], [p2.x + p2.w, p2.y]],
      alt ? theme.kerb : '#f8f9fa');
    poly([[p1.x - p1.w, p1.y], [p1.x + p1.w, p1.y], [p2.x + p2.w, p2.y], [p2.x - p2.w, p2.y]],
      seg.finish ? '#e9ecef' : (alt ? theme.road : shade(theme.road, 0.94)));
    if (seg.finish) { // chequered finish band
      for (let cx = 0; cx < 8; cx++) {
        const fx1 = lerp(p1.x - p1.w, p1.x + p1.w, cx / 8), fx2 = lerp(p1.x - p1.w, p1.x + p1.w, (cx + 1) / 8);
        const gx1 = lerp(p2.x - p2.w, p2.x + p2.w, cx / 8), gx2 = lerp(p2.x - p2.w, p2.x + p2.w, (cx + 1) / 8);
        poly([[fx1, p1.y], [fx2, p1.y], [gx2, p2.y], [gx1, p2.y]], cx % 2 ? '#212529' : '#f8f9fa');
      }
    }
    // lane dashes
    if (alt) {
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      for (const lane of [-0.36, 0.36]) {
        poly([[p1.x + p1.w * lane - p1.w * 0.012, p1.y], [p1.x + p1.w * lane + p1.w * 0.012, p1.y],
              [p2.x + p2.w * lane + p2.w * 0.012, p2.y], [p2.x + p2.w * lane - p2.w * 0.012, p2.y]],
          'rgba(255,255,255,0.75)');
      }
    }
    if (fog > 0.03) {
      ctx.fillStyle = weather === 'night' ? `rgba(16,20,48,${fog * 0.55})`
        : weather === 'fog' ? `rgba(220,232,238,${fog * 0.9})` : `rgba(190,220,240,${fog * 0.4})`;
      ctx.fillRect(0, p2.y, W, p1.y - p2.y + 1);
    }
    drawn.push({ seg, p1, p2, n, fog });
  }

  // sprites / items / gates / karts, far to near
  const kartDraws = [];
  for (let n = drawn.length - 1; n >= 0; n--) {
    const d = drawn[n]; if (!d) continue;
    const { seg, p1 } = d;
    const scale = p1.scale;
    for (const sp of seg.sprites) {
      const sx = p1.x + scale * sp.off * ROAD_W * W / 2;
      if (sx < -260 || sx > W + 260) continue;
      drawProp(sp.kind, sx, p1.y, p1.w * (sp.kind === 'sign' ? 0.34 : 0.58) * sp.s, theme, sp.text);
    }
    // ripple gate arch
    if (seg.gate) {
      const gw = p1.w * 1.12, gh = p1.w * 0.62;
      ctx.strokeStyle = '#7df9ff'; ctx.lineWidth = Math.max(2, p1.w * 0.045);
      ctx.shadowColor = '#7df9ff'; ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.moveTo(p1.x - gw, p1.y); ctx.lineTo(p1.x - gw, p1.y - gh);
      ctx.quadraticCurveTo(p1.x, p1.y - gh * 1.35, p1.x + gw, p1.y - gh);
      ctx.lineTo(p1.x + gw, p1.y); ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#e0fbff'; ctx.font = `bold ${clamp(p1.w * 0.11, 9, 30)}px system-ui`;
      ctx.textAlign = 'center';
      if (p1.w > 90) ctx.fillText('≋ RIPPLE GATE — DRIFT! ≋', p1.x, p1.y - gh * 1.22);
    }
    // item boxes
    for (const it of seg.items) {
      if (it.taken) continue;
      const ix = p1.x + it.x * p1.w, iy = p1.y - p1.w * 0.16 + Math.sin(S.time * 4 + seg.i) * p1.w * 0.02;
      const s = p1.w * 0.17;
      ctx.save(); ctx.translate(ix, iy); ctx.rotate(Math.sin(S.time * 3 + seg.i) * 0.18);
      ctx.fillStyle = 'rgba(255,209,102,0.92)';
      ctx.beginPath(); ctx.roundRect(-s / 2, -s / 2, s, s, s * 0.18); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(1, s * 0.07); ctx.stroke();
      ctx.fillStyle = '#7a4a00'; ctx.font = `bold ${s * 0.72}px system-ui`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('?', 0, s * 0.04);
      ctx.restore();
    }
    // brine pearls
    for (const pr of seg.pearls) {
      if (pr.taken) continue;
      const px = p1.x + pr.x * p1.w, py = p1.y - p1.w * 0.07;
      ctx.fillStyle = '#fff0f6';
      ctx.beginPath(); ctx.arc(px, py, Math.max(1.5, p1.w * 0.035), 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,143,171,0.8)';
      ctx.beginPath(); ctx.arc(px - p1.w * 0.012, py - p1.w * 0.014, Math.max(1, p1.w * 0.016), 0, TAU); ctx.fill();
    }
    // wake ribbon target zone
    if (p.ribbon && Math.floor((p.ribbon.abs % t.length) / SEG) === seg.i && p.ribbon.abs > progressOf(p) - SEG) {
      const rx = p1.x + p.ribbon.x * p1.w, rw = p.ribbon.w * p1.w;
      const pulse = 0.65 + Math.sin(S.time * 8) * 0.3;
      ctx.fillStyle = `rgba(125,249,255,${pulse * 0.4})`;
      poly([[rx - rw, p1.y], [rx + rw, p1.y], [rx + rw * 0.9, p1.y - p1.w * 0.05], [rx - rw * 0.9, p1.y - p1.w * 0.05]],
        `rgba(125,249,255,${pulse * 0.4})`);
      ctx.strokeStyle = '#7df9ff'; ctx.lineWidth = Math.max(2, p1.w * 0.03); ctx.shadowColor = '#7df9ff'; ctx.shadowBlur = 16;
      ctx.beginPath(); ctx.moveTo(rx - rw, p1.y - p1.w * 0.02);
      ctx.quadraticCurveTo(rx, p1.y - p1.w * 0.34, rx + rw, p1.y - p1.w * 0.02); ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#e0fbff'; ctx.font = `bold ${clamp(p1.w * 0.13, 10, 34)}px system-ui`; ctx.textAlign = 'center';
      if (p1.w > 70) ctx.fillText('✂ CUT YOUR WAKE RIBBON!', rx, p1.y - p1.w * 0.42);
    }
    // decoy buoys
    for (const hz of S.hazards) {
      if (Math.floor(hz.dist / SEG) % t.total === seg.i && hz.lap === p.lap) {
        drawProp('buoy', p1.x + hz.x * p1.w, p1.y, p1.w * 0.34, theme);
      }
    }
  }
  // rival karts positioned by distance ahead
  for (const r of S.racers) {
    if (r.isPlayer) continue;
    let rel = (progressOf(r) - progressOf(p));
    if (rel < -SEG * 4 || rel > SEG * (view - 12)) continue;
    const n = clamp(Math.round(rel / SEG) + 6, 0, drawn.length - 1);
    const d = drawn[n]; if (!d) continue;
    const kx = d.p1.x + r.x * d.p1.w;
    const ks = clamp(d.p1.w * 0.30, 6, 205);
    kartDraws.push({ r, x: kx, y: d.p1.y, s: ks, n });
  }
  kartDraws.sort((a, b) => b.n - a.n).forEach(k => drawKart(k.r, k.x, k.y, k.s, false));

  // player wake trail (glowing ribbon behind the kart while drifting)
  if (p.trail.length > 1) {
    ctx.strokeStyle = 'rgba(125,249,255,0.85)'; ctx.lineCap = 'round';
    ctx.shadowColor = '#7df9ff'; ctx.shadowBlur = 12;
    for (let i = 1; i < p.trail.length; i++) {
      const a = p.trail[i - 1], b = p.trail[i];
      const relA = p.dist - a.dist, relB = p.dist - b.dist;
      if (relA < 0 || relB < 0) continue;
      const yA = H * 0.97 - relA / SEG * 26, yB = H * 0.97 - relB / SEG * 26;
      const xA = W / 2 + (a.x - p.x) * W * 0.30, xB = W / 2 + (b.x - p.x) * W * 0.30;
      ctx.lineWidth = clamp(16 - relA / SEG * 2, 2, 16);
      ctx.beginPath(); ctx.moveTo(xA, yA); ctx.lineTo(xB, yB); ctx.stroke();
    }
    ctx.shadowBlur = 0;
  }
  // player kart, big and centre-low
  const pkS = clamp(W * 0.155, 128, 212);
  drawKart(p, W / 2, H * 0.965, pkS, true);
  if (p.drifting) {
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    for (let i = 0; i < 7; i++) {
      ctx.beginPath();
      ctx.arc(W / 2 - Math.sign(p.drift || 1) * pkS * (0.4 + Math.random() * 0.35),
        H * 0.965 - Math.random() * pkS * 0.22, 6 + Math.random() * 17, 0, TAU);
      ctx.fill();
    }
  }
  drawWeatherFx(weather);
  drawHUD();
}

function drawWeatherFx(weather) {
  if (weather === 'rain' || weather === 'storm') {
    ctx.strokeStyle = 'rgba(190,225,255,0.55)'; ctx.lineWidth = 1.6;
    ctx.beginPath();
    const n = weather === 'storm' ? 150 : 100;
    for (let i = 0; i < n; i++) {
      const x = (i * 137 + S.time * 620) % (W + 80) - 40;
      const y = (i * 211 + S.time * 980) % H;
      ctx.moveTo(x, y); ctx.lineTo(x - 7, y + 22);
    }
    ctx.stroke();
  }
  if (weather === 'fog') {
    const g = ctx.createLinearGradient(0, H * 0.2, 0, H * 0.75);
    g.addColorStop(0, 'rgba(225,238,244,0.75)'); g.addColorStop(1, 'rgba(225,238,244,0)');
    ctx.fillStyle = g; ctx.fillRect(0, H * 0.2, W, H * 0.55);
  }
  if (weather === 'night') {
    const g = ctx.createRadialGradient(W / 2, H * 0.8, W * 0.12, W / 2, H * 0.8, W * 0.75);
    g.addColorStop(0, 'rgba(0,0,20,0)'); g.addColorStop(1, 'rgba(4,6,28,0.55)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  if (S.player.dazzleT > 0) {
    ctx.fillStyle = `rgba(255,240,180,${clamp(S.player.dazzleT, 0, 1) * 0.45})`;
    ctx.fillRect(0, 0, W, H);
  }
  if (S.player.boostT > 0) { // speed lines
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 3;
    for (let i = 0; i < 14; i++) {
      const side = i % 2 ? 1 : -1;
      const y = (i * 173 + S.time * 1400) % H;
      ctx.beginPath();
      ctx.moveTo(W / 2 + side * W * 0.42, y);
      ctx.lineTo(W / 2 + side * W * 0.5, y + 40);
      ctx.stroke();
    }
  }
}

function panel(x, y, w, h, alpha = 0.72) {
  ctx.fillStyle = `rgba(8,20,38,${alpha})`;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(125,249,255,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
}
function text(str, x, y, size, color = '#fff', align = 'left', weight = 'bold') {
  ctx.fillStyle = color; ctx.font = `${weight} ${size}px system-ui`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function drawHUD() {
  const p = S.player, t = S.track, c = t.circuit;
  // top-left: circuit + standings tower
  panel(14, 14, 252, 252);
  text(c.name + (S.reverse ? ' (Reverse)' : ''), 28, 38, 19, '#7df9ff');
  text(`${c.place} · ${SURFACES[c.surface].name}`, 28, 60, 12.5, '#cfe8ff', 'left', 'normal');
  text(`${WEATHERS[c.weather].name} · grip ${Math.round(gripNow() * 100)}%`, 28, 78, 12.5, '#cfe8ff', 'left', 'normal');
  const order = [...S.racers].sort((a, b) => a.place - b.place);
  order.forEach((r, i) => {
    const y = 104 + i * 19;
    if (r.isPlayer) { ctx.fillStyle = 'rgba(125,249,255,0.22)'; ctx.fillRect(20, y - 9, 240, 18); }
    ctx.fillStyle = r.kart.color; ctx.beginPath(); ctx.arc(36, y, 6, 0, TAU); ctx.fill();
    text(`${i + 1}. ${r.driver.name}`, 50, y, 13.5, r.isPlayer ? '#fff' : '#dbeafe');
    text(r.finished ? fmtTime(r.finishTime) : r.kart.name, 256, y, 11, '#9fb8d8', 'right', 'normal');
  });
  // top-right: lap / time / position
  panel(W - 266, 14, 252, 128);
  text('P' + p.place, W - 238, 58, 52, p.place === 1 ? '#ffe66d' : '#fff');
  text('/ 8', W - 168, 66, 22, '#9fb8d8');
  text(S.mode === 'wake' ? 'WAKE TRIAL' : 'LAP ' + Math.min(3, p.lap) + ' / 3', W - 28, 42, 21, '#7df9ff', 'right');
  text(S.mode === 'wake' ? Math.ceil(Math.max(0, S.wakeTimer)) + 's · ' + S.wakeScore + ' pts' : fmtTime(S.time),
    W - 28, 72, 20, '#fff', 'right');
  const lastLap = p.lapTimes[p.lapTimes.length - 1];
  text('last ' + fmtTime(lastLap) + ' · best ' + fmtTime(save.best[S.circuit]), W - 28, 100, 13, '#cfe8ff', 'right', 'normal');
  text('● ' + p.pearls + ' pearls · slings ' + p.slings + (p.chain > 1 ? ' · chain x' + p.chain : ''),
    W - 28, 122, 13, '#ffd6e8', 'right', 'normal');
  // minimap
  const mx = W - 196, my = 156, mw = 168, mh = 132;
  panel(mx - 8, my - 8, mw + 16, mh + 16, 0.6);
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 5; ctx.lineJoin = 'round';
  ctx.beginPath();
  t.map.forEach(([px, py], i) => {
    const X = mx + px * mw, Y = my + py * mh;
    i === 0 ? ctx.moveTo(X, Y) : ctx.lineTo(X, Y);
  });
  ctx.closePath(); ctx.stroke();
  for (const r of S.racers) {
    const idx = ((Math.floor(r.dist / SEG) % t.total) + t.total) % t.total;
    const [px, py] = t.map[idx];
    ctx.fillStyle = r.isPlayer ? '#ffe66d' : r.kart.color;
    ctx.beginPath(); ctx.arc(mx + px * mw, my + py * mh, r.isPlayer ? 6 : 4, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#0a1426'; ctx.lineWidth = 1.5; ctx.stroke();
  }
  // item slot + speed, bottom corners
  panel(14, H - 118, 104, 104);
  text('ITEM [Shift]', 66, H - 100, 11, '#9fb8d8', 'center');
  if (p.item) {
    const it = ITEMS.find(i => i.id === p.item);
    text(p.itemT > 0 ? '?' : it.icon, 66, H - 62, 44, '#ffd166', 'center');
    text(p.itemT > 0 ? 'rolling…' : it.name, 66, H - 26, 12.5, '#fff', 'center');
  } else text('—', 66, H - 60, 34, '#5b7a9e', 'center');
  panel(W - 196, H - 118, 182, 104);
  const kmh = Math.round(p.speed / MAXSPEED * 212);
  text(kmh + '', W - 122, H - 70, 54, p.boostT > 0 ? '#ffe66d' : '#fff', 'center');
  text('km/h' + (p.drifting ? ' · DRIFT!' : '') + (p.boostT > 0 ? ' · BOOST!' : ''), W - 105, H - 28, 14, '#7df9ff', 'center');
  // corner name toast from trackside
  const ahead = segAt(p.dist + SEG * 30);
  if (ahead.cornerName) {
    panel(W / 2 - 190, 16, 380, 44, 0.55);
    text('⛵ ' + ahead.cornerName, W / 2, 38, 19, '#e0fbff', 'center');
  }
  if (S.messageT > 0 && S.message) {
    ctx.font = 'bold 30px system-ui';
    const tw = ctx.measureText(S.message).width + 44;
    panel(W / 2 - tw / 2, H * 0.20, tw, 52, 0.78);
    text(S.message, W / 2, H * 0.20 + 27, 30, '#ffe66d', 'center');
  }
  if (S.state === 'countdown') {
    const n = Math.ceil(S.countdown);
    // start lights
    panel(W / 2 - 120, H * 0.16, 240, 74, 0.85);
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = (3 - n) > i || S.countdown < 0.6 ? '#ff4757' : '#3a4356';
      if (S.countdown <= 0.6) ctx.fillStyle = '#2ed573';
      ctx.beginPath(); ctx.arc(W / 2 - 64 + i * 64, H * 0.16 + 37, 24, 0, TAU); ctx.fill();
    }
    text(c.name, W / 2, H * 0.16 + 104, 34, '#fff', 'center');
    text('8 karts on the grid · 3 laps · drift ripple gates, cut your wake ribbon!',
      W / 2, H * 0.16 + 138, 17, '#cfe8ff', 'center', 'normal');
  }
  if (S.paused) {
    ctx.fillStyle = 'rgba(4,10,24,0.72)'; ctx.fillRect(0, 0, W, H);
    text('PAUSED', W / 2, H / 2 - 60, 54, '#fff', 'center');
    text('Esc resume · M mute · WASD/arrows drive · Space drift · Shift item', W / 2, H / 2, 19, '#cfe8ff', 'center', 'normal');
    addButton(W / 2 - 130, H / 2 + 34, 260, 52, 'Resume race', () => S.paused = false);
    addButton(W / 2 - 130, H / 2 + 98, 260, 52, 'Quit to title', () => { S.paused = false; S.screen = 'title'; });
  }
  // touch controls only on coarse-pointer devices
  if (!window.matchMedia('(pointer: coarse)').matches) return;
  ctx.fillStyle = 'rgba(8,20,38,0.35)';
  for (const [x, label] of [[10, '◀'], [115, '▶'], [W - 320, 'DRIFT'], [W - 215, 'BRAKE'], [W - 110, 'GAS']]) {
    ctx.beginPath(); ctx.roundRect(x, H - 130, 90, 90, 16); ctx.fill();
    text(label, x + 45, H - 84, label.length > 1 ? 15 : 30, 'rgba(255,255,255,0.75)', 'center');
  }
}

// ---------- menus ----------
function addButton(x, y, w, h, label, fn, opts = {}) {
  const b = { x, y, w, h, label, fn };
  S.buttons.push(b);
  const hov = mouse.x >= x && mouse.x <= x + w && mouse.y >= y && mouse.y <= y + h;
  ctx.fillStyle = opts.active ? '#0e7490' : hov ? 'rgba(14,116,144,0.9)' : 'rgba(8,32,54,0.88)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = opts.active ? '#7df9ff' : 'rgba(125,249,255,0.45)'; ctx.lineWidth = opts.active ? 2.5 : 1.5; ctx.stroke();
  text(label, x + w / 2, y + h / 2, opts.size || 18, '#fff', 'center');
  if (opts.sub) text(opts.sub, x + w / 2, y + h / 2 + 22, 12.5, '#bfe3ff', 'center', 'normal');
  return b;
}
function menuBackdrop(circuitIdx = 0) {
  const theme = CIRCUITS[circuitIdx].theme;
  drawSky(theme, WEATHERS[CIRCUITS[circuitIdx].weather].id, Math.sin(S.time * 0.05) * 2);
  ctx.fillStyle = theme.gB; ctx.fillRect(0, H * 0.52, W, H * 0.48);
  // decorative road sweep
  poly([[W * 0.30, H], [W * 0.47, H * 0.52], [W * 0.55, H * 0.52], [W * 0.78, H]], theme.road);
  poly([[W * 0.30, H], [W * 0.47, H * 0.52], [W * 0.485, H * 0.52], [W * 0.36, H]], theme.kerb);
  poly([[W * 0.72, H], [W * 0.535, H * 0.52], [W * 0.55, H * 0.52], [W * 0.78, H]], theme.kerb);
}

function drawTitle() {
  menuBackdrop(11);
  panel(W / 2 - 470, 34, 940, 168, 0.66);
  text('BRINEWAKE', W / 2, 92, 76, '#fff', 'center');
  text('G R A N D   P R I X', W / 2, 142, 34, '#7df9ff', 'center');
  text('Drift a ripple gate to lay a wake ribbon across the next apex — cut through it for a slingshot.',
    W / 2, 178, 18.5, '#e0fbff', 'center', 'normal');
  panel(W / 2 - 470, 214, 940, 54, 0.6);
  text(`${COUNTS.circuits} circuits · ${COUNTS.layouts} layouts · ${COUNTS.karts} karts · ${COUNTS.drivers} drivers · ` +
    `${COUNTS.corners} named corners · ${COUNTS.cups} cups / ${COUNTS.rounds} rounds · ${COUNTS.medals} medals`,
    W / 2, 232, 19, '#ffe66d', 'center');
  text(`${COUNTS.items} items · ${COUNTS.surfaces} surfaces · ${COUNTS.weathers} weathers · ${COUNTS.modes} modes · 8-kart grid · ` +
    `${Object.keys(save.medals).length}/${COUNTS.medals} medals earned`,
    W / 2, 254, 15.5, '#cfe8ff', 'center', 'normal');
  MODES.forEach((m, i) => {
    addButton(W / 2 - 470 + i * 240, 292, 224, 76, m.name, () => {
      S.mode = m.id;
      S.screen = m.id === 'cup' ? 'cups' : 'circuits';
    }, { sub: m.desc, active: S.mode === m.id, size: 21 });
  });
  addButton(W / 2 - 470, 388, 300, 60, '🏎  Garage — 16 karts', () => S.screen = 'garage', { size: 19 });
  addButton(W / 2 - 150, 388, 300, 60, '🏆  Cups & medals', () => S.screen = 'cups', { size: 19 });
  addButton(W / 2 + 170, 388, 300, 60, 'Difficulty: ' + DIFF[S.difficulty].name,
    () => S.difficulty = (S.difficulty + 1) % 3, { size: 19 });
  // hero kart + driver card
  const kart = KARTS[save.kart], driver = DRIVERS[save.driver];
  panel(W / 2 - 470, 466, 940, 150, 0.66);
  drawKart({ kart, driver, drift: 0.35, boostT: 1, shieldT: 0, spinT: 0, hopT: 0, place: 1 },
    W / 2 - 340, H - 118, 148, true);
  text(kart.name + ' · ' + kart.cls + ' class', W / 2 - 150, 508, 26, '#fff');
  text('Driver: ' + driver.name + ' — ' + driver.trait, W / 2 - 150, 540, 18, '#cfe8ff', 'left', 'normal');
  statBars(kart, W / 2 - 150, 562, 520);
  text('WASD / arrows drive · Space drift · Shift item · Esc pause · M mute · mouse + touch work too',
    W / 2, H - 34, 16, '#e0fbff', 'center', 'normal');
}
function statBars(kart, x, y, w) {
  [['Speed', kart.spd], ['Accel', kart.acc], ['Grip', kart.grip], ['Drift', kart.drift]].forEach(([label, v], i) => {
    const bx = x + (i % 2) * (w / 2), by = y + Math.floor(i / 2) * 26;
    text(label, bx, by + 7, 13, '#9fb8d8');
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath(); ctx.roundRect(bx + 58, by, w / 2 - 76, 13, 6); ctx.fill();
    ctx.fillStyle = kart.color;
    ctx.beginPath(); ctx.roundRect(bx + 58, by, (w / 2 - 76) * v / 10, 13, 6); ctx.fill();
  });
}

function drawGarage() {
  menuBackdrop(2);
  panel(30, 24, W - 60, 74, 0.7);
  text('GARAGE — 16 karts · 16 drivers', 56, 52, 32, '#fff');
  text('Pick your kart (top) and driver (bottom). Stats drive real physics: top speed, acceleration, grip, drift.',
    56, 80, 15.5, '#cfe8ff', 'left', 'normal');
  const cols = 8, cw = (W - 90) / cols;
  KARTS.forEach((k, i) => {
    const x = 45 + (i % cols) * cw, y = 116 + Math.floor(i / cols) * 196;
    const sel = save.kart === i;
    panel(x, y, cw - 12, 184, sel ? 0.92 : 0.66);
    if (sel) { ctx.strokeStyle = '#ffe66d'; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(x, y, cw - 12, 184, 14); ctx.stroke(); }
    drawKart({ kart: k, driver: DRIVERS[i], drift: 0.2, boostT: 0, shieldT: 0, spinT: 0, hopT: 0, place: 1 },
      x + (cw - 12) / 2, y + 104, Math.min(104, cw - 30), true);
    text(k.name, x + (cw - 12) / 2, y + 126, 15.5, '#fff', 'center');
    text(k.cls + ' · SPD ' + k.spd + ' ACC ' + k.acc, x + (cw - 12) / 2, y + 148, 12, '#bfe3ff', 'center', 'normal');
    text('GRIP ' + k.grip + ' DRIFT ' + k.drift, x + (cw - 12) / 2, y + 166, 12, '#bfe3ff', 'center', 'normal');
    S.buttons.push({ x, y, w: cw - 12, h: 184, fn: () => { save.kart = i; persist(); } });
  });
  DRIVERS.forEach((d, i) => {
    const x = 45 + (i % cols) * cw, y = 116 + 2 * 196 + Math.floor(i / cols) * 74;
    const sel = save.driver === i;
    panel(x, y, cw - 12, 64, sel ? 0.92 : 0.66);
    if (sel) { ctx.strokeStyle = '#ffe66d'; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(x, y, cw - 12, 64, 14); ctx.stroke(); }
    ctx.fillStyle = d.skin; ctx.beginPath(); ctx.arc(x + 26, y + 32, 17, 0, TAU); ctx.fill();
    ctx.fillStyle = '#14213d'; ctx.fillRect(x + 13, y + 26, 26, 7);
    text(d.name, x + 52, y + 22, 13, '#fff');
    text(d.trait, x + 52, y + 44, 11, '#bfe3ff', 'left', 'normal');
    S.buttons.push({ x, y, w: cw - 12, h: 64, fn: () => { save.driver = i; persist(); } });
  });
  addButton(45, H - 72, 220, 52, '← Title', () => S.screen = 'title');
  addButton(W - 320, H - 72, 275, 52, 'Race with this kart →', () => S.screen = 'circuits', { active: true });
}

function drawCircuits() {
  menuBackdrop(5);
  panel(30, 24, W - 60, 74, 0.7);
  const modeName = MODES.find(m => m.id === S.mode).name;
  text(modeName.toUpperCase() + ' — pick a circuit (20 circuits · 40 layouts)', 56, 52, 30, '#fff');
  text('Every circuit races both ways. Click a card to race it; the ⟲ button races it reversed. Named corners, surface and weather are real.',
    56, 80, 15.5, '#cfe8ff', 'left', 'normal');
  const cols = 5, cw = (W - 90) / cols;
  CIRCUITS.forEach((c, i) => {
    const x = 45 + (i % cols) * cw, y = 116 + Math.floor(i / cols) * 128;
    panel(x, y, cw - 12, 118, 0.72);
    // mini outline
    const tr = buildTrack(i, false);
    ctx.strokeStyle = c.theme.accent; ctx.lineWidth = 3; ctx.lineJoin = 'round';
    ctx.beginPath();
    tr.map.forEach(([px, py], j) => {
      const X = x + 14 + px * 74, Y = y + 16 + py * 62;
      j === 0 ? ctx.moveTo(X, Y) : ctx.lineTo(X, Y);
    });
    ctx.closePath(); ctx.stroke();
    text(c.name, x + 100, y + 26, 16.5, '#fff');
    text(c.place, x + 100, y + 47, 12, '#bfe3ff', 'left', 'normal');
    text(SURFACES[c.surface].name.split(' ').pop() + ' · ' + WEATHERS[c.weather].name, x + 100, y + 66, 11.5, '#9fb8d8', 'left', 'normal');
    const medals = ['win', 'pod', 'sling'].filter(k => save.medals[k + '-' + i]).length;
    text('🏅'.repeat(medals) + '☆'.repeat(3 - medals) + (save.best[i] ? '  best ' + fmtTime(save.best[i]) : ''),
      x + 100, y + 86, 12.5, '#ffe66d', 'left', 'normal');
    S.buttons.push({ x, y, w: cw - 12, h: 118, fn: () => startRace(i, false, S.mode) });
    addButton(x + cw - 62, y + 78, 42, 32, '⟲', () => startRace(i, true, S.mode), { size: 17 });
  });
  addButton(45, H - 66, 220, 50, '← Title', () => S.screen = 'title');
}

function drawCups() {
  menuBackdrop(11);
  panel(30, 24, W - 60, 74, 0.7);
  text('GRAND CUP — 6 cups · 24 rounds · 72 medals', 56, 52, 32, '#fff');
  text(`Points 15-12-10-8-6-4-2-1 per round. Medals earned: ${Object.keys(save.medals).length}/${COUNTS.medals}. ` +
    'Win / podium / 3 Wake Slings on every circuit, plus cup medals.', 56, 80, 15.5, '#cfe8ff', 'left', 'normal');
  CUPS.forEach((cup, i) => {
    const x = 45 + (i % 3) * ((W - 90) / 3), y = 122 + Math.floor(i / 3) * 252;
    const w = (W - 90) / 3 - 14;
    panel(x, y, w, 236, 0.74);
    text('🏆 ' + cup.name, x + 22, y + 34, 24, '#ffe66d');
    cup.rounds.forEach((ci, r) => {
      const c = CIRCUITS[ci];
      text(`R${r + 1}  ${c.name}${cup.reverse ? ' ⟲' : ''}`, x + 22, y + 74 + r * 30, 17, '#fff');
      text(c.place + ' · ' + WEATHERS[c.weather].name, x + 22, y + 74 + r * 30 + 15, 12, '#9fb8d8', 'left', 'normal');
    });
    const cupMedals = ['cup', 'cuppod'].filter(k => save.medals[k + '-' + i]).length;
    text('🏅'.repeat(cupMedals) + '☆'.repeat(2 - cupMedals), x + w - 22, y + 34, 20, '#ffe66d', 'right');
    addButton(x + 22, y + 188, w - 44, 40, 'Start ' + cup.name, () => {
      S.cup = i; S.round = 0; S.cupPoints = {};
      startRace(cup.rounds[0], cup.reverse, 'cup');
    }, { size: 17 });
  });
  addButton(45, H - 66, 220, 50, '← Title', () => S.screen = 'title');
}

function drawResults() {
  drawRaceSceneOnly();
  const order = S.results || [];
  panel(W / 2 - 430, 54, 860, 470, 0.88);
  const me = S.player;
  const headline = S.mode === 'wake' ? 'WAKE TRIAL COMPLETE'
    : me.place === 1 ? '🏆 VICTORY AT ' + S.track.circuit.name.toUpperCase() + '!'
    : 'P' + me.place + ' AT ' + S.track.circuit.name.toUpperCase();
  text(headline, W / 2, 102, 36, me.place === 1 ? '#ffe66d' : '#fff', 'center');
  text(`Photo finish · your time ${fmtTime(me.finishTime)} · best lap ${fmtTime(Math.min(...me.lapTimes.filter(t => t > 5), Infinity))} · ` +
    `${me.slings} Wake Slings · ${me.pearls} pearls`, W / 2, 136, 16.5, '#cfe8ff', 'center', 'normal');
  order.forEach((r, i) => {
    const y = 176 + i * 36;
    if (r.isPlayer) { ctx.fillStyle = 'rgba(125,249,255,0.20)'; ctx.fillRect(W / 2 - 400, y - 16, 800, 33); }
    ctx.fillStyle = r.kart.color; ctx.beginPath(); ctx.arc(W / 2 - 368, y, 10, 0, TAU); ctx.fill();
    text(`${i + 1}`, W / 2 - 332, y, 20, i === 0 ? '#ffe66d' : '#fff');
    text(r.driver.name, W / 2 - 300, y, 19, '#fff');
    text(r.kart.name + ' · ' + r.kart.cls, W / 2 - 60, y, 15, '#bfe3ff', 'left', 'normal');
    text(r.finished ? fmtTime(r.finishTime) : 'DNF', W / 2 + 250, y, 17, '#fff', 'right');
    if (S.mode === 'cup') text('+' + POINTS[i] + ' pts · ' + (S.cupPoints[r.driver.name] || 0),
      W / 2 + 392, y, 16, '#ffe66d', 'right');
  });
  const y = 176 + 8 * 36 + 22;
  if (S.mode === 'cup' && S.round < 3) {
    addButton(W / 2 - 330, y, 310, 54, `Next round ${S.round + 2}/4 →`, () => {
      S.round++;
      const cup = CUPS[S.cup];
      startRace(cup.rounds[S.round], cup.reverse, 'cup');
    }, { active: true, size: 19 });
  } else if (S.mode === 'cup') {
    const standings = Object.entries(S.cupPoints).sort((a, b) => b[1] - a[1]);
    const myRank = standings.findIndex(([n]) => n === me.driver.name) + 1;
    if (myRank === 1) awardMedal('cup-' + S.cup);
    if (myRank <= 3) awardMedal('cuppod-' + S.cup);
    text(`${CUPS[S.cup].name} final: you are P${myRank} · champion ${standings[0][0]} (${standings[0][1]} pts)`,
      W / 2, y - 8, 19, '#ffe66d', 'center');
    addButton(W / 2 - 330, y + 16, 310, 54, '🏆 Cups menu', () => S.screen = 'cups', { active: true, size: 19 });
  } else {
    addButton(W / 2 - 330, y, 310, 54, '↻ Race again', () => startRace(S.circuit, S.reverse, S.mode), { active: true, size: 19 });
  }
  addButton(W / 2 + 20, S.mode === 'cup' && S.round >= 3 ? y + 16 : y, 310, 54, 'Title screen', () => S.screen = 'title', { size: 19 });
}
function drawRaceSceneOnly() { /* results overlay sits on the frozen race frame */ }

function menuKeys(code) {
  if (S.screen === 'title') {
    if (code === 'Digit1') { S.mode = 'cup'; S.screen = 'cups'; }
    if (code === 'Digit2') { S.mode = 'quick'; S.screen = 'circuits'; }
    if (code === 'Digit3') { S.mode = 'time'; S.screen = 'circuits'; }
    if (code === 'Digit4') { S.mode = 'wake'; S.screen = 'circuits'; }
    if (code === 'KeyG') S.screen = 'garage';
  }
}

// ---------- screenshot staging (?shot=grid|garage; sling/finish shots are authentic gameplay) ----------
function stageShot(name) {
  S.shot = name;
  if (name === 'garage') { S.screen = 'garage'; return; }
  if (name === 'grid') {
    startRace(11, false, 'quick'); // Tidal Crown, sunset grand final
    S.state = 'countdown'; S.countdown = 1.4;
    S.racers.forEach((r, i) => { r.dist = SEG * (3 + Math.floor(i / 2) * 3.2); r.x = i % 2 ? 0.45 : -0.45; });
    S.player.dist = SEG * 2; S.player.x = -0.45;
    return;
  }
}

// ---------- main loop ----------
let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  S.buttons = [];
  if (S.screen === 'race') {
    if (!S.shot) updateRace(dt);
    else { S.time += dt * 0.0; } // staged shots stay frozen
    drawRace();
    if (S.state === 'finished') drawResults();
  } else if (S.screen === 'garage') { S.time += dt; drawGarage(); }
  else if (S.screen === 'circuits') { S.time += dt; drawCircuits(); }
  else if (S.screen === 'cups') { S.time += dt; drawCups(); }
  else { S.time += dt; drawTitle(); }
  requestAnimationFrame(frame);
}

const params = new URLSearchParams(location.search);
if (params.get('shot')) stageShot(params.get('shot'));
requestAnimationFrame(frame);

// hooks for automated play-testing (read-only state + counts)
window.__BRINEWAKE = {
  counts: COUNTS, state: S,
  startRace, useItem,
  version: '1.0.0',
};
