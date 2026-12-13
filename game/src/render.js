// TIDEBOUND BANNER — canvas renderer: board, units, panel, screens.
// Everything is drawn with code (no images), landscape 1280x480.

import { W, H, COLS, ROWS, TILE, BOARD_X, BOARD_Y, PANEL_X, PANEL_W, TERRAIN, CLASSES } from './config.js';
import { terrainAt, activeUnit, living, grade } from './sim.js';

export const tileCX = x => BOARD_X + x * TILE + TILE / 2;
export const tileCY = y => BOARD_Y + y * TILE + TILE / 2;

function rr(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r); g.closePath();
}

function text(g, s, x, y, size, col, align = 'left', weight = 'bold') {
  g.font = `${weight} ${size}px Georgia, 'Times New Roman', serif`;
  g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = col;
  g.fillText(s, x, y);
}

function wrap(g, s, x, y, maxW, size, col, lh = 16) {
  g.font = `${size}px Georgia, serif`;
  const words = s.split(' '); let line = '', yy = y;
  for (const w of words) {
    if (g.measureText(line + w).width > maxW && line) {
      text(g, line.trim(), x, yy, size, col, 'left', 'normal'); yy += lh; line = '';
    }
    line += w + ' ';
  }
  if (line.trim()) text(g, line.trim(), x, yy, size, col, 'left', 'normal');
  return yy + lh;
}

const hash = (x, y, n) => { let h = (x * 374761393 + y * 668265263 + n * 974634) >>> 0; h = (h ^ (h >> 13)) * 1274126177 >>> 0; return ((h ^ (h >> 16)) >>> 0) / 4294967295; };

