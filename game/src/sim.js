// TIDEBOUND BANNER — simulation core: state, movement, combat, enemy AI.
// Pure logic (no DOM), so tests drive it directly. Deterministic per seed.

import { COLS, ROWS, TERRAIN, CLASSES, MAPS, DIFFS } from './config.js';

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

let nextId = 1;
export function makeUnit(spec, side, diff) {
  const c = CLASSES[spec.cls];
  const hp = side === 'foe' ? Math.round(c.hp * diff.foeHp) : c.hp;
  return {
    id: nextId++, cls: spec.cls, name: spec.name, side,
    x: spec.x, y: spec.y, hp, maxHp: hp,
    atk: c.atk + (side === 'foe' ? diff.foeAtk : 0),
    def: c.def, move: c.move, rng: c.rng, spd: c.spd, crit: c.crit,
    moved: 0, acted: false, alive: true, rally: 0, windUsed: false,
  };
}

export function newBattle(mapIdx, diffIdx = 1, seed = 1) {
  const map = MAPS[mapIdx], diff = DIFFS[diffIdx];
  const units = [
    ...map.party.map(s => makeUnit(s, 'party', diff)),
    ...map.foes.map(s => makeUnit(s, 'foe', diff)),
  ];
  const st = {
    mapIdx, map, diffIdx, units, round: 1, order: [], turnIdx: 0,
    phase: 'play', winner: null, log: [], score: 0, kills: 0,
    healed: 0, crits: 0, rng: makeRng(seed), seed,
  };
  startRound(st);
  log(st, `${map.name} — ${map.objective}.`);
  return st;
}

export function log(st, msg) { st.log.unshift(msg); if (st.log.length > 40) st.log.pop(); }
export const terrainAt = (st, x, y) => TERRAIN[st.map.grid[y][x]];
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const unitAt = (st, x, y) => st.units.find(u => u.alive && u.x === x && u.y === y) || null;
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const living = (st, side) => st.units.filter(u => u.alive && u.side === side);

export function startRound(st) {
  for (const u of st.units) { u.moved = 0; u.acted = false; u.rally = 0; u.windUsed = false; }
  // Shrine lanterns mend whoever ended the round standing on them.
  for (const u of st.units) {
    if (!u.alive) continue;
    const t = terrainAt(st, u.x, u.y);
    if (t.heal && u.hp < u.maxHp) {
      const n = Math.min(t.heal, u.maxHp - u.hp);
      u.hp += n; log(st, `${u.name} rests by the shrine lantern (+${n} HP).`);
    }
  }
  st.order = st.units.filter(u => u.alive)
    .sort((a, b) => b.spd - a.spd || a.id - b.id).map(u => u.id);
  st.turnIdx = 0;
}

export const activeUnit = st =>
  st.units.find(u => u.id === st.order[st.turnIdx]) || null;

// Dijkstra over terrain costs; occupied tiles block, allies may be passed
// through but not stopped on, foes block outright.
export function reachable(st, u) {
  const key = (x, y) => y * COLS + x;
  const cost = new Map([[key(u.x, u.y), 0]]);
  const prev = new Map();
  const open = [[0, u.x, u.y]];
  while (open.length) {
    open.sort((a, b) => a[0] - b[0]);
    const [c, x, y] = open.shift();
    if (c > cost.get(key(x, y))) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (!inBounds(nx, ny)) continue;
      const t = terrainAt(st, nx, ny);
      if (t.cost >= 99) continue;
      const occ = unitAt(st, nx, ny);
      if (occ && occ.side !== u.side) continue;
      const nc = c + t.cost;
      if (nc > u.move) continue;
      if (nc < (cost.get(key(nx, ny)) ?? 1e9)) {
        cost.set(key(nx, ny), nc); prev.set(key(nx, ny), key(x, y));
        open.push([nc, nx, ny]);
      }
    }
  }
  const tiles = [];
  for (const [k, c] of cost) {
    const x = k % COLS, y = (k / COLS) | 0;
    const occ = unitAt(st, x, y);
    if (occ && occ.id !== u.id) continue; // cannot stop on anyone
    const path = [];
    let cur = k;
    while (cur !== undefined) { path.unshift({ x: cur % COLS, y: (cur / COLS) | 0 }); cur = prev.get(cur); }
    tiles.push({ x, y, cost: c, path });
  }
  return tiles;
}

