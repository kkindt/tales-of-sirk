// v5budget.js: what a party has earned by each point of the campaign, and what the 9.1 gear assumption costs.
// Usage: V5=1 node v5budget.js [--k 2] [--pick] [--boss2] [--cards2] [--cards3] [--store5 N] [--json]
//   --k N   bosses beaten at each Tier before moving on (default 2; the Giant Slime once)
// Per character, averaged over the six classes and over the bosses of each Tier. Gold follows the app:
// every win gives each character one drop rolled from lootPool (Boss Tier drops weighted 2x, 3x at Tier 5,
// everything else a Gold card of its item value), plus a Relic at Tier 5. Boss Tier drops are counted at their
// Gold value, as if traded in; the "kept" column shows how many a character holds if they keep them all.
process.env.V5 = '1';
global.window = global; global.document = { getElementById: function () { return {}; }, addEventListener: function () {} };
global.localStorage = { getItem: function () { return null; }, setItem: function () {} };
['data.js', 'v5data.js'].forEach(function (f) { require(require('path').join(__dirname, '..', f)); });
var S = SIRK, A = S.actions, args = process.argv.slice(2);
function arg(k, d) { var i = args.indexOf('--' + k); return i >= 0 ? +args[i + 1] : d; }
var BOSS2 = args.indexOf('--boss2') >= 0, CARDS2 = args.indexOf('--cards2') >= 0, CARDS3 = args.indexOf('--cards3') >= 0, CARD3 = { 1: 4, 2: 6, 3: 10, 4: 16, 5: 24 };      // --cards3: a Gold card from a Tier N boss is worth 4 / 6 / 10 / 16 / 24 (user idea 12-16)
if (BOSS2) [[1.5, 3], [2.5, 5], [3.5, 8], [4.5, 13], [5.5, 21], [6.5, 34]].forEach(function (r) { S.gold[r[0]] = r[1]; });      // --boss2: Boss Tier drops 3 / 5 / 8 / 13 / 21 / 34 (user idea 12-16)
var ROLL = args.indexOf('--roll') >= 0, K = arg('k', 2), PICK = args.indexOf('--pick') >= 0, JSON_OUT = args.indexOf('--json') >= 0;
var CLS = Object.keys(S.classes);
function goldOf(id) { var a = A[id]; return a.type === 'Cons' ? 0 : (S.gold[a.tier] || 0); }

// ---- one win: expected Gold and Boss Tier drops for one character of class cls ----
function lootPool(cls, b) {      // mirrors app.js lootPool (v5)
  var pool = [];
  b.drops.forEach(function (id) { if (A[id].cap && A[id].cls !== cls) return; for (var w = 0; w < (b.tier >= 5 ? 3 : 2); w++) pool.push({ id: id, boss: true }); });
  if (b.tier >= 1) Object.keys(A).forEach(function (id) { var a = A[id];
    if ((a.cls === cls || a.cls === 'all') && a.type !== 'Cons' && !a.v4only && !a.classDrop && (a.tier === b.tier || a.tier === b.tier + 1)) pool.push({ id: id, gold: CARDS3 ? CARD3[b.tier] : S.v5goldCard && !CARDS2 ? S.v5goldCard[b.tier] : CARDS2 ? S.gold[Math.min(5, b.tier + 1)] : goldOf(id) }); });      // --cards2: every Gold card worth the Tier above the boss, capped at Tier 5
  if (b.tier >= 4 && S.v5classDrops && S.v5classDrops[cls]) pool.push({ id: S.v5classDrops[cls], boss: true });
  return pool;
}
function win(cls, b, first) {
  if (first) return { gold: 0, bossN: 1, bossG: goldOf(b.first) };      // the Slime's first kill: Acid Blast for everyone
  if (ROLL && b.tier >= 1) {      // --roll: loot at the table (user 2026-12-19): 1-2 on a die = a Boss Tier drop your class can use, else a Gold card for the boss's Tier
    var own = b.drops.filter(function (id) { return !(A[id].cap && A[id].cls !== 'all' && A[id].cls !== cls); }), q = own.length ? 1 / 3 : 0;
    var rr = { gold: (1 - q) * S.v5goldCard[b.tier], bossN: q, bossG: q * own.reduce(function (t, id) { return t + goldOf(id); }, 0) / Math.max(1, own.length) };
    if (b.tier >= 5 && S.v5relics) { rr.bossN += 1; rr.bossG += S.v5relics.reduce(function (t, id) { return t + goldOf(id); }, 0) / S.v5relics.length; }
    return rr;
  }
  var pool = lootPool(cls, b), r = { gold: 0, bossN: 0, bossG: 0 };
  pool.forEach(function (p) { if (p.boss) { r.bossN += 1 / pool.length; r.bossG += goldOf(p.id) / pool.length; } else r.gold += p.gold / pool.length; });
  if (b.tier >= 5 && S.v5relics) { r.bossN += 1; r.bossG += S.v5relics.reduce(function (t, id) { return t + goldOf(id); }, 0) / S.v5relics.length; }
  return r;
}
function tierAvg(t) {      // average win at Tier t over its bosses and the six classes
  var bs = S.bosses.filter(function (b) { return b.tier === t; }), o = { gold: 0, bossN: 0, bossG: 0 }, n = 0;
  bs.forEach(function (b) { CLS.forEach(function (c) { var w = win(c, b, false); o.gold += w.gold; o.bossN += w.bossN; o.bossG += w.bossG; n++; }); });
  Object.keys(o).forEach(function (k) { o[k] /= n; }); return o;
}