function drawTerrain(g, st, time) {
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const ch = st.map.grid[y][x], t = TERRAIN[ch];
    const px = BOARD_X + x * TILE, py = BOARD_Y + y * TILE;
    g.fillStyle = (x + y) % 2 ? t.col : t.col2;
    g.fillRect(px, py, TILE, TILE);
    // deterministic texture flecks
    for (let i = 0; i < 5; i++) {
      g.fillStyle = 'rgba(0,0,0,0.10)';
      g.fillRect(px + 6 + hash(x, y, i) * (TILE - 14), py + 6 + hash(y, x, i + 9) * (TILE - 14), 3, 2);
    }
    const cx = px + TILE / 2, cy = py + TILE / 2;
    if (ch === 'f') { // pines
      for (const [ox, oy, s] of [[-14, 6, 1], [12, 10, 0.8], [0, -10, 0.9]]) {
        g.fillStyle = '#5a3d22'; g.fillRect(cx + ox - 2, cy + oy + 8 * s, 4, 8 * s);
        g.fillStyle = '#1e4a2a';
        g.beginPath(); g.moveTo(cx + ox, cy + oy - 20 * s);
        g.lineTo(cx + ox - 13 * s, cy + oy + 10 * s); g.lineTo(cx + ox + 13 * s, cy + oy + 10 * s);
        g.closePath(); g.fill();
        g.fillStyle = '#2c6b3c';
        g.beginPath(); g.moveTo(cx + ox, cy + oy - 20 * s);
        g.lineTo(cx + ox - 8 * s, cy + oy + 2 * s); g.lineTo(cx + ox + 8 * s, cy + oy + 2 * s);
        g.closePath(); g.fill();
      }
    } else if (ch === 'h') { // high ground peak
      g.fillStyle = '#a08a58';
      g.beginPath(); g.moveTo(cx, py + 10); g.lineTo(px + 10, py + TILE - 10);
      g.lineTo(px + TILE - 10, py + TILE - 10); g.closePath(); g.fill();
      g.fillStyle = '#e8dcc0';
      g.beginPath(); g.moveTo(cx, py + 10); g.lineTo(cx - 9, py + 26); g.lineTo(cx + 9, py + 26);
      g.closePath(); g.fill();
    } else if (ch === 'w') { // river waves
      g.strokeStyle = 'rgba(190,230,250,0.55)'; g.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        const wy = py + 14 + i * 18, ph = Math.sin(time / 500 + x + i) * 3;
        g.beginPath();
        g.moveTo(px + 6, wy + ph);
        g.quadraticCurveTo(px + TILE / 2, wy - 6 + ph, px + TILE - 6, wy + ph);
        g.stroke();
      }
    } else if (ch === 'b') { // bridge planks
      g.fillStyle = '#b58a4e';
      for (let i = 0; i < 4; i++) g.fillRect(px + 3, py + 4 + i * 16, TILE - 6, 12);
      g.fillStyle = 'rgba(0,0,0,0.25)';
      for (let i = 0; i < 4; i++) g.fillRect(px + 3, py + 15 + i * 16, TILE - 6, 2);
      g.fillStyle = '#6e5226'; g.fillRect(px + 2, py, 5, TILE); g.fillRect(px + TILE - 7, py, 5, TILE);
    } else if (ch === 's') { // lantern shrine
      const glow = 0.55 + Math.sin(time / 350 + x) * 0.2;
      const grad = g.createRadialGradient(cx, cy, 2, cx, cy, 34);
      grad.addColorStop(0, `rgba(255,210,90,${glow})`); grad.addColorStop(1, 'rgba(255,210,90,0)');
      g.fillStyle = grad; g.fillRect(px, py, TILE, TILE);
      g.fillStyle = '#4a3d66'; g.fillRect(cx - 3, cy - 6, 6, 26);
      g.fillStyle = '#ffd94a'; rr(g, cx - 9, cy - 24, 18, 20, 4); g.fill();
      g.strokeStyle = '#2c2440'; g.lineWidth = 2; rr(g, cx - 9, cy - 24, 18, 20, 4); g.stroke();
      text(g, '+4', cx, py + TILE - 9, 12, '#ffe9a8', 'center');
    } else if (ch === 'k') { // fort battlements
      g.fillStyle = '#8a8592'; g.fillRect(px + 6, py + 16, TILE - 12, TILE - 24);
      for (let i = 0; i < 4; i++) g.fillRect(px + 6 + i * 15, py + 6, 10, 14);
      g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(cx - 6, py + TILE - 26, 12, 18);
      g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 1;
      g.strokeRect(px + 6, py + 16, TILE - 12, TILE - 24);
    } else if (ch === 'a') { // ash + embers
      g.fillStyle = 'rgba(255,120,40,0.8)';
      for (let i = 0; i < 4; i++)
        g.fillRect(px + 8 + hash(x, y, i + 20) * (TILE - 16), py + 8 + hash(y, x, i + 30) * (TILE - 16), 3, 3);
    } else if (ch === 'm') { // marsh reeds
      g.strokeStyle = '#2f4f36'; g.lineWidth = 2;
      for (let i = 0; i < 5; i++) {
        const rx = px + 10 + i * 12;
        g.beginPath(); g.moveTo(rx, py + TILE - 8);
        g.quadraticCurveTo(rx + 3, py + 26, rx + (hash(x, y, i) * 8 - 4), py + 14); g.stroke();
      }
      g.fillStyle = 'rgba(140,200,220,0.35)';
      g.beginPath(); g.ellipse(cx, py + TILE - 14, 22, 6, 0, 0, 7); g.fill();
    }
    if (ch === '.') { // grass tufts + wildflowers
      g.strokeStyle = 'rgba(20,60,30,0.7)'; g.lineWidth = 1.6;
      for (let i = 0; i < 4; i++) {
        const gx = px + 8 + hash(x, y, i + 40) * (TILE - 16), gy = py + 12 + hash(y, x, i + 50) * (TILE - 18);
        g.beginPath(); g.moveTo(gx, gy); g.lineTo(gx - 3, gy - 7);
        g.moveTo(gx + 3, gy); g.lineTo(gx + 5, gy - 8); g.stroke();
      }
      if (hash(x, y, 77) > 0.55) {
        g.fillStyle = hash(x, y, 78) > 0.5 ? '#ffe9a8' : '#f2a8c8';
        for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(px + 12 + hash(x, y, i + 80) * 42, py + 12 + hash(y, x, i + 90) * 42, 2.4, 0, 7); g.fill(); }
      }
    }
    g.strokeStyle = 'rgba(0,0,0,0.28)'; g.lineWidth = 1;
    g.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
  }
}

