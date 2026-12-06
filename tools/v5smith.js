/* v5 Smith test (2026-12-05): what one Smith upgrade on each gear line does to a kit, at Tier 1 (target: Tier 2 = 1.2x the Tier 1 kit)
   and at Tier 3 (target: Tier 4 = 1.45x). Kits: gear + passive, actives off, as the curve check.
   Rules tried: flat (+1 to the action's base number), col1 (+1 to its colour bonus), col2 (+2 to its colour bonus).
   Run: node v5smith.js [N] */
'use strict';
process.env.DV = process.env.DV || '0.55';
var B = require('./v5bench.js'), A = B.A, N = +(process.argv[2] || 1200), CO = { n: N, active: false };
var LINES = { Rogue: ['iron_dagger', 'iron_shiv'], Warrior: ['iron_sword'], Archer: ['oak_bow', 'quick_shot'], Mage: ['oak_staff', 'arcane_blast'], Cleric: ['old_tome'], Barbarian: ['iron_maul', 'bash'] };
function up(a, rule) {
  var b = Object.assign({}, a);
  if (rule === 'flat') { if (b.nx) b.nx += 1; else b.d = (b.d || 0) + 1; }
  if (rule === 'col1' || rule === 'col2') { var k = rule === 'col1' ? 1 : 2; if (b.nx) b.nxR = (b.nxR || 0) + k; else b.r = (b.r || 0) + k; }
  return b;
}
function kit(cls, tier, rule, only) {
  var ids = B.kitIds(cls, tier);
  if (rule) LINES[cls].forEach(function (base) {
    if (only && only !== base) return;
    var i = B.KIT[cls].indexOf(base), src = A[ids[i]], nid = ids[i] + '_' + rule; A[nid] = up(src, rule); ids[i] = nid;
  });
  return B.run(ids, cls, CO).score;
}
var rules = ['flat', 'col1', 'col2'];
console.log('class      T1 kit   upgraded T1 (target 1.20): flat / col1 / col2      upgraded T3 (target 1.45): flat / col1 / col2');
Object.keys(LINES).forEach(function (c) {
  var k1 = kit(c, 1), k3 = kit(c, 3), a = rules.map(function (r) { return (kit(c, 1, r) / k1).toFixed(2); }), b = rules.map(function (r) { return (kit(c, 3, r) / k1).toFixed(2); });
  console.log(c.padEnd(10) + ' ' + k1.toFixed(1).padStart(5) + '    ' + a.join(' / ') + '   (T3 kit ' + (k3 / k1).toFixed(2) + ')    ' + b.join(' / '));
});