// ---- the 9.1 gear assumption: what it costs a character to have it at the start of each Tier ----
// Store gear is a random roll from the class's Tier pool (7 cards since the Tier 3 / 5 Charms and Lenses, 2026-12-17; 5 before) (3 of them are kit lines: two gear lines and Fleet Boots);
// an unwanted roll is traded back for its Gold value. Expected net cost to collect the 3 lines:
function storeCost(price, resale, want, poolN) {
  var draws = 0; for (var k = want; k >= 1; k--) draws += poolN / k;      // coupon collector for `want` specific cards
  return { draws: draws, net: draws * price - (draws - want) * resale };
}
/* General Store since 2026-12-17: 3 face-up gear cards, deck = one gear set per hero plus a spare per class, refresh 2 Gold. Net Gold a hero pays to collect the wanted lines, by simulation
   (a bought card is replaced; with no wanted card showing, the party pays a refresh). --heroes N (default 2); --blind: the old random roll. */
function faceUp(t, want, price, heroes) {
  var N = 20000, refreshes = 0; function sh(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), x = a[i]; a[i] = a[j]; a[j] = x; } return a; }
  function draw(d, row) { while (row.length < 3 && d.length) { var j = d.findIndex(function (x) { return row.indexOf(x) < 0; }); row.push(d.splice(j < 0 ? 0 : j, 1)[0]); } }
  // two sets per hero (a spare per class, each hero a different class); line 2 is Fleet Boots at Tier 3 (shared by every set) and the class drop at Tier 5 (not wanted)
  for (var k = 0; k < N; k++) { var d = [], need = {}, left = want * heroes; for (var h = 0; h < heroes; h++) for (var c = 0; c < 3; c++) { var id = t === 3 && c === 2 ? 'boots' : h + ':' + c; d.push(id, id); if (c < want) need[id] = (need[id] || 0) + 1; }
    sh(d); var row = []; draw(d, row);
    while (left > 0) { var j = row.findIndex(function (x) { return need[x] > 0; }); if (j >= 0) { need[row[j]]--; row.splice(j, 1); left--; draw(d, row); } else { refreshes++; d = sh(d.concat(row)); row = []; draw(d, row); } } }
  var r = refreshes / N / heroes; return { draws: want + r, net: want * price + r * S.v5store.refresh };
}
var HEROES = arg('heroes', 2), BLIND = args.indexOf('--blind') >= 0;
function poolN(t) { return Object.keys(A).filter(function (id) { var a = A[id]; return a.tier === t && a.type !== 'Cons' && !a.v4only && !a.shop && (a.cls === 'Rogue' || a.cls === 'all'); }).length; }      // the General Store's random pool for one class (app.js)
var P3 = S.v5store.price[3], P5 = arg('store5', S.v5store.price[5]);      // --store5 N: try another Tier 5 Store price
// --pick: what if the General Store sold the card you choose at its price (3 lines = 3 buys)
var st3 = PICK ? { draws: 3, net: 3 * P3 } : !BLIND ? faceUp(3, 3, P3, HEROES) : storeCost(P3, S.gold[3], 3, poolN(3));
var st5 = PICK ? { draws: 2, net: 2 * P5 } : !BLIND ? faceUp(5, 2, P5, HEROES) : storeCost(P5, S.gold[5], 2, poolN(5));      // the Tier 5 kit keeps Fleet Boots (Tier 3), so 2 Store lines
var pip1 = 4 * S.gold[1], pip3 = 3 * S.gold[3] + S.gold[1], pip5 = 2 * S.gold[5] + S.gold[3] + S.gold[1];      // one pip on each kit action (the Tier 1 combo piece stays Tier 1)
var GEAR = {
  1: { what: 'Starting kit', cost: 0 },
  2: { what: 'Tier 1 kit + a pip on each action', cost: pip1 },
  3: { what: 'Tier 3 gear (3 Store lines)', cost: st3.net },
  4: { what: 'Tier 3 gear + pips', cost: st3.net + pip3 },
  5: { what: 'Tier 5 gear (2 Store lines)', cost: st3.net + st5.net },
  6: { what: 'Tier 5 gear + pips', cost: st3.net + st5.net + pip5 }
};
// Pips on gear that is later replaced are sunk; the cumulative "spent" adds them up along the way.
var SPENT = { 1: 0, 2: pip1, 3: pip1 + st3.net, 4: pip1 + st3.net + pip3, 5: pip1 + st3.net + pip3 + st5.net, 6: pip1 + st3.net + pip3 + st5.net + pip5 };

