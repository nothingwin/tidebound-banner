// TIDEBOUND BANNER — game shell: input, animation, screens, staged shots.
import { W, H, COLS, ROWS, TILE, BOARD_X, BOARD_Y, CLASSES, MAPS, ACHIEVEMENTS } from './config.js';
import {
  newBattle, activeUnit, reachable, targetsFrom, forecast, attack, useSkill,
  endTurn, aiTakeTurn, unitAt, living, dist, log,
} from './sim.js';
import { drawBattle, drawTitle, tileCX, tileCY } from './render.js';
import { sfx, startMusic, setMuted, isMuted } from './audio.js';

const canvas = document.getElementById('game');
const g = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

const store = {
  get(k, d) { try { const v = localStorage.getItem('tidebound-' + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('tidebound-' + k, JSON.stringify(v)); } catch { /* private mode */ } },
};

const ui = {
  screen: 'title', mapIdx: 0, diffIdx: 1,
  unlocked: store.get('unlocked', 1), best: store.get('best', 0),
  campaigns: store.get('campaigns', 0), ach: store.get('ach', []),
  cursor: { x: 1, y: 2 }, hover: null, reach: null, path: null,
  targets: null, healTargets: null, forecast: null,
  moved: false, canSkill: false, animating: false, buttons: [],
  particles: [], floaters: [], offsets: new Map(), callout: null,
  projectiles: [], impacts: [], buffs: [],
  campaignDone: false, pendingTarget: null, skillArmed: false, achCount: 0,
};
ui.achCount = ui.ach.length;
let st = null;
let preMove = null; // {x,y} for undo
let campaignScore = 0, campaignHealed = 0;

function unlockAch(id) {
  if (!ui.ach.includes(id)) {
    ui.ach.push(id); ui.achCount = ui.ach.length; store.set('ach', ui.ach);
    const a = ACHIEVEMENTS.find(a => a.id === id);
    if (a) showCallout('★ ' + a.name);
  }
}

function showCallout(text) { ui.callout = { text, life: 1.6 }; }
function burst(x, y, col, n = 16, speed = 130) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = speed * (0.3 + Math.random() * 0.7);
    ui.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, r: 2 + Math.random() * 3, col, life: 0.7 + Math.random() * 0.4 });
  }
}
function floater(x, y, text, col, size = 24) {
  ui.floaters.push({ x, y, text, col, size, life: 1.15 });
}

function startMap(mapIdx) {
  ui.mapIdx = mapIdx;
  st = newBattle(mapIdx, ui.diffIdx, 1000 + mapIdx * 77 + ui.diffIdx);
  ui.screen = 'battle'; ui.campaignDone = false;
  preMove = null;
  refreshTurn();
  sfx.turn(); startMusic();
}

function refreshTurn() {
  ui.reach = null; ui.path = null; ui.targets = null; ui.healTargets = null;
  ui.forecast = null; ui.pendingTarget = null; ui.skillArmed = false;
  ui.moved = false;
  const u = activeUnit(st);
  if (!u || st.phase !== 'play') return;
  ui.cursor = { x: u.x, y: u.y };
  if (u.side === 'party') {
    ui.reach = reachable(st, u);
    ui.targets = targetsFrom(st, u);
    updateSkill(u);
  }
}

function updateSkill(u) {
  if (u.cls === 'mender')
    ui.canSkill = living(st, 'party').some(v => v.hp < v.maxHp && dist(v, u) <= 2);
  else if (u.cls === 'archer' || u.cls === 'mage')
    ui.canSkill = (ui.targets || []).length > 0;
  else if (u.cls === 'scout')
    ui.canSkill = ui.moved && !u.windUsed;
  else ui.canSkill = true; // banneret rally, lancer charge is passive-on-attack
  if (u.cls === 'lancer') ui.canSkill = false;
}

