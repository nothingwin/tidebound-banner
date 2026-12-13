# REVISIONS — seleksi galak, 5 putaran terukur

Bounty: best-turn-based-tactics-game-20261213-1600, pool $100.
Metrik juri: pairwise AI dari screenshot + outline source. Wajib
terlihat: grid, unit dengan move/range, turn order, musuh untuk
dikalahkan, peta yang berakhir.

| Round | Ukuran | Yang dibantai / diperbaiki |
|---|---|---|
| 1 | test 13/13, playtest PASS, 4 shot ≤123KB | Callout nutup unit tengah board → strip ramping di atas; nama unit tabrakan antar-baris → name plate; unit polos → senjata per kelas (busur/staff/tombak/kapak/perisai); meadow datar → rumput+bunga deterministik |
| 2 | screenshot ulang | Panel bawah kosong → roster Company/Raiders + HP pip + coret yang gugur; staging shot 3 menumpuk di atas → disebar; tombol Charge (pasif) tampil aktif → dimatikan |
| 3 | balance AI-vs-AI 30 seed × 9 kombinasi | Map III 0/30 & Ashen 0/30 = mustahil → Warlord 46→34 HP, Brute 38→33, Hexer ATK 10→9, Banneret 30→34 HP, difficulty dituning, 1 crossbow map III dibuang. Hasil Banner: 24/30, 25/30, 14/30 |
| 4 | review visual independen Gemini: 4/10 | Warna faksi acak ("bag of Skittles") → cloak faksi seragam (teal vs crimson), warna kelas jadi sash; range tak terlihat → envelope serangan merah selalu tampil di unit aktif; ikon turn-order kriptik → chip berwarna faksi + glyph + nama |
| 5 | test 13/13 + balance + playtest + dossier | README/badge, shots.json, owner.json, verifikasi gate lokal (screenshot 1280×480 ≤256KB, game statis tanpa network) |

Bukti final: `node tests/test.mjs` 13 passed · `node tools/balance.mjs`
Banner 24/25/14 dari 30 · `node tools/shots.mjs` PLAYTEST PASS 0 page
error, 4 screenshot landscape · source modular 5 file game + tests/tools.
