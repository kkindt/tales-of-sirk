// Heal and Armor actions a v5 player can get: Tier, cost, effect, how often a 4-die hand can pay, typical output per use.
'use strict';
process.env.V5 = '1'; var path = require('path'), R = '/home/claude/tales-of-sirk';
global.window = global; global.document = { getElementById: function () { return {}; }, addEventListener: function () {} }; global.localStorage = { getItem: function () { return null; }, setItem: function () {} };
['data.js', 'bench.js', 'v5data.js'].forEach(function (f) { require(path.join(R, f)); });
var S = global.SIRK, A = S.actions, src = {};
function add(id, s) { if (!A[id]) return; (src[id] = src[id] || []).indexOf(s) < 0 && src[id].push(s); }
Object.keys(S.classes).forEach(function (c) { [1, 3, 5].forEach(function (t) { S.v5kit(c, t).forEach(function (id) { add(id, 'Tier ' + t + ' kit'); }); }); });
S.bosses.forEach(function (b) { (b.drops || []).forEach(function (id) { add(id, 'drop: ' + b.n); }); });
(S.v5relics || []).forEach(function (id) { add(id, 'Relic pool'); });
Object.keys(A).forEach(function (id) { var a = A[id]; if (a.shop) add(id, 'Specialty Shop'); if (a.cap && a.v5cap) add(id, 'Capstone'); if (a.type === 'Cons' && !a.gone && /Healing Potion|Remedy|Curio/i.test((a.n || '') + (a.kind || ''))) add(id, 'Consumable'); });
Object.keys(S.v5classDrops || {}).forEach(function (c) { add(S.v5classDrops[c], 'class drop'); });
Object.keys(A).forEach(function (id) { var a = A[id]; if (!src[id] && (a.tier === 3 || a.tier === 5) && !a.gone && !a.cap && a.type !== 'Cons' && !a.shop) add(id, 'General Store'); });
// dice: pool RRRRR YYYYY BBBBB, d6 values
function hand(r) { var h = []; for (var i = 0; i < 4; i++) h.push({ v: 1 + Math.floor(r() * 6), c: 'RYB'[Math.floor(r() * 3)] }); return h; }
var COMBO_N = { doubles: 2, pair7: 2, evenpair: 2, evendoubles: 2, straight2: 2, diff3: 2, triples: 3, straight3: 3, doubles2: 2, straight4: 4, diff5: 2, sum15: 3, set13: 3 };
function single(k, v) { if (k === 'any') return true; if (k === 'even') return v % 2 === 0; if (k === 'odd') return v % 2 === 1; if (k[0] === 'eq') return v === k[1]; if (k[0] === 'lte') return v <= k[1]; if (k[0] === 'gte') return v >= k[1]; return false; }
function combo(k, d) { var v = d.map(function (x) { return x.v; }).sort(function (a, b) { return a - b; });
  if (k === 'doubles') return v[0] === v[1]; if (k === 'pair7') return v[0] + v[1] === 7; if (k === 'evenpair') return v[0] % 2 === 0 && v[1] % 2 === 0; if (k === 'evendoubles') return v[0] === v[1] && v[0] % 2 === 0; if (k === 'straight2') return v[1] - v[0] === 1; if (k === 'diff3') return v[1] - v[0] >= 3;
  if (k === 'triples') return v[0] === v[2]; if (k === 'straight3') return v[1] === v[0] + 1 && v[2] === v[1] + 1; if (k === 'sum15') return v.reduce(function (t, x) { return t + x; }, 0) >= 15; if (k === 'set13') return v.reduce(function (t, x) { return t + x; }, 0) >= 13; return false; }