// --- animation of sim events ---------------------------------------------
const animQueue = [];
let anim = null; // {kind, t, dur, ...}
function queueEvents(events, done) {
  for (const e of events) animQueue.push(e);
  if (done) animQueue.push({ type: 'done', fn: done });
  ui.animating = true;
  pumpAnim();
}
function pumpAnim() {
  if (anim) return;
  const e = animQueue.shift();
  if (!e) { ui.animating = false; afterEvents(); return; }
  if (e.type === 'done') { e.fn(); pumpAnim(); return; }
  if (e.type === 'move') {
    anim = { kind: 'move', unit: e.unit, path: e.path, t: 0, dur: 0.16 * Math.max(1, e.path.length - 1) };
    sfx.move();
  } else if (e.type === 'lunge') {
    anim = { kind: 'lunge', unit: e.unit, toward: e.toward, t: 0, dur: 0.3 };
  } else if (e.type === 'damage') {
    floater(tileCX(e.unit.x), tileCY(e.unit.y) - 34, '-' + e.amount, '#ff6e5e', 26);
    burst(tileCX(e.unit.x), tileCY(e.unit.y), '#ffb84a', 14);
    sfx.hit(); anim = { kind: 'wait', t: 0, dur: 0.34 };
  } else if (e.type === 'heal') {
    floater(tileCX(e.unit.x), tileCY(e.unit.y) - 34, '+' + e.amount, '#5ee06e', 26);
    burst(tileCX(e.unit.x), tileCY(e.unit.y), '#5ee06e', 18, 90);
    sfx.heal(); anim = { kind: 'wait', t: 0, dur: 0.4 };
  } else if (e.type === 'death') {
    burst(tileCX(e.unit.x), tileCY(e.unit.y), CLASSES[e.unit.cls].col, 30, 170);
    floater(tileCX(e.unit.x), tileCY(e.unit.y) - 40, 'FALLEN', '#ffffff', 20);
    sfx.death();
    if (e.unit.side === 'foe') unlockAch('first-blood');
    anim = { kind: 'wait', t: 0, dur: 0.45 };
  } else if (e.type === 'callout') {
    showCallout(e.text);
    if (e.text === 'CRITICAL!') { sfx.crit(); unlockAch('crit'); }
    if (e.text.startsWith('BANNER')) sfx.rally();
    anim = { kind: 'wait', t: 0, dur: 0.5 };
  } else { pumpAnim(); }
}

function afterEvents() {
  ui.offsets.clear();
  if (!st) return;
  if (st.phase === 'over') { onBattleEnd(); return; }
  const u = activeUnit(st);
  if (u && u.side === 'foe' && !u.acted) {
    // Enemy acts after a short beat.
    setTimeout(() => {
      if (!st || st.phase !== 'play') return;
      const foe = activeUnit(st);
      if (!foe || foe.side !== 'foe') return;
      const events = aiTakeTurn(st, foe);
      queueEvents(events, () => { endTurn(st); refreshTurn(); maybeEnemy(); });
    }, shot ? 0 : 420);
  }
}
function maybeEnemy() { afterEvents(); }

function onBattleEnd() {
  ui.reach = null; ui.targets = null; ui.forecast = null;
  if (st.winner === 'party') {
    sfx.win();
    campaignScore += st.score; campaignHealed += st.healed;
    if (campaignHealed >= 30) unlockAch('mender');
    if (!st.units.some(u => u.side === 'party' && !u.alive)) unlockAch('no-fallen');
    if (st.round <= st.map.par) unlockAch('swift');
    if (st.mapIdx === 2) {
      unlockAch('river-free');
      ui.campaignDone = true;
      ui.campaigns++; store.set('campaigns', ui.campaigns);
      if (campaignScore > ui.best) { ui.best = campaignScore; store.set('best', ui.best); }
      campaignScore = 0; campaignHealed = 0;
    }
    ui.unlocked = Math.max(ui.unlocked, Math.min(3, st.mapIdx + 2));
    store.set('unlocked', ui.unlocked);
    burst(W / 3, 200, '#ffd94a', 60, 220);
  } else sfx.lose();
}

// --- player actions --------------------------------------------------------
function playerMove(u, tile) {
  preMove = { x: u.x, y: u.y };
  const path = tile.path;
  u.x = tile.x; u.y = tile.y; u.moved = path.length - 1;
  ui.moved = true;
  queueEvents([{ type: 'move', unit: u, path }], () => {
    ui.reach = null; ui.path = null;
    ui.targets = targetsFrom(st, u);
    updateSkill(u);
    if (!ui.targets.length && !ui.canSkill) { /* still may wait */ }
  });
  log(st, `${u.name} moves to ${'ABCDEFGHIJKL'[tile.x]}${tile.y + 1}.`);
}