function drawUnit(g, u, time, opts) {
  const c = CLASSES[u.cls];
  const cx = tileCX(u.x) + (opts.dx || 0), cy = tileCY(u.y) + (opts.dy || 0);
  const bob = u.alive ? Math.sin(time / 420 + u.id * 1.7) * 1.6 : 0;
  // shadow + team ring
  g.fillStyle = 'rgba(0,0,0,0.35)';
  g.beginPath(); g.ellipse(cx, cy + 24, 20, 6, 0, 0, 7); g.fill();
  g.strokeStyle = u.side === 'party' ? '#ffd94a' : '#ff5040';
  g.lineWidth = opts.active ? 4 : 2.5;
  g.beginPath(); g.ellipse(cx, cy + 23, 21, 7, 0, 0, 7); g.stroke();
  if (opts.active) {
    const p = 1 + Math.sin(time / 160) * 0.12;
    g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 2;
    g.beginPath(); g.ellipse(cx, cy + 23, 25 * p, 9 * p, 0, 0, 7); g.stroke();
  }
  // body: cloak trapezoid + head + glyph crest
  const dim = u.acted && u.side === 'party' ? 0.55 : 1;
  g.globalAlpha = dim;
  // Faction cloak first (instant friend/foe read), class colour as sash+hood.
  const cloak = u.side === 'party' ? '#175263' : '#6e1f1a';
  const cloakDark = u.side === 'party' ? '#0e3542' : '#471310';
  g.fillStyle = cloakDark;
  g.beginPath();
  g.moveTo(cx - 15, cy + 22 + bob); g.lineTo(cx - 9, cy - 8 + bob);
  g.lineTo(cx + 9, cy - 8 + bob); g.lineTo(cx + 15, cy + 22 + bob);
  g.closePath(); g.fill();
  g.fillStyle = cloak;
  g.beginPath();
  g.moveTo(cx - 11, cy + 20 + bob); g.lineTo(cx - 6, cy - 6 + bob);
  g.lineTo(cx + 6, cy - 6 + bob); g.lineTo(cx + 11, cy + 20 + bob);
  g.closePath(); g.fill();
  g.fillStyle = c.col; // class sash across the cloak
  g.beginPath();
  g.moveTo(cx - 8, cy + 14 + bob); g.lineTo(cx + 7, cy - 4 + bob);
  g.lineTo(cx + 10, cy - 1 + bob); g.lineTo(cx - 5, cy + 17 + bob);
  g.closePath(); g.fill();
  g.fillStyle = '#f0c8a0';
  g.beginPath(); g.arc(cx, cy - 15 + bob, 8.5, 0, 7); g.fill();
  g.fillStyle = c.dark;
  g.beginPath(); g.arc(cx, cy - 18 + bob, 8.5, Math.PI, 0); g.fill(); // hood/helm
  if (u.cls === 'warlord' || u.cls === 'banneret') { // crown / banner pole
    g.fillStyle = '#ffd94a';
    for (let i = -1; i <= 1; i++) g.fillRect(cx + i * 6 - 2, cy - 32 + bob, 4, 8);
  }
  if (u.cls === 'banneret') {
    g.strokeStyle = '#6e5226'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(cx + 13, cy + 20 + bob); g.lineTo(cx + 13, cy - 30 + bob); g.stroke();
    g.fillStyle = '#ffd94a';
    const wave = Math.sin(time / 200) * 3;
    g.beginPath(); g.moveTo(cx + 13, cy - 30 + bob);
    g.lineTo(cx + 32, cy - 25 + bob + wave); g.lineTo(cx + 13, cy - 18 + bob);
    g.closePath(); g.fill();
  }
  text(g, c.glyph, cx, cy + 9 + bob, 17, 'rgba(0,0,0,0.75)', 'center');
  g.globalAlpha = 1;
  // weapon in hand, per class
  g.strokeStyle = '#e8e2d4'; g.lineWidth = 3; g.lineCap = 'round';
  const wx = cx + 14, wy = cy + 2 + bob;
  if (u.cls === 'archer' || u.cls === 'crossbow') {
    g.strokeStyle = '#8a5c2a'; g.lineWidth = 3;
    g.beginPath(); g.arc(wx, wy - 4, 13, -1.2, 1.2); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(wx + 5, wy - 16); g.lineTo(wx + 5, wy + 8); g.stroke();
  } else if (u.cls === 'mage' || u.cls === 'hexer' || u.cls === 'mender') {
    g.strokeStyle = '#6e5226'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(wx, wy + 16); g.lineTo(wx, wy - 22); g.stroke();
    g.fillStyle = u.cls === 'mender' ? '#5ee06e' : u.cls === 'mage' ? '#ff9a4a' : '#c44aff';
    g.beginPath(); g.arc(wx, wy - 26, 5.5, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.85)';
    g.beginPath(); g.arc(wx - 1.5, wy - 28, 1.8, 0, 7); g.fill();
  } else if (u.cls === 'lancer' || u.cls === 'raider') {
    g.strokeStyle = '#8a5c2a'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(wx - 4, wy + 16); g.lineTo(wx + 6, wy - 24); g.stroke();
    g.fillStyle = '#dfe6ee';
    g.beginPath(); g.moveTo(wx + 6, wy - 32); g.lineTo(wx + 1, wy - 20); g.lineTo(wx + 11, wy - 20); g.closePath(); g.fill();
  } else if (u.cls === 'brute' || u.cls === 'warlord') {
    g.strokeStyle = '#5a3d22'; g.lineWidth = 4;
    g.beginPath(); g.moveTo(wx, wy + 14); g.lineTo(wx + 4, wy - 14); g.stroke();
    g.fillStyle = '#9aa4ae'; g.fillRect(wx - 2, wy - 26, 15, 13);
    g.strokeStyle = 'rgba(0,0,0,0.4)'; g.lineWidth = 1.5; g.strokeRect(wx - 2, wy - 26, 15, 13);
  } else { // sword + shield
    g.beginPath(); g.moveTo(wx, wy + 8); g.lineTo(wx + 9, wy - 16); g.stroke();
    g.strokeStyle = '#ffd94a'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(wx - 3, wy + 3); g.lineTo(wx + 5, wy + 9); g.stroke();
    g.fillStyle = c.dark; rr(g, cx - 24, wy - 8, 13, 18, 4); g.fill();
    g.strokeStyle = c.col; g.lineWidth = 2; rr(g, cx - 24, wy - 8, 13, 18, 4); g.stroke();
  }
  // name plate + HP bar
  g.font = "bold 12px Georgia, serif";
  const nw = g.measureText(u.name).width + 12;
  g.fillStyle = 'rgba(6,12,20,0.72)'; rr(g, cx - nw / 2, cy - 47 + bob, nw, 16, 5); g.fill();
  text(g, u.name, cx, cy - 39 + bob, 12, '#fff', 'center');
  const bw = 44, bx = cx - bw / 2, by = cy + 27;
  g.fillStyle = 'rgba(0,0,0,0.65)'; g.fillRect(bx - 1, by - 1, bw + 2, 8);
  const frac = Math.max(0, u.hp / u.maxHp);
  g.fillStyle = frac > 0.5 ? '#5ee06e' : frac > 0.25 ? '#ffb84a' : '#ff5040';
  g.fillRect(bx, by, bw * frac, 6);
  text(g, `${u.hp}`, cx + bw / 2 + 9, by + 3, 11, '#fff', 'left');
  if (u.rally > 0) text(g, '▲', cx - bw / 2 - 8, by + 3, 11, '#ffd94a', 'center');
}

