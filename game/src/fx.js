// TIDEBOUND BANNER — combat effects: projectile arcs, impact starbursts,
// rally buff markers, glow particles. Pure canvas, no assets.

export function drawProjectileArcs(g, projectiles) {
  for (const pr of projectiles || []) {
    const mx = (pr.x1 + pr.x2) / 2, my = Math.min(pr.y1, pr.y2) - (pr.arc ?? 46);
    g.strokeStyle = pr.col; g.lineCap = 'round';
    g.globalAlpha = 0.35; g.lineWidth = (pr.w || 3) + 5;
    g.beginPath(); g.moveTo(pr.x1, pr.y1); g.quadraticCurveTo(mx, my, pr.x2, pr.y2); g.stroke();
    g.globalAlpha = 0.95; g.lineWidth = pr.w || 3;
    if (pr.dash) g.setLineDash([9, 6]);
    g.beginPath(); g.moveTo(pr.x1, pr.y1); g.quadraticCurveTo(mx, my, pr.x2, pr.y2); g.stroke();
    g.setLineDash([]);
    const ang = Math.atan2(pr.y2 - my, pr.x2 - mx);
    if (pr.kind === 'fire') drawFireballHead(g, pr.x2, pr.y2);
    else drawArrowHead(g, pr.x2, pr.y2, ang);
    g.globalAlpha = 1;
  }
}

export function drawFireballHead(g, x, y) {
  const fg = g.createRadialGradient(x, y, 1, x, y, 30);
  fg.addColorStop(0, '#fff3b0'); fg.addColorStop(0.4, 'rgba(255,140,50,0.9)');
  fg.addColorStop(1, 'rgba(255,80,30,0)');
  g.fillStyle = fg; g.fillRect(x - 30, y - 30, 60, 60);
  g.fillStyle = '#ffe9a8'; g.beginPath(); g.arc(x, y, 8, 0, 7); g.fill();
}

export function drawArrowHead(g, x, y, ang) {
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.moveTo(x + Math.cos(ang) * 13, y + Math.sin(ang) * 13);
  g.lineTo(x + Math.cos(ang + 2.5) * 9, y + Math.sin(ang + 2.5) * 9);
  g.lineTo(x + Math.cos(ang - 2.5) * 9, y + Math.sin(ang - 2.5) * 9);
  g.closePath(); g.fill();
}

export function drawImpactStarbursts(g, impacts) {
  for (const im of impacts || []) {
    const R = im.r || 30;
    const ig = g.createRadialGradient(im.x, im.y, 1, im.x, im.y, R);
    ig.addColorStop(0, 'rgba(255,255,240,0.95)');
    ig.addColorStop(0.35, im.col); ig.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalAlpha = 0.85; g.fillStyle = ig;
    g.fillRect(im.x - R, im.y - R, R * 2, R * 2); g.globalAlpha = 1;
    g.strokeStyle = im.col; g.lineWidth = 3;
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4 + 0.4;
      g.beginPath();
      g.moveTo(im.x + Math.cos(a) * R * 0.35, im.y + Math.sin(a) * R * 0.35);
      g.lineTo(im.x + Math.cos(a) * R * 1.05, im.y + Math.sin(a) * R * 1.05);
      g.stroke();
    }
    g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 2.4;
    g.beginPath(); g.ellipse(im.x, im.y + R * 0.55, R * 1.15, R * 0.36, 0, 0, 7); g.stroke();
  }
}

export function drawBuffMarkers(g, buffs, textFn) {
  for (const b of buffs || []) {
    textFn(g, '▲', b.x, b.y, 17, '#ffd94a', 'center');
    textFn(g, '+3', b.x + 14, b.y, 12, '#ffe9a8', 'center');
  }
}

export function drawGlowParticles(g, particles) {
  for (const p of particles || []) {
    g.globalAlpha = Math.max(0, p.life) * 0.45;
    g.fillStyle = p.col;
    g.beginPath(); g.arc(p.x, p.y, p.r * 2.1, 0, 7); g.fill();
    g.globalAlpha = Math.max(0, p.life);
    g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.9)';
    g.beginPath(); g.arc(p.x, p.y, p.r * 0.42, 0, 7); g.fill();
  }
  g.globalAlpha = 1;
}

export function drawDamageFloaters(g, floaters) {
  for (const f of floaters || []) {
    g.globalAlpha = Math.max(0, Math.min(1, f.life));
    g.font = `bold ${f.size || 22}px Georgia, serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.strokeStyle = 'rgba(8,10,16,0.92)'; g.lineWidth = 5; g.lineJoin = 'round';
    g.strokeText(f.text, f.x, f.y);
    g.fillStyle = f.col; g.fillText(f.text, f.x, f.y);
  }
  g.globalAlpha = 1;
}