function playerAttack(u, target, skill) {
  const events = [{ type: 'lunge', unit: u, toward: target },
    ...attack(st, u, target, { skill })];
  ui.targets = null; ui.forecast = null; ui.pendingTarget = null; ui.skillArmed = false;
  queueEvents(events, () => { endTurn(st); refreshTurn(); maybeEnemy(); });
}

function playerSkill(u) {
  if (!ui.canSkill || ui.animating) { sfx.denied(); return; }
  if (u.cls === 'mender') {
    ui.healTargets = living(st, 'party').filter(v => v.hp < v.maxHp && dist(v, u) <= 2);
    ui.skillArmed = true; showCallout('Choose who to mend');
    return;
  }
  if (u.cls === 'archer' || u.cls === 'mage') {
    ui.skillArmed = true;
    showCallout(u.cls === 'archer' ? 'Volley — pick a target' : 'Emberburst — pick a target');
    return;
  }
  if (u.cls === 'scout') {
    const events = useSkill(st, u);
    queueEvents(events, () => {
      ui.moved = false; ui.reach = reachable(st, u);
      ui.targets = targetsFrom(st, u); updateSkill(u);
    });
    return;
  }
  // banneret rally ends the turn
  const events = useSkill(st, u);
  queueEvents(events, () => { endTurn(st); refreshTurn(); maybeEnemy(); });
}

function playerWait(u) {
  log(st, `${u.name} waits.`);
  endTurn(st); refreshTurn(); maybeEnemy();
}

function clickTile(x, y) {
  if (!st || st.phase !== 'play' || ui.animating) return;
  const u = activeUnit(st);
  if (!u || u.side !== 'party') return;
  const clicked = unitAt(st, x, y);
  // heal targeting
  if (ui.skillArmed && u.cls === 'mender') {
    if (clicked && ui.healTargets?.some(v => v.id === clicked.id)) {
      const events = useSkill(st, u, clicked);
      ui.healTargets = null; ui.skillArmed = false;
      queueEvents(events, () => { endTurn(st); refreshTurn(); maybeEnemy(); });
    } else { ui.skillArmed = false; ui.healTargets = null; }
    return;
  }
  // attack targeting (first click = forecast, second = strike)
  if (clicked && clicked.side === 'foe' && ui.targets?.some(v => v.id === clicked.id)) {
    if (ui.pendingTarget === clicked.id) { playerAttack(u, clicked, ui.skillArmed); return; }
    ui.pendingTarget = clicked.id;
    const f = forecast(st, u, clicked);
    ui.forecast = { att: u, def: clicked, ...f,
      note: ui.skillArmed ? `${CLASSES[u.cls].skill} armed — click again to unleash`
        : 'Click the target again to strike · Esc to cancel' };
    sfx.select();
    return;
  }
  // movement
  if (!ui.moved && ui.reach) {
    const tile = ui.reach.find(t => t.x === x && t.y === y && t.cost > 0);
    if (tile) { playerMove(u, tile); return; }
  }
  if (clicked) { ui.hover = clicked; sfx.select(); }
  else { ui.forecast = null; ui.pendingTarget = null; }
}

function clickButton(b) {
  if (!b.enabled) { sfx.denied(); return; }
  sfx.select(); startMusic();
  if (ui.screen === 'title') {
    if (b.id === 'play') { campaignScore = 0; campaignHealed = 0; startMap(ui.mapIdx); }
    else if (b.id === 'map') ui.mapIdx = (ui.mapIdx + 1) % 3;
    else if (b.id === 'diff') ui.diffIdx = (ui.diffIdx + 1) % 3;
    else if (b.id === 'help') { ui.screen = 'help-title'; }
    return;
  }
  const u = st && activeUnit(st);
  if (!u) return;
  if (b.id === 'skill') playerSkill(u);
  else if (b.id === 'wait') playerWait(u);
  else if (b.id === 'undo' && preMove && ui.moved && !u.acted) {
    u.x = preMove.x; u.y = preMove.y; u.moved = 0; ui.moved = false;
    ui.reach = reachable(st, u); ui.targets = targetsFrom(st, u);
    ui.forecast = null; ui.pendingTarget = null; updateSkill(u);
  }
}