export function drawBattle(g, st, ui, time) {
  // backdrop
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#16283a'); grad.addColorStop(1, '#0d1a28');
  g.fillStyle = grad; g.fillRect(0, 0, W, H);

  drawHeader(g, st, ui);
  drawTerrain(g, st, time);

  // movement / target highlights
  if (ui.reach) for (const t of ui.reach) {
    if (t.cost === 0) continue;
    g.fillStyle = 'rgba(90,180,255,0.34)';
    g.fillRect(BOARD_X + t.x * TILE + 2, BOARD_Y + t.y * TILE + 2, TILE - 4, TILE - 4);
    g.strokeStyle = 'rgba(160,220,255,0.8)'; g.lineWidth = 1.5;
    g.strokeRect(BOARD_X + t.x * TILE + 2.5, BOARD_Y + t.y * TILE + 2.5, TILE - 5, TILE - 5);
  }
  if (ui.path) for (const p of ui.path) {
    g.fillStyle = 'rgba(255,255,255,0.85)';
    g.beginPath(); g.arc(tileCX(p.x), tileCY(p.y), 4, 0, 7); g.fill();
  }
  // attack-range envelope around the active unit (always visible)
  const actU = activeUnit(st);
  if (actU && st.phase === 'play' && actU.side === 'party') {
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      const d = Math.abs(x - actU.x) + Math.abs(y - actU.y);
      if (d >= actU.rng[0] && d <= actU.rng[1]) {
        g.fillStyle = 'rgba(255,70,50,0.16)';
        g.fillRect(BOARD_X + x * TILE + 2, BOARD_Y + y * TILE + 2, TILE - 4, TILE - 4);
        g.strokeStyle = 'rgba(255,110,90,0.55)'; g.lineWidth = 1.5;
        g.strokeRect(BOARD_X + x * TILE + 2.5, BOARD_Y + y * TILE + 2.5, TILE - 5, TILE - 5);
      }
    }
  }
  if (ui.targets) for (const v of ui.targets) {
    const px = BOARD_X + v.x * TILE, py = BOARD_Y + v.y * TILE;
    g.fillStyle = 'rgba(255,60,40,0.30)'; g.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
    g.strokeStyle = '#ff5040'; g.lineWidth = 3;
    const L = 14;
    for (const [cx, cy, sx, sy] of [[px + 3, py + 3, 1, 1], [px + TILE - 3, py + 3, -1, 1],
      [px + 3, py + TILE - 3, 1, -1], [px + TILE - 3, py + TILE - 3, -1, -1]]) {
      g.beginPath(); g.moveTo(cx + sx * L, cy); g.lineTo(cx, cy); g.lineTo(cx, cy + sy * L); g.stroke();
    }
  }
  if (ui.healTargets) for (const v of ui.healTargets) {
    g.strokeStyle = '#5ee06e'; g.lineWidth = 3;
    g.strokeRect(BOARD_X + v.x * TILE + 3.5, BOARD_Y + v.y * TILE + 3.5, TILE - 7, TILE - 7);
  }
  // cursor
  if (ui.cursor && st.phase === 'play') {
    g.strokeStyle = '#ffffff'; g.lineWidth = 2.5;
    g.strokeRect(BOARD_X + ui.cursor.x * TILE + 1.5, BOARD_Y + ui.cursor.y * TILE + 1.5, TILE - 3, TILE - 3);
  }

  const act = activeUnit(st);
  const sorted = [...st.units].filter(u => u.alive).sort((a, b) => a.y - b.y);
  for (const u of sorted) {
    const off = ui.offsets?.get(u.id) || {};
    drawUnit(g, u, time, { active: act && u.id === act.id && st.phase === 'play', ...off });
  }

  // particles + floaters
  for (const p of ui.particles || []) {
    g.globalAlpha = Math.max(0, p.life);
    g.fillStyle = p.col;
    g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.fill();
  }
  g.globalAlpha = 1;
  for (const f of ui.floaters || []) {
    g.globalAlpha = Math.max(0, Math.min(1, f.life));
    text(g, f.text, f.x, f.y, f.size || 22, f.col, 'center');
    g.strokeStyle = 'rgba(0,0,0,0.6)'; g.lineWidth = 3;
  }
  g.globalAlpha = 1;

  if (ui.callout) {
    const a = Math.min(1, ui.callout.life);
    g.globalAlpha = a;
    g.fillStyle = 'rgba(10,16,26,0.72)';
    const bw = 430; rr(g, BOARD_X + (COLS * TILE - bw) / 2, 68, bw, 46, 10); g.fill();
    g.strokeStyle = '#ffd94a'; g.lineWidth = 2;
    rr(g, BOARD_X + (COLS * TILE - bw) / 2, 68, bw, 46, 10); g.stroke();
    text(g, ui.callout.text, BOARD_X + COLS * TILE / 2, 92, 30, '#ffd94a', 'center');
    g.globalAlpha = 1;
  }

  drawPanel(g, st, ui, time);
  if (ui.screen === 'help') drawHelp(g);
  if (st.phase === 'over') drawEndCard(g, st, ui);
}

