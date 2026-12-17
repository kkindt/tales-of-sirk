/* Fifth-slot test for Trinkets (2026-12-17): both heroes of a pair add the same action or stat block to their four-action kits, and the careful
   bot's win rate is compared with the same pair's plain kits (same seeds). All 15 pairs, each boss of the Tier (env BOSS=id,id), no potions at Tier 3 and 2 at Tier 5 (9.1).
   Run from tools/: node v5trink.js <tier 3|5> <n per pair per boss> <seed> item,item,...   (item = action id, or hpN / arN / intN, joined with +, for a plain Trinket: ar2+hp-4) */
'use strict';
process.env.V5 = '1';
var ARGS = process.argv.slice(2), path = require('path'); process.argv = [process.argv[0], path.join(__dirname, 'cli.js'), 'noop'];
global.window = global;
global.document = { getElementById: function () { return { innerHTML: '', scrollTop: 0, scrollHeight: 0 }; }, addEventListener: function () {} };
global.localStorage = { getItem: function () { return null; }, setItem: function () {} };
['data.js', 'bench.js', 'v5data.js', 'app.js'].forEach(function (f) { require(path.join(__dirname, '..', f)); });
var S = global.SIRK, A = S.actions, B = global.SIRKBENCH, APP = global.SIRKAPP, C = APP.state().C;
var tier = +(ARGS[0] || 3), n = +(ARGS[1] || 10), seed = +(ARGS[2] || 1), items = (ARGS[3] || '').split(',').filter(Boolean);
var CL = ['Rogue', 'Warrior', 'Archer', 'Mage', 'Cleric', 'Barbarian'], HPB = process.env.HPB != null ? +process.env.HPB : tier === 3 ? 10 : 0;
var pot = tier >= 4 ? Object.keys(A).filter(function (id) { return A[id].type === 'Cons' && /Healing Potion/.test(A[id].n) && A[id].tier === tier; })[0] : null;
items.forEach(function (it) { if (A[it]) return; var h = /hp(-?\d+)/.exec(it), a = /ar(\d+)/.exec(it), q = /int(\d+)/.exec(it); if (!h && !a && !q) throw new Error('unknown item ' + it); var eq = {}; if (h) eq.hp = +h[1]; if (a) eq.armor = +a[1]; if (q) eq.int = +q[1]; A[it] = { n: it, type: 'Trinket', cls: 'all', tier: tier, t: it, fx: { eq: eq } }; });
function pc(cls, extra) { var l = S.v5kit(cls, tier).concat(extra ? [extra] : [], pot ? [pot, pot] : []); return { name: cls, cls: cls, bg: cls, inv: l.slice(), load: l, mods: { hp: HPB, power: 0, armor: 0, speed: 0, int: 0 }, pool: 'RRRRRYYYYYBBBBB'.split(''), bought: {} }; }
var bosses = S.bosses.filter(function (b) { return b.tier === tier && (!process.env.BOSS || process.env.BOSS.split(',').indexOf(b.id) >= 0); });
function run(item) {      // both heroes of the pair bring the item; win rate by class over its five pairs
  var w = CL.map(function () { return 0; });
  bosses.forEach(function (b, bi) { for (var i = 0; i < 6; i++) for (var j = i + 1; j < 6; j++) { C.party = [pc(CL[i], item), pc(CL[j], item)]; Math.random = B.rng(seed + bi * 100 + i * 10 + j); var r = APP.bot(b.id, n, false).win; w[i] += r; w[j] += r; } });
  return w.map(function (x) { return x / (5 * bosses.length); });
}
var base = run(null), avg = function (a) { return a.reduce(function (x, y) { return x + y; }, 0) / a.length; };
var pct = function (x) { return (x >= 0 ? '+' : '') + Math.round(x * 100); };
console.log('Tier ' + tier + ' bosses (' + bosses.map(function (b) { return b.id; }).join(', ') + '), n ' + n + ', seed ' + seed + ', Health +' + HPB + '. Base ' + Math.round(avg(base) * 100) + '%: ' + CL.map(function (c, i) { return c + ' ' + Math.round(base[i] * 100); }).join(', '));
items.forEach(function (it) { var r = run(it), d = r.map(function (x, i) { return x - base[i]; }), s = d.slice().sort(function (x, y) { return y - x; });
  console.log((A[it].n || it).padEnd(24) + ' average ' + pct(avg(d)).padStart(4) + '  best three ' + pct((s[0] + s[1] + s[2]) / 3).padStart(4) + '   ' + CL.map(function (c, i) { return c + ' ' + pct(d[i]); }).join(', ')); });
