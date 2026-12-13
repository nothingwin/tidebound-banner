// TIDEBOUND BANNER — sim tests. Run: node tests/test.mjs
import assert from 'node:assert';
import { MAPS, CLASSES } from '../game/src/config.js';
import {
  newBattle, activeUnit, reachable, targetsFrom, forecast, attack,
  useSkill, endTurn, aiPlan, aiTakeTurn, living, grade, checkEnd,
} from '../game/src/sim.js';

let pass = 0, fail = 0;
const t = (name, fn) => {
  try { fn(); pass++; } catch (e) { fail++; console.log('FAIL', name, '-', e.message); }
};

t('maps are 12x6 with valid terrain and spawns', () => {
  for (const m of MAPS) {
    assert.equal(m.grid.length, 6);
    for (const row of m.grid) assert.equal(row.length, 12);
    for (const s of [...m.party, ...m.foes]) {
      assert.ok(CLASSES[s.cls], s.cls);
      assert.notEqual(m.grid[s.y][s.x], 'w', 'spawn in river');
    }
    const seen = new Set();
    for (const s of [...m.party, ...m.foes]) {
      const k = s.x + ',' + s.y;
      assert.ok(!seen.has(k), 'overlap ' + k); seen.add(k);
    }
  }
});

t('initiative order is speed-sorted, scout first', () => {
  const st = newBattle(0, 1, 5);
  const spds = st.order.map(id => st.units.find(u => u.id === id).spd);
  assert.deepEqual(spds, [...spds].sort((a, b) => b - a));
  assert.equal(activeUnit(st).cls, 'scout');
});

t('river blocks movement, bridge crosses', () => {
  const st = newBattle(0, 1, 5);
  const bram = st.units.find(u => u.name === 'Bram');
  bram.x = 4; bram.y = 2;
  const tiles = reachable(st, bram);
  assert.ok(!tiles.some(t => st.map.grid[t.y][t.x] === 'w'));
  assert.ok(tiles.some(t => t.x === 6 && t.y === 2), 'bridge tile reachable');
  assert.ok(tiles.every(t => t.cost <= bram.move));
});

t('archer range 2-3, +1 from high ground', () => {
  const st = newBattle(0, 1, 5);
  const wren = st.units.find(u => u.name === 'Wren');
  const rusk = st.units.find(u => u.name === 'Rusk');
  wren.x = 5; wren.y = 2; rusk.x = 6; rusk.y = 2; // adjacent: too close
  assert.ok(!targetsFrom(st, wren).some(v => v.id === rusk.id));
  rusk.x = 8; // distance 3
  assert.ok(targetsFrom(st, wren).some(v => v.id === rusk.id));
  rusk.x = 9; // distance 4: out of range on meadow...
  assert.ok(!targetsFrom(st, wren).some(v => v.id === rusk.id));
  wren.x = 3; wren.y = 2; // high ground tile (grid[2][3]='h'), distance 6 no; move rusk
  rusk.x = 7; rusk.y = 2; // distance 4 from hill
  assert.ok(targetsFrom(st, wren).some(v => v.id === rusk.id), 'hill extends range');
});

t('forecast: cover, charge, counter', () => {
  const st = newBattle(0, 1, 5);
  const bram = st.units.find(u => u.name === 'Bram');
  const grond = st.units.find(u => u.name === 'Grond');
  bram.x = 7; bram.y = 2; grond.x = 8; grond.y = 2; // ash field, def 0
  const f0 = forecast(st, bram, grond, 0);
  const f4 = forecast(st, bram, grond, 4);
  assert.equal(f4.dmg - f0.dmg, 4, 'charge adds moved tiles');
  assert.ok(f0.counter > 0, 'brute counters in melee');
  const wren = st.units.find(u => u.name === 'Wren');
  wren.x = 6; wren.y = 2;
  assert.equal(forecast(st, wren, grond).counter, 0, 'no counter at range 2 vs melee');
});

t('hexer ignores pinewood cover', () => {
  const st = newBattle(0, 1, 5);
  const sable = st.units.find(u => u.name === 'Sable');
  const sera = st.units.find(u => u.name === 'Sera');
  sera.x = 2; sera.y = 0; // pinewood
  sable.x = 2; sable.y = 2;
  const rusk = st.units.find(u => u.name === 'Rusk');
  rusk.x = 2; rusk.y = 1; rusk.atk = sable.atk;
  assert.equal(forecast(st, sable, sera).dmg - forecast(st, rusk, sera).dmg, 2);
});

t('attack kills, scores, ends map when routed', () => {
  const st = newBattle(0, 1, 5);
  for (const u of living(st, 'foe')) u.hp = 1;
  const sera = st.units.find(u => u.name === 'Sera');
  for (const foe of [...living(st, 'foe')]) {
    sera.x = foe.x - 1; sera.y = foe.y; sera.acted = false;
    attack(st, sera, foe);
  }
  assert.equal(st.phase, 'over');
  assert.equal(st.winner, 'party');
  assert.ok(st.score > 0 && grade(st).length === 1);
});