function drawHeader(g, st, ui) {
  g.fillStyle = 'rgba(8,14,22,0.9)'; g.fillRect(0, 0, W, 54);
  g.fillStyle = '#ffd94a'; g.fillRect(0, 54, W, 2);
  text(g, '⚑ TIDEBOUND BANNER', 16, 20, 21, '#ffd94a');
  text(g, `${st.map.name} · ${st.map.objective}`, 16, 42, 13, '#cfe3f5', 'left', 'normal');
  text(g, `ROUND ${st.round} / par ${st.map.par}`, 470, 20, 19, '#ffffff', 'center');
  const party = living(st, 'party').length, foes = living(st, 'foe').length;
  text(g, `Company ${party}  ⚔  Raiders ${foes}`, 470, 42, 13, '#cfe3f5', 'center', 'normal');
  text(g, `SCORE ${st.score}`, 700, 20, 19, '#9ee06e', 'center');
  text(g, `felled ${st.kills} · crits ${st.crits}`, 700, 42, 13, '#cfe3f5', 'center', 'normal');
  // initiative strip: who acts next, in order
  text(g, 'TURN ORDER', 850, 13, 11, '#8fb6d9', 'left');
  const upcoming = st.order.slice(st.turnIdx, st.turnIdx + 9)
    .map(id => st.units.find(u => u.id === id)).filter(u => u && u.alive);
  upcoming.forEach((u, i) => {
    const x = 850 + i * 46, c = CLASSES[u.cls];
    g.fillStyle = i === 0 ? '#ffd94a' : (u.side === 'party' ? '#175263' : '#6e1f1a');
    rr(g, x, 22, 40, 26, 6); g.fill();
    g.strokeStyle = c.col; g.lineWidth = 2; rr(g, x, 22, 40, 26, 6); g.stroke();
    text(g, c.glyph, x + 13, 35, 15, i === 0 ? '#222' : c.col, 'center');
    text(g, u.name.slice(0, 4), x + 28, 35, 9.5, i === 0 ? '#222' : '#ffffff', 'center');
  });
}

function unitCard(g, u, x, y, w, title) {
  const c = CLASSES[u.cls];
  g.fillStyle = 'rgba(255,255,255,0.07)'; rr(g, x, y, w, 86, 8); g.fill();
  g.strokeStyle = u.side === 'party' ? '#ffd94a' : '#ff5040'; g.lineWidth = 1.5;
  rr(g, x, y, w, 86, 8); g.stroke();
  text(g, title, x + 10, y + 13, 11, '#8fb6d9');
  text(g, `${c.glyph} ${u.name} — ${c.name}`, x + 10, y + 33, 18, c.col);
  text(g, `HP ${u.hp}/${u.maxHp}   ATK ${u.atk}${u.rally ? '+' + u.rally : ''}   DEF ${u.def}   MOV ${u.move}   RNG ${u.rng[0]}–${u.rng[1]}   SPD ${u.spd}   CRIT ${u.crit}%`,
    x + 10, y + 55, 13.5, '#ffffff', 'left', 'normal');
  text(g, c.skillText, x + 10, y + 74, 12.5, '#ffe9a8', 'left', 'normal');
  // hp bar
  g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(x + w - 110, y + 24, 100, 9);
  g.fillStyle = u.hp / u.maxHp > 0.5 ? '#5ee06e' : '#ffb84a';
  g.fillRect(x + w - 110, y + 24, 100 * Math.max(0, u.hp / u.maxHp), 9);
}

