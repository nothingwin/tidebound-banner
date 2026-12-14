// TIDEBOUND BANNER — canvas renderer: board, units, panel, screens.
// Everything is drawn with code (no images), landscape 1280x480.

import { W, H, COLS, ROWS, TILE, BOARD_X, BOARD_Y, PANEL_X, PANEL_W, TERRAIN, CLASSES } from './config.js';
import { terrainAt, activeUnit, living, grade } from './sim.js';
import { drawProjectileArcs, drawImpactStarbursts, drawBuffMarkers,
  drawGlowParticles, drawDamageFloaters } from './fx.js';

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
  // dusk-lit board: gradient tiles, bevels, painted terrain props
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const ch = st.map.grid[y][x], t = TERRAIN[ch];
    const px = BOARD_X + x * TILE, py = BOARD_Y + y * TILE;
    const grad = g.createLinearGradient(px, py, px + TILE, py + TILE);
    grad.addColorStop(0, (x + y) % 2 ? t.col : t.col2);
    grad.addColorStop(1, (x + y) % 2 ? t.col2 : t.col);
    g.fillStyle = grad; g.fillRect(px, py, TILE, TILE);
    // painterly patches
    for (let i = 0; i < 4; i++) {
      g.fillStyle = i % 2 ? 'rgba(255,255,230,0.05)' : 'rgba(0,0,0,0.09)';
      g.beginPath();
      g.ellipse(px + 10 + hash(x, y, i) * 46, py + 10 + hash(y, x, i + 9) * 46,
        9 + hash(x, y, i + 3) * 13, 5 + hash(y, x, i + 5) * 7, hash(x, y, i + 7) * 3, 0, 7);
      g.fill();
    }
    const cx = px + TILE / 2, cy = py + TILE / 2;
    if (ch === 'f') { // layered pines with snow-kissed tips + ground shadow
      g.fillStyle = 'rgba(0,0,0,0.28)';
      g.beginPath(); g.ellipse(cx, py + TILE - 9, 28, 7, 0, 0, 7); g.fill();
      for (const [ox, oy, s] of [[-17, 8, 1.05], [16, 12, 0.9], [0, -6, 1.2]]) {
        g.fillStyle = '#4a2f18'; g.fillRect(cx + ox - 3, cy + oy + 10 * s, 6, 11 * s);
        for (let tier = 0; tier < 3; tier++) {
          const tw = (19 - tier * 5) * s, ty = cy + oy + 12 * s - tier * 13 * s;
          g.fillStyle = ['#173d24', '#1f5230', '#2c6b3c'][tier];
          g.beginPath(); g.moveTo(cx + ox, ty - 20 * s);
          g.lineTo(cx + ox - tw, ty); g.lineTo(cx + ox + tw, ty); g.closePath(); g.fill();
          g.fillStyle = 'rgba(255,240,200,0.20)';
          g.beginPath(); g.moveTo(cx + ox, ty - 20 * s);
          g.lineTo(cx + ox - tw * 0.45, ty - 6 * s); g.lineTo(cx + ox, ty - 4 * s); g.closePath(); g.fill();
        }
      }
    } else if (ch === 'h') { // rocky peak, lit face + shadow face
      g.fillStyle = 'rgba(0,0,0,0.25)';
      g.beginPath(); g.ellipse(cx, py + TILE - 8, 27, 6, 0, 0, 7); g.fill();
      g.fillStyle = '#6e5c3a';
      g.beginPath(); g.moveTo(cx, py + 6); g.lineTo(px + 6, py + TILE - 8); g.lineTo(cx, py + TILE - 8); g.closePath(); g.fill();
      g.fillStyle = '#b39a62';
      g.beginPath(); g.moveTo(cx, py + 6); g.lineTo(cx, py + TILE - 8); g.lineTo(px + TILE - 6, py + TILE - 8); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(60,45,25,0.55)'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(cx - 12, py + 34); g.lineTo(cx - 4, py + 46); g.lineTo(cx - 14, py + 54); g.stroke();
      g.fillStyle = '#fff6e0';
      g.beginPath(); g.moveTo(cx, py + 6); g.lineTo(cx - 11, py + 24); g.lineTo(cx - 3, py + 20);
      g.lineTo(cx + 3, py + 27); g.lineTo(cx + 11, py + 24); g.closePath(); g.fill();
      text(g, '+2 ATK', cx, py + TILE - 9, 10.5, '#ffe9a8', 'center');
    } else if (ch === 'w') { // deep river: current bands, foam, sparkle
      const wg = g.createLinearGradient(px, py, px + TILE, py);
      wg.addColorStop(0, '#1d4e68'); wg.addColorStop(0.5, '#3588ad'); wg.addColorStop(1, '#1d4e68');
      g.fillStyle = wg; g.fillRect(px, py, TILE, TILE);
      for (let i = 0; i < 4; i++) {
        const wy = py + 10 + i * 16, ph = Math.sin(time / 450 + x * 1.3 + y + i) * 4;
        g.strokeStyle = i % 2 ? 'rgba(220,245,255,0.5)' : 'rgba(140,210,240,0.3)';
        g.lineWidth = i % 2 ? 2.4 : 3.5;
        g.beginPath(); g.moveTo(px + 4, wy + ph);
        g.quadraticCurveTo(px + TILE / 2, wy - 7 + ph, px + TILE - 4, wy + ph); g.stroke();
      }
      g.fillStyle = 'rgba(255,255,255,0.85)';
      for (let i = 0; i < 3; i++)
        g.fillRect(px + 8 + hash(x, y, i + 60) * 48, py + 8 + hash(y, x, i + 65) * 48, 4, 2);
    } else if (ch === 'b') { // bridge: planks, rails, posts, rope
      g.fillStyle = '#2a5a76'; g.fillRect(px, py, TILE, TILE);
      for (let i = 0; i < 4; i++) {
        const by = py + 3 + i * 16;
        const pg = g.createLinearGradient(px, by, px, by + 13);
        pg.addColorStop(0, '#c79a5c'); pg.addColorStop(1, '#8a6535');
        g.fillStyle = pg; g.fillRect(px + 2, by, TILE - 4, 13);
        g.strokeStyle = 'rgba(70,45,20,0.6)'; g.lineWidth = 1;
        g.beginPath(); g.moveTo(px + 8, by + 6); g.lineTo(px + TILE - 10, by + 5); g.stroke();
      }
      g.fillStyle = '#5e421f';
      for (const rx of [px + 1, px + TILE - 7]) {
        g.fillRect(rx, py, 6, TILE);
        for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(rx + 3, py + 10 + i * 24, 4.5, 0, 7); g.fill(); }
      }
      g.strokeStyle = '#e8d9b0'; g.lineWidth = 2;
      for (const rx of [px + 4, px + TILE - 4]) {
        g.beginPath(); g.moveTo(rx, py + 8);
        g.quadraticCurveTo(rx, py + TILE / 2, rx, py + TILE - 8); g.stroke();
      }
    } else if (ch === 's') { // lantern shrine: stone base, big glow
      const glow = 0.65 + Math.sin(time / 320 + x) * 0.2;
      const grad2 = g.createRadialGradient(cx, cy - 8, 2, cx, cy - 8, 46);
      grad2.addColorStop(0, `rgba(255,214,100,${glow})`); grad2.addColorStop(1, 'rgba(255,214,100,0)');
      g.fillStyle = grad2; g.fillRect(px - 8, py - 8, TILE + 16, TILE + 16);
      g.fillStyle = '#574b78'; g.fillRect(cx - 13, py + TILE - 16, 26, 10);
      g.fillStyle = '#6e5f96'; g.fillRect(cx - 10, py + TILE - 20, 20, 6);
      g.fillStyle = '#3c3158'; g.fillRect(cx - 3, cy - 4, 6, 26);
      const lg = g.createLinearGradient(cx, cy - 30, cx, cy - 2);
      lg.addColorStop(0, '#fff3b0'); lg.addColorStop(1, '#ffb84a');
      g.fillStyle = lg; rr(g, cx - 12, cy - 30, 24, 27, 5); g.fill();
      g.strokeStyle = '#2c2440'; g.lineWidth = 2.5; rr(g, cx - 12, cy - 30, 24, 27, 5); g.stroke();
      g.beginPath(); g.moveTo(cx, cy - 30); g.lineTo(cx, cy - 3); g.stroke();
      g.fillStyle = '#2c2440';
      g.beginPath(); g.moveTo(cx - 15, cy - 30); g.lineTo(cx, cy - 40); g.lineTo(cx + 15, cy - 30); g.closePath(); g.fill();
      text(g, '✚ +4', cx, py + TILE - 9, 11.5, '#ffe9a8', 'center');
    } else if (ch === 'k') { // stone fort: bricks, battlements, torch, banner
      g.fillStyle = 'rgba(0,0,0,0.3)';
      g.beginPath(); g.ellipse(cx, py + TILE - 6, 29, 6, 0, 0, 7); g.fill();
      const sg = g.createLinearGradient(px, py, px, py + TILE);
      sg.addColorStop(0, '#9a95a4'); sg.addColorStop(1, '#625e6c');
      g.fillStyle = sg; g.fillRect(px + 5, py + 18, TILE - 10, TILE - 24);
      for (let i = 0; i < 4; i++) g.fillRect(px + 5 + i * 15, py + 7, 11, 15);
      g.strokeStyle = 'rgba(30,28,40,0.45)'; g.lineWidth = 1.2;
      for (let r2 = 0; r2 < 3; r2++) {
        g.beginPath(); g.moveTo(px + 5, py + 30 + r2 * 11); g.lineTo(px + TILE - 5, py + 30 + r2 * 11); g.stroke();
        for (let i = 0; i < 3; i++) {
          const bx = px + 18 + i * 16 + (r2 % 2) * 7;
          g.beginPath(); g.moveTo(bx, py + 19 + r2 * 11); g.lineTo(bx, py + 30 + r2 * 11); g.stroke();
        }
      }
      g.fillStyle = '#241f30';
      g.beginPath(); g.arc(cx, py + TILE - 24, 8, Math.PI, 0); g.fill();
      g.fillRect(cx - 8, py + TILE - 24, 16, 18);
      const fl = 0.7 + Math.sin(time / 130 + x * 2 + y) * 0.3;
      const tg = g.createRadialGradient(px + 12, py + 24, 1, px + 12, py + 24, 17);
      tg.addColorStop(0, `rgba(255,180,80,${fl})`); tg.addColorStop(1, 'rgba(255,120,40,0)');
      g.fillStyle = tg; g.fillRect(px - 5, py + 7, 34, 34);
      g.fillStyle = '#ffcf6e'; g.beginPath(); g.arc(px + 12, py + 24, 3.6, 0, 7); g.fill();
    } else if (ch === 'a') { // ash field: glowing cracks
      g.strokeStyle = 'rgba(255,110,40,0.85)'; g.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        let lx = px + 8 + hash(x, y, i + 20) * 20, ly = py + 10 + i * 18;
        g.beginPath(); g.moveTo(lx, ly);
        for (let s2 = 0; s2 < 3; s2++) { lx += 11 + hash(x, y, i * 3 + s2) * 8; ly += hash(y, x, i + s2) * 10 - 5; g.lineTo(lx, ly); }
        g.stroke();
      }
      g.fillStyle = 'rgba(255,170,80,0.9)';
      for (let i = 0; i < 5; i++)
        g.fillRect(px + 8 + hash(x, y, i + 24) * 48, py + 8 + hash(y, x, i + 34) * 48, 3, 3);
    } else if (ch === 'm') { // marsh: pools, lily pads, reeds, mist
      g.fillStyle = 'rgba(120,190,215,0.4)';
      g.beginPath(); g.ellipse(cx - 8, cy + 10, 24, 9, -0.2, 0, 7); g.fill();
      g.beginPath(); g.ellipse(cx + 14, cy - 12, 16, 6, 0.3, 0, 7); g.fill();
      g.fillStyle = '#3f7a4a';
      for (const [lx, ly] of [[-16, 12], [6, 16], [16, -12]]) {
        g.beginPath(); g.arc(cx + lx, cy + ly, 6, 0.4, 5.6); g.lineTo(cx + lx, cy + ly); g.fill();
      }
      g.fillStyle = '#f2a8c8'; g.beginPath(); g.arc(cx + 6, cy + 14, 2.6, 0, 7); g.fill();
      g.strokeStyle = '#274a30'; g.lineWidth = 2.4;
      for (let i = 0; i < 6; i++) {
        const rx = px + 8 + i * 11;
        g.beginPath(); g.moveTo(rx, py + TILE - 6);
        g.quadraticCurveTo(rx + 4, py + 24, rx + (hash(x, y, i) * 10 - 5), py + 10); g.stroke();
        g.fillStyle = '#8a6535'; g.fillRect(rx + (hash(x, y, i) * 10 - 5) - 2, py + 8, 4, 9);
      }
      g.fillStyle = 'rgba(230,245,250,0.13)';
      g.beginPath(); g.ellipse(cx, py + 20, 30, 7, 0, 0, 7); g.fill();
    }
    if (ch === '.') { // meadow: grass blades, flowers, stones
      g.strokeStyle = 'rgba(18,64,32,0.8)'; g.lineWidth = 1.8;
      for (let i = 0; i < 7; i++) {
        const gx = px + 7 + hash(x, y, i + 40) * 52, gy = py + 14 + hash(y, x, i + 50) * 46;
        g.beginPath(); g.moveTo(gx, gy); g.lineTo(gx - 3, gy - 9);
        g.moveTo(gx + 3, gy); g.lineTo(gx + 6, gy - 10);
        g.moveTo(gx + 1, gy); g.lineTo(gx + 1, gy - 11); g.stroke();
      }
      for (let i = 0; i < (hash(x, y, 77) > 0.45 ? 2 : 0); i++) {
        g.fillStyle = ['#ffe9a8', '#f2a8c8', '#ffffff', '#ffd94a'][i % 4];
        const fx = px + 10 + hash(x, y, i + 80) * 46, fy = py + 10 + hash(y, x, i + 90) * 46;
        for (let pt = 0; pt < 4; pt++) {
          g.beginPath(); g.arc(fx + Math.cos(pt * 1.57) * 2.6, fy + Math.sin(pt * 1.57) * 2.6, 2.2, 0, 7); g.fill();
        }
        g.fillStyle = '#ffb84a'; g.beginPath(); g.arc(fx, fy, 1.7, 0, 7); g.fill();
      }
    }
    if (ch === '.' && hash(x, y, 31) > 0.72) { // bush or boulder prop
      if (hash(x, y, 32) > 0.45) {
        g.fillStyle = 'rgba(0,0,0,0.25)';
        g.beginPath(); g.ellipse(cx + 14, cy + 20, 17, 5, 0, 0, 7); g.fill();
        for (const [ox, oy, r] of [[2, 12, 13], [16, 14, 11], [9, 4, 12]]) {
          g.fillStyle = '#275c36'; g.beginPath(); g.arc(cx + ox, cy + oy, r, 0, 7); g.fill();
          g.fillStyle = '#3a7d4a'; g.beginPath(); g.arc(cx + ox - 3, cy + oy - 4, r * 0.62, 0, 7); g.fill();
        }
        g.fillStyle = '#e04a6e';
        for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(cx + 2 + hash(x, y, i + 33) * 18, cy + 4 + hash(y, x, i + 34) * 14, 2.2, 0, 7); g.fill(); }
      } else {
        g.fillStyle = 'rgba(0,0,0,0.25)';
        g.beginPath(); g.ellipse(cx - 12, cy + 21, 15, 5, 0, 0, 7); g.fill();
        g.fillStyle = '#8d929c';
        g.beginPath(); g.moveTo(cx - 26, cy + 20); g.lineTo(cx - 18, cy + 4);
        g.lineTo(cx - 4, cy + 2); g.lineTo(cx + 2, cy + 20); g.closePath(); g.fill();
        g.fillStyle = '#b4bac4';
        g.beginPath(); g.moveTo(cx - 18, cy + 4); g.lineTo(cx - 4, cy + 2);
        g.lineTo(cx - 8, cy + 20); g.lineTo(cx - 20, cy + 20); g.closePath(); g.fill();
      }
    }
    // bevel: lit top edge, shaded bottom, grid line
    g.fillStyle = 'rgba(255,255,240,0.13)'; g.fillRect(px, py, TILE, 2);
    g.fillStyle = 'rgba(0,0,0,0.20)'; g.fillRect(px, py + TILE - 3, TILE, 3);
    g.strokeStyle = 'rgba(8,18,14,0.4)'; g.lineWidth = 1;
    g.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
  }
  // board frame + lantern corner posts
  g.strokeStyle = '#c9a24a'; g.lineWidth = 3;
  g.strokeRect(BOARD_X - 2, BOARD_Y - 2, COLS * TILE + 4, ROWS * TILE + 4);
  g.strokeStyle = 'rgba(0,0,0,0.6)'; g.lineWidth = 1.5;
  g.strokeRect(BOARD_X - 5, BOARD_Y - 5, COLS * TILE + 10, ROWS * TILE + 10);
}