function subsets(h, n) { var out = []; (function go(s, i) { if (s.length === n) { out.push(s.map(function (j) { return h[j]; })); return; } for (var j = i; j < h.length; j++) go(s.concat(j), j + 1); })([], 0); return out; }
function outOf(a, d) {      // output of one use paid with dice d (heal + Armor), from the common fx fields
  var fx = a.fx || {}, blue = d.some(function (x) { return x.c === 'B'; }), v = d[0].v, o = 0;
  if (fx.ar) o += fx.ar; if (fx.hl) o += fx.hl; if (fx.hlv) o += v; if (fx.hlSelf) o += fx.hlSelf; if (fx.hlAlly) o += fx.hlAlly; if (fx.arDv) o += fx.arDv * v;
  if (fx.arPer) o += fx.arPer * 2; if (fx.ars) o += fx.ars * d.length; if (fx.hlDisc) o += fx.hlDisc * Math.min(fx.hlDiscN || 99, 3);
  if (fx.hbN) o += 2 * fx.hbN;      // Holy Burst: the heal on one hero (blue below); its damage pulse is in the note
  if (fx.arHalfV) o += Math.ceil(v / 2) - (fx.ar || 0);
  if (fx.arV) o += v - (fx.ar || 0);      // Bulwark Stance: half [?] instead of the base
  if (fx.ifv && v === fx.ifv.v && fx.ifv.ar) o += fx.ifv.ar - (fx.ar || 0);
  if (fx.arDiscard) o += fx.arDiscard[1] * 0.5;      // about half the rounds with 4+ dice in the discard
  if (fx.arPerDiscard) o += Math.min(fx.arPerDiscard[1], fx.arPerDiscard[0] * 3);      // assume 3 dice in the discard
  if (fx.sp === 'secondwind' && d[1]) o += Math.floor(Math.abs(d[0].v - d[1].v) / 2);
  if (fx.sp === 'sanctuary') o += fx.hlA;      // one ally next to you
  if (fx.aar) o += fx.aar; if (fx.allyArSame) o += (fx.ar || 0) + (blue && fx.b ? fx.b : 0); if (fx.allyAr) o += fx.allyAr;      // one ally next to you
  if (fx.self && fx.selfFirst) o -= fx.self; if (fx.omniB && blue) o += fx.omniB;
  if (fx.sp === 'stoneform') o += fx.ars * 2 + (blue && fx.b ? (fx.bOnce ? fx.b : fx.b * 3) : 0);      // Stoneform: about 3 Energy (Armor per Energy; +B once)
  if (blue && fx.b && fx.sp !== 'stoneform') o += fx.b * ((fx.hlSelf && fx.hlAlly) || fx.bPer ? 2 : 1); if (blue && fx.arB) o += fx.arB;
  if (fx.linger) o *= 2;      // Linger: resolves again next round
  return o;
}
var rng = (function (s) { return function () { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; }; })(7);
var rows = [];
Object.keys(src).forEach(function (id) {
  var a = A[id], t = (a.t || '') + ' ' + (a.n || '');
  if (/^(bloodied_cleave|pegasian_shoes)$/.test(id) || !/heal|Armor/i.test(a.t || '') || /ignores? Armor|past Armor|through Armor/i.test(a.t || '') && !/gain|heal/i.test(a.t || '')) return;
  var pay = 0, sum = 0, N = 20000, parsable = !!a.c;
  for (var i = 0; i < N && a.c; i++) { var h = hand(rng), best = -1;
    if (COMBO_N[a.c]) subsets(h, COMBO_N[a.c]).forEach(function (d) { if (combo(a.c, d)) best = Math.max(best, outOf(a, d)); });
    else if (a.c[0] === 'cd') best = -1; else h.forEach(function (x) { if (single(a.c, x.v)) best = Math.max(best, outOf(a, [x])); });
    if (best >= 0) { pay++; sum += best; } }
  var cost = a.c ? (COMBO_N[a.c] ? '[' + a.c + ']' : a.c === 'any' ? '[Any]' : a.c === 'even' ? '[Even]' : a.c === 'odd' ? '[Odd]' : a.c[0] === 'lte' ? '[' + a.c[1] + '-]' : a.c[0] === 'gte' ? '[' + a.c[1] + '+]' : a.c[0] === 'eq' ? '[' + a.c[1] + ']' : '[' + a.c[1] + '!]') : 'passive';
  rows.push({ id: id, n: a.n, type: a.type, cls: a.cls || 'any', tier: a.tier, cost: cost, e: a.e == null ? (a.c ? 1 : 0) : a.e, t: a.t, from: src[id].join('; '), pay: a.c && a.c[0] !== 'cd' ? Math.round(100 * pay / N) : null, per: pay && a.c && a.c[0] !== 'cd' ? +(sum / pay).toFixed(1) : null });
});
rows.sort(function (x, y) { return (x.tier || 0) - (y.tier || 0) || x.n.localeCompare(y.n); });
require('fs').writeFileSync('/home/claude/review/healar.json', JSON.stringify(rows, null, 1));
rows.forEach(function (r) { console.log([r.tier, r.n, r.cls, r.type, r.cost, r.e, r.pay == null ? '-' : r.pay + '%', r.per == null ? '-' : r.per, r.from.slice(0, 40), r.t.slice(0, 110)].join(' | ')); });
console.log(rows.length + ' actions');
