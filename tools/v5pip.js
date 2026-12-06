/* v5 Smith pip test (2026-12-05, user rule): General Gear only at Tiers 1 / 3 / 5 (1.0 / 1.25 / 1.5x the Tier 1 kit);
   a Smith upgrade = +1 colour bonus of the player's choice. Tested as +1 of the colour the action already uses
   (+R attacks, +nxR Shiv, +B Shield / Healing Light, +Y Shoes); Quick Shot has no bonus, so it is tested as +R.
   Kits as the curve check: gear + combo piece + passive, actives off. Run: node v5pip.js [N] */
'use strict';
process.env.DV = process.env.DV || '0.55';
var B = require('./v5bench.js'), A = B.A, N = +(process.argv[2] || 1500), CO = { n: N, active: false };
var BASES = { Rogue: ['iron_dagger', 'iron_shiv', 'dashing_shoes'], Warrior: ['iron_sword', 'dashing_shoes'], Archer: ['oak_bow', 'quick_shot', 'dashing_shoes'],
  Mage: ['oak_staff', 'arcane_blast', 'dashing_shoes'], Cleric: ['old_tome', 'dashing_shoes'], Barbarian: ['iron_maul', 'bash', 'dashing_shoes'] };
function pip(a) { var b = Object.assign({}, a); if (b.nx) b.nxR = (b.nxR || 0) + 1; else if (b.mv && b.d == null) b.y = (b.y || 0) + 1; else if (b.ar || b.hl) b.b = (b.b || 0) + 1; else b.r = (b.r || 0) + 1; return b; }
function kit(cls, tier, only) {
  var ids = B.kitIds(cls, tier);
  if (only) only.forEach(function (base) { var i = B.KIT[cls].indexOf(base), nid = ids[i] + '_pip'; A[nid] = pip(A[ids[i]]); ids[i] = nid; });
  return B.run(ids, cls, CO).score;
}
var out = [];
Object.keys(BASES).filter(function (c) { return !process.env.CLS || c === process.env.CLS; }).forEach(function (c) {
  var k1 = kit(c, 1), row = { c: c, k1: k1, t: {} };
  [1, 3, 5].forEach(function (t) {
    var k = t === 1 ? k1 : kit(c, t), att = BASES[c].filter(function (x) { return x !== 'dashing_shoes'; }), all = kit(c, t, att), one = {};
    BASES[c].forEach(function (b) { one[b] = kit(c, t, [b]) - k; });
    row.t[t] = { k: k / k1, all: all / k1, one: one };
  });
  out.push(row);
  var s = c.padEnd(10) + ' T1 ' + k1.toFixed(1);
  [1, 3, 5].forEach(function (t) { s += '  | T' + t + ' ' + row.t[t].k.toFixed(2) + 'x, attacks pipped ' + row.t[t].all.toFixed(2) + 'x'; });
  console.log(s);
  [1, 3, 5].forEach(function (t) { console.log('    T' + t + ' one pip: ' + BASES[c].map(function (b) { return A[b].n.replace('Iron ', '').replace('Oak ', '') + ' +' + row.t[t].one[b].toFixed(1); }).join(', ')); });
});
// defense: Shield / Healing Light with one +B pip (hit scaled by the curve)
var HIT = 4.1, T = { 1: 1, 3: 1.25, 5: 1.5 };
[1, 3, 5].forEach(function (t) {
  var hit = HIT * T[t], line = 'Defense T' + t + ' (hit ' + hit.toFixed(2) + '):';
  ['iron_shield', 'healing_light'].forEach(function (id) {
    var src = t === 1 ? A[id] : B.GEAR[t][id], k = id + '_d' + t; A[k] = src; A[k + 'p'] = pip(src);
    line += '  ' + src.n + ' ' + B.guardRun(k, { hit: hit }).toFixed(2) + ' -> ' + B.guardRun(k + 'p', { hit: hit }).toFixed(2);
  });
  console.log(line);
});
