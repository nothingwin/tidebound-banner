// balance.mjs — AI-vs-AI soak: party planner vs raider AI, win rate and
// round count per map/difficulty. Run: node tools/balance.mjs
import {
  newBattle, activeUnit, reachable, targetsFrom, forecast, attack,
  useSkill, endTurn, aiTakeTurn, living, dist,
} from '../game/src/sim.js';

function partyTurn(st, u) {
  const tiles = reachable(st, u);
  if (u.cls === 'mender') {
    const hurt = living(st, 'party').filter(v => v.hp < v.maxHp - 6)
      .sort((a, b) => a.hp - b.hp)[0];
    if (hurt && dist(hurt, u) <= 2) { useSkill(st, u, hurt); return; }
  }
  if (u.cls === 'banneret' && st.round % 3 === 1 &&
      living(st, 'party').filter(v => dist(v, u) <= 2).length >= 3) {
    useSkill(st, u); return;
  }
  let best = null;
  for (const tile of tiles) {
    const probe = { ...u, x: tile.x, y: tile.y };
    for (const v of targetsFrom(st, probe, tile.x, tile.y)) {
      const f = forecast(st, probe, v, tile.path.length - 1);
      const s = f.dmg * 3 + (f.kills ? 60 : 0) - f.counter * 2 +
        (v.cls === 'warlord' ? 20 : 0);
      if (!best || s > best.s) best = { tile, v, s };
    }
  }
  if (best) {
    u.x = best.tile.x; u.y = best.tile.y; u.moved = best.tile.path.length - 1;
    attack(st, u, best.v, { skill: u.cls === 'mage' || u.cls === 'archer' });
  } else {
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

for (let m = 0; m < 3; m++) for (let d = 0; d < 3; d++) {
  let wins = 0, rounds = 0; const N = 30;
  for (let seed = 1; seed <= N; seed++) {
    const st = newBattle(m, d, seed * 131 + m * 17 + d);
    let guard = 0;
    while (st.phase === 'play' && guard++ < 800) {
      const u = activeUnit(st);
      if (u?.alive) (u.side === 'foe' ? aiTakeTurn : partyTurn)(st, u);
      endTurn(st);
    }
    if (st.winner === 'party') wins++;
    rounds += st.round;
  }
  console.log(`map ${m + 1} diff ${d}: party wins ${wins}/${N}, avg rounds ${(rounds / N).toFixed(1)}`);
}