function drawPanel(g, st, ui, time) {
  const x = PANEL_X, w = PANEL_W;
  g.fillStyle = 'rgba(8,14,22,0.88)'; rr(g, x, 62, w, H - 74, 10); g.fill();
  g.strokeStyle = 'rgba(255,217,74,0.4)'; g.lineWidth = 1.5; rr(g, x, 62, w, H - 74, 10); g.stroke();
  const act = activeUnit(st);
  let y = 72;
  if (act && st.phase === 'play') {
    unitCard(g, act, x + 10, y, w - 20,
      act.side === 'party' ? (ui.moved ? 'NOW ACT — attack, skill, or wait' : 'YOUR TURN — click a blue tile to move')
        : 'RAIDER TURN');
    y += 94;
  }
  if (ui.forecast) {
    const f = ui.forecast;
    g.fillStyle = 'rgba(255,80,64,0.16)'; rr(g, x + 10, y, w - 20, 64, 8); g.fill();
    g.strokeStyle = '#ff5040'; rr(g, x + 10, y, w - 20, 64, 8); g.stroke();
    text(g, `FORECAST  ${f.att.name} → ${f.def.name}`, x + 20, y + 15, 14, '#ffb0a0');
    text(g, `Damage ${f.dmg}${f.kills ? '  —  LETHAL!' : ''}   Crit ${f.crit}%   Counter ${f.counter || 'none'}`,
      x + 20, y + 37, 15, '#ffffff', 'left', 'normal');
    text(g, f.note || 'Click the target again to strike · Esc to cancel', x + 20, y + 55, 12, '#cfe3f5', 'left', 'normal');
    y += 72;
  } else if (ui.hover) {
    const u = ui.hover;
    unitCard(g, u, x + 10, y, w - 20, u.side === 'party' ? 'COMPANY' : 'RAIDER');
    y += 94;
  } else {
    text(g, 'HOW A TURN WORKS', x + 20, y + 12, 12, '#8fb6d9');
    y = wrap(g, 'Units act in speed order (strip, top right). Move on blue tiles, then strike a red target, use the class skill, or wait. Pinewood and forts soak damage, high ground hits harder, shrine lanterns mend +4. If Sera the Banneret falls, the company breaks.',
      x + 20, y + 32, w - 40, 13, '#dbe9f5', 17) + 4;
  }
  // action buttons (rects shared with input via ui.buttons)
  ui.buttons = [];
  if (act && act.side === 'party' && st.phase === 'play' && !ui.animating) {
    const c = CLASSES[act.cls];
    const defs = [
      { id: 'skill', label: `✦ ${c.skill} [F]`, enabled: ui.canSkill },
      { id: 'wait', label: 'Wait [E]', enabled: true },
      { id: 'undo', label: 'Undo move [U]', enabled: ui.moved },
    ];
    defs.forEach((b, i) => {
      const bx = x + 10 + i * ((w - 28) / 3 + 4), bw = (w - 28) / 3;
      g.fillStyle = b.enabled ? '#2c5c8a' : 'rgba(255,255,255,0.08)';
      rr(g, bx, y, bw, 34, 7); g.fill();
      if (b.enabled) { g.strokeStyle = '#9fd0ff'; g.lineWidth = 1.5; rr(g, bx, y, bw, 34, 7); g.stroke(); }
      text(g, b.label, bx + bw / 2, y + 17, 13.5, b.enabled ? '#ffffff' : '#7a8a99', 'center');
      ui.buttons.push({ ...b, x: bx, y, w: bw, h: 34 });
    });
    y += 42;
  }
  // terrain legend + log
  const terr = ui.cursor ? terrainAt(st, ui.cursor.x, ui.cursor.y) : null;
  if (terr) {
    text(g, `▦ ${terr.name}: move cost ${terr.cost >= 99 ? '—' : terr.cost}, cover +${terr.def} DEF, +${terr.atk} ATK${terr.heal ? ', heals ' + terr.heal : ''}`,
      x + 20, y + 8, 12.5, '#ffe9a8', 'left', 'normal');
    y += 20;
  }
  text(g, 'BATTLE LOG', x + 20, y + 8, 11, '#8fb6d9');
  y += 22;
  for (const line of st.log.slice(0, 4)) {
    text(g, '· ' + line, x + 20, y, 12.5, '#cfe3f5', 'left', 'normal');
    y += 16;
    if (y > H - 96) break;
  }
  // roster: both companies at a glance, HP pips, fallen crossed out
  const rosterY = H - 94;
  text(g, 'COMPANY', x + 20, rosterY, 11, '#ffd94a');
  text(g, 'RAIDERS', x + w / 2 + 8, rosterY, 11, '#ff8a7a');
  const drawRoster = (side, rx) => {
    st.units.filter(u => u.side === side).forEach((u, i) => {
      const ry = rosterY + 14 + (i % 4) * 13, cx2 = rx + ((i / 4) | 0) * 104;
      const c = CLASSES[u.cls];
      g.globalAlpha = u.alive ? 1 : 0.38;
      text(g, `${c.glyph} ${u.name}`, cx2, ry, 11.5, u.alive ? '#e8f2fa' : '#8a94a0', 'left', 'normal');
      g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(cx2 + 58, ry - 3, 38, 6);
      g.fillStyle = u.hp / u.maxHp > 0.5 ? '#5ee06e' : u.hp / u.maxHp > 0.25 ? '#ffb84a' : '#ff5040';
      if (u.alive) g.fillRect(cx2 + 58, ry - 3, 38 * Math.max(0, u.hp / u.maxHp), 6);
      if (!u.alive) {
        g.strokeStyle = '#ff5040'; g.lineWidth = 1.6;
        g.beginPath(); g.moveTo(cx2, ry); g.lineTo(cx2 + 52, ry); g.stroke();
      }
      g.globalAlpha = 1;
    });
  };
  drawRoster('party', x + 20);
  drawRoster('foe', x + w / 2 + 8);
  text(g, 'Click move/strike · Arrows+Enter · F skill · E wait · H help · M mute · R restart',
    x + w / 2, H - 22, 11.5, '#7a94ad', 'center', 'normal');
}