canvas.addEventListener('pointermove', e => {
  const r = canvas.getBoundingClientRect();
  const mx = (e.clientX - r.left) * W / r.width, my = (e.clientY - r.top) * H / r.height;
  const x = Math.floor((mx - BOARD_X) / TILE), y = Math.floor((my - BOARD_Y) / TILE);
  if (st && x >= 0 && x < COLS && y >= 0 && y < ROWS) {
    ui.cursor = { x, y };
    ui.hover = unitAt(st, x, y);
    const u = activeUnit(st);
    if (u && u.side === 'party' && !ui.moved && ui.reach) {
      const t = ui.reach.find(t => t.x === x && t.y === y);
      ui.path = t && t.cost > 0 ? t.path : null;
    }
  }
});

canvas.addEventListener('pointerdown', e => {
  const r = canvas.getBoundingClientRect();
  const mx = (e.clientX - r.left) * W / r.width, my = (e.clientY - r.top) * H / r.height;
  startMusic();
  if (ui.screen === 'help' || ui.screen === 'help-title') {
    ui.screen = ui.screen === 'help' ? 'battle' : 'title'; return;
  }
  for (const b of ui.buttons)
    if (mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h) { clickButton(b); return; }
  if (ui.screen !== 'battle') return;
  const x = Math.floor((mx - BOARD_X) / TILE), y = Math.floor((my - BOARD_Y) / TILE);
  if (x >= 0 && x < COLS && y >= 0 && y < ROWS) { ui.cursor = { x, y }; clickTile(x, y); }
});

window.addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (k === 'm') { setMuted(!isMuted()); showCallout(isMuted() ? 'Sound off' : 'Sound on'); return; }
  if (k === 'h') {
    if (ui.screen === 'battle') ui.screen = 'help';
    else if (ui.screen === 'help') ui.screen = 'battle';
    else if (ui.screen === 'title') ui.screen = 'help-title';
    else if (ui.screen === 'help-title') ui.screen = 'title';
    return;
  }
  if (ui.screen === 'title') {
    if (k === 'enter' || k === ' ') { campaignScore = 0; campaignHealed = 0; startMap(ui.mapIdx); }
    if (k === '1' || k === '2' || k === '3') ui.mapIdx = +k - 1;
    return;
  }
  if (!st) return;
  if (st.phase === 'over') {
    if (k === 'r') startMap(st.mapIdx);
    else if (k === 'enter') {
      if (st.winner === 'party' && st.mapIdx < 2) startMap(st.mapIdx + 1);
      else { ui.screen = 'title'; st = null; }
    }
    return;
  }
  if (k === 'r') { startMap(st.mapIdx); return; }
  const u = activeUnit(st);
  if (k.startsWith('arrow')) {
    e.preventDefault();
    ui.cursor.x = Math.max(0, Math.min(COLS - 1, ui.cursor.x + (k === 'arrowright' ? 1 : k === 'arrowleft' ? -1 : 0)));
    ui.cursor.y = Math.max(0, Math.min(ROWS - 1, ui.cursor.y + (k === 'arrowdown' ? 1 : k === 'arrowup' ? -1 : 0)));
    ui.hover = unitAt(st, ui.cursor.x, ui.cursor.y);
    if (u && u.side === 'party' && !ui.moved && ui.reach) {
      const t = ui.reach.find(t => t.x === ui.cursor.x && t.y === ui.cursor.y);
      ui.path = t && t.cost > 0 ? t.path : null;
    }
  } else if (k === 'enter' || k === ' ') { e.preventDefault(); clickTile(ui.cursor.x, ui.cursor.y); }
  else if (k === 'escape') { ui.forecast = null; ui.pendingTarget = null; ui.skillArmed = false; ui.healTargets = null; }
  else if (k === 'f' && u?.side === 'party') playerSkill(u);
  else if (k === 'e' && u?.side === 'party' && !ui.animating) playerWait(u);
  else if (k === 'tab') {
    e.preventDefault();
    if (ui.targets?.length) {
      const i = ui.targets.findIndex(v => v.id === ui.pendingTarget);
      const v = ui.targets[(i + 1) % ui.targets.length];
      ui.cursor = { x: v.x, y: v.y }; clickTile(v.x, v.y);
    }
  }
});

