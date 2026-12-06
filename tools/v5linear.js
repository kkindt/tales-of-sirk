/* v5 linear-curve test (2026-12-05). Every gear line grows by fixed whole steps, costs unchanged:
   scheme A: Smith = +1 colour bonus; each General Gear Tier (1 -> 3 -> 5) = +1 base and +1 colour.
   scheme B: Smith = +1 base; each General Gear Tier = +2 base.
   Tiers 2 and 4 = the odd Tier below with one Smith upgrade on every gear line. Kits: gear + passive, actives off.
   Run: node v5linear.js [N] */
'use strict';
process.env.DV = process.env.DV || '0.55';
var B = require('./v5bench.js'), A = B.A, N = +(process.argv[2] || 1200), CO = { n: N, active: false };
var LINES = { Rogue: ['iron_dagger', 'iron_shiv'], Warrior: ['iron_sword'], Archer: ['oak_bow', 'quick_shot'], Mage: ['oak_staff', 'arcane_blast'], Cleric: ['old_tome'], Barbarian: ['iron_maul', 'bash'] };
function step(a, base, col) {
  var b = Object.assign({}, a);
  if (b.nx != null && b.nx > 0) { b.nx += base; b.nxR = (b.nxR || 0) + col; }
  else if (b.ar != null) { b.ar += base; b.b = (b.b || 0) + col; }
  else if (b.hl != null) { b.hl += base; b.b = (b.b || 0) + col; }
  else { b.d = (b.d || 0) + base; b.r = (b.r || 0) + col; }
  return b;
}
var SCHEME = { A: { smith: [0, 1], tier: [1, 1] }, B: { smith: [1, 0], tier: [2, 0] } };
function lineAt(a, sc, t) {      // t = 1..5
  var s = SCHEME[sc], tiers = Math.floor((t - 1) / 2), up = (t % 2 === 0) ? 1 : 0;
  return step(a, s.tier[0] * tiers + s.smith[0] * up, s.tier[1] * tiers + s.smith[1] * up);
}
function kit(cls, sc, t) {
  var ids = B.KIT[cls].slice();
  LINES[cls].forEach(function (base) { var nid = base + '_' + sc + t; A[nid] = lineAt(A[base], sc, t); ids[ids.indexOf(base)] = nid; });
  if (t >= 3) ids[ids.indexOf('dashing_shoes')] = 'fleet_boots';
  return B.run(ids, cls, CO).score;
}
['A', 'B'].forEach(function (sc) {
  console.log('Scheme ' + sc + ' (linear target 1.00 / 1.13 / 1.25 / 1.38 / 1.50)');
  Object.keys(LINES).forEach(function (c) {
    var k1 = kit(c, sc, 1), r = [2, 3, 4, 5].map(function (t) { return (kit(c, sc, t) / k1).toFixed(2); });
    console.log('  ' + c.padEnd(10) + ' 1.00 / ' + r.join(' / '));
  });
});
// defense lines
[['iron_shield', 'Shield'], ['healing_light', 'Healing Light']].forEach(function (p) {
  ['A', 'B'].forEach(function (sc) {
    var out = [1, 2, 3, 4, 5].map(function (t) { var nid = p[0] + '_' + sc + t; A[nid] = lineAt(A[p[0]], sc, t); return B.guardRun(nid, { hit: 4.1 * (1 + 0.125 * (t - 1)) }).toFixed(2) + '/' + (0.588 * 4.1 * (1 + 0.125 * (t - 1))).toFixed(2); });
    console.log(p[1] + ' ' + sc + ' (got/target by Tier): ' + out.join('  '));
  });
});