function drawHelp(g) {
  g.fillStyle = 'rgba(6,10,16,0.88)'; g.fillRect(0, 0, W, H);
  text(g, '⚑ TIDEBOUND BANNER — field manual', W / 2, 52, 30, '#ffd94a', 'center');
  const lines = [
    ['Goal', 'Rout the raiders on each map (map III: fell the Ash Warlord). Lose Sera the Banneret and the company breaks.'],
    ['Turn order', 'Fastest unit acts first — the strip at top right. Each turn: move, then attack / skill / wait.'],
    ['Movement', 'Blue tiles are reachable; pinewood, hills and forts cost 2, marsh 3, the river is impassable except the bridge.'],
    ['Combat', 'Damage = ATK + terrain − DEF − cover. Defenders counter at half strength if you are in their range. Crits deal ×1.7.'],
    ['Terrain', 'Pinewood +2 cover · fort +3 · high ground +2 ATK (archers +1 range) · shrine lantern mends +4 · ash +1 ATK.'],
    ['Skills', 'Rally +3 ATK aura · Charge scales with distance · Volley/Emberburst splash · Mend heals 12 · Second Wind moves again.'],
    ['Keys', 'Mouse click, or arrows + Enter. F skill · E wait · U undo move · Tab next target · H help · M mute · R restart.'],
  ];
  let y = 104;
  for (const [k, v] of lines) {
    text(g, k, 190, y, 16, '#ffd94a');
    y = wrap(g, v, 330, y, 760, 15, '#e8f2fa', 19) + 12;
  }
  text(g, 'Press H or click to return to the battle', W / 2, H - 34, 15, '#8fb6d9', 'center', 'normal');
}

function drawEndCard(g, st, ui) {
  const win = st.winner === 'party';
  g.fillStyle = 'rgba(6,10,16,0.55)'; g.fillRect(0, 54, BOARD_X + COLS * TILE, H - 54);
  const bw = 520, bx = BOARD_X + (COLS * TILE - bw) / 2, by = 120;
  g.fillStyle = 'rgba(10,18,28,0.95)'; rr(g, bx, by, bw, 240, 14); g.fill();
  g.strokeStyle = win ? '#ffd94a' : '#ff5040'; g.lineWidth = 3; rr(g, bx, by, bw, 240, 14); g.stroke();
  text(g, win ? '⚑ VICTORY' : 'THE BANNER FALLS', bx + bw / 2, by + 44, 40, win ? '#ffd94a' : '#ff6e5e', 'center');
  text(g, win ? st.map.objective + ' — done.' : 'The raiders hold the river tonight.',
    bx + bw / 2, by + 82, 16, '#dbe9f5', 'center', 'normal');
  const fallen = st.units.filter(u => u.side === 'party' && !u.alive).length;
  text(g, `Rounds ${st.round} (par ${st.map.par})   ·   Company standing ${living(st, 'party').length}/6   ·   Fallen ${fallen}`,
    bx + bw / 2, by + 116, 15, '#ffffff', 'center', 'normal');
  text(g, `Score ${st.score}   ·   Raiders felled ${st.kills}   ·   Crits ${st.crits}   ·   Mended ${st.healed} HP`,
    bx + bw / 2, by + 142, 15, '#ffffff', 'center', 'normal');
  if (win) {
    text(g, `GRADE  ${grade(st)}`, bx + bw / 2, by + 182, 34, '#9ee06e', 'center');
    text(g, ui.campaignDone ? 'THE RIVER IS FREE — campaign complete!  [Enter] title'
      : 'Press Enter for the next map · R to replay this one', bx + bw / 2, by + 218, 14, '#8fb6d9', 'center', 'normal');
  } else {
    text(g, 'Press R to try the map again · Enter for title', bx + bw / 2, by + 200, 14, '#8fb6d9', 'center', 'normal');
  }
}

