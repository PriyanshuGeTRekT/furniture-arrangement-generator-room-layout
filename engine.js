/* SofaShuffle engine: works out furniture layouts for a room.
 * Plain JavaScript, no dependencies. Runs in the page, in a Web Worker and in Node (for the tests).
 * All sizes are centimetres. x goes right, y goes down. The top wall is N, then E, S, W clockwise.
 * A piece has a back and a front. rot 0 = back to the N wall, 1 = back to E, 2 = back to S, 3 = back to W.
 */
function createSofaEngine() {
  'use strict';

  // zones: space people need next to a piece. side: front/left/right/around, depth in cm, need: how important (0..1)
  const CATALOG = {
    bed2:      { name: 'Double bed',    w: 160, d: 205, wall: 1.0, main: 3, zones: [['left', 55, .8], ['right', 55, .8], ['front', 55, .5]] },
    bed1:      { name: 'Single bed',    w: 95,  d: 205, wall: 1.0, main: 3, sideWall: 1, zones: [['oneside', 60, 1], ['front', 45, .3]] },
    crib:      { name: 'Crib',          w: 125, d: 68,  wall: .8,  main: 2, noWindow: 1, zones: [['front', 65, 1]] },
    night:     { name: 'Nightstand',    w: 45,  d: 40,  wall: 1.0, parent: ['bed2', 'bed1'], zones: [] },
    wardrobe:  { name: 'Wardrobe',      w: 150, d: 60,  wall: 1.0, main: 2, tall: 1, zones: [['front', 75, 1]] },
    dresser:   { name: 'Dresser',       w: 100, d: 48,  wall: 1.0, main: 1, zones: [['front', 75, .9]] },
    shelf:     { name: 'Bookshelf',     w: 80,  d: 30,  wall: 1.0, tall: 1, zones: [['front', 55, .7]] },
    desk:      { name: 'Desk + chair',  w: 120, d: 60,  wall: .7,  main: 2, likesWindow: 1, zones: [['front', 85, 1]] },
    sofa:      { name: 'Sofa',          w: 210, d: 92,  wall: .55, main: 3, zones: [['front', 75, .8]] },
    armchair:  { name: 'Armchair',      w: 80,  d: 82,  wall: .15, main: 1, zones: [['front', 50, .6]] },
    coffee:    { name: 'Coffee table',  w: 105, d: 58,  wall: 0,   parent: ['sofa'], zones: [] },
    tv:        { name: 'TV unit',       w: 150, d: 42,  wall: 1.0, main: 2, zones: [['front', 60, .6]] },
    dining:    { name: 'Dining table',  w: 140, d: 85,  wall: 0,   main: 2, zones: [['around', 75, .8]] },
    sideboard: { name: 'Sideboard',     w: 140, d: 45,  wall: 1.0, main: 1, zones: [['front', 65, .8]] },
    piano:     { name: 'Upright piano', w: 150, d: 62,  wall: 1.0, main: 2, noWindow: 1, zones: [['front', 95, 1]] },
    bike:      { name: 'Exercise bike', w: 60,  d: 115, wall: .2,  zones: [['oneside', 55, 1]] },
    toys:      { name: 'Toy storage',   w: 90,  d: 40,  wall: 1.0, zones: [['front', 65, .8]] },
    pet:       { name: 'Pet bed',       w: 75,  d: 60,  wall: .8,  corner: 1, zones: [] },
    plant:     { name: 'Plant',         w: 40,  d: 40,  wall: .7,  corner: 1, likesWindow: .6, zones: [] },
    lamp:      { name: 'Floor lamp',    w: 35,  d: 35,  wall: .7,  corner: 1, zones: [] },
    custom:    { name: 'Other piece',   w: 80,  d: 50,  wall: .8,  zones: [['front', 55, .5]] },
    block:     { name: 'Fixed thing',   w: 50,  d: 50,  wall: 0,   fixed: 1, zones: [] }
  };

  const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const FRONT = [[0, 1], [-1, 0], [0, -1], [1, 0]];

  // rectangle in the piece's own frame (u along its width, v from back to front, from its centre) -> room rectangle
  function toRoom(p, u0, v0, u1, v1) {
    let a, b, c, e;
    switch (p.rot) {
      case 0: a = u0; b = v0; c = u1; e = v1; break;
      case 1: a = -v1; b = u0; c = -v0; e = u1; break;
      case 2: a = -u1; b = -v1; c = -u0; e = -v0; break;
      default: a = v0; b = -u1; c = v1; e = -u0;
    }
    return { x0: p.x + a, y0: p.y + b, x1: p.x + c, y1: p.y + e };
  }
  const box = p => { const odd = p.rot & 1, w = (odd ? p.d : p.w) / 2, h = (odd ? p.w : p.d) / 2; return { x0: p.x - w, y0: p.y - h, x1: p.x + w, y1: p.y + h }; };
  const inter = (a, b) => { const w = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0); if (w <= 0) return 0; const h = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0); return h <= 0 ? 0 : w * h; };
  const area = r => Math.max(0, r.x1 - r.x0) * Math.max(0, r.y1 - r.y0);

  function zonesOf(p) {
    const W = p.w / 2, D = p.d / 2, out = [];
    for (const [side, depth, need] of (CATALOG[p.type] || CATALOG.custom).zones) {
      if (side === 'front') out.push({ need, rects: [toRoom(p, -W, D, W, D + depth)] });
      else if (side === 'left') out.push({ need, rects: [toRoom(p, -W - depth, -D + 45, -W, D)] });
      else if (side === 'right') out.push({ need, rects: [toRoom(p, W, -D + 45, W + depth, D)] });
      else if (side === 'oneside') out.push({ need, any: 1, rects: [toRoom(p, -W - depth, -D + 30, -W, D), toRoom(p, W, -D + 30, W + depth, D)] });
      else if (side === 'around') out.push({ need, around: 1, rects: [toRoom(p, -W, D, W, D + depth), toRoom(p, -W, -D - depth, W, -D), toRoom(p, -W - depth, -D, -W, D), toRoom(p, W, -D, W + depth, D)] });
    }
    return out;
  }

  function prepare(room) {
    const R = { w: room.w, h: room.h, blocks: [], walls: [], doors: [], windows: [] };
    const c = room.cut && room.cut.w > 0 && room.cut.h > 0 ? { w: Math.min(room.cut.w, room.w - 100), h: Math.min(room.cut.h, room.h - 100), corner: room.cut.corner } : null;
    const W = room.w, H = room.h;
    // walls: from..to along the wall, at = fixed coordinate, rot = rotation of a piece standing with its back to it
    const wall = (rot, at, from, to) => R.walls.push({ rot, at, from, to });
    if (!c) { wall(0, 0, 0, W); wall(1, W, 0, H); wall(2, H, 0, W); wall(3, 0, 0, H); }
    else {
      const l = c.corner.includes('l'), t = c.corner.includes('t');
      R.blocks.push({ x0: l ? -500 : W - c.w, x1: l ? c.w : W + 500, y0: t ? -500 : H - c.h, y1: t ? c.h : H + 500, cut: 1 });
      wall(0, 0, t && l ? c.w : 0, t && !l ? W - c.w : W);
      wall(2, H, !t && l ? c.w : 0, !t && !l ? W - c.w : W);
      wall(3, 0, l && t ? c.h : 0, l && !t ? H - c.h : H);
      wall(1, W, !l && t ? c.h : 0, !l && !t ? H - c.h : H);
      if (t) wall(0, c.h, l ? 0 : W - c.w, l ? c.w : W); else wall(2, H - c.h, l ? 0 : W - c.w, l ? c.w : W);
      if (l) wall(3, c.w, t ? 0 : H - c.h, t ? c.h : H); else wall(1, W - c.w, t ? 0 : H - c.h, t ? c.h : H);
    }
    const K = { N: 0, E: 1, S: 2, W: 3 };
    const strip = (wl, pos, width, depth) => {
      switch (K[wl]) {
        case 0: return { x0: pos, x1: pos + width, y0: 0, y1: depth };
        case 1: return { x0: W - depth, x1: W, y0: pos, y1: pos + width };
        case 2: return { x0: pos, x1: pos + width, y0: H - depth, y1: H };
        default: return { x0: 0, x1: depth, y0: pos, y1: pos + width };
      }
    };
    for (const d of room.doors || []) {
      const clear = strip(d.wall, d.pos, d.width, d.swing === 'in' ? d.width : 70);
      const s = strip(d.wall, d.pos, d.width, 60);
      R.doors.push({ clear, sx: (s.x0 + s.x1) / 2, sy: (s.y0 + s.y1) / 2, rot: K[d.wall], depth: d.swing === 'in' ? d.width : 70 });
    }
    for (const w of room.windows || []) {
      const s = strip(w.wall, w.pos, w.width, 45);
      R.windows.push({ rect: s, rot: K[w.wall], a: w.pos, b: w.pos + w.width, mx: (s.x0 + s.x1) / 2, my: (s.y0 + s.y1) / 2 });
    }
    return R;
  }

  // how far the back of a piece is from the nearest wall it could stand against
  function backGap(R, p) {
    const b = box(p); let best = 1e9;
    for (const w of R.walls) {
      if (w.rot !== p.rot) continue;
      const horiz = !(w.rot & 1), lo = horiz ? b.x0 : b.y0, hi = horiz ? b.x1 : b.y1;
      const ov = Math.min(hi, w.to) - Math.max(lo, w.from);
      if (ov < (hi - lo) * .6) continue;
      const g = w.rot === 0 ? b.y0 - w.at : w.rot === 1 ? w.at - b.x1 : w.rot === 2 ? w.at - b.y1 : b.x0 - w.at;
      if (g > -1 && g < best) best = Math.max(0, g);
    }
    return best;
  }

  const CELL = 10, BODY = 24; // a person needs about 50 cm to walk through
  function walkMap(R, ps) {
    const nx = Math.ceil(R.w / CELL), ny = Math.ceil(R.h / CELL), g = new Uint8Array(nx * ny); // 1 = blocked
    const mark = (r, m) => {
      const a = clamp(Math.floor((r.x0 - m) / CELL + .5), 0, nx), b = clamp(Math.ceil((r.x1 + m) / CELL - .5), 0, nx);
      const c = clamp(Math.floor((r.y0 - m) / CELL + .5), 0, ny), d = clamp(Math.ceil((r.y1 + m) / CELL - .5), 0, ny);
      for (let y = c; y < d; y++) g.fill(1, y * nx + a, y * nx + b);
    };
    mark({ x0: 0, x1: R.w, y0: -9, y1: 0 }, BODY); mark({ x0: 0, x1: R.w, y0: R.h, y1: R.h + 9 }, BODY);
    mark({ x0: -9, x1: 0, y0: 0, y1: R.h }, BODY); mark({ x0: R.w, x1: R.w + 9, y0: 0, y1: R.h }, BODY);
    for (const b of R.blocks) mark(b, BODY);
    for (const p of ps) mark(box(p), BODY);
    const seen = new Uint8Array(nx * ny), q = new Int32Array(nx * ny); let qh = 0, qt = 0;
    const push = i => { if (!g[i] && !seen[i]) { seen[i] = 1; q[qt++] = i; } };
    const near = (x, y) => { // nearest open cell within 40 cm of a point
      const cx = clamp(Math.floor(x / CELL), 0, nx - 1), cy = clamp(Math.floor(y / CELL), 0, ny - 1);
      let bi = -1, bd = 1e9;
      for (let j = Math.max(0, cy - 4); j <= Math.min(ny - 1, cy + 4); j++) for (let i = Math.max(0, cx - 4); i <= Math.min(nx - 1, cx + 4); i++) {
        const k = j * nx + i, dd = (i - cx) ** 2 + (j - cy) ** 2; if (!g[k] && dd < bd) { bd = dd; bi = k; }
      }
      return bi;
    };
    let doorsOk = true;
    if (R.doors.length) { const i = near(R.doors[0].sx, R.doors[0].sy); if (i >= 0) push(i); else doorsOk = false; }
    else { for (let i = 0; i < g.length && !qt; i++) push(i); }
    while (qh < qt) { const i = q[qh++], x = i % nx; if (x) push(i - 1); if (x < nx - 1) push(i + 1); if (i >= nx) push(i - nx); if (i < nx * (ny - 1)) push(i + nx); }
    for (let k = 1; k < R.doors.length; k++) { const i = near(R.doors[k].sx, R.doors[k].sy); if (i < 0 || !seen[i]) doorsOk = false; }
    const touches = r => {
      const a = clamp(Math.floor(r.x0 / CELL), 0, nx), b = clamp(Math.ceil(r.x1 / CELL), 0, nx), c = clamp(Math.floor(r.y0 / CELL), 0, ny), d = clamp(Math.ceil(r.y1 / CELL), 0, ny);
      for (let y = c; y < d; y++) for (let x = a; x < b; x++) if (seen[y * nx + x]) return true;
      return false;
    };
    return { nx, ny, g, seen, doorsOk, touches };
  }

  // Full judgement of a layout. detail=true also returns the words shown to people.
  function judge(R, ps, detail, walk) {
    const n = ps.length, boxes = ps.map(box);
    let hard = 0, soft = 0; const good = [], bad = [];
    const nm = i => ps[i].label || CATALOG[ps[i].type].name;
    for (let i = 0; i < n; i++) {
      const b = boxes[i], a = area(b);
      const out = Math.max(0, -b.x0) + Math.max(0, -b.y0) + Math.max(0, b.x1 - R.w) + Math.max(0, b.y1 - R.h);
      if (out > .5) { hard += out / 10; if (detail) bad.push(nm(i) + ' sticks out of the room'); }
      for (const k of R.blocks) { const o = inter(b, k); if (o > 1) { hard += 1 + 4 * o / a; if (detail) bad.push(nm(i) + ' is inside the missing corner'); } }
      for (let j = i + 1; j < n; j++) { const o = inter(b, boxes[j]); if (o > 1) { hard += 1 + 4 * o / Math.min(a, area(boxes[j])); if (detail) bad.push(nm(i) + ' and ' + nm(j) + ' overlap'); } }
      if (!CATALOG[ps[i].type].fixed) for (const d of R.doors) { const o = inter(b, d.clear); if (o > 1) { hard += .6 + 3 * o / area(d.clear); if (detail) bad.push(nm(i) + ' is in the way of a door'); } }
    }
    let wallAll = 0, wallN = 0;
    for (let i = 0; i < n; i++) {
      const p = ps[i], c = CATALOG[p.type]; if (c.fixed) continue;
      const b = boxes[i];
      if (c.wall) { const g = backGap(R, p); wallN++; if (g < 4) wallAll++; soft += c.wall * 2.2 * (g < 1 ? 0 : g > 400 ? 1.3 : .35 + .65 * Math.min(1, g / 60)); if (detail && c.wall >= 1 && g > 12) bad.push(nm(i) + ' has its back in the open'); }
      if (c.sideWall) { const s = Math.min(b.x0, R.w - b.x1), t = Math.min(b.y0, R.h - b.y1); const side = p.rot & 1 ? t : s; soft += .5 * Math.min(1, side / 60); }
      if (c.corner) { const s = Math.min(b.x0, R.w - b.x1) + Math.min(b.y0, R.h - b.y1); soft += 1.1 * Math.min(1, s / 120); }
      // room people need around it
      for (const z of zonesOf(p)) {
        const free = z.rects.map(r => {
          const a = area(r); let lost = 0;
          lost += a - inter(r, { x0: 0, y0: 0, x1: R.w, y1: R.h });
          for (const k of R.blocks) lost += inter(r, k);
          for (let j = 0; j < n; j++) if (j !== i) {
            const small = ps[j].type === 'coffee' && p.type === 'sofa' ? .1 : ps[j].type === 'night' && (p.type === 'bed2' || p.type === 'bed1') ? .2 : 1;
            lost += small * inter(r, boxes[j]);
          }
          return 1 - Math.min(1, lost / a);
        });
        let ok;
        if (z.any) ok = Math.max(...free);
        else if (z.around) { free.sort((x, y) => y - x); ok = (free[0] + free[1] + free[2] + .35 * free[3]) / 3.35; }
        else ok = free[0];
        const miss = 1 - ok;
        soft += z.need * 4.5 * (miss < .03 ? 0 : miss * (.5 + miss));
        if (detail && z.need >= .5 && miss > .3) bad.push('Little space ' + (z.around ? 'around' : z.any ? 'next to' : 'by') + ' the ' + nm(i).toLowerCase());
      }
      for (const w of R.windows) {
        const o = inter(b, w.rect) / area(w.rect);
        if (o > .03) {
          if (c.tall) { soft += 2.5 * (.4 + o); if (detail) bad.push(nm(i) + ' blocks a window'); }
          else if (c.noWindow) { soft += 1.6 * (.3 + o); if (detail) bad.push(nm(i) + ' is right at a window'); }
          else if (p.type === 'tv') { soft += 1.2 * (.3 + o); if (detail) bad.push('TV is in front of a window (glare)'); }
          else if (p.type === 'bed2' || p.type === 'bed1') soft += .35;
          else if (!c.likesWindow) soft += .2;
        }
        if (p.type === 'tv' && w.rot === ((p.rot + 2) & 3)) { const horiz = !(w.rot & 1), m = horiz ? p.x : p.y; if (m > w.a - 20 && m < w.b + 20) soft += .45; }
      }
      if (c.likesWindow && R.windows.length) {
        let m = 1e9; for (const w of R.windows) m = Math.min(m, Math.hypot(p.x - w.mx, p.y - w.my));
        soft += c.likesWindow * 1.1 * clamp((m - 90) / 200, 0, 1);
        if (detail && p.type === 'desk' && m < 150) good.push('Desk gets daylight from the window');
      }
      // slivers: gaps too small to use or clean
      for (const g of [b.x0, b.y0, R.w - b.x1, R.h - b.y1]) if (g > 1.5 && g < 28) soft += .22;
      for (let j = i + 1; j < n; j++) {
        const q = boxes[j], gx = Math.max(q.x0 - b.x1, b.x0 - q.x1), gy = Math.max(q.y0 - b.y1, b.y0 - q.y1);
        if ((gx < 0 && gy > 1.5 && gy < 22) || (gy < 0 && gx > 1.5 && gx < 22)) soft += .22;
      }
    }
    // pieces that belong together
    const idx = t => { const r = []; for (let i = 0; i < n; i++) if (ps[i].type === t) r.push(i); return r; };
    const beds = idx('bed2').concat(idx('bed1')), sofas = idx('sofa');
    const taken = {};
    for (const i of idx('night')) {
      if (!beds.length) break;
      let best = 3, slot = '';
      for (const k of beds) for (const s of [-1, 1]) {
        if (taken[k + '/' + s]) continue;
        const e = ps[k], r = toRoom(e, s * (e.w / 2 + ps[i].w / 2), -e.d / 2 + ps[i].d / 2, s * (e.w / 2 + ps[i].w / 2), -e.d / 2 + ps[i].d / 2);
        const m = Math.min(3, Math.hypot(r.x0 - ps[i].x, r.y0 - ps[i].y) / 40) + (ps[i].rot === e.rot ? 0 : .5);
        if (m < best) { best = m; slot = k + '/' + s; }
      }
      if (slot) taken[slot] = 1; soft += best * 1.1;
      if (detail) (best < .5 ? good : bad).push(best < .5 ? 'Nightstand sits next to the bed' : 'A nightstand is not next to the bed');
    }
    for (const i of idx('coffee')) if (sofas.length) {
      let best = 3;
      for (const k of sofas) { const s = ps[k], v = s.d / 2 + 42 + ps[i].d / 2, r = toRoom(s, 0, v, 0, v); best = Math.min(best, Math.hypot(r.x0 - ps[i].x, r.y0 - ps[i].y) / 40 + ((ps[i].rot & 1) === (s.rot & 1) ? 0 : .6)); }
      soft += best * 1.1; if (detail && best < .5) good.push('Coffee table is within reach of the sofa');
    }
    for (const i of idx('tv')) {
      const from = sofas.length ? sofas : beds; if (!from.length) continue;
      let best = 6, dist = 0, mode = 0;
      for (const k of from) {
        const s = ps[k], f = FRONT[s.rot], t = ps[i], dx = t.x - s.x, dy = t.y - s.y;
        const ahead = dx * f[0] + dy * f[1], off = Math.abs(dx * f[1]) + Math.abs(dy * f[0]);
        const facing = ((t.rot - s.rot) & 3) === 2;
        const [lo, hi] = sofas.length ? [190, 380] : [180, 420];
        const m = (facing ? 0 : (t.rot === s.rot ? 4 : 2)) + (ahead < 60 ? 3 : 0) + Math.min(2, off / 90) + (ahead < lo ? (lo - ahead) / 70 : ahead > hi ? (ahead - hi) / 140 : 0);
        if (m < best) { best = m; dist = ahead - s.d / 2 - t.d / 2; mode = facing && off < 60 && ahead > 60; }
      }
      soft += best * 1.05;
      if (detail) { if (mode) good.push('TV is straight ahead, ' + (dist / 100).toFixed(1) + ' m from the ' + (sofas.length ? 'sofa' : 'bed')); else if (best > 1.6) bad.push('You cannot see the TV well from the ' + (sofas.length ? 'sofa' : 'bed')); }
    }
    for (const i of idx('armchair')) if (sofas.length) {
      let best = 2.5;
      for (const k of sofas) {
        const s = ps[k], a = ps[i], f = FRONT[s.rot], g = FRONT[a.rot], v = 95, cx = s.x + f[0] * (s.d / 2 + 60), cy = s.y + f[1] * (s.d / 2 + 60);
        const dd = Math.hypot(a.x - cx, a.y - cy), look = ((cx - a.x) * g[0] + (cy - a.y) * g[1]) / (dd || 1);
        best = Math.min(best, Math.abs(dd - v - 50) / 90 + (1 - look) * .9);
      }
      soft += best * .8; if (detail && best < .8) good.push('Armchair faces the seating group');
    }
    for (const i of beds) for (const d of R.doors) { // stepping through the door straight into the bed
      const z = { ...d.clear }; if (d.rot === 0) z.y1 += 40; else if (d.rot === 2) z.y0 -= 40; else if (d.rot === 1) z.x0 -= 40; else z.x1 += 40;
      soft += .8 * Math.min(1, inter(boxes[i], z) / 3000);
    }
    let reach = true, open = 0;
    if (walk) {
      const m = walkMap(R, ps); let miss = 0;
      if (!m.doorsOk) { hard += 2; reach = false; if (detail) bad.push('You cannot get in through a door'); }
      for (let i = 0; i < n; i++) {
        const z = zonesOf(ps[i]); if (!z.length || CATALOG[ps[i].type].fixed) continue;
        if (!z.some(q => q.rects.some(m.touches))) { miss++; reach = false; if (detail) bad.push('You cannot walk to the ' + nm(i).toLowerCase()); }
      }
      hard += miss * 1.3;
      let c = 0; for (let i = 0; i < m.seen.length; i++) c += m.seen[i];
      open = c * CELL * CELL / 1e4;
      let free = R.w * R.h; for (const b of boxes) free -= area(b);
      for (const k of R.blocks) free -= inter(k, { x0: 0, y0: 0, x1: R.w, y1: R.h });
      soft += 5 * (1 - Math.min(1, open * 1e4 / Math.max(1, free)));
      if (detail) {
        if (reach && R.doors.length) good.unshift('You can walk from the door to every piece');
        if (wallN && wallAll === wallN && wallN > 1) good.push('Every piece that belongs on a wall is on one');
      }
    }
    const cost = hard * 12 + soft;
    if (!detail) return cost;
    const u = a => [...new Set(a)];
    return { cost, hard, soft, reach, open, good: u(good), bad: u(bad), score: Math.round(clamp(103 * Math.exp(-soft / (9 + 1.5 * n)) - hard * 18, 0, 100)), fits: hard < .01 };
  }

  function propose(R, ps, movable, rand, T) {
    const i = movable[rand() * movable.length | 0], p = ps[i], c = CATALOG[p.type], q = { ...p }, k = rand();
    const onWall = piece => {
      const w = R.walls[rand() * R.walls.length | 0], len = w.to - w.from; piece.rot = w.rot;
      const half = piece.w / 2; let at; const m = rand();
      if (len < piece.w) at = (w.from + w.to) / 2;
      else if (m < .3) at = w.from + half; else if (m < .6) at = w.to - half; else if (m < .72) at = (w.from + w.to) / 2;
      else if (m < .9) { // right next to something that already stands on this wall
        const o = ps[rand() * ps.length | 0], b = box(o), h = !(w.rot & 1), lo = h ? b.x0 : b.y0, hi = h ? b.x1 : b.y1; at = rand() < .5 ? lo - half : hi + half;
      } else at = w.from + half + rand() * (len - piece.w);
      at = clamp(at, w.from + half, Math.max(w.from + half, w.to - half));
      const off = piece.d / 2;
      if (w.rot === 0) { piece.x = at; piece.y = w.at + off; } else if (w.rot === 2) { piece.x = at; piece.y = w.at - off; }
      else if (w.rot === 1) { piece.x = w.at - off; piece.y = at; } else { piece.x = w.at + off; piece.y = at; }
    };
    const beside = (parent, u, v) => { const r = toRoom(parent, u, v, u, v); q.x = r.x0; q.y = r.y0; };
    if (c.parent && k < .6) {
      const par = ps.filter(o => c.parent.includes(o.type));
      if (par.length) {
        const o = par[rand() * par.length | 0];
        if (p.type === 'night') { q.rot = o.rot; beside(o, (rand() < .5 ? -1 : 1) * (o.w / 2 + p.w / 2), -o.d / 2 + p.d / 2); }
        else { q.rot = o.rot; beside(o, 0, o.d / 2 + 42 + p.d / 2); }
        return [[i, q]];
      }
    }
    if (p.type === 'tv' && k < .35) {
      const par = ps.filter(o => o.type === 'sofa'); const o = par[0] || ps.find(z => z.type === 'bed2' || z.type === 'bed1');
      if (o) { q.rot = (o.rot + 2) & 3; const b = box(o); if (o.rot === 0) { q.x = o.x; q.y = R.h - p.d / 2; } else if (o.rot === 2) { q.x = o.x; q.y = p.d / 2; } else if (o.rot === 1) { q.y = o.y; q.x = p.d / 2; } else { q.y = o.y; q.x = R.w - p.d / 2; } return [[i, q]]; }
    }
    if (p.type === 'armchair' && k < .45) {
      const o = ps.find(z => z.type === 'sofa');
      if (o) { const s = rand() < .5 ? -1 : 1; beside(o, s * (o.w / 2 + p.d / 2 + (rand() * 30 - 10)), o.d / 2 + p.w / 2 + rand() * 40 - 20); q.rot = (o.rot + (s < 0 ? 3 : 1)) & 3; return [[i, q]]; }
    }
    if (k > .93 && movable.length > 1) { // swap two pieces, each keeps its own size
      const j = movable[rand() * movable.length | 0]; if (j !== i) { const o = ps[j], r = { ...o }; const g = (piece, like) => { piece.rot = like.rot; const f = FRONT[like.rot], s = (piece.d - like.d) / 2; piece.x = like.x + f[0] * s; piece.y = like.y + f[1] * s; }; g(q, o); g(r, p); return [[i, q], [j, r]]; }
    }
    if (c.wall && k < .72) { onWall(q); return [[i, q]]; }
    if (k < .8) { q.rot = (p.rot + (rand() < .5 ? 1 : 3)) & 3; if (c.wall < .5) return [[i, q]]; }
    if (!c.wall && k < .5) { q.x = rand() * R.w; q.y = rand() * R.h; q.rot = rand() * 4 | 0; }
    else { const s = 8 + 90 * T; if (rand() < .5) q.x += (rand() * 2 - 1) * s; else q.y += (rand() * 2 - 1) * s; q.x = Math.round(q.x / 5) * 5; q.y = Math.round(q.y / 5) * 5; }
    const b = box(q); // push back inside
    if (b.x0 < 0) q.x -= b.x0; if (b.y0 < 0) q.y -= b.y0; if (b.x1 > R.w) q.x -= b.x1 - R.w; if (b.y1 > R.h) q.y -= b.y1 - R.h;
    return [[i, q]];
  }

  function anneal(R, pieces, rand, iters) {
    let ps = pieces.map(p => ({ ...p }));
    const movable = ps.map((p, i) => i).filter(i => !ps[i].lock && !CATALOG[ps[i].type].fixed);
    if (!movable.length) return ps;
    for (const i of movable) { const m = propose(R, ps, [i], rand, 1); for (const [k, q] of m) ps[k] = q; }
    let cost = judge(R, ps, false, false), best = ps.slice(), bc = 1e9, walk = false;
    for (let t = 0; t < iters; t++) {
      const f = t / iters, T = Math.pow(1 - f, 2);
      if (!walk && f > .55) { walk = true; cost = judge(R, ps, false, true); }
      const m = propose(R, ps, movable, rand, T), old = m.map(([k]) => ps[k]);
      for (const [k, q] of m) ps[k] = q;
      let c = judge(R, ps, false, false);
      const lim = cost - Math.log(rand() + 1e-9) * (.06 + 3.2 * T);
      if (c <= lim && walk) c = judge(R, ps, false, true);
      if (c <= lim) { cost = c; if (walk && c < bc) { bc = c; best = ps.slice(); } }
      else m.forEach(([k], z) => { ps[k] = old[z]; });
    }
    return best.map(p => ({ ...p, x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10 }));
  }

  // two layouts count as the same idea when the big pieces stand in about the same place
  function differ(a, b) {
    let s = 0;
    for (let i = 0; i < a.length; i++) {
      const c = CATALOG[a[i].type]; if (!c.main) continue;
      let m = 9; for (let j = 0; j < b.length; j++) if (b[j].type === a[i].type) m = Math.min(m, Math.hypot(a[i].x - b[j].x, a[i].y - b[j].y) / 90 + (a[i].rot === b[j].rot ? 0 : 1));
      s += Math.min(2, m) * (c.main > 1 ? c.main : .5);
    }
    return s;
  }

  function solve(room, pieces, opt) {
    opt = Object.assign({ want: 6, ms: 2500, seed: 1, iters: 2600 }, opt);
    const R = prepare(room), rand = rng(opt.seed), pool = [], end = Date.now() + opt.ms;
    let runs = 0;
    do {
      const ps = anneal(R, pieces, rand, opt.iters), j = judge(R, ps, true, true);
      pool.push({ pieces: ps, ...j }); runs++;
      if (opt.progress) opt.progress(1 - Math.max(0, end - Date.now()) / opt.ms, runs);
    } while (Date.now() < end || runs < 6);
    return { layouts: pick(pool, opt.want), runs };
  }
  function pick(pool, want) {
    pool.sort((a, b) => a.cost - b.cost);
    const out = [], need = 4;
    for (const l of pool) { if (out.length >= want) break; if (out.length && (l.cost > out[0].cost + 14 || (out[0].fits && !l.fits))) break; if (out.every(o => differ(l.pieces, o.pieces) > need)) out.push(l); }
    return out;
  }
  return { CATALOG, prepare, judge: (room, ps) => judge(prepare(room), ps, true, true), solve, pick, box, zonesOf, walkMap: (room, ps) => walkMap(prepare(room), ps), backGap };
}
if (typeof module !== 'undefined') module.exports = createSofaEngine;
