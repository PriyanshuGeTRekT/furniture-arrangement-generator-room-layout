// Run with: node test/engine.test.js
// Solves many different rooms and checks every layout again with separate, simple code (not the engine's own rules).
const E = require('../engine.js')();
const fs = require('fs');
const P = (type, extra) => ({ type, w: E.CATALOG[type].w, d: E.CATALOG[type].d, x: 100, y: 100, rot: 0, ...extra });
const door = (wall, pos, width = 80, swing = 'in') => ({ wall, pos, width, swing });
const win = (wall, pos, width) => ({ wall, pos, width });
const ROOMS = {
  bedroom: [{ w: 360, h: 400, doors: [door('S', 20)], windows: [win('N', 110, 140)] }, ['bed2', 'night', 'night', 'wardrobe', 'dresser']],
  small_bedroom: [{ w: 270, h: 330, doors: [door('S', 180)], windows: [win('N', 80, 110)] }, ['bed1', 'night', 'wardrobe', 'desk']],
  living: [{ w: 420, h: 520, doors: [door('W', 400, 90)], windows: [win('N', 110, 200)] }, ['sofa', 'coffee', 'tv', 'armchair', 'shelf', 'plant']],
  living_dining: [{ w: 400, h: 720, doors: [door('E', 330, 90)], windows: [win('N', 100, 200), win('S', 120, 160)] }, ['sofa', 'coffee', 'tv', 'armchair', 'dining', 'sideboard', 'lamp']],
  studio: [{ w: 450, h: 600, doors: [door('S', 30, 90)], windows: [win('N', 80, 120), win('N', 270, 120)] }, ['bed2', 'night', 'wardrobe', 'sofa', 'coffee', 'tv', 'desk']],
  office: [{ w: 300, h: 280, doors: [door('W', 180)], windows: [win('E', 70, 130)] }, ['desk', 'shelf', 'shelf', 'armchair']],
  l_shape: [{ w: 480, h: 480, cut: { corner: 'tr', w: 180, h: 160 }, doors: [door('S', 30, 90)], windows: [win('W', 100, 160)] }, ['sofa', 'coffee', 'tv', 'dining', 'shelf']],
  nursery: [{ w: 300, h: 320, doors: [door('S', 200)], windows: [win('N', 90, 120)] }, ['crib', 'dresser', 'armchair', 'toys']],
  two_doors: [{ w: 380, h: 420, doors: [door('S', 30), door('E', 40, 75, 'out')], windows: [win('N', 110, 150)] }, ['bed2', 'night', 'night', 'wardrobe', 'tv']],
  pillar: [{ w: 460, h: 460, doors: [door('S', 350)], windows: [win('N', 130, 180)] }, ['sofa', 'coffee', 'tv', 'desk', ['block', { x: 230, y: 200, w: 40, d: 40, lock: true }]]]
};
let fails = 0; const say = (ok, msg) => { if (!ok) { fails++; console.log('  FAIL ' + msg); } };
const only = process.argv[2], dump = {};
for (const [name, [room, list]] of Object.entries(ROOMS)) {
  if (only && only !== name) continue;
  const pieces = list.map(t => Array.isArray(t) ? P(t[0], t[1]) : P(t));
  const t0 = Date.now(), r = E.solve(room, pieces, { ms: 1500, seed: 7 }), ms = Date.now() - t0;
  console.log(`${name}: ${r.layouts.length} ideas, scores ${r.layouts.map(l => l.score).join(' ')}, ${r.runs} tries in ${ms} ms`);
  say(r.layouts.length >= 2, 'fewer than 2 different ideas');
  say(r.layouts[0] && r.layouts[0].score >= 60, 'best idea scores under 60');
  for (const [k, l] of r.layouts.entries()) {
    say(l.fits, `idea ${k + 1} does not fit: ${l.bad.join('; ')}`);
    const b = l.pieces.map(p => { const o = p.rot % 2, w = o ? p.d : p.w, h = o ? p.w : p.d; return [p.x - w / 2, p.y - h / 2, p.x + w / 2, p.y + h / 2, p.type]; });
    const hit = (a, c) => Math.min(a[2], c[2]) - Math.max(a[0], c[0]) > .6 && Math.min(a[3], c[3]) - Math.max(a[1], c[1]) > .6;
    b.forEach((a, i) => {
      say(a[0] > -.6 && a[1] > -.6 && a[2] < room.w + .6 && a[3] < room.h + .6, `idea ${k + 1}: ${a[4]} outside the room`);
      for (let j = i + 1; j < b.length; j++) say(!hit(a, b[j]), `idea ${k + 1}: ${a[4]} overlaps ${b[j][4]}`);
      if (room.cut) say(!hit(a, [room.w - room.cut.w, 0, room.w, room.cut.h]), `idea ${k + 1}: ${a[4]} in the missing corner`);
      for (const d of room.doors) {
        const dp = d.swing === 'in' ? d.width : 70, z = d.wall === 'N' ? [d.pos, 0, d.pos + d.width, dp] : d.wall === 'S' ? [d.pos, room.h - dp, d.pos + d.width, room.h] : d.wall === 'W' ? [0, d.pos, dp, d.pos + d.width] : [room.w - dp, d.pos, room.w, d.pos + d.width];
        if (a[4] !== 'block') say(!hit(a, z), `idea ${k + 1}: ${a[4]} blocks a door`);
      }
    });
    say(l.pieces.length === pieces.length, 'a piece got lost');
    l.pieces.forEach((p, i) => { say(p.w === pieces[i].w && p.d === pieces[i].d, 'a size changed'); if (pieces[i].lock) say(p.x === pieces[i].x && p.y === pieces[i].y, 'a locked piece moved'); });
  }
  dump[name] = { room, layouts: r.layouts };
}
if (process.env.DUMP) fs.writeFileSync(process.env.DUMP, JSON.stringify(dump));
console.log(fails ? `${fails} checks failed` : 'All checks passed');
process.exit(fails ? 1 : 0);
