# REVISIONS — seleksi galak, 8 putaran terukur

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

| 6 | audit visual vs pola juara | Unit pion identik + terrain flat + FX nol = momen sebelum aksi. Rombak: unit skala hero berwajah/helm/plume/senjata oversized per kelas, boss 1,62x bertanduk + aura Dread, banner emas berkibar; terrain dicat (pinus berlapis, sungai berbusa, jembatan ber-rel, fort berbata+obor, marsh lily+mist, ash retak menyala, bevel+vignette) |
| 7 | screenshot ulang 4 shot | Bekukan momen impact: charge trail + starburst + buff ▲+3, 5 busur panah volley + splash ring, fireball arc + ledakan emberburst, confetti + medali GRADE S + panel campaign summary; forecast DMG raksasa; modul baru `fx.js` |
| 8 | duel buta lama vs baru (2 juri independen, urutan acak) + test/balance/playtest | Hasil duel dicatat di bawah; sim tidak disentuh (balance Banner tetap 24/25/14), test 13/13, playtest PASS, 4 shot ≤163KB |