// ---- walk the campaign ----
var rows = [], cum = { fights: 0, gold: 0, bossN: 0, bossG: 0 }, w0 = win(CLS[0], S.bosses.filter(function (b) { return b.tier === 0; })[0], true);
cum.fights = 1; cum.bossN = w0.bossN; cum.bossG = w0.bossG;
var avg = {}; for (var t = 1; t <= 5; t++) avg[t] = tierAvg(t);
for (var T = 1; T <= 6; T++) {
  if (T >= 2) { var a = avg[T - 1]; cum.fights += K; cum.gold += K * a.gold; cum.bossN += K * a.bossN; cum.bossG += K * a.bossG; }
  var liquid = cum.gold, all = cum.gold + cum.bossG, need = SPENT[T];
  rows.push({ tier: T === 6 ? 'Final' : T, fights: cum.fights, goldCards: +liquid.toFixed(1), bossDrops: +cum.bossN.toFixed(1), bossGold: +cum.bossG.toFixed(1),
    total: +all.toFixed(1), gear: GEAR[T].what, spent: +need.toFixed(1), leftCards: +(liquid - need).toFixed(1), leftAll: +(all - need).toFixed(1) });
}
if (JSON_OUT) { console.log(JSON.stringify({ k: K, perWin: avg, store3: st3, store5: st5, rows: rows }, null, 1)); return; }
console.log('Per character, ' + K + ' bosses beaten at each Tier (plus the Giant Slime). Gold values: Tier 1 = 1, 3 = 4, 5 = 16.');
console.log('Per win (average over bosses and classes): ' + [1, 2, 3, 4, 5].map(function (t) { var a = avg[t]; return 'T' + t + ' ' + a.gold.toFixed(1) + 'g cards + ' + a.bossN.toFixed(2) + ' boss drops (' + a.bossG.toFixed(1) + 'g)'; }).join('; '));
console.log('Store gear: Tier 3 lines ' + st3.draws.toFixed(1) + ' buys and refreshes, net ' + st3.net.toFixed(1) + 'g; Tier 5 lines ' + st5.draws.toFixed(1) + ' buys and refreshes, net ' + st5.net.toFixed(1) + 'g. Pips: ' + pip1 + ' / ' + pip3 + ' / ' + pip5 + 'g.');
console.log('Start of | fights | Gold cards | boss drops (Gold) | 9.1 gear | spent on it so far | left: cards only | left: selling boss drops');
rows.forEach(function (r) { console.log('Tier ' + r.tier + ' | ' + r.fights + ' | ' + r.goldCards + ' | ' + r.bossDrops + ' (' + r.bossGold + ') | ' + r.gear + ' | ' + r.spent + ' | ' + r.leftCards + ' | ' + r.leftAll); });