// --- staged screenshot scenes (real game state, deterministic) -------------
function stageShot(n) {
  ui.screen = 'battle';
  if (n === 1) { // Ashen Ford, round 3: lancer moved, forecast on brute
    st = newBattle(0, 1, 4242);
    st.round = 3; st.score = 640; st.kills = 2; st.crits = 1;
    const by = name => st.units.find(u => u.name === name);
    by('Rusk').alive = false; by('Hobb').alive = false;
    Object.assign(by('Sera'), { x: 5, y: 2, hp: 24, rally: 3 });
    Object.assign(by('Bram'), { x: 7, y: 2, hp: 19, moved: 4 });
    Object.assign(by('Wren'), { x: 4, y: 1, hp: 20 });
    Object.assign(by('Odo'), { x: 4, y: 4, hp: 15 });
    Object.assign(by('Mira'), { x: 4, y: 2, hp: 21 });
    Object.assign(by('Fenn'), { x: 6, y: 4, hp: 17 });
    Object.assign(by('Grond'), { x: 8, y: 2, hp: 21 });
    Object.assign(by('Varga'), { x: 9, y: 3, hp: 14 });
    st.order = [by('Bram').id, by('Fenn').id, by('Wren').id, by('Grond').id,
      by('Sera').id, by('Varga').id, by('Ilya').id, by('Mira').id, by('Sable').id, by('Odo').id];
    st.turnIdx = 0;
    ui.moved = true; ui.reach = null;
    ui.targets = targetsFrom(st, by('Bram'));
    const f = forecast(st, by('Bram'), by('Grond'), 4);
    ui.forecast = { att: by('Bram'), def: by('Grond'), ...f,
      note: 'Charge +4 from the run-up · click again to strike' };
    ui.cursor = { x: 8, y: 2 };
    log(st, 'Bram charges across the bridge!');
    log(st, 'Sera raises the banner — 4 allies rallied (+3 ATK).');
    showCallout('BANNER RAISED!');
    burst(tileCX(7), tileCY(2), '#6ec6ff', 30, 150);
    burst(tileCX(8), tileCY(2), '#ffd94a', 26, 170);
    ui.projectiles = [{ x1: tileCX(5), y1: tileCY(2) - 18, x2: tileCX(8), y2: tileCY(2) - 14,
      col: '#9fd8ff', w: 4, arc: 8, dash: true }];
    ui.impacts = [{ x: tileCX(8), y: tileCY(2) - 12, col: 'rgba(255,190,70,0.9)', r: 34 }];
    ui.buffs = [[5, 2], [4, 1], [4, 2], [6, 4]].map(([x, y]) =>
      ({ x: tileCX(x) + 18, y: tileCY(y) - 52 }));
    floater(tileCX(8), tileCY(2) - 58, '-11 CRIT!', '#ffd94a', 27);
  } else if (n === 2) { // Lantern Marsh: archer volley targeting
    st = newBattle(1, 1, 777);
    st.round = 4; st.score = 1180; st.kills = 3; st.crits = 2;
    const by = name => st.units.find(u => u.name === name);
    by('Rusk').alive = false; by('Hobb').alive = false; by('Petra').alive = false;
    Object.assign(by('Sera'), { x: 5, y: 3, hp: 26 });
    Object.assign(by('Bram'), { x: 6, y: 2, hp: 22 });
    Object.assign(by('Wren'), { x: 5, y: 1, hp: 18 });
    Object.assign(by('Odo'), { x: 4, y: 5, hp: 19 });
    Object.assign(by('Mira'), { x: 5, y: 2, hp: 16 });
    Object.assign(by('Fenn'), { x: 7, y: 4, hp: 20 });
    Object.assign(by('Grond'), { x: 8, y: 3, hp: 27 });
    Object.assign(by('Sable'), { x: 8, y: 2, hp: 12 });
    Object.assign(by('Varga'), { x: 9, y: 4, hp: 18 });
    Object.assign(by('Ilya'), { x: 10, y: 2, hp: 18 });
    st.order = [by('Wren').id, by('Fenn').id, by('Sable').id, by('Bram').id,
      by('Sera').id, by('Varga').id, by('Mira').id, by('Ilya').id, by('Odo').id, by('Grond').id];
    st.turnIdx = 0;
    ui.moved = false; ui.reach = reachable(st, by('Wren'));
    ui.targets = targetsFrom(st, by('Wren'));
    ui.skillArmed = true;
    const f = forecast(st, by('Wren'), by('Sable'));
    ui.forecast = { att: by('Wren'), def: by('Sable'), ...f,
      note: 'Volley armed — neighbours take 5 too' };
    ui.cursor = { x: 8, y: 2 };
    log(st, 'Wren nocks a volley over the marsh.');
    log(st, 'Mira mends Sera (+9 HP).');
    showCallout('VOLLEY!');
    burst(tileCX(5), tileCY(1), '#9ee06e', 22, 120);
    burst(tileCX(8), tileCY(2), '#ffe9a8', 24, 150);
    ui.projectiles = [[8, 2], [8, 3], [9, 4], [10, 2], [8, 1]].map(([x, y], i) =>
      ({ x1: tileCX(5) + 22, y1: tileCY(1) - 22, x2: tileCX(x), y2: tileCY(y) - 16,
         col: i ? '#cfe8a8' : '#ffffff', w: i ? 2.6 : 3.6, arc: 52 + i * 13 }));
    ui.impacts = [{ x: tileCX(8), y: tileCY(2) - 12, col: 'rgba(190,255,150,0.9)', r: 30 },
      { x: tileCX(8), y: tileCY(3) - 10, col: 'rgba(190,255,150,0.7)', r: 22 },
      { x: tileCX(9), y: tileCY(4) - 10, col: 'rgba(190,255,150,0.7)', r: 22 }];
    floater(tileCX(8), tileCY(2) - 58, '-8', '#ffffff', 26);
    floater(tileCX(8) + 8, tileCY(3) - 52, '-5', '#cfe8a8', 21);
    floater(tileCX(9), tileCY(4) - 52, '-5', '#cfe8a8', 21);
  } else if (n === 3) { // Banner Keep: warlord fight, mage emberburst
    st = newBattle(2, 1, 31337);
    st.round = 5; st.score = 2140; st.kills = 4; st.crits = 3;
    const by = name => st.units.find(u => u.name === name);
    by('Rusk').alive = false; by('Varga').alive = false;
    by('Ilya').alive = false;
    Object.assign(by('Sera'), { x: 7, y: 2, hp: 18, rally: 3 });
    Object.assign(by('Bram'), { x: 7, y: 4, hp: 14 });
    Object.assign(by('Wren'), { x: 5, y: 4, hp: 12 });
    Object.assign(by('Odo'), { x: 7, y: 1, hp: 16 });
    Object.assign(by('Mira'), { x: 6, y: 3, hp: 19 });
    Object.assign(by('Fenn'), { x: 9, y: 4, hp: 15 });
    Object.assign(by('Malachar'), { x: 9, y: 2, hp: 23 });
    Object.assign(by('Grond'), { x: 8, y: 3, hp: 19 });
    Object.assign(by('Sable'), { x: 10, y: 1, hp: 9 });
    st.order = [by('Odo').id, by('Fenn').id, by('Sable').id, by('Sera').id,
      by('Malachar').id, by('Mira').id, by('Bram').id, by('Wren').id, by('Grond').id];
    st.turnIdx = 0;
    ui.moved = true; ui.reach = null;
    ui.targets = targetsFrom(st, by('Odo'));
    ui.skillArmed = true;
    const f = forecast(st, by('Odo'), by('Malachar'));
    ui.forecast = { att: by('Odo'), def: by('Malachar'), ...f,
      note: 'Emberburst armed — splash 4 around the Warlord' };
    ui.cursor = { x: 9, y: 2 };
    log(st, 'Odo gathers embers before the keep.');
    log(st, 'Malachar\'s Dread saps nearby blades (−2).');
    showCallout('EMBERBURST!');
    burst(tileCX(9), tileCY(2), '#ff9a4a', 48, 220);
    burst(tileCX(9), tileCY(2), '#ffd94a', 30, 150);
    burst(tileCX(8), tileCY(3), '#ff7a3a', 20, 130);
    ui.projectiles = [{ x1: tileCX(7) + 24, y1: tileCY(1) - 44, x2: tileCX(9), y2: tileCY(2) - 18,
      col: '#ffb84a', w: 6, arc: 58, kind: 'fire' }];
    ui.impacts = [{ x: tileCX(9), y: tileCY(2) - 14, col: 'rgba(255,140,50,0.95)', r: 46 },
      { x: tileCX(8), y: tileCY(3) - 10, col: 'rgba(255,140,50,0.75)', r: 26 },
      { x: tileCX(10), y: tileCY(1) - 10, col: 'rgba(255,140,50,0.75)', r: 24 }];
    floater(tileCX(9), tileCY(2) - 74, '-9', '#ff6e5e', 32);
    floater(tileCX(8), tileCY(3) - 54, '-4', '#ffb84a', 22);
    floater(tileCX(10), tileCY(1) - 54, '-4', '#ffb84a', 22);
  } else { // victory card over the keep
    st = newBattle(2, 1, 999);
    st.round = 7; st.score = 2860; st.kills = 6; st.crits = 4; st.healed = 34;
    const by = name => st.units.find(u => u.name === name);
    for (const n of ['Malachar', 'Grond', 'Sable', 'Ilya', 'Rusk', 'Varga'])
      by(n).alive = false;
    Object.assign(by('Sera'), { x: 8, y: 2, hp: 21 });
    Object.assign(by('Bram'), { x: 8, y: 3, hp: 17 });
    Object.assign(by('Wren'), { x: 6, y: 1, hp: 20 });
    Object.assign(by('Odo'), { x: 7, y: 1, hp: 13 });
    Object.assign(by('Mira'), { x: 7, y: 2, hp: 21 });
    Object.assign(by('Fenn'), { x: 9, y: 3, hp: 18 });
    st.phase = 'over'; st.winner = 'party';
    ui.campaignDone = true;
    log(st, 'The Warlord falls — the host breaks!');
    log(st, 'Sera plants the banner on the keep steps.');
    burst(tileCX(8), tileCY(2), '#ffd94a', 60, 240);
    burst(tileCX(6), tileCY(3), '#9ee06e', 40, 190);
    burst(tileCX(4), tileCY(2), '#6ec6ff', 36, 180);
    burst(tileCX(10), tileCY(3), '#f2a8c8', 36, 180);
  }
  const act = activeUnit(st);
  ui.canSkill = act ? act.cls !== 'lancer' : false; // Charge is passive
  if (ui.callout) ui.callout.life = 10; // frozen for the render
  for (const f of ui.floaters) f.life = 10;
  for (const p of ui.particles) p.life = Math.max(p.life, 0.85);
}