t('banneret falling loses the map', () => {
  const st = newBattle(0, 1, 5);
  const sera = st.units.find(u => u.name === 'Sera');
  sera.hp = 0; sera.alive = false;
  checkEnd(st);
  assert.equal(st.winner, 'foe');
});

t('warlord falling wins map III with foes standing', () => {
  const st = newBattle(2, 1, 5);
  const mal = st.units.find(u => u.name === 'Malachar');
  mal.hp = 0; mal.alive = false;
  checkEnd(st);
  assert.equal(st.winner, 'party');
});

t('skills: rally, mend, second wind, splash', () => {
  const st = newBattle(0, 1, 5);
  const sera = st.units.find(u => u.name === 'Sera');
  const bram = st.units.find(u => u.name === 'Bram');
  bram.x = sera.x + 1; bram.y = sera.y;
  useSkill(st, sera);
  assert.equal(bram.rally, 3);
  const mira = st.units.find(u => u.name === 'Mira');
  bram.hp = 5; mira.x = bram.x; mira.y = bram.y + 1;
  useSkill(st, mira, bram);
  assert.equal(bram.hp, 17);
  const fenn = st.units.find(u => u.name === 'Fenn');
  fenn.moved = 5;
  useSkill(st, fenn);
  assert.equal(fenn.moved, 0);
  assert.equal(fenn.acted, false, 'scout still acts after second wind');
  const odo = st.units.find(u => u.name === 'Odo');
  const rusk = st.units.find(u => u.name === 'Rusk');
  const varga = st.units.find(u => u.name === 'Varga');
  odo.x = 7; odo.y = 2; rusk.x = 8; rusk.y = 2; varga.x = 9; varga.y = 2;
  const before = varga.hp;
  attack(st, odo, rusk, { skill: true });
  assert.equal(before - varga.hp, 4, 'emberburst splash');
});

t('AI plan moves toward party and attacks in range', () => {
  const st = newBattle(0, 1, 5);
  const rusk = st.units.find(u => u.name === 'Rusk');
  const plan = aiPlan(st, rusk);
  assert.ok(plan.tile);
  const sera = st.units.find(u => u.name === 'Sera');
  rusk.x = sera.x + 2; rusk.y = sera.y;
  const events = aiTakeTurn(st, rusk);
  assert.ok(events.some(e => e.type === 'damage'), 'raider strikes');
});

t('full AI-vs-AI battles terminate on every map and difficulty', () => {
  for (let m = 0; m < 3; m++) for (let d = 0; d < 3; d++) {
    const st = newBattle(m, d, 100 + m * 10 + d);
    // party plays by the same planner (attack nearest reachable foe)
    let guard = 0;
    while (st.phase === 'play' && guard++ < 600) {
      const u = activeUnit(st);
      if (!u || !u.alive) { endTurn(st); continue; }
      if (u.side === 'foe') aiTakeTurn(st, u);
      else {
        // party: mirror planner against foes
        const tiles = reachable(st, u);
        let best = null;
        for (const tile of tiles) {
          const probe = { ...u, x: tile.x, y: tile.y };
          for (const v of targetsFrom(st, probe, tile.x, tile.y)) {
            const f = forecast(st, probe, v, tile.path.length - 1);
            const s = f.dmg * 3 + (f.kills ? 60 : 0) - f.counter * 2;
            if (!best || s > best.s) best = { tile, v, s };
          }
        }
        if (u.cls === 'mender') {
          const hurtAlly = living(st, 'party').find(v => v.hp < v.maxHp - 6);
          if (hurtAlly && Math.abs(hurtAlly.x - u.x) + Math.abs(hurtAlly.y - u.y) <= 2) {
            useSkill(st, u, hurtAlly); endTurn(st); continue;
          }
        }
        if (best) {
          u.x = best.tile.x; u.y = best.tile.y; u.moved = best.tile.path.length - 1;
          attack(st, u, best.v, { skill: u.cls === 'mage' || u.cls === 'archer' });
        } else {
          // advance toward nearest foe
          const foes = living(st, 'foe');
          if (foes.length) {
            const tile = tiles.reduce((a, b) => {
              const da = Math.min(...foes.map(f => Math.abs(f.x - a.x) + Math.abs(f.y - a.y)));
              const db = Math.min(...foes.map(f => Math.abs(f.x - b.x) + Math.abs(f.y - b.y)));
              return db < da ? b : a;
            });
            u.x = tile.x; u.y = tile.y;
          }
          u.acted = true;
        }
      }
      endTurn(st);
    }
    assert.equal(st.phase, 'over', `map ${m} diff ${d} terminates (guard ${guard})`);
    assert.ok(st.round < 40, `map ${m} diff ${d} rounds ${st.round}`);
  }
});

t('deterministic: same seed, same battle', () => {
  const run = () => {
    const st = newBattle(0, 1, 42);
    let guard = 0;
    while (st.phase === 'play' && guard++ < 300) {
      const u = activeUnit(st);
      if (u?.alive) aiTakeTurn(st, { ...u, side: u.side }); // foe planner for all
      endTurn(st);
    }
    return st.units.map(u => u.hp).join(',');
  };
  assert.equal(run(), run());
});

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
