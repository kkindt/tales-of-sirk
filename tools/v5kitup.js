/* Tier 3 / Tier 5 kits with their class combo piece upgraded to the Specialty Shop's Tier 3 / Tier 5 version (built numbers,
   2026-12-14), in the solo damage test (5 rounds, v5bench). Bracing Roar and Twin Prayer add Armor / healing the test can't
   score, so their rows show the damage kit only.   node v5kitup.js [n]   (2026-12-15) */
'use strict';
var B = require('./v5bench.js'), A = B.A, n = +(process.argv[2] || 1500);
var PIECE = {
  Rogue: ['twin_fangs', { 3: { c: 'doubles', mv: 2, mvFirst: true, d: 3, r: 1 }, 5: { c: 'doubles', mv: 3, mvFirst: true, d: 4, r: 2 } }],
  Warrior: ['bracing_roar', { 3: { c: 'pair7', arPer: 3, b: 1 }, 5: { c: 'pair7', arPer: 4, b: 2 } }],
  Archer: ['disengage', { 3: { c: 'even', mv: 3, nxRanged: 4, away: true }, 5: { c: 'even', mv: 3, nxRanged: 6, away: true } }],
  Mage: ['prism_shard', { 3: { c: 'straight2', d: 4, r: 1, draw: 1, ranged: 4 }, 5: { c: 'straight2', d: 4, r: 2, draw: 1, ranged: 4 } }],
  Cleric: ['twin_prayer', { 3: { c: 'evenpair', hl: 4, hlAlly: 3, b: 1 }, 5: { c: 'evenpair', hl: 5, hlAlly: 4, b: 2 } }],
  Barbarian: ['wild_swing', { 3: { c: 'diff3', d: 4, perDiff: 1, r: 1 }, 5: { c: 'diff3', d: 1, perDiff: 2, r: 2 } }]
};
console.log('class      tier  kit (T1 piece)  kit (upgraded piece)  change   piece alone in the kit (T1 -> upgraded)');
Object.keys(PIECE).forEach(function (c) {
  [3, 5].forEach(function (t) {
    var kit = B.kitIds(c, t), p = PIECE[c][0], nid = p + '_u' + t; A[nid] = Object.assign({ n: A[p].n || p }, PIECE[c][1][t]);
    var up = kit.map(function (id) { return id === p ? nid : id; });
    var s0 = B.run(kit, c, { n: n }).score, s1 = B.run(up, c, { n: n }).score;
    var w0 = s0 - B.run(kit.filter(function (x) { return x !== p; }), c, { n: n }).score, w1 = s1 - B.run(up.filter(function (x) { return x !== nid; }), c, { n: n }).score;
    console.log((c + '          ').slice(0, 10) + ' T' + t + '    ' + s0.toFixed(1).padStart(8) + '        ' + s1.toFixed(1).padStart(8) + '        ' + ((s1 - s0 >= 0 ? '+' : '') + (s1 - s0).toFixed(1)).padStart(6) + '    ' + w0.toFixed(1) + ' -> ' + w1.toFixed(1));
  });
});