// --- main loop ---------------------------------------------------------------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (anim) {
    anim.t += dt;
    const k = Math.min(1, anim.t / anim.dur);
    if (anim.kind === 'move') {
      const path = anim.path, seg = k * (path.length - 1);
      const i = Math.min(path.length - 2, Math.floor(seg)), f = seg - i;
      const a = path[i], b = path[i + 1] || a;
      ui.offsets.set(anim.unit.id, {
        dx: (a.x + (b.x - a.x) * f - anim.unit.x) * TILE,
        dy: (a.y + (b.y - a.y) * f - anim.unit.y) * TILE,
      });
    } else if (anim.kind === 'lunge') {
      const s = Math.sin(k * Math.PI) * 0.38;
      ui.offsets.set(anim.unit.id, {
        dx: (anim.toward.x - anim.unit.x) * TILE * s,
        dy: (anim.toward.y - anim.unit.y) * TILE * s,
      });
    }
    if (k >= 1) { ui.offsets.delete(anim.unit?.id); anim = null; pumpAnim(); }
  }
  for (const p of ui.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; p.life -= dt; }
  ui.particles = ui.particles.filter(p => p.life > 0);
  for (const f of ui.floaters) { f.y -= 34 * dt; f.life -= dt; }
  ui.floaters = ui.floaters.filter(f => f.life > 0);
  if (ui.callout) { ui.callout.life -= dt; if (ui.callout.life <= 0) ui.callout = null; }

  g.clearRect(0, 0, W, H);
  if (ui.screen === 'title') drawTitle(g, ui, now);
  else if (ui.screen === 'help-title') { drawTitle(g, ui, now); ui.screen = 'help'; drawBattleHelpOnly(); ui.screen = 'help-title'; }
  else if (st) drawBattle(g, st, ui, now);
  requestAnimationFrame(frame);
}
function drawBattleHelpOnly() {
  // help overlay over title: reuse battle help by drawing with a dummy state
  const keep = st;
  if (!st) st = newBattle(0, 1, 1);
  drawBattle(g, st, { ...ui, screen: 'help', buttons: [] }, performance.now());
  st = keep;
}

if (shot) stageShot(parseInt(shot, 10) || 1);
window.__tidebound = { get state() { return st; }, ui, startMap, clickTile };
requestAnimationFrame(frame);