export function targetsFrom(st, u, x = u.x, y = u.y) {
  return st.units.filter(v => v.alive && v.side !== u.side &&
    Math.abs(v.x - x) + Math.abs(v.y - y) >= u.rng[0] &&
    Math.abs(v.x - x) + Math.abs(v.y - y) <= u.rng[1] +
      (u.cls === 'archer' && terrainAt(st, x, y).name === 'High ground' ? 1 : 0));
}

export function forecast(st, att, def, movedTiles = att.moved) {
  const tA = terrainAt(st, att.x, att.y), tD = terrainAt(st, def.x, def.y);
  let atk = att.atk + att.rally + tA.atk;
  if (att.cls === 'lancer') atk += movedTiles; // Charge
  const dread = st.units.some(u => u.alive && u.cls === 'warlord' &&
    u.side !== att.side && dist(u, att) <= 2) ? 2 : 0;
  atk -= dread;
  // Hexers ignore pinewood cover.
  const cover = att.cls === 'hexer' && tD.name === 'Pinewood' ? 0 : tD.def;
  const dmg = Math.max(1, atk - def.def - cover);
  const d = dist(att, def);
  const canCounter = def.alive && d >= def.rng[0] && d <= def.rng[1];
  const counter = canCounter
    ? Math.max(1, Math.floor((def.atk + tD.atk - att.def - tA.def) / 2)) : 0;
  return { dmg, crit: att.crit, counter, kills: dmg >= def.hp, dread };
}

function hurt(st, u, n, events) {
  u.hp -= n;
  events.push({ type: 'damage', unit: u, amount: n });
  if (u.hp <= 0 && u.alive) {
    u.hp = 0; u.alive = false;
    events.push({ type: 'death', unit: u });
    log(st, `${u.name} falls.`);
    if (u.side === 'foe') { st.kills++; st.score += 100 + u.maxHp; }
  }
}

// Resolve one attack (with counter). Returns animation events.
export function attack(st, att, def, opts = {}) {
  const events = [];
  const f = forecast(st, att, def, opts.movedTiles ?? att.moved);
  const crit = st.rng() * 100 < f.crit;
  const dmg = crit ? Math.round(f.dmg * 1.7) : f.dmg;
  if (crit) { st.crits++; events.push({ type: 'callout', text: 'CRITICAL!' }); }
  log(st, `${att.name} hits ${def.name} for ${dmg}${crit ? ' (critical)' : ''}.`);
  hurt(st, def, dmg, events);
  // Splash skills.
  if (opts.skill && att.cls === 'mage') {
    for (const v of st.units.filter(v => v.alive && v.side !== att.side &&
      v.id !== def.id && dist(v, def) === 1)) {
      log(st, `Emberburst scorches ${v.name} for 4.`);
      hurt(st, v, 4, events);
    }
  }
  if (opts.skill && att.cls === 'archer') {
    for (const v of st.units.filter(v => v.alive && v.side !== att.side &&
      v.id !== def.id && dist(v, def) === 1)) {
      log(st, `Volley catches ${v.name} for 5.`);
      hurt(st, v, 5, events);
    }
  }
  if (def.alive && f.counter > 0) {
    log(st, `${def.name} counters for ${f.counter}.`);
    hurt(st, att, f.counter, events);
  }
  att.acted = true;
  checkEnd(st);
  return events;
}

export function useSkill(st, u, target) {
  const events = [];
  if (u.cls === 'mender' && target) {
    const n = Math.min(12, target.maxHp - target.hp);
    target.hp += n; st.healed += n;
    events.push({ type: 'heal', unit: target, amount: n });
    events.push({ type: 'callout', text: 'MENDED +' + n });
    log(st, `${u.name} mends ${target.name} (+${n} HP).`);
    u.acted = true;
  } else if (u.cls === 'banneret') {
    let n = 0;
    for (const v of living(st, 'party')) if (dist(v, u) <= 2) { v.rally = 3; n++; }
    events.push({ type: 'callout', text: 'BANNER RAISED!' });
    log(st, `${u.name} raises the banner — ${n} allies rallied (+3 ATK).`);
    u.acted = true;
  } else if (u.cls === 'scout') {
    u.windUsed = true; u.moved = 0;
    events.push({ type: 'callout', text: 'SECOND WIND' });
    log(st, `${u.name} catches a second wind and moves again.`);
    // Scout may move again, then still act: do not mark acted.
    return events;
  }
  checkEnd(st);
  return events;
}

