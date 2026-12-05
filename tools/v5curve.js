/* v5 damage curve solver (2026-12-05): finds the numbers for the Tier 3 and Tier 5 General Gear lines so that each class's kit
   (gear lines at that Tier, the Tier 1 combo piece and the passive kept) scores CURVE[T] x its Tier 1 kit in the v5 damage test.
   Each line is solved alone for its share of the gap, then the whole kit is checked. Run: node v5curve.js [N] */
'use strict';
process.env.DV = process.env.DV || '0.55';
var B = require('./v5bench.js'), A = B.A, N = +(process.argv[2] || 800);
var CURVE = { 1: 1.0, 2: 1.2, 3: 1.35, 4: 1.45, 5: 1.5 };
/* line shapes (v4.7 shapes; 'k' is the number solved) */
var LINES = {
  Rogue: { dagger: ['iron_dagger', function (t, k) { return { c: 'lte3', dv: 1, d: k, r: 2 }; }], shiv: ['iron_shiv', function (t, k) { return { c: 'lte2', d: 1, nx: k, nxR: 1 }; }] },
  Warrior: { sword: ['iron_sword', function (t, k) { return { c: t === 5 ? 'any' : 'lte5', dv: 1, d: k, r: t === 5 ? 2 : 1 }; }] },
  Archer: { bow: ['oak_bow', function (t, k) { return { c: 'gte5', d: k, r: 2, ranged: 4 }; }], quick: ['quick_shot', function (t, k) { return { c: 'odd', d: k, mv: 2, y: 1, ranged: 4 }; }] },
  Mage: { staff: ['oak_staff', function (t, k) { return { c: 'any', d: k, r: 2, chain: true, ranged: 4 }; }], blast: ['arcane_blast', function (t, k) { return { c: 'eq4', d: k, r: 2, ranged: 4 }; }] },
  Cleric: { tome: ['old_tome', function (t, k) { return { c: 'even', d: k, r: 2, ranged: 3 }; }] },
  Barbarian: { maul: ['iron_maul', function (t, k) { return { c: 'odd', dv: 1, d: k, r: 3 }; }], bash: ['bash', function (t, k) { return { c: 'even', d: k, r: 2, e: 2 }; }] }
};
A.fleet_boots = { n: 'Fleet Boots', c: 'any', mv: 3, y: 1 };
function kitAt(cls, tier, picks) {      // picks: { line: k }
  var ids = B.KIT[cls].map(function (id) { return id === 'dashing_shoes' && tier >= 3 ? 'fleet_boots' : id; });
  Object.keys(picks).forEach(function (ln) { var base = LINES[cls][ln][0], nid = base + '_t' + tier + '_' + picks[ln]; A[nid] = Object.assign({ n: nid }, LINES[cls][ln][1](tier, picks[ln])); ids[ids.indexOf(base)] = nid; });
  return B.run(ids, cls, { n: N }).score;
}
var out = {};
Object.keys(LINES).forEach(function (cls) {
  var k1 = B.run(B.KIT[cls], cls, { n: N }).score, lines = Object.keys(LINES[cls]); out[cls] = { t1: k1 };
  [3, 5].forEach(function (t) {
    var target = CURVE[t] * k1, shoes = kitAt(cls, t, {}), picks = {}, LO = { dagger: 1, shiv: 3, sword: 0, bow: 4, quick: 2, staff: 2, blast: 4, tome: 2, maul: 0, bash: 6 };
    lines.forEach(function (ln) { picks[ln] = t === 5 && out[cls].t3 ? out[cls].t3.picks[ln] : LO[ln]; });      // Tier 5 starts from Tier 3
    var cur = kitAt(cls, t, picks), guard = 0;
    while (cur < target - 0.5 && guard++ < 30) {          // raise the line that gains most per +1, until the target is reached
      var bestLn = null, bestS = -1e9;
      lines.forEach(function (ln) { var p = Object.assign({}, picks); p[ln]++; var sc = kitAt(cls, t, p); if (sc > bestS) { bestS = sc; bestLn = ln; } });
      if (bestS - cur < 0.05 && Math.abs(bestS - target) > Math.abs(cur - target)) break;
      if (Math.abs(bestS - target) > Math.abs(cur - target)) break;
      picks[bestLn]++; cur = bestS;
    }
    var got = kitAt(cls, t, picks);
    out[cls]['t' + t] = { target: +target.toFixed(1), got: +got.toFixed(1), shoesOnly: +shoes.toFixed(1), picks: picks };
    console.log(cls.padEnd(10), 'T' + t, 'target', target.toFixed(1), 'got', got.toFixed(1), '(Fleet Boots alone', shoes.toFixed(1) + ')', JSON.stringify(picks));
  });
});
require('fs').writeFileSync('/tmp/v5curve.json', JSON.stringify(out, null, 1));