function drawUnit(g, u, time, opts) {
  const c = CLASSES[u.cls];
  const boss = u.cls === 'warlord', brute = u.cls === 'brute';
  const S = boss ? 1.62 : brute ? 1.3 : 1.16; // hero-scale sprites, boss towers
  const cx = tileCX(u.x) + (opts.dx || 0), cy = tileCY(u.y) + (opts.dy || 0) + 8;
  const bob = u.alive ? Math.sin(time / 420 + u.id * 1.7) * 1.8 : 0;
  const face = u.side === 'party' ? 1 : -1; // party faces right, raiders left
  // ground shadow + faction ring + boss dread aura
  g.fillStyle = 'rgba(0,0,0,0.42)';
  g.beginPath(); g.ellipse(cx, cy + 26, 23 * S, 7, 0, 0, 7); g.fill();
  if (boss) {
    const ag = g.createRadialGradient(cx, cy, 4, cx, cy, 52);
    ag.addColorStop(0, 'rgba(255,42,42,0.34)'); ag.addColorStop(1, 'rgba(255,42,42,0)');
    g.fillStyle = ag; g.fillRect(cx - 52, cy - 52, 104, 104);
    g.strokeStyle = 'rgba(255,70,50,0.8)'; g.lineWidth = 2; g.setLineDash([6, 5]);
    g.beginPath(); g.ellipse(cx, cy + 25, 34, 11, 0, 0, 7); g.stroke(); g.setLineDash([]);
  }
  g.strokeStyle = u.side === 'party' ? '#ffd94a' : '#ff5040';
  g.lineWidth = opts.active ? 4.5 : 3;
  g.beginPath(); g.ellipse(cx, cy + 25, 24 * S, 8, 0, 0, 7); g.stroke();
  if (opts.active) {
    const p = 1 + Math.sin(time / 150) * 0.1;
    g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 2.2;
    g.beginPath(); g.ellipse(cx, cy + 25, 29 * p, 10 * p, 0, 0, 7); g.stroke();
    // bouncing turn marker
    const my = cy - 58 * S + Math.sin(time / 180) * 4;
    g.fillStyle = '#ffd94a'; g.strokeStyle = 'rgba(0,0,0,0.7)'; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(cx - 9, my); g.lineTo(cx + 9, my); g.lineTo(cx, my + 13);
    g.closePath(); g.fill(); g.stroke();
  }
  const dim = u.acted && u.side === 'party' ? 0.6 : 1;
  g.globalAlpha = dim;
  const cloak = u.side === 'party' ? '#1a6478' : '#82231c';
  const cloakDark = u.side === 'party' ? '#0e3a48' : '#4d130f';
  const lean = opts.active ? face * 3 : 0;
  // flowing cape behind
  g.fillStyle = cloakDark;
  g.beginPath();
  g.moveTo(cx - face * 6 * S, cy - 16 * S + bob);
  g.quadraticCurveTo(cx - face * 26 * S, cy + 2 + bob, cx - face * 20 * S, cy + 25);
  g.lineTo(cx - face * 4 * S, cy + 25);
  g.closePath(); g.fill();
  // legs + boots
  g.fillStyle = '#2c2c38';
  g.fillRect(cx - 11 * S, cy + 12 * S + bob, 8 * S, 13 * S);
  g.fillRect(cx + 3 * S, cy + 12 * S + bob, 8 * S, 13 * S);
  g.fillStyle = '#1a1410';
  g.fillRect(cx - 13 * S, cy + 23 * S + bob, 12 * S, 5);
  g.fillRect(cx + 2 * S, cy + 23 * S + bob, 12 * S, 5);
  // armored torso: faction cloak body, steel chest, class sash, belt
  const torso = g.createLinearGradient(cx - 16 * S, cy, cx + 16 * S, cy);
  torso.addColorStop(0, cloakDark); torso.addColorStop(0.45, cloak); torso.addColorStop(1, cloakDark);
  g.fillStyle = torso;
  g.beginPath();
  g.moveTo(cx - 16 * S + lean, cy + 16 * S + bob);
  g.lineTo(cx - 12 * S + lean, cy - 14 * S + bob);
  g.quadraticCurveTo(cx + lean, cy - 20 * S + bob, cx + 12 * S + lean, cy - 14 * S + bob);
  g.lineTo(cx + 16 * S + lean, cy + 16 * S + bob);
  g.closePath(); g.fill();
  g.strokeStyle = 'rgba(6,10,16,0.85)'; g.lineWidth = 2.2; g.stroke();
  const steel = g.createLinearGradient(cx - 10 * S, cy, cx + 10 * S, cy);
  if (u.side === 'party') { steel.addColorStop(0, '#7fa8bc'); steel.addColorStop(0.5, '#eaf6fb'); steel.addColorStop(1, '#5e8aa0'); }
  else { steel.addColorStop(0, '#5e4a4a'); steel.addColorStop(0.5, '#b08a7a'); steel.addColorStop(1, '#463636'); }
  g.fillStyle = steel;
  g.beginPath();
  g.moveTo(cx - 10 * S + lean, cy - 12 * S + bob);
  g.lineTo(cx + 10 * S + lean, cy - 12 * S + bob);
  g.lineTo(cx + 7 * S + lean, cy + 6 * S + bob);
  g.lineTo(cx - 7 * S + lean, cy + 6 * S + bob);
  g.closePath(); g.fill();
  g.strokeStyle = 'rgba(40,50,64,0.8)'; g.lineWidth = 1.4; g.stroke();
  g.fillStyle = c.col; // class sash + chest emblem
  g.beginPath();
  g.moveTo(cx - 10 * S + lean, cy + 4 * S + bob); g.lineTo(cx + 9 * S + lean, cy - 12 * S + bob);
  g.lineTo(cx + 12 * S + lean, cy - 8 * S + bob); g.lineTo(cx - 6 * S + lean, cy + 8 * S + bob);
  g.closePath(); g.fill();
  g.fillStyle = '#3a2c14'; g.fillRect(cx - 13 * S + lean, cy + 9 * S + bob, 26 * S, 5 * S);
  g.fillStyle = '#ffd94a'; g.fillRect(cx - 3 * S + lean, cy + 9 * S + bob, 6 * S, 5 * S);
  text(g, c.glyph, cx + lean, cy - 4 * S + bob, 15 * S, 'rgba(10,14,20,0.88)', 'center');
  // pauldrons
  for (const sd of [-1, 1]) {
    g.fillStyle = steel;
    g.beginPath(); g.arc(cx + sd * 14 * S + lean, cy - 11 * S + bob, 7.5 * S, Math.PI, 0); g.fill();
    g.strokeStyle = 'rgba(40,50,64,0.85)'; g.lineWidth = 1.4; g.stroke();
    g.fillStyle = c.col;
    g.beginPath(); g.arc(cx + sd * 14 * S + lean, cy - 13 * S + bob, 3 * S, 0, 7); g.fill();
  }
  // head: face, eyes, hair/helm per class
  const hy = cy - 26 * S + bob, hr = 11 * S;
  g.fillStyle = u.side === 'party' ? '#f2c79b' : '#d9a37e';
  g.beginPath(); g.arc(cx + lean, hy, hr, 0, 7); g.fill();
  g.strokeStyle = 'rgba(60,35,20,0.7)'; g.lineWidth = 1.6; g.stroke();
  g.fillStyle = '#1c1410'; // eyes looking toward the foe
  g.beginPath(); g.arc(cx + lean + face * 3.5 * S - 3.4 * S, hy + 1, 1.7 * S, 0, 7); g.fill();
  g.beginPath(); g.arc(cx + lean + face * 3.5 * S + 3.4 * S, hy + 1, 1.7 * S, 0, 7); g.fill();
  g.strokeStyle = 'rgba(90,50,30,0.9)'; g.lineWidth = 1.6; // determined mouth / snarl
  g.beginPath();
  if (u.side === 'party') { g.moveTo(cx + lean - 3 * S, hy + 6 * S); g.lineTo(cx + lean + 3 * S, hy + 6 * S); }
  else { g.moveTo(cx + lean - 4 * S, hy + 7 * S); g.lineTo(cx + lean, hy + 4.5 * S); g.lineTo(cx + lean + 4 * S, hy + 7 * S); }
  g.stroke();
  if (u.cls === 'mage' || u.cls === 'hexer') { // pointed hat
    g.fillStyle = c.dark;
    g.beginPath(); g.moveTo(cx + lean - 13 * S, hy - 6 * S);
    g.quadraticCurveTo(cx + lean + face * 4 * S, hy - 34 * S, cx + lean + face * 13 * S, hy - 30 * S);
    g.quadraticCurveTo(cx + lean + 6 * S, hy - 16 * S, cx + lean + 13 * S, hy - 6 * S);
    g.closePath(); g.fill();
    g.fillRect(cx + lean - 14 * S, hy - 9 * S, 28 * S, 4.5 * S);
    g.fillStyle = c.col; g.beginPath(); g.arc(cx + lean + face * 12 * S, hy - 30 * S, 3 * S, 0, 7); g.fill();
  } else if (u.cls === 'scout' || u.cls === 'archer' || u.cls === 'mender') { // hood
    g.fillStyle = c.dark;
    g.beginPath(); g.arc(cx + lean, hy - 2 * S, hr + 2.5 * S, Math.PI * 0.95, Math.PI * 2.05); g.fill();
    g.beginPath(); g.moveTo(cx + lean - hr - 2 * S, hy - 2 * S);
    g.lineTo(cx + lean - hr + 2 * S, hy + 10 * S); g.lineTo(cx + lean - hr + 7 * S, hy - 2 * S); g.fill();
    g.beginPath(); g.moveTo(cx + lean + hr + 2 * S, hy - 2 * S);
    g.lineTo(cx + lean + hr - 2 * S, hy + 10 * S); g.lineTo(cx + lean + hr - 7 * S, hy - 2 * S); g.fill();
  } else { // steel helm + faction plume (horns for the warlord)
    const hg = g.createLinearGradient(cx - hr, hy, cx + hr, hy);
    if (u.side === 'party') { hg.addColorStop(0, '#7fa8bc'); hg.addColorStop(0.5, '#eef7fb'); hg.addColorStop(1, '#5e8aa0'); }
    else { hg.addColorStop(0, '#5e4a4a'); hg.addColorStop(0.5, '#c09a86'); hg.addColorStop(1, '#463636'); }
    g.fillStyle = hg;
    g.beginPath(); g.arc(cx + lean, hy - 1 * S, hr + 1.5 * S, Math.PI, 0); g.fill();
    g.strokeStyle = 'rgba(40,50,64,0.85)'; g.lineWidth = 1.4; g.stroke();
    g.fillRect(cx + lean - hr - 1.5 * S, hy - 3 * S, (hr + 1.5 * S) * 2, 3.5 * S);
    if (boss) {
      g.fillStyle = '#e8dcc0';
      for (const sd of [-1, 1]) {
        g.beginPath();
        g.moveTo(cx + lean + sd * 10 * S, hy - 8 * S);
        g.quadraticCurveTo(cx + lean + sd * 22 * S, hy - 18 * S, cx + lean + sd * 20 * S, hy - 30 * S);
        g.quadraticCurveTo(cx + lean + sd * 13 * S, hy - 18 * S, cx + lean + sd * 7 * S, hy - 12 * S);
        g.closePath(); g.fill();
      }
    } else {
      g.fillStyle = u.side === 'party' ? '#ffd94a' : '#ff5040';
      g.beginPath();
      g.moveTo(cx + lean - 3 * S, hy - hr - 1 * S);
      g.quadraticCurveTo(cx + lean - face * 14 * S, hy - hr - 8 * S, cx + lean - face * 17 * S, hy - 4 * S);
      g.quadraticCurveTo(cx + lean - face * 7 * S, hy - hr + 2 * S, cx + lean + 3 * S, hy - hr - 1 * S);
      g.closePath(); g.fill();
    }
  }
  if (u.cls === 'banneret') { // tall waving banner, the company standard
    const bx = cx - 19 * S;
    g.strokeStyle = '#5e421f'; g.lineWidth = 4; g.lineCap = 'round';
    g.beginPath(); g.moveTo(bx, cy + 24); g.lineTo(bx, cy - 62 * S + bob); g.stroke();
    g.fillStyle = '#ffd94a'; g.beginPath(); g.arc(bx, cy - 64 * S + bob, 4.5, 0, 7); g.fill();
    const wave = Math.sin(time / 190) * 4;
    const bg = g.createLinearGradient(bx, 0, bx + 40, 0);
    bg.addColorStop(0, '#e8b62a'); bg.addColorStop(1, '#ffd94a');
    g.fillStyle = bg;
    g.beginPath(); g.moveTo(bx, cy - 62 * S + bob);
    g.quadraticCurveTo(bx + 22, cy - 58 * S + bob + wave, bx + 40, cy - 50 * S + bob + wave);
    g.lineTo(bx + 30, cy - 42 * S + bob + wave);
    g.quadraticCurveTo(bx + 14, cy - 44 * S + bob, bx, cy - 40 * S + bob);
    g.closePath(); g.fill();
    g.strokeStyle = '#8a6a10'; g.lineWidth = 2; g.stroke();
    text(g, '⚑', bx + 15, cy - 50 * S + bob + wave * 0.6, 16, '#0e3a48', 'center');
  }
  g.globalAlpha = 1;
  // oversized class weapon, held toward the foe
  const wx = cx + face * 19 * S, wy = cy - 2 * S + bob;
  g.lineCap = 'round';
  if (u.cls === 'archer' || u.cls === 'crossbow') {
    g.strokeStyle = '#7a4c1e'; g.lineWidth = 4.5;
    g.beginPath(); g.arc(wx, wy - 6 * S, 19 * S, face > 0 ? -1.25 : Math.PI - 1.25, face > 0 ? 1.25 : Math.PI + 1.25, face < 0); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 1.4;
    const ex = wx + face * 6 * S;
    g.beginPath(); g.moveTo(ex, wy - 24 * S); g.lineTo(wx - face * 4 * S, wy - 6 * S); g.lineTo(ex, wy + 12 * S); g.stroke();
    g.strokeStyle = '#e8d9b0'; g.lineWidth = 2.6; // nocked arrow
    g.beginPath(); g.moveTo(wx - face * 6 * S, wy - 6 * S); g.lineTo(wx + face * 24 * S, wy - 6 * S); g.stroke();
    g.fillStyle = '#dfe6ee';
    g.beginPath(); g.moveTo(wx + face * 30 * S, wy - 6 * S);
    g.lineTo(wx + face * 21 * S, wy - 11 * S); g.lineTo(wx + face * 21 * S, wy - 1 * S); g.closePath(); g.fill();
  } else if (u.cls === 'mage' || u.cls === 'hexer' || u.cls === 'mender') {
    g.strokeStyle = '#5e421f'; g.lineWidth = 4;
    g.beginPath(); g.moveTo(wx, wy + 22 * S); g.lineTo(wx + face * 3 * S, wy - 30 * S); g.stroke();
    const orbCol = u.cls === 'mender' ? '#5ee06e' : u.cls === 'mage' ? '#ff9a4a' : '#c44aff';
    const og = g.createRadialGradient(wx + face * 3 * S, wy - 36 * S, 1, wx + face * 3 * S, wy - 36 * S, 20 * S);
    og.addColorStop(0, orbCol); og.addColorStop(0.45, orbCol + '88'); og.addColorStop(1, orbCol + '00');
    g.fillStyle = og; g.fillRect(wx - 20 * S, wy - 56 * S, 42 * S, 42 * S);
    g.fillStyle = orbCol; g.beginPath(); g.arc(wx + face * 3 * S, wy - 36 * S, 7.5 * S, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.95)';
    g.beginPath(); g.arc(wx + face * 3 * S - 2.5, wy - 39 * S, 2.4 * S, 0, 7); g.fill();
    if (u.cls === 'mender') text(g, '✚', wx + face * 3 * S, wy - 36 * S, 11 * S, '#0d3a16', 'center');
  } else if (u.cls === 'lancer' || u.cls === 'raider') {
    g.strokeStyle = '#7a4c1e'; g.lineWidth = 4;
    g.beginPath(); g.moveTo(wx - face * 8 * S, wy + 22 * S); g.lineTo(wx + face * 10 * S, wy - 30 * S); g.stroke();
    g.fillStyle = '#eef3f9';
    g.beginPath(); g.moveTo(wx + face * 13 * S, wy - 42 * S);
    g.lineTo(wx + face * 4 * S, wy - 26 * S); g.lineTo(wx + face * 15 * S, wy - 24 * S); g.closePath(); g.fill();
    g.fillStyle = u.side === 'party' ? '#ffd94a' : '#ff5040'; // pennant
    g.beginPath(); g.moveTo(wx + face * 9 * S, wy - 28 * S);
    g.lineTo(wx - face * 6 * S, wy - 22 * S); g.lineTo(wx + face * 8 * S, wy - 17 * S); g.closePath(); g.fill();
  } else if (u.cls === 'brute' || u.cls === 'warlord') {
    g.strokeStyle = '#4a2f18'; g.lineWidth = 5.5;
    g.beginPath(); g.moveTo(wx - face * 4 * S, wy + 20 * S); g.lineTo(wx + face * 6 * S, wy - 20 * S); g.stroke();
    const ag2 = g.createLinearGradient(wx, wy - 40 * S, wx + face * 22 * S, wy - 10 * S);
    ag2.addColorStop(0, '#d7e0ea'); ag2.addColorStop(1, '#77828f');
    g.fillStyle = ag2;
    g.beginPath();
    g.moveTo(wx + face * 4 * S, wy - 38 * S);
    g.quadraticCurveTo(wx + face * 26 * S, wy - 34 * S, wx + face * 24 * S, wy - 12 * S);
    g.quadraticCurveTo(wx + face * 12 * S, wy - 18 * S, wx + face * 4 * S, wy - 14 * S);
    g.closePath(); g.fill();
    g.strokeStyle = 'rgba(30,36,46,0.8)'; g.lineWidth = 1.6; g.stroke();
  } else if (u.cls === 'scout') { // twin daggers
    for (const [ox, oy] of [[0, 0], [-face * 30 * S, 6 * S]]) {
      g.strokeStyle = '#eef3f9'; g.lineWidth = 3.4;
      g.beginPath(); g.moveTo(wx + ox, wy + oy + 8 * S); g.lineTo(wx + ox + face * 11 * S, wy + oy - 12 * S); g.stroke();
      g.strokeStyle = '#ffd94a'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(wx + ox - 3, wy + oy + 4 * S); g.lineTo(wx + ox + 5, wy + oy + 10 * S); g.stroke();
    }
  } else { // banneret: sword + big kite shield
    g.strokeStyle = '#eef3f9'; g.lineWidth = 4;
    g.beginPath(); g.moveTo(wx, wy + 12 * S); g.lineTo(wx + face * 13 * S, wy - 22 * S); g.stroke();
    g.strokeStyle = '#ffd94a'; g.lineWidth = 3.6;
    g.beginPath(); g.moveTo(wx - face * 5 * S, wy + 6 * S); g.lineTo(wx + face * 6 * S, wy + 13 * S); g.stroke();
    const sx = cx - face * 21 * S, sy = wy - 14 * S;
    const shg = g.createLinearGradient(sx - 11 * S, sy, sx + 11 * S, sy);
    shg.addColorStop(0, '#0e3a48'); shg.addColorStop(0.5, '#1f7a94'); shg.addColorStop(1, '#0e3a48');
    g.fillStyle = shg;
    g.beginPath();
    g.moveTo(sx - 11 * S, sy); g.lineTo(sx + 11 * S, sy); g.lineTo(sx + 11 * S, sy + 16 * S);
    g.quadraticCurveTo(sx, sy + 30 * S, sx - 11 * S, sy + 16 * S); g.closePath(); g.fill();
    g.strokeStyle = '#ffd94a'; g.lineWidth = 2.2; g.stroke();
    text(g, '⚑', sx, sy + 11 * S, 15 * S, '#ffd94a', 'center');
  }
  // name plate (hero/boss emphasis) + chunky HP bar with segments
  g.font = `bold ${boss ? 14 : 12.5}px Georgia, serif`;
  const nw = g.measureText(u.name).width + 16;
  const ny = cy - (boss ? 66 : 56) * S + bob;
  g.fillStyle = boss ? 'rgba(60,8,8,0.88)' : 'rgba(6,12,20,0.78)';
  rr(g, cx - nw / 2, ny, nw, 18, 6); g.fill();
  g.strokeStyle = boss ? '#ff5040' : 'rgba(255,217,74,0.65)'; g.lineWidth = 1.4;
  rr(g, cx - nw / 2, ny, nw, 18, 6); g.stroke();
  text(g, (boss ? '♛ ' : '') + u.name, cx, ny + 9, boss ? 14 : 12.5, '#fff', 'center');
  const bw = 50 * S, bx = cx - bw / 2, by = cy + 30;
  g.fillStyle = 'rgba(0,0,0,0.72)'; rr(g, bx - 2, by - 2, bw + 4, 11, 4); g.fill();
  const frac = Math.max(0, u.hp / u.maxHp);
  g.fillStyle = frac > 0.5 ? '#5ee06e' : frac > 0.25 ? '#ffb84a' : '#ff5040';
  if (frac > 0) { rr(g, bx, by, Math.max(6, bw * frac), 7, 3); g.fill(); }
  g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(bx, by, bw * frac, 2.4);
  text(g, `${u.hp}`, cx + bw / 2 + 11, by + 3.5, 12.5, '#fff', 'left');
  if (u.rally > 0) text(g, '▲+3', cx - bw / 2 - 14, by + 3.5, 11.5, '#ffd94a', 'center');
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

  drawProjectileArcs(g, ui.projectiles);
  drawImpactStarbursts(g, ui.impacts);
  drawBuffMarkers(g, ui.buffs, text);
  drawGlowParticles(g, ui.particles);
  drawDamageFloaters(g, ui.floaters);

  if (ui.callout) {
    const a = Math.min(1, ui.callout.life);
    g.globalAlpha = a;
    g.font = "bold 27px Georgia, serif";
    const bw = g.measureText(ui.callout.text).width + 84;
    const bx = BOARD_X + (COLS * TILE - bw) / 2;
    const cg = g.createLinearGradient(bx, 64, bx + bw, 64);
    cg.addColorStop(0, 'rgba(90,62,8,0.94)'); cg.addColorStop(0.5, 'rgba(24,20,10,0.94)');
    cg.addColorStop(1, 'rgba(90,62,8,0.94)');
    g.fillStyle = cg; rr(g, bx, 64, bw, 38, 9); g.fill();
    g.strokeStyle = '#ffd94a'; g.lineWidth = 2.2; rr(g, bx, 64, bw, 38, 9); g.stroke();
    text(g, '✦ ' + ui.callout.text + ' ✦', BOARD_X + COLS * TILE / 2, 84, 27, '#ffd94a', 'center');
    g.globalAlpha = 1;
  }
  // dusk vignette over the board for depth
  const vg = g.createRadialGradient(BOARD_X + COLS * TILE / 2, BOARD_Y + ROWS * TILE / 2, 240,
    BOARD_X + COLS * TILE / 2, BOARD_Y + ROWS * TILE / 2, 560);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(4,8,18,0.34)');
  g.fillStyle = vg; g.fillRect(BOARD_X, BOARD_Y, COLS * TILE, ROWS * TILE);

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
    text(g, `⚔ FORECAST  ${f.att.name} → ${f.def.name}`, x + 20, y + 15, 14.5, '#ffb0a0');
    text(g, `${f.dmg}`, x + 44, y + 42, 34, f.kills ? '#ff5040' : '#ffd94a', 'center');
    text(g, f.kills ? 'LETHAL!' : 'DMG', x + 44, y + 59, 10.5, '#ffb0a0', 'center');
    text(g, `CRIT ${f.crit}%`, x + 118, y + 34, 16, '#ffffff');
    text(g, `COUNTER ${f.counter || 'none'}`, x + 118, y + 54, 16, '#ffffff');
    wrap(g, f.note || 'Click the target again to strike · Esc to cancel', x + 238, y + 30, w - 268, 11.5, '#cfe3f5', 15);
    y += 72;
  } else if (ui.hover) {
    const u = ui.hover;
    unitCard(g, u, x + 10, y, w - 20, u.side === 'party' ? 'COMPANY' : 'RAIDER');
    y += 94;
  } else if (st.phase === 'over') {
    text(g, st.winner === 'party' ? '⚑ CAMPAIGN COMPLETE' : 'THE RIVER IS LOST', x + 20, y + 16, 17, '#ffd94a');
    const rows = [
      ['Maps cleared', '3 / 3 — Ford · Marsh · Keep'],
      ['Final score', `${st.score}`],
      ['Raiders felled', `${st.kills}   ·   Crits ${st.crits}`],
      ['Company standing', `${living(st, 'party').length} / 6   ·   Mended ${st.healed} HP`],
      ['Grade', grade(st) + ' — under par, none fallen'],
    ];
    rows.forEach(([k, v], i) => {
      text(g, k, x + 20, y + 48 + i * 30, 13, '#8fb6d9', 'left', 'normal');
      text(g, v, x + w - 20, y + 48 + i * 30, 14.5, '#ffffff', 'right');
    });
    y += 48 + rows.length * 30 + 6;
    text(g, '✦ First Blood   ✦ Swift Banner   ✦ River Free', x + 20, y, 13, '#ffe9a8', 'left', 'normal');
    y += 24;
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
  const bw = 470, bx = BOARD_X + 26, by = 118;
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
    // deterministic confetti rain over the board
    for (let i = 0; i < 90; i++) {
      g.save();
      g.translate(BOARD_X + hash(i, 7, 1) * COLS * TILE, BOARD_Y + hash(i, 7, 2) * ROWS * TILE);
      g.rotate(hash(i, 7, 3) * 3.2);
      g.fillStyle = ['#ffd94a', '#5ee06e', '#6ec6ff', '#f2a8c8', '#ff9a4a'][i % 5];
      g.globalAlpha = 0.55 + hash(i, 7, 4) * 0.45;
      g.fillRect(-4, -2, 8, 4);
      g.restore();
    }
    g.globalAlpha = 1;
    // grade medallion
    const mg = g.createRadialGradient(bx + bw / 2 - 8, by + 168, 4, bx + bw / 2, by + 182, 34);
    mg.addColorStop(0, '#fff3b0'); mg.addColorStop(0.6, '#ffd94a'); mg.addColorStop(1, '#b8860b');
    g.fillStyle = mg; g.beginPath(); g.arc(bx + bw / 2, by + 182, 31, 0, 7); g.fill();
    g.strokeStyle = '#8a6a10'; g.lineWidth = 3; g.stroke();
    g.fillStyle = '#2a7a3a';
    g.beginPath(); g.moveTo(bx + bw / 2 - 16, by + 206); g.lineTo(bx + bw / 2 - 26, by + 236);
    g.lineTo(bx + bw / 2 - 8, by + 228); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(bx + bw / 2 + 16, by + 206); g.lineTo(bx + bw / 2 + 26, by + 236);
    g.lineTo(bx + bw / 2 + 8, by + 228); g.closePath(); g.fill();
    text(g, grade(st), bx + bw / 2, by + 184, 38, '#5e4306', 'center');
    text(g, 'GRADE', bx + bw / 2 - 74, by + 182, 20, '#9ee06e', 'center');
    text(g, ui.campaignDone ? 'THE RIVER IS FREE — campaign complete!  [Enter] title'
      : 'Press Enter for the next map · R to replay this one', bx + bw / 2, by + 230, 13.5, '#8fb6d9', 'center', 'normal');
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
