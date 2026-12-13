// shots.mjs — render 4 staged landscape screenshots 1280x480, each <=256KB,
// plus a playtest drive of the real game (title -> battle -> move -> wait
// -> enemy turn -> help). Fails on page errors.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFileSync, statSync, mkdirSync } from 'node:fs';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire('/home/hatch/workspace/tools/game-engine/');
const { chromium } = require('playwright');
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const GAME_DIR = join(ROOT, 'game');
const OUT_DIR = join(ROOT, 'screenshots');
mkdirSync(OUT_DIR, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const server = createServer((req, res) => {
  const path = join(GAME_DIR, req.url.split('?')[0] === '/' ? 'index.html' : req.url.split('?')[0]);
  try {
    const data = readFileSync(path);
    res.writeHead(200, { 'Content-Type': MIME[extname(path)] || 'application/octet-stream' });
    res.end(data);
  } catch { res.writeHead(404); res.end('nf'); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
const browser = await chromium.launch({ headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 480 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));

const SHOTS = [
  ['1-ashen-ford-charge.jpg', '?shot=1'],
  ['2-lantern-marsh-volley.jpg', '?shot=2'],
  ['3-banner-keep-emberburst.jpg', '?shot=3'],
  ['4-victory-grade.jpg', '?shot=4'],
];
for (const [name, q] of SHOTS) {
  await page.goto(`http://127.0.0.1:${port}/index.html${q}`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(650);
  await page.screenshot({ path: join(OUT_DIR, name), type: 'jpeg', quality: 88 });
  const kb = Math.round(statSync(join(OUT_DIR, name)).size / 1024);
  console.log(name, kb + 'KB', kb <= 256 ? 'OK' : 'OVER 256KB');
}

// --- playtest the real flow ---
await page.goto(`http://127.0.0.1:${port}/index.html`, { waitUntil: 'networkidle' });
await page.waitForTimeout(500);
await page.screenshot({ path: '/tmp/tidebound-title.jpg', type: 'jpeg', quality: 88 });
const state = () => page.evaluate(() => {
  const s = window.__tidebound.state;
  return s ? { round: s.round, phase: s.phase, party: s.units.filter(u => u.alive && u.side === 'party').length,
    foes: s.units.filter(u => u.alive && u.side === 'foe').length } : null;
});
console.log('title state:', JSON.stringify(await state()));
await page.mouse.click(430, 283); // Begin the campaign
await page.waitForTimeout(600);
console.log('battle:', JSON.stringify(await state()));
// Scout (Fenn, 2,5) acts first: click a blue tile to move, then Wait.
await page.mouse.click(14 + 4 * 66 + 33, 62 + 5 * 66 + 33);
await page.waitForTimeout(900);
await page.keyboard.press('e'); // wait -> next unit
await page.waitForTimeout(600);
console.log('after move+wait:', JSON.stringify(await state()));
await page.keyboard.press('h');
await page.waitForTimeout(300);
await page.screenshot({ path: '/tmp/tidebound-help.jpg', type: 'jpeg', quality: 88 });
await page.keyboard.press('h');
// Wait through party turns until an enemy has acted (round advances or HP drops)
for (let i = 0; i < 14; i++) {
  await page.keyboard.press('e');
  await page.waitForTimeout(1100);
  const s = await state();
  if (s && s.round >= 2) break;
}
console.log('after full round:', JSON.stringify(await state()));
await page.screenshot({ path: '/tmp/tidebound-play.jpg', type: 'jpeg', quality: 88 });

await browser.close();
server.close();
if (errors.length) { console.log('PAGE ERRORS:', errors); process.exit(1); }
console.log('PLAYTEST PASS, 0 page errors');
