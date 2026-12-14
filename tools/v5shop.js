/* v5 Specialty Shop items (2026-12-14): solve N for the Tier 3 and Tier 5 versions of the shop's damage and defense actions on the
   v5 drop curve (as v5newdrops.js: (T - 1) / 2 of the average best Tier 3 upgrade, best three classes; defense 0.588 x the Tier
   hit). Utility actions (dice tricks, draws, discards) have no N and aren't measured.  Run: node v5shop.js [N] [id,id]  */
'use strict';
var B = require('./v5bench.js'), A = B.A, NR = +(process.argv[2] || 400), only = process.argv[3] ? process.argv[3].split(',') : null;
B.set('DIE_VALUE', 0.55);
var D = {}, DEF = {};
[3, 5].forEach(function (t) {
  var r = t === 3 ? 2 : 3;
  D['lunge_' + t] = { t: t, n: 'Lunge', c: 'odd', mv: 2, mvFirst: true, r: r, k: [['d', 1]], lo: 1, hi: 12, text: 'Move up to 2, then deal N(+' + r + 'R).' };
  D['momentum_boots_' + t] = { t: t, n: 'Momentum Boots', c: 'any', mv: 3, nxR: r, k: [['nx', 1]], lo: 1, hi: 12, text: 'Move up to 3. Your next attack this round deals +N(+' + r + 'R).' };
  D['flicker_knife_' + t] = { t: t, n: 'Flicker Knife', c: 'eq1', e: 0, r: r, k: [['d', 1]], lo: 1, hi: 12, text: 'Deal N(+' + r + 'R). Costs 0 Energy.' };
  D['echo_brand_' + t] = { t: t, n: 'Echo Brand', c: 'gte4', times: 1.8, r: r, k: [['d', 1]], lo: 1, hi: 10, text: 'Linger. Deal N(+' + r + 'R) (Linger counted as x1.8).' };
  D['triple_threat_' + t] = { t: t, n: 'Triple Threat', c: 'triples', times: 3, r: 0, k: [['d', 1.3]], lo: 1, hi: 10, text: "Deal N three times; each hit from the boss's rear +N (30% from the rear)." };
  DEF['sequence_ward_' + t] = { t: t, n: 'Sequence Ward', c: 'straight3', b: 1, k: [['arPerDie', 1]], lo: 1, hi: 6, text: 'Gain N(+B) Armor for each die in the straight.' };
  DEF['ash_shield_' + t] = { t: t, n: 'Ash Shield', c: 'odd', b: 0, k: [['ar', 1]], lo: 1, hi: 12, text: 'Gain Armor equal to the dice in your discard (up to +N); counted as the cap.' };
});
if (process.env.FIX) { D = {}; DEF = {}; JSON.parse(process.env.FIX).forEach(function (d, i) { d.lo = d.hi = d.N; d.k = [['d', 1]]; d.d = d.N; D['fx' + i] = d; }); }      // fixed variants: FIX='[{"t":3,"n":"x","c":"gte5","N":2,"r":2,"times":1.8}]'
function setN(d, N) { d.k.forEach(function (f) { d[f[0]] = Math.round(N * f[1] * 10) / 10; }); }
var CL = Object.keys(B.KIT), CO = { n: NR, active: false };
function kit(c, sw) { return B.KIT[c].map(function (id) { return sw && sw[id] ? sw[id] : id; }); }
var base = {}, upT3 = {};
CL.forEach(function (c) {
  base[c] = B.run(kit(c), c, CO).score; upT3[c] = 0;
  B.KIT[c].forEach(function (id) { if (!B.GEAR[3][id]) return; var nid = id + '_t3'; A[nid] = B.GEAR[3][id]; var sw = {}; sw[id] = nid; upT3[c] = Math.max(upT3[c], B.run(kit(c, sw), c, CO).score - base[c]); });
});
var UP = CL.reduce(function (t, c) { return t + upT3[c]; }, 0) / CL.length;
console.log('Average best single Tier 3 upgrade: +' + UP.toFixed(1) + ' (N ' + NR + ')\n');
function ratio(id, d) {
  var rs = {}; A['sh_' + id] = d;
  CL.forEach(function (c) { var best = 0; B.KIT[c].forEach(function (x) { var sw = {}; sw[x] = 'sh_' + id; best = Math.max(best, B.run(kit(c, sw), c, CO).score - base[c]); }); rs[c] = best / (UP * (d.t - 1) / 2); });
  var srt = CL.slice().sort(function (x, y) { return rs[y] - rs[x]; });
  return { top: (rs[srt[0]] + rs[srt[1]] + rs[srt[2]]) / 3, srt: srt, rs: rs };
}
var OUT = [];
Object.keys(D).filter(function (id) { return !only || only.indexOf(id) >= 0; }).forEach(function (id) {
  var d = D[id];
  setN(d, d.lo); var rlo = ratio(id, d).top; setN(d, d.hi); var rhi = ratio(id, d).top;
  var guess = Math.round(d.lo + (1 - rlo) * (d.hi - d.lo) / Math.max(1e-6, rhi - rlo)); guess = Math.max(d.lo, Math.min(d.hi, guess));
  var tried = {}, best = null;
  [guess - 1, guess, guess + 1].forEach(function (N) { if (N < d.lo || N > d.hi) return; setN(d, N); var r = ratio(id, d); tried[N] = r.top; if (!best || Math.abs(r.top - 1) < Math.abs(best.r.top - 1)) best = { N: N, r: r }; });
  console.log(d.n.padEnd(16) + ' T' + d.t + '  N = ' + String(best.N).padStart(2) + '  ratio ' + best.r.top.toFixed(2) + '   (' + Object.keys(tried).map(function (n) { return n + ': ' + tried[n].toFixed(2); }).join(', ') + ')   ' + best.r.srt.slice(0, 3).join(' '));
  OUT.push({ id: id, n: d.n, t: d.t, N: best.N, ratio: +best.r.top.toFixed(2) });
});
Object.keys(DEF).filter(function (id) { return !only || only.indexOf(id) >= 0; }).forEach(function (id) {
  var d = DEF[id], hit = 4.1 * (1 + (d.t - 1) * 0.125), tg = 0.588 * hit, best = null, row = [];
  for (var N = d.lo; N <= d.hi; N++) { setN(d, N); A['sh_' + id] = d; var v = B.guardRun('sh_' + id, { hit: hit }); row.push(N + ': ' + (v / tg).toFixed(2)); if (!best || Math.abs(v / tg - 1) < Math.abs(best.x - 1)) best = { N: N, x: v / tg }; }
  console.log(d.n.padEnd(16) + ' T' + d.t + '  N = ' + String(best.N).padStart(2) + '  x' + best.x.toFixed(2) + '   (' + row.join(', ') + ')');
  OUT.push({ id: id, n: d.n, t: d.t, N: best.N, ratio: +best.x.toFixed(2), def: true });
});
require('fs').writeFileSync(process.env.OUTF || '/tmp/shop.json', JSON.stringify({ UP: UP, out: OUT }, null, 1));