export function drawTitle(g, ui, time) {
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#1a2f47'); grad.addColorStop(0.6, '#23402e'); grad.addColorStop(1, '#0d1a28');
  g.fillStyle = grad; g.fillRect(0, 0, W, H);
  // river band + lanterns
  g.fillStyle = 'rgba(46,111,142,0.8)'; g.fillRect(0, 330, W, 70);
  g.strokeStyle = 'rgba(190,230,250,0.5)'; g.lineWidth = 2;
  for (let i = 0; i < 12; i++) {
    const y = 344 + (i % 3) * 18, x = (i * 113 + Math.sin(time / 600 + i) * 8) % W;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 30, y - 7, x + 60, y); g.stroke();
  }
  for (let i = 0; i < 9; i++) {
    const x = 70 + i * 145, y = 300 + Math.sin(time / 500 + i * 2) * 4;
    const glow = g.createRadialGradient(x, y, 2, x, y, 40);
    glow.addColorStop(0, 'rgba(255,210,90,0.75)'); glow.addColorStop(1, 'rgba(255,210,90,0)');
    g.fillStyle = glow; g.fillRect(x - 40, y - 40, 80, 80);
    g.fillStyle = '#ffd94a'; rr(g, x - 8, y - 11, 16, 20, 4); g.fill();
    g.strokeStyle = '#2c2440'; g.lineWidth = 2; rr(g, x - 8, y - 11, 16, 20, 4); g.stroke();
  }
  text(g, '⚑', W / 2, 66, 44, '#ffd94a', 'center');
  text(g, 'TIDEBOUND BANNER', W / 2, 122, 58, '#ffd94a', 'center');
  text(g, 'Turn-based tactics on the lantern river — 3 maps, 6 classes, one banner to keep standing',
    W / 2, 162, 17, '#dbe9f5', 'center', 'normal');
  const feats = ['Grid movement with terrain costs', 'Initiative turn order', 'Damage forecast + counters',
    'Rally · Charge · Volley · Emberburst · Mend', 'Enemy AI that hunts your banner', 'Grades, score, achievements'];
  feats.forEach((f, i) => {
    const x = 190 + (i % 3) * 310, y = 200 + ((i / 3) | 0) * 30;
    text(g, '✦ ' + f, x, y, 14.5, '#ffe9a8', 'left', 'normal');
  });
  // menu buttons
  ui.buttons = [];
  const defs = [
    { id: 'play', label: ui.unlocked > 1 ? `▶  Continue — Map ${['I', 'II', 'III'][ui.mapIdx]}` : '▶  Begin the campaign' },
    { id: 'map', label: `Map: ${['I · Ashen Ford', 'II · Lantern Marsh', 'III · Banner Keep'][ui.mapIdx]}${ui.mapIdx + 1 > ui.unlocked ? ' 🔒' : ''}` },
    { id: 'diff', label: `Difficulty: ${['Story', 'Banner', 'Ashen'][ui.diffIdx]}` },
    { id: 'help', label: 'Field manual [H]' },
  ];
  defs.forEach((b, i) => {
    const bx = W / 2 - 210 + (i % 2) * 430 - (i % 2 ? 0 : 0), by = 268 + ((i / 2) | 0) * 0;
    // single column centred, two rows of two
    const x = W / 2 - 430 + (i % 2) * 440, y = 262 + ((i / 2) | 0) * 52;
    void bx; void by;
    g.fillStyle = i === 0 ? '#8a6a10' : 'rgba(20,36,54,0.92)';
    rr(g, x, y, 420, 42, 9); g.fill();
    g.strokeStyle = '#ffd94a'; g.lineWidth = i === 0 ? 2.5 : 1.5; rr(g, x, y, 420, 42, 9); g.stroke();
    text(g, b.label, x + 210, y + 21, 17, '#ffffff', 'center');
    ui.buttons.push({ ...b, x, y, w: 420, h: 42, enabled: true });
  });
  text(g, `Best score ${ui.best}   ·   Campaigns won ${ui.campaigns}   ·   Achievements ${ui.achCount}/6   ·   Mouse + keyboard · sound synthesized, M to mute`,
    W / 2, H - 24, 13.5, '#8fb6d9', 'center', 'normal');
}