export function checkEnd(st) {
  if (st.phase !== 'play') return;
  const party = living(st, 'party'), foes = living(st, 'foe');
  const banneretDown = !st.units.some(u => u.cls === 'banneret' && u.alive);
  const warlordDown = st.mapIdx === 2 &&
    !st.units.some(u => u.cls === 'warlord' && u.alive);
  if (banneretDown || party.length === 0) {
    st.phase = 'over'; st.winner = 'foe';
    log(st, 'The banner falls.');
  } else if (foes.length === 0 || warlordDown) {
    st.phase = 'over'; st.winner = 'party';
    st.score += Math.max(0, (st.map.par + 3 - st.round)) * 60 +
      party.reduce((s, u) => s + u.hp, 0) * 4;
    log(st, warlordDown && foes.length ? 'The Warlord falls — the host breaks!' : 'The field is yours.');
  }
}

export function endTurn(st) {
  const u = activeUnit(st);
  if (u) u.acted = true;
  do {
    st.turnIdx++;
    if (st.turnIdx >= st.order.length) {
      st.round++; startRound(st);
      log(st, `— Round ${st.round} —`);
      break;
    }
  } while (!activeUnit(st)?.alive);
  checkEnd(st);
}

export function grade(st) {
  if (st.winner !== 'party') return '—';
  const fallen = st.units.filter(u => u.side === 'party' && !u.alive).length;
  if (st.round <= st.map.par && fallen === 0) return 'S';
  if (st.round <= st.map.par + 1 && fallen <= 1) return 'A';
  if (fallen <= 2) return 'B';
  return 'C';
}

// Enemy AI: for every reachable tile, value the best attack from there
// (kill > damage > counter risk), plus a pull toward the nearest foe of
// the enemy (the party) and a taste for cover. Deterministic ties.
export function aiPlan(st, u) {
  const tiles = reachable(st, u);
  let best = null;
  for (const t of tiles) {
    const probe = { ...u, x: t.x, y: t.y, moved: t.path.length - 1 };
    const terr = terrainAt(st, t.x, t.y);
    let value = terr.def * 2 + (terr.heal ? 3 : 0) - t.cost * 0.05;
    let target = null;
    for (const v of targetsFrom(st, probe, t.x, t.y)) {
      const f = forecast(st, probe, v, t.path.length - 1);
      let vScore = f.dmg * 3 + (f.kills ? 60 : 0) - f.counter * 2;
      if (v.cls === 'banneret') vScore += 25; // hunt the banner
      if (v.cls === 'mender') vScore += 10;
      if (!target || vScore > target.score) target = { unit: v, score: vScore };
    }
    if (target) value += target.score;
    else {
      const nearest = Math.min(...living(st, 'party').map(p =>
        Math.abs(p.x - t.x) + Math.abs(p.y - t.y)));
      value -= nearest * 1.6;
    }
    if (!best || value > best.value) best = { tile: t, target: target?.unit || null, value };
  }
  return best;
}

export function aiTakeTurn(st, u) {
  const plan = aiPlan(st, u);
  const events = [];
  if (plan.tile.x !== u.x || plan.tile.y !== u.y) {
    events.push({ type: 'move', unit: u, path: plan.tile.path });
    u.x = plan.tile.x; u.y = plan.tile.y; u.moved = plan.tile.path.length - 1;
  }
  if (plan.target && plan.target.alive) {
    events.push({ type: 'lunge', unit: u, toward: plan.target });
    events.push(...attack(st, u, plan.target));
  } else {
    u.acted = true;
    log(st, `${u.name} advances.`);
  }
  return events;
}
