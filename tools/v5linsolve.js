/* v5 linear curve solver (2026-12-05): CURVE 1.0 / 1.125 / 1.25 / 1.375 / 1.5. Smith = +1 colour bonus (one pip) on any Tier 1-4 action.
   General Gear lines at Tier 3 and 5 are searched as steps over the Tier below: base +1..3 (at least +1, so a Gear Tier never
   looks like a Smith pip) and colour +0..2, costs unchanged; the kit (gear + passive, actives off) is fitted to the curve.
   Then Tiers 2 and 4 are checked as the odd Tier below + one pip on every gear line. Run: node v5linsolve.js [N] */
'use strict';
process.env.DV = process.env.DV || '0.55';
var B = require('./v5bench.js'), A = B.A, N = +(process.argv[2] || 600), CO = { n: N, active: false };
var CUR = { 1: 1, 2: 1.125, 3: 1.25, 4: 1.375, 5: 1.5 };
var LINES = { Rogue: ['iron_dagger', 'iron_shiv'], Warrior: ['iron_sword'], Archer: ['oak_bow', 'quick_shot'], Mage: ['oak_staff', 'arcane_blast'], Cleric: ['old_tome'], Barbarian: ['iron_maul', 'bash'] };
function step(a, base, col) {
  var b = Object.assign({}, a);
  if (b.nx) { b.nx += base; b.nxR = (b.nxR || 0) + col; } else if (b.ar != null) { b.ar += base; b.b = (b.b || 0) + col; }
  else if (b.hl != null) { b.hl += base; b.b = (b.b || 0) + col; } else { b.d = (b.d || 0) + base; b.r = (b.r || 0) + col; }
  return b;
}
var uid = 0;
function kitWith(cls, lines, tier) { var ids = B.KIT[cls].slice(); Object.keys(lines).forEach(function (base) { var nid = base + '_s' + (uid++); A[nid] = lines[base]; ids[ids.indexOf(base)] = nid; }); if (tier >= 3) ids[ids.indexOf('dashing_shoes')] = 'fleet_boots'; return B.run(ids, cls, CO).score; }
var OPTS = []; for (var bb = 1; bb <= 3; bb++) for (var cc = 0; cc <= 2; cc++) OPTS.push([bb, cc]);
function combos(n) { if (n === 1) return OPTS.map(function (o) { return [o]; }); var out = []; OPTS.forEach(function (o1) { OPTS.forEach(function (o2) { out.push([o1, o2]); }); }); return out; }
var RESULT = {};
Object.keys(LINES).forEach(function (cls) {
  var ln = LINES[cls], cur = {}; ln.forEach(function (l) { cur[l] = A[l]; });
  var k1 = kitWith(cls, cur, 1), res = { t1: k1 };
  [3, 5].forEach(function (t) {
    var best = null;
    combos(ln.length).forEach(function (cb) {
      var lines = {}; ln.forEach(function (l, i) { lines[l] = step(cur[l], cb[i][0], cb[i][1]); });
      var r = kitWith(cls, lines, t) / k1, err = Math.abs(r - CUR[t]) + 0.002 * cb.reduce(function (s, o) { return s + o[0] + o[1]; }, 0);
      if (!best || err < best.err) best = { err: err, r: r, cb: cb, lines: lines };
    });
    res['t' + t] = { r: +best.r.toFixed(3), steps: best.cb, lines: best.lines };
    var pip = {}; ln.forEach(function (l) { pip[l] = step(cur[l], 0, 1); });
    res['t' + (t - 1)] = +(kitWith(cls, pip, t - 1) / k1).toFixed(3);
    cur = best.lines;
  });
  var pip5 = {}; ln.forEach(function (l) { pip5[l] = step(cur[l], 0, 1); }); res.t6 = +(kitWith(cls, pip5, 5) / k1).toFixed(3);
  RESULT[cls] = res;
  console.log(cls.padEnd(10), 'T2', res.t2, 'T3', res.t3.r, JSON.stringify(res.t3.steps), 'T4', res.t4, 'T5', res.t5.r, JSON.stringify(res.t5.steps), '(T5 + pip', res.t6 + ')');
});
require('fs').writeFileSync('/tmp/linsolve.json', JSON.stringify(RESULT));
