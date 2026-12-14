/* v5 Specialty Shop combo pieces (2026-12-14): solve N for the Tier 3 / Tier 5 versions of the six class combo pieces, swapped
   into their own class's kit, against the drop curve ((T - 1) / 2 x the average best Tier 3 upgrade).  node v5combo.js [N] */
'use strict';
var B = require('./v5bench.js'), A = B.A, NR = +(process.argv[2] || 400);
B.set('DIE_VALUE', 0.55);
var CL = Object.keys(B.KIT), CO = { n: NR, active: false };
function kit(c, sw) { return B.KIT[c].map(function (id) { return sw && sw[id] ? sw[id] : id; }); }
var base = {}, up = 0;
CL.forEach(function (c) { base[c] = B.run(kit(c), c, CO).score; var u = 0;
  B.KIT[c].forEach(function (id) { if (!B.GEAR[3][id]) return; var nid = id + '_t3'; A[nid] = B.GEAR[3][id]; var sw = {}; sw[id] = nid; u = Math.max(u, B.run(kit(c, sw), c, CO).score - base[c]); }); up += u / CL.length; });
console.log('UP +' + up.toFixed(1));
var P = [
  ['Rogue', 'twin_fangs', 3, function (N) { return { c: 'doubles', mv: 2, mvFirst: true, d: N, r: 1 }; }],
  ['Rogue', 'twin_fangs', 5, function (N) { return { c: 'doubles', mv: 3, mvFirst: true, d: N, r: 2 }; }],
  ['Warrior', 'bracing_roar', 3, function (N) { return { c: 'pair7', arPer: N, b: 1 }; }],
  ['Warrior', 'bracing_roar', 5, function (N) { return { c: 'pair7', arPer: N, b: 2 }; }],
  ['Archer', 'disengage', 3, function (N) { return { c: 'even', mv: 3, nxRanged: N, away: true }; }],
  ['Archer', 'disengage', 5, function (N) { return { c: 'even', mv: 3, nxRanged: N, away: true }; }],
  ['Mage', 'prism_shard', 3, function (N) { return { c: 'straight2', d: N, r: 1, draw: 1, ranged: 4 }; }],
  ['Mage', 'prism_shard', 5, function (N) { return { c: 'straight2', d: N, r: 2, draw: 1, ranged: 4 }; }],
  ['Cleric', 'twin_prayer', 3, function (N) { return { c: 'evenpair', hl: N, hlAlly: N - 1, b: 1 }; }],
  ['Cleric', 'twin_prayer', 5, function (N) { return { c: 'evenpair', hl: N, hlAlly: N - 1, b: 2 }; }],
  ['Barbarian', 'wild_swing', 3, function (N) { return { c: 'diff3', d: N, perDiff: 1, r: 1 }; }],
  ['Barbarian', 'wild_swing', 5, function (N) { return { c: 'diff3', d: N, perDiff: 2, r: 2 }; }]
];
P.forEach(function (p) {
  var tg = up * (p[2] - 1) / 2, row = [], best = null;
  for (var N = 1; N <= 14; N++) { var nid = p[1] + '_x'; A[nid] = p[3](N); A[nid].n = p[1]; var sw = {}; sw[p[1]] = nid;
    var r = (B.run(kit(p[0], sw), p[0], CO).score - base[p[0]]) / tg; row.push(N + ':' + r.toFixed(2));
    if (!best || Math.abs(r - 1) < Math.abs(best.r - 1)) best = { N: N, r: r }; if (r > 1.4) break; }
  console.log(p[1].padEnd(14) + ' T' + p[2] + '  N=' + best.N + '  ' + best.r.toFixed(2) + '   ' + row.join(' '));
});
