/* v5 theme actions that replace Tier 0-3 boss drops (Drop mapping tab, user marks 2026-12-08): solve each action's N on the
   v5 drop curve (same yardstick as v5drops.js: (T - 1) / 2 of the average best Tier 3 upgrade, best three classes; defense
   0.588 x the Tier's hit). The colour bonus is fixed per Tier (+1 / +2 / +3 at Tiers 2.5 / 3.5 / 4.5) and the base N is solved.
   Run: node v5newdrops.js [N] [id,id,...]  */
'use strict';
var B = require('./v5bench.js'), A = B.A, NR = +(process.argv[2] || 400), only = process.argv[3] ? process.argv[3].split(',') : null;
B.set('DIE_VALUE', 0.55);
/* k: the fields N sets, each [field, multiplier]; lo / hi: the N range searched */
var D = {
  rooted_strike: { t: 2.5, n: 'Rooted Strike', c: 'gte5', r: 1, k: [['d', 1], ['still', 1]], lo: 1, hi: 5, text: 'Deal N(+R); +N if you haven\'t moved this round.' },
  needle: { t: 2.5, n: 'Needle', c: 'eq1', r: 1, k: [['d', 1], ['movedB', 1]], lo: 1, hi: 5, text: 'Deal N(+R), plus N more if you moved this round.' },
  quick_draw: { t: 2.5, n: 'Quick Draw', c: 'any', r: 1, draw: 1, k: [['d', 1]], lo: 1, hi: 5, text: 'Deal N(+R). Draw a die.' },
  prism_cascade: { t: 2.5, n: 'Prism Cascade', c: 'straight3', r: 1, ranged: 4, k: [['perDie', 1]], lo: 1, hi: 5, text: 'Deal N(+R) for each die in the straight.' },
  pinning_shot: { t: 2.5, n: 'Pinning Shot', c: 'eq5', r: 1, ranged: 4, k: [['d', 1]], lo: 2, hi: 7, text: 'Deal N(+R). The boss is Slowed (not counted in the test).' },
  flurry_blade: { t: 2.5, n: 'Flurry Blade', c: 'any', r: 1, chain: true, k: [['d', 1]], lo: 1, hi: 4, text: 'Chain. Deal N(+R).' },
  bone_pile: { t: 2.5, n: 'Bone Pile', c: 'any', r: 1, perDisc: 1, discCap: 10, k: [['d', 1]], lo: 0, hi: 4, text: 'Deal N(+R), +1 per die in your discard (up to 10).' },
  volley: { t: 3.5, n: 'Volley', c: 'odd', r: 2, ranged: 4, k: [['d', 1]], lo: 2, hi: 8, text: 'Deal N(+2R). Only from 3 hexes or more.' },
  hunters_mark: { t: 3.5, n: "Hunter's Mark", c: 'eq6', r: 2, ranged: 4, markHex: true, k: [['d', 1]], lo: 2, hi: 9, text: 'Deal N(+2R). This round, your attacks deal +1 per hex past 2.' },
  reckless_charge: { t: 3.5, n: 'Reckless Charge', c: 'diff3', r: 2, mvDiff: true, mvFirst: true, k: [['d', 1]], lo: 1, hi: 7, text: 'Pay with two dice: move up to the difference in hexes, then deal N(+2R).' },
  ember_blade_v5: { t: 3.5, n: 'Ember Blade (v5)', c: 'gte5', r: 2, k: [['d', 1], ['movedB', 1]], lo: 1, hi: 6, text: 'Deal N(+2R), plus N more if you moved this round.' },
  shared_strength: { t: 3.5, n: 'Shared Strength', c: 'even', r: 2, ranged: 4, k: [['d', 1]], lo: 1, hi: 7, text: "An ally's next attack this round deals +N(+2R) (scored as your own hit)." },
  splitting_maul: { t: 3.5, n: 'Splitting Maul', c: 'diff5', r: 2, k: [['d', 1]], lo: 4, hi: 16, text: 'Pay with a 1 and a 6: deal N(+2R) to the boss (adds not counted).' },
  unbridled: { t: 3.5, n: 'Unbridled', c: 'any', r: 2, k: [['dump', 1]], lo: 1, hi: 6, text: 'Spend all your remaining Energy: deal N per Energy (+2R).' },
  wind_up_hammer: { t: 4.5, n: 'Wind-Up Hammer', c: 'cd_9', k: [['d', 1]], lo: 6, hi: 22, text: '[9!] Deal N.' },
  charged_lance: { t: 4.5, n: 'Charged Lance', c: 'cd_5', r: 3, k: [['d', 1]], lo: 2, hi: 10, text: 'Store ([5+]). Deal N(+3R).' },
  snake_eyes: { t: 4.5, n: 'Snake Eyes', c: 'doubles2', r: 3, mv: 2, k: [['d', 1]], lo: 4, hi: 16, text: 'Deal N(+3R), then move up to 2.' },
  arcane_ladder: { t: 4.5, n: 'Arcane Ladder', c: 'straight4', r: 3, ranged: 4, k: [['d', 1]], lo: 6, hi: 30, text: 'Deal N(+3R).' },
  bloodied_cleave: { t: 4.5, n: 'Bloodied Cleave', c: 'odd', r: 3, k: [['d', 1.35]], lo: 2, hi: 9, text: 'Deal N(+3R); +N while you are at half Health or lower (35% of attacks assumed).' },
  prism_edge: { t: 4.5, n: 'Prism Edge', c: 'any', k: [['d', 1], ['perColor', 1]], lo: 1, hi: 6, text: 'Deal N, +N for each colour among the dice you spent this round.' },
  called_shot: { t: 4.5, n: 'Called Shot', c: 'any', k: [['callN', 1]], lo: 1, hi: 8, text: 'This round, your attacks paid with a die of the same number as the cost die deal +N.' },
  // Tier 4 bosses (Tier 5.5 drops; mapping 2026-12-09)
  shadow_pair: { t: 5.5, n: 'Shadow Pair', c: 'doubles', r: 4, rearMul: 2, k: [['d', 1]], lo: 4, hi: 16, text: "Deal N(+4R); double from the boss's rear (30% of attacks assumed)." },
  arcane_surge: { t: 5.5, n: 'Arcane Surge', c: 'sum15', r: 4, ranged: 4, k: [['d', 1]], lo: 6, hi: 30, text: 'Pay with any 3 or 4 dice summing 15+: deal N(+4R).' },
  earthsplitter: { t: 5.5, n: 'Earthsplitter', c: 'diff3', r: 4, k: [['dump', 1]], lo: 2, hi: 10, text: 'Spend all your remaining Energy: deal N per Energy (+4R) to every enemy within 1 (one enemy counted).' },
  long_draw: { t: 5.5, n: 'Long Draw', c: 'eq6', r: 4, ranged: 5, k: [['d', 1], ['perHex', 1]], lo: 2, hi: 12, text: 'Deal N(+4R), plus N per hex past 2.' },
  backstab: { t: 5.5, n: 'Backstab', c: 'lte3', r: 4, rearMul: 3, k: [['d', 1]], lo: 2, hi: 12, text: "Deal N(+4R); triple from the boss's rear (30% of attacks assumed)." },
  sweeping_arc: { t: 5.5, n: 'Sweeping Arc', c: 'gte4', r: 4, k: [['d', 1]], lo: 3, hi: 14, text: 'Deal N(+4R) to every enemy within 1 (one enemy counted).' },
  low_blow: { t: 5.5, n: 'Low Blow', c: 'lte2', r: 4, e: 0, k: [['d', 1]], lo: 2, hi: 12, text: 'Deal N(+4R). Your next action this round costs 1 less Energy (scored as costing 0 Energy).' },
  flicker_knife: { t: 5.5, n: 'Flicker Knife', c: 'eq1', r: 4, e: 0, k: [['d', 1]], lo: 1, hi: 10, text: 'Deal N(+4R). Costs 0 Energy.' },
  miasma_step: { t: 5.5, n: 'Miasma Step (kept)', c: 'gte5', mv: 2, nxR: 4, k: [['nx', 1]], lo: 2, hi: 12, text: 'Move up to 2. Your next attack this round deals +N(+4R).' },
  gorgon_sling: { t: 5.5, n: 'Gorgon Sling (kept)', c: 'gte5', r: 4, ranged: 4, k: [['d', 1.3]], lo: 2, hi: 12, text: "Deal N(+4R), +N from the boss's flank (30% of attacks assumed)." },
  rally_banner: { t: 5.5, n: 'Rally Banner', c: 'gte4', r: 4, ranged: 4, k: [['d', 1]], lo: 3, hi: 14, text: 'Allies next to you deal +N(+4R) on their next attack this round (scored as one ally attack, as your own hit).' }
};
var DEF = {
  bulwark_stance: { t: 2.5, n: 'Bulwark Stance', c: 'gte4', arDv: 1, b: 1, k: [['arAdd', 1]], lo: -4, hi: 0, text: 'Gain [?]+N(+B) Armor (N may be negative).' },
  second_wind: { t: 2.5, n: 'Second Wind', c: 'diff3', hlPerDiff: 1, b: 1, dtimes: 1.8, k: [['hlPerDiff', 0.5]], lo: 1, hi: 4, text: 'Heal self N/2 per point of difference (+B). Linger (x1.8). N/2 means half a point per point.' },
  lockstep: { t: 2.5, n: 'Lockstep', c: 'pair11', b: 1, k: [['ar', 1]], lo: 1, hi: 8, text: 'You and every adjacent ally gain N(+B) Armor (only your own counted).' },
  sanctuary: { t: 3.5, n: 'Sanctuary', c: 'even', b: 1, dtimes: 0.9, k: [['hl', 1]], lo: 1, hi: 8, text: 'Linger. Heal N(+B) to every ally next to you (x1.8 Linger x 0.5 an ally is next to you).' },
  blast_shield: { t: 5.5, n: 'Blast Shield (kept)', c: 'gte3', b: 1, k: [['ar', 1]], lo: 2, hi: 8, text: "Gain N(+B) Armor. You can't be Staggered." },
  umbral_veil: { t: 5.5, n: 'Umbral Veil (kept)', c: 'gte4', b: 1, k: [['ar', 1]], lo: 2, hi: 8, text: 'Store. Gain N(+B) Armor (your own only; allies and the soak half not counted).' },
  sequence_ward: { t: 5.5, n: 'Sequence Ward', c: 'straight3', b: 1, k: [['arPerDie', 1]], lo: 1, hi: 4, text: 'Gain N(+B) Armor for each die in the straight.' },
  last_stand_half: { t: 5.5, n: 'Last Stand (half damage)', c: 'set13', halfDmg: true, k: [['b', 0]], lo: 0, hi: 0, text: 'Double your Health this round, halve it at the end (= half damage this round).' },
  last_stand: { t: 5.5, n: 'Last Stand', c: 'set13', b: 1, k: [['ar', 1]], lo: 2, hi: 12, text: 'Pay with three dice summing 13+: gain N(+B) Armor and Taunt.' },
  bulwark_stance_2: { t: 5.5, n: 'Bulwark Stance (upgrade)', c: 'gte4', arDv: 1, b: 1, k: [['arAdd', 1]], lo: -2, hi: 3, text: 'Gain [?]+N(+B) Armor (the [?] step of the line).' },
  anchor_stance: { t: 3.5, n: 'Anchor Stance', c: 'even', b: 1, k: [['ar', 1]], lo: 1, hi: 8, text: "Gain N(+B) Armor. You can't be moved this round." }
};
function setN(d, N) { d.k.forEach(function (kv) { d[kv[0]] = N * kv[1]; }); }
var CL = Object.keys(B.KIT), CO = { n: NR, active: false };
function kit(cls, swap) { return B.KIT[cls].map(function (id) { return swap && swap[id] ? swap[id] : id; }); }
var base = {}, upT3 = {};
CL.forEach(function (c) {
  base[c] = B.run(kit(c), c, CO).score; upT3[c] = 0;
  B.KIT[c].forEach(function (id) { if (!B.GEAR[3][id]) return; var nid = id + '_t3'; A[nid] = B.GEAR[3][id]; var sw = {}; sw[id] = nid; upT3[c] = Math.max(upT3[c], B.run(kit(c, sw), c, CO).score - base[c]); });
});
var UP = CL.reduce(function (t, c) { return t + upT3[c]; }, 0) / CL.length;
console.log('Average best single Tier 3 upgrade: +' + UP.toFixed(1) + ' (N ' + NR + ')\n');
function ratio(id, d) {
  var rs = {}; A['nd_' + id] = d;
  CL.forEach(function (c) { var best = 0; B.KIT[c].forEach(function (x) { var sw = {}; sw[x] = 'nd_' + id; best = Math.max(best, B.run(kit(c, sw), c, CO).score - base[c]); }); rs[c] = best / (UP * (d.t - 1) / 2); });
  var srt = CL.slice().sort(function (x, y) { return rs[y] - rs[x]; });
  return { top: (rs[srt[0]] + rs[srt[1]] + rs[srt[2]]) / 3, rs: rs, srt: srt };
}
var OUT = [];
if (process.env.FIX) {      // fixed variants: FIX='[{"t":2.5,"n":"x","c":"any","d":2,"def":false}, ...]'
  JSON.parse(process.env.FIX).forEach(function (d, i) {
    if (d.def) { var hit = 4.1 * (1 + (d.t - 1) * 0.125); A['fx_' + i] = d; console.log((d.label || d.n).padEnd(40) + ' x' + (B.guardRun('fx_' + i, { hit: hit }) / (0.588 * hit)).toFixed(2)); }
    else { var r = ratio('fx' + i, d); console.log((d.label || d.n).padEnd(40) + ' ' + r.top.toFixed(2) + '   ' + r.srt.slice(0, 3).map(function (c) { return c.slice(0, 4) + ' ' + r.rs[c].toFixed(2); }).join('  ')); }
  });
  process.exit(0);
}
Object.keys(D).filter(function (id) { return !only || only.indexOf(id) >= 0; }).forEach(function (id) {
  var d = D[id];
  setN(d, d.lo); var rlo = ratio(id, d).top; setN(d, d.hi); var rhi = ratio(id, d).top;
  var guess = Math.round(d.lo + (1 - rlo) * (d.hi - d.lo) / Math.max(1e-6, rhi - rlo)); guess = Math.max(d.lo, Math.min(d.hi, guess));
  var tried = {}, best = null;
  [guess - 1, guess, guess + 1].forEach(function (N) { if (N < d.lo || N > d.hi) return; setN(d, N); var r = ratio(id, d); tried[N] = r.top; if (!best || Math.abs(r.top - 1) < Math.abs(best.r.top - 1)) best = { N: N, r: r }; });
  var line = d.n.padEnd(18) + ' T' + d.t + '  N = ' + String(best.N).padStart(2) + '  ratio ' + best.r.top.toFixed(2) + '   (' + Object.keys(tried).map(function (n) { return n + ': ' + tried[n].toFixed(2); }).join(', ') + ')   ' + best.r.srt.slice(0, 3).map(function (c) { return c.slice(0, 4) + ' ' + best.r.rs[c].toFixed(2); }).join('  ');
  console.log(line); OUT.push({ id: id, n: d.n, t: d.t, N: best.N, ratio: +best.r.top.toFixed(2), top: best.r.srt.slice(0, 3), text: d.text });
});
console.log('\nDefensive: Armor or healing a round (target 0.588 x the Tier hit)');
Object.keys(DEF).filter(function (id) { return !only || only.indexOf(id) >= 0; }).forEach(function (id) {
  var d = DEF[id], hit = 4.1 * (1 + (d.t - 1) * 0.125), tg = 0.588 * hit, best = null, row = [];
  for (var N = d.lo; N <= d.hi; N++) { setN(d, N); A['nd_' + id] = d; var v = B.guardRun('nd_' + id, { hit: hit }); row.push(N + ': ' + (v / tg).toFixed(2)); if (!best || Math.abs(v / tg - 1) < Math.abs(best.x - 1)) best = { N: N, x: v / tg }; }
  console.log(d.n.padEnd(18) + ' T' + d.t + '  N = ' + String(best.N).padStart(2) + '  x' + best.x.toFixed(2) + '   (' + row.join(', ') + ')');
  OUT.push({ id: id, n: d.n, t: d.t, N: best.N, ratio: +best.x.toFixed(2), def: true, text: d.text });
});
require('fs').writeFileSync(process.env.OUTF || '/tmp/newdrops.json', JSON.stringify({ UP: UP, out: OUT }, null, 1));
