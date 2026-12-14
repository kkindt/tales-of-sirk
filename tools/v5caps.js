/* v5 Capstones (2026-12-14): upgrades of a class's passive or active, one per hero, dropped by Tier 5 bosses (Tier 6.5).
   Measured in the class's Tier 5 kit with its passive and active on: the Capstone's gain against the class's best built
   Tier 5.5 Boss Tier drop added as the fifth action, scaled to Tier 6.5 (x 2.75 / 2.25). 1.00 = on the curve.
   Each variant is a set of passive (P) or active (C) fields; the table prints every variant so N can be picked.
   Run: node v5caps.js [N] [Class,Class]  */
'use strict';
var B = require('./v5bench.js'), A = B.A, N = +(process.argv[2] || 400), only = process.argv[3] ? process.argv[3].split(',') : null;
B.set('DIE_VALUE', 0.55);
var REF = {
  shadow_pair: { n: 'Shadow Pair', c: 'doubles', d: 4, r: 4, rearMul: 2 }, backstab: { n: 'Backstab', c: 'lte3', d: 2, r: 4, rearMul: 3 },
  low_blow: { n: 'Low Blow', c: 'lte2', d: 5, r: 4, e: 0 }, arcane_surge: { n: 'Arcane Surge', c: 'sum15', d: 8, r: 4, ranged: 4 },
  long_draw: { n: 'Long Draw', c: 'eq6', d: 3, r: 4, ranged: 5, perHex: 3 }, sweeping_arc: { n: 'Sweeping Arc', c: 'gte4', d: 4, r: 4 },
  earthsplitter: { n: 'Earthsplitter', c: 'diff3', dump: 4, r: 4 }
};
for (var r in REF) A['ref_' + r] = REF[r];
var ALLY_ATK = 1.5;      // an ally's attacks a round (Provoke's +N helps them too; two-hero party)
function v(o) { return o; }
var CAPS = {
  Barbarian: [
    ["Mountain's Fury (passive)", 'P', [[2, 1], [3, 1], [3, 2], [4, 2], [5, 2], [4, 3]].map(function (x) { return { label: 'first +' + x[0] + ', others +' + x[1], f: { hurtHit: x[0], hurtAll: x[1] } }; })],
    ['Quarry Rage (active)', 'C', [2, 3, 4, 5, 6].map(function (n) { return { label: 'take 2, every attack +' + n, f: { self: 2, allAtk: n } }; })]
  ],
  Archer: [
    ['Summit Sight (active)', 'C', [[3, 3], [4, 4], [5, 4], [5, 5], [6, 6], [8, 6]].map(function (x) { return { label: 'move 3 + next +' + x[0] + ', or stay: next two +' + x[1], f: { mv: 3, nx: x[0], alt: [{ nx2: x[1] }] } }; })],
    ['Eagle Eye (passive)', 'P', [[1, 2], [2, 2], [2, 3], [1, 1], [3, 3]].map(function (x) { return { label: '+' + x[0] + ' per hex past ' + x[1], f: { perHex: x[0], hexFrom: x[1] } }; })]
  ],
  Mage: [
    ['Avalanche Mind (active)', 'C', [{ label: 'Overcharge: +2 Energy', f: { en: 2 } }, { label: '+1 Energy, next action double', f: { en: 1, mult: 2 } }, { label: '+1 Energy, draw 2 dice', f: { en: 1, addRand: 2 } }, { label: '+2 Energy, draw 2 dice', f: { en: 2, addRand: 2 } }, { label: '+1 Energy, draw a die', f: { en: 1, addRand: 1 } }]],
    ['Maelstrom Mind (passive)', 'P', [{ label: 'hold up to 4 (the +-1 not modelled)', f: { keep: 4 } }].concat([3, 4, 5, 6].map(function (n) { return { label: 'hold 2; an attack paid with a held die +' + n, f: { keepNx: 0, keptNx: n } }; })).concat([2, 3, 4].map(function (n) { return { label: 'hold 4; an attack paid with a held die +' + n, f: { keep: 4, keptNx: n } }; }))]
  ],
  Rogue: [
    ['Riptide (passive)', 'P', [[1, 1], [2, 1], [2, 2], [3, 2], [3, 3], [4, 3]].map(function (x) { return { label: 'first two attacks after a move +' + x[0] + ' (+' + x[1] + ' rear)', f: { afterMove: x[0], rear: x[1], apCount: 2 } }; })],
    ['Eclipse Dance (active)', 'C', [0, 3, 4, 5, 6].map(function (n) { return { label: 'reroll, 0 Energy, teleport behind (move 3), next attack +' + n, f: { reroll: true, free: 1, mv: 3, nx: n } }; })]
  ],
  Warrior: [
    ['Provoke (active)', 'C', [1, 2, 3, 4, 5].map(function (n) { return { label: 'every hit on the boss +' + n + ' (ally ' + ALLY_ATK + ' attacks counted)', f: { value: 3 + ALLY_ATK * n, allAtk: n } }; })]
  ],
  Cleric: [
    ['Moonwell (active)', 'C', [6, 8, 10, 12, 14].map(function (n) { return { label: 'Sanctify heals ' + n + ' (team value)', f: { value: n } }; })]
  ]
};
var CO = { n: N };
var out = {};
Object.keys(CAPS).filter(function (c) { return !only || only.indexOf(c) >= 0; }).forEach(function (cls) {
  var k5 = B.kitIds(cls, 5), base = B.run(k5, cls, CO).score, ref = 0, refN = '';
  for (var rr in REF) { var g = B.run(k5.concat(['ref_' + rr]), cls, CO).score - base; if (g > ref) { ref = g; refN = REF[rr].n; } }
  var tgt = ref * 2.75 / 2.25, P0 = B.PASSIVE[cls], C0 = B.ACTIVE[cls];
  console.log(cls + ': Tier 5 kit ' + base.toFixed(1) + ', best Tier 5.5 drop ' + refN + ' +' + ref.toFixed(1) + ', Tier 6.5 target +' + tgt.toFixed(1));
  out[cls] = { base: base, ref: ref, refN: refN, tgt: tgt, caps: [] };
  CAPS[cls].forEach(function (cp) {
    cp[2].forEach(function (vr) {
      var f = {}, src = cp[1] === 'P' ? P0 : C0; for (var x in src) f[x] = src[x]; for (var y in vr.f) f[y] = vr.f[y];
      if (cp[1] === 'P') B.PASSIVE[cls] = f; else B.ACTIVE[cls] = f;
      var g = B.run(k5, cls, CO).score - base;
      B.PASSIVE[cls] = P0; B.ACTIVE[cls] = C0;
      console.log('  ' + cp[0].padEnd(26) + vr.label.padEnd(58) + ' +' + g.toFixed(1).padStart(5) + '  ratio ' + (g / tgt).toFixed(2));
      out[cls].caps.push({ cap: cp[0], label: vr.label, gain: +g.toFixed(2), ratio: +(g / tgt).toFixed(2) });
    });
  });
});
require('fs').writeFileSync(process.env.OUTF || '/tmp/caps.json', JSON.stringify(out, null, 1));
