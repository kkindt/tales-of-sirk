/* Tales of Sirk playtest table, stages 1-3: play-by-hand fights against the Tier 0-3 bosses, and the Town Hub.
   All game data lives in data.js (window.SIRK); this file is rules flow and screen only. */
(function () {
'use strict';
var S = window.SIRK, A = S.actions;
/* Stand-still bonus (proposed 2026-11-29): a card that moves toward its target and then hits it deals more if the boss didn't move. */
function stillCards(cards) { (cards || []).forEach(function (c) { if (c.still != null) return; var ops = c.ops || [], mi = -1; ops.forEach(function (o, i) { if (mi < 0 && o[0] === 'move') mi = i; });
  c.still = mi >= 0 && ops.slice(mi + 1).some(function (o) { return o[0] === 'lunge' || o[0] === 'heavy' || o[0] === 'cleave' || o[0] === 'split' || (o[0] === 'dmg' && o[2] === 'target'); });
  if (c.still && (S.stillMult || 1) > 1) c.t += ' ' + (S.stillMult === 2 ? 'Double' : '×' + S.stillMult) + ' damage to the target if it didn\'t move.'; }); }
function stillAll() { S.bosses.forEach(function (b) { stillCards(b.cards); (b.phases || []).forEach(function (p) { stillCards(p.cards); }); (b.stages || []).forEach(function (g) { stillCards([g.card]); }); if (b.back) stillCards(b.back.cards); if (b.twins) { stillCards(b.twins.sol.grief); stillCards(b.twins.luna.grief); } }); }
stillAll();
var V5 = !!S.v5;      // v5.0 rules (branch v5): 4 dice + Intellect, combo costs, class passives and [12!] actives, no Power / Speed / backgrounds
var SAVE_KEY = V5 ? 'sirk-v5-campaign-v1' : 'sirk-campaign-v1';
var COMBO_DICE = null;      // the dice that paid a combo cost (v5), read once by runFx
function baseActs(c) { return ['strike', 'swift_step'].concat(V5 && c && c.cls === 'Cleric' && A.give_die ? ['give_die'] : []).concat(V5 && c && c.cls === 'Mage' && A.hold_die ? ['hold_die'] : []); }
function bgName(c) { var b = S.backgrounds[c.bg]; return V5 && b && b.n ? b.n : c.bg; }
function pipOf(pc, aid) { return V5 && pc && pc.pips ? pc.pips[aid] || null : null; }
var DIRS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
var R = 4;
function key(h) { return h[0] + ',' + h[1]; }
function unkey(k) { var p = k.split(','); return [+p[0], +p[1]]; }
function add(a, d, n) { n = n == null ? 1 : n; return [a[0] + d[0] * n, a[1] + d[1] * n]; }
function dist(a, b) { var dq = a[0] - b[0], dr = a[1] - b[1]; return (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2; }
function same(a, b) { return a[0] === b[0] && a[1] === b[1]; }
function inBoard(h) { return dist(h, [0, 0]) <= R; }
var HEXES = [];
for (var q = -R; q <= R; q++) for (var r = -R; r <= R; r++) if (inBoard([q, r])) HEXES.push([q, r]);
function nbs(h) { return DIRS.map(function (d) { return add(h, d); }).filter(inBoard); }
function rnd(n) { return Math.floor(Math.random() * n); }
/* Facing (3.2): the arrow points along one of the six DIRS lines. sector(v) = the 60-degree wedge v lies in:
   v = a*DIRS[i] + b*DIRS[i+1] with a > 0, b >= 0 (b = 0: on line i). */
function sector(v) {
  for (var i = 0; i < 6; i++) {
    var d1 = DIRS[i], d2 = DIRS[(i + 1) % 6], det = d1[0] * d2[1] - d1[1] * d2[0];
    var a = (v[0] * d2[1] - v[1] * d2[0]) / det, b = (d1[0] * v[1] - d1[1] * v[0]) / det;
    if (a > 0 && b >= 0) return { i: i, b: b };
  }
  return null;
}
function zone(h, bp, f) {            // 'front', 'rear' or 'flank' of a boss at bp facing f
  if (f == null || same(h, bp)) return null;
  var s = sector([h[0] - bp[0], h[1] - bp[1]]), rel = (s.i - f + 6) % 6;
  if (rel === 5 || rel === 0 || (rel === 1 && s.b === 0)) return 'front';
  if (rel === 2 || rel === 3 || (rel === 4 && s.b === 0)) return 'rear';
  return 'flank';
}
function faceOpts(bp, tp) { var s = sector([tp[0] - bp[0], tp[1] - bp[1]]); return !s ? [] : s.b === 0 ? [s.i] : [s.i, (s.i + 1) % 6]; }
function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

/* ---------- campaign ---------- */
var DUMPG = false, AUTO = false, SIM = null, SIMRES = [], BOTCI = null, LASTLOG = null;
var C, F = null, V = 'camp', ASK = null, TOAST = null, LOOT = null, PICK = null, TRADE = { buyer: 0, svc: 'store2', picks: [] };
var WIND = [[1, -1], [1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1]], WINDN = ['NE', 'E', 'SE', 'SW', 'W', 'NW'];
/* Twin bosses (Sol and Luna, 9.9.3): F.boss is the active twin (the one a card names, or the one players aim at); F.twin is the other.
   swapTwin() trades every per-twin field between them; each twin's def inherits the shared boss def with its own name and colour. */
var TWIN_KEYS = ['pos', 'face', 'hp', 'max', 'status', 'def', 'tkey'];
function swapTwin() { if (!F || !F.twin) return; TWIN_KEYS.forEach(function (k) { var t = F.boss[k]; F.boss[k] = F.twin[k]; F.twin[k] = t; }); }
function useTwin(key) { if (F && F.twin && key && key !== 'both' && F.boss.tkey !== key && F.twin.tkey === key && F.twin.hp > 0) swapTwin(); }
function bondOn() { return !!(F && F.twin && F.twin.hp > 0 && F.boss.def.twins && dist(F.boss.pos, F.twin.pos) <= F.boss.def.twins.bond); }
function twinDef(b, key) { var t = b.twins[key], d = Object.create(b); d.n = t.n; d.color = t.color; return d; }
function onRearLine(h) {             // directly behind the boss: on its rear line, straight away from its facing (Move before)
  if (!F || F.boss.face == null) return false; var d = DIRS[(F.boss.face + 3) % 6];
  for (var k = 1; k <= 2 * R; k++) if (same(add(F.boss.pos, d, k), h)) return true; return false;
}
var BHPX = typeof process !== 'undefined' && process.env && process.env.BHPX ? +process.env.BHPX : 1;      // test tool: boss Health multiplier (tuning runs only)
function bossHp(b, n) { return Math.round(BHPX * (b.two ? b.hp * n / 2 : b.hp * (1 + 0.5 * (n - 1)))); }
function slots() { return 5; }                     // 5 actions, plus one Consumable stack (the old sixth slot)
function isCons(id) { return A[id] && A[id].type === 'Cons'; }
function tierTxt(a) { return a.fam ? a.fam + (a.tier ? ' · Tier ' + a.tier : '') : 'Tier ' + a.tier; }
function regular(load) { return load.filter(function (id) { return !isCons(id); }); }
function stackOf(pc, id) { return Math.min(S.stackCap || 4, pc.inv.filter(function (x) { return x === id; }).length); }
function goldOf(id) { return isCons(id) ? 0 : A[id] && A[id].gv ? A[id].gv : (S.gold[A[id].tier] || 0); }      // Gold cards carry their own value (gv)      // Consumables can't be traded in
function trimLoad(pc) {                            // at most 5 actions and 1 Consumable stack
  var reg = regular(pc.load).slice(0, 5), cons = pc.load.filter(isCons).slice(0, 1);
  pc.load = pc.load.filter(function (id) { return reg.indexOf(id) >= 0 || cons.indexOf(id) >= 0; });
}
function fixChar(pc) { if (!pc.pool) pc.pool = 'RRRRRYYYYYBBBBB'.split(''); if (!pc.bought) pc.bought = {}; if (V5) { pc.bg = pc.cls; if (!pc.pips) pc.pips = {}; } return pc; }
function newChar(cls, bg, name) {
  return fixChar({ name: name, cls: cls, bg: bg, inv: S.classes[cls].start.slice(), load: S.classes[cls].start.slice(),
           mods: { hp: 0, power: 0, armor: 0, speed: 0, int: 0 } });
}
function newCampaign() {
  return { v: 1, party: [newChar('Warrior', 'Berserker', 'Warrior'), newChar('Archer', 'Ranger', 'Archer')], fights: 0, wins: {}, losses: {} };
}
function stash() { if (!C.stash) C.stash = []; return C.stash; }      // the party's shared inventory (decided 2026-11-29)
function tidy() {      // a hero holds only what they bring (and their Consumable stack, up to its cap); everything else sits in the shared stash
  if (!C || !C.party) return;
  var st = stash();
  C.party.forEach(function (pc) {
    trimLoad(pc);
    var keep = [], cnt = {};
    pc.inv.forEach(function (id) {
      if (!A[id]) return;
      var cap = pc.load.indexOf(id) < 0 ? 0 : isCons(id) ? (S.stackCap || 4) : 1;
      cnt[id] = (cnt[id] || 0) + 1;
      if (cnt[id] <= cap) keep.push(id); else st.push(id);
    });
    pc.inv = keep; pc.load = pc.load.filter(function (id) { return keep.indexOf(id) >= 0; });
  });
  if (V5) {      // a Smith pip stays with its card (user 2026-12-19): a pipped card put in the stash keeps its pip there
    var sp = C.stashPips || (C.stashPips = {});
    C.party.forEach(function (pc) { if (!pc.pips) return; Object.keys(pc.pips).forEach(function (id) { if (pc.inv.indexOf(id) < 0) { (sp[id] = sp[id] || []).push(pc.pips[id]); delete pc.pips[id]; } }); });
    Object.keys(sp).forEach(function (id) { var n = st.filter(function (x) { return x === id; }).length; sp[id] = sp[id].slice(0, n); if (!sp[id].length) delete sp[id]; });
  }
}
function takeFromStash(pc, id, n) { var st = stash(), got = 0; for (var k = 0; k < n; k++) { var j = st.indexOf(id); if (j < 0) break; st.splice(j, 1); pc.inv.push(id); got++;
  if (V5 && C.stashPips && C.stashPips[id] && C.stashPips[id].length && pc.pips && !pc.pips[id]) { pc.pips[id] = C.stashPips[id].shift(); if (!C.stashPips[id].length) delete C.stashPips[id]; } }      // the card's pip comes with it
  return got; }
function setSlot(pi, oldId, newId) {      // the phone game's Camp: swap what a hero brings (oldId out, newId in from the stash); returns a reason when it can't
  var pc = C.party[pi], a = newId ? A[newId] : null; if (!pc) return 'No such hero.';
  if (a) {
    var rest = pc.load.filter(function (x) { return x !== oldId; });
    if (isCons(newId)) rest = rest.filter(function (x) { return !isCons(x); });
    else if (regular(rest).length >= slots()) return 'A hero brings at most ' + slots() + ' actions.';
    if (a.type === 'Trinket' && !a.cap && rest.some(function (x) { return A[x].type === 'Trinket' && !A[x].cap; })) return 'A hero can bring at most 1 Trinket.';      // a Capstone is its own type, not the one Trinket (user 2026-12-19)
    if (a.cap && a.cls !== 'all' && a.cls !== pc.cls) return a.n + ' is a Capstone for the ' + a.cls + ' only.';
    if (a.cap && rest.some(function (x) { return A[x].cap; })) return 'A hero can bring at most 1 Capstone.';
  }
  var at = oldId ? pc.load.indexOf(oldId) : -1;
  if (oldId) pc.load = pc.load.filter(function (x) { return x !== oldId; });
  if (a) {
    if (isCons(newId)) { pc.load = pc.load.filter(function (x) { return !isCons(x); }); var have = pc.inv.filter(function (x) { return x === newId; }).length; takeFromStash(pc, newId, Math.max(0, (S.stackCap || 4) - have)); }
    else if (pc.inv.indexOf(newId) < 0) takeFromStash(pc, newId, 1);
    if (pc.inv.indexOf(newId) < 0) return 'That action is not in the stash.';
    if (at >= 0) pc.load.splice(at, 0, newId); else pc.load.push(newId);
  }
  save(); return null;
}
function save() { tidy(); try { localStorage.setItem(SAVE_KEY, JSON.stringify(C)); } catch (e) { /* storage may be missing */ } }
function load() {
  try { var t = localStorage.getItem(SAVE_KEY); if (t) { var c = JSON.parse(t); if (c && c.party && c.party.length) { c.party.forEach(fixChar); c.party.forEach(trimLoad); return c; } } } catch (e) { /* ignore */ }
  return newCampaign();
}
function stats(pc) {
  var st = { hp: S.baseHealth + pc.mods.hp, power: pc.mods.power, armor: pc.mods.armor, speed: pc.mods.speed, int: pc.mods.int };
  pc.load.forEach(function (id) { var eq = A[id] && A[id].fx.eq; if (eq) for (var k in eq) st[k] += eq[k]; });
  if (V5) { st.power = 0; st.speed = 0; }      // v5: Power and Speed are not stats
  return st;
}
function costTxt(a) {
  if (!a.c) return 'passive';
  var c = a.c, s;
  if (c === 'any') s = '[Any]'; else if (c === 'even') s = '[Even]'; else if (c === 'odd') s = '[Odd]'; else if (c === 'doubles') s = '[Doubles]';
  else if (COMBO_N[c]) s = { pair7: '[Pair 7]', evenpair: '[Even pair]', evendoubles: '[Even doubles]', straight2: '[Straight 2]', straight3: '[Straight 3+]', diff3: '[Diff 3+]', triples: '[Triples]', doubles2: '[Doubles 2-]', straight4: '[Straight 4]', diff5: '[Diff 5]', sum15: '[Sum 15+]', set13: '[Set 13]' }[c];
  else if (c[0] === 'eq') s = '[' + c[1] + ']'; else if (c[0] === 'lte') s = '[' + c[1] + '-]'; else if (c[0] === 'gte') s = '[' + c[1] + '+]'; else s = '[' + c[1] + '!]';
  return s;
}
function handBase(e) {      // dice drawn each round before Intellect: the card's Energy (rulebook 4), or S.hand: a flat number, or 'max' = at least 3 (proposed 2026-12-01, off by default)
  var h = S.hand; return h == null ? e : h === 'max' ? Math.max(3, e) : +h;
}
function rangeTxt(a) {
  if (a.rg) return ' · Range ' + a.rg[0] + (a.rg[1] !== a.rg[0] ? '-' + a.rg[1] : '');
  if (a.fx && a.fx.hrg) return ' · Range 1-' + a.fx.hrg;
  if (a.fx && a.fx.aoe) return ' · within ' + a.fx.aoe;
  return '';
}
function isCd(a) { return a.c && a.c[0] === 'cd'; }
/* combo costs (v5, Rulebook 3.3): how many dice each takes (straight3: 3 or more) */
var COMBO_N = { doubles: 2, pair7: 2, evenpair: 2, evendoubles: 2, straight2: 2, diff3: 2, triples: 3, straight3: 3, doubles2: 2, straight4: 4, diff5: 2, sum15: 3, set13: 3 };
function comboOk(k, dice) {
  var v = dice.map(function (d) { return d.v; }).sort(function (x, y) { return x - y; });
  if (k === 'doubles') return v.length === 2 && v[0] === v[1];
  if (k === 'sum15') return (v.length === 3 || v.length === 4) && v.reduce(function (t, x) { return t + x; }, 0) >= 15;
  if (k === 'set13') return v.length === 3 && v.reduce(function (t, x) { return t + x; }, 0) >= 13;
  if (k === 'doubles2') return v.length === 2 && v[0] === v[1] && v[0] <= 2;
  if (k === 'diff5') return v.length === 2 && v[0] === 1 && v[1] === 6;
  if (k === 'straight4') { if (v.length !== 4) return false; for (var j = 1; j < 4; j++) if (v[j] !== v[j - 1] + 1) return false; return true; }
  if (k === 'triples') return v.length === 3 && v[0] === v[2];
  if (k === 'pair7') return v.length === 2 && v[0] + v[1] === 7;
  if (k === 'evenpair') return v.length === 2 && v[0] % 2 === 0 && v[1] % 2 === 0;
  if (k === 'evendoubles') return v.length === 2 && v[0] === v[1] && v[0] % 2 === 0;      // matching evens: 2-2, 4-4, 6-6 (2026-12-16)
  if (k === 'straight2') return v.length === 2 && v[1] - v[0] === 1;
  if (k === 'diff3') return v.length === 2 && v[1] - v[0] >= 3;
  if (k === 'straight3') { if (v.length < 3) return false; for (var i = 1; i < v.length; i++) if (v[i] !== v[i - 1] + 1) return false; return true; }
  return false;
}

/* ---------- fight setup ---------- */
var STARTS = [[-4, 0], [4, 0], [0, -4], [0, 4]];
/* The Tier benchmark (30 / 40 Health) is a yardstick for testing, never a rule (user 2026-12-24): only the balance tools (Node) and "Fight with Tier N kits" (S.benchHp) add it. */
function benchHp(t) { var tool = typeof process !== 'undefined' && process.versions && process.versions.node; return S.benchHp || tool ? ((S.baseHealthByTier || {})[t] || S.baseHealth) - S.baseHealth : 0; }
function startFight(bid) {
  var b = S.bosses.filter(function (x) { return x.id === bid; })[0], n = C.party.length;
  if (V5 && S.v5closed && S.v5closed(b) && !AUTO && !(typeof process !== 'undefined' && process.env && process.env.V5)) { toast(b.n + ' is not in v5.0 yet.'); return false; }
  var max = bossHp(b, n);
  F = { boss: { def: b, hp: max, max: max, pos: [0, 0], status: {}, stink: false, face: null }, deck: [], card: null, round: 0, phase: 'reveal',
        chars: [], ldd: null, sel: { ci: 0, dice: [], en: null }, mode: null, log: [], plan: null, dieId: 1, target: null,
        adds: [], marks: null, rt: null, linger: null, wind: null,
        force: null, lmarks: null, safe: null, soaks: [], fire: {}, rocks: [], boulders: [], place: [], trail: null, delayed: [] };
  C.party.forEach(function (pc, i) {
    var st = stats(pc), bh = benchHp(b.tier);
    st.hp += bh;
    F.chars.push({ pi: i, name: pc.name, cls: pc.cls, bg: V5 ? pc.cls : pc.bg, hp: st.hp, max: st.hp, blight: 0, bgain: false, stone: 0, sgain: false, sunder: 0, sungain: false, rooted: false, mirror: pc.load.some(function (id) { return A[id].fx.mirror; }), staggerProof: pc.load.some(function (id) { return A[id].fx.noStaggerEq; }), still: pc.load.reduce(function (t, id) { return Math.max(t, A[id].fx.stillAr || 0); }, 0), stillNoHit: pc.load.some(function (id) { return A[id].fx.stillNoHit; }), bedrock: pc.load.reduce(function (t, id) { return Math.max(t, A[id].fx.bedrock || 0); }, 0), mirrorUsed: false, shadow: 0, openUsed: false, pos: STARTS[i].slice(),
      power: st.power, baseArmor: st.armor, speed: st.speed, int: st.int, armor: 0, energy: 0, lost: 0,
      pool: pc.pool.slice(), discard: [], lingers: [], noPush: false, fireproof: false, raw: 0, app: 0, star: 0, noStar: false, pierce: false, hurt: false, bcols: {}, hand: [], acts: pc.load.filter(function (id) { return A[id].type !== 'Trinket'; }),
      moved: false, next: 0, mult: 1, chain: {}, ramp: {}, once: {}, stored: {}, storeUsed: false, cd: {}, taunt: false, vuln: 0,
      wild: false, passiveUsed: false, noYellow: false, noYellowNext: false,
      cons: (function () { var o = {}; pc.load.filter(isCons).forEach(function (id) { o[id] = stackOf(pc, id); }); return o; })(), drank: {},
      rosary: pc.load.reduce(function (t, id) { return t + (A[id].fx.rosary || 0); }, 0), eyeMax: pc.load.reduce(function (t, id) { return t + (A[id].fx.rerolls || 0); }, 0), eye: 0,
      fuse: pc.load.reduce(function (t, id) { return t + (A[id].fx.fuse || 0); }, 0),
      t6: (function () { var o = { storeN: 0, six: 0, chainB: 0, mom: 0, momHit: 0, anchor: 0, hg: 0, mend: 0, nudge: 0, ward: null, setAny: false, setCost: 0, rhythm: 0, reson: 0, lungs: 0, refrain: 0, cycle: 0 }; pc.load.forEach(function (id) { var fx = A[id].fx; ['six', 'chainB', 'mom', 'momHit', 'anchor', 'hg', 'mend', 'nudge', 'setCost', 'rhythm', 'reson', 'lungs', 'refrain', 'cycle', 'storeN'].forEach(function (k) { o[k] += fx[k] || 0; }); if (fx.ward) o.ward = fx.ward; if (fx.setAny) o.setAny = true; if (fx.cap5) o.cap5 = fx.cap5; }); return o; })() });      // Tier 6 Lane Trinkets (proposed 2026-11-22)
  });
  if (b.twins) {      // Twin bosses: Sol at the boss's spot, Luna 2 hexes away (Bond is on from the start)
    var tn = C.party.length;
    F.boss.def = twinDef(b, 'sol'); F.boss.tkey = 'sol'; F.boss.max = F.boss.hp = Math.round(BHPX * b.twins.sol.hp * tn / 2); F.boss.pos = [0, -1];
    F.twin = { def: twinDef(b, 'luna'), tkey: 'luna', hp: Math.round(BHPX * b.twins.luna.hp * tn / 2), max: Math.round(BHPX * b.twins.luna.hp * tn / 2), pos: [0, 1], face: null, status: {} };
    F.twinHard = 0;
  }
  if (b.phases) { F.boss.def = Object.create(b); F.ph = 0; F.emp = 0; applyPhase(0); }      // Final boss: phases with their own Health, deck and rules (9.11)
  if (b.plating) { F.boss.def = Object.create(b); F.plates = b.plating.start; F.stage = 1; F.extra = []; }      // Stonehide Behemoth: Plating and stages (9.9.4)
  if (b.startNear) F.chars.forEach(function (c, i) { c.pos = [[-2, 0], [2, 0], [0, -2], [0, 2]][i].slice(); });      // Peak Tyrant: the fight starts within 2 hexes
  V = 'fight';
  log('hd', 'Fight: ' + b.n + ' (Health ' + max + ' for ' + n + ')');
  if (b.herd) [[0, -1], [0, 1], [1, -1]].slice(0, b.herd).forEach(function (p) { F.adds.push({ n: 'Boar', hp: 5, max: 5, pos: p }); });
  (b.pillars || []).forEach(function (p) { F.adds.push(newPillar(p.slice())); });
  if (b.rocks) { for (var rk = 0; rk < b.rocks.n; rk++) F.place.push({ kind: 'rock', ring: b.rocks.ring }); }      // Rocks and Crash (user 2026-12-26)
  if (b.drums && b.drums.start) placeDrums(b.drums.start);
  if (b.wind) { F.wind = rnd(6); log('', 'The wind blows ' + WINDN[F.wind] + '.'); }
  if (b.tide) { F.tide = b.tide.start; F.rafts = (b.rafts || []).map(function (r) { return { hexes: r.map(function (h) { return h.slice(); }) }; }); F.current = rnd(6); F.breach = null; F.submerged = false;
    log('', 'The tide covers the outer ring' + (F.tide > 1 ? 's' : '') + '. Ending the round in water (not on a raft) costs ' + b.tide.dmg + ' Health, past Armor, and Staggers you. The current flows ' + WINDN[F.current] + '.'); }
  if (b.mountain) log('', 'Mountain top: the outer ring is the cliff edge. A character knocked past it falls and is defeated. Start within ' + (b.startNear || 2) + ' hexes of ' + b.n + '.');
  if (benchHp(b.tier)) log('', 'Test kits: every hero has the Tier ' + b.tier + ' benchmark Health, ' + S.baseHealthByTier[b.tier] + ' before gear.');
  log('', 'Players start on the outer rim. Tap a character, then a rim hex, to change where they start.');
}
function applyPhase(i) {               // Final boss: the phase's fields overlay the boss def; Health is listed for two
  var b = F.boss, base = Object.getPrototypeOf(b.def), ph = base.phases[i], n = C.party.length;
  for (var k in ph) if (k !== 'hp') b.def[k] = ph[k];
  b.max = b.hp = Math.round(BHPX * ph.hp * n / 2); b.status = {}; F.emp = 0;
  if (ph.corner != null) {      // phase 2: he is knocked into a corner, the Orb lands in the opposite one
    var k0 = rnd(6), cc = add([0, 0], DIRS[k0], R), oc = add([0, 0], DIRS[(k0 + 3) % 6], R);
    var spot0 = HEXES.filter(function (h) { return !F.chars.some(function (c) { return c.hp > 0 && same(c.pos, h); }) && !F.adds.some(function (a) { return same(a.pos, h); }); }).sort(function (x, y) { return dist(x, cc) - dist(y, cc); })[0];
    b.pos = spot0; b.face = null; F.orb = { pos: oc, holder: null, streak: 0 };
    log('', b.def.n + ' is knocked into a corner, and the Orb lands in the opposite corner.');
  }
  if (ph.orbGone) F.orb = null;
  if (ph.lava && ph.lava.ring) {      // closing lava (user 2026-12-26): the outer ring first, one ring further in with every reshuffle
    F.lavaRing = ph.lava.ring; F.meteors = [];
    log('', b.def.n + ' shatters the floor: the outer ring is lava. Every reshuffle of his deck, it closes in by one ring.');
    if (ph.lava.center) { b.pos = [0, 0]; F.adds.forEach(function (a) { if (same(a.pos, b.pos)) a.pos = shoveTo(b.pos, function (x) { return occupied(x, -1); }); }); shove(b.pos); log('', b.def.n + ' leaps to the center.'); }
  } else if (ph.lava) { F.lavaPar = 0; F.meteors = []; log('', b.def.n + ' shatters the floor: every other row of hexes is lava, and the rows swap at the start of every round.'); }
  if (ph.coves) { var cv = rnd(6); b.pos = covePos(cv); b.face = (cv + 3) % 6; F.stranded = false; shove(b.pos); log('', 'The die shows ' + (cv + 1) + ': ' + b.def.n + ' lurks in that cove. The outer ring is water all fight: end a round in it and you lose ' + ph.shore + ' Health, past Armor, and are Staggered.'); }
  if (ph.beached) { b.pos = [0, 0]; b.face = null; F.stranded = false; F.tgthex = null; F.marks = null; shove(b.pos); log('', b.def.n + ' throws himself ashore into the center. He never moves again. Knocked into the water: ' + ph.swept + ' Health past Armor and Staggered, then you climb out next round.'); }
  F.phRound = 0;
  if (ph.startCrystals) placeCrystals(ph.startCrystals);
  if (ph.startSentries) placeSentries(ph.startSentries);
}
/* Tide Leviathan (v5 rework, 2026-12-24): the outer ring is water all fight; phase 1 he hunts from six coves (the corners just inside it), phase 2 he is stranded in the center */
function covePos(k) { return add([0, 0], DIRS[k], R - 1); }
function shoveTo(h, taken) { return HEXES.filter(function (x) { return !same(x, h) && !taken(x); }).sort(function (x, y) { return dist(x, h) - dist(y, h) || dist(x, [0, 0]) - dist(y, [0, 0]); })[0]; }
function shove(h) { F.chars.forEach(function (c, i) { if (c.hp <= 0 || !same(c.pos, h)) return; var to = shoveTo(h, function (x) { return occupied(x, i); }); if (to) { c.pos = to; log('', c.name + ' steps aside.'); } }); }
function swimTo(ti) {      // on reveal: one cove around, toward the target (he stays if neither neighbor is closer)
  var b = F.boss, k = 0, d0 = dist(b.pos, F.chars[ti].pos); DIRS.forEach(function (d, i) { if (same(covePos(i), b.pos)) k = i; });
  var to = [(k + 1) % 6, (k + 5) % 6].sort(function (x, y) { return dist(covePos(x), F.chars[ti].pos) - dist(covePos(y), F.chars[ti].pos); })[0];
  if (dist(covePos(to), F.chars[ti].pos) >= d0) { log('', b.def.n + ' stays in his cove.'); return; }
  b.pos = covePos(to); shove(b.pos); log('', b.def.n + ' swims to the next cove, toward ' + F.chars[ti].name + '.');
}
function isLava(h) { if (!F || !F.boss.def.lava) return false; return F.boss.def.lava.ring ? dist(h, [0, 0]) >= (F.lavaRing == null ? R : F.lavaRing) : (h[1] + R + (F.lavaPar || 0)) % 2 === 0; }      // Wee Wizard phase 3: closing rings (v4.7: alternating rows)
function lavaPen(c, la) { return la <= 0 ? 0 : la >= c.hp ? 999 : la * 1.3 + (la * 2 >= c.hp ? 6 : 0); }      // the bot never walks into lethal lava
function lavaBFS(ci) {                  // fewest lava hexes entered on a shortest path to each hex (what a move costs)
  var c = F.chars[ci], best = {}, fr = [c.pos]; best[key(c.pos)] = 0; var seen = {}; seen[key(c.pos)] = 0;
  for (var d = 1; fr.length && d <= 12; d++) { var nx = [], cand = {};
    fr.forEach(function (h) { nbs(h).forEach(function (n) { var kn = key(n); if (seen[kn] != null && seen[kn] < d) return; if (occupied(n, ci)) return; var v = best[key(h)] + (isLava(n) ? 1 : 0); if (cand[kn] == null || v < cand[kn]) cand[kn] = v; }); });
    Object.keys(cand).forEach(function (kn) { if (seen[kn] == null) { seen[kn] = d; best[kn] = cand[kn]; nx.push(unkey(kn)); } });
    fr = nx; }
  return best;
}
function orbCarrier() {               // the bot's pick to carry the Orb: the character who loses least without Weapons
  var best = null, bv = -99;
  F.chars.forEach(function (c, i) { if (c.hp <= 12) return; var v = c.acts.filter(function (id) { var x = A[id]; return (x.fx.d != null || x.fx.dv || x.fx.hl || x.fx.ar) && x.type !== 'Wep'; }).length * 3 - c.acts.filter(function (id) { return A[id].type === 'Wep'; }).length + c.hp / 20 - (F.orb.last === i ? 2 : 0); if (v > bv) { bv = v; best = i; } });
  return best;
}
function orbPos() { return F.orb.holder != null ? F.chars[F.orb.holder].pos : F.orb.pos; }
function placeSentries(n) {            // Wee Wizard phase 2: Elemental Sentries appear next to him
  for (var k = 0; k < n; k++) { var spot = nbs(F.boss.pos).filter(function (h) { return !occupied(h, -1); })[0]; if (!spot) return;
    var sd = F.boss.def.sentry; F.adds.push({ n: 'Sentry', hp: sd.hp, max: sd.hp, pos: spot, sentry: true }); log('', 'An Elemental Sentry rises next to ' + F.boss.def.n + ' (' + sd.hp + ' Health). It walks toward the Orb.'); }
}
function placeCrystals(n) {            // Wee Wizard: crystals grow on empty hexes of the outer ring, away from the characters
  for (var k = 0; k < n; k++) {
    var opts = DIRS.map(function (d) { return add([0, 0], d, R); }).filter(function (h) { return !occupied(h, -1); });      // the six corners: a straight line to him in the middle (user, 2026-11-25)
    if (!opts.length) { log('', 'Every corner already holds a crystal or something else: no new crystal.'); return; }
    var pick = opts[rnd(opts.length)];      // a random free corner (players can roll a die for it)
    F.adds.push({ n: 'Crystal', hp: 3, max: 3, pos: pick, hits: true, crystal: true }); log('', 'A crystal grows in a corner of the arena (3 hits to break). Its beam runs straight along the line to him (tinted purple).');
  }
}
function placeDrums(n) {             // War Drums: roll a die for a corner, like the wind; a taken corner rolls again
  if (F.boss.def.drums.max) n = Math.min(n, F.boss.def.drums.max - F.adds.filter(function (x) { return x.drum; }).length);
  for (var dk = 0; dk < n; dk++) {
    for (var tries = 0; tries < 12; tries++) {
      var cr = rnd(6), ch = add([0, 0], DIRS[cr], R);
      if (occupied(ch, -1)) continue;
      F.adds.push({ n: 'War Drum', hp: F.boss.def.drums.hp, max: F.boss.def.drums.hp, pos: ch, drum: true, beats: 0, hits: !!F.boss.def.drums.hits });
      log('', 'The die shows ' + (cr + 1) + ': a War Drum appears in the ' + ['E', 'NE', 'NW', 'W', 'SW', 'SE'][cr] + ' corner.'); break;
    }
  }
}
function freshDeck() {
  var d = [];
  (F.back ? F.boss.def.back.cards : F.p2 ? F.boss.def.twins[F.p2].grief : F.boss.def.cards.concat(F.extra || [])).forEach(function (c) { for (var i = 0; i < c.count; i++) d.push(c); });
  if (F.linger && d.indexOf(F.linger) >= 0) d.splice(d.indexOf(F.linger), 1);      // a lingering card isn't shuffled back in
  for (var i = d.length - 1; i > 0; i--) { var j = rnd(i + 1), t = d[i]; d[i] = d[j]; d[j] = t; }
  return d;
}
function log(cls, text) { F.log.push({ c: cls, t: text }); }
function alive() { return F.chars.filter(function (c) { return c.hp > 0; }); }
/* Break 3 (user 2026-12-26): crystal pillars, crystals, War Drums and meteor rocks break after 3 hits, whatever the damage */
function newPillar(h) { return { n: 'Crystal Pillar', hp: 3, max: 3, pos: h, crystal: true, pillar: true, hits: true }; }
function pils() { return F.adds.filter(function (a) { return a.pillar; }).map(function (a) { return a.pos; }); }
function isRock(h) { return (F.rocks || []).some(function (p) { return same(p, h); }); }
function isPillar(h) { return isRock(h) || F.adds.some(function (a) { return a.pillar && same(a.pos, h); }) || (F.boulders || []).some(function (p) { return same(p.pos, h); }); }      // boulders are terrain too
function isRaft(h) { return ((F && F.rafts) || []).some(function (r) { return r.hexes.some(function (x) { return same(x, h); }); }); }
function waterRing(h, lvl) { return dist(h, [0, 0]) >= R + 1 - lvl; }      // Tide Leviathan: the tide covers rings from the edge in (level 3 at most: the center and ring 1 stay dry)
function lineOff(h, f) {             // Tide Leviathan phase 2: signed distance from his spine (the line through the center along DIRS[f])
  var best = 99; for (var t = -8; t <= 8; t++) best = Math.min(best, dist(h, add([0, 0], DIRS[f], t)));
  if (!best) return 0; var p = px(h), q = px(DIRS[f]); return p[0] * q[1] - p[1] * q[0] > 0 ? best : -best;
}
function onBack(h) { return !!(F && F.back) && inBoard(h) && Math.abs(lineOff(h, F.back.f)) <= 1 && !same(h, F.boss.pos); }
function isWater(h, lvl) { if (F && F.boss.def.shore) return dist(h, [0, 0]) >= R; if (F && F.back) return inBoard(h) && !onBack(h) && !same(h, F.boss.pos); return !!(F && F.boss.def.tide) && waterRing(h, lvl == null ? F.tide : lvl) && !isRaft(h); }
function isBoulder(h) { return (F.boulders || []).some(function (p) { return same(p.pos, h); }); }
function occupied(h, exceptCi) {
  if (same(h, F.boss.pos)) return true;
  if (F.twin && F.twin.hp > 0 && same(h, F.twin.pos)) return true;
  if (F.adds.some(function (a) { return same(a.pos, h); })) return true;
  if (isPillar(h)) return true;
  return F.chars.some(function (c, i) { return i !== exceptCi && c.hp > 0 && same(c.pos, h); });
}

/* ---------- dice ---------- */
function roll(col) { var sd = S.specialDice && S.specialDice[col]; return sd ? sd.faces[rnd(6)] : 1 + rnd(6); }      // special dice (Gambler's Den) have their own faces
function isSpecial(col) { return !!(S.specialDice && S.specialDice[col]); }
function takeFromPool(c) {
  if (!c.pool.length) { c.pool = c.discard; c.discard = []; if (c.pool.length) { log('', c.name + ' refreshes the dice pool.'); if (c.t6 && c.t6.refrain && F.phase !== 'won') emberRefrain(c); } }
  if (!c.pool.length) return null;
  return c.pool.splice(rnd(c.pool.length), 1)[0];
}
var LINGER = null, COMBO_LAST = null;      // the Linger entry resolving again (Second Wind's difference, Resonance); the last combo's dice
function emberRefrain(c) {      // v5 Trinket: when you Refresh your pool, deal N to the boss and every add next to you
  var ci = F.chars.indexOf(c); if (ci < 0) return;
  hitEnemy(ci, c.t6.refrain, 'Ember Refrain', null);
  F.adds.filter(function (x) { return dist(c.pos, x.pos) === 1; }).forEach(function (x) { if (F.phase !== 'won') hitEnemy(ci, c.t6.refrain, 'Ember Refrain', x); });
}
function guardOf(i) {      // v5 Intervene: a hit that targets i alone goes to whoever guards i
  var g = F.chars.map(function (o, k) { return k; }).filter(function (k) { return F.chars[k].hp > 0 && F.chars[k].guard === i; })[0];
  return g != null ? g : i;
}
function shopDice(ci, fx, die) {      // Specialty Shop: actions that work on another die in your hand (Whetstone, Grit Teeth, Second Glance, Focus Well, Blessing)
  var c = F.chars[ci], sp = fx.sp, max = sp === 'glance' || sp === 'focus' || sp === 'bless' ? fx.amt : 1, done = 0;
  var others = function () { return c.hand.filter(function (x) { return !die || x.id !== die.id; }).filter(function (x) { return sp !== 'focus' || !x.focus; }); };
  var allies = F.chars.map(function (o, i) { return { o: o, i: i }; }).filter(function (x) { return x.i !== ci && x.o.hp > 0 && dist(x.o.pos, c.pos) <= 3; });
  if (sp === 'bless' && !allies.length) { log('', '  No ally within 3.'); return; }
  function act(d) {
    if (sp === 'whet') { var o = []; for (var k = -2; k <= 2; k++) if (k && (k < 0 || fx.up) && d.v + k >= 1 && d.v + k <= 6) o.push({ label: (k > 0 ? 'Raise' : 'Lower') + ' to ' + (d.v + k), val: k });
      if (!o.length) { log('', '  Whetstone: no change possible.'); return; }
      if (AUTO) { d.v += o[0].val; log('', '  The die is now ' + dieTxt(d) + '.'); return; }
      ask('Whetstone: ' + dieTxt(d), o, function (k) { d.v += k; log('', '  The die is now ' + dieTxt(d) + '.'); }); return; }
    if (sp === 'grit') { if (AUTO) { d.v = d.v >= 4 ? 6 : 1; log('', '  Grit Teeth sets a die to ' + dieTxt(d) + '.'); return; }
      ask('Grit Teeth: set ' + dieTxt(d) + ' to', [{ label: '1', val: 1 }, { label: '6', val: 6 }], function (x) { d.v = x; log('', '  Grit Teeth sets a die to ' + dieTxt(d) + '.'); }); return; }
    if (sp === 'glance') { var j = c.hand.indexOf(d); if (j < 0) return; c.hand.splice(j, 1); c.discard.push(d.c0 || d.c); draw(c, 1); log('', '  Second Glance: ' + dieTxt(d) + ' to the discard; ' + c.name + ' draws ' + (c.hand.length ? dieTxt(c.hand[c.hand.length - 1]) : 'nothing') + '.'); return; }
    if (sp === 'focus') { d.focus = true; log('', '  Focus Well: ' + c.name + ' will keep ' + dieTxt(d) + ' for next round (if unspent).'); return; }
    if (sp === 'bless') { var give = function (i) { var j2 = c.hand.indexOf(d); if (j2 < 0) return; c.hand.splice(j2, 1); if (!d.c0) d.c0 = d.c; d.c = 'W'; F.chars[i].hand.push(d); log('', '  Blessing: ' + c.name + ' gives ' + F.chars[i].name + ' a Wild ' + d.v + '.'); };
      give(blessTo); }
  }
  function next() {
    var list = others(); if (!list.length || done >= max) { if (!done) log('', '  No other die in hand.'); return; }
    if (AUTO) { var pick = list.slice().sort(function (x, y) { return botDieWorth(ci, x) - botDieWorth(ci, y); })[sp === 'focus' || sp === 'bless' ? list.length - 1 : 0]; done++; act(pick); if (done < max) next(); return; }
    ask(A[sp === 'whet' ? 'whetstone_s3' : sp === 'grit' ? 'grit_teeth_s3' : sp === 'glance' ? 'second_glance_s3' : sp === 'focus' ? 'focus_well_s3' : 'blessing_s3'].n + ': which die?' + (max > 1 ? ' (' + (max - done) + ' left)' : ''),
      list.map(function (x) { return { label: dieTxt(x), val: x.id }; }).concat(done ? [{ label: 'Done', val: -1 }] : []),
      function (id) { if (id === -1) return; var d = c.hand.filter(function (x) { return x.id === id; })[0]; if (!d) return; done++; act(d); if (done < max) next(); });
  }
  var blessTo = allies.length ? allies[0].i : null;
  if (sp === 'bless' && !AUTO && allies.length > 1) ask('Blessing: give to which ally?', allies.map(function (x) { return { label: x.o.name, val: x.i }; }), function (i) { blessTo = i; next(); });
  else next();
}
function draw(c, n) {
  for (var i = 0; i < n; i++) { var col = takeFromPool(c); if (!col) break; c.hand.push({ id: F.dieId++, v: roll(col), c: col }); }
}
function addDie(c, v) {
  var col = takeFromPool(c); if (!col) { toast('No dice left in the pool or discard.'); return; }
  c.hand.push({ id: F.dieId++, v: v, c: col }); log('', c.name + ' adds a ' + col + v + ' to hand.');
}
function selDice(c) { return c.hand.filter(function (d) { return F.sel.dice.indexOf(d.id) >= 0; }); }
function spend(c, dice) {
  dice.forEach(function (d) { var i = c.hand.indexOf(d); if (i >= 0) { c.hand.splice(i, 1); c.discard.push(d.c0 || d.c); } });
}
function dieTxt(d) { return d.c + d.v; }

/* ---------- round flow ---------- */
function reveal() {
  if (!F.deck.length) F.deck = freshDeck();
  F.card = F.deck.pop(); F.round++; F.ldd = null; F.sel.dice = []; F.mode = null;
  log('hd', 'Round ' + F.round + ': ' + F.card.n + ' (Energy ' + F.card.e + ')' + (F.card.twin ? ' · ' + (F.card.twin === 'both' ? 'both twins' : F.boss.def.twins[F.card.twin].n) : ''));
  if (F.twin) { useTwin(F.card.twin); if (F.twin.face == null && F.twin.hp > 0) F.twin.face = faceOpts(F.twin.pos, F.boss.pos)[0]; }
  if (F.twin && F.card.tetherReveal) { F.marks = { hex: {}, dmg: 0 }; var tl0 = hexLine(F.boss.pos, F.twin.pos).slice(0, -1); if (!tl0.length) tl0 = nbs(F.boss.pos).filter(function (h) { return dist(h, F.twin.pos) === 1; }); tl0.forEach(function (h) { F.marks.hex[key(h)] = 1; }); log('', 'The tether: ' + Object.keys(F.marks.hex).length + ' hexes between the twins are marked. Stand on them to soak it.'); }
  if (F.wind != null) {
    if (1 + rnd(6) === 6) { F.wind = rnd(6); log('', 'The wind shifts: it now blows ' + WINDN[F.wind] + '.'); }
    else log('', 'The wind holds ' + WINDN[F.wind] + '.');
  }
  if (F.back) F.chars.forEach(function (c, i) {      // phase 2: whoever fell in climbs back onto the closest back hex
    if (c.hp <= 0 || !c.swim) return; c.swim = false;
    var spot = HEXES.filter(function (h) { return onBack(h) && !occupied(h, i); }).sort(function (x, y) { return dist(x, c.pos) - dist(y, c.pos); })[0];
    if (spot) { c.pos = spot; log('', c.name + ' climbs back onto his back.'); }
  });
  if (F.boss.def.shore) F.chars.forEach(function (c, i) {      // swept out last round: climb onto the closest dry hex
    if (c.hp <= 0 || !c.swim) return; c.swim = false; if (!isWater(c.pos)) return;
    var dry = HEXES.filter(function (h) { return !isWater(h) && !occupied(h, i); }).sort(function (x, y) { return dist(x, c.pos) - dist(y, c.pos); })[0];
    if (dry) { c.pos = dry; log('', c.name + ' climbs out of the water.'); }
  });
  F.crest = null; F.crestTxt = null;
  if (!F.back && F.current != null && 1 + rnd(6) === 6) { F.current = rnd(6); log('', 'The current shifts: it now flows ' + WINDN[F.current] + '.'); }
  if (F.card.tideReveal && F.boss.def.tide) { F.tide = Math.max(0, Math.min(F.boss.def.tide.max, F.tide + F.card.tideReveal)); log('', 'The tide rises: water covers ' + F.tide + ' ring' + (F.tide === 1 ? '' : 's') + '.'); }
  if (F.card.tentReveal && F.boss.def.tentacles) F.chars.forEach(function (c) {      // a tentacle rises in the water hex closest to each character
    if (c.hp <= 0) return;
    var spot = HEXES.filter(function (h) { return isWater(h) && !occupied(h, -1); }).sort(function (x, y) { return dist(x, c.pos) - dist(y, c.pos); })[0];
    if (spot) { F.adds.push({ n: 'Tentacle', hp: F.boss.def.tentacles.hp, max: F.boss.def.tentacles.hp, pos: spot, tentacle: true }); log('', 'A tentacle rises near ' + c.name + '.'); }
  });
  F.chars.forEach(function (c) {
    if (c.hp <= 0) return;
    c.energy = Math.max(0, F.card.e - c.lost) + (c.gainE || 0); c.lost = 0; c.gainE = 0;
    if (c.petNext) { c.rooted = true; c.petNext = false; }      // Petrified: can't move this round
    c.noYellow = c.noYellowNext; c.noYellowNext = false;
    c.eye = c.eyeMax || 0; c.nudgeLeft = c.t6 ? c.t6.nudge : 0; c.setLeft = c.t6 && c.t6.setAny ? 1 : 0;
    var n = handBase(F.card.e) + c.int;
    draw(c, n);
  });
  F.phRound = (F.phRound || 0) + 1;
  if (F.boss.def.lava && !F.boss.def.lava.ring) { F.lavaPar = 1 - (F.lavaPar || 0); log('', 'The lava shifts: the rows swap. Move off the orange hexes before the round ends.'); }
  if (F.card.meteorReveal) F.chars.forEach(function (c) { if (c.hp > 0) { F.meteors.push({ hex: c.pos.slice(), due: F.round + 1 }); } });
  if (F.card.meteorReveal) log('', 'Meteors are falling: one marked on every character\'s hex. They land at the end of the next round: soak one (a character or ' + F.boss.def.n + ' on it), or it blasts everyone and leaves a rock.');
  if (F.card.bastion) { F.bastion = { hp: Math.round(F.card.bastion * F.chars.length / 2) }; F.bastion.max = F.bastion.hp; log('', F.boss.def.n + ' raises the Arcane Bastion: a ' + F.bastion.hp + '-point shield. Break it this round or take the Cataclysm.'); }
  if (F.card.tremor) F.chars.forEach(function (c) {      // Tremor: on reveal, each character's highest die goes straight to the discard
    if (c.hp <= 0 || !c.hand.length) return;
    var hi = c.hand.slice().sort(function (x, y) { return y.v - x.v; })[0]; c.hand.splice(c.hand.indexOf(hi), 1); c.discard.push(hi.c0 || hi.c);
    log('', 'Tremor: ' + c.name + "'s highest die (" + dieTxt(hi) + ') falls into the discard.');
  });
  F.phase = 'act';
  F.sel.en = null;
  F.chars.forEach(function (c, ci) { c.hurtLast = !!c.hurt; if (c.hurt) { c.hurt = false; trigger(ci, 'hurt'); } });
  if (F.card.leapReveal && F.phase === 'act' && !F.tgthex && !(F.boss.def.facing && !F.exposed && !F.submerged && !F.boss.def.coves && F.card.leapReveal === F.card.tg)) pickTarget({ tg: F.card.leapReveal, n: F.card.n }, setLeap);      // a target-hex token (crosshair) on that character's hex
  F.chars.forEach(function (c, ci) {                 // player actions that Linger resolve again before anyone acts
    if (c.hp <= 0) { c.lingers = []; return; }
    c.lingers.forEach(function (l) {
      var a = A[l.aid];
      if (F.phase === 'won') return;
      if (a.rg && !inRange(c, a.rg)) log('', c.name + "'s echoing " + a.n + ' is out of Range: no effect.');
      else { log('', c.name + "'s " + a.n + ' echoes: it resolves again (' + l.c + l.v + ').'); LINGER = l; try { runFx(ci, l.aid, l.v, l.c, null); } finally { LINGER = null; } }
      c.discard.push(l.c0 || l.c);
    });
    c.lingers = [];
  });
  if (F.boss.def.facing && F.phase === 'act') {
    var al0 = alive();
    if (F.boss.face == null && al0.length) {      // the fight starts facing the closest character
      var c0 = al0.slice().sort(function (x, y) { return dist(x.pos, F.boss.pos) - dist(y.pos, F.boss.pos); })[0];
      F.boss.face = faceOpts(F.boss.pos, c0.pos)[0];
    }
    if (F.back) { /* phase 2: he doesn't turn */ }
    else if (F.boss.def.coves) {      // Tide Leviathan phase 1: he faces the center from his cove; stranded, he lies as he landed
      var ahead = function () { if (!F.stranded) F.boss.face = faceOpts(F.boss.pos, [0, 0])[0]; if (F.card.ahead) { F.marks = { hex: {}, dmg: F.card.md }; for (var ah = add(F.boss.pos, DIRS[F.boss.face]); inBoard(ah); ah = add(ah, DIRS[F.boss.face])) F.marks.hex[key(ah)] = 1; log('', F.card.n + ': the line straight ahead of him is marked, edge to edge.'); } };
      if (F.stranded) { log('', F.boss.def.n + ' is stranded: he can\'t swim or turn this round.'); ahead(); }
      else if (F.card.swim) pickTarget({ tg: F.card.swim, n: F.card.n }, function (ti) { if (ti != null) swimTo(ti); ahead(); });
      else ahead();
    }
    else if (F.submerged) log('', F.boss.def.n + ' is under the water: it does not turn this round.');
    else if (F.exposed) log('', F.boss.def.n + ' is Exposed: it does not turn this round.');
    else if (F.boss.def.faceShadow) {             // turns to face the most Shadow (none: the closest)
      var mxs = Math.max.apply(null, al0.map(function (c) { return c.shadow || 0; }));
      pickTarget(mxs > 0 ? { tg: 'shadow', n: F.card.n } : { tg: 'closest', n: F.card.n }, function (ti) {
        if (ti == null) return;
        F.boss.face = bestFace(F.boss.pos, F.chars[ti].pos, ti, F.chars.map(function (c) { return c.pos; }));
        log('', F.boss.def.n + ' turns to face ' + F.chars[ti].name + (mxs > 0 ? ' (most Shadow).' : '.'));
      });
    }
    else if (F.card.tailRev) pickTarget({ tg: F.card.tailRev, n: F.card.n }, function (ti) {   // Tide Leviathan: turn his tail toward the target
      if (ti == null) return;
      F.boss.face = (bestFace(F.boss.pos, F.chars[ti].pos, ti, F.chars.map(function (c) { return c.pos; })) + 3) % 6;
      log('', F.boss.def.n + ' turns his tail toward ' + F.chars[ti].name + '.');
    });
    else if (F.card.tg === 'closest' || F.card.tg === 'furthest' || F.card.faceRev) pickTarget(F.card.faceRev ? { tg: F.card.faceRev, n: F.card.n } : F.card, function (ti) {
      if (ti == null) return;
      F.boss.face = bestFace(F.boss.pos, F.chars[ti].pos, ti, F.chars.map(function (c) { return c.pos; }));
      log('', F.boss.def.n + ' turns to face ' + F.chars[ti].name + '.');
      if (F.card.leapReveal && F.card.leapReveal === F.card.tg && !F.card.faceRev) setLeap(ti);      // one pick for both: facing and the crosshair
    });
  }
  if (F.card.mark && F.phase === 'act') pickTarget(F.card, function (ti) {
    F.rt = ti; F.marks = { hex: markHexes(F.card, ti), dmg: F.card.md, tpos: ti != null ? F.chars[ti].pos.slice() : null, rock: F.card.mark === 'line' && ti != null ? lineRock(F.chars[ti].pos) : null };
    log('', F.card.n + ' marks ' + Object.keys(F.marks.hex).length + ' hexes' + (ti != null ? ' (target: ' + F.chars[ti].name + ')' : '') + '.' + (F.marks.rock ? ' A rock stops the line.' : ''));
  });
  var card = F.card, bp = F.boss.pos;
  if (card.safe && F.phase === 'act') {
    F.safe = { hex: {}, dmg: card.lava };
    if (card.safe === 'r12' || card.safe === 'r23') HEXES.forEach(function (h) { var d = dist(h, bp); if (d >= (card.safe === 'r12' ? 1 : 2) && d <= (card.safe === 'r12' ? 2 : 3)) F.safe.hex[key(h)] = 1; });
    else if (card.safe === 'each') F.chars.forEach(function (c, i) { if (c.hp > 0) F.place.push({ kind: 'safe', near: i }); });
    else if (card.safe === 'trail') pickTarget({ tg: 'furthest', n: card.n }, function (ti) { F.trail = ti; F.safe.hex[key(F.chars[ti].pos)] = 1; log('', F.chars[ti].name + ' lays the trail: every hex they move through this round becomes safe.'); });
  }
  if (card.crystalReveal && F.phase === 'act') placeCrystals(card.crystalReveal);
  if (card.soakN && F.phase === 'act') for (var sk = 0; sk < F.chars.length + card.soakN.extra; sk++) F.place.push({ kind: 'soak', ring: card.soakN.rings[sk % card.soakN.rings.length], soak: card.soakN.soak, blast: card.soakN.blast });      // Party Count: characters + N meteors
  if (card.soak && F.phase === 'act') card.soak.forEach(function (sp) { F.place.push({ kind: 'soak', ring: sp[0], soak: sp[1], blast: sp[2], beam: !!sp[3] }); });
  if (card.bombReveal && F.phase === 'act' && F.boss.def.bombs) {
    var light = function (c) {
      var spot = nbs(c.pos).filter(function (h) { return !occupied(h, -1); }).sort(function (x, y) { return dist(x, bp) - dist(y, bp); })[0];
      if (spot) { F.adds.push({ n: 'Bomb', hp: 1, max: 1, pos: spot, bomb: true, fuse: F.boss.def.bombs.fuse }); log('', 'A bomb is lit next to ' + c.name + '.'); }
    };
    if (card.bombReveal === 'each') alive().forEach(light);
    if (card.bombReveal === 'furthest') {          // ties: the players choose (rulebook 9.8.5)
      var fd = Math.max.apply(null, alive().map(function (c) { return dist(c.pos, bp); })), far = alive().filter(function (c) { return dist(c.pos, bp) === fd; });
      if (far.length === 1) light(far[0]);
      else ask(card.n + ': the players choose who the bomb is lit next to', far.map(function (c) { return { label: c.name, val: F.chars.indexOf(c) }; }), function (i) { light(F.chars[i]); });
    }
  }
  if (card.drumReveal && F.phase === 'act' && F.boss.def.drums) {          // War Drums: roll a die for a corner, like the wind; a taken corner rolls again
    placeDrums(card.drumReveal);
  }
  if (card.fireReveal && F.phase === 'act') F.chars.forEach(function (c) { if (c.hp > 0) F.fire[key(c.pos)] = 1; });
  if (card.boulderReveal && F.phase === 'act' && F.boss.def.boulders) {          // Avalanche: a boulder next to him on each of his three front lines
    var fc0 = F.boss.face == null ? 0 : F.boss.face;
    [fc0 + 5, fc0, fc0 + 1].forEach(function (k) { var d = DIRS[k % 6];
      for (var rr = 1; rr <= R; rr++) { var hh = add(F.boss.pos, d, rr); if (!inBoard(hh)) break; if (!occupied(hh, -1)) { F.boulders.push({ pos: hh, dir: d }); log('', 'A boulder appears on his front line.'); break; } } });
  }
  if (alive()[0] && F.chars[F.sel.ci].hp <= 0) F.sel.ci = F.chars.indexOf(alive()[0]);
}
function cap5(c, k) { return !!(V5 && c && c.t6 && c.t6.cap5 === k); }      /* v5 Capstones (2026-12-14): a Trinket that upgrades the class passive or active */
function endRound() {
  F.provoke = 0; F.shimmer = null;
  F.chars.forEach(function (c) {
    var keep = [];
    if (V5 && c.hp > 0 && c.cls === 'Mage') {      // Mage passive: the dice she chose to hold (up to 2) stay for next round
      keep = c.hand.filter(function (d) { return d.held; }).slice(0, cap5(c, 'maelstrom_mind') ? 4 : 2);
      keep.forEach(function (d) { d.held = false; d.kept = true; });
      if (keep.length) log('', c.name + ' keeps ' + keep.map(dieTxt).join(' + ') + ' for next round (Mage passive).');
    }
    if (V5 && c.hp > 0) { var fw = c.hand.filter(function (d) { return d.focus && keep.indexOf(d) < 0; }); fw.forEach(function (d) { d.focus = false; d.kept = true; }); if (fw.length) { keep = keep.concat(fw); log('', c.name + ' keeps ' + fw.map(dieTxt).join(' + ') + ' for next round (Focus Well).'); } }
    c.hand.forEach(function (d) { if (keep.indexOf(d) < 0) c.discard.push(d.c0 || d.c); }); c.hand = keep;
    c.apUsed = false; c.apN = 0; c.allAtk = 0; c.next2 = 0; c.next2n = 0; c.sunUsed = false; c.nextR = 0; c.zeroE = false;
    for (var k in c.stored) (c.stored[k].list || [c.stored[k]]).forEach(function (d) { c.discard.push(d.c0 || d.c); });
    c.stored = {}; c.storeUsed = false; c.mstored = false; c.momUsed = false; c.hgUsed = false; c.dodge = false; c.peg = 0; c.help = 0; c.armor = 0; c.rogueAr = 0; c.flipped = false; c.moved = false; c.next = 0; c.mult = 1; c.chain = {}; c.ramp = {}; c.once = {};
    c.cols = {}; c.called = null; c.markHex = false; c.guard = null; c.dumpE = 0; c.lowBlow = 0; c.cycleUsed = false; c.halfDmg = false;
    c.taunt = false; c.vuln = 0; c.rooted = false; c.hitThis = false; c.mirrorUsed = false; c.passiveUsed = false; c.noPush = false; c.noStagger = false; c.fireproof = false; c.smoke = false; c.noBlight = false; c.openUsed = false; c.halfSoak = false; c.anchorE = false; c.twinMark = null; c.fireTonic = false; c.free = false; c.raw = 0; c.app = 0; c.star = Math.max(0, c.star - 1); c.noStar = false; c.pierce = false; c.bcols = {};
    if (c.hp < 0) c.hp = 0;
  });
  F.slow = 0;
  F.sel.dice = []; F.mode = null; F.plan = null; F.target = null; F.marks = null; F.rt = null; F.tgthex = null; F.safe = null; F.soaks = []; F.trail = null; F.delayed = []; F.force = null; F.noTurn = false; F.bastion = null; F.moonwell = false;
  if (F.exposed && F.round >= F.exposed.round) F.exposed = null;
  if (!alive().length) { F.phase = 'lost'; log('hd', 'The party is defeated.'); return; }
  if (F.card.shuffle) { F.deck = []; log('', 'The boss deck is reshuffled.');
    if (F.boss.def.lava && F.boss.def.lava.ring && F.lavaRing > 0) { F.lavaRing--; log('', F.lavaRing > 0 ? 'The lava closes in: every hex ' + F.lavaRing + ' or more from the center is lava now.' : 'Rage Quit: the whole floor is lava now.'); } }
  F.phase = 'reveal';
}

/* ---------- player actions ---------- */
function tgt() { return F.sel.en != null && F.adds[F.sel.en] ? F.adds[F.sel.en] : null; }
function inRange(c, rg) { if (F.back && !tgt() && onBack(c.pos)) return true; var t = tgt(), d = dist(c.pos, t ? t.pos : F.boss.pos); return d >= rg[0] && d <= rg[1]; }
function enemiesNear(c, n) { return (dist(c.pos, F.boss.pos) <= n ? 1 : 0) + F.adds.filter(function (a) { return dist(c.pos, a.pos) <= n; }).length; }
function costOk(a, dice, c, aid) {
  if (COMBO_N[a.c]) return comboOk(a.c, dice);
  if (dice.length !== 1) return false;
  var raw = dice[0].v, v = raw + (a.store && c.stored[aid] ? c.stored[aid].v : 0), k = a.c;
  if (k === 'any') return true; if (k === 'even') return raw % 2 === 0; if (k === 'odd') return raw % 2 === 1;
  if (k[0] === 'eq') return v === k[1]; if (k[0] === 'lte') return v <= k[1]; if (k[0] === 'gte') return v >= k[1];
  return false;
}
function canUse(ci, aid) {
  var c = F.chars[ci], a = A[aid], dice = selDice(c), e = a.e == null ? 1 : a.e;
  if (c.lowBlow && e > 0 && !a.fx.dumpE) e -= 1;      // Low Blow
  if (F.phase !== 'act') return 'Reveal the boss card first.';
  if (F.place.length) return 'Place the tokens on the board first.';
  if (F.mode) return 'Finish the current move first.';
  if (c.hp <= 0) return c.name + ' is defeated.';
  if (aid === 'seize_orb' && !(F.orb && F.orb.holder == null && same(c.pos, F.orb.pos))) return 'Stand on the Orb to seize it.';
  if (F.orb && F.orb.holder === ci && (a.type === 'Wep' || a.type === 'Cons' || aid === 'strike')) return 'Holding the Orb: only Items and Skills.';
  if (COMBO_N[a.c] ? (a.c === 'straight3' ? dice.length < 3 : a.c === 'sum15' ? (dice.length < 3 || dice.length > 4) : dice.length !== COMBO_N[a.c]) : dice.length !== 1) return COMBO_N[a.c] ? 'Select ' + (a.c === 'straight3' ? '3 or more' : a.c === 'sum15' ? '3 or 4' : COMBO_N[a.c]) + ' dice for ' + costTxt(a) + '.' : 'Select one die to pay the cost.';
  if (c.noYellow && dice.some(function (d) { return d.c === 'Y'; })) return 'No yellow dice this round (Rock Throw).';
  if (!costOk(a, dice, c, aid)) return 'That die does not meet ' + costTxt(a) + '.';
  if (c.energy < e && !(c.free && a.type !== 'Cons') && !(c.zeroE && a.type !== 'Cons') && !(dice[0] && dice[0].freeE) && !(a.fx.repFree && c.once['rf_' + aid])) return 'Not enough Energy.';
  if (V5 && e === 0 && !a.fx.passive && !a.fx.perRound && c.once['e0_' + aid]) return 'A 0-Energy action can be used once per round.';
  if (a.fx.once && c.once[aid]) return 'Once per round.';
  if (a.fx.perRound && (c.once[aid] || 0) >= a.fx.perRound + (a.fx.perRoundCap && cap5(c, a.fx.perRoundCap) ? 1 : 0)) return a.fx.perRound === 2 ? 'Twice per round.' : 'Only ' + a.fx.perRound + ' times per round.';
  if (a.type === 'Cons' && !(c.cons[aid] > 0)) return 'None left in the stack.';
  if (a.fx.fightOnce && c.fonce && c.fonce[aid]) return 'Once per fight.';
  if (a.fx.chain && c.chain[aid] != null && c.chain[aid] + (a.fx.chainUp ? 1 : 0) !== dice[0].v && !(c.t6 && c.t6.rhythm && Math.abs(c.chain[aid] + (a.fx.chainUp ? 1 : 0) - dice[0].v) <= 1)) return a.fx.chainUp ? 'Climbing Chain: the next die must be one higher than the last (' + (c.chain[aid] + 1) + ').' : 'Chain: the die must match the last one spent on it (' + c.chain[aid] + ').';
  if (a.rg && !inRange(c, a.rg)) return 'Out of Range (' + a.rg[0] + (a.rg[1] !== a.rg[0] ? '-' + a.rg[1] : '') + ').';
  return '';
}
function moonAr(o, over, src) { if (over > 0) { o.armor += over; log('', '  ' + (src || 'Moonwell') + ': ' + o.name + ' gains ' + over + ' Armor this round.'); } }      // overheal becomes Armor (Sanctify, Moonwell)
// Holy Burst (proposed 2026-12-15, replaces Twin Prayer when S.v5holy): on the boss, 2N(+B) damage and N healing to each hero next to him;
// on a hero within 1-3, 2N(+B) healing and N damage to each enemy next to that hero. hbBest scores the options for the bot.
function hbOpts(ci) { var c = F.chars[ci], o = []; if (F.boss && F.boss.hp > 0 && dist(c.pos, F.boss.pos) <= 3) o.push('boss'); F.chars.forEach(function (x, i) { if (x.hp > 0 && (i === ci || dist(x.pos, c.pos) <= 3)) o.push(i); }); return o; }
function hbBest(ci, N, big) {
  var best = null;
  hbOpts(ci).forEach(function (v) {
    var sc = 0;
    if (v === 'boss') { sc += big; F.chars.forEach(function (x) { if (x.hp > 0 && dist(x.pos, F.boss.pos) <= 1) sc += Math.min(N, x.max - x.hp) * 1.1; }); }
    else { var x = F.chars[v]; sc += Math.min(big, x.max - x.hp) * 1.1; if (dist(x.pos, F.boss.pos) <= 1) sc += N; (F.adds || []).forEach(function (a) { if (a.pos && !a.bomb && dist(a.pos, x.pos) <= 1) sc += N * 0.5; }); }
    if (!best || sc > best.sc) best = { v: v, sc: sc };
  });
  return best;
}
var TRACE = null;      // test hook (tools/v5move.js): records action uses and moves when set
function useAction(ci, aid) {
  var why = canUse(ci, aid); if (why) { toast(why); return; }
  var c = F.chars[ci], a = A[aid], dice = selDice(c), d0 = dice[0];
  var free = c.free && a.type !== 'Cons'; if (free) c.free = false;
  var freeE = !free && d0.freeE; if (freeE) log('', '  Steadier Aim: this die spends no Energy.');
  var repFree = !free && !freeE && a.fx.repFree && c.once['rf_' + aid]; if (repFree) { freeE = true; log('', '  ' + a.n + ': later uses this round cost 0 Energy.'); }
  if (!free && !freeE && c.zeroE && a.type !== 'Cons' && (a.e == null ? 1 : a.e) > 0) { freeE = true; c.zeroE = false; log('', '  Shadow Dance: this action costs 0 Energy.'); }
  if (V5 && a.e === 0 && !a.fx.passive && !a.fx.perRound) c.once['e0_' + aid] = true;      /* perRound actions (Rage, Equilibrium) count their own uses */
  var refund = !free && !freeE && ((a.fx.refund1 && d0.v === 1) || (a.fx.refundB && (d0.c === 'B' || d0.c === 'W')));      // Capstones: a [1] (Tide Leviathan) or a blue die (Stonehide Behemoth) refunds the Energy
  var costE = a.e == null ? 1 : a.e;
  if (c.lowBlow && costE > 0 && !a.fx.dumpE && !free && !freeE && !refund) { costE -= 1; c.lowBlow = 0; log('', '  Low Blow: this action costs 1 less Energy.'); }
  var paidE = !free && !freeE && !refund ? costE : 0;
  if (!free && !freeE && !refund) c.energy -= costE;
  if (a.fx.dumpE) {      // v5 Energy dump: spend all your remaining Energy, this action included
    c.dumpE = paidE + c.energy; c.energy = 0; log('', '  ' + c.name + ' spends ' + c.dumpE + ' Energy.');
    if (c.t6 && c.t6.lungs && c.dumpE) { c.armor += c.t6.lungs * c.dumpE; log('', '  Iron Lungs: ' + c.name + ' gains ' + c.t6.lungs * c.dumpE + ' Armor this round.'); }
  }
  c.cols = c.cols || {}; dice.forEach(function (x) { c.cols[x.c] = 1; });      // colours spent this round (Prism Edge)
  if (c.t6 && c.t6.cycle && !c.cycleUsed && dice.some(function (x) { return x.v === 1; })) { c.cycleUsed = true; var hc = c.hand.length; draw(c, 1); if (c.hand.length > hc) log('', '  Cycle Charm: ' + c.name + ' draws ' + dieTxt(c.hand[c.hand.length - 1]) + '.'); }
  if (refund) log('', '  Paid with ' + (a.fx.refundB ? 'a blue die' : 'a [1]') + ': the Energy is refunded.');
  log('', c.name + ' uses ' + a.n + ' with ' + dice.map(dieTxt).join(' + ') + (free ? ' (Blank Scroll: no Energy, the die stays)' : '') + '.');
  if (TRACE) TRACE.push({ k: 'use', round: F.round, ci: ci, cls: c.cls, aid: aid, type: a.type, e: paidE, nd: dice.length, adj: dist(c.pos, F.boss.pos) <= 1 });
  if (free) { /* the die stays in hand */ }
  else if (a.fx.linger) { c.hand.splice(c.hand.indexOf(d0), 1); if (dice.length > 1) spend(c, dice.slice(1)); c.lingers.push({ aid: aid, v: d0.v, c: d0.c, c0: d0.c0, diff: dice.length > 1 ? Math.abs(dice[0].v - dice[1].v) : null }); F.sel.dice = []; }
  else if (a.fx.back1 && dice.length > 1) { spend(c, dice.slice(1)); F.sel.dice = []; log('', '  ' + dieTxt(d0) + ' goes back to ' + c.name + "'s hand."); }      // v5 Hundred Fists: one of the dice returns
  else if (!a.fx.keep) { spend(c, dice); F.sel.dice = []; }
  c.rep = !!(a.fx.chain && c.chain[aid] != null);      // Prayer Beads: this use repeats a Chain
  if (a.fx.chain) c.chain[aid] = d0.v;
  if (a.fx.repFree) c.once['rf_' + aid] = true;
  if (a.fx.once) c.once[aid] = true;
  if (a.fx.perRound) c.once[aid] = (c.once[aid] || 0) + 1;
  if (a.fx.fightOnce) { c.fonce = c.fonce || {}; c.fonce[aid] = true; }
  if (a.type === 'Cons') { c.cons[aid]--; c.drank[aid] = (c.drank[aid] || 0) + 1; log('', '  ' + c.cons[aid] + ' left in the stack.'); }
  function finish() {
    COMBO_DICE = dice.length > 1 ? dice.slice() : null;
    runFx(ci, aid, d0.v, d0.c, d0);
    if (dice.some(function (x) { return x.v === 1 || x.v === 6; })) trigger(ci, 'd16');
    if (dice.some(function (x) { return x.v <= 2; })) trigger(ci, 'low');
  }
  if (a.fx.dumpR) {      // Capstone (Dumping red): add any number of extra red dice at no Energy; each adds the red bonus again
    var reds = c.hand.filter(function (x) { return x.c === 'R' && !(c.noYellow && x.c === 'Y'); }).sort(function (x, y) { return x.v - y.v; });
    var dump = function (k) { var dd = reds.slice(0, k); spend(c, dd); c.dumpN = k; if (k) log('', '  ' + c.name + ' adds ' + k + ' red ' + (k === 1 ? 'die' : 'dice') + ' (' + dd.map(dieTxt).join(', ') + '): +' + k * (a.fx.r || 0) + ' damage.'); finish(); };
    if (!reds.length) return dump(0);
    if (AUTO) { var kk = reds.filter(function (x) { return botDieWorth(ci, x) < (a.fx.r || 0) * 0.9; }).length; return dump(kk); }
    ask(a.n + ': add how many extra red dice? (+' + (a.fx.r || 0) + ' each, no Energy)', reds.map(function (x, i) { return { label: String(i), val: i }; }).concat([{ label: String(reds.length), val: reds.length }]), dump);
    return;
  }
  finish();
}
function drumTotal() { var d = F.boss.def.drums; return d ? F.adds.reduce(function (t, a) { return t + (a.drum ? Math.min(d.cap || 99, d.bonus + d.grow * (a.beats || 0)) : 0); }, 0) : 0; }      /* War Drums: each adds bonus, +grow for every round it has stood */
function stagger(c, why, heavy) {      /* v5 Staggered (2026-12-10): 1 less Energy next round, never more than 1. Blast Shield (this round) blocks every source; Iron Pauldron only Heavy hits */
  if (c.noStagger || (heavy && c.staggerProof)) { log('', '  ' + c.name + " can't be Staggered" + (why ? ' (' + why + ')' : '') + '.'); return false; }
  c.lost = Math.max(c.lost || 0, 1); log('', '  ' + (why ? why + ': ' : '') + c.name + ' is Staggered (1 less Energy next round).'); return true;
}
function armorOf(c) { return c.armor + c.baseArmor + (c.still && !c.moved && !(c.stillNoHit && c.hitThis) ? c.still : 0) - 2 * (c.sunder || 0) + (c.bedrock ? Math.min(c.bedrock, c.discard.length) : 0) + (c.t6 && c.t6.ward ? Math.min(c.t6.ward[1], Math.floor((c.t6.ward[2] ? c.discard.filter(function (x) { return x === c.t6.ward[2]; }).length : c.discard.length) / c.t6.ward[0])) : 0); }      /* Ward Stone (Tier 6): Armor from the discard */      /* Sunder: -2 Armor per stack, and below 0 it adds damage taken (decided 2026-11-19) */
function bossDown() {                  // 0 Health: defeated, or the 2nd phase starts (Tide Leviathan: on his back)
  if (F.boss.def.back && !F.back) { startBack(); return true; }
  if (F.boss.def.twins && F.twin && F.twin.hp > 0 && !F.p2) { startGrief(); return true; }
  if (F.boss.def.phases && F.ph < F.boss.def.phases.length - 1) { startNextPhase(); return true; }
  F.phase = 'won'; F.mode = null; F.plan = null; log('hd', F.boss.def.n + ' is defeated in round ' + F.round + '.'); return false;
}
function startNextPhase() {           // Final boss: the 2nd phase rule at every phase change (9.1, 9.11)
  log('hd', F.boss.def.n + ' falls to 0 Health: phase ' + (F.ph + 2) + ' starts. The round ends; untaken actions and overkill are lost.');
  F.mode = null; F.plan = null; endRound();
  F.hpAt = F.hpAt || []; F.hpAt[F.ph + 1] = F.chars.reduce(function (a, c) { return a + Math.max(0, c.hp); }, 0) / F.chars.reduce(function (a, c) { return a + c.max; }, 0);
  F.ph++; F.exposed = null; F.linger = null; F.lmarks = null; F.soaks = []; F.deck = [];
  F.adds = F.adds.filter(function (a) { return a.rock; });      // crystals go; meteor rocks stay
  applyPhase(F.ph);
  log('', F.boss.def.phaseTxt || ''); log('', 'Phase ' + (F.ph + 1) + ' Health ' + F.boss.max + '.');
  if (F.phase !== 'lost') F.phase = 'reveal';
}
function startGrief() {               // a twin falls: the round ends and the survivor fights on (9.9.3)
  var fallen = F.boss.def.n, bd0 = Object.getPrototypeOf(F.boss.def);
  log('hd', fallen + ' falls. The round ends; untaken actions and overkill are lost.');
  F.mode = null; F.plan = null; endRound();
  swapTwin(); F.twin = null; F.p2 = F.boss.tkey; F.twinHard = 0; F.exposed = null; F.linger = null; F.lmarks = null; F.soaks = [];
  var bonus = Math.round(BHPX * bd0.twins.bonus * C.party.length / 2); F.boss.hp += bonus; F.boss.max = Math.max(F.boss.max, F.boss.hp); F.boss.status = {};
  if (bd0.twins[F.p2].attrition) F.boss.def.attrition = bd0.twins[F.p2].attrition;
  F.deck = [];
  log('', F.boss.def.n + ' takes ' + fallen + "'s power: " + bd0.twins[F.p2].griefN + '. Health +' + bonus + ' (now ' + F.boss.hp + ').' + (F.boss.def.attrition ? ' Attrition ' + F.boss.def.attrition + ': every character loses ' + F.boss.def.attrition + ' Health at the end of each round.' : ''));
  if (F.phase !== 'lost') F.phase = 'reveal';
}
function startBack() {
  var b = F.boss, bd = b.def, f = b.face == null ? 0 : b.face, n = F.chars.length;
  log('hd', bd.n + ' falls to 0 Health: phase 2 starts. The round ends; untaken actions and overkill are lost.');
  F.mode = null; F.plan = null; endRound();
  F.back = { f: f }; F.tide = 0; F.rafts = []; F.adds = []; F.breach = null; F.submerged = false; F.exposed = null; F.linger = null; F.lmarks = null; F.crest = null;
  b.max = Math.round(BHPX * (bd.back.two ? bd.back.hp * n / 2 : bd.back.hp)); b.hp = b.max; b.status = {}; b.face = f; b.pos = add([0, 0], DIRS[f], R);
  F.deck = [];
  F.chars.forEach(function (c, i) { if (c.hp <= 0) return; c.swim = false;
    if (onBack(c.pos) && !F.chars.some(function (o, j) { return j < i && o.hp > 0 && same(o.pos, c.pos); })) return;
    var spot = HEXES.filter(function (h) { return onBack(h) && !occupied(h, i); }).sort(function (x, y) { return dist(x, c.pos) - dist(y, c.pos); })[0]; if (spot) c.pos = spot; });
  log('', 'Every tentacle and raft is gone and the arena floods except his back: a strip 3 hexes wide along his spine, his head at the far end. Every character moves onto the closest back hex. Every attack on him from his back reaches him. Pushed off his back = falls in: ' + bd.back.fall + ' Health past Armor and Stagger; climb back on at the start of the next round. Phase 2 Health ' + b.max + '.');
  if (F.phase !== 'lost') F.phase = 'reveal';
}
function checkStage() {               // Stonehide Behemoth: at 2/3 and 1/3 Health a new stage starts (no new phase: the round goes on)
  var b = F.boss, st = b.def.stages; if (!st || b.hp <= 0) return;
  while (F.stage - 1 < st.length && b.hp <= b.max * st[F.stage - 1].at) {
    var g = st[F.stage - 1]; F.stage++;
    b.def.attrition = g.attrition; F.plates = b.def.plating.max; F.extra.push(g.card);
    F.deck.splice(rnd(F.deck.length + 1), 0, g.card);
    log('hd', 'Stage ' + F.stage + ': ' + b.def.n + ' ' + g.txt + ' Every plate grows back (' + F.plates + '), Attrition ' + g.attrition + ', and ' + g.card.n + ' is shuffled into the deck.');
  }
}
function hitBoss(ci, n, src) { hitEnemy(ci, n, src, tgt()); }
function orbLoose() { return !!(F.boss.def.orbPhase && F.orb && F.orb.holder == null); }
function hardened() { var d = F.boss.def; return !!((d.herd && F.adds.length) || d.hardened || (d.shatter && pils().length) || (F.twinHard && F.round <= F.twinHard) || (V5 && (bondOn() || orbLoose()))); }      /* one rule for every halved hit (user 2026-12-25): Bond and the loose Orb make them Hardened; never halved twice */
function explode(bomb, why) {                       // a bomb blast: characters next to it, the boss in full, and chain blasts
  var bd = F.boss.def.bombs, queue = [bomb], done = [];
  while (queue.length) {
    var x = queue.shift(); if (done.indexOf(x) >= 0) continue; done.push(x);
    log('', '  A bomb explodes' + (why ? ' (' + why + ')' : '') + '.');
    F.chars.forEach(function (c) { if (c.hp > 0 && dist(c.pos, x.pos) <= 1) { var t = Math.max(0, bd.dmg - c.armor - c.baseArmor); if (c.halfDmg) t = Math.ceil(t / 2); c.hp -= t; if (t) c.hurt = true; log('', '    ' + c.name + ' takes ' + t + '. Health ' + Math.max(0, c.hp) + '.'); if (c.hp <= 0) log('', '    ' + c.name + ' is defeated.'); } });
    if (dist(F.boss.pos, x.pos) <= 1) { F.boss.hp -= bd.boss; log('', '    ' + F.boss.def.n + ' is caught in the blast: takes ' + bd.boss + '. Health ' + Math.max(0, F.boss.hp) + '.'); }
    F.adds.forEach(function (o) { if (o.bomb && done.indexOf(o) < 0 && dist(o.pos, x.pos) <= 1) { queue.push(o); why = 'set off by the blast'; } });
  }
  F.adds = F.adds.filter(function (o) { return done.indexOf(o) < 0; }); F.sel.en = null;
  if (F.boss.hp <= 0 && F.phase !== 'won') bossDown();
}
function lingersNow() { return !!(F.card.linger && !(F.card.interrupt && F.card.interrupt.drop === 'linger' && F.intr === F.round)); }
function hitEnemy(ci, n, src, add, pierce) {
  var b = F.boss, c = F.chars[ci], note = '';
  if (n > 0) c.hitThis = true;      // Bedrock Charm (no-damage version): dealing damage gives up its Armor this round
  if (F.phase !== 'act' && F.phase !== 'resolve') return;      // phase 2 started mid-action: overkill is lost
  if (F.shimmer && n > 0 && src !== 'Shimmer' && (add || null) === F.shimmer.add && c && c.hp > 0 && c.hp < c.max) { var sh0 = c.hp; c.hp = Math.min(c.max, c.hp + (c.blight > 0 ? Math.floor(F.shimmer.h / 2) : F.shimmer.h)); log('', '  Shimmer: ' + c.name + ' heals ' + (c.hp - sh0) + '.'); }
  if (add && add.bomb) { log('', '  ' + src + ' hits a bomb.'); explode(add, 'hit'); return; }
  if (add && add.hits) {      // crystals and meteor rocks: every hit counts as 1, whatever its damage
    if (n <= 0) return; add.hp -= 1; log('', '  ' + src + ' strikes a ' + add.n + (add.hp <= 0 ? ': it breaks.' : ' (' + add.hp + ' more hit' + (add.hp === 1 ? '' : 's') + ').'));
    if (add.hp <= 0) { F.adds.splice(F.adds.indexOf(add), 1); F.sel.en = null; }
    return;
  }
  if (add) {
    add.hp -= n; log('', '  ' + src + ' deals ' + n + ' to a ' + add.n + (add.hp <= 0 ? ': it is defeated.' : ' (' + add.hp + ' left).'));
    if (add.hp <= 0) { F.adds.splice(F.adds.indexOf(add), 1); F.sel.en = null; if (b.def.herd && !F.adds.length) log('', '  The herd is gone: ' + b.def.n + ' is no longer Hardened.'); }
    return;
  }
  if (F.submerged) { log('', '  ' + b.def.n + ' is under the water: ' + src + ' deals no damage.'); return; }
  if (F.exposed && !c.openUsed && F.boss.def.facing && zone(c.pos, b.pos, b.face) === 'rear' && n > 0) { n += F.exposed.n; c.openUsed = true; note += ' (+' + F.exposed.n + ' from the rear: Opening)'; }
  if (F.card && F.card.interrupt && F.phase === 'act' && F.intr !== F.round && n >= F.card.interrupt.n) { F.intr = F.round; log('', '  INTERRUPTED! ' + src + ' hits for ' + n + ': ' + F.card.interrupt.txt); }      // Interrupt N (user 2026-12-26): counted before Hardened and the like
  if (!V5 && orbLoose() && n > 0) { n = Math.floor(n / 2); note += ' (the Orb is on the ground: halved)'; }
  if (!V5 && bondOn() && n > 0) { n = Math.floor(n / 2); note += ' (Bond: the twins are ' + (F.boss.def.twins.bond === 1 ? 'next to each other' : 'within ' + F.boss.def.twins.bond) + ', halved)'; }
  if (hardened() && pierce) note += ' (ignores Hardened)';
  else if (hardened() && V5) { n = Math.floor(n / 2); note += ' (Hardened' + (bondOn() ? ', Bond' : orbLoose() ? ', the Orb is on the ground' : '') + ': halved)'; }      // v5: every hit halved on its own, so 1-damage hits deal 0 (user 2026-12-19)
  else if (hardened()) { c.raw += n; var ap = Math.floor(c.raw / 2) - c.app; c.app += ap; n = ap; note += ' (Hardened: halved)'; }
  var bz = V5 && b.def.facing && b.face != null ? zone(c.pos, b.pos, b.face) : null;
  if (b.status.open) { n += 1; note += ' (+1 Open Stance)'; }
  if (b.status.bulwark && (!bz || bz === 'front')) { n = Math.max(0, n - 2); note += ' (-2 Bulwark' + (bz ? ', from his front' : '') + ')'; }
  if (b.status.counter && bz === 'front' && n > 0 && c.hp > 0) { c.hp -= 2; c.hurt = true; note += ' (Counter Stance: ' + c.name + ' takes 2)'; }
  if (F.bastion && F.bastion.hp > 0 && n > 0) {      // Bastion rear option (proposed 2026-12-15): hits from his rear count double against the shield
    var brr = S.v5basRear && F.boss.def.facing && F.boss.face != null && zone(c.pos, b.pos, b.face) === 'rear' ? 2 : 1, ab = Math.min(n, Math.ceil(F.bastion.hp / brr)); F.bastion.hp = Math.max(0, F.bastion.hp - ab * brr); n -= ab;
    note += ' (the Bastion absorbs ' + ab + (brr > 1 ? ' from his rear, double' : '') + (F.bastion.hp > 0 ? ', ' + F.bastion.hp + ' left' : ': it shatters') + ')'; }
  if (b.def.plating && n > 0) {      // Plating: each plate takes 1 off every hit; a hit of crack or more (before Plating) cracks a plate
    var raw0 = n; if (F.plates) { n = Math.max(0, n - F.plates); note += ' (Plating ' + F.plates + ': -' + Math.min(raw0, F.plates) + ')'; }
    if (F.plates > 0 && raw0 >= b.def.plating.crack) { F.plates--; note += ', and it cracks a plate (' + F.plates + ' left)'; }
    if (V5 && F.card && F.card.breakable && F.phase === 'act' && F.reinfBroken !== F.round && raw0 >= b.def.plating.crack && !add && dist(c.pos, b.pos) === 1) { F.reinfBroken = F.round; note += '. Reinforce is broken: no plate grows, and the blast is ' + F.card.breakable; }
  }
  b.hp -= n; c.dealt = (c.dealt || 0) + Math.max(0, n);
  if (n > 0) { F.ldd = ci; if (b.status.regen && b.hp > 0) { if (bz === 'rear') note += ' (from his rear: no Regeneration)'; else { b.hp = Math.min(b.max, b.hp + 2); note += ', it heals 2'; } } }
  log('', '  ' + src + ' deals ' + n + note + '. ' + b.def.n + ' is at ' + Math.max(0, b.hp) + '.');
  checkStage();
  if (b.hp <= 0 && F.phase !== 'won') bossDown();
}
function runFx(ci, aid, v, col, die) {
  var c = F.chars[ci], a = A[aid], fx = {}, k;
  for (k in a.fx) fx[k] = a.fx[k];
  if (fx.ifv && v === fx.ifv.v) for (k in fx.ifv) fx[k] = fx.ifv[k];
  var wild = c.wild && col; if (wild) c.wild = c.wild > 1 ? c.wild - 1 : false;
  if (col === 'W') wild = true;
  var isR = col === 'R' || wild, isY = col === 'Y' || wild, isB = col === 'B' || wild;
  var cdice = COMBO_DICE; COMBO_DICE = null; COMBO_LAST = cdice;
  if (cdice) cdice.forEach(function (d) { if (d.c === 'R' || d.c === 'W') isR = true; if (d.c === 'Y' || d.c === 'W') isY = true; if (d.c === 'B' || d.c === 'W') isB = true; });      // a combo: any of its dice gives its color bonus (3.3)
  var pc0 = C && C.party ? C.party[c.pi] : null, pipC = A[aid].type !== 'Cons' ? pipOf(pc0, aid) : null, pipTo = null;      // Smith pip: +1 when paid with that color (11)
  var cdc = CD_COLS; CD_COLS = null;
  if (pipC && ((col && (col === pipC || wild || (cdice && cdice.some(function (d) { return d.c === pipC || d.c === 'W'; })))) || (cdc && (cdc.indexOf(pipC) >= 0 || cdc.indexOf('W') >= 0)))) {
    var hasD = fx.d != null || fx.dv, hasAr = fx.ar || fx.arPer, hasHl = fx.hl || fx.hlSelf, hasMv = fx.mv || fx.mvv;
    if (fx.sp === 'help') { pipTo = 'help'; fx.hN += 1; } else      // the part with a color bonus, else the damage, else the first number (user 2026-12-19)
    pipTo = (fx.nx && fx.nx[1]) ? 'nx' : (fx.r && hasD) ? 'd' : (fx.b && hasAr) ? 'ar' : (fx.b && hasHl) ? 'hl' : (fx.y && hasMv) ? 'mv' : hasD ? 'd' : fx.nx ? 'nx' : hasAr ? 'ar' : hasHl ? 'hl' : hasMv ? 'mv' : null;
    if (pipTo) log('', '  Smith pip (' + pipC + '): +1.');
  }
  if (pipTo === 'nx') fx.nx = [fx.nx[0] + 1, fx.nx[1], fx.nx[2]];
  if (pipTo === 'ar' && fx.ar) fx.ar += 1;
  if (pipTo === 'hl' && fx.hl) fx.hl += 1;
  if (fx.omniB != null) { if (!isR) delete fx.d; if (isB) { fx.hl = fx.omniB; fx.b = 0; } if (isY) { fx.mv = fx.omniY; fx.y = 0; } }      // Omni-orb: the die's color picks the effect (a Wild die gives all three)
  if (fx.selfFirst && fx.self) { c.hp -= fx.self; c.hurt = true; log('', '  ' + c.name + ' takes ' + fx.self + ' first.'); }
  if (fx.colorHits) fx.times = c.ccHits || 1;
  if (fx.arHalfV) fx.ar = Math.ceil(v / 2);      // Bulwark Stance: half [?], rounded up
  if (fx.arV) fx.ar = v;      // [?] Armor (Bulwark Stance [3-], 2026-12-15)
  if (fx.perHand) { fx.d = (fx.d || 0) + fx.perHand * c.hand.length; log('', '  ' + c.hand.length + ' dice in hand: ' + fx.d + ' damage.'); }      // Capstone: damage per die in hand as it resolves      // Colorcast: one hit per color that filled it
  var hasEffect = fx.d != null || fx.dv || fx.ar || fx.hl || fx.mv || fx.mvv, mult = 1;
  if (hasEffect && c.mult > 1) { mult = c.mult; c.mult = 1; }
  var peg = 0; if (hasEffect && c.peg && !fx.peg) { peg = c.peg; c.peg = 0; log('', '  Pegasian Shoes: +' + peg + ' to each number of this action.'); }      // added once, after doubling or tripling
  /* Helping Hand (user 2026-12-26): +N once, to the damage of the first hit, else the Armor, else the healing */
  var helpTo = !c.help ? null : (fx.d != null || fx.dv || fx.sp === 'shimmer') ? 'd' : (fx.ar || fx.sp === 'roar' || fx.sp === 'seqward' || fx.sp === 'stoneform') ? 'ar' : (fx.hl || fx.sp === 'twinprayer' || fx.sp === 'holyburst') ? 'hl' : null;
  function helped(k) { if (helpTo !== k || !c.help) return 0; var hN = c.help; c.help = 0; log('', '  Helping Hand: +' + hN + (k === 'd' ? ' damage.' : k === 'ar' ? ' Armor.' : ' healing.')); return hN; }
  function doDamage() {
    if (fx.d == null && !fx.dv) return;
    if (fx.sp === 'acid') return;
    if (fx.drg && !inRange(c, fx.drg)) { log('', '  Not next to the boss: no damage.'); return; }
    var per = (fx.d || 0) + (fx.dv ? v : 0) + (isR && !fx.flat ? (fx.r || 0) : 0);
    if (pipTo === 'd') per += 1;
    if (fx.perDiff && cdice && cdice.length >= 2) { var dd0 = Math.abs(cdice[0].v - cdice[1].v); per += fx.perDiff * dd0; log('', '  Dice Difference ' + dd0 + ': +' + fx.perDiff * dd0 + '.'); }
    if (V5 && !fx.flat) {      // class passives that add damage (v5, section 6)
      var ranged = !!(a.rg && a.rg[0] >= 2), tpos = tgt() ? tgt().pos : F.boss.pos;
      if (ranged && c.nextR) { per += c.nextR; log('', '  Disengage: +' + c.nextR + '.'); c.nextR = 0; }
      var hexFrom = cap5(c, 'eagle_eye') ? 1 : 3;      // Capstone Eagle Eye: +1 per hex past 1
      if (c.cls === 'Archer' && ranged && dist(c.pos, tpos) > hexFrom) { per += dist(c.pos, tpos) - hexFrom; log('', '  Archer passive' + (hexFrom === 1 ? ' (Eagle Eye)' : '') + ': +' + (dist(c.pos, tpos) - hexFrom) + ' for the distance.'); }
      var rip = cap5(c, 'riptide');      // Capstone Riptide: the first two attacks after a move, +2 (+2 more from the rear)
      if (c.cls === 'Rogue' && c.moved && (c.apN || 0) < (rip ? 2 : 1)) { var rr = !tgt() && F.boss.def.facing && F.boss.face != null && zone(c.pos, F.boss.pos, F.boss.face) === 'rear'; var rb5 = rip ? (rr ? 4 : 2) : (rr ? 2 : 1); per += rb5; c.apN = (c.apN || 0) + 1; c.apUsed = true; log('', '  Rogue passive' + (rip ? ' (Riptide)' : '') + ': +' + rb5 + (rr ? ' (moved, from the rear)' : ' (moved)') + '.'); }
      if (c.cls === 'Barbarian' && c.hurtLast) { var mf = cap5(c, 'mountains_fury'); if (!c.apUsed) { per += mf ? 3 : 1; c.apUsed = true; log('', '  Barbarian passive' + (mf ? " (Mountain's Fury)" : '') + ': +' + (mf ? 3 : 1) + ' (took damage last round).'); } else if (mf) { per += 1; log('', "  Mountain's Fury: +1."); } }
      if (c.allAtk) { per += c.allAtk; log('', '  Quarry Rage: +' + c.allAtk + '.'); }
      if (c.next2n > 0) { per += c.next2; c.next2n--; log('', '  Summit Sight: +' + c.next2 + '.'); }
      if (F.provoke) { per += F.provoke; log('', '  Provoke: +' + F.provoke + '.'); }
      if (cap5(c, 'maelstrom_mind') && cdice && cdice.some(function (x) { return x.kept; })) { per += S.v5capN.maelstrom; log('', '  Maelstrom Mind: +' + S.v5capN.maelstrom + ' (paid with a held die).'); }
    }
    if (fx.still && !c.moved) per += fx.still;
    if (fx.perDie && cdice) { per += fx.perDie * cdice.length; log('', '  ' + cdice.length + ' dice: +' + fx.perDie * cdice.length + '.'); }
    if (fx.dmgPerDisc) { var dpd = Math.min(fx.dmgPerDisc[1], Math.floor(fx.dmgPerDisc[0] * c.discard.length)); per += dpd; log('', '  ' + c.discard.length + ' dice in the discard: +' + dpd + '.'); }
    if (fx.perColor) { var ncol = Object.keys(c.cols || {}).length; per += fx.perColor * ncol; log('', '  ' + ncol + ' colour' + (ncol === 1 ? '' : 's') + ' spent this round: +' + fx.perColor * ncol + '.'); }
    if (fx.dumpE) { per += fx.dumpE * (c.dumpE || 0); c.dumpE = 0; }
    if (!fx.flat && c.called && die && die.v === c.called.v) { per += c.called.n; log('', '  Called Shot (' + c.called.v + '): +' + c.called.n + '.'); }
    if (!fx.flat && c.markHex && a.rg && a.rg[0] >= 2) { var mh = Math.max(0, dist(c.pos, tgt() ? tgt().pos : F.boss.pos) - 2); if (mh) { per += mh; log('', "  Hunter's Mark: +" + mh + '.'); } }
    if (LINGER && c.t6 && c.t6.reson) { per += c.t6.reson; log('', '  Resonance: +' + c.t6.reson + '.'); }
    if (!fx.flat) per += (isY ? (fx.yd || 0) : 0) + (isB ? (fx.bd || 0) : 0);      // yellow / blue damage bonuses
    if (fx.rearX && !tgt() && F.boss.def.facing && zone(c.pos, F.boss.pos, F.boss.face) === 'rear') { per *= fx.rearX; log('', "  From the boss's rear: x" + fx.rearX + '.'); }
    if (fx.dumpR && c.dumpN) { per += (fx.r || 0) * c.dumpN; c.dumpN = 0; }      // Dumping red: each extra red die adds the red bonus again
    if (fx.armDmg) { F.delayed.push({ ci: ci, kind: 'slam', mult: fx.armDmg, n: a.n, boss: !tgt(), tkey: F.boss.tkey }); log('', '  ' + c.name + ' braces: after the boss acts this round, ' + a.n + ' deals damage equal to their Armor if they are next to it.'); return; }      // Capstone: Shield Slam (retaliation)
    if (fx.behind && !tgt() && F.boss.def.facing && onRearLine(c.pos)) { per *= fx.behind; log('', '  Directly behind ' + F.boss.def.n + ': damage ×' + fx.behind + '.'); }      // Capstone: Move before
    if (fx.ally && F.chars.some(function (o, oi) { return oi !== ci && o.hp > 0 && dist(o.pos, c.pos) === 1; })) { per += fx.ally; log('', '  Next to an ally: +' + fx.ally + '.'); }
    if (fx.low && c.hp * 2 <= c.max) per += fx.low;
    if (!fx.flat && c.t6) { if (c.t6.six && v === 6) per += c.t6.six; if (c.t6.chainB && fx.chain && c.rep) per += c.t6.chainB; if (c.t6.anchor && !c.moved) per += c.t6.anchor; if (c.t6.mom && c.moved && !c.momUsed) { per += c.t6.mom; c.momUsed = true; } }      // Tier 6 Lane Trinkets
    if (fx.miss) per += fx.miss * Math.max(0, c.max - c.hp);                                        // Capstone: +1 per missing Health
    if (fx.hexStill && !c.moved) per += fx.hexStill * dist(c.pos, tgt() ? tgt().pos : F.boss.pos);   // Capstone: +N per hex to the target if you haven't moved
    if ((fx.rear || fx.flank) && !tgt() && F.boss.def.facing) { var zz = zone(c.pos, F.boss.pos, F.boss.face); if (zz === 'rear') per += fx.rear || 0; if (zz === 'flank') per += fx.flank || 0; }
    if (fx.perHex) { var ph = Math.max(0, dist(c.pos, tgt() ? tgt().pos : F.boss.pos) - 2) * fx.perHex; if (ph) { per += ph; log('', '  ' + (ph / fx.perHex) + ' hex' + (ph === fx.perHex ? '' : 'es') + ' past 2: +' + ph + '.'); } }
    if (fx.moved && c.moved) per += fx.moved[0] + (isY ? fx.moved[1] : 0);
    if (fx.ramp) { per += c.ramp[aid] || 0; c.ramp[aid] = (c.ramp[aid] || 0) + 1; }
    if (!fx.flat) per += c.power;
    var targets = [tgt()], pr = c.pierce; c.pierce = false;
    if (fx.stay) F.delayed.push({ ci: ci, kind: 'stay', hex: (tgt() ? tgt().pos : F.boss.pos).slice(), dmg: fx.stay, n: a.n, boss: !tgt() });
    if (fx.ifMoves) F.delayed.push({ ci: ci, kind: 'moved', dmg: fx.ifMoves, n: a.n, boss: !tgt() });
    if (fx.aoe) {
      targets = F.adds.filter(function (x) { return dist(c.pos, x.pos) <= fx.aoe; });
      if (dist(c.pos, F.boss.pos) <= fx.aoe) targets.unshift(null);
      if (!targets.length) log('', '  No enemy within ' + fx.aoe + ': no damage.');
    }
    targets.forEach(function (t, ti) {
      for (var i = 0; i < (fx.times || 1); i++) {
        var h = per; if (ti === 0 && i === 0 && c.next) { h += c.next; c.next = 0; }
        if (F.phase !== 'won') hitEnemy(ci, h * mult + (ti === 0 && i === 0 ? peg + helped('d') : 0), a.n, t, pr);
      }
    });
  }
  if (fx.sp === 'twinstep') { c.twinMark = c.pos.slice(); log('', '  Twinned Step: a marker is set here. Return to it free any time this round.'); }
  var n = (fx.mv || 0) + (fx.mvv ? v : 0) + (fx.mvDiff && cdice && cdice.length >= 2 ? Math.abs(cdice[0].v - cdice[1].v) : 0);
  if (n && !fx.flat) n += (isY ? (fx.y || 0) : 0) + c.speed + (pipTo === 'mv' ? 1 : 0);
  n *= mult; if (n && peg) n += peg;
  if (n && fx.mvFirst) startMove(ci, n, { then: doDamage }); else doDamage();
  if (fx.ar) {
    var ar = fx.ar + (isB ? (fx.b || 0) : 0);
    if (fx.arDiscard && c.discard.length >= fx.arDiscard[0]) ar += fx.arDiscard[1];
    if (fx.arAdjEnemy) ar += fx.arAdjEnemy * enemiesNear(c, 1);
    if (fx.arPerDiscard) ar += Math.min(fx.arPerDiscard[1], Math.floor(fx.arPerDiscard[0] * c.discard.length));
    var hx = helped('ar'); c.armor += hx;
    c.armor += ar * mult + peg; log('', '  ' + c.name + ' gains ' + (ar * mult + peg) + ' Armor this round.');
    if (fx.allyArSame) F.chars.forEach(function (o, i) { if (i !== ci && o.hp > 0 && dist(o.pos, c.pos) === 1) { o.armor += ar * mult + peg; log('', '  ' + o.name + ' gains ' + (ar * mult + peg) + ' Armor.'); } });
    warriorShare(ci, ar * mult + peg + hx);
    if (fx.allyAr) F.chars.forEach(function (o, i) { if (i !== ci && o.hp > 0 && dist(o.pos, c.pos) >= 1 && dist(o.pos, c.pos) <= (fx.allyRg || 1)) { o.armor += fx.allyAr; log('', '  ' + o.name + ' gains ' + fx.allyAr + ' Armor.'); } });
  }
  if (fx.hl) {
    var amt = (fx.hl + (fx.hlv ? v : 0) + (isB ? (fx.b || 0) : 0) + (fx.hlDisc ? fx.hlDisc * Math.min(fx.hlDiscN || 99, c.discard.length) : 0)) * mult + peg + (A[aid].type === 'Cons' ? 0 : (c.rosary || 0) + ((c.t6 && c.t6.mend) || 0)) + helped('hl');      /* Mender's Charm: heals +N (not Consumables) */      /* the Rosary boosts healing actions, not potions */
    var opts = F.chars.map(function (o, i) { return { o: o, i: i }; }).filter(function (x) { return x.o.hp > 0 && (x.i === ci || dist(x.o.pos, c.pos) <= (fx.hrg != null ? fx.hrg : 3)); });
    ask('Heal ' + amt + ': who?', opts.map(function (x) { return { label: x.o.name + ' (' + x.o.hp + '/' + x.o.max + ')', val: x.i }; }), function (i) {
      var o = F.chars[i], before = o.hp; if (c.rosary && A[aid].type !== 'Cons' && o.blight > 0) { o.blight--; log('', '  The Rosary removes 1 Blight from ' + o.name + '.'); }
      var ha = o.blight > 0 ? Math.floor(amt / 2) : amt; /* Blight halves healing (3.2) */ o.hp = Math.min(o.max, o.hp + ha);
      if (F.moonwell && before + ha > o.max) moonAr(o, before + ha - o.max); else if (fx.overAr) { var ovh = Math.floor(Math.max(0, before + ha - o.max) * fx.overAr); if (ovh > 0) { o.armor += ovh; log('', '  Overheal: ' + o.name + ' gains ' + ovh + ' Armor this round.'); } }      // Capstone: healing past full becomes Armor
      log('', '  ' + o.name + ' heals ' + (o.hp - before) + (ha < amt ? ' (Blight halves it)' : '') + '.'); if (c.t6 && c.t6.mend && i !== ci && A[aid].type !== 'Cons') log('', "  Mender's Charm: " + o.name + ' may move 1 (use Tools to place them).');
      if (fx.revive && o.discard && o.discard.length) { var rvc = o.discard.splice(rnd(o.discard.length), 1)[0], rvd = { id: F.dieId++, v: roll(rvc), c: rvc }; o.hand.push(rvd); log('', '  ' + o.name + ' rerolls a die from the discard: ' + dieTxt(rvd) + '.'); }
      if (fx.scorchT) stagger(o, 'Cauterizing Sigil');
    });
  }
  if (fx.arB && isB) { c.armor += fx.arB * mult; c.bcols.B = 1; log('', '  ' + c.name + ' gains ' + fx.arB * mult + ' Armor this round (blue die).'); }
  if (fx.peg) { c.peg = fx.peg[0] + (isY ? fx.peg[1] : 0); log('', '  Next action this round: +' + c.peg + ' to each of its numbers.'); }
  if (fx.nx) { var nb = fx.nx[0] + (isR ? fx.nx[1] : 0) + (isY ? fx.nx[2] : 0); c.next += nb; log('', '  Next attack this round: +' + c.next + '.'); }
  if (fx.nxRng) { c.nextR = (c.nextR || 0) + fx.nxRng; log('', '  Next ranged attack this round: +' + c.nextR + '.'); }
  if (fx.sp === 'roar') {      // Bracing Roar: 2 Armor per character within 2, the boss included (up to 4), +1 blue
    var near = 1 + (dist(c.pos, F.boss.pos) <= 2 ? 1 : 0) + F.chars.filter(function (o, oi) { return oi !== ci && o.hp > 0 && dist(o.pos, c.pos) <= 2; }).length;      // the Warrior, the boss and each ally within 2
    near = Math.min(fx.nCap || 99, near);      // counts up to 4 characters, so up to 8(+B)
    var ra = fx.arPer * near + (isB ? (fx.b || 0) * (fx.bPer ? near : 1) : 0) + (pipTo === 'ar' ? 1 : 0) + helped('ar');
    c.armor += ra; log('', '  Bracing Roar: ' + near + ' within 2, ' + c.name + ' gains ' + ra + ' Armor this round.'); warriorShare(ci, ra);
    if (isB) c.bcols.B = 1;
  }
  if (fx.sp === 'seqward') {      // Specialty Shop: Armor per die in the straight
    var nsq = cdice ? cdice.length : 3, sa2 = fx.ars * nsq + (isB ? (fx.b || 0) : 0) + helped('ar');      // the colour bonus counts once
    c.armor += sa2; log('', '  Sequence Ward: ' + nsq + ' dice, ' + c.name + ' gains ' + sa2 + ' Armor this round.'); warriorShare(ci, sa2); if (isB) c.bcols.B = 1;
  }
  if (fx.sp === 'shimmer') {      // Specialty Shop (2026-12-16): deal N; every attack on that enemy this round heals the attacker
    var shT = tgt(); hitEnemy(ci, fx.shN + (pipTo === 'd' ? 1 : 0) + helped('d'), 'Shimmer', shT && shT !== F.boss ? shT : undefined);
    F.shimmer = { h: fx.shN + (isB ? fx.shB : 0), add: shT && shT !== F.boss ? shT : null };
    log('', '  Shimmer: every attack on ' + (F.shimmer.add ? 'the ' + F.shimmer.add.n : F.boss.def.n) + ' this round heals the attacker ' + F.shimmer.h + '.'); if (isB) c.bcols.B = 1;
  }
  if (fx.sp === 'holyburst') {
    var hN = fx.hbN, hBig = 2 * hN + (isB ? fx.b : 0) + (pipTo === 'hl' ? 1 : 0) + helped('hl');
    var hbGo = function (v) {
      if (v === 'boss') {
        log('', '  Holy Burst strikes ' + F.boss.def.n + '.'); hitEnemy(ci, hBig, 'Holy Burst');
        F.chars.forEach(function (x) { if (x.hp > 0 && dist(x.pos, F.boss.pos) <= 1) { var b0 = x.hp, h = x.blight > 0 ? Math.floor(hN / 2) : hN; x.hp = Math.min(x.max, x.hp + h); if (F.moonwell) moonAr(x, b0 + h - x.max); log('', '  ' + x.name + ' heals ' + (x.hp - b0) + ' (Holy Burst).'); } });
      } else {
        var x = F.chars[v], b0 = x.hp, h = x.blight > 0 ? Math.floor(hBig / 2) : hBig; x.hp = Math.min(x.max, x.hp + h); if (F.moonwell) moonAr(x, b0 + h - x.max); log('', '  Holy Burst: ' + x.name + ' heals ' + (x.hp - b0) + '.');
        if (F.boss && F.boss.hp > 0 && dist(x.pos, F.boss.pos) <= 1) hitEnemy(ci, hN, 'Holy Burst');
        (F.adds || []).slice().forEach(function (a) { if (a.pos && !a.bomb && dist(a.pos, x.pos) <= 1 && F.adds.indexOf(a) >= 0) hitEnemy(ci, hN, 'Holy Burst', a); });
      }
    };
    var hOpts = hbOpts(ci);
    if (AUTO) { var hb = hbBest(ci, hN, hBig); if (hb) hbGo(hb.v); }
    else if (hOpts.length) ask('Holy Burst (' + hBig + ' / ' + hN + '): target?', hOpts.map(function (v) { return v === 'boss' ? { label: F.boss.def.n + ': ' + hBig + ' damage, heal heroes next to him ' + hN, val: 'boss' } : { label: F.chars[v].name + ' (' + F.chars[v].hp + '/' + F.chars[v].max + '): heal ' + hBig + ', ' + hN + ' to enemies next to them', val: v }; }), hbGo);
  }
  if (fx.sp === 'twinprayer') {
    var hs = fx.hlSelf + (isB ? fx.b : 0) + (pipTo === 'hl' ? 1 : 0) + helped('hl'), ha2 = fx.hlAlly + (isB ? fx.b : 0);
    var hb0 = c.hp, hsa = c.blight > 0 ? Math.floor(hs / 2) : hs; c.hp = Math.min(c.max, c.hp + hsa); if (F.moonwell) moonAr(c, hb0 + hsa - c.max); log('', '  ' + c.name + ' heals ' + (c.hp - hb0) + '.');
    var allies = F.chars.map(function (o, i) { return { o: o, i: i }; }).filter(function (x) { return x.i !== ci && x.o.hp > 0 && dist(x.o.pos, c.pos) <= 3; });
    if (allies.length) ask('Twin Prayer: heal which ally for ' + ha2 + '?', allies.map(function (x) { return { label: x.o.name + ' (' + x.o.hp + '/' + x.o.max + ')', val: x.i }; }), function (i) { var o = F.chars[i], b0 = o.hp, ha3 = o.blight > 0 ? Math.floor(ha2 / 2) : ha2; o.hp = Math.min(o.max, o.hp + ha3); if (F.moonwell) moonAr(o, b0 + ha3 - o.max); log('', '  ' + o.name + ' heals ' + (o.hp - b0) + '.'); });
    else log('', '  No ally within 3 to heal.');
  }
  if (fx.addsNear) F.adds.filter(function (x) { return dist(x.pos, F.boss.pos) === 1; }).forEach(function (x) { if (F.phase !== 'won') hitEnemy(ci, fx.addsNear, a.n, x); });
  if (fx.markHex) { c.markHex = true; log('', "  Hunter's Mark: ranged attacks this round deal +1 per hex past 2."); }
  if (fx.self && !fx.selfFirst) { c.hp -= fx.self; c.hurt = true; log('', '  ' + c.name + ' takes ' + fx.self + '.'); }
  if (fx.vuln) c.vuln += fx.vuln;
  if (fx.noPush) c.noPush = true;
  if (fx.noStagger) c.noStagger = true;
  if (fx.noStar) c.noStar = true;
  if (fx.fireproof) c.fireproof = true;
  if (fx.halfSoak) c.halfSoak = true;
  if (fx.anchorE) c.anchorE = true;
  if (n && !fx.mvFirst && F.phase !== 'won') startMove(ci, n, {});
  if (isR && !fx.flat && fx.r && (fx.d != null || fx.dv)) c.bcols.R = 1;
  if (isY && !fx.flat && ((fx.y && n) || (fx.nx && fx.nx[2]) || (fx.moved && fx.moved[1] && c.moved))) c.bcols.Y = 1;
  if (isB && fx.b && (fx.ar || fx.hl || fx.aar)) c.bcols.B = 1;
  if (isR && fx.nx && fx.nx[1]) c.bcols.R = 1;
  if (Object.keys(c.bcols).length >= 2) trigger(ci, 'two');
  if (fx.sp === 'stoneform') c.armor += helped('ar');
  if (fx.sp) special(ci, aid, fx, v, col, die);
}
function special(ci, aid, fx, v, col, die) {
  var c = F.chars[ci];
  switch (fx.sp) {
    case 'split':
      if (v === 1) { addDie(c, 1); addDie(c, 1); break; }
      var o = []; for (var x = 1; x <= v / 2; x++) o.push({ label: x + ' + ' + (v - x), val: x });
      ask('Split the ' + v + ' into two dice', o, function (x) { addDie(c, x); addDie(c, v - x); });
      break;
    case 'adjust1':
      var oo = []; if (die.v < 6) oo.push({ label: 'Raise to ' + (die.v + 1), val: 1 }); if (die.v > 1) oo.push({ label: 'Lower to ' + (die.v - 1), val: -1 });
      ask('Equilibrium', oo, function (d) { die.v += d; log('', '  The die is now ' + dieTxt(die) + '.'); });
      break;
    case 'rage': die.v = roll(die.c); c.hp -= 1; c.hurt = true; log('', '  Rerolled to ' + dieTxt(die) + '; ' + c.name + ' takes 1.'); break;
    case 'taunt': c.taunt = true; log('', '  ' + c.name + ' Taunts: targeted abilities hit them this round.'); break;
    case 'add6': addDie(c, 6); break;
    case 'add6free': addDie(c, 6); if (c.hand.length && c.hand[c.hand.length - 1].v === 6) c.hand[c.hand.length - 1].freeE = true; log('', '  The next action that uses this [6] spends no Energy this round.'); break;
    case 'triple': c.mult = 3; log('', '  Next action this round has triple effect.'); break;
    case 'adjust2':
      var o2 = []; if (die.v <= 4) o2.push({ label: 'Raise to ' + (die.v + 2), val: 2 }); if (die.v >= 3) o2.push({ label: 'Lower to ' + (die.v - 2), val: -2 });
      if (!o2.length) { log('', '  Balance: no change possible.'); break; }
      ask('Balance', o2, function (d) { die.v += d; log('', '  The die is now ' + dieTxt(die) + '.'); });
      break;
    case 'double': c.mult = 2; log('', '  Next action this round has double effect.'); break;
    case 'reroll1': F.mode = { k: 'reroll', ci: ci, left: 1 }; break;
    case 'reroll2': F.mode = { k: 'reroll', ci: ci, left: 2 }; break;
    case 'salvage':
      for (var i = 0; i < 2 && c.discard.length; i++) { var cc = c.discard.splice(rnd(c.discard.length), 1)[0]; c.hand.push({ id: F.dieId++, v: roll(cc), c: cc }); }
      log('', '  Salvaged dice from the discard.'); break;
    case 'teleport': startMove(ci, fx.tp, { tp: true, exact: fx.exact, adjBoss: fx.adjBoss, rear: fx.rearTp, nocount: aid === 'blip' }); break;
    case 'acid':
      F.chars.forEach(function (o, i) { if (i !== ci && o.hp > 0 && dist(o.pos, c.pos) === 1) { o.hp -= fx.d; log('', '  ' + o.name + ' takes ' + fx.d + ' from Acid Blast.'); } });
      F.adds.filter(function (x) { return dist(c.pos, x.pos) === 1; }).forEach(function (x) { hitEnemy(ci, fx.d, 'Acid Blast', x); });
      if (dist(c.pos, F.boss.pos) === 1) hitEnemy(ci, fx.d, 'Acid Blast', null);
      break;
    case 'slow': log('', "  The boss's next Move is " + (v === 4 ? 3 : 1) + ' shorter (minimum 1): shorten it by hand when the boss acts.'); break;
    case 'addany':
      ask('Add a die showing', [1, 2, 3, 4, 5, 6].map(function (x) { return { label: String(x), val: x }; }), function (x) { addDie(c, x); }); break;
    case 'seize': F.orb.holder = ci; F.orb.streak = 0; log('', '  ' + c.name + ' seizes the Orb of Omnipotence: ' + F.boss.def.n + ' takes full damage while it is held.'); break;
    case 'eruption':
      var ed = dist(c.pos, (tgt() ? tgt().pos : F.boss.pos)), ev = (V5 ? { 1: 11, 2: 8, 3: 5 } : { 1: 10, 2: 7, 3: 4 })[ed] || 0;      // v5: on the curve (2026-12-08)
      hitEnemy(ci, ev + c.next, A[aid].n, tgt(), c.pierce); c.next = 0; c.pierce = false; break;
    case 'draw2': { var hn2 = c.hand.length; draw(c, 2); log('', '  ' + c.name + ' draws ' + (c.hand.length - hn2) + ' dice.'); break; }
    case 'lowblow': c.lowBlow = 1; log('', '  Low Blow: ' + c.name + "'s next action this round costs 1 less Energy."); break;
    case 'banner': {
      var bnN = fx.bn + ((col === 'R' || col === 'W') ? fx.bnR || 0 : 0), bnA = F.chars.filter(function (o, oi) { return oi !== ci && o.hp > 0 && dist(o.pos, c.pos) === 1; });
      if (!bnA.length) log('', '  Rally Banner: no ally next to ' + c.name + '.');
      bnA.forEach(function (o) { o.next += bnN; log('', '  ' + o.name + "'s next attack this round: +" + bnN + '.'); });
      break; }
    case 'laststand': c.taunt = true; c.halfDmg = true; log('', '  Last Stand: ' + c.name + ' taunts and takes half damage this round (rounded up).'); break;
    case 'counterweight': {
      var others = c.hand.filter(function (x) { return x !== die; });
      if (!others.length) { log('', '  Counterweight: no other die in hand.'); break; }
      ask('Counterweight: set which die to ' + (7 - v) + '?', others.map(function (x) { return { label: dieTxt(x), val: x.id }; }), function (id) { var x = c.hand.filter(function (y) { return y.id === id; })[0]; if (x) { x.v = 7 - v; log('', '  ' + c.name + "'s die is now " + dieTxt(x) + '.'); } });
      break; }
    case 'secondwind': {
      var swd = LINGER ? LINGER.diff : (COMBO_LAST && COMBO_LAST.length >= 2 ? Math.abs(COMBO_LAST[0].v - COMBO_LAST[1].v) : 0);
      var swB = LINGER ? (col === 'B' || col === 'W') : !!(COMBO_LAST && COMBO_LAST.some(function (x) { return x.c === 'B' || x.c === 'W'; }));
      var sh = Math.floor((swd || 0) / 2) + (swB ? fx.b || 0 : 0);
      var sb0 = c.hp; c.hp = Math.min(c.max, c.hp + (c.blight > 0 ? Math.floor(sh / 2) : sh)); log('', '  Second Wind: ' + c.name + ' heals ' + (c.hp - sb0) + '.');
      break; }
    case 'slow2': F.slow = 2; log('', '  The boss is Slowed: its moves this round are 2 shorter (never below 1).'); break;
    case 'sanctuary': {
      var sa = fx.hlA + ((col === 'B' || col === 'W') ? fx.b || 0 : 0);
      var nearA = F.chars.filter(function (o, oi) { return oi !== ci && o.hp > 0 && dist(o.pos, c.pos) === 1; });
      if (!nearA.length) log('', '  Sanctuary: no ally next to ' + c.name + '.');
      nearA.forEach(function (o) { var b0 = o.hp; o.hp = Math.min(o.max, o.hp + (o.blight > 0 ? Math.floor(sa / 2) : sa)); log('', '  ' + o.name + ' heals ' + (o.hp - b0) + '.'); });
      break; }
    case 'grapple': {
      var ga = F.chars.map(function (o, i) { return { o: o, i: i }; }).filter(function (x) { return x.i !== ci && x.o.hp > 0 && dist(x.o.pos, c.pos) <= 3; });
      if (!ga.length) { log('', '  Grappling Hook: no ally within 3.'); break; }
      ask('Grappling Hook: move which ally up to 2?', ga.map(function (x) { return { label: x.o.name, val: x.i }; }), function (i) { log('', '  ' + c.name + ' pulls ' + F.chars[i].name + ': move them up to 2.'); startMove(i, 2, { nocount: true }); });
      break; }
    case 'shared': {
      var shA = F.chars.map(function (o, i) { return { o: o, i: i }; }).filter(function (x) { return x.i !== ci && x.o.hp > 0; });
      var shN = fx.sh + ((col === 'R' || col === 'W') ? fx.shR || 0 : 0);
      if (!shA.length) { log('', '  Shared Strength: no ally.'); break; }
      ask('Shared Strength: whose next attack gets +' + shN + '?', shA.map(function (x) { return { label: x.o.name, val: x.i }; }), function (i) { F.chars[i].next += shN; log('', '  ' + F.chars[i].name + "'s next attack this round: +" + shN + '.'); });
      break; }
    case 'intervene': {
      var ia = F.chars.map(function (o, i) { return { o: o, i: i }; }).filter(function (x) { return x.i !== ci && x.o.hp > 0; });
      if (!ia.length) { log('', '  Intervene: no ally.'); break; }
      ask('Intervene: guard which ally?', ia.map(function (x) { return { label: x.o.name, val: x.i }; }), function (i) { c.guard = i; log('', '  ' + c.name + ' guards ' + F.chars[i].name + ': single-target boss abilities on them hit ' + c.name + ' instead this round.'); });
      break; }
    case 'called': c.called = { v: v, n: fx.callN }; log('', '  Called Shot: attacks paid with a ' + v + ' deal +' + fx.callN + ' this round.'); break;
    case 'help': {
      var hhA = aidList(ci).slice(1), hhN = fx.hN;
      if (!hhA.length) { log('', '  Helping Hand: no ally within 3.'); break; }
      var hhGo = function (i) { F.chars[i].help = (F.chars[i].help || 0) + hhN; log('', '  ' + F.chars[i].name + "'s next action this round: +" + F.chars[i].help + ' damage, Armor or healing.'); };
      if (AUTO) hhGo(hhA.sort(function (x, y) { return aidScore(y, 'dmg') - aidScore(x, 'dmg'); })[0]);
      else ask('Helping Hand: who gets +' + hhN + '?', hhA.map(function (i) { return { label: F.chars[i].name, val: i }; }), hhGo);
      break; }
    case 'rallycry': {
      var ra2 = F.chars.map(function (o, i) { return { o: o, i: i }; }).filter(function (x) { return x.i !== ci && x.o.hp > 0 && dist(x.o.pos, c.pos) <= 3; });
      if (!ra2.length) { log('', '  Rally Cry: no ally within 3.'); break; }
      ask('Rally Cry: which ally gains 1 Energy?', ra2.map(function (x) { return { label: x.o.name, val: x.i }; }), function (i) { F.chars[i].energy += 1; log('', '  ' + F.chars[i].name + ' gains 1 Energy this round.'); });
      break; }
    case 'pierce': c.pierce = true; log('', '  It also ignores Hardened.'); break;
    case 'allyArmor':
      var aamt = fx.aar + (col === 'B' || col === 'W' ? (fx.b || 0) : 0);
      ask('Give ' + aamt + ' Armor to', F.chars.map(function (o, i) { return { o: o, i: i }; }).filter(function (x) { return x.o.hp > 0 && (x.i === ci || dist(x.o.pos, c.pos) <= 3); }).map(function (x) { return { label: x.o.name, val: x.i }; }),
        function (i) { F.chars[i].armor += aamt; log('', '  ' + F.chars[i].name + ' gains ' + aamt + ' Armor this round.'); });
      break;
    case 'bg_ranger': c.next += 3; log('', '  Next attack this round: +' + c.next + '.'); startMove(ci, 3 + c.speed, {}); break;
    case 'bg_berserk': c.hp -= 2; c.hurt = true; c.next += 6; log('', '  ' + c.name + ' takes 2. Next attack this round: +' + c.next + '.'); break;
    case 'bg_target':
      ask("Who does this round's boss ability target?", F.chars.map(function (o, i) { return { label: o.name, val: i }; }).filter(function (o) { return F.chars[o.val].hp > 0; }),
        function (i) { F.force = i; log('', '  ' + c.name + ' decides: the boss targets ' + F.chars[i].name + ' this round.'); });
      break;
    case 'rerollall': if (c.hand.length) F.mode = { k: 'reroll', ci: ci, left: c.hand.length }; break;
    case 'cd3':
      var others = c.acts.filter(function (id) { return isCd(A[id]); });
      if (!others.length) addDie(c, 6);
      else others.forEach(function (id) { var st = c.cd[id] || (c.cd[id] = { val: 0, dice: [] }); st.val += 3; log('', '  ' + A[id].n + ' +3 (' + st.val + ').'); });
      break;
    case 'wild': c.wild = true; log('', '  The next die used in an action is Wild.'); break;
    /* Specialty Shop utility actions (2026-12-14) */
    case 'wild2': c.wild = 2; log('', '  The next two dice used in actions are Wild.'); break;
    case 'whet': case 'grit': case 'glance': case 'focus': case 'bless': shopDice(ci, fx, die); break;
    case 'adren': c.energy += 1; log('', '  ' + c.name + ' gains 1 Energy this round.'); break;
    case 'gravedig': { var gn = 0; for (var g9 = 0; g9 < fx.amt && c.pool.length; g9++) { c.discard.push(c.pool.splice(rnd(c.pool.length), 1)[0]); gn++; } log('', '  ' + c.name + ' puts ' + gn + ' dice from the pool into the discard.'); break; }
    case 'recycle': {
      var rc = function (left) { if (left <= 0 || !c.discard.length) return; var cols9 = c.discard.filter(function (x, i, ar) { return ar.indexOf(x) === i; });
        var take = function (k) { var j9 = c.discard.indexOf(k); if (j9 < 0) return; c.discard.splice(j9, 1); var nd9 = { id: F.dieId++, v: roll(k), c: k }; c.hand.push(nd9); log('', '  Recycle: ' + c.name + ' rolls ' + dieTxt(nd9) + '.'); rc(left - 1); };
        if (AUTO || cols9.length === 1) take(cols9[rnd(cols9.length)]); else ask('Recycle: which die from the discard?' + (left > 1 ? ' (' + left + ' left)' : ''), cols9.map(function (k) { return { label: k, val: k }; }).concat(left < fx.amt ? [{ label: 'Done', val: '' }] : []), function (k) { if (k) take(k); }); };
      if (!c.discard.length) log('', '  The discard is empty.'); else rc(fx.amt); break; }
    case 'stoneskin': c.baseArmor += fx.amt; log('', '  ' + c.name + ' has +' + fx.amt + ' Armor for the rest of the fight.'); break;
    case 'antidote': var hb = 4 * c.blight; c.hp = Math.min(c.max, c.hp + hb); c.blight = 0; c.noBlight = true; log('', '  ' + c.name + ' is cleansed (heals ' + hb + '): no Blight, and none this round.'); break;
    case 'smoke': c.smoke = true; F.noTurn = true; log('', "  Smoke: the boss can't target " + c.name + " this round, and it doesn't turn."); break;
    case 'firetonic': c.fireTonic = true; log('', '  ' + c.name + ' takes no damage from marked hexes, lava or fire tokens this round.'); break;
    case 'hourglass': c.pool = c.pool.concat(c.discard); c.discard = []; draw(c, 1); log('', '  ' + c.name + ' refreshes the pool and rolls ' + dieTxt(c.hand[c.hand.length - 1]) + '.'); break;
    case 'scroll': c.free = true; log('', '  Next action this round: no Energy, and its die stays in hand.'); break;
    case 'swap':
      var sw = F.chars.map(function (o, i) { return { label: o.name, val: 'c' + i, p: o.pos }; }).filter(function (o, i) { return i !== ci && F.chars[i].hp > 0 && dist(F.chars[i].pos, c.pos) <= 3; });
      if (dist(F.boss.pos, c.pos) <= 3) sw.push({ label: F.boss.def.n, val: 'b' });
      F.adds.forEach(function (x, i) { if (dist(x.pos, c.pos) <= 3) sw.push({ label: x.n + ' ' + (i + 1), val: 'a' + i }); });
      if (!sw.length) { log('', '  Nobody within 3 to swap with.'); break; }
      ask('Swap places with', sw, function (v) {
        var mine = c.pos.slice(), o;
        if (v === 'b') { c.pos = F.boss.pos.slice(); F.boss.pos = mine; }
        else if (v[0] === 'a') { o = F.adds[+v.slice(1)]; c.pos = o.pos.slice(); o.pos = mine; }
        else { o = F.chars[+v.slice(1)]; c.pos = o.pos.slice(); o.pos = mine; }
        log('', '  ' + c.name + ' swaps places.');
      });
      break;
    case 'coin':
      if (!c.hand.length) break;
      if (AUTO) { var wd = c.hand.slice().sort(function (x, y) { return botDieWorth(ci, x) - botDieWorth(ci, y); })[0]; wd.v = botBestDie(ci); log('', '  The Lucky Coin sets a die to ' + dieTxt(wd) + '.'); break; }
      ask('Lucky Coin: which die?', c.hand.map(function (x) { return { label: dieTxt(x), val: x.id }; }), function (id) {
        var dd = c.hand.filter(function (x) { return x.id === id; })[0]; if (!dd) return;
        ask('Set it to', [1, 2, 3, 4, 5, 6].map(function (x) { return { label: String(x), val: x }; }), function (x) { dd.v = x; log('', '  The Lucky Coin sets a die to ' + dieTxt(dd) + '.'); });
      });
      break;
    case 'stoneform':                   // spend all Energy: Armor per Energy, rooted for the round
      var spent = 1 + c.energy, bon = col === 'B' || col === 'W' ? (fx.b || 0) : 0, per2 = fx.ars + (fx.bOnce ? 0 : bon); c.energy = 0;
      c.armor += per2 * spent + (fx.bOnce ? bon : 0); c.rooted = true; c.noPush = true; log('', '  ' + c.name + ' turns to stone: ' + spent + ' Energy spent, +' + (per2 * spent + (fx.bOnce ? bon : 0)) + ' Armor this round, and can\'t move or be moved.'); break;
    case 'haki':                        // Observation Haki: a stance die stays on the action; a matching die dodges the round
      var hd = c.hand.filter(function (x) { return x.id === (die && die.id); })[0];
      if (!hd) break;
      if (c.haki && hd.v === c.haki.v) { c.hand.splice(c.hand.indexOf(hd), 1); c.discard.push(hd.c0 || hd.c); c.dodge = true; log('', '  ' + c.name + ' matches the stance die (' + dieTxt(c.haki) + '): dodges everything the boss does this round.'); }
      else { c.hand.splice(c.hand.indexOf(hd), 1); if (c.haki) { c.discard.push(c.haki.c); log('', '  The old stance die goes to the discard.'); } c.haki = { v: hd.v, c: hd.c }; log('', '  Stance set: ' + dieTxt(c.haki) + '. Spend a matching die later to dodge a round.'); }
      break;
    case 'twinstep': break;
    case 'roar': case 'twinprayer': case 'holyburst': break;      // done in runFx
    case 'hold': {      // Mage passive: mark up to 2 dice to keep for next round (they can still be spent this round)
      var hd = c.hand.filter(function (x) { return x.id === (die && die.id); })[0]; if (!hd) break;
      if (hd.held) { hd.held = false; log('', '  ' + c.name + ' lets go of ' + dieTxt(hd) + '.'); break; }
      var nh = c.hand.filter(function (x) { return x.held; }).length;
      var hmax = cap5(c, 'maelstrom_mind') ? 4 : 2; if (nh >= hmax) { toast('The Mage can keep at most ' + hmax + ' dice. Tap a held die with Hold to let it go.'); break; }
      hd.held = true; log('', '  ' + c.name + ' will keep ' + dieTxt(hd) + ' for next round (if unspent).'); break; }
    case 'draw1': { var hn1 = c.hand.length; draw(c, 1); log('', '  ' + c.name + (c.hand.length > hn1 ? ' draws ' + dieTxt(c.hand[c.hand.length - 1]) : ' has no die left to draw') + '.'); break; }
    case 'give': {      // Cleric passive: once per round, give an ally one of your dice
      var gd = c.hand.filter(function (x) { return x.id === (die && die.id); })[0], to = F.chars.map(function (o, i) { return { o: o, i: i }; }).filter(function (x) { return x.i !== ci && x.o.hp > 0; });
      if (!gd || !to.length) { log('', '  No ally to give it to.'); break; }
      ask('Give ' + dieTxt(gd) + ' to', to.map(function (x) { return { label: x.o.name, val: x.i }; }), function (i) { var j = c.hand.indexOf(gd); if (j < 0) return; c.hand.splice(j, 1); F.chars[i].hand.push(gd); if (S.v5giftE) F.chars[i].energy += 1; log('', '  ' + c.name + ' gives ' + dieTxt(gd) + ' to ' + F.chars[i].name + '.');
        if (cap5(c, 'tidecaller')) ask('Tidecaller: change ' + dieTxt(gd) + '?', [{ label: 'Keep it', val: 0 }].concat(gd.v < 6 ? [{ label: 'Raise to ' + (gd.v + 1), val: 1 }] : []).concat(gd.v > 1 ? [{ label: 'Lower to ' + (gd.v - 1), val: -1 }] : []), function (dv) { if (dv) { gd.v += dv; log('', '  Tidecaller: the die becomes ' + dieTxt(gd) + '.'); } }); });
      break; }
    /* v5 class actives (free [12!] Countdowns, no color bonus) */
    case 'v5_shadow':
      if (!cap5(c, 'eclipse_dance') && S.v5aid) { aidAsk(ci, 'free', 'Who gets the free action? (Shadow Dance)', function (o) { o.zeroE = true; log('', '  Shadow Dance: ' + o.name + "'s next action this round costs 0 Energy."); if (c.hand.length) F.mode = { k: 'reroll', ci: ci, left: c.hand.length }; }); break; }
      c.zeroE = true; log('', '  Shadow Dance: the next action this round costs 0 Energy.');
      if (cap5(c, 'eclipse_dance')) { c.next += S.v5capN.eclipse; log('', '  Eclipse Dance: next attack this round +' + S.v5capN.eclipse + '. Teleport to a hex in the boss\'s rear within 3, or tap Done to stay.'); startMove(ci, 3, { tp: true, rear: true, then: function () { if (c.hand.length) F.mode = { k: 'reroll', ci: ci, left: c.hand.length }; } }); break; }
      if (c.hand.length) F.mode = { k: 'reroll', ci: ci, left: c.hand.length }; break;
    case 'v5_challenge':
      var chA = cap5(c, 'provoke') ? (S.v5capN.provokeAr || 3) : 3; c.armor += chA; log('', '  ' + c.name + ' gains ' + chA + ' Armor this round.'); warriorShare(ci, chA);
      ask("Who does this round's single-target boss ability target? (Challenge)", F.chars.map(function (o, i) { return { label: o.name, val: i }; }).filter(function (o) { return F.chars[o.val].hp > 0; }),
        function (i) { F.force = i; log('', '  ' + c.name + ' decides: the boss targets ' + F.chars[i].name + ' this round.');
          if (cap5(c, 'provoke')) { F.provoke = S.v5capN.provoke; if (F.boss.def.facing && F.boss.face != null) { var nf5 = bestFace(F.boss.pos, F.chars[i].pos, i, F.chars.map(function (o) { return o.pos; })); if (nf5 != null) F.boss.face = nf5; } log('', '  Provoke: ' + F.boss.def.n + ' turns to face ' + F.chars[i].name + '; every hit on him this round +' + F.provoke + '.'); } });
      break;
    case 'v5_hunt':
      if (cap5(c, 'summit_sight')) { ask('Summit Sight', [{ label: 'Move up to 3, next attack +' + S.v5capN.sightMove, val: 'move' }, { label: 'Stay: next two attacks +' + S.v5capN.sightStay + ' each', val: 'stay' }], function (ch) { if (ch === 'stay') { c.next2 = S.v5capN.sightStay; c.next2n = 2; log('', '  Summit Sight: the next two attacks this round +' + c.next2 + ' each.'); } else { c.next += S.v5capN.sightMove; log('', '  Next attack this round: +' + c.next + '.'); startMove(ci, 3, {}); } }); break; }
      if (S.v5aid) { startMove(ci, 3, { then: function () { aidAsk(ci, 'dmg', "Whose next attack gets +2? (Hunter's Dash)", function (o) { aidNext(o, 2); }); } }); break; }
      c.next += 2; log('', '  Next attack this round: +' + c.next + '.'); startMove(ci, 3, {}); break;
    case 'v5_over':
      if (S.v5aid && !cap5(c, 'avalanche_mind')) { aidAsk(ci, 'energy', 'Who gains 1 Energy? (Overcharge)', function (o) { o.energy += 1; log('', '  ' + o.name + ' gains 1 Energy this round.'); }); break; }
      c.energy += 1; log('', '  ' + c.name + ' gains 1 Energy this round.');
      if (cap5(c, 'avalanche_mind')) { var hn5 = c.hand.length; draw(c, S.v5capN.avalanche); log('', '  Avalanche Mind: draws ' + (c.hand.length - hn5) + ' ' + (c.hand.length - hn5 === 1 ? 'die' : 'dice') + '.'); } break;
    case 'v5_sanct': var mw = cap5(c, 'moonwell'), hN = mw ? S.v5capN.moonwell : 4;      // Capstone Moonwell: heals more, overheal becomes Armor
      F.chars.forEach(function (o, i) { if (o.hp > 0 && (i === ci || dist(o.pos, c.pos) <= 2)) { var b0 = o.hp, h4 = o.blight > 0 ? Math.ceil(hN / 2) : hN; o.hp = Math.min(o.max, o.hp + h4); var ov5 = mw || S.v5sanctOver ? h4 - (o.hp - b0) : 0; if (ov5 > 0) o.armor += ov5; log('', '  ' + o.name + ' heals ' + (o.hp - b0) + (ov5 > 0 ? ' and gains ' + ov5 + ' Armor (' + (mw ? 'Moonwell' : 'Sanctify') + ')' : '') + '.'); } }); if (mw && S.v5moonAll) { F.moonwell = true; log('', '  Moonwell: all healing past full Health becomes Armor this round.'); } break;
    case 'v5_blood': c.hp -= 2; c.hurt = true;
      if (cap5(c, 'quarry_rage')) { c.allAtk = S.v5capN.quarry; log('', '  ' + c.name + ' takes 2. Quarry Rage: every attack this round +' + c.allAtk + '.'); break; }
      if (S.v5aid) { log('', '  ' + c.name + ' takes 2.'); if (c.hp <= 0) break; aidAsk(ci, 'dmg', 'Whose next attack gets +3? (Blood Rage)', function (o) { aidNext(o, 3); }); break; }
      c.next += 3; log('', '  ' + c.name + ' takes 2. Next attack this round: +' + c.next + '.'); break;
    case 'cdplus2': for (var kk in c.cd) c.cd[kk].val += 2; log('', '  All Countdowns +2.'); break;
    default: log('', '  Apply this effect by hand (Tools).');
  }
}
/* Class Actives on an ally (user 2026-12-25, S.v5aid): the Rogue, Archer, Mage and Barbarian actives go to the hero or an ally within 3 */
function aidList(ci) { var c = F.chars[ci]; return [ci].concat(F.chars.map(function (o, i) { return i; }).filter(function (i) { return i !== ci && F.chars[i].hp > 0 && dist(F.chars[i].pos, c.pos) <= 3; })); }
function aidNext(o, n) { o.next += n; log('', '  ' + o.name + "'s next attack this round: +" + o.next + '.'); }
function aidAsk(ci, kind, title, fn) {
  var l = aidList(ci); if (l.length === 1) { fn(F.chars[ci]); return; }
  if (AUTO) { fn(F.chars[l.slice().sort(function (x, y) { return aidScore(y, kind) + (y === ci ? 0.5 : 0) - aidScore(x, kind) - (x === ci ? 0.5 : 0); })[0]]); return; }
  ask(title, l.map(function (i) { return { label: F.chars[i].name + (i === ci ? ' (you)' : ''), val: i }; }), function (i) { fn(F.chars[i]); });
}
function aidScore(i, kind) {      // the bot: can this hero use the help right now?
  var o = F.chars[i], w = Math.max.apply(null, [0].concat(o.hand.map(function (d) { return botDieWorth(i, d); }))), extra = o.hand.length - o.energy;
  if (kind === 'dmg') return o.energy >= 1 && w > 0.5 ? 2 : 0;
  if (kind === 'energy') return extra >= 1 && o.hand.length ? 1 + Math.min(w, 6) / 4 : 0;
  return o.hand.length && (o.energy < 1 || extra >= 1) ? 1 + Math.min(w, 6) / 4 : 0;
}
var HELPING = false;
function aidWant(ci, kind) { return !!(S.v5aid && aidList(ci).some(function (i) { return i !== ci && aidScore(i, kind) >= 1.5; })); }
function setLeap(ti) { if (ti == null) return; F.rt = ti; F.tgthex = F.chars[ti].pos.slice(); log('', F.card.n + ': a crosshair marks ' + F.chars[ti].name + "'s hex. Step off it before the boss acts."); }
function warriorShare(ci, n) {      // Warrior passive (v5): Armor he gains also covers one adjacent ally (the one with the least Health)
  var c = F.chars[ci]; if (!V5 || c.cls !== 'Warrior' || n <= 0) return;
  var adj = F.chars.filter(function (o, oi) { return oi !== ci && o.hp > 0 && dist(o.pos, c.pos) === 1; }).sort(function (x, y) { return x.hp - y.hp; })[0];
  if (adj) { adj.armor += n; log('', '  Warrior passive: ' + adj.name + ' gains ' + n + ' Armor too.'); }
}
/* Countdowns: parking dice costs no Energy; resolving costs the action's Energy */
function cdKey(aid) { return aid; }
function park(ci, aid) {
  var c = F.chars[ci], dice = selDice(c);
  if (F.phase !== 'act') { toast('Reveal the boss card first.'); return; }
  if (!dice.length) { toast('Select the dice to park.'); return; }
  if (c.noYellow && dice.some(function (d) { return d.c === 'Y'; })) { toast('No yellow dice this round.'); return; }
  var s = c.cd[aid] || (c.cd[aid] = { val: 0, dice: [] });
  dice.forEach(function (d) { s.val += d.v; s.dice.push(d.c); c.hand.splice(c.hand.indexOf(d), 1); });
  if (c.t6 && c.t6.hg && !c.hgUsed) { s.val += c.t6.hg; c.hgUsed = true; log('', '  Hourglass: the first die parked this round counts +' + c.t6.hg + '.'); }
  F.sel.dice = [];
  log('', c.name + ' parks ' + dice.map(dieTxt).join(' + ') + ' on ' + cdName(c, aid) + ' (' + s.val + ').');
}
function cdName(c, aid) { return aid === 'bg' ? (V5 ? bgName(c) : c.bg + ' active') : A[aid].n; }
function cdNeed(aid, c) { return Math.max(1, (aid === 'bg' ? (S.activeNeed || 7) : A[aid].c[1]) - (c && c.fuse || 0)); }      /* Short Fuse: Countdowns need less */
var CD_COLS = null;
function resolveCd(ci, aid) {
  var c = F.chars[ci], s = c.cd[aid];
  if (F.phase !== 'act') { toast('Reveal the boss card first.'); return; }
  if (F.mode) { toast('Finish the current move first.'); return; }
  if (!s || s.val < cdNeed(aid, c)) { toast('The Countdown is not full yet.'); return; }
  if (aid !== 'bg' && A[aid].rg && !inRange(c, A[aid].rg)) { toast('Out of Range.'); return; }
  if (F.place.length) { toast('Place the tokens on the board first.'); return; }
  if (aid !== 'bg') { if (c.energy < 1) { toast('Not enough Energy.'); return; } c.energy -= 1; }       // a background active costs no Energy
  c.ccHits = s.dice.filter(function (x, j, arr) { return arr.indexOf(x) === j && !isSpecial(x); }).length;      // Colorcast: distinct colors that filled it
  CD_COLS = s.dice.slice();      // a Smith pip on a Countdown counts any parked die of its color (user 2026-12-19)
  s.val = 0; s.dice.forEach(function (x) { c.discard.push(x); }); s.dice = [];
  log('', c.name + ' resolves ' + cdName(c, aid) + '.');
  if (aid === 'bg') special(ci, 'bg', { sp: S.backgrounds[c.bg].sp }, 0, null, null);
  else runFx(ci, aid, 0, null, null);
  CD_COLS = null;
  trigger(ci, 'cd');
}
function storeDie(ci, aid) {
  var c = F.chars[ci], dice = selDice(c);
  if (F.phase !== 'act') { toast('Reveal the boss card first.'); return; }
  var multi = A[aid].multi;
  var stN = 1 + (c.t6 && c.t6.storeN || 0); if (c.storeUsed >= stN && !multi) { toast('You can park ' + (stN === 1 ? 'one die' : stN + ' dice') + ' on Charge actions per round.'); return; }
  if (dice.length !== 1) { toast('Select one die to store.'); return; }
  c.hand.splice(c.hand.indexOf(dice[0]), 1);
  if (multi) { var old = c.stored[aid]; c.stored[aid] = old ? { v: old.v + dice[0].v, c: old.c, list: (old.list || [old]).concat([dice[0]]) } : dice[0]; }      // Capstone: any number of dice on this action
  else { if (c.stored[aid]) { toast('A die is already stored there.'); c.hand.push(dice[0]); return; } c.stored[aid] = dice[0]; c.storeUsed = (+c.storeUsed || 0) + 1; }
  F.sel.dice = [];
  log('', c.name + ' stores ' + dieTxt(dice[0]) + ' on ' + A[aid].n + '.');
}
function trigger(ci, kind) { var c = F.chars[ci]; if (c.hp > 0 && S.backgrounds[c.bg].trig === kind) passive(ci); }
function passive(ci) {
  var c = F.chars[ci];
  if (F.phase !== 'act' || c.passiveUsed) return;
  c.passiveUsed = true; var hn = c.hand.length; draw(c, 1);
  log('', c.name + "'s " + c.bg + ' passive: ' + (c.hand.length > hn ? 'rolls ' + dieTxt(c.hand[c.hand.length - 1]) : 'no die left to roll (every die is parked or in hand)') + '.');
}

/* ---------- movement ---------- */
function reach(ci, m) {
  var c = F.chars[ci], out = {};
  if (m.k === 'free') { HEXES.forEach(function (h) { if (!occupied(h, m.boss ? -1 : ci) && !(m.boss && F.chars.some(function (o) { return o.hp > 0 && same(o.pos, h); }))) out[key(h)] = 0; }); return out; }
  if (m.tp) {
    HEXES.forEach(function (h) {
      var d = dist(h, c.pos);
      if (occupied(h, ci) || d === 0 || d > m.left || (m.exact && d !== m.left) || (F.back && !onBack(h))) return;
      if (m.adjBoss && dist(h, F.boss.pos) !== 1) return;
      if (m.rear && F.boss.def.facing && F.boss.face != null && zone(h, F.boss.pos, F.boss.face) !== 'rear') return;      // Shadow Slip: the boss's rear
      out[key(h)] = d;
    });
    return out;
  }
  var seen = {}, fr = [c.pos]; seen[key(c.pos)] = 0;
  for (var d = 1; d <= m.left; d++) {
    var nx = [];
    fr.forEach(function (h) { nbs(h).forEach(function (n) { if (seen[key(n)] == null && !occupied(n, ci) && !(F.back && !onBack(n))) { seen[key(n)] = d; out[key(n)] = d; nx.push(n); } }); });
    fr = nx;
  }
  return out;
}
function startMove(ci, n, o) {
  if (F.chars[ci].rooted) { log('', '  ' + F.chars[ci].name + ' is stone and can\'t move this round.'); if (o.then) o.then(); return; }
  F.mode = { k: 'move', ci: ci, left: n, n0: n, tp: o.tp, exact: o.exact, adjBoss: o.adjBoss, rear: o.rear, nocount: o.nocount, then: o.then };
  F.sel.ci = ci;
}
function endMove() { var m = F.mode; F.mode = null; if (m && m.k === 'move' && !m.tp && m.n0 != null) momentumHit(m.ci, m.n0 - m.left); if (m && m.then) m.then(); }
function momentumHit(ci, hexes) {      // v5 Momentum Band (Relic): once per round, a move that ends next to an enemy deals the hexes moved +N
  var c = F.chars[ci]; if (!V5 || !c || !c.t6 || !c.t6.momHit || c.momUsed || hexes <= 0) return;
  var adj = dist(c.pos, F.boss.pos) === 1 ? null : F.adds.filter(function (x) { return dist(c.pos, x.pos) === 1; })[0];
  if (dist(c.pos, F.boss.pos) !== 1 && !adj) return;
  c.momUsed = true; hitEnemy(ci, hexes + c.t6.momHit, 'Momentum Band', adj || null);
}
function placeOk(p, h) {
  if (same(h, F.boss.pos)) return false;
  if (p.kind === 'soak') return dist(h, F.boss.pos) === p.ring && !isPillar(h) && !F.soaks.some(function (t) { return same(t.hex, h); });
  if (p.kind === 'safe') return F.chars[p.near].hp > 0 && dist(h, F.chars[p.near].pos) === 1 && !occupied(h, -1);
  if (p.kind === 'rock' && F.rocks.some(function (x) { return dist(x, h) <= 1; })) return false;      // rocks never touch
  return dist(h, F.boss.pos) === p.ring && !occupied(h, -1);          // pillar
}
function trimPlace() { while (F.place.length && !HEXES.some(function (h) { return placeOk(F.place[0], h); })) F.place.shift(); }
function placeTxt(p) {
  if (p.kind === 'soak') return 'Place a soak token ' + (p.ring === 1 ? 'next to the boss' : p.ring + ' hexes from the boss') + ' (soak ' + p.soak + ', blast ' + p.blast + (p.beam ? ', beam' : '') + ').';
  if (p.kind === 'safe') return 'Place a safe token on an empty hex next to ' + F.chars[p.near].name + '.';
  if (p.kind === 'rock') return 'Place a rock on an empty hex ' + p.ring + ' from the boss, not next to another rock.';
  return 'Place a crystal pillar ' + (p.ring === 1 ? 'next to the boss' : p.ring + ' hexes from the boss') + '.';
}
function pathTo(ci, h) {
  var c = F.chars[ci], prev = {}, fr = [c.pos]; prev[key(c.pos)] = null;
  while (fr.length && prev[key(h)] === undefined) {
    var nx = [];
    fr.forEach(function (x) { nbs(x).forEach(function (n) { if (prev[key(n)] === undefined && !occupied(n, ci)) { prev[key(n)] = x; nx.push(n); } }); });
    fr = nx;
  }
  var out = []; for (var p = h; p; p = prev[key(p)]) out.push(p);
  return out;
}
function tapHex(h) {
  var m = F.mode, c;
  if (F.place.length) {
    var p = F.place[0]; if (!placeOk(p, h)) return;
    if (p.kind === 'soak') F.soaks.push({ hex: h, soak: p.soak, blast: p.blast, beam: p.beam });
    else if (p.kind === 'safe') F.safe.hex[key(h)] = 1;
    else if (p.kind === 'rock') { F.rocks.push(h); log('', 'A rock is placed.'); }
    else { F.adds.push(newPillar(h)); log('', 'A crystal pillar rises.'); }
    F.place.shift(); return;
  }
  if (!m && F.phase === 'reveal' && F.round === 0) {          // choosing start hexes on the outer rim
    c = F.chars[F.sel.ci];
    if ((F.boss.def.startNear ? dist(h, [0, 0]) >= 1 && dist(h, [0, 0]) <= F.boss.def.startNear : dist(h, [0, 0]) === R) && !occupied(h, F.sel.ci)) c.pos = h;
    return;
  }
  if (!m) return;
  if (m.k === 'free') {
    if (reach(m.ci, m)[key(h)] == null) return;
    if (m.boss) F.boss.pos = h; else F.chars[m.ci].pos = h;
    F.mode = null; return;
  }
  if (m.k !== 'move') return;
  var d = reach(m.ci, m)[key(h)]; if (d == null) return;
  c = F.chars[m.ci];
  if (F.trail === m.ci && F.safe) (m.tp ? [h] : pathTo(m.ci, h)).forEach(function (x) { F.safe.hex[key(x)] = 1; });
  if (F.boss.def.lava && !c.fireTonic) { var lc = m.tp ? (isLava(h) ? 1 : 0) : (lavaBFS(m.ci)[key(h)] || 0), la = lc * F.boss.def.lava.move; if (la) { c.hp -= la; c.hurt = true; log('', '  ' + c.name + ' crosses ' + lc + ' lava hex' + (lc === 1 ? '' : 'es') + ': loses ' + la + ' Health (past Armor). Health ' + Math.max(0, c.hp) + '.'); if (c.hp <= 0) log('', '  ' + c.name + ' is defeated.'); } }
  if (TRACE && !m.nocount) { var tf = c.pos.slice(), tb = F.boss.pos; TRACE.push({ k: 'move', round: F.round, ci: m.ci, cls: c.cls, aid: m.aid || (F.cur && F.cur.aid) || null, d: d, tp: !!m.tp, adjB: dist(tf, tb) <= 1, adjA: dist(h, tb) <= 1, thB: threatAt(m.ci, tf), thA: threatAt(m.ci, h), rearA: !!(F.boss.def.facing && F.boss.face != null && zone(h, tb, F.boss.face) === 'rear'), rearB: !!(F.boss.def.facing && F.boss.face != null && zone(tf, tb, F.boss.face) === 'rear') }); }
  c.pos = h; if (!m.nocount) { c.moved = true; trigger(m.ci, 'move'); }
  if (V5 && S.v5rogueAr && c.cls === 'Rogue' && !m.nocount && !m.tp && d > 0) {      // Rogue passive option (proposed 2026-12-14): +Armor this round per hex he moves himself
    var rga = Math.min(d * S.v5rogueAr.per, S.v5rogueAr.cap - (c.rogueAr || 0)); if (rga > 0) { c.rogueAr = (c.rogueAr || 0) + rga; c.armor += rga; log('', '  Shadow Dance: ' + c.name + ' gains ' + rga + ' Armor this round (' + c.rogueAr + ' from moving).'); }
  }
  if (m.tp) { endMove(); return; }
  m.left -= d; if (m.left <= 0) endMove();
}

/* ---------- boss turn ---------- */
function bossAct() {
  if (F.place.length) { toast('Place the tokens on the board first.'); return; }
  if (F.mode && F.mode.k === 'move') endMove();
  F.mode = null;
  var card = F.card;
  if (F.back && card.crestRes) {      // Crest: the side is rolled as it resolves, then shown on the board and in the plan
    var cr6 = 1 + rnd(6); F.crest = cr6 <= 3 ? 1 : -1;
    var DN = ['E', 'NE', 'NW', 'W', 'SW', 'SE'], sideN = DIRS.map(function (d, k) { return lineOff(d, F.back.f) === F.crest ? DN[k] : null; }).filter(Boolean).join('/');
    F.crestTxt = 'Crest: the die shows ' + cr6 + ' (1-3 one side, 4-6 the other). The wave comes from the ' + sideN + ' side: it hits that side and the spine (marked red) and pushes them 2 the other way.';
    F.marks = { hex: {}, dmg: 0 }; HEXES.forEach(function (h) { if (onBack(h)) { var o = lineOff(h, F.back.f); if (o === F.crest || o === 0) F.marks.hex[key(h)] = 1; } });
    log('', F.crestTxt);
  }      // Crest: the side is rolled as it resolves
  if (F.twin) useTwin(card.twin);
  function go(ti) { F.target = ti; F.plan = buildPlan(card, ti, F.linger); F.phase = 'resolve'; render(); }
  var single = card.tg === 'closest' || card.tg === 'furthest' || card.tg === 'ldd' || card.tg === 'shadow' || card.tg === 'lowest';
  if (single && F.force != null && F.chars[F.force].hp > 0) return go(F.force);
  if ((card.mark || card.leapReveal) && F.rt != null && F.chars[F.rt].hp > 0) return go(F.rt);
  pickTarget(card, go);
}
function lineRock(tp) {      // the rock that stops a line from the boss through tp, if a rock is the first terrain on it
  var bp = F.boss.pos, ln = hexLine(bp, [bp[0] + (tp[0] - bp[0]) * 12, bp[1] + (tp[1] - bp[1]) * 12]).filter(inBoard);
  for (var i = 0; i < ln.length; i++) if (!same(ln[i], bp) && isPillar(ln[i])) return isRock(ln[i]) ? ln[i].slice() : null;
  return null;
}
function markHexes(card, ti) {
  var out = {}, bp = F.boss.pos, tp = ti != null ? F.chars[ti].pos : null;
  HEXES.forEach(function (h) {
    var d = dist(h, bp);
    if ((card.mark === 'adjB' && d === 1) || (card.mark === 'notAdjB' && d > 1) || (card.mark === 'tAdj' && tp && dist(h, tp) <= 1 && d > 0) || (card.mark === 'far3' && d >= 3) ||
        (card.mark === 'chars' && F.chars.some(function (c) { return c.hp > 0 && same(c.pos, h); }))) out[key(h)] = 1;
  });
  if (card.mark === 'line' && tp) {
    var far = [bp[0] + (tp[0] - bp[0]) * 12, bp[1] + (tp[1] - bp[1]) * 12];
    var ln = hexLine(bp, far).filter(inBoard);
    for (var li = 0; li < ln.length && !isPillar(ln[li]); li++) out[key(ln[li])] = 1;
  }
  return out;
}
function bestFace(bp, tp, ti, pos) {
  var o = faceOpts(bp, tp);
  function n(f) { return F.chars.filter(function (c, i) { return i !== ti && c.hp > 0 && zone(pos[i], bp, f) === 'front'; }).length; }
  return o.slice().sort(function (x, y) { return n(x) - n(y); })[0];
}
function smokeHidden(i) {          // Smoke Bomb (proposed 2026-11-18): the smoker and every ally next to them can't be targeted
  return F.chars.some(function (o, j) { return o.hp > 0 && o.smoke && (j === i || dist(o.pos, F.chars[i].pos) === 1); });
}
function pickTarget(card, go) {
  var al = F.chars.map(function (c, i) { return i; }).filter(function (i) { return F.chars[i].hp > 0; });
  if (card.tg === 'adjacent' || card.tg === 'all' || card.tg === 'self') return go(null);
  if (card.tg === 'orb') { if (F.orb && F.orb.holder != null && F.chars[F.orb.holder].hp > 0) return go(F.orb.holder); card = { tg: 'furthest', n: card.n }; }      // Annihilation Beam: the Orb's holder, else the furthest
  var go0 = go; go = function (i) { go0(i == null ? i : guardOf(i)); };      // Intervene
  var taunt = al.filter(function (i) { return F.chars[i].taunt; });
  if (taunt.length) return go(taunt[0]);
  al = al.filter(function (i) { return !smokeHidden(i); }); if (!al.length) return go(null);      // Smoke Bomb: no one left to target, the attack misses (decided 2026-11-19; half damage was the tested alternative)
  var cands;
  if (card.tg === 'ldd') {
    if (F.ldd != null && F.chars[F.ldd].hp > 0 && al.indexOf(F.ldd) >= 0) return go(F.ldd);
    cands = al;
  } else if (card.tg === 'lowest') {      // lowest Health right now (proposed 2026-11-27); ties: the players choose
    var mn = Math.min.apply(null, al.map(function (i) { return F.chars[i].hp; }));
    cands = al.filter(function (i) { return F.chars[i].hp === mn; });
  } else if (card.tg === 'shadow') {
    var mx = Math.max.apply(null, al.map(function (i) { return F.chars[i].shadow || 0; }));
    cands = al.filter(function (i) { return (F.chars[i].shadow || 0) === mx; });
  } else {
    var ds = al.map(function (i) { return dist(F.chars[i].pos, F.boss.pos); });
    var m = card.tg === 'closest' ? Math.min.apply(null, ds) : Math.max.apply(null, ds);
    cands = al.filter(function (i, k) { return ds[k] === m; });
  }
  if (cands.length === 1) return go(cands[0]);
  ask(card.n + ': the players choose the target', cands.map(function (i) { return { label: F.chars[i].name, val: i }; }), go);
}
function hexLine(a, b) {
  var n = dist(a, b), out = [];
  for (var i = 1; i <= n; i++) {
    var t = i / n, q = a[0] + (b[0] - a[0]) * t + 1e-6, r = a[1] + (b[1] - a[1]) * t + 1e-6, s = -q - r;
    var rq = Math.round(q), rr = Math.round(r), rs = Math.round(s), dq = Math.abs(rq - q), dr = Math.abs(rr - r), dsv = Math.abs(rs - s);
    if (dq > dr && dq > dsv) rq = -rr - rs; else if (dr > dsv) rr = -rq - rs;
    out.push([rq, rr]);
  }
  return out;
}
function buildPlan(card, ti, extra) {
  if (card && card.breakable && F.reinfBroken === F.round) {      // v5 Behemoth (user 2026-12-14, option A): a 10+ hit from next to him broke Reinforce: no plate, a smaller blast
    var bk = card.breakable; card = Object.assign({}, card, { ops: card.ops.filter(function (op) { return op[0] !== 'plate'; }).map(function (op) { return op[0] === 'dmg' && op[2] === 'adjB' ? ['dmg', bk].concat(op.slice(2)) : op; }) });
  }
  var bp = F.boss.pos.slice(), steps = [], moved = 0, pos = F.chars.map(function (c) { return c.pos.slice(); }), fc = F.boss.face, turned = false, bdef = F.boss.def;
  var apos = F.adds.map(function (a) { return a.pos.slice(); }), wd = F.wind != null ? WIND[F.wind] : null;
  var fsim = {}, replay = false, k0; for (k0 in F.fire) fsim[k0] = 1;
  var stayed = false;      // the stand-still bonus: a move op that didn't move the boss
  var bsim = (F.boulders || []).map(function (b) { return { pos: b.pos.slice(), dir: b.dir }; }), fallen = {}, lastHit = [], tr0 = null, dodged = {}, sweptOut = {};      // dodged: Observation Haki notes      // Peak Tyrant: boulders, falls
  function bfs(src) {
    var seen = {}, fr = src.slice(); src.forEach(function (h) { seen[key(h)] = 0; });
    for (var d = 1; fr.length; d++) { var nx = []; fr.forEach(function (h) { nbs(h).forEach(function (n) { if (seen[key(n)] == null && (!occ(n) || same(n, bp))) { seen[key(n)] = d; nx.push(n); } }); }); fr = nx; }
    return seen;
  }
  function farLine(from, through) { return hexLine(from, [from[0] + (through[0] - from[0]) * 12, from[1] + (through[1] - from[1]) * 12]).filter(inBoard); }
  function bossFire(n, why) { steps.push({ k: 'bhit', amt: n, text: F.boss.def.n + ' ' + why + ' and takes ' + n + ' (not halved).' }); }
  var al = F.chars.map(function (c, i) { return i; }).filter(function (i) { return F.chars[i].hp > 0; });
  var tp2 = F.twin && F.twin.hp > 0 ? F.twin.pos.slice() : null;      // Twin bosses: the other twin
  function occ(h, ex) { return (tp2 && same(tp2, h)) || al.some(function (i) { return i !== ex && !fallen[i] && same(pos[i], h); }) || apos.some(function (p) { return same(p, h); }) || isRock(h) || bsim.some(function (b) { return same(b.pos, h); }); }
  function fall(x) { fallen[x] = true; steps.push({ k: 'fall', ci: x, to: pos[x].slice(), text: F.chars[x].name + ' is knocked off the cliff edge and falls: defeated.' }); }
  function knockAway(x, n) {             // Knockback (3.2): straight away from the boss, 1 hex further each step; blocked = stop + 2 damage; past the edge = fall
    if (fallen[x]) return false;
    if (F.chars[x].noPush || F.chars[x].dodge) { steps.push({ k: 'note', text: F.chars[x].name + " is Steady: no knockback." }); return false; }
    var mv = false;
    for (var s = 0; s < n; s++) {
      var d0 = dist(pos[x], bp), outs = DIRS.map(function (d) { return add(pos[x], d); }).filter(function (h) { return dist(h, bp) === d0 + 1; });
      if (!outs.some(inBoard)) { if (bdef.mountain) { fall(x); return true; } hit(x, 2, 1, 'block'); return mv; }      // the arena edge blocks like terrain unless it's a cliff
      var ok = outs.filter(function (h) { return inBoard(h) && !occ(h, x); });
      if (!ok.length) { hit(x, 2, 1, 'block'); return mv; }
      ok.sort(function (a, b) { function line(h) { return faceOpts(bp, h).length === 1 ? 1 : 0; } return line(a) - line(b); });      // players choose: off the boulder lines first
      pos[x] = ok[0]; mv = true; steps.push({ k: 'cmove', ci: x, to: ok[0].slice(), text: F.chars[x].name + ' is knocked back 1.' });
      if (bdef.swept && dist(pos[x], [0, 0]) >= R) { sweptOut[x] = 1; steps.push({ k: 'fallin', ci: x, to: pos[x].slice(), amt: bdef.swept, text: F.chars[x].name + ' is swept out: loses ' + bdef.swept + ' Health (past Armor) and is Staggered.' }); return mv; }
    }
    return mv;
  }
  function pushDir(x, d, n, dry) {         // pushed n hexes in direction d (a rolling boulder, or away from a boulder)
    var h = pos[x].slice(), mv = false;
    if (F.chars[x].noPush || F.chars[x].dodge) { if (!dry) steps.push({ k: 'note', text: F.chars[x].name + " is Steady: no knockback." }); return { mv: false }; }
    for (var s = 0; s < n; s++) {
      var nh = add(h, d);
      if (!inBoard(nh)) { if (!bdef.mountain) { if (!dry) { pos[x] = h; hit(x, 2, 1, 'block'); } return { mv: mv, block: true }; } if (!dry) { pos[x] = h; fall(x); } return { mv: true, fall: true }; }
      if (occ(nh, x) || same(nh, bp)) { if (!dry) { pos[x] = h; hit(x, 2, 1, 'block'); } return { mv: mv, block: true }; }
      h = nh; mv = true; if (!dry) { pos[x] = h.slice(); steps.push({ k: 'cmove', ci: x, to: h.slice(), text: F.chars[x].name + ' is knocked back 1.' }); }
    }
    return { mv: mv };
  }
  function summon(d, from, to) {           // a boulder on line d, first empty hex from ring 'from' toward ring 'to'
    var st = from <= to ? 1 : -1;
    for (var rr = from; st > 0 ? rr <= to : rr >= to; rr += st) { var h = add(bp, d, rr); if (inBoard(h) && !occ(h)) { bsim.push({ pos: h, dir: d }); steps.push({ k: 'bsum', to: h.slice(), dir: d, text: 'A boulder appears on his facing line, ' + rr + ' from him.' }); return; } }
  }
  function downwind(x) { return dist(add(pos[x], wd), bp) > dist(pos[x], bp); }
  function blown(x) {                      // Blown away: pushed 2 with the wind, 1 less Energy next round
    var st = steps[steps.length - 1], bump = false;
    if (F.chars[x].noPush) { st.lose = true; return; }
    for (var k = 0; k < 2; k++) { var nh = add(pos[x], wd); if (!inBoard(nh) || occ(nh, x) || same(nh, bp)) { bump = true; break; } pos[x] = nh; }
    st.lose = true; st.blown = { to: pos[x].slice(), bump: bump };
  }
  function inRg() { return ti != null && (card.rg == null || dist(bp, pos[ti]) <= card.rg); }
  function hit(i, amt, times, tag) { if (fallen[i]) return; if (S.dmgMul) amt = Math.round(amt * S.dmgMul);      /* balance sweeps only (cli DMUL) */ if (F.chars[i].dodge) { if (!dodged[i]) { dodged[i] = 1; steps.push({ k: 'note', text: F.chars[i].name + ' dodges (Observation Haki): no damage or effects from the boss this round.' }); } return; } if (tag !== 'block' && tag !== 'crush') lastHit.push(i); if (bdef.drums && tag !== 'bomb') amt += drumBonus(); if (bdef.crushed && F.chars[i].crushed && tag !== 'block' && tag !== 'crush') amt += bdef.crushed * F.chars[i].crushed; if (bdef.empower && F.emp && tag !== 'block' && tag !== 'beam') amt += bdef.empower * F.emp; if (bdef.rockRage && tag !== 'block' && tag !== 'beam') amt += bdef.rockRage * F.adds.filter(function (a) { return a.rock; }).length;
    steps.push({ k: 'hit', ci: i, amt: amt, times: times || 1, on: true, stink: tag === 'stink', tag: tag || '' }); }
  function turn() {                        // a single-target card: after moving, the boss turns to face its target
    if (!bdef.facing || turned || ti == null || F.noTurn || F.back || bdef.coves) return;
    turned = true; var nf = bestFace(bp, pos[ti], ti, pos);
    if (nf != null && nf !== fc) { fc = nf; steps.push({ k: 'bface', f: fc, text: bdef.n + ' turns to face ' + F.chars[ti].name + '.' }); }
  }
  function stone(i) { if (F.chars[i].dodge) return; steps.push({ k: 'stone', ci: i, text: F.chars[i].name + ' gains 1 Stone.' }); }
  function drumBonus() { return drumTotal(); }
  function blight(i) { if (F.chars[i].noBlight || F.chars[i].dodge) return; steps.push({ k: 'blight', ci: i, text: F.chars[i].name + ' gains 1 Blight.' }); }
  function sb(n) {      // the stand-still bonus on a hit at the target
    var m = S.stillMult || 1; if (!stayed || !card.still || m <= 1 || replay) return n;
    if (!sbNoted) { sbNoted = true; steps.push({ k: 'note', text: F.boss.def.n + " didn't move: " + (m === 2 ? 'double' : '×' + m) + ' damage.' }); }
    return Math.round(n * m);
  }
  var sbNoted = false;
  function runOp(op) {
    var kind = op[0], i, c;
    if (kind !== 'kb') lastHit = [];
    if (bdef.facing && kind !== 'move' && kind !== 'tpadj' && kind !== 'leap') turn();
    if (kind === 'move' && ti != null) {
      var tp = pos[ti], opN = F.slow ? Math.max(1, op[1] - F.slow) : op[1];      // Pinning Shot: Slowed
      if (F.slow && opN < op[1]) steps.push({ k: 'note', text: F.boss.def.n + ' is Slowed: it moves up to ' + opN + '.' });
      if (op[2] === 'toward') {
        var mrg = V5 && card.rg ? card.rg : 1;      // v5 movement rule: up to N toward the target, stopping as soon as it is in Range
        if (dist(bp, tp) <= mrg) { stayed = true; return; }
        var goals = (mrg > 1 ? HEXES.filter(function (h) { return dist(h, tp) <= mrg; }) : nbs(tp)).filter(function (h) { return !occ(h) && !same(h, tp); }), dB = bfs([bp]), dG = goals.length ? bfs(goals) : {};
        if (dG[key(bp)] == null) { stayed = true; steps.push({ k: 'note', text: F.boss.def.n + ' has no path to ' + F.chars[ti].name + '.' }); return; }
        var L = dG[key(bp)]; moved = Math.min(opN, L);
        var cands = HEXES.filter(function (h) { return dB[key(h)] === moved && dG[key(h)] === L - moved; });
        cands.sort(function (x, y) { return (fsim[key(y)] ? 1 : 0) - (fsim[key(x)] ? 1 : 0) || dist(x, tp) - dist(y, tp); });   // players choose: stop on a fire token if it can
        if (cands.length) bp = cands[0]; else moved = 0;
      } else {
        for (i = 0; i < opN; i++) {
          var best = null;
          nbs(bp).forEach(function (h) { if (!occ(h) && dist(h, tp) > dist(bp, tp) && (!best || dist(h, tp) > dist(best, tp))) best = h; });
          if (!best) break; bp = best; moved++;
        }
      }
      if (!moved) stayed = true;
      steps.push({ k: 'bmove', to: bp.slice(), text: F.boss.def.n + ' moves ' + moved + (op[2] === 'toward' ? ' toward ' : ' away from ') + F.chars[ti].name + '.' });
    } else if (kind === 'leap' && F.tgthex) {      // v5: the boss leaps onto the target-hex token
      var lh = F.tgthex.slice(), from = bp.slice(), crushed = null;
      al.forEach(function (x) { if (same(pos[x], lh)) crushed = x; });
      if (crushed != null) {
        hit(crushed, op[1], 1);
        var away = nbs(lh).filter(function (h) { return !occ(h, crushed) && !same(h, from); }).sort(function (x, y) { return (bdef.shore ? (dist(x, [0, 0]) >= R ? 1 : 0) - (dist(y, [0, 0]) >= R ? 1 : 0) : 0) || dist(y, from) - dist(x, from); })[0];
        if (away && !F.chars[crushed].noPush) { pos[crushed] = away; steps.push({ k: 'cmove', ci: crushed, to: away.slice(), text: F.chars[crushed].name + ' is pushed 1.' }); }
        else hit(crushed, 2, 1, 'block');
      }
      if (isPillar(lh) || (crushed != null && same(pos[crushed], lh))) lh = nbs(lh).filter(function (h) { return !occ(h); }).sort(function (x, y) { return dist(x, from) - dist(y, from); })[0] || from;
      bp = lh; moved = dist(from, lh);
      steps.push({ k: 'bmove', to: bp.slice(), text: bdef.n + ' leaps onto the marked hex.' });
      al.forEach(function (x) { if (x !== crushed && dist(pos[x], bp) === 1) hit(x, op[2], 1); });
      if (bdef.facing && ti != null && !F.noTurn) { var lf = bestFace(bp, pos[ti], ti, pos); if (lf != null && lf !== fc) { fc = lf; turned = true; steps.push({ k: 'bface', f: fc, text: bdef.n + ' turns to face ' + F.chars[ti].name + '.' }); } }
    } else if (kind === 'charge' && F.marks && F.marks.tpos) {      // v5: rush along the marked line and stop on its last free hex before where the target stood at reveal
      var tpc = F.marks.tpos, lnh = Object.keys(F.marks.hex).map(unkey).filter(function (h) { return dist(h, bp) < dist(tpc, bp) || (dist(h, tpc) === 1 && dist(h, bp) <= dist(tpc, bp)); }).sort(function (a, b) { return dist(b, bp) - dist(a, bp); });
      var endC = null; lnh.forEach(function (h) { if (!endC && !occ(h) && !same(h, bp) && !isPillar(h)) endC = h; });
      if (endC) { var dC = dist(endC, bp); bp = endC; moved += dC; steps.push({ k: 'bmove', to: bp.slice(), text: F.boss.def.n + ' charges ' + dC + ' along the line.' }); }
      if (F.marks.rock && dist(F.marks.rock, F.boss.pos) < dist(tpc, F.boss.pos)) bossFire(F.boss.def.rocks.crash, 'crashes into the rock');
    } else if (kind === 'tpadj' && ti != null) {

      var bestT = null;
      nbs(pos[ti]).forEach(function (h) { if (!occ(h) && !same(h, bp) && (!bestT || dist(h, bp) < dist(bestT, bp))) bestT = h; });
      if (dist(bp, pos[ti]) === 1) bestT = null;
      if (bestT) { bp = bestT; steps.push({ k: 'bmove', to: bp.slice(), text: F.boss.def.n + ' appears next to ' + F.chars[ti].name + '.' }); }
    } else if (kind === 'dmg' || kind === 'lunge') {
      var amt = op[1] + (kind === 'lunge' && moved >= 3 ? 1 : 0), who = kind === 'lunge' ? 'target' : op[2], times = op[3];
      if (op[4] === 'still' && moved === 0) { times = op[5]; steps.push({ k: 'note', text: F.boss.def.n + " didn't need to move: " + op[5] + ' hits.' }); }      // v5: hits that grow when the boss hasn't moved
      if (who === 'target' || who === 'tAdj' || who === 'line') amt = sb(amt);
      if (who === 'target' || who === 'tAdj' || who === 'line') {
        if (ti == null) return;
        if (!inRg()) { steps.push({ k: 'note', text: F.chars[ti].name + ' is out of Range: no damage.' }); return; }
        if (who === 'line') {
          var first = ti, ln = hexLine(bp, pos[ti]);
          for (i = 0; i < ln.length; i++) { var f = al.filter(function (x) { return same(pos[x], ln[i]); })[0]; if (f != null) { first = f; break; } }
          hit(first, amt, times);
        } else {
          hit(ti, amt, times);
          if (who === 'tAdj') al.forEach(function (x) { if (x !== ti && dist(pos[x], pos[ti]) === 1) hit(x, amt, times); });
        }
      } else al.forEach(function (x) {
        var d = dist(pos[x], bp);
        if (who === 'all' || (who === 'adjB' && d === 1) || (who === 'drumNear' && (d === 1 || F.adds.some(function (a) { return a.drum && dist(pos[x], a.pos) === 1; }))) || (who === 'others' && d > 1) || (who === 'adjFront' && d === 1 && fc != null && zone(pos[x], bp, fc) === 'front')) hit(x, amt, times);
      });
    } else if (kind === 'stink') {
      al.forEach(function (x) { if (dist(pos[x], bp) === 1) hit(x, bdef.stinkDmg || 2, 1, 'stink'); });
      steps.push({ k: 'stinkcast' });
    } else if (kind === 'push' && ti != null && inRg()) {
      var to = null; nbs(pos[ti]).forEach(function (h) { if (!to && !occ(h) && !same(h, bp) && dist(h, bp) > dist(pos[ti], bp)) to = h; });
      if (to && !F.chars[ti].noPush) { pos[ti] = to; steps.push({ k: 'cmove', ci: ti, to: to, text: F.chars[ti].name + ' is pushed 1 away.' }); }
    } else if (kind === 'pull') {
      al.slice().sort(function (x, y) { return dist(pos[x], bp) - dist(pos[y], bp); }).forEach(function (x) {
        var to2 = null; nbs(pos[x]).forEach(function (h) { if (!to2 && !occ(h) && !same(h, bp) && dist(h, bp) < dist(pos[x], bp)) to2 = h; });
        if (F.chars[x].noPush) { steps.push({ k: 'note', text: F.chars[x].name + " is Steady and stays put." }); return; }
        if (dist(pos[x], bp) === 1 || !to2) hit(x, bdef.pullDmg || 5, 1);
        else { pos[x] = to2; steps.push({ k: 'cmove', ci: x, to: to2, text: F.chars[x].name + ' is pulled 1 closer.' }); }
      });
    } else if (kind === 'bstatus') steps.push({ k: 'bstatus', key: op[1], text: S.statusText[op[1]] + '.' });
    else if (kind === 'cflag' && ti != null && inRg()) steps.push({ k: 'cflag', ci: ti, key: op[1], text: F.chars[ti].name + ' cannot use yellow dice next round.' });
    else if (kind === 'grind' && ti != null && inRg()) steps.push({ k: 'grind', ci: ti, text: F.chars[ti].name + ' moves 2 dice from pool to discard.' });
    else if (kind === 'note') steps.push({ k: 'note', text: op[1] });
    else if (kind === 'ring') al.forEach(function (x) { var d = dist(pos[x], bp); if (d >= op[2] && d <= op[3]) hit(x, op[1], 1, 'ring'); });
    else if (kind === 'quake' && ti != null) {      // v5 Earthshaker: hits the target and spreads through every hero touching it; each takes the hit once, plus once more for each hit hero next to them
      var grp = [ti], qi = 0;
      while (qi < grp.length) { var gq = grp[qi++]; al.forEach(function (x) { if (grp.indexOf(x) < 0 && !fallen[x] && dist(pos[x], pos[gq]) === 1) grp.push(x); }); }
      grp.forEach(function (x) { var nq = 1 + grp.filter(function (y) { return y !== x && dist(pos[y], pos[x]) === 1; }).length; hit(x, op[1], nq); });
    }
    else if (kind === 'split' && ti != null) {
      if (!inRg()) { steps.push({ k: 'note', text: F.chars[ti].name + ' is out of Range: no damage.' }); return; }
      var spl = sb(op[1]), near = al.filter(function (x) { return x !== ti && dist(pos[x], pos[ti]) === 1 && !F.chars[x].dodge; });      // a dodging character doesn't share a split
      if (!near.length) {
        hit(ti, spl * 2, 1, 'alone'); if (op[2] === 'blight') blight(ti);
        if (bdef.loneHeal && !F.chars[ti].dodge) steps.push({ k: 'bheal', amt: bdef.loneHeal, text: bdef.n + ' feeds on the lone victim: heals ' + bdef.loneHeal + '.' });
      }
      else [ti].concat(near).forEach(function (x) { hit(x, Math.ceil(spl / (near.length + 1)), 1, 'split'); if (op[2] === 'blight') blight(x); });
    }
    else if (kind === 'cleave' && ti != null) {
      var hitC = [];
      if (dist(bp, pos[ti]) <= op[2]) hitC.push(ti); else steps.push({ k: 'note', text: F.chars[ti].name + ' is out of Range.' });
      al.forEach(function (x) { if (x !== ti && dist(pos[x], bp) <= op[2] && zone(pos[x], bp, fc) === 'front') hitC.push(x); });
      hitC.forEach(function (x) { hit(x, x === ti ? sb(op[1]) : op[1], 1, x === ti ? '' : 'cleave'); if (op[3] === 'blight') blight(x); });
    }
    else if (kind === 'bastion') {      // Arcane Bastion: unbroken = Cataclysm on everyone; broken = he is Exposed
      if (F.bastion && F.bastion.hp > 0) { steps.push({ k: 'note', text: 'The Bastion holds (' + F.bastion.hp + ' left): Cataclysm!' }); al.forEach(function (x) { hit(x, op[1], 1, 'cataclysm'); }); }
      else steps.push({ k: 'bexposed', n: op[2], text: 'The Bastion is broken: ' + bdef.n + ' is Exposed (Opening ' + op[2] + ').' });
    }
    else if (kind === 'sentries') steps.push({ k: 'sentries', n: op[1], text: op[1] + ' Elemental Sentr' + (op[1] === 1 ? 'y rises' : 'ies rise') + ' next to him.' });
    else if (kind === 'audit') al.forEach(function (x) { var nw = F.chars[x].acts.filter(function (id) { return A[id].type === 'Wep'; }).length; if (nw) hit(x, op[1] * nw, 1, 'audit'); });      // Inventory Audit: per Weapon brought
    else if (kind === 'annihilate' && ti != null) {      // Annihilation Beam: everyone on the line until a sentry (or a rock) stops it
      var lnA = farLine(bp, pos[ti]).sort(function (x, y) { return dist(x, bp) - dist(y, bp); }), blockedA = false;
      for (var qa = 0; qa < lnA.length; qa++) { var ha = lnA[qa], bi2 = apos.map(function (p, pi) { return pi; }).filter(function (pi) { return same(apos[pi], ha) && (F.adds[pi].sentry || F.adds[pi].rock); })[0];
        if (bi2 != null) { blockedA = true; steps.push({ k: 'note', text: 'A ' + F.adds[bi2].n + ' stands in the beam and stops it.' }); break; }
        al.forEach(function (x) { if (!fallen[x] && same(pos[x], ha)) hit(x, op[1], 1, 'annihilate'); }); }
      if (!blockedA) steps.push({ k: 'note', text: 'Nothing stops the beam.' });
    }
    else if (kind === 'perCrystal') { var ncr = F.adds.filter(function (a) { return a.crystal; }).length; al.forEach(function (x) { hit(x, op[1] + op[2] * ncr, 1, ''); }); }      // Wee Wizard: more per crystal standing
    else if (kind === 'crushed' && ti != null) { if (inRg() && !F.chars[ti].dodge) steps.push({ k: 'crushed', ci: ti, text: F.chars[ti].name + ' gains 1 Crushed.' }); }      // Stonehide Behemoth
    else if (kind === 'plate') steps.push({ k: 'plate', n: op[1], text: bdef.n + ' regrows ' + op[1] + ' plate' + (op[1] === 1 ? '' : 's') + '.' });
    else if (kind === 'blightAll') al.forEach(function (x) { blight(x); });
    else if (kind === 'tide') { var t0 = tsim; tsim = Math.max(0, Math.min(tmax, tsim + op[1])); if (tsim !== t0) steps.push({ k: 'tide', d: tsim - t0, text: 'The tide ' + (op[1] > 0 ? 'rises' : 'falls') + ' one ring.' }); }
    else if (kind === 'waterdmg') al.forEach(function (x) { if (isW(pos[x])) hit(x, op[1], 1, 'inwater'); else if (op[2]) hit(x, op[2], 1, ''); });
    else if (kind === 'submerge' && ti != null) steps.push({ k: 'submerge', hex: pos[ti].slice(), dmg: op[1], open: op[2], text: bdef.n + ' marks the hex under ' + F.chars[ti].name + ' and dives.' });
    else if (kind === 'heavy' && ti != null) { if (!inRg()) { steps.push({ k: 'note', text: F.chars[ti].name + ' is out of Range: no damage.' }); return; } hit(ti, sb(op[1]), 1, 'heavy'); steps[steps.length - 1].heavy = true;
      if (op[2] === 'sunder' && !F.chars[ti].dodge) steps.push({ k: 'sunder', ci: ti, text: F.chars[ti].name + ' gains 1 Sunder.' }); }
    else if (kind === 'kb') {               // ['kb', n, 'target' | 'hit']: knock back the target, or everyone the last op hit (furthest first)
      var who = op[2] === 'hit' ? lastHit.filter(function (x, j, arr) { return arr.indexOf(x) === j; }) : (ti != null && inRg() ? [ti] : []);
      who.sort(function (a, b) { return dist(pos[b], bp) - dist(pos[a], bp); }).forEach(function (x) { knockAway(x, op[1]); });
    }
    else if (kind === 'bsum' && fc != null) { var dd = DIRS[fc]; if (op[1] === 'far') summon(dd, Math.max(1, tr0 || 1), 1); else summon(dd, 1, R); }
    else if (kind === 'side' || kind === 'crest' || kind === 'spine') {      // Tide Leviathan phase 2: on his back
      var fb = F.back.f, swum = {};
      var fallIn = function (x, h) { swum[x] = 1; steps.push({ k: 'fallin', ci: x, to: h.slice(), amt: bdef.back.fall, text: F.chars[x].name + ' falls off his back into the water: loses ' + bdef.back.fall + ' Health (past Armor) and is ' + (V5 ? 'Staggered' : 'Mired') + '.' }); };
      var sideStep = function (x, sd, n) {
        if (swum[x] || fallen[x]) return;
        if (F.chars[x].noPush || F.chars[x].dodge) { steps.push({ k: 'note', text: F.chars[x].name + " is Steady and stays put." }); return; }
        for (var k = 0; k < n; k++) {
          var o = lineOff(pos[x], fb), opts = nbs(pos[x]).filter(function (h) { return lineOff(h, fb) === o + sd; });
          if (!opts.length) { fallIn(x, pos[x]); return; }
          var free = opts.filter(function (h) { return !occ(h, x) && !same(h, bp); });
          if (!free.length) { hit(x, 2, 1, 'block'); return; }
          pos[x] = free[0]; steps.push({ k: 'cmove', ci: x, to: free[0].slice(), text: F.chars[x].name + ' is pushed 1 toward the side.' });
          if (Math.abs(o + sd) > 1) { fallIn(x, free[0]); return; }
        }
      };
      if (kind === 'spine') al.forEach(function (x) { if (lineOff(pos[x], fb) !== 0) hit(x, op[1], 1, 'offspine'); });
      else if (kind === 'side') al.slice().sort(function (a, b2) { return Math.abs(lineOff(pos[b2], fb)) - Math.abs(lineOff(pos[a], fb)); }).forEach(function (x) {
        var o = lineOff(pos[x], fb), sd = o > 0 ? 1 : o < 0 ? -1 : 0;
        if (!sd) { var fr1 = function (t) { return nbs(pos[x]).some(function (h) { return lineOff(h, fb) === t && !occ(h, x); }); }; sd = fr1(1) ? 1 : fr1(-1) ? -1 : 1; }      // from the spine: the players choose a side
        sideStep(x, sd, op[1]);
      });
      else if (F.crest == null) al.forEach(function (x) { var o = lineOff(pos[x], fb); hit(x, o === 0 ? op[1] : Math.round(op[1] / 2), 1, 'wave'); });      // forecast before the roll: the spine is always hit, each side half the time
      else { var cs = F.crest, wet = al.filter(function (x) { var o = lineOff(pos[x], fb); return o === cs || o === 0; }); if (F.crestTxt) steps.push({ k: 'note', text: F.crestTxt });
        wet.forEach(function (x) { hit(x, op[1], 1, 'wave'); });
        wet.sort(function (a, b2) { return lineOff(pos[a], fb) * cs - lineOff(pos[b2], fb) * cs; }).forEach(function (x) { sideStep(x, -cs, op[2]); }); }
    }
    else if (kind === 'tether' && tp2) {        // ['tether', dmg, heal]: the characters on the line between the twins split it; nobody = both heal and are Hardened
      var ln2 = hexLine(bp, tp2).slice(0, -1); if (!ln2.length) ln2 = nbs(bp).filter(function (h) { return dist(h, tp2) === 1; });      // twins side by side: the two hexes next to both hold the tether
      var on2 = al.filter(function (x) { return !fallen[x] && !F.chars[x].dodge && ln2.some(function (h) { return same(h, pos[x]); }); });
      if (on2.length) on2.forEach(function (x) { hit(x, Math.ceil(op[1] / on2.length), 1, 'tether'); });
      else { if (op[3]) al.forEach(function (x) { if (!fallen[x]) hit(x, op[3], 1, 'tether snaps'); });      // ['tether', dmg, heal, snap]: unheld, it snaps on everyone
        steps.push({ k: 'bheal', amt: op[2], text: 'Nobody holds the tether' + (op[3] ? ': it snaps on everyone for ' + op[3] + ', and ' : ': ') + bdef.n + ' heals ' + op[2] + '.' }); steps.push({ k: 'theal', amt: op[2], text: F.twin.def.n + ' heals ' + op[2] + ', and both twins are Hardened next round.' }); }
    }
    else if (kind === 'mswap' && tp2) {         // ['mswap', dmg]: the twins trade places, face away from each other, hit everyone next to them
      var nb = tp2.slice(), nt = bp.slice(); bp = nb; tp2 = nt;
      var bf = (faceOpts(bp, tp2)[0] + 3) % 6, tf = (faceOpts(tp2, bp)[0] + 3) % 6; fc = bf;
      steps.push({ k: 'mswap', b: bp.slice(), t: tp2.slice(), bf: bf, tf: tf, text: 'The twins trade places and turn back to back.' });
      al.forEach(function (x) { if (dist(pos[x], bp) === 1) hit(x, op[1], 1, 'swap'); if (dist(pos[x], tp2) === 1) hit(x, op[1], 1, 'swap'); });
    }
    else if (kind === 'tstrike' && tp2) {       // ['tstrike', dmg]: each twin hits the character closest to it
      [bp, tp2].forEach(function (src) { var cl = al.filter(function (x) { return !fallen[x]; }).sort(function (x, y) { return dist(pos[x], src) - dist(pos[y], src); })[0]; if (cl != null) hit(cl, op[1], 1, 'twin'); });
    }
    else if (kind === 'spray') al.forEach(function (x) {   // ['spray', dmg, range]: Tide Leviathan, everyone NOT in his rear within range
      if (zone(pos[x], bp, fc) === 'rear' && dist(pos[x], bp) <= op[2]) return; hit(x, op[1], 1, 'spray'); });
    else if (kind === 'zone') {               // ['zone', 'front'|'rear'|'both', dmg, range, 'stone'?]: front = Gaze, rear = Tail (3.2)
      al.forEach(function (x) {
        var z = zone(pos[x], bp, fc), d = dist(pos[x], bp);
        if (d > op[3] || !(z === op[1] || (op[1] === 'both' && (z === 'front' || z === 'rear')))) return;
        hit(x, op[2], 1, z === 'rear' ? 'tail' : 'gaze'); if (op[4] === 'stone' && z === 'front') stone(x);
      });
    }
    else if (kind === 'eclipse') { al.forEach(function (x) { hit(x, op[1] + op[2] * (F.chars[x].shadow || 0), 1, F.chars[x].shadow ? 'eclipse' : ''); }); steps.push({ k: 'shadowclear', text: "Every character's Shadow goes back to 0." }); }
    else if (kind === 'blightAdj') al.forEach(function (x) { if (al.some(function (y) { return y !== x && dist(pos[x], pos[y]) === 1; })) blight(x); });
    else if (kind === 'wind') al.forEach(function (x) { var dn = downwind(x); hit(x, dn ? op[2] : op[1], 1, dn ? 'down' : ''); if (dn) blown(x); });
    else if (kind === 'dive' && ti != null) {
      if (!inRg()) { steps.push({ k: 'note', text: F.chars[ti].name + ' is out of Range: no damage.' }); return; }
      var dn2 = downwind(ti); hit(ti, dn2 ? op[2] : op[1], 1, dn2 ? 'down' : ''); if (dn2) blown(ti);
    }
    else if (kind === 'blow') {
      steps.push({ k: 'note', text: 'The wind blows ' + WINDN[F.wind] + '.' });
      al.slice().sort(function (x, y) { var a = px(pos[x]), b2 = px(pos[y]), w = px(wd); return (b2[0] * w[0] + b2[1] * w[1]) - (a[0] * w[0] + a[1] * w[1]); }).forEach(function (x) {
        if (F.chars[x].noPush) { steps.push({ k: 'note', text: F.chars[x].name + " is Steady and stays put." }); return; }
        var nh = add(pos[x], wd);
        if (!inBoard(nh) || occ(nh, x) || same(nh, bp)) hit(x, 2, 1, 'bump');
        else { pos[x] = nh; steps.push({ k: 'cmove', ci: x, to: nh, text: F.chars[x].name + ' is blown 1 hex ' + WINDN[F.wind] + '.' }); }
      });
    }
    else if (kind === 'markfirst' && F.marks) {      // v5 Beam: the first character along the marked line takes it
      var mf = al.filter(function (x) { return F.marks.hex[key(pos[x])]; }).sort(function (x, y) { return dist(pos[x], bp) - dist(pos[y], bp); })[0];
      if (mf != null) hit(mf, op[1]); else steps.push({ k: 'note', text: 'Nobody stands on the marked line.' });
    }
    else if (kind === 'marks' && (replay ? F.lmarks : F.marks)) al.forEach(function (x) {
      var M = replay ? F.lmarks : F.marks;
      if (!M.hex[key(pos[x])]) return;
      if (F.chars[x].fireproof || F.chars[x].fireTonic) steps.push({ k: 'note', text: F.chars[x].name + ' stands in the marks but takes no damage from them this round.' });
      else hit(x, M.dmg, 1, 'mark');
    });
    else if (kind === 'lava' && F.safe) al.forEach(function (x) { if (!F.safe.hex[key(pos[x])] && !F.chars[x].fireTonic) hit(x, F.safe.dmg, 1, 'lava'); });
    else if (kind === 'soak') {
      var usedS = {};
      F.soaks.forEach(function (t) {
        var sx = null;
        if (t.beam) hexLine(bp, t.hex).some(function (h) { var f = al.filter(function (x) { return same(pos[x], h) && !usedS[x] && !F.chars[x].dodge; })[0]; if (f != null) { sx = f; return true; } return false; });
        else sx = al.filter(function (x) { return same(pos[x], t.hex) && !usedS[x] && !F.chars[x].dodge; })[0];      // a dodging character can't soak
        if (sx != null) { usedS[sx] = 1; var c2 = F.chars[sx], ss = !!bdef.starstruck; hit(sx, c2.halfSoak ? Math.floor(t.soak / 2) : t.soak * (ss && c2.star > 0 ? 2 : 1), 1, ss && c2.star > 0 ? 'soak2' : 'soak'); steps[steps.length - 1].star = ss && !c2.noStar; if (bdef.soakShadow) steps.push({ k: 'shadow', ci: sx, text: F.chars[sx].name + ' gains 1 Shadow.' }); }
        else { steps.push({ k: 'note', text: 'Nobody soaks a token: it blasts everyone.' }); al.forEach(function (x) { hit(x, t.blast, 1, 'blast'); }); if (bdef.meteorRocks) steps.push({ k: 'rock', hex: t.hex.slice(), text: 'The meteor leaves a rock on its hex (3 hits to break).' }); }
      });
    }
    else if (kind === 'firecheck') {
      al.forEach(function (x) { if (fsim[key(pos[x])] && !F.chars[x].fireTonic) hit(x, op[1], 1, 'fire'); });
      if (fsim[key(bp)]) bossFire(op[2] != null ? op[2] : op[1], 'stands on a fire token');      // v5: op[2] = what the fire does to the boss
    }
    else if (kind === 'offmarks' && F.marks) al.forEach(function (x) { if (!F.marks.hex[key(pos[x])]) hit(x, op[1], 1, ''); });      // everyone the marks miss
    else if (kind === 'bite' && ti != null) {      // Tide Leviathan: Cleave; nobody in reach, he spits at the closest
      if (dist(pos[ti], bp) > 1) { steps.push({ k: 'note', text: 'Nobody is in reach: he spits.' }); hit(ti, op[2], 1, ''); }
      else { hit(ti, op[1], 1, ''); al.forEach(function (x) { if (x !== ti && dist(pos[x], bp) === 1 && zone(pos[x], bp, fc) === 'front') hit(x, op[1], 1, 'cleave'); }); }
    }
    else if (kind === 'undertow') al.slice().sort(function (x, y) { return dist(pos[y], [0, 0]) - dist(pos[x], [0, 0]); }).forEach(function (x) {      // pulled 1 toward the closest water, then hit
      if (F.chars[x].noPush || F.chars[x].dodge) steps.push({ k: 'note', text: F.chars[x].name + " is Steady and stays put." });
      else { var dc = dist(pos[x], [0, 0]), out = nbs(pos[x]).filter(function (h) { return dist(h, [0, 0]) === dc + 1 && !occ(h, x) && !same(h, bp); }).sort(function (a, b) { return dist(b, bp) - dist(a, bp); })[0]; if (out) { pos[x] = out; steps.push({ k: 'cmove', ci: x, to: out.slice(), text: F.chars[x].name + ' is pulled 1 toward the water.' }); } }
      hit(x, op[1], 1, ''); });
    else if (kind === 'shorehit') al.forEach(function (x) { hit(x, dist(pos[x], [0, 0]) >= R - 1 ? op[1] : op[2], 1, ''); });      // in the water or next to it, else
    else if (kind === 'fireline' && ti != null) { var fl = [bp.slice()].concat(farLine(bp, pos[ti])); fl.forEach(function (h) { fsim[key(h)] = 1; }); steps.push({ k: 'fire', hexes: fl, text: 'Fire tokens along the line through ' + F.chars[ti].name + '.' }); }
    else if (kind === 'firebrand' && ti != null) {
      var fb = [pos[ti].slice()], beyond = farLine(bp, pos[ti]).filter(function (h) { return dist(h, bp) > dist(pos[ti], bp); })[0];
      if (beyond) fb.push(beyond);
      fb.forEach(function (h) { fsim[key(h)] = 1; }); steps.push({ k: 'fire', hexes: fb, text: 'Fire tokens on and behind ' + F.chars[ti].name + '.' });
    }
    else if (kind === 'firetarget' && ti != null) { fsim[key(pos[ti])] = 1; steps.push({ k: 'fire', hexes: [pos[ti].slice()], text: 'A fire token under ' + F.chars[ti].name + '.' }); }
    else if (kind === 'detonate') {
      var fh = Object.keys(fsim).map(unkey);
      function nearFire(h) { return fh.some(function (f) { return dist(f, h) <= 1; }); }
      steps.push({ k: 'note', text: 'Every fire token explodes.' });
      al.forEach(function (x) { if (nearFire(pos[x]) && !F.chars[x].fireTonic) hit(x, op[1], 1, 'fire'); });
      if (nearFire(bp)) bossFire(op[2] != null ? op[2] : op[1], 'is caught in the blast');
      fsim = {}; steps.push({ k: 'fireclear' });
    }
    else if (kind === 'pulse') pils().forEach(function (p) { al.forEach(function (x) { if (dist(pos[x], p) === 1) hit(x, op[1], 1, 'pillar'); }); });
    else if (kind === 'pillarheal' && pils().length) steps.push({ k: 'bheal', amt: op[1] * pils().length, text: F.boss.def.n + ' heals ' + op[1] * pils().length + ' from ' + pils().length + ' pillars.' });
    else if (kind === 'pillar') steps.push({ k: 'queue', place: { kind: 'pillar', ring: op[1] } });
    else if (kind === 'summon') {
      var placed = 0;
      nbs(bp).forEach(function (h) { if (placed < op[1] && !occ(h)) { apos.push(h); steps.push({ k: 'summon', to: h, text: 'A boar appears.' }); placed++; } });
    }
  }
  function boarsAct() {
    F.adds.forEach(function (a, ai) {
      if (!al.length) return;
      var t = al.slice().sort(function (x, y) { return dist(pos[x], apos[ai]) - dist(pos[y], apos[ai]); })[0];
      if (dist(apos[ai], pos[t]) > 1) {
        var best = null;
        nbs(apos[ai]).forEach(function (h) { if (!occ(h) && !same(h, bp) && (!best || dist(h, pos[t]) < dist(best, pos[t]))) best = h; });
        if (best && dist(best, pos[t]) < dist(apos[ai], pos[t])) { apos[ai] = best; steps.push({ k: 'amove', ai: ai, to: best }); }
      }
      if (dist(apos[ai], pos[t]) === 1) hit(t, 3, 1, 'boar');
    });
  }
  if (card.faceRes && bdef.facing && al.length && !F.noTurn) {      // the card turns the boss again as it resolves
    var fr0 = al.slice().sort(function (x, y) { return (dist(pos[x], bp) - dist(pos[y], bp)) * (card.faceRes === 'closest' ? 1 : -1); })[0], nf0 = bestFace(bp, pos[fr0], fr0, pos);
    if (nf0 != null && nf0 !== fc) { fc = nf0; steps.push({ k: 'bface', f: fc, text: bdef.n + ' turns to face ' + F.chars[fr0].name + '.' }); }
  }
  var rockStep = F.marks && F.marks.rock ? { k: 'rockgone', hex: F.marks.rock.slice(), text: 'The rock takes the hit and breaks.' } : null;
  if (bdef.boulders && bsim.length) {      // before the ability: every boulder rolls 1 hex away from him, outermost first, and can't be stopped
    bsim.map(function (b, i) { return i; }).sort(function (a, b) { return dist(bsim[b].pos, bp) - dist(bsim[a].pos, bp); }).forEach(function (bi) {
      var b = bsim[bi], nh = add(b.pos, b.dir), stop = false;
      if (!inBoard(nh)) { b.pos = [99, 99]; steps.push({ k: 'bgone', i: bi, text: 'A boulder rolls over the edge.' }); return; }
      al.forEach(function (x) { if (fallen[x] || !same(pos[x], nh)) return;
        hit(x, bdef.boulderCrush || Math.ceil(F.chars[x].max / 2), 1, 'crush');      /* v5: a fixed crush (boulderCrush) */ steps[steps.length - 1].crush = true;
        var r = pushDir(x, b.dir, 2); if (!r.mv && !fallen[x]) stop = true; });
      if (!stop && !bsim.some(function (o) { return o !== b && same(o.pos, nh); })) { b.pos = nh; steps.push({ k: 'broll', i: bi, to: nh.slice() }); }
    });
  }
  var tsim = F.tide || 0, tmax = bdef.tide ? bdef.tide.max : 0;
  function isW(h) { return bdef.tide && waterRing(h, tsim) && !isRaft(h); }
  if (F.breach) {                          // Breach: he surfaces on the marked hex (or the closest empty one) before the card
    var bh = F.breach.hex, spots = HEXES.filter(function (h) { return !occ(h) || same(h, bp); }).sort(function (x, y) { return dist(x, bh) - dist(y, bh); });
    if (spots.length) { bp = spots[0].slice(); steps.push({ k: 'bmove', to: bp.slice(), text: bdef.n + ' breaches the surface.' }); }
    al.forEach(function (x) { if (dist(pos[x], bh) <= 1) { hit(x, F.breach.dmg, 1, 'breach'); if (steps.length && steps[steps.length - 1].k === 'hit') steps[steps.length - 1].heavy = true; } });
    steps.push({ k: 'surface', n: F.breach.open, text: 'Breach: Opening ' + F.breach.open + '.' });
  }
  if (ti != null) tr0 = dist(pos[ti], bp);
  card.ops.forEach(runOp);
  if (bdef.boulders) al.slice().sort(function (a, b) { return dist(pos[b], bp) - dist(pos[a], bp); }).forEach(function (x) {      // end of round: next to a boulder = knocked back 2 straight away from it
    if (fallen[x]) return;
    var opts = bsim.filter(function (b) { return dist(b.pos, pos[x]) === 1; }).map(function (b) { var d = [pos[x][0] - b.pos[0], pos[x][1] - b.pos[1]]; return { d: d, r: pushDir(x, d, 2, true) }; });
    if (!opts.length) return;
    opts.sort(function (p, q) { return (p.r.fall ? 2 : p.r.block ? 1 : 0) - (q.r.fall ? 2 : q.r.block ? 1 : 0); });      // several boulders: the players choose the least harmful
    steps.push({ k: 'note', text: F.chars[x].name + ' is next to a boulder and is knocked back 2.' }); pushDir(x, opts[0].d, 2);
  });
  if (F.boss.stink && !card.ops.some(function (o) { return o[0] === 'stink'; })) { steps.push({ k: 'note', text: 'Stink is recast.' }); runOp(['stink']); }
  if (extra) {
    steps.push({ k: 'note', text: 'Lingering ' + extra.n + ' resolves again.' }); card = extra; replay = true; ti = null;
    if (extra.tg === 'ldd') ti = F.ldd != null && F.chars[F.ldd].hp > 0 ? F.ldd : null;
    else if (extra.tg === 'lowest') ti = al.slice().sort(function (x, y) { return F.chars[x].hp - F.chars[y].hp; })[0];
    else if (extra.tg === 'closest' || extra.tg === 'furthest') ti = al.slice().sort(function (x, y) { return (dist(pos[x], bp) - dist(pos[y], bp)) * (extra.tg === 'closest' ? 1 : -1); })[0];
    card.ops.forEach(runOp);
  }
  if (bdef.tentacles) for (var tp2 = 0; tp2 < (card.pull2 ? 2 : 1); tp2++) F.adds.forEach(function (a, ai) {      // tentacles: pull the closest character within 2 one hex toward them
    if (!a.tentacle) return;
    var near = al.filter(function (x) { return !fallen[x] && dist(pos[x], apos[ai]) <= 2; }).sort(function (x, y) { return dist(pos[x], apos[ai]) - dist(pos[y], apos[ai]); })[0];
    if (near == null || dist(pos[near], apos[ai]) <= 1) return;      // already next to it: no pull
    if (F.chars[near].noPush || F.chars[near].dodge) { steps.push({ k: 'note', text: F.chars[near].name + " is Steady and stays put." }); return; }
    var to3 = nbs(pos[near]).filter(function (h) { return dist(h, apos[ai]) < dist(pos[near], apos[ai]) && !occ(h, near) && !same(h, bp); })[0];
    if (to3) { pos[near] = to3; steps.push({ k: 'cmove', ci: near, to: to3.slice(), text: F.chars[near].name + ' is pulled 1 hex by a tentacle.' }); }
    else hit(near, 2, 1, 'block');
  });
  if (bdef.tentacles && bdef.tentacles.lash) F.adds.forEach(function (a, ai) {      // tentacles: after pulling, lash the closest character next to them
    if (!a.tentacle) return;
    var adj = al.filter(function (x) { return !fallen[x] && dist(pos[x], apos[ai]) === 1; }).sort(function (x, y) { return F.chars[x].hp - F.chars[y].hp; })[0];
    if (adj != null) hit(adj, bdef.tentacles.lash, 1, 'lash');
  });
  if (bdef.tide && !F.back) {                          // end of the round: water costs Health and Staggers; no one in front of his mouth = the tide rises
    al.forEach(function (x) { if (!fallen[x] && isW(pos[x]) && !F.chars[x].dodge) steps.push({ k: 'water', ci: x, amt: bdef.tide.dmg, text: F.chars[x].name + ' ends the round in water: loses ' + bdef.tide.dmg + ' Health (past Armor) and is ' + (V5 ? 'Staggered' : 'Mired') + '.' }); });
    var mouth = fc != null && !F.submerged ? add(bp, DIRS[fc]) : null;
    if (!steps.some(function (s) { return s.k === 'submerge' || (bdef.breachCalm && s.k === 'surface'); }) && (!mouth || !al.some(function (x) { return !fallen[x] && same(pos[x], mouth); })) && tsim < tmax) { tsim++; steps.push({ k: 'tide', d: 1, text: 'No one stands in front of his mouth: the tide rises one ring.' }); }
  }
  if (bdef.shore) al.forEach(function (x) { if (!fallen[x] && !sweptOut[x] && !F.chars[x].dodge && dist(pos[x], [0, 0]) >= R) steps.push({ k: 'water', ci: x, amt: bdef.shore, text: F.chars[x].name + ' ends the round in the water: loses ' + bdef.shore + ' Health (past Armor) and is Staggered.' }); });
  if (bdef.coves && F.stranded && !card.leapReveal) {      // the round after a Breach: he acts, then swims back to the closest cove
    var cvs = DIRS.map(function (d, i) { return i; }).sort(function (x, y) { return dist(covePos(x), bp) - dist(covePos(y), bp); })[0]; bp = covePos(cvs);
    al.forEach(function (x) { if (!fallen[x] && same(pos[x], bp)) { var asd = shoveTo(bp, function (h) { return occ(h, x) || isWater(h); }); if (asd) { pos[x] = asd; steps.push({ k: 'cmove', ci: x, to: asd.slice(), text: F.chars[x].name + ' steps aside.' }); } } });
    steps.push({ k: 'bmove', to: bp.slice(), text: bdef.n + ' slides back into the water, to the closest cove.' }); steps.push({ k: 'afloat' }); fc = (cvs + 3) % 6; steps.push({ k: 'bface', f: fc, text: 'He faces the center.' });
  }
  if (F.boss.def.herd && F.adds.length) { steps.push({ k: 'note', text: 'The boars act: move 1, then 3 damage to the closest character.' }); boarsAct(); }
  if (F.boss.def.bombs && F.adds.length) {
    var bdf = F.boss.def.bombs, fz = F.adds.map(function (a) { return a.fuse; }), gone = [];
    F.adds.forEach(function (a, ai) {
      if (!a.bomb || !al.length) return;
      var t = al.slice().sort(function (x, y) { return dist(pos[x], apos[ai]) - dist(pos[y], apos[ai]); })[0], best = null;
      nbs(apos[ai]).forEach(function (h) { if (!occ(h) && !same(h, bp) && (!best || dist(h, pos[t]) < dist(best, pos[t]))) best = h; });
      if (best && dist(best, pos[t]) < dist(apos[ai], pos[t])) { apos[ai] = best; steps.push({ k: 'amove', ai: ai, to: best }); }
    });
    F.adds.forEach(function (a, ai) { if (a.bomb) { fz[ai]--; steps.push({ k: 'bombfuse', ai: ai }); } });
    var boom = F.adds.map(function (a, ai) { return ai; }).filter(function (ai) { return F.adds[ai].bomb && fz[ai] <= 0; });
    while (boom.length) {
      var bi = boom.shift(); if (gone.indexOf(bi) >= 0) continue; gone.push(bi);
      steps.push({ k: 'note', text: 'A bomb explodes.' });
      al.forEach(function (x) { if (dist(pos[x], apos[bi]) <= 1) hit(x, bdf.dmg, 1, 'bomb'); });
      if (dist(bp, apos[bi]) <= 1) bossFire(bdf.boss, 'is caught in a bomb blast');
      F.adds.forEach(function (o, oi) { if (o.bomb && gone.indexOf(oi) < 0 && dist(apos[oi], apos[bi]) <= 1) boom.push(oi); });
    }
    if (gone.length) steps.push({ k: 'bombgone', ids: gone });
  }
  if (F.meteors && F.meteors.length) F.meteors.forEach(function (mt) {      // phase 3: meteors land at the end of the round after they were marked
    if (mt.due !== F.round) return; var sx = al.filter(function (x) { return !fallen[x] && !F.chars[x].dodge && same(pos[x], mt.hex); })[0];
    if (sx != null) { steps.push({ k: 'note', text: F.chars[sx].name + ' soaks a meteor.' }); hit(sx, bdef.meteor.soak, 1, 'soak'); }
    else if (same(bp, mt.hex)) steps.push({ k: 'bhit', amt: bdef.meteor.boss, text: 'A meteor lands on ' + bdef.n + ': he soaks it and takes ' + bdef.meteor.boss + '.' });
    else { steps.push({ k: 'note', text: 'Nobody soaks a meteor: it blasts everyone and leaves a rock.' }); al.forEach(function (x) { hit(x, bdef.meteor.blast, 1, 'blast'); }); steps.push({ k: 'rock', hex: mt.hex.slice(), text: 'A rock lands (3 hits to break).' }); }
  });
  if (bdef.lava) al.forEach(function (x) { if (!fallen[x] && !F.chars[x].dodge && !F.chars[x].fireTonic && isLava(pos[x])) steps.push({ k: 'lavaend', ci: x, amt: bdef.lava.end, text: F.chars[x].name + ' ends the round on lava: loses ' + bdef.lava.end + ' Health (past Armor).' }); });
  if (bdef.rageQuit && F.phRound >= bdef.rageQuit) { steps.push({ k: 'note', text: 'Rage Quit: ' + bdef.n + ' flips the table.' }); al.forEach(function (x) { hit(x, 999, 1, 'ragequit'); steps[steps.length - 1].pa = true; }); }
  if (bdef.orbPhase && F.orb) {      // sentries walk toward the Orb (or its holder); one that reaches it unleashes an Orb Surge
    var held = F.orb.holder != null && !fallen[F.orb.holder], goneS = [];
    F.adds.forEach(function (a, ai) {
      if (!a.sentry) return; var goal = held ? pos[F.orb.holder] : F.orb.pos;
      function reached() { return held ? dist(apos[ai], goal) <= 1 : same(apos[ai], goal) || (dist(apos[ai], goal) === 1 && al.some(function (x) { return !fallen[x] && same(pos[x], goal); })); }
      for (var st = 0; st < bdef.sentry.mv && !reached(); st++) {
        var nb2 = nbs(apos[ai]).filter(function (h) { return (!occ(h) || (!held && same(h, goal) && !al.some(function (x) { return same(pos[x], h); }))) && !same(h, bp) && dist(h, goal) < dist(apos[ai], goal); }).sort(function (x, y) { return dist(x, goal) - dist(y, goal); })[0];
        if (!nb2) break; apos[ai] = nb2; steps.push({ k: 'amove', ai: ai, to: nb2.slice() });
      }
      if (reached()) { steps.push({ k: 'note', text: 'A Sentry reaches the Orb: Orb Surge!' }); al.forEach(function (x) { hit(x, bdef.sentry.surge, 1, 'surge'); }); goneS.push(ai); }
    });
    if (goneS.length) steps.push({ k: 'bombgone', ids: goneS });
    if (held) { var ob = bdef.orbBurn.base + bdef.orbBurn.step * F.orb.streak; steps.push({ k: 'note', text: F.chars[F.orb.holder].name + ' holds the Orb: it burns for ' + ob + ' past Armor.' }); hit(F.orb.holder, ob, 1, 'orb'); steps[steps.length - 1].pa = true; steps.push({ k: 'orbheld' }); }
  }
  if (bdef.beams) F.adds.forEach(function (a, ai) {      // Wee Wizard: each crystal beams to him; the first character on the line blocks (past Armor), terrain stops it, otherwise he heals and grows stronger
    if (!a.crystal) return;
    var ln3 = hexLine(apos[ai], bp).slice(0, -1), stop = null, who = null;
    for (var q3 = 0; q3 < ln3.length && !stop; q3++) { var hh3 = ln3[q3], cx = al.filter(function (x) { return !fallen[x] && same(pos[x], hh3); })[0];
      if (cx != null) who = cx; else if (apos.some(function (p, pi) { return pi !== ai && same(p, hh3); }) || isPillar(hh3)) stop = 'terrain'; if (who != null) stop = 'char'; }
    if (who != null) { steps.push({ k: 'note', text: F.chars[who].name + ' blocks a crystal beam (' + bdef.beams.dmg + ' past Armor).' }); hit(who, bdef.beams.dmg, 1, 'beam'); steps[steps.length - 1].pa = true; }
    else if (!stop) steps.push({ k: 'empower', amt: bdef.beams.heal, text: 'A crystal beam reaches ' + bdef.n + ': he heals ' + bdef.beams.heal + ' and his hits deal +' + bdef.empower + ' more for the rest of the phase.' });
  });
  if (bdef.twins && tp2 && card.twin && card.twin !== 'both') {      // Orbit: the twin the card doesn't name steps 1 toward its twin and hits everyone next to it
    var eg = bp, egN = bdef.n;      // Orbit: toward its twin, or (echoTo 'char') toward the closest character
    if (bdef.twins.echoTo === 'char') { var ec = al.filter(function (x) { return !fallen[x]; }).sort(function (x, y) { return dist(pos[x], tp2) - dist(pos[y], tp2); })[0]; if (ec != null) { eg = pos[ec]; egN = F.chars[ec].name; } }
    var moved2 = false;
    if (dist(tp2, eg) > 1) { var eb = nbs(tp2).filter(function (h) { return !occ(h) && !same(h, bp) && dist(h, eg) < dist(tp2, eg); }).sort(function (x, y) { return dist(x, eg) - dist(y, eg); })[0]; if (eb) { tp2 = eb; moved2 = true; } }
    var ef = same(eg, tp2) ? null : faceOpts(tp2, eg)[0];      // the Orbit twin turns to face its target
    steps.push({ k: 'twmove', to: tp2.slice(), face: ef, text: F.twin.def.n + ' (Orbit) ' + (moved2 ? 'steps 1 toward ' : 'turns to face ') + egN + (moved2 ? ' and turns to face them.' : '.') });
    al.forEach(function (x) { if (!fallen[x] && dist(pos[x], tp2) === 1) hit(x, bdef.twins.echo, 1, 'echo'); });
  }
  if (rockStep) steps.push(rockStep);
  return { steps: steps };
}
function applyPlan() {
  var b = F.boss, stinkCast = false, stinkHit = false, ringHits = 0, markHits = 0, bossMoved = false, queue = [], pos0 = b.pos.slice();
  b.status = {};
  log('', b.def.n + ' resolves ' + F.card.n + (F.target != null ? ' on ' + F.chars[F.target].name : '') + '.');
  F.plan.steps.forEach(function (s) {
    var c = s.ci != null ? F.chars[s.ci] : null;
    if (s.k === 'bmove') { b.pos = s.to; log('', '  ' + s.text); }
    else if (s.k === 'afloat') F.stranded = false;
    else if (s.k === 'bface') { b.face = s.f; log('', '  ' + s.text); }
    else if (s.k === 'shadowclear') { F.chars.forEach(function (o) { o.shadow = 0; }); log('', '  ' + s.text); }
    else if (s.k === 'shadow') {
      if (c.hp <= 0) return;
      if (c.mirror && !c.mirrorUsed) { c.mirrorUsed = true; log('', '  ' + c.name + "'s Mirror Scale turns the Shadow aside."); return; }
      c.shadow++;
      if (c.shadow >= 3) {
        var ec = b.def.eclipsed || [9, 6], ed = Math.max(0, ec[0] - c.armor - c.baseArmor); c.hp -= ed; c.shadow = 0; if (ed > 0) c.hurt = true;
        b.hp = Math.min(b.max, b.hp + ec[1]);
        log('', '  ' + c.name + ' reaches 3 Shadow and is Eclipsed: takes ' + ed + ', and ' + b.def.n + ' heals ' + ec[1] + '. Health ' + Math.max(0, c.hp) + '.');
        if (c.hp <= 0) log('', '  ' + c.name + ' is defeated.');
      } else log('', '  ' + s.text + ' (' + c.shadow + ' / 3)');
    }
    else if (s.k === 'stone') {
      if (c.hp <= 0) return;
      if (c.mirror && !c.mirrorUsed) { c.mirrorUsed = true; log('', '  ' + c.name + "'s Mirror Scale turns the Stone aside."); return; }
      c.stone++; c.sgain = true;
      if (c.stone >= 3) { c.stone = 0; c.petNext = true; log('', '  ' + c.name + " reaches 3 Stone and is Petrified: Staggered, and can't move next round (others can still move them)."); stagger(c, 'Petrified'); }
      else log('', '  ' + s.text + ' (' + c.stone + ' / 3)');
    }
    else if (s.k === 'sunder') {
      if (c.hp <= 0) return;
      if (c.mirror && !c.mirrorUsed) { c.mirrorUsed = true; log('', '  ' + c.name + "'s Mirror Scale turns the Sunder aside."); return; }
      c.sunder = Math.min(3, c.sunder + 1); c.sungain = true; log('', '  ' + s.text + ' (' + c.sunder + ' / 3: ' + 2 * c.sunder + ' less Armor)');
    }
    else if (s.k === 'blight') {
      if (c.hp <= 0) return;
      if (c.mirror && !c.mirrorUsed) { c.mirrorUsed = true; log('', '  ' + c.name + "'s Mirror Scale turns the Blight aside."); return; }
      c.blight++; c.bgain = true;
      if (c.blight >= 3) {
        var ocd = b.def.overcome || 6, od = b.def.overcomePast ? ocd : Math.max(0, ocd - c.armor - c.baseArmor); c.hp -= od; c.blight = 0; if (od > 0) c.hurt = true; stagger(c, 'Overcome');
        log('', '  ' + c.name + ' reaches 3 Blight and is Overcome: takes ' + od + ' (Health ' + Math.max(0, c.hp) + ').');
        if (c.hp <= 0) log('', '  ' + c.name + ' is defeated.');
      } else log('', '  ' + s.text + ' (' + c.blight + ' / 3)');
    }
    else if (s.k === 'bhit') { b.hp -= s.amt; log('', '  ' + s.text + ' Health ' + Math.max(0, b.hp) + '.'); }
    else if (s.k === 'bheal') { b.hp = Math.min(b.max, b.hp + s.amt); log('', '  ' + s.text); }
    else if (s.k === 'theal') { if (F.twin) { F.twin.hp = Math.min(F.twin.max, F.twin.hp + s.amt); F.twinHard = F.round + 1; } log('', '  ' + s.text); }
    else if (s.k === 'lavaend') { if (c.hp > 0) { c.hp -= s.amt; c.hurt = true; log('', '  ' + s.text + ' Health ' + Math.max(0, c.hp) + '.'); if (c.hp <= 0) log('', '  ' + c.name + ' is defeated.'); } }
    else if (s.k === 'bexposed') { F.exposed = { n: s.n, round: F.round + 1 }; log('', '  ' + s.text); }
    else if (s.k === 'sentries') { log('', '  ' + s.text); placeSentries(s.n); }
    else if (s.k === 'orbheld') { if (F.orb) F.orb.streak++; }
    else if (s.k === 'empower') { b.hp = Math.min(b.max, b.hp + s.amt); F.emp = (F.emp || 0) + 1; log('', '  ' + s.text + ' (+' + b.def.empower * F.emp + ' now; Health ' + b.hp + ')'); }
    else if (s.k === 'rock') { if (!occupied(s.hex, -1)) { F.adds.push({ n: 'Rock', hp: 3, max: 3, pos: s.hex.slice(), hits: true, rock: true }); log('', '  ' + s.text); } }
    else if (s.k === 'crushed') { if (c.hp > 0) { c.crushed = Math.min(3, (c.crushed || 0) + 1); c.crgain = true; log('', '  ' + s.text + ' (' + c.crushed + ' / 3: his hits on them deal +' + b.def.crushed * c.crushed + ')'); } }
    else if (s.k === 'plate') { F.plates = Math.min(b.def.plating.max, F.plates + s.n); log('', '  ' + s.text + ' Plating ' + F.plates + '.'); }
    else if (s.k === 'twmove') { if (F.twin) { F.twin.pos = s.to; if (s.face != null) F.twin.face = s.face; } log('', '  ' + s.text); }
    else if (s.k === 'mswap') { b.pos = s.b; b.face = s.bf; if (F.twin) { F.twin.pos = s.t; F.twin.face = s.tf; } log('', '  ' + s.text); }
    else if (s.k === 'fire') { s.hexes.forEach(function (h) { F.fire[key(h)] = 1; }); log('', '  ' + s.text); }
    else if (s.k === 'fireclear') F.fire = {};
    else if (s.k === 'queue') { if (s.place.kind !== 'pillar' || !b.def.pillarMax || pils().length + queue.length < b.def.pillarMax) queue.push(s.place); }      // never more than pillarMax pillars
    else if (s.k === 'cmove') { c.pos = s.to; log('', '  ' + s.text); }
    else if (s.k === 'hit') {
      if (!s.on) return;
      if (s.stink) stinkHit = true;
      var tot = 0;
      for (var t = 0; t < s.times; t++) tot += Math.max(0, Number(s.amt) + (t === 0 ? c.vuln : 0) - (s.pa ? 0 : armorOf(c)));      // pa: past Armor
      if (c.halfDmg && tot > 0) tot = Math.ceil(tot / 2);      // Last Stand
      if (cap5(c, 'sunplate_guard') && !c.sunUsed && !s.pa && armorOf(c) > 0 && dist(c.pos, b.pos) === 1 && b.hp > 0) { var sg = Math.min(armorOf(c), Number(s.amt) || 0, S.v5capN.sunplate); if (sg > 0) { c.sunUsed = true; b.hp -= sg; log('', '  Sunplate Guard: ' + b.def.n + ' takes ' + sg + ' back.'); } }      /* Capstone: once per round, the Armor a boss hit uses up comes back as damage */
      c.vuln = 0; c.hp -= tot; if (tot > 0) c.hurt = true;
      if (s.tag === 'ring') ringHits++;
      if (s.tag === 'mark') { markHits++; if (b.def.scorch) stagger(c, 'Burned'); }
      if (s.tag === 'lava' && b.def.mired) stagger(c, 'Lava');
      if (s.star) c.star = 2;
      if (s.lose) stagger(c);
      if (s.heavy && tot * 2 > Number(s.amt)) stagger(c, 'Heavy, more than half got through', true);
      if (b.def.drums && b.def.drums.sunder && s.tag !== 'bomb' && s.tag !== 'block') { var dnS = F.adds.filter(function (a) { return a.drum; }).length * b.def.drums.sunder; if (dnS && c.hp > 0) { c.sunder = Math.min(3, c.sunder + dnS); c.sungain = true; log('', '  The War Drums: ' + c.name + ' gains ' + dnS + ' Sunder (' + c.sunder + ' / 3).'); } }
      if (s.blown) { c.pos = s.blown.to; if (s.blown.bump) { var bd2 = Math.max(0, 2 - c.armor - c.baseArmor); c.hp -= bd2; tot += bd2; } }
      log('', '  ' + c.name + ' takes ' + tot + (s.times > 1 ? ' (' + s.times + ' hits)' : '') + (c.armor + c.baseArmor ? ' after ' + (c.armor + c.baseArmor) + ' Armor' : '') + '. Health ' + Math.max(0, c.hp) + '.');
      if (c.hp <= 0) log('', '  ' + c.name + ' is defeated.');
    }
    else if (s.k === 'bstatus') { b.status[s.key] = true; log('', '  ' + s.text); }
    else if (s.k === 'cflag') { c[s.key] = true; log('', '  ' + s.text); }
    else if (s.k === 'grind') { for (var i = 0; i < 2 && c.pool.length; i++) c.discard.push(c.pool.splice(rnd(c.pool.length), 1)[0]); log('', '  ' + s.text); }
    else if (s.k === 'stinkcast') stinkCast = true;
    else if (s.k === 'summon') { F.adds.push({ n: 'Boar', hp: 5, max: 5, pos: s.to }); log('', '  ' + s.text); }
    else if (s.k === 'amove') { if (F.adds[s.ai]) F.adds[s.ai].pos = s.to; }
    else if (s.k === 'bombfuse') { if (F.adds[s.ai]) F.adds[s.ai].fuse--; }
    else if (s.k === 'bombgone') { var keep = F.adds.filter(function (a, ai) { return s.ids.indexOf(ai) < 0; }); F.adds = keep; F.sel.en = null; }
    else if (s.k === 'note') log('', '  ' + s.text);
    else if (s.k === 'rockgone') { F.rocks = F.rocks.filter(function (r) { return !same(r, s.hex); }); log('', '  ' + s.text); }
    else if (s.k === 'broll') { if (F.boulders[s.i]) F.boulders[s.i].pos = s.to; }
    else if (s.k === 'bgone') { if (F.boulders[s.i]) F.boulders[s.i].gone = true; log('', '  ' + s.text); }
    else if (s.k === 'bsum') { F.boulders.push({ pos: s.to, dir: s.dir }); log('', '  ' + s.text); }
    else if (s.k === 'tide') { F.tide = Math.max(0, Math.min(F.boss.def.tide.max, F.tide + s.d)); log('', '  ' + s.text + ' Water covers ' + F.tide + ' ring' + (F.tide === 1 ? '' : 's') + '.'); }
    else if (s.k === 'fallin') { if (c.hp > 0) { c.pos = s.to; c.hp -= s.amt; stagger(c, 'In the water'); c.hurt = true; c.swim = true; log('', '  ' + s.text + ' Health ' + Math.max(0, c.hp) + '.'); if (c.hp <= 0) log('', '  ' + c.name + ' is defeated.'); } }
    else if (s.k === 'water') { if (c.hp > 0) { c.hp -= s.amt; stagger(c, 'In the water'); c.hurt = true; log('', '  ' + s.text + ' Health ' + Math.max(0, c.hp) + '.'); if (c.hp <= 0) log('', '  ' + c.name + ' is defeated.'); } }
    else if (s.k === 'submerge') { F.breach = { hex: s.hex, dmg: s.dmg, open: s.open }; F.submerged = true; log('', '  ' + s.text + ' Next boss turn he Breaches there first: Heavy ' + s.dmg + ' on and next to it.'); }
    else if (s.k === 'surface') { F.submerged = false; F.breach = null; F.exposed = { n: s.n, round: F.round + 1 }; log('', '  ' + s.text + ' He is Exposed until the end of the next round.'); }
    else if (s.k === 'fall') { if (c.hp > 0) { c.pos = s.to; c.hp = 0; log('', '  ' + s.text); } }
  });
  if (F.boulders) F.boulders = F.boulders.filter(function (b) { return !b.gone; });
  if (F.meteors) F.meteors = F.meteors.filter(function (mt) { return mt.due > F.round; });
  if (F.orb && F.orb.holder != null && F.chars[F.orb.holder].hp <= 0) { F.orb.pos = F.chars[F.orb.holder].pos.slice(); F.orb.holder = null; F.orb.streak = 0; log('', '  The Orb falls to the ground.'); }
  b.stink = stinkCast && stinkHit;
  if (b.stink) b.status.stink = true;
  if (b.def.ringHeal && ringHits) { b.hp = Math.min(b.max, b.hp + b.def.ringHeal * ringHits); log('', '  ' + b.def.n + ' feeds on the storm: heals ' + b.def.ringHeal * ringHits + ' (Health ' + b.hp + ').'); }
  if (b.def.markHeal && markHits) { b.hp = Math.min(b.max, b.hp + b.def.markHeal * markHits); log('', '  ' + b.def.n + ' feeds on the runes: heals ' + b.def.markHeal * markHits + ' (Health ' + b.hp + ').'); }
  bossMoved = !same(pos0, b.pos);
  F.delayed.forEach(function (d) {                    // Runic Blade / Rune Staff / Branding Iron
    if (!d.boss || F.chars[d.ci].hp <= 0) return;
    if (d.kind === 'stay' && same(b.pos, d.hex)) hitEnemy(d.ci, d.dmg, d.n + ' (still on the marked hex)', null);
    if (d.kind === 'moved' && bossMoved) hitEnemy(d.ci, d.dmg, d.n + ' (the target moved)', null);
    if (d.kind === 'slam') { var sw = F.twin && d.tkey && F.boss.tkey !== d.tkey && F.twin.tkey === d.tkey && F.twin.hp > 0; if (sw) swapTwin(); var sc = F.chars[d.ci];
      if (dist(sc.pos, F.boss.pos) <= 1) { var sa = Math.max(0, armorOf(sc)) * d.mult; hitEnemy(d.ci, sa, d.n + ' (' + Math.max(0, armorOf(sc)) + ' Armor)', null); } else log('', '  ' + d.n + ': ' + sc.name + ' is not next to ' + F.boss.def.n + '.');
      if (sw && F.twin) swapTwin(); }
  });
  F.lmarks = lingersNow() && F.marks ? F.marks : null;
  if (b.hp <= 0) { bossDown(); return; }
  F.linger = lingersNow() ? F.card : null;
  if (F.linger) log('', '  ' + F.card.n + ' lingers: it resolves again after the next card.');
  if (b.def.coves && F.card.leapReveal) { F.stranded = true; log('', '  ' + b.def.n + ' is stranded until he has acted next round. Get behind him!'); }
  if (F.card.opening) { F.exposed = { n: F.card.opening, round: F.round + 1 }; log('', '  Opening ' + F.card.opening + ': ' + b.def.n + ' is Exposed until the end of the next round. Each character\'s first attack from its rear deals ' + F.card.opening + ' more.'); }
  if (b.def.attrition) {                       // Attrition N: past Armor, after the boss ability
    var att = alive();
    if (att.length) log('', '  Attrition ' + b.def.attrition + ': every character loses ' + b.def.attrition + ' Health.');
    att.forEach(function (c) { c.hp -= b.def.attrition; if (c.hp <= 0) log('', '  ' + c.name + ' is defeated.'); });
  }
  if (F.rafts && F.rafts.length && F.current != null) F.rafts.forEach(function (r, ri) {      // rafts drift 1 hex with the current and carry their riders
    var d = WIND[F.current], nh = r.hexes.map(function (h) { return add(h, d); }), riders = F.chars.filter(function (c) { return c.hp > 0 && r.hexes.some(function (h) { return same(h, c.pos); }); });
    var ok = nh.every(function (h) { return inBoard(h) && waterRing(h, F.tide) && !same(h, F.boss.pos) && !F.adds.some(function (a) { return same(a.pos, h); }) && !F.rafts.some(function (o, oi) { return oi !== ri && o.hexes.some(function (x) { return same(x, h); }); }) && !F.chars.some(function (c) { return c.hp > 0 && same(c.pos, h) && riders.indexOf(c) < 0; }); });
    if (ok) { r.hexes = nh; riders.forEach(function (c) { c.pos = add(c.pos, d); }); log('', '  A raft drifts ' + WINDN[F.current] + (riders.length ? ', carrying ' + riders.map(function (c) { return c.name; }).join(' and ') : '') + '.'); }
  });
  F.adds.forEach(function (a) { if (a.drum) a.beats++; });      // War Drums grow louder every round they stand
  if (b.def.drums && b.def.drums.heal && b.hp > 0) { var nd = F.adds.filter(function (a) { return a.drum; }).length; if (nd) { b.hp = Math.min(b.max, b.hp + b.def.drums.heal * nd); log('', '  The War Drums rally ' + b.def.n + ': heals ' + b.def.drums.heal * nd + ' (Health ' + b.hp + ').'); } }
  F.chars.forEach(function (c) { if (!c.anchorE || c.hp <= 0) return; var hk = key(c.pos);      // Tide Anchor: ending the round in water, lava or a marked hex gives 1 Energy next round
    if (isWater(c.pos) || (F.safe && !F.safe.hex[hk]) || (F.marks && F.marks.hex[hk]) || (F.lmarks && F.lmarks.hex[hk])) { c.gainE = 1; log('', '  Tide Anchor: ' + c.name + ' gains 1 Energy next round.'); } });
  F.chars.forEach(function (c) { if (!c.crgain && c.crushed > 0) c.crushed--; c.crgain = false; });      // Crushed fades by 1 in a round without a new one
  F.chars.forEach(function (c) { if (!c.bgain && c.blight > 0) c.blight--; c.bgain = false; c.sgain = false; if (!c.sungain && c.sunder > 0) c.sunder--; c.sungain = false; });     // Blight and Sunder fade by 1 in a round without a new one; Stone doesn't fade     // Blight fades by 1 in a round without new Blight
  endRound();
  if (b.def.rocks && F.card.shuffle && F.rocks.length < b.def.rocks.n) queue.push({ kind: 'rock', ring: b.def.rocks.ring });      // a reshuffle brings one rock back
  if (F.phase === 'reveal') { F.place = queue; trimPlace(); }
}

/* ---------- loot ---------- */
function lootPool(pc, b) {
  var pool = [];
  b.drops.forEach(function (id) { if (A[id].cap && A[id].cls !== pc.cls) return; for (var w = 0; w < (b.tier >= 5 ? 3 : 2); w++) pool.push(id); });           // Boss Tier drops are twice as likely (three times from a Tier 5 boss, 2026-11-22); Capstones only for their class
  if (b.tier >= 1) Object.keys(A).forEach(function (id) {
    var a = A[id];
    if ((a.cls === pc.cls || a.cls === 'all') && a.type !== 'Cons' && !a.v4only && !(V5 && a.classDrop) && (a.tier === b.tier || a.tier === b.tier + 1)) pool.push(V5 && S.goldCards ? 'gold_' + (S.v5goldCard ? S.v5goldCard[b.tier] : goldOf(id)) : id);      // v5: a Gold card worth it
  });
  return pool;
}
function spendCons() {                             // copies drunk in a counted fight are gone for good
  F.chars.forEach(function (c) {
    var pc = C.party[c.pi]; if (!pc) return;
    Object.keys(c.drank).forEach(function (id) { for (var k = 0; k < c.drank[id]; k++) { var j = pc.inv.indexOf(id); if (j >= 0) pc.inv.splice(j, 1); } if (pc.inv.indexOf(id) < 0) pc.load = pc.load.filter(function (x) { return x !== id; }); });
  });
}
function drawCons(b) {                              // the consumable draw: Tonic 1/2, Remedy 1/3, Curio 1/6
  if (V5) { var p5 = Object.keys(A).filter(function (id) { return (A[id].fam === 'Remedy' || A[id].fam === 'Curio') && !A[id].v4only; }); return p5[rnd(p5.length)]; }      // v5: no Tonics; each Remedy and Curio equally likely
  var r = rnd(6), fam = r < 3 ? 'Tonic' : r < 5 ? 'Remedy' : 'Curio', t = Math.min(5, Math.max(1, b.tier + rnd(2)));
  var pool = Object.keys(A).filter(function (id) { var a = A[id]; return a.fam === fam && (fam !== 'Tonic' || a.tier === t); });
  if (!pool.length) pool = Object.keys(A).filter(function (id) { return A[id].fam === fam && (fam !== 'Tonic' || A[id].tier <= t); });
  return pool[rnd(pool.length)];
}
function v5Drop(pc, b) {      // loot at the table (user 2026-12-19): roll a die; on a 1 or 2 a Boss Tier drop your class can use, else a Gold card for the boss's Tier
  var own = b.drops.filter(function (id) { return !(A[id].cap && A[id].cls !== 'all' && A[id].cls !== pc.cls); });
  var gold = S.goldCards && S.v5goldCard && S.v5goldCard[b.tier] ? 'gold_' + S.v5goldCard[b.tier] : null;
  if (!gold || (rnd(6) < 2 && own.length)) return own.length ? own[rnd(own.length)] : gold;
  return gold;
}
function rollLoot() {
  spendCons();
  var b = F.boss.def, first = b.first && !C.wins[b.id];
  LOOT = { boss: b, drops: C.party.map(function (pc) { var pool = lootPool(pc, b); return first ? b.first : V5 ? v5Drop(pc, b) : pool[rnd(pool.length)]; }) };
  LOOT.extra = C.party.map(function (pc) { if (b.tier < 5) return null; if (V5 && S.v5relics) return S.v5relics[rnd(S.v5relics.length)]; var pool = lootPool(pc, b); return pool[rnd(pool.length)]; });      // v5: the second drop rolls on the Relic pool (user 2026-12-14)      // Tier 5 bosses: two drops per character (decided 2026-11-20)
  LOOT.cons = C.party.map(function () { return Math.random() < (S.consChance == null ? 1 : S.consChance) ? drawCons(b) : null; });      // each character finds a consumable only some of the time (proposed 2026-11-26: half)
  C.found = C.found || {};
  C.party.forEach(function (pc, i) { stash().push(LOOT.drops[i]); if (LOOT.extra[i]) stash().push(LOOT.extra[i]); if (LOOT.cons[i]) { stash().push(LOOT.cons[i]); if (A[LOOT.cons[i]].fam === 'Remedy') C.found[LOOT.cons[i]] = true; } });
  C.fights++; C.wins[b.id] = (C.wins[b.id] || 0) + 1; save();
  F = null; V = 'loot';
}

/* ---------- prompts ---------- */
function ask(title, opts, cb) {
  if (!opts.length) return;
  if (AUTO) {                                   // the bot answers: heals and Armor go to whoever is hurt most, otherwise the first option
    var pick = opts[0].val;
    if (/^Add a die showing/.test(title) && BOTCI != null) pick = botBestDie(BOTCI);
    else if (/^Who does this round/.test(title)) pick = opts.slice().sort(function (x, y) { return forceScore(x.val) - forceScore(y.val); })[0].val;
    else if (/^Heal|Armor to/.test(title)) pick = opts.slice().sort(function (x, y) { var a = F.chars[x.val], b = F.chars[y.val]; return (b.max - b.hp) - (a.max - a.hp); })[0].val;
    cb(pick); return;
  }
  if (opts.length === 1 && /choose the target/.test(title)) { cb(opts[0].val); return; }
  ASK = { title: title, opts: opts, cb: cb };
}
function toast(t) { if (AUTO) return; TOAST = t; clearTimeout(toast.h); toast.h = setTimeout(function () { TOAST = null; render(); }, 2600); }

/* ---------- bot: plays the players' side (auto-play and "let the bot play this turn") ----------
   One-round lookahead: for every hex it could end on, the bot runs the boss's real resolution and compares the damage.
   Careful bot = dodges, soaks, shields and heals. Reckless bot = walks into range and attacks, nothing else. */
function autoTarget(card) { var i = autoTarget0(card); return i == null ? i : guardOf(i); }      // Intervene
function autoTarget0(card) {
  var al = F.chars.map(function (c, i) { return i; }).filter(function (i) { return F.chars[i].hp > 0; });
  if (!al.length || card.tg === 'adjacent' || card.tg === 'all' || card.tg === 'self') return null;
  if (card.tg === 'orb') { if (F.orb && F.orb.holder != null && F.chars[F.orb.holder].hp > 0) return F.orb.holder; card = { tg: 'furthest', n: card.n }; }
  if (F.force != null && F.chars[F.force].hp > 0) return F.force;
  if (card.mark && F.rt != null && F.chars[F.rt].hp > 0) return F.rt;
  var t = al.filter(function (i) { return F.chars[i].taunt; })[0]; if (t != null) return t;
  al = al.filter(function (i) { return !smokeHidden(i); }); if (!al.length) return null;      // Smoke Bomb
  if (card.tg === 'ldd') return F.ldd != null && F.chars[F.ldd].hp > 0 && al.indexOf(F.ldd) >= 0 ? F.ldd : al[0];
  if (card.tg === 'lowest') return al.slice().sort(function (x, y) { return F.chars[x].hp - F.chars[y].hp; })[0];
  if (card.tg === 'shadow') { var mx2 = Math.max.apply(null, al.map(function (i) { return F.chars[i].shadow || 0; })); return al.filter(function (i) { return (F.chars[i].shadow || 0) === mx2; })[0]; }
  return al.slice().sort(function (x, y) { return (dist(F.chars[x].pos, F.boss.pos) - dist(F.chars[y].pos, F.boss.pos)) * (card.tg === 'closest' ? 1 : -1); })[0];
}
function forecast() {                 // what the boss's turn would do right now: damage per character and a party score
  /* Tier 4 up, "last dealt damage" cards: any character may still end up the target, so the careful bot plans for the worst one
     (this keeps the party grouped for split damage). Tiers 0-3 keep the old forecast so their bot numbers stay comparable. */
  if (F.card && F.card.tg === 'ldd' && F.boss.def.tier >= 4 && F.force == null && !F.chars.some(function (c) { return c.hp > 0 && c.taunt; })) {
    var worst = null, keep = F.ldd;
    alive().forEach(function (c) { F.ldd = F.chars.indexOf(c); var f = forecast1(); if (!worst || f.score > worst.score) worst = f; });
    F.ldd = keep; return worst || forecast1();
  }
  return forecast1();
}
function forecast1() {
  var swp = F.twin && F.card.twin && F.card.twin !== 'both' && F.boss.tkey !== F.card.twin && F.twin.hp > 0; if (swp) swapTwin();
  var plan = buildPlan(F.card, autoTarget(F.card), F.linger), per = F.chars.map(function () { return 0; }), score = 0, b = F.boss.def;
  var bl = F.chars.map(function (c) { return c.blight || 0; }), sh = F.chars.map(function (c) { return c.shadow || 0; });
  var fbp = F.twin ? F.boss.pos : null, ftp = F.twin ? F.twin.pos : null;      // where the twins end the round
  plan.steps.forEach(function (s) {
    if (s.k === 'shadow') {
      var sc = F.chars[s.ci]; sh[s.ci]++;
      if (sh[s.ci] >= 3) { per[s.ci] += Math.max(0, (b.eclipsed || [9])[0] - sc.armor - sc.baseArmor); score += (b.eclipsed || [9, 6])[1]; sh[s.ci] = 0; } else score += 2 * sh[s.ci];
    } else if (s.k === 'stone') { var so = F.chars[s.ci]; if (so.mirror && !so.mirrorUsed) return; score += so.stone >= 2 ? 10 : 2 * (so.stone + 1);
    } else if (s.k === 'sunder') { score += 2 + 2 * (F.chars[s.ci].sunder || 0);
    } else if (s.k === 'crushed') { score += 4 + 5 * (F.chars[s.ci].crushed || 0);
    } else if (s.k === 'empower') { score += s.amt + 8;
    } else if (s.k === 'lavaend') { per[s.ci] += s.amt; score += 1;
    } else if (s.k === 'bexposed') { score -= 4;
    } else if (s.k === 'rock') { score += 4;
    } else if (s.k === 'plate') { score += 6;
    } else if (s.k === 'blight') {
      var oc = F.chars[s.ci]; if (oc.noBlight) return; bl[s.ci]++;
      if (bl[s.ci] >= 3) { per[s.ci] += b.overcomePast ? (b.overcome || 6) : Math.max(0, (b.overcome || 6) - oc.armor - oc.baseArmor); score += 3; bl[s.ci] = 0; } else score += 1.5 * bl[s.ci];
    } else if (s.k === 'hit') {
      var o = F.chars[s.ci], d = 0;
      for (var t = 0; t < s.times; t++) d += Math.max(0, s.amt + (t === 0 ? o.vuln : 0) - (s.pa ? 0 : armorOf(o)));
      per[s.ci] += d; if (s.lose) score += 3; if (s.heavy && d * 2 > s.amt && !o.noStagger && !o.staggerProof) score += 3;
      if ((s.tag === 'ring' && b.ringHeal) || (s.tag === 'mark' && b.markHeal)) score += 3;
    } else if (s.k === 'fallin') { var fo2 = F.chars[s.ci]; if (fo2.hp > 0) { per[s.ci] += s.amt; score += 3; }
    } else if (s.k === 'water') { var wo = F.chars[s.ci]; if (wo.hp > 0) { per[s.ci] += s.amt; score += 3; }
    } else if (s.k === 'tide' && s.d > 0) { score += 3;
    } else if (s.k === 'fall') { var fo = F.chars[s.ci]; if (fo.hp > 0) { per[s.ci] += fo.hp; score += 30; }
    } else if (s.k === 'bhit') score -= s.amt; else if (s.k === 'bheal') score += s.amt; else if (s.k === 'theal') score += s.amt + 10;      // the twin heals and both are Hardened
    if (F.twin) { if (s.k === 'bmove') fbp = s.to; else if (s.k === 'twmove') ftp = s.to; else if (s.k === 'mswap') { fbp = s.b; ftp = s.t; } }
  });
  if (F.twin && F.twin.hp > 0 && fbp && ftp && dist(fbp, ftp) <= b.twins.bond) score += b.twins.bondW != null ? b.twins.bondW : 8;      // Bond still on next round: the team's hits are halved
  per.forEach(function (d, i) { var o = F.chars[i]; if (o.hp > 0) score += d * (1 + d / Math.max(1, o.hp)) + (d >= o.hp ? 40 : 0); });
  if (swp) swapTwin();
  return { per: per, score: score };
}
function threatAt(ci, h) { var c = F.chars[ci], old = c.pos, om = c.moved; c.pos = h; if (c.still && !same(h, old)) c.moved = true; var f = forecast(); c.pos = old; c.moved = om; return f.score; }
function attackReach(ci, h) {         // worth about a round of attacks if the character can attack the boss from h, otherwise a pull toward range
  if (F.orb && F.orb.holder == null && !F.reck && orbCarrier() === ci) return 20 - 2 * dist(h, F.orb.pos);      // the carrier heads straight for the Orb
  var c = F.chars[ci], d = dist(h, F.boss.pos), ok = d === 1, lo = 1;
  c.acts.forEach(function (id) { var a = A[id]; if (a.rg && (a.fx.d != null || a.fx.dv)) { if (d >= a.rg[0] && d <= a.rg[1]) ok = true; lo = Math.max(lo, a.rg[0]); } });
  if (F.back && onBack(h)) { ok = true; lo = d; }
  var pull = 0;

  if (F.boss.def.drums || F.boss.def.tentacles || F.boss.def.beams || F.boss.def.meteorRocks || F.boss.def.shatter) F.adds.forEach(function (x) { if (!x.drum && !x.tentacle && !x.crystal && !x.sentry && !(x.rock && F.boss.def.rockRage)) return; var dd = dist(h, x.pos); c.acts.forEach(function (id) { var a = A[id]; if (a.rg && (a.fx.d != null || a.fx.dv) && dd >= a.rg[0] && dd <= a.rg[1]) pull = Math.max(pull, 4); }); if (dd === 1) pull = Math.max(pull, 4); });      // go and break the drums
  if (ok && !F.twin && c.acts.some(function (id) { return A[id].fx.behind; }) && dist(h, F.boss.pos) === 1 && onRearLine(h)) pull = Math.max(pull, 5);      // Move before: directly behind
  if (ok && F.twin && c.acts.some(function (id) { return A[id].fx.behind; }) && dist(h, F.boss.pos) === 1 && onRearLine(h)) pull = Math.max(pull, 5);
  var op = F.exposed && !c.openUsed && ok && zone(h, F.boss.pos, F.boss.face) === 'rear' ? F.exposed.n * 0.9 : 0;
  if (V5 && ok && F.boss.def.facing && F.boss.face != null) {      // v5: the boss's rear pays (Rogue passive, Bulwark, Regeneration, Counter Stance); his front costs
    var zh = zone(h, F.boss.pos, F.boss.face), rb = 0;
    if (zh === 'rear') { if (c.cls === 'Rogue') rb += 1.5; if (F.boss.status.bulwark) rb += 3; if (F.boss.status.regen) rb += 3; }
    if (zh === 'front' && F.boss.status.counter) rb -= 3;
    op += rb;
  }
  return (ok ? 6 : -1 * Math.abs(d - lo)) + pull + op;
}
function forceScore(i) { var old = F.force; F.force = i; var v = forecast().score; F.force = old; return v; }
function botDieWorth(ci, die) {       // the best the bot could do with this die right now
  var c = F.chars[ci], best = 0;
  ['strike'].concat(c.acts).forEach(function (aid) {
    var a = A[aid]; if (isCd(a) || a.c === 'doubles' || !costOk(a, [die], c, aid) || (a.rg && !inRange(c, a.rg))) return;
    best = Math.max(best, botValue(ci, aid, [die], false, { per: F.chars.map(function () { return 0; }) }));
  });
  return best;
}
function botBestDie(ci) { var best = 6, bv = -1; for (var v = 1; v <= 6; v++) { var w = botDieWorth(ci, { id: -1, v: v, c: 'R' }); if (w > bv) { bv = w; best = v; } } return best; }
function botWantsBg(ci) {
  var c = F.chars[ci], sp = S.backgrounds[c.bg].sp;
  if (sp === 'v5_blood') return c.hp > 8 && (c.energy >= 1 || (!cap5(c, 'quarry_rage') && aidWant(ci, 'dmg')));
  if (sp === 'v5_challenge') return true;
  if (sp === 'v5_shadow') return (c.energy >= 1 && c.hand.length >= 2) || (!cap5(c, 'eclipse_dance') && aidWant(ci, 'free'));
  if (sp === 'v5_over') return (c.energy >= 1 && c.hand.length > c.energy) || (!cap5(c, 'avalanche_mind') && aidWant(ci, 'energy'));
  if (sp === 'v5_hunt') return (c.energy >= 1 && c.hand.length >= 1) || (!cap5(c, 'summit_sight') && aidWant(ci, 'dmg'));
  if (sp === 'v5_sanct' && (S.v5sanctOver || cap5(c, 'moonwell'))) return true;      // overheal becomes Armor: always worth firing when ready
  if (sp === 'v5_sanct') return F.chars.some(function (o, i) { return o.hp > 0 && (i === ci || dist(o.pos, c.pos) <= 2) && o.max - o.hp >= 3; });
  if (sp === 'bg_berserk') return c.hp > 10 && c.energy >= 1 && c.hand.length > 0;
  if (sp === 'bg_target') return /closest|furthest|ldd/.test(F.card.tg) && F.force == null;
  if (sp === 'bg_ranger') return c.energy >= 1 || attackReach(ci, c.pos) < 6;
  if (sp === 'rerollall') return c.hand.some(function (d) { return botDieWorth(ci, d) < 1.5; });
  return true;
}
function botHex(ci, m, reckless) {    // best hex to end a move on
  var lbf = F.boss.def.lava ? lavaBFS(ci) : null;
  var c = F.chars[ci], opts = reach(ci, m), best = null, cur = (reckless ? 0 : -threatAt(ci, c.pos)) + attackReach(ci, c.pos);
  Object.keys(opts).forEach(function (k) {
    var h = unkey(k), v = (reckless ? 0 : -threatAt(ci, h)) + attackReach(ci, h) - 0.05 * opts[k] - (lbf ? lavaPen(F.chars[ci], (m.tp ? (isLava(h) ? 1 : 0) : (lbf[k] || 0)) * F.boss.def.lava.move) : 0);
    if (!best || v > best.v) best = { h: h, v: v };
  });
  return best && (best.v > cur + 0.01 || m.exact) ? best : { h: null, v: cur };
}
function botSettle(ci, reckless) {    // finish whatever the last action opened: a move, a reroll, a pillar to pick
  for (var g = 0; g < 6 && F.mode && F.phase === 'act'; g++) {
    var m = F.mode;
    if (m.k === 'move') { var b = botHex(m.ci, m, reckless); if (b.h) tapHex(b.h); if (F.mode && F.mode.k === 'move') endMove(); }
    else if (m.k === 'reroll') {
      var rc = F.chars[m.ci];
      rc.hand.forEach(function (d) { if (m.left > 0 && botDieWorth(m.ci, d) < 1.5) { d.v = roll(d.c); m.left--; } });
      F.mode = null;
    }
    else F.mode = null;
  }
}
function botPlace() {
  for (var g = 0; g < 12; g++) {
    trimPlace(); if (!F.place.length) return;
    var p = F.place[0], al = alive(), opts = HEXES.filter(function (h) { return placeOk(p, h); });
    function near(h) { return Math.min.apply(null, al.map(function (c) { return dist(c.pos, h); })); }
    if (p.kind === 'rock') { var fh = al.slice().sort(function (a, b) { return dist(b.pos, F.boss.pos) - dist(a.pos, F.boss.pos); })[F.rocks.length % al.length].pos; opts.sort(function (x, y) { return dist(x, fh) - dist(y, fh); }); tapHex(opts[0]); continue; }      // between the boss and the furthest hero
    opts.sort(function (x, y) { return p.kind === 'pillar' ? near(y) - near(x) : near(x) - near(y); });
    tapHex(opts[0]);
  }
}
function botValue(ci, aid, dice, reckless, base) {
  var c = F.chars[ci], a = A[aid], v = dice[0].v, col = dice[0].c, fx = {}, k, val = 0, e = a.e == null ? 1 : a.e;
  for (k in a.fx) fx[k] = a.fx[k];
  if (fx.ifv && v === fx.ifv.v) for (k in fx.ifv) fx[k] = fx.ifv[k];
  if (fx.sp === 'taunt' && (F.boss.def.tier < 4 || reckless || c.taunt)) return 0;
  if (fx.keep || fx.sp === 'split' || fx.sp === 'reroll1' || fx.sp === 'salvage' || fx.sp === 'slow') return 0;
  if (fx.arHalfV) fx.ar = Math.ceil(v / 2);
  if (fx.arV) fx.ar = v;
  if (fx.sp === 'called') {      // Called Shot: worth it when other dice in hand show the same number and can pay attacks
    var same5 = c.hand.filter(function (x) { return dice.indexOf(x) < 0 && x.v === v; }).length;
    return c.energy - e >= 1 ? Math.min(same5, c.energy - e) * fx.callN * 0.8 - 1 : 0;
  }
  if (fx.sp === 'lowblow') {}
  if (fx.sp === 'laststand') return c.energy - e >= 0 ? 6 : 0;      // a big hit halved
  if (fx.sp === 'banner') return F.chars.filter(function (o, oi) { return oi !== ci && o.hp > 0 && dist(o.pos, c.pos) === 1; }).length * (fx.bn + (col === 'R' || col === 'W' ? fx.bnR || 0 : 0)) * 0.8;
  if (fx.sp === 'draw2') return c.energy - e >= 1 && c.hp > 8 ? 4 : 0;
  if (fx.sp === 'help') { if (HELPING) return 0; HELPING = true; var hhOk = aidList(ci).slice(1).some(function (i) { return aidScore(i, 'dmg') > 0; }); HELPING = false; return hhOk ? fx.hN * 0.85 : 0; }      // HELPING: two heroes with a Helping Hand must not ask each other forever
  if (fx.sp === 'shared' || fx.sp === 'rallycry') {      // a boost for an ally: about what one ally action is worth
    var ally5 = F.chars.some(function (o, oi) { return oi !== ci && o.hp > 0 && (fx.sp === 'shared' || dist(o.pos, c.pos) <= 3); });
    return ally5 ? (fx.sp === 'shared' ? (fx.sh + (col === 'R' || col === 'W' ? fx.shR || 0 : 0)) * 0.8 : 3) : 0;
  }
  var isR = col === 'R' || col === 'W', isY = col === 'Y' || col === 'W', isB = col === 'B' || col === 'W', t = tgt();
  var v5d = 0;      // v5: combo colours, Smith pip, Dice Difference, class passives
  if (V5) {
    if (dice.length > 1) dice.forEach(function (d) { if (d.c === 'R' || d.c === 'W') isR = true; if (d.c === 'Y' || d.c === 'W') isY = true; if (d.c === 'B' || d.c === 'W') isB = true; });
    var pc5 = C && C.party ? C.party[c.pi] : null, pc5c = pipOf(pc5, aid), pip5 = pc5c && dice.some(function (d) { return d.c === pc5c || d.c === 'W'; }) ? 1 : 0;
    if (fx.sp === 'roar') { var nr = 1 + (dist(c.pos, F.boss.pos) <= 2 ? 1 : 0) + F.chars.filter(function (o, oi) { return oi !== ci && o.hp > 0 && dist(o.pos, c.pos) <= 2; }).length; fx.ar = fx.arPer * Math.min(fx.nCap || 99, nr) + (isB && fx.bPer ? (fx.b || 0) * (Math.min(fx.nCap || 99, nr) - 1) : 0) + pip5; }
    if (fx.sp === 'shimmer') { var shh = fx.shN + (isB ? fx.shB : 0); val += fx.shN + 1.1 * F.chars.reduce(function (t2, o) { return t2 + (o.hp > 0 ? Math.min(shh, o.max - o.hp) : 0); }, 0); }
    if (fx.sp === 'holyburst') { var hbb = hbBest(ci, fx.hbN, 2 * fx.hbN + (isB ? fx.b : 0) + pip5); val += hbb ? hbb.sc : 0; }
    if (fx.sp === 'twinprayer') { var ally3 = F.chars.some(function (o, oi) { return oi !== ci && o.hp > 0 && dist(o.pos, c.pos) <= 3 && o.max - o.hp >= 2; }); fx.hl = fx.hlSelf + pip5 + (ally3 ? fx.hlAlly + (isB ? fx.b : 0) : 0); }
    if (fx.ar && fx.sp !== 'roar' && pip5) fx.ar += 1; if (fx.hl && fx.sp !== 'twinprayer' && pip5) fx.hl += 1;
    if (fx.mvFirst && fx.drg && dist(c.pos, t ? t.pos : F.boss.pos) - (fx.mv || 0) > fx.drg[1]) { delete fx.d; delete fx.dv; }      // a move-then-hit that can't reach: no hit
    if (fx.d != null || fx.dv) {
      var rng5 = !!(a.rg && a.rg[0] >= 2), tp5 = t ? t.pos : F.boss.pos;
      v5d += pip5;
      if (fx.perDiff && dice.length >= 2) v5d += fx.perDiff * Math.abs(dice[0].v - dice[1].v);
      if (fx.perDie) v5d += fx.perDie * dice.length;
      if (fx.perHex && rng5) v5d += fx.perHex * Math.max(0, dist(c.pos, tp5) - 2);
      if (fx.rearX && F.boss.def.facing && zone(c.pos, F.boss.pos, F.boss.face) === 'rear') v5d *= fx.rearX;
      if (fx.dmgPerDisc) v5d += Math.min(fx.dmgPerDisc[1], Math.floor(fx.dmgPerDisc[0] * c.discard.length));
      if (fx.perColor) { var cl5 = {}; for (var kc in (c.cols || {})) cl5[kc] = 1; dice.forEach(function (d) { cl5[d.c] = 1; }); v5d += fx.perColor * Object.keys(cl5).length; }
      if (fx.dumpE) v5d += fx.dumpE * Math.max(e, c.energy) - (c.energy - e) * 2.5;      // spends the rest of the Energy
      if (c.called && v === c.called.v) v5d += c.called.n;
      if (c.markHex && rng5) v5d += Math.max(0, dist(c.pos, tp5) - 2);
      if (rng5 && c.nextR) v5d += c.nextR;
      if (c.cls === 'Archer' && rng5) v5d += Math.max(0, dist(c.pos, tp5) - (cap5(c, 'eagle_eye') ? 1 : 3));
      var rip5 = cap5(c, 'riptide'), rear5 = !t && F.boss.def.facing && F.boss.face != null && zone(c.pos, F.boss.pos, F.boss.face) === 'rear';
      if (c.cls === 'Rogue' && (c.apN || 0) < (rip5 ? 2 : 1) && (c.moved || fx.mvFirst)) v5d += rip5 ? (rear5 ? 4 : 2) : (rear5 ? 2 : 1);
      if (c.cls === 'Barbarian' && c.hurtLast) v5d += !c.apUsed ? (cap5(c, 'mountains_fury') ? 3 : 1) : (cap5(c, 'mountains_fury') ? 1 : 0);
      v5d += (c.allAtk || 0) + (c.next2n > 0 ? c.next2 : 0) + (F.provoke || 0);      // Capstones: Quarry Rage, Summit Sight, Provoke
      if (!t && F.boss.def.facing && F.boss.face != null) { var z5 = zone(c.pos, F.boss.pos, F.boss.face);
        if (F.boss.status.bulwark && z5 === 'front') v5d -= 2;
        if (F.boss.status.regen && z5 !== 'rear') v5d -= 2;
        if (F.boss.status.counter && z5 === 'front' && !reckless) v5d -= 3; }
    }
  }
  if (fx.omniB != null) { if (!isR) delete fx.d; if (isB) { fx.hl = fx.omniB; fx.b = 0; } if (isY) { fx.mv = fx.omniY; fx.y = 0; } }
  if (fx.sp === 'seize') { if (reckless || !F.orb || F.orb.holder != null) return 0; var dmgActs = c.acts.filter(function (id) { var x = A[id]; return (x.fx.d != null || x.fx.dv) && x.type !== 'Wep'; }).length; return 9 + 2 * alive().length - 1.2 * F.boss.def.orbBurn.base - (dmgActs ? 0 : 5); }      // full damage for the team, less the burn and the lost Weapons
  var hitsN = 1;
  if (fx.d != null || fx.dv) {
    var per = (fx.d || 0) + (fx.dv ? v : 0) + (isR && !fx.flat ? (fx.r || 0) : 0) + (fx.flat ? 0 : c.power) + v5d;
    if (fx.still && !c.moved) per += fx.still; if (fx.moved && c.moved) per += fx.moved[0];
    if (!fx.flat) per += (isY ? (fx.yd || 0) : 0) + (isB ? (fx.bd || 0) : 0);
    if (fx.ally && F.chars.some(function (o, oi) { return oi !== ci && o.hp > 0 && dist(o.pos, c.pos) === 1; })) per += fx.ally;
    if (fx.armDmg) per += fx.armDmg * Math.max(0, armorOf(c)) * 0.85 + (c.energy - e >= 1 ? 3 : 0);      // retaliation: Armor now (more may come), if still next to the boss
    if (fx.behind && !t && F.boss.def.facing && onRearLine(c.pos)) per *= fx.behind; if (fx.low && c.hp * 2 <= c.max) per += fx.low;
    if (fx.miss) per += fx.miss * Math.max(0, c.max - c.hp);
    if (fx.hexStill && !c.moved) per += fx.hexStill * dist(c.pos, t ? t.pos : F.boss.pos);
    if (!fx.flat && c.t6) { if (c.t6.six && v === 6) per += c.t6.six; if (c.t6.chainB && fx.chain && c.chain[aid] != null) per += c.t6.chainB; if (c.t6.anchor && !c.moved) per += c.t6.anchor; if (c.t6.mom && c.moved && !c.momUsed) per += c.t6.mom; }
    if (fx.arB && isB) val += fx.arB * 0.5;
    if ((fx.rear || fx.flank) && !t && F.boss.def.facing) { var zb = zone(c.pos, F.boss.pos, F.boss.face); if (zb === 'rear') per += fx.rear || 0; if (zb === 'flank') per += fx.flank || 0; }
    if (fx.dumpR && !DUMPG) { DUMPG = true; try { var dr = c.hand.filter(function (x) { return x.c === 'R' && dice.indexOf(x) < 0 && botDieWorth(ci, x) < (fx.r || 0) * 0.9; }).length; per += (fx.r || 0) * dr; } finally { DUMPG = false; } }      // Dumping red: the spare red dice it would add
    if (t && t.hits && per > 0) hitsN = fx.times || 1;
    var d = per * (fx.times || 1) + c.next + (fx.stay || 0) * 0.5 + (fx.ifMoves || 0) * 0.5;
    if (!t && F.boss.def.plating && !fx.aoe) { var hn = fx.times || 1; d = Math.max(0, d - Math.min(per, F.plates || 0) * hn); if (F.plates > 0 && per + c.next >= F.boss.def.plating.crack) d += 6; if (F.card && F.card.breakable && F.reinfBroken !== F.round && per + c.next >= F.boss.def.plating.crack && dist(c.pos, F.boss.pos) === 1) d += 12; }      // Plating: small hits lose most; cracking a plate is worth a lot
    if (!t && F.exposed && !c.openUsed && zone(c.pos, F.boss.pos, F.boss.face) === 'rear') d += F.exposed.n;
    if (!t && F.card && F.card.interrupt && F.intr !== F.round && !reckless && per + c.next + (F.exposed && !c.openUsed && zone(c.pos, F.boss.pos, F.boss.face) === 'rear' ? F.exposed.n : 0) >= F.card.interrupt.n) d += F.card.interrupt.bot || 6;
    if (!t && F.bastion && F.bastion.hp > 0) { var bm = S.v5basRear && F.boss.def.facing && zone(c.pos, F.boss.pos, F.boss.face) === 'rear' ? 2 : 1; d += Math.min(d * bm, F.bastion.hp) * 0.8 + (d * bm >= F.bastion.hp ? 12 : 0); }      // break the Bastion
    if (fx.aoe) d = d * enemiesNear(c, fx.aoe);
    else if (t && t.bomb) {
      var bb = F.boss.def.bombs; d = (dist(F.boss.pos, t.pos) <= 1 ? bb.boss : 0) + (t.fuse <= 1 ? 2 : 0);
      F.chars.forEach(function (o) { if (o.hp > 0 && dist(o.pos, t.pos) <= 1) d -= Math.max(0, bb.dmg - o.armor - o.baseArmor) * 1.5; });
      if (fx.aoe) d = Math.max(d, 0);
    }
    else if (t && t.drum && t.hits) d = d > 0 ? 7 + (t.hp === 1 ? 6 : 0) : 0;      // a War Drum: 3 hits, whatever the damage
    else if (t && t.drum) d = Math.min(d, t.hp) * 1.4 + (d >= t.hp ? 4 + 3 * (F.boss.def.drums.bonus + 2 * (F.boss.def.drums.sunder || 0) + F.boss.def.drums.grow * ((t.beats || 0) + 1)) : 0);       // a War Drum: every hit he lands grows while it stands
    else if (t && t.hits) d = d > 0 ? (t.crystal ? (F.boss.def.beams ? F.boss.def.beams.heal * 0.6 + 2 : 6) : (F.boss.def.rockRage ? 2 * F.boss.def.rockRage : 1.5)) + (t.hp === 1 ? (t.crystal ? 8 : 3) : 0) : 0;      // a crystal or rock: one hit, whatever its damage
    else if (t) d = Math.min(d, t.hp) + (d >= t.hp ? (t.tentacle ? 6 : t.sentry ? 6 + Math.max(0, 8 - dist(t.pos, orbPos())) : 3) : 0);
    else if (hardened() && !c.pierce && !bondOn() && !orbLoose()) d = d / 2;      // Bond and the loose Orb: valued in full, so the bot still goes for the Orb and the twins as it was tuned
    if (t && t.hits && hitsN > 1) d *= Math.min(hitsN, t.hp);      // several hits break it faster
    if (fx.linger) d *= 1.8;
    if (!t && F.submerged) d = 0;
    if (a.type === 'Cons') d -= 3;
    val += d;
  }
  if (fx.nx && c.energy - e >= 1 && c.hand.length > dice.length) val += fx.nx[0] * 0.7;
  if (fx.nxRng && c.energy - e >= 1 && c.hand.length > dice.length && c.acts.some(function (id) { return A[id].rg && A[id].rg[0] >= 2; })) val += fx.nxRng * 0.7;
  if (fx.peg && c.energy - e >= 1 && c.hand.length > dice.length) val += (fx.peg[0] + (isY ? fx.peg[1] : 0)) * 0.8;
  if (c.help && (fx.d != null || fx.dv || fx.ar || fx.hl)) val += c.help * 0.9;
  if (c.peg && !fx.peg && (fx.d != null || fx.dv || fx.ar || fx.hl)) val += c.peg * 0.9;
  if (!reckless) {
    if (fx.ar) { var ar = fx.ar + (isB ? (fx.b || 0) : 0); val += Math.min(ar * 1.5, base.per[ci]) * 1.3; }
    if (fx.hl && fx.overAr) { var amt0 = fx.hl + (isB ? (fx.b || 0) : 0), mo = 0; F.chars.forEach(function (o, i) { if (o.hp > 0 && (i === ci || dist(o.pos, c.pos) <= (fx.hrg != null ? fx.hrg : 3))) mo = Math.max(mo, o.max - o.hp); }); val += Math.floor(Math.max(0, amt0 - mo) * fx.overAr) * 0.8; }
    if (fx.hl) { var amt = fx.hl + (fx.hlv ? v : 0) + (isB ? (fx.b || 0) : 0) + (fx.hlDisc ? fx.hlDisc * Math.min(fx.hlDiscN || 99, c.discard.length) : 0) + (a.type !== 'Cons' && c.t6 ? c.t6.mend : 0), miss = 0; F.chars.forEach(function (o, i) { if (o.hp > 0 && (i === ci || dist(o.pos, c.pos) <= (fx.hrg != null ? fx.hrg : 3))) miss = Math.max(miss, o.max - o.hp); /* a heal on a Blighted character is halved, but the bot counts it whole: healing more often plays better */ }); val += Math.min(amt, miss) * (fx.scorchT ? 0.7 : 1.1); if (a.type === 'Cons' && (miss < amt || c.hp > c.max * 0.6)) val = 0; }
    if (fx.sp === 'stoneform') { var sa = fx.bOnce ? fx.ars * c.energy + (isB ? (fx.b || 0) : 0) : (fx.ars + (isB ? (fx.b || 0) : 0)) * c.energy; val += Math.min(sa * 1.5, base.per[ci]) * 1.3 - (c.energy - 1) * 3; }
    if (fx.sp === 'sanctuary') F.chars.forEach(function (o, oi) { if (oi !== ci && o.hp > 0 && dist(o.pos, c.pos) === 1) val += Math.min(fx.hlA + (isB ? fx.b || 0 : 0), o.max - o.hp) * 1.1 * 1.8; });      // Linger: about twice
    if (fx.sp === 'secondwind' && dice.length >= 2) val += Math.min(Math.floor(Math.abs(dice[0].v - dice[1].v) / 2) + (isB ? fx.b || 0 : 0), c.max - c.hp) * 1.1 * 1.8;
    if (fx.fireproof || fx.noPush || fx.noStar) val += 1;
    if (a.type === 'Cons' && fx.ar) val -= 3;                    // used up: keep it for a real hit
    if (fx.sp === 'stoneskin') val += (F.round <= 3 ? 6 : 3) * fx.amt;
    if (fx.sp === 'taunt') { c.taunt = true; var ft = forecast(); c.taunt = false; val += (base.score - ft.score) - 1; }
    if (fx.sp === 'antidote' || fx.sp === 'smoke' || fx.sp === 'firetonic') {   // what the boss's turn would cost without it, less a reserve
      var sv0 = { bl: c.blight, nb: c.noBlight, sm: c.smoke, nt: F.noTurn, ft: c.fireTonic };
      if (fx.sp === 'antidote') { c.blight = 0; c.noBlight = true; } else if (fx.sp === 'smoke') { c.smoke = true; F.noTurn = true; } else c.fireTonic = true;
      var f2 = forecast(); c.blight = sv0.bl; c.noBlight = sv0.nb; c.smoke = sv0.sm; F.noTurn = sv0.nt; c.fireTonic = sv0.ft;
      val += (base.score - f2.score) + (fx.sp === 'antidote' ? sv0.bl * 1.5 + Math.min(4 * sv0.bl, c.max - c.hp) * 1.1 : 0) - 3;
    }
    if (fx.sp === 'hourglass') val += c.pool.length <= 2 ? 3 : 0;
    if (fx.sp === 'scroll') val += c.energy >= 1 && c.hand.length >= 3 ? 2.5 : 0;
    if (fx.sp === 'coin') val += c.hand.length >= 2 ? 1.5 : 0;
  }
  var n = (fx.mv || 0) + (fx.mvv ? v : 0); if (n && !fx.flat) n += (isY ? (fx.y || 0) : 0) + c.speed;
  if (fx.sp === 'teleport') n = fx.tp;
  if (n) {
    var bh = botHex(ci, { k: 'move', ci: ci, left: n, tp: fx.sp === 'teleport', exact: fx.exact, adjBoss: fx.adjBoss }, reckless);
    var cur = (reckless ? 0 : -threatAt(ci, c.pos)) + attackReach(ci, c.pos);
    if (bh.h) val += bh.v - cur;
  }
  return val;
}
function bigSets(c, pairs) {      // v5: straights of 3 and 4 dice (and Triples) for actions that cost them
  var want = {}; c.acts.forEach(function (id) { var k = A[id].c; if (k === 'straight3' || k === 'straight4' || k === 'triples' || k === 'sum15' || k === 'set13') want[k] = 1; });
  if (!want.straight3 && !want.straight4 && !want.triples && !want.sum15 && !want.set13) return;
  var h = c.hand, n = h.length;
  for (var i = 0; i < n; i++) for (var j = i + 1; j < n; j++) for (var k = j + 1; k < n; k++) {
    var t3 = [h[i], h[j], h[k]];
    if ((want.straight3 && comboOk('straight3', t3)) || (want.triples && comboOk('triples', t3)) || (want.sum15 && comboOk('sum15', t3)) || (want.set13 && comboOk('set13', t3))) pairs.push(t3);
    if (want.straight4 || want.straight3 || want.sum15) for (var l = k + 1; l < n; l++) { var t4 = t3.concat([h[l]]); if (want.sum15 && comboOk('sum15', t4)) pairs.push(t4); if (want.straight4 && comboOk('straight4', t4)) pairs.push(t4); if (want.straight3 && comboOk('straight3', t4)) pairs.push(t4); }
  }
}
function botHint(ci) {      // what the careful bot would do next with this hero, without doing it (the phone game's Hint button)
  var c = F.chars[ci]; if (!c || c.hp <= 0 || F.phase !== 'act') return null;
  var sd = F.sel.dice.slice(), sen = F.sel.en, sb = BOTCI, sr = F.reck, out = null;
  BOTCI = ci; F.reck = false;
  try {
    if (F.mode && (F.mode.k === 'move' || F.mode.k === 'free') && F.mode.ci === ci) { var h = botHex(ci, F.mode, false); if (h) out = { kind: 'hex', hex: h }; }
    else if (!F.mode && !F.place.length) {
      var ids = ['strike', 'swift_step'].concat(F.orb ? ['seize_orb'] : []).concat(c.acts), full = null, best = null;
      ids.forEach(function (aid) { if (isCd(A[aid]) && c.cd[aid] && c.cd[aid].val >= cdNeed(aid, c) && c.energy >= 1) full = aid; });
      if (c.cd.bg && c.cd.bg.val >= cdNeed('bg', c) && botWantsBg(ci)) out = { kind: 'resolve', aid: 'bg' };
      if (!out && c.energy > 0 && c.hand.length) {
        var base = forecast(), pairs = c.hand.map(function (d) { return [d]; }), ens = [null].concat(F.adds.map(function (x, i) { return i; }));
        c.hand.forEach(function (d1, i) { c.hand.forEach(function (d2, j) { if (j > i && (V5 || d1.v === d2.v)) pairs.push([d1, d2]); }); }); if (V5) bigSets(c, pairs);
        pairs.forEach(function (dice) {
          F.sel.dice = dice.map(function (d) { return d.id; });
          ids.forEach(function (aid) {
            if (isCd(A[aid])) return;
            ens.forEach(function (en) {
              if (en != null && !(A[aid].fx.d != null || A[aid].fx.dv)) return;
              F.sel.en = en; if (canUse(ci, aid)) return;
              var val = botValue(ci, aid, dice, false, base) / Math.max(1, (A[aid].e == null ? 1 : A[aid].e)) - (dice.length - 1) * (V5 ? 0.6 : 1.5);      // v5: with 4 dice a spare die is worth about 0.55
              if (val > 0.4 && (!best || val > best.val)) best = { val: val, aid: aid, ids: F.sel.dice.slice(), en: en };
            });
          });
        });
        if (full && (A[full].fx.d != null || !best || c.energy > c.hand.length)) out = { kind: 'resolve', aid: full };
        else if (best) out = { kind: 'use', aid: best.aid, ids: best.ids, en: best.en };
        else { var cds = c.acts.filter(function (aid) { return isCd(A[aid]) && !(c.cd[aid] && c.cd[aid].val >= cdNeed(aid, c)); });      // nothing worth doing: feed a Countdown
          var low = c.hand.slice().sort(function (x, y) { return x.v - y.v; })[0]; if (low) out = { kind: 'park', aid: cds[0] || 'bg', ids: [low.id] }; }
      }
      if (!out) out = { kind: 'done' };
    }
  } finally { F.sel.dice = sd; F.sel.en = sen; BOTCI = sb; F.reck = sr; }
  return out;
}
function botChar(ci, reckless) {
  var c = F.chars[ci]; BOTCI = ci; F.reck = reckless;
  if (F.twin && F.twin.hp > 0 && F.phase === 'act') {      // Twin bosses: aim at the twin it can reach, the healthier one if both (keep them even)
    var sc0 = attackReach(ci, c.pos) + 4 * F.boss.hp / F.boss.max; swapTwin(); var sc1 = attackReach(ci, c.pos) + 4 * F.boss.hp / F.boss.max; if (sc1 <= sc0) swapTwin();
  }
  if (c.setLeft > 0 && F.phase === 'act' && c.hand.length && c.hp > c.t6.setCost + 8) {      // Weighted Die: set the die that gains most, if it beats the Health it costs
    var sb = null; c.hand.forEach(function (d) { var w0 = botDieWorth(ci, d), old = d.v; for (var nv = 1; nv <= 6; nv++) { if (nv === old) continue; d.v = nv; var g = botDieWorth(ci, d) - w0; if (!sb || g > sb.g) sb = { d: d, v: nv, g: g }; } d.v = old; });
    if (sb && sb.g > c.t6.setCost + 1) { sb.d.v = sb.v; c.setLeft = 0; c.hp -= c.t6.setCost; c.hurt = true; log('', c.name + "'s Weighted Die sets a die to " + dieTxt(sb.d) + ' (takes ' + c.t6.setCost + ').'); }
  }
  if (V5 && c.cls === 'Cleric' && A.give_die && !c.once.e0_give_die && !S.v5noGift && F.phase === 'act' && c.hand.length) {      // Cleric passive (Give a Die): give the die an ally can use best, if it gains more than it costs him
    var gb = null; F.chars.forEach(function (o, oi) { if (oi === ci || o.hp <= 0) return; var room = o.energy + (S.v5giftE ? 1 : 0) - o.hand.length, worst = o.hand.length ? Math.min.apply(null, o.hand.map(function (x) { return botDieWorth(oi, x); })) : 0;
      c.hand.forEach(function (d) { var mine = botDieWorth(ci, d), theirs = botDieWorth(oi, d) - (room > 0 ? 0 : worst), g = theirs - mine; if (o.energy >= 1 && (!gb || g > gb.g)) gb = { d: d, oi: oi, g: g }; }); });
    if (gb && gb.g > 1) { c.hand.splice(c.hand.indexOf(gb.d), 1); F.chars[gb.oi].hand.push(gb.d); c.once.e0_give_die = true; if (S.v5giftE) F.chars[gb.oi].energy += 1; log('', '  ' + c.name + ' gives ' + dieTxt(gb.d) + ' to ' + F.chars[gb.oi].name + ' (Give a Die)' + (S.v5giftE ? ', with 1 Energy' : '') + '.'); }
  }
  if (V5 && S.v5rogueFlip && c.cls === 'Rogue' && !c.flipped && F.phase === 'act' && c.hand.length) {      // Rogue trick option (proposed 2026-12-15): once a round, flip a die to 7 - its value
    var fb = null; c.hand.forEach(function (d) { var w0 = botDieWorth(ci, d), old = d.v; d.v = 7 - old; var g = botDieWorth(ci, d) - w0; d.v = old; if (!fb || g > fb.g) fb = { d: d, g: g }; });
    if (fb && fb.g > 0.3) { c.flipped = true; var fo = fb.d.v; fb.d.v = 7 - fo; log('', c.name + ' flips a [' + fo + '] to ' + dieTxt(fb.d) + ' (once a round).'); }
  }
  while (c.nudgeLeft > 0 && F.phase === 'act' && c.hand.length) {      // Weighted Die: raise or lower the die that gains most by 1
    var nb = null; c.hand.forEach(function (d) { var w0 = botDieWorth(ci, d); [-1, 1].forEach(function (s) { var nv = d.v + s; if (nv < 1 || nv > 6) return; var old = d.v; d.v = nv; var g = botDieWorth(ci, d) - w0; d.v = old; if (g > 0.5 && (!nb || g > nb.g)) nb = { d: d, s: s, g: g }; }); });
    if (!nb) break; nb.d.v += nb.s; c.nudgeLeft--; log('', c.name + "'s Weighted Die turns a die to " + dieTxt(nb.d) + '.');
  }
  while (c.eye > 0 && F.phase === 'act') { var wd = c.hand.slice().sort(function (x, y) { return botDieWorth(ci, x) - botDieWorth(ci, y); })[0]; if (!wd || botDieWorth(ci, wd) >= 1.5) break; c.eye--; wd.v = roll(wd.c); log('', c.name + "'s Oracle's Eye rerolls a die to " + dieTxt(wd) + '.'); }
  if (!reckless && F.phase === 'act' && c.acts.indexOf('observation_haki') >= 0 && !c.dodge) {      // Observation Haki: set a stance die, then dodge rounds that would hurt
    var hk = A.observation_haki, he = hk.e == null ? 1 : hk.e;
    if (!c.haki && c.energy >= he && c.hand.length >= 2) { var lw = c.hand.slice().sort(function (x, y) { return botDieWorth(ci, x) - botDieWorth(ci, y); })[0]; F.sel.dice = [lw.id]; F.sel.en = null; if (!canUse(ci, 'observation_haki')) useAction(ci, 'observation_haki'); F.sel.dice = []; }
    else if (c.haki && c.energy >= he) {
      var md = c.hand.filter(function (x) { return x.v === c.haki.v; }).sort(function (x, y) { return botDieWorth(ci, x) - botDieWorth(ci, y); })[0];
      if (md) { var f0 = forecast(); c.dodge = true; var f1 = forecast(); c.dodge = false; var gain = f0.score - f1.score, cost = botDieWorth(ci, md) + 3 * he;
        if (gain > cost + 2) { F.sel.dice = [md.id]; F.sel.en = null; if (!canUse(ci, 'observation_haki')) useAction(ci, 'observation_haki'); F.sel.dice = []; } }
    }
  }
  for (var g = 0; g < 14 && F.phase === 'act' && c.hp > 0 && !F.place.length; g++) {
    var base = reckless ? { per: [] } : forecast(), best = null, ids = ['strike', 'swift_step'].concat(F.orb ? ['seize_orb'] : []).concat(c.acts), full = null;
    ids.forEach(function (aid) { if (isCd(A[aid]) && c.cd[aid] && c.cd[aid].val >= cdNeed(aid, c) && c.energy >= 1) full = aid; });
    if (!reckless && c.cd.bg && c.cd.bg.val >= cdNeed('bg', c) && botWantsBg(ci)) { F.sel.en = null; resolveCd(ci, 'bg'); botSettle(ci, reckless); }      // free: use it when it helps
    var pairs = c.hand.map(function (d) { return [d]; });
    c.hand.forEach(function (d1, i) { c.hand.forEach(function (d2, j) { if (j > i && (V5 || d1.v === d2.v)) pairs.push([d1, d2]); }); }); if (V5) bigSets(c, pairs);
    var ens = [null].concat(F.adds.map(function (x, i) { return i; }));
    pairs.forEach(function (dice) {
      F.sel.dice = dice.map(function (d) { return d.id; });
      ids.forEach(function (aid) {
        if (isCd(A[aid])) return;
        ens.forEach(function (en) {
          if (en != null && !(A[aid].fx.d != null || A[aid].fx.dv)) return;
          F.sel.en = en;
          if (canUse(ci, aid)) return;
          var val = botValue(ci, aid, dice, reckless, base) / Math.max(1, (A[aid].e == null ? 1 : A[aid].e)) - (dice.length - 1) * (V5 ? 0.6 : 1.5);      // v5: with 4 dice a spare die is worth about 0.55
          if (A[aid].fx.refund1 && dice[0].v === 1) val += 2.5;
          if (A[aid].fx.refundB && (dice[0].c === 'B' || dice[0].c === 'W')) val += 2.5;      // a blue die refunds the Energy      // a [1] refunds the Energy: about another action
          if (val > 0.4 && (!best || val > best.val)) best = { val: val, aid: aid, ids: F.sel.dice.slice(), en: en };
        });
      });
    });
    // Multi-Store (Capstone): park several dice at once when the rest of the hand can then pay for enough uses
    if (!c.mstored && c.energy >= 1 && c.hand.length >= 2 && c.acts.some(function (aid) { return A[aid].multi; })) {
      c.acts.forEach(function (aid) {
        if (!A[aid].multi || c.mstored) return;
        var need = A[aid].c[1], hs = c.hand.slice().sort(function (p, q) { return q.v - p.v; }), mb = null;
        for (var k = 1; k < hs.length; k++) {
          var park = hs.slice(0, k), rest = hs.slice(k), S = park.reduce(function (s, d) { return s + d.v; }, 0) + (c.stored[aid] ? c.stored[aid].v : 0);
          var payers = rest.filter(function (d) { return d.v + S >= need; }).slice(0, c.energy);
          if (!payers.length) continue;
          F.sel.dice = [payers[0].id]; F.sel.en = null;
          var save = c.stored[aid]; c.stored[aid] = { v: S, c: park[0].c }; var ok = !canUse(ci, aid), one = ok ? botValue(ci, aid, [payers[0]], reckless, base) : 0; if (save) c.stored[aid] = save; else delete c.stored[aid];
          var spare = Math.max(0, c.hand.length - c.energy), ws = c.hand.map(function (d) { return botDieWorth(ci, d); }).sort(function (p, q) { return p - q; }), freeW = ws.slice(0, Math.min(spare, k)).reduce(function (s, w) { return s + w; }, 0);      // dice beyond the Energy would go unused anyway
          var g = payers.reduce(function (s, d) { return s + one - botDieWorth(ci, d); }, 0) - Math.max(0, park.reduce(function (s, d) { return s + botDieWorth(ci, d); }, 0) - freeW);
          if (ok && g > 0.4 && (!mb || g > mb.g)) mb = { g: g, park: park };
        }
        F.sel.dice = [];
        if (mb) { mb.park.forEach(function (d) { F.sel.dice = [d.id]; storeDie(ci, aid); }); c.mstored = true; }
      });
      F.sel.dice = [];
    }
    // Store: once per round, park a die on a Store action (no Energy) when the stored die plus another pays for a use worth more than the stored die spent elsewhere
    if (!c.storeUsed && c.energy >= 1 && c.hand.length >= 2 && c.acts.some(function (aid) { return A[aid].store; })) {
      var sbest = null, wcache = c.hand.map(function (d) { return botDieWorth(ci, d); });
      c.acts.forEach(function (aid) {
        if (!A[aid].store || (A[aid].rg && !inRange(c, A[aid].rg) && !reckless && false)) return;
        var need = A[aid].c[1], hs = c.hand.slice();
        if (hs.some(function (d) { return d.v >= need; })) return;               // one die already pays it: no need to store
        var bx = null;                                                           // the cheapest die to store that another die can complete
        hs.forEach(function (x, xi) { if (hs.some(function (y) { return y !== x && x.v + y.v >= need; }) && (!bx || wcache[xi] < bx.w || (wcache[xi] === bx.w && x.v > bx.x.v))) bx = { x: x, w: wcache[xi] }; });
        if (!bx) return;
        var xi = c.hand.indexOf(bx.x); c.hand.splice(xi, 1); c.stored[aid] = bx.x;
        var y = c.hand.filter(function (d) { return d.v + bx.x.v >= need; }).sort(function (p, q) { return p.v - q.v; })[0];
        F.sel.dice = [y.id]; F.sel.en = null;
        if (!canUse(ci, aid)) { var v = botValue(ci, aid, [y], reckless, base) - bx.w; if (v > 0.4 && (!sbest || v > sbest.val)) sbest = { val: v, aid: aid, x: bx.x }; }
        delete c.stored[aid]; c.hand.splice(xi, 0, bx.x);
      });
      F.sel.dice = [];
      if (sbest && (!best || sbest.val > best.val)) { F.sel.dice = [sbest.x.id]; storeDie(ci, sbest.aid); continue; }
    }
    // a full Countdown costs Energy to resolve: do it for damage, or when there is Energy to spare
    if (full && (A[full].fx.d != null || A[full].fx.sp === 'eruption' || !best || c.energy > c.hand.length)) {
      F.sel.en = null; F.sel.dice = []; var eb = c.energy; resolveCd(ci, full); botSettle(ci, reckless); if (c.energy < eb) continue;
    }
    if (!best) break;
    F.sel.dice = best.ids; F.sel.en = best.en;
    useAction(ci, best.aid); botSettle(ci, reckless);
  }
  F.sel.dice = []; F.sel.en = null;
  if (F.orb && F.orb.holder === ci && F.phase === 'act') { var nob = F.boss.def.orbBurn.base + F.boss.def.orbBurn.step * F.orb.streak; if (nob >= 9 || c.hp <= nob + 8) { F.orb.pos = c.pos.slice(); F.orb.holder = null; F.orb.streak = 0; F.orb.last = ci; log('', c.name + ' puts the Orb down.'); } }      // the bot puts it down before the burn grows too big
  if (!reckless && F.phase === 'act' && c.hp > 0 && c.twinMark && !occupied(c.twinMark, ci) && threatAt(ci, c.twinMark) < threatAt(ci, c.pos) - 1) { c.pos = c.twinMark.slice(); c.twinMark = null; log('', c.name + ' steps back to the Twinned Step marker.'); }
  if (V5 && F.phase === 'act' && c.hp > 0 && c.cls === 'Mage' && c.hand.length) {      // the Mage bot holds her 2 most useful leftover dice for next round
    c.hand.slice().sort(function (x, y) { return botDieWorth(ci, y) - botDieWorth(ci, x); }).slice(0, 2).forEach(function (d) { d.held = true; });
  }
  if (F.phase === 'act' && c.hp > 0 && c.hand.length) {          // leftover dice go on a Countdown
    var cdid = c.acts.filter(function (id) { return isCd(A[id]); })[0] || (reckless ? null : 'bg');
    if (cdid) { F.sel.dice = c.hand.filter(function (d) { return !(c.noYellow && d.c === 'Y') && !d.held; }).map(function (d) { return d.id; }); if (F.sel.dice.length) park(ci, cdid); F.sel.dice = []; }
  }
}
function botFight(bid, reckless) {     // one whole fight, no screen; returns the result
  startFight(bid);
  F.chars.forEach(function (c, i) { c.pos = F.boss.def.startNear ? [[-2, 1], [-2, 2], [-1, 2], [-2, 0]][i] : [[-4, 1], [-4, 2], [-4, 0], [-4, 3]][i]; });      // the bot's party starts together on the rim (Peak Tyrant: within 2)
  for (var r = 0; r < 40 && (F.phase === 'reveal' || F.phase === 'act'); r++) {
    botPlace(); reveal(); botPlace();
    for (var pass = 0; pass < 2; pass++) F.chars.forEach(function (c, i) { if (F.phase === 'act' && c.hp > 0) botChar(i, reckless); });
    if (F.phase === 'reveal') continue;      // phase 2 started this round
    if (F.phase !== 'act') break;
    bossAct();
    if (F.phase === 'resolve' && F.plan) applyPlan();
    botPlace();
    if (F.fd == null && F.chars.some(function (c) { return c.hp <= 0; })) F.fd = F.ph || 0;
    F.phR = F.phR || []; F.phR[F.ph || 0] = (F.phR[F.ph || 0] || 0) + 1;
  }
  var res = { ph: F.ph || 0, fd: F.fd, phR: F.phR, hpAt: F.hpAt, dealt: F.chars.map(function (c) { return c.dealt || 0; }), won: F.phase === 'won', rounds: F.round, down: F.chars.filter(function (c) { return c.hp <= 0; }).length, left: Math.max(0, F.boss.hp) };
  LASTLOG = F.log;
  F = null; V = 'camp';
  return res;
}
function simTick() {
  if (!SIM) return;
  AUTO = true;
  try { for (var i = 0; i < 4 && SIM.done < SIM.n; i++) { var r = botFight(SIM.bid, SIM.reckless); SIM.done++; SIM.wins += r.won ? 1 : 0; SIM.rounds += r.rounds; SIM.down += r.down; if (!r.won) SIM.left += r.left; } }
  finally { AUTO = false; F = null; V = 'camp'; }
  if (SIM.done >= SIM.n) {
    var b = S.bosses.filter(function (x) { return x.id === SIM.bid; })[0];
    SIMRES.unshift({ boss: b.n, party: C.party.map(function (p) { return p.cls + ' (' + p.bg + ', ' + p.load.length + ')'; }).join(' + '), bot: SIM.reckless ? 'Reckless' : 'Careful', n: SIM.n, win: Math.round(100 * SIM.wins / SIM.n),
      rounds: (SIM.rounds / SIM.n).toFixed(1), down: (SIM.down / SIM.n).toFixed(1), left: SIM.n > SIM.wins ? Math.round(SIM.left / (SIM.n - SIM.wins)) : 0 });
    SIM = null;
  } else setTimeout(simTick, 0);
  render();
}
function simHtml() {
  var s = '<h3>Auto-play</h3><p class="small muted">A bot plays this party against the picked boss with the loadouts above; the campaign is not changed. Careful: dodges, soaks, shields and heals. Reckless: walks into range and attacks. The bot is a plain player, so treat the numbers as a rough guide.</p>';
  if (SIM) s += '<div class="row"><span class="pill warn">Running ' + SIM.done + ' of ' + SIM.n + '</span></div>';
  else s += '<div class="row"><button data-do="sim" data-a="0"' + (PICK ? '' : ' disabled') + '>Run 60 fights: careful bot</button><button data-do="sim" data-a="1"' + (PICK ? '' : ' disabled') + '>Run 60 fights: reckless bot</button></div>';
  if (SIMRES.length) {
    s += '<div style="overflow-x:auto"><table class="simt"><tr><th>Boss</th><th>Party (background, actions)</th><th>Bot</th><th>Wins</th><th>Rounds</th><th>Defeated per fight</th><th>Boss Health left in losses</th></tr>';
    SIMRES.slice(0, 12).forEach(function (r) { s += '<tr><td>' + esc(r.boss) + '</td><td>' + esc(r.party) + '</td><td>' + r.bot + '</td><td><b>' + r.win + '%</b> of ' + r.n + '</td><td>' + r.rounds + '</td><td>' + r.down + '</td><td>' + r.left + '</td></tr>'; });
    s += '</table></div>';
  }
  return s;
}

/* ---------- rendering ---------- */
var SZ = 22, SQ3 = Math.sqrt(3);
function px(h) { return [SZ * SQ3 * (h[0] + h[1] / 2), SZ * 1.5 * h[1]]; }
function hexPts(h) {
  var p = px(h), out = [];
  for (var i = 0; i < 6; i++) { var a = Math.PI / 180 * (60 * i - 30); out.push((p[0] + (SZ - 1) * Math.cos(a)).toFixed(1) + ',' + (p[1] + (SZ - 1) * Math.sin(a)).toFixed(1)); }
  return out.join(' ');
}
function boardSvg() {
  var m = F.mode, ok = {};
  trimPlace();
  if (F.place.length) HEXES.forEach(function (h) { if (placeOk(F.place[0], h)) ok[key(h)] = 0; });
  else if (m && (m.k === 'move' || m.k === 'free')) ok = reach(m.ci, m);
  else if (F.phase === 'reveal' && F.round === 0) HEXES.forEach(function (h) { if ((F.boss.def.startNear ? dist(h, [0, 0]) >= 1 && dist(h, [0, 0]) <= F.boss.def.startNear : dist(h, [0, 0]) === R) && !occupied(h, F.sel.ci)) ok[key(h)] = 0; });
  var w = SZ * SQ3 * (2 * R + 1) + 6, hgt = SZ * (3 * R + 2) + 6, s = '', bd0 = F.boss.def, beamHex = {};
  if (bd0.beams) F.adds.forEach(function (a) { if (a.crystal) hexLine(a.pos, F.boss.pos).slice(0, -1).forEach(function (h) { beamHex[key(h)] = 1; }); });      // crystal beam lines
  s += '<svg class="board" viewBox="' + (-w / 2) + ' ' + (-hgt / 2) + ' ' + w + ' ' + hgt + '" role="img" aria-label="Hex arena">';
  HEXES.forEach(function (h) {
    var k = key(h);
    s += '<polygon class="hexp' + (dist(h, [0, 0]) === R ? ' rim' : '') + (F.wind != null && dist(add(h, WIND[F.wind]), F.boss.pos) > dist(h, F.boss.pos) && !same(h, F.boss.pos) ? ' dw' : '') + (F.marks && F.marks.hex[k] ? ' mark' : '') + (F.lmarks && F.lmarks.hex[k] ? ' mark2' : '') + (F.safe && F.safe.hex[k] ? ' safe' : '') + (F.fire[k] ? ' fire' : '') + (isPillar(h) ? ' pillar' : '') + (bd0.facing && F.boss.face != null ? (zone(h, F.boss.pos, F.boss.face) === 'front' ? ' front' : zone(h, F.boss.pos, F.boss.face) === 'rear' ? ' rear' : '') : '') + (ok[k] != null ? ' ok' : '') + '"' + (bd0.tide && isRaft(h) ? ' style="fill:#c9a978"' : bd0.tide && isWater(h) ? ' style="fill:#b9d7f2"' : beamHex[k] ? ' style="fill:#e3d3f7"' : bd0.lava && isLava(h) ? ' style="fill:#f4b183"' : '') + ' points="' + hexPts(h) + '" data-do="hex" data-a="' + k + '"></polygon>';
  });
  var bp = px(F.boss.pos), bd = F.boss.def;
  if (F.wind != null) {
    var wv = px(WIND[F.wind]), ang = Math.atan2(wv[1], wv[0]) * 180 / Math.PI;
    s += '<g transform="translate(' + (-w / 2 + 30) + ',' + (-hgt / 2 + 26) + ')"><g transform="rotate(' + ang.toFixed(0) + ')"><path class="windarrow" d="M-14 0 L12 0 M12 0 L4 -7 M12 0 L4 7"></path></g><text class="windtxt" x="0" y="24">wind ' + WINDN[F.wind] + '</text></g>';
  }
  F.soaks.forEach(function (t) { var sp = px(t.hex); s += '<g class="soakt"><circle cx="' + sp[0] + '" cy="' + sp[1] + '" r="15"></circle><text x="' + sp[0] + '" y="' + (sp[1] - 9) + '">' + (t.beam ? 'beam' : 'soak') + '</text></g>'; });
  (F.meteors || []).forEach(function (mt) { var mp = px(mt.hex); s += '<circle cx="' + mp[0] + '" cy="' + mp[1] + '" r="15" fill="none" stroke="#c0392b" stroke-width="3" stroke-dasharray="' + (mt.due === F.round ? '2 2' : '6 4') + '"></circle><text x="' + mp[0] + '" y="' + (mp[1] + 20) + '" text-anchor="middle" font-size="8" fill="#c0392b">' + (mt.due === F.round ? 'lands now' : 'next round') + '</text>'; });
  if (F.breach) { var brp = px(F.breach.hex); s += '<circle cx="' + brp[0] + '" cy="' + brp[1] + '" r="16" fill="none" stroke="#1f4f8f" stroke-width="3" stroke-dasharray="4 3"></circle>'; }
  (F.boulders || []).forEach(function (b) { var bpp = px(b.pos); s += '<circle cx="' + bpp[0] + '" cy="' + bpp[1] + '" r="13" fill="#8a7a63" stroke="#4a3f30" stroke-width="2"></circle><text x="' + bpp[0] + '" y="' + (bpp[1] + 4) + '" text-anchor="middle" font-size="9" fill="#fff">rock</text>'; });
  if (F.orb) { var op0 = px(orbPos()); s += '<circle cx="' + op0[0] + '" cy="' + (op0[1] + (F.orb.holder != null ? -12 : 0)) + '" r="7" fill="#f2c94c" stroke="#8a6d10" stroke-width="2"></circle>'; }
  (F.rocks || []).forEach(function (p) { var pp = px(p); s += '<circle cx="' + pp[0] + '" cy="' + pp[1] + '" r="13" fill="#8a7a63" stroke="#4a3f30" stroke-width="2"></circle><text x="' + pp[0] + '" y="' + (pp[1] + 4) + '" text-anchor="middle" font-size="9" fill="#fff">rock</text>'; });
  F.adds.forEach(function (a, i) {
    var ap = px(a.pos);
    s += '<g class="tok add' + (F.sel.en === i ? ' sel' : '') + '" data-do="selen" data-a="' + i + '"><circle cx="' + ap[0] + '" cy="' + ap[1] + '" r="11" fill="' + (a.bomb ? '#2b2b2b' : a.tentacle ? '#2f8a8a' : a.crystal ? '#a77bdc' : a.rock ? '#6e6253' : bd0.color) + '"' + (a.bomb ? ' class="bombt"' : '') + '></circle><text x="' + ap[0] + '" y="' + ap[1] + '">' + (a.bomb ? a.fuse : a.hp) + '</text></g>';
  });
  if (bd.facing && F.boss.face != null) { var fv = px(DIRS[F.boss.face]), fl = Math.sqrt(fv[0] * fv[0] + fv[1] * fv[1]), ux = fv[0] / fl, uy = fv[1] / fl;
    s += '<path class="facearrow" d="M' + (bp[0] + ux * 16).toFixed(1) + ' ' + (bp[1] + uy * 16).toFixed(1) + ' L' + (bp[0] + ux * 30).toFixed(1) + ' ' + (bp[1] + uy * 30).toFixed(1) + ' M' + (bp[0] + ux * 30 - uy * 0 - ux * 8 + uy * 6).toFixed(1) + ' ' + (bp[1] + uy * 30 - uy * 8 - ux * 6).toFixed(1) + ' L' + (bp[0] + ux * 30).toFixed(1) + ' ' + (bp[1] + uy * 30).toFixed(1) + ' L' + (bp[0] + ux * 30 - ux * 8 - uy * 6).toFixed(1) + ' ' + (bp[1] + uy * 30 - uy * 8 + ux * 6).toFixed(1) + '"></path>'; }
  if (F.twin && F.twin.hp > 0) { var tq = px(F.twin.pos);
    if (F.twin.face != null) { var tv = px(DIRS[F.twin.face]), tl = Math.sqrt(tv[0] * tv[0] + tv[1] * tv[1]); s += '<path class="facearrow" style="opacity:.6" d="M' + (tq[0] + tv[0] / tl * 16).toFixed(1) + ' ' + (tq[1] + tv[1] / tl * 16).toFixed(1) + ' L' + (tq[0] + tv[0] / tl * 30).toFixed(1) + ' ' + (tq[1] + tv[1] / tl * 30).toFixed(1) + '"></path>'; }
    s += '<g class="tok boss" data-do="seltwin" data-a="1"><circle cx="' + tq[0] + '" cy="' + tq[1] + '" r="15" fill="' + F.twin.def.color + '" style="opacity:.85"></circle><text x="' + tq[0] + '" y="' + tq[1] + '">' + esc(F.twin.def.n[0]) + '</text></g>'; }
  if (F.tgthex) { var xq = px(F.tgthex); s += '<g pointer-events="none"><circle cx="' + xq[0] + '" cy="' + xq[1] + '" r="15" fill="rgba(224,48,42,.2)" stroke="#e0302a" stroke-width="2.5"></circle><path d="M' + (xq[0] - 18) + ' ' + xq[1] + ' H' + (xq[0] + 18) + ' M' + xq[0] + ' ' + (xq[1] - 18) + ' V' + (xq[1] + 18) + '" stroke="#e0302a" stroke-width="2"></path></g>'; }      // v5 target-hex token
  s += '<g class="tok boss' + ((F.adds.length || F.twin) && F.sel.en == null ? ' sel' : '') + '" data-do="selen" data-a="-1"><circle cx="' + bp[0] + '" cy="' + bp[1] + '" r="16" fill="' + bd.color + '"></circle><text x="' + bp[0] + '" y="' + bp[1] + '">' + esc(bd.n.split(' ').map(function (x) { return x[0]; }).join('')) + '</text></g>';
  F.chars.forEach(function (c, i) {
    var p = px(c.pos);
    s += '<g class="tok char' + (i === F.sel.ci ? ' sel' : '') + (c.hp <= 0 ? ' dead' : '') + '" data-do="selchar" data-a="' + i + '"><circle cx="' + p[0] + '" cy="' + p[1] + '" r="12"></circle><text x="' + p[0] + '" y="' + p[1] + '">' + (i + 1) + '</text>' + (c.blight > 0 && c.hp > 0 ? '<circle class="blightdot" cx="' + (p[0] + 11) + '" cy="' + (p[1] - 10) + '" r="7"></circle><text class="blighttxt" x="' + (p[0] + 11) + '" y="' + (p[1] - 10) + '">' + c.blight + '</text>' : '') + (c.shadow > 0 && c.hp > 0 ? '<circle class="shadowdot" cx="' + (p[0] - 11) + '" cy="' + (p[1] - 10) + '" r="7"></circle><text class="blighttxt" x="' + (p[0] - 11) + '" y="' + (p[1] - 10) + '">' + c.shadow + '</text>' : '') + '</g>';
  });
  return s + '</svg>';
}
function actRow(ci, aid) {
  var c = F.chars[ci], a = A[aid], e = a.e == null ? 1 : a.e, s, why;
  var head = '<div class="row"><b>' + esc(a.n) + '</b><span class="tag cost">' + costTxt(a) + '</span>' + (e !== 1 ? '<span class="tag">' + e + ' Energy</span>' : '') +
    (a.rg ? '<span class="tag">Range ' + a.rg[0] + (a.rg[1] !== a.rg[0] ? '-' + a.rg[1] : '') + '</span>' : '') + (a.store ? '<span class="tag">Charge</span>' : '') + '</div>';
  if (isCd(a)) {
    var st = c.cd[aid] || { val: 0 }, full = st.val >= cdNeed(aid, c);
    return '<div class="act' + (full ? ' can' : '') + '">' + head + '<div class="t">' + esc(a.t) + '</div><div class="row"><span class="pill">' + st.val + ' / ' + cdNeed(aid, c) + '</span>' +
      '<button class="mini" data-do="park" data-a="' + aid + '">Park selected dice</button><button class="mini primary" data-do="resolve" data-a="' + aid + '"' + (full ? '' : ' disabled') + '>Resolve</button></div></div>';
  }
  why = F.phase === 'act' ? canUse(ci, aid) : 'x';
  s = '<div class="act' + (!why ? ' can' : '') + '">' + head + '<div class="t">' + esc(a.t) + '</div><div class="row">';
  s += '<button class="mini' + (!why ? ' primary' : '') + '" data-do="use" data-a="' + aid + '">Use</button>';
  if (a.store) s += '<button class="mini" data-do="store" data-a="' + aid + '">Charge with the selected die</button>' + (c.stored[aid] ? '<span class="pill">charged ' + dieTxt(c.stored[aid]) + '</span>' : '');
  if (a.fx.chain && c.chain[aid] != null) s += '<span class="pill">Chain on ' + c.chain[aid] + '</span>';
  if (a.fx.sp === 'haki') s += '<span class="pill">' + (c.haki ? 'stance ' + dieTxt(c.haki) : 'no stance die') + (c.dodge ? ' · dodging' : '') + '</span>';
  if (a.type === 'Cons') s += '<span class="pill">' + (c.cons[aid] || 0) + ' left</span>';
  return s + '</div></div>';
}
function fightHtml() {
  var b = F.boss, bd = b.def, c = F.chars[F.sel.ci], s = '', m = F.mode;
  var sts = Object.keys(b.status).map(function (k) { return '<span class="pill warn">' + esc(S.statusText[k]) + '</span>'; }).join('');
  s += '<div class="row spread"><h1>' + esc(bd.n) + '</h1><button class="mini ghost" data-do="quit">Leave fight</button></div>';
  s += '<div class="grid2"><div style="display:flex;flex-direction:column;gap:12px">';
  s += '<div class="panel"><div class="row spread"><span class="stats">Health ' + Math.max(0, b.hp) + ' / ' + b.max + '</span><span class="stats">Round ' + F.round + ' · deck ' + F.deck.length + '</span></div>' +
       '<div class="hpbar"><i style="width:' + Math.max(0, 100 * b.hp / b.max) + '%"></i></div>' + (sts ? '<div class="row">' + sts + '</div>' : '') +
       (F.twin && F.twin.hp > 0 ? '<div class="row spread"><span class="stats">' + esc(F.twin.def.n) + ' ' + Math.max(0, F.twin.hp) + ' / ' + F.twin.max + '</span><button class="mini" data-do="seltwin">Aim at ' + esc(F.twin.def.n) + '</button></div><div class="hpbar"><i style="width:' + Math.max(0, 100 * F.twin.hp / F.twin.max) + '%;background:' + F.twin.def.color + '"></i></div>' : '');
  if (!bd.herd && !F.twin && !bd.orbPhase && hardened()) s += '<div class="row"><span class="pill warn">Hardened: half damage from attacks' + (bd.shatter ? ' while a pillar stands' : '') + '</span></div>';
  if (F.twin && F.twin.hp > 0) s += '<div class="row"><span class="pill warn">Aiming at ' + esc(bd.n) + '</span>' + (bondOn() ? '<span class="pill bad">Bond: ' + (bd.twins.bond === 1 ? 'next to each other' : 'within ' + bd.twins.bond) + ', both twins are Hardened</span>' : '<span class="pill good">Bond broken: full damage</span>') + (F.twinHard && F.round <= F.twinHard ? '<span class="pill warn">Hardened this round</span>' : '') + '<span class="small muted">The big token is the twin you aim at and whose front and rear are tinted; tap the other twin (or the button) to switch. The twin a card doesn\'t name Orbits: it steps 1 toward ' + (bd.twins.echoTo === 'char' ? 'the closest character' : 'its twin') + ' and hits everyone next to it for ' + bd.twins.echo + '.</span></div>';
  else if (F.p2) s += '<div class="row"><span class="pill warn">Phase 2: ' + esc(bd.twins[F.p2].griefN) + '</span></div>';
  if (bd.plating) s += '<div class="row"><span class="pill warn">Plating ' + F.plates + ' / ' + bd.plating.max + '</span><span class="pill">Stage ' + F.stage + ' of ' + (bd.stages.length + 1) + '</span><span class="small muted">Each plate takes 1 off every hit on him. A single hit of ' + bd.plating.crack + ' or more (before Plating) cracks a plate. New stages at ' + bd.stages.map(function (g) { return Math.round(g.at * b.max); }).join(' and ') + ' Health: every plate grows back and Attrition rises.</span></div>';
  if (bd.facing) s += '<div class="row"><span class="pill warn">Facing</span><span class="small muted">Red-tinted hexes are its front, green-tinted its rear; the arrow shows where it faces.</span></div>';
  if (bd.drums && F.adds.length) s += '<div class="row"><span class="pill warn">War Drums: ' + F.adds.length + ' (+' + drumTotal() + ' to every hit)</span><span class="small muted">Tap a drum on the board to aim at it.</span></div>';
  if (bd.bombs && F.adds.length) s += '<div class="row"><span class="pill warn">Bombs: ' + F.adds.length + '</span><span class="small muted">The number is its fuse: at 1 it explodes at the end of this round. Aiming at: ' + (tgt() ? 'a Bomb' : esc(bd.n)) + '. Tap a bomb on the board to aim at it; any hit sets it off.</span></div>';
  if (F.exposed) s += '<div class="row"><span class="pill good">Exposed: +' + F.exposed.n + '</span><span class="small muted">Until the end of round ' + F.exposed.round + ', each character\'s first attack from the green-tinted rear deals ' + F.exposed.n + ' more. It does not turn on reveal.</span></div>';
  if (F.back) s += '<div class="row"><span class="pill warn">Phase 2: on his back</span><span class="small muted">Only the 3-wide strip along his spine is dry; his head is the big token at its end. Every attack from his back reaches him. Pushed off = falls in: ' + bd.back.fall + ' Health past Armor and Staggered, climb back on next round.' + '' + '</span></div>';
  else if (bd.shore) s += '<div class="row"><span class="pill warn">' + (F.stranded ? 'Stranded' : 'Water') + '</span><span class="small muted">The outer ring is water: end the round in it and you lose ' + bd.shore + ' Health past Armor and are Staggered.' + (F.stranded ? ' He can’t swim or turn this round; after his attack he slides back to the closest cove.' : '') + '</span></div>';
  else if (bd.tide) s += '<div class="row"><span class="pill warn">Tide: ' + F.tide + ' ring' + (F.tide === 1 ? '' : 's') + ' of water</span><span class="small muted">Blue hexes are water, brown hexes are rafts (current: ' + WINDN[F.current] + '). Ending the round in water costs ' + bd.tide.dmg + ' Health past Armor and Staggers you. If no one stands in front of his mouth at the end of a round, the tide rises.' + (F.submerged ? ' He is under the water: no damage to him until he Breaches on the dashed hex.' : '') + '</span></div>';
  if (bd.attrition) s += '<div class="row"><span class="pill warn">Attrition ' + bd.attrition + '</span><span class="small muted">Every character loses ' + bd.attrition + ' Health at the end of each round, past Armor.</span></div>';
  if (F.safe) s += '<div class="row"><span class="pill good">Green hexes are safe</span><span class="small muted">Lava deals ' + F.safe.dmg + ' to everyone else when the card resolves.</span></div>';
  if (F.soaks.length) s += '<div class="row">' + F.soaks.map(function (t) { return '<span class="pill">' + (t.beam ? 'Beam' : 'Soak') + ' ' + t.soak + ' / blast ' + t.blast + '</span>'; }).join('') + '</div>';
  if (bd.herd && F.adds.length) s += '<div class="row"><span class="pill warn">Hardened: half damage from attacks while a boar lives</span><span class="small muted">Aiming at: ' + (tgt() ? 'a Boar (' + tgt().hp + ' Health)' : esc(bd.n)) + '. Tap an enemy on the board to change.</span></div>';
  if (F.linger) s += '<div class="row"><span class="pill warn">Lingering: ' + esc(F.linger.n) + '</span><span class="small muted">' + esc(F.linger.t) + ' It resolves again after this round\'s card.</span></div>';
  if (bd.spoilers && F.deck.length) s += '<div class="row"><span class="pill">Spoilers: next card ' + esc(F.deck[F.deck.length - 1].n) + '</span>' + (bd.phases ? '<span class="pill warn">Phase ' + (F.ph + 1) + ' of ' + bd.phases.length + '</span>' : '') + (F.emp ? '<span class="pill bad">Empowered: +' + bd.empower * F.emp + ' to his hits</span>' : '') + '</div>';
  if (F.card && F.phase !== 'reveal') s += '<div class="card"><div class="row spread"><h3>' + esc(F.card.n) + '</h3><span class="e">Energy ' + F.card.e + '</span></div><div class="small muted">Target: ' + esc(tgTxt(F.card)) + (F.card.rg ? ' · Range ' + F.card.rg : '') + (F.card.shuffle ? ' · reshuffles the deck' : '') + '</div><div>' + esc(F.card.t) + '</div></div>';
  if (F.phase === 'reveal') s += '<button class="primary" data-do="reveal"' + (F.place.length ? ' disabled' : '') + '>' + (F.round === 0 ? 'Reveal the first boss card' : 'Reveal the next boss card') + '</button>';
  else if (F.phase === 'act') s += '<button class="primary" data-do="boss">All players done: ' + esc(bd.n) + ' acts</button>';
  else if (F.phase === 'won') s += '<p><span class="pill good">Victory</span></p><button class="primary" data-do="loot">Collect loot</button>';
  else if (F.phase === 'lost') s += '<p><span class="pill bad">Defeat</span></p><button class="primary" data-do="lose">Back to camp</button>';
  s += '</div>';
  s += '<div class="panel">' + boardSvg();
  if (F.place.length) s += '<p><b>' + esc(placeTxt(F.place[0])) + '</b> Tap a highlighted hex.</p>';
  else if (m && m.k === 'move') s += '<div class="row spread"><span>' + esc(F.chars[m.ci].name) + ': ' + (m.tp ? 'pick a hex to teleport to' : 'move up to ' + m.left + ' more') + '</span><button class="mini" data-do="endmove">Done moving</button></div>';
  else if (m && m.k === 'free') s += '<div class="row spread"><span>Tap any empty hex to place ' + (m.boss ? esc(bd.n) : esc(F.chars[m.ci].name)) + '.</span><button class="mini" data-do="endmove">Cancel</button></div>';
  else if (m && m.k === 'reroll') s += '<div class="row spread"><span>Tap a die to reroll it (' + m.left + ' left).</span><button class="mini" data-do="endmove">Done</button></div>';
  else if (F.phase === 'reveal' && F.round === 0) s += '<p class="small muted">Tap a character, then a highlighted rim hex, to set where they start.</p>';
  s += '</div></div>';
  /* right column: characters */
  s += '<div style="display:flex;flex-direction:column;gap:12px"><div class="tabs">';
  F.chars.forEach(function (o, i) {
    s += '<button class="tab' + (i === F.sel.ci ? ' sel' : '') + (o.hp <= 0 ? ' dead' : '') + '" data-do="selchar" data-a="' + i + '"><b>' + (i + 1) + ' ' + esc(o.name) + '</b>' +
      '<span class="stats">Health ' + Math.max(0, o.hp) + '/' + o.max + '</span><span class="stats">Energy ' + o.energy + ' · Armor ' + (o.armor + o.baseArmor) + (o.blight ? ' · Blight ' + o.blight + '/3' : '') + (o.stone ? ' · Stone ' + o.stone + '/3' : '') + (o.sunder ? ' · Sunder ' + o.sunder : '') + (o.crushed ? ' · Crushed ' + o.crushed : '') + (o.shadow ? ' · Shadow ' + o.shadow + '/3' : '') + '</span></button>';
  });
  s += '</div><div class="panel"><div class="row spread"><h2>' + esc(c.name) + ' <span class="small muted">' + esc(c.cls) + (V5 ? '' : ' · ' + esc(c.bg)) + '</span></h2>' +
       '<span class="stats">pool ' + c.pool.length + ' · discard ' + c.discard.length + '</span></div>';
  var flags = [];
  if (c.next) flags.push('next attack +' + c.next); if (c.help) flags.push('Helping Hand +' + c.help); if (c.mult > 1) flags.push(c.mult === 3 ? 'next action tripled' : 'next action doubled'); if (c.taunt) flags.push('Taunt'); if (c.moved) flags.push('moved'); if (c.still) flags.push(!c.moved && !(c.stillNoHit && c.hitThis) ? 'Bedrock: +' + c.still + ' Armor (still)' : 'Bedrock Armor lost this round');
  if (c.wild) flags.push('next die Wild'); if (c.noPush) flags.push('Steady'); if (c.fireproof) flags.push('fireproof'); if (c.star > 0) flags.push('Starstruck'); if (F.force === F.sel.ci) flags.push('chosen as the boss target'); if (c.pierce) flags.push('next attack ignores Hardened'); if (F.trail === F.sel.ci) flags.push('laying the safe trail'); if (c.lost) flags.push('1 less Energy next round'); if (c.lingers.length) flags.push('echo: ' + c.lingers.map(function (l) { return A[l.aid].n; }).join(', ')); if (c.noYellow) flags.push('no yellow dice'); if (c.vuln) flags.push('+' + c.vuln + ' from the boss'); if (F.ldd === F.sel.ci) flags.push('last dealt damage');
  if (flags.length) s += '<div class="row">' + flags.map(function (f) { return '<span class="pill">' + esc(f) + '</span>'; }).join('') + '</div>';
  s += '<div class="dice">';
  if (!c.hand.length) s += '<span class="small muted">' + (F.phase === 'reveal' ? 'Dice are rolled when the boss card is revealed.' : 'No dice in hand.') + '</span>';
  c.hand.forEach(function (d) {
    s += '<button class="die ' + d.c + (F.sel.dice.indexOf(d.id) >= 0 ? ' sel' : '') + (c.noYellow && d.c === 'Y' ? ' off' : '') + '" data-do="die" data-a="' + d.id + '" aria-label="' + d.c + ' die showing ' + d.v + '">' + d.v + '<small>' + d.c + '</small></button>';
  });
  s += '</div>';
  if (F.phase === 'act' && c.hp > 0 && c.t6 && c.t6.setAny) s += '<div class="row"><button class="mini" data-do="setdie"' + (c.setLeft > 0 ? '' : ' disabled') + '>Weighted Die: set the selected die (take ' + c.t6.setCost + ')</button></div>';
  if (F.phase === 'act' && c.hp > 0 && c.t6 && c.t6.nudge) s += '<div class="row"><span class="small muted">Weighted Die (' + (c.nudgeLeft || 0) + ' left): select a die, then</span><button class="mini" data-do="nudge" data-a="-1"' + (c.nudgeLeft > 0 ? '' : ' disabled') + '>−1</button><button class="mini" data-do="nudge" data-a="1"' + (c.nudgeLeft > 0 ? '' : ' disabled') + '>+1</button></div>';
  if (bd.lava) s += '<div class="row"><span class="pill warn">' + (bd.lava.ring ? 'Lava (orange) closes in with every reshuffle' : 'Lava rows (orange) swap every round') + '</span><span class="small muted">Entering lava costs ' + bd.lava.move + ' Health a hex, ending the round on it ' + bd.lava.end + ', past Armor.</span>' + (bd.rageQuit ? '<span class="pill bad">Rage Quit after round ' + bd.rageQuit + ' of this phase (now ' + (F.phRound || 0) + ')</span>' : '') + (bd.rockRage ? '<span class="pill">Rocks: +' + bd.rockRage * F.adds.filter(function (a) { return a.rock; }).length + ' to his hits</span>' : '') + (F.bastion ? '<span class="pill bad">Bastion shield ' + F.bastion.hp + ' / ' + F.bastion.max + '</span>' : '') + '</div>';
  if (F.orb) s += '<div class="row"><span class="pill ' + (F.orb.holder != null ? 'good' : 'bad') + '">' + (F.orb.holder != null ? 'Orb held by ' + esc(F.chars[F.orb.holder].name) + ': full damage; it burns ' + (bd.orbBurn.base + bd.orbBurn.step * F.orb.streak) + ' past Armor at the end of the round' : 'The Orb is on the ground (gold): he is Hardened') + '</span>' + (F.orb.holder === F.sel.ci && F.phase === 'act' ? '<button class="mini" data-do="droporb">Put the Orb down (free)</button>' : '') + '</div>';
  if (F.phase === 'act' && c.hp > 0 && c.twinMark) s += '<div class="row"><button class="mini" data-do="twinback">Twinned Step: return to the marker (free)</button></div>';
  if (F.phase === 'act' && c.hp > 0 && c.eyeMax) s += '<div class="row"><button class="mini" data-do="eye"' + (c.eye > 0 ? '' : ' disabled') + '>Oracle\'s Eye: reroll a die (' + c.eye + ' left)</button></div>';
  if (F.phase === 'act' && c.hp > 0) s += '<div class="row"><button class="mini ghost" data-do="botturn" data-a="0">Let the bot play ' + esc(c.name) + '\'s turn</button><button class="mini ghost" data-do="botturn" data-a="1">Bot plays everyone this round</button></div>';
  s += '<div class="acts">';
  baseActs(c).concat(F.orb ? ['seize_orb'] : []).concat(c.acts).forEach(function (aid) { s += actRow(F.sel.ci, aid); });
  var bg = S.backgrounds[c.bg], bst = c.cd.bg || { val: 0 };
  s += '<div class="act' + (bst.val >= cdNeed('bg', c) ? ' can' : '') + '"><div class="row"><b>' + esc(bgName(c)) + '</b><span class="tag cost">[' + cdNeed('bg', c) + '!]</span><span class="tag">' + (V5 ? 'Class active' : 'Background') + '</span></div>' +
       '<div class="t">Passive: ' + esc(bg.passive) + ' Active: ' + esc(bg.active) + '</div><div class="row"><span class="pill">' + bst.val + ' / ' + cdNeed('bg', c) + '</span>' +
       (V5 ? '' : '<button class="mini" data-do="passive"' + (c.passiveUsed || F.phase !== 'act' ? ' disabled' : '') + '>Passive: roll 1 die</button>') + '<button class="mini" data-do="park" data-a="bg">Park selected dice</button>' +
       '<button class="mini primary" data-do="resolve" data-a="bg"' + (bst.val >= cdNeed('bg', c) ? '' : ' disabled') + '>Resolve</button></div></div>';
  s += '</div></div>';
  s += '<details class="panel"><summary>Tools: fix anything by hand</summary><div class="row"><span class="small muted">' + esc(c.name) + '</span>' +
       tool('chp', -1, 'Health −1') + tool('chp', 1, 'Health +1') + tool('car', -1, 'Armor −1') + tool('car', 1, 'Armor +1') + tool('cen', -1, 'Energy −1') + tool('cen', 1, 'Energy +1') + '</div>' +
       '<div class="row">' + tool('adddie', 'R', 'Roll a red die') + tool('adddie', 'Y', 'Roll a yellow die') + tool('adddie', 'B', 'Roll a blue die') + '</div>' +
       '<div class="row"><span class="small muted">Selected die</span>' + tool('dv', -1, 'Value −1') + tool('dv', 1, 'Value +1') + tool('dre', 0, 'Reroll') + tool('ddis', 0, 'Discard') + '</div>' +
       '<div class="row">' + tool('free', 'c', 'Place ' + c.name + ' anywhere') + tool('free', 'b', 'Place the boss anywhere') + '</div>' +
       '<div class="row"><span class="small muted">' + esc(bd.n) + '</span>' + (bd.facing ? tool('bturn', -1, 'Turn left') + tool('bturn', 1, 'Turn right') : '') + tool('bhp', -5, 'Health −5') + tool('bhp', -1, 'Health −1') + tool('bhp', 1, 'Health +1') + tool('bhp', 5, 'Health +5') + '</div></details>';
  s += '<details class="panel" open><summary>Fight log</summary><div class="log" id="log">' + F.log.slice(-60).map(function (l) { return '<div class="' + l.c + '">' + esc(l.t) + '</div>'; }).join('') + '</div></details>';
  s += '</div></div>';
  if (F.phase === 'resolve' && F.plan && !ASK) s += planHtml();
  return s;
}
var TAGS = { crush: 'run over by a boulder: half their maximum Health', block: 'knocked into something: 2 damage', gaze: 'in her front: Gaze', tail: 'in the rear: Tail', heavy: 'Heavy: more than half through Armor Staggers', bomb: 'bomb blast', cleave: 'in front: Cleave', eclipse: 'plus 6 per Shadow', lava: 'off the safe hexes: Staggered', soak: 'soaks the token', soak2: 'soaks while Starstruck: double', blast: 'blast', fire: 'fire token', pillar: 'next to a pillar', down: 'downwind: Blown away, 1 less Energy next round', mark: 'on a marked hex: Scorched', alone: 'alone: double', split: 'split', boar: 'from a boar', bump: 'blocked by the wind', ring: 'in the ring' };
function tool(k, v, label) { return '<button class="mini" data-do="tool" data-a="' + k + '" data-b="' + v + '">' + esc(label) + '</button>'; }
function tgTxt(card) {
  if (card.tt) return card.tt;
  return { lowest: 'lowest Health', shadow: 'most Shadow', closest: 'closest character', furthest: 'furthest character', ldd: 'last dealt damage', adjacent: 'all adjacent characters', all: 'all characters', self: 'self' }[card.tg];
}
function planHtml() {
  var s = '<div class="veil"><div class="sheet"><h2>' + esc(F.boss.def.n) + ': ' + esc(F.card.n) + '</h2><p class="small muted">' + esc(F.card.t) + '</p>';
  if (F.target != null) s += '<p>Target: <b>' + esc(F.chars[F.target].name) + '</b></p>';
  var any = false;
  F.plan.steps.forEach(function (st, i) {
    if (st.k === 'hit') {
      any = true; var c = F.chars[st.ci];
      s += '<label class="hit"><input type="checkbox" id="hit-on-' + i + '" data-plan="on" data-i="' + i + '"' + (st.on ? ' checked' : '') + '><span>' + esc(c.name) + ' takes' + (st.times > 1 ? ' ' + st.times + ' hits of' : '') +
           (c.armor + c.baseArmor ? ' <span class="small muted">(Armor ' + (c.armor + c.baseArmor) + ' applies)</span>' : '') + (TAGS[st.tag] ? ' <span class="small muted">' + TAGS[st.tag] + '</span>' : '') + '</span><input type="number" id="hit-amt-' + i + '" data-plan="amt" data-i="' + i + '" value="' + st.amt + '" min="0"></label>';
    } else if (st.text) { any = true; s += '<p>' + esc(st.text) + '</p>'; }
  });
  if (!any) s += '<p>Nothing happens: no character is affected.</p>';
  s += '<p class="small muted">Untick a hit or change a number if the table disagrees with the app.</p><button class="primary" data-do="apply">Apply and end the round</button></div></div>';
  return s;
}
/* ---------- camp: test tools and the grouped inventory (2026-11-23) ---------- */
var UI = { inv: {}, gt: {} };
function invUI(i) { return UI.inv[i] || (UI.inv[i] = { q: '', show: 'all', closed: { cons: false } }); }
function gtUI(i) { return UI.gt[i] || (UI.gt[i] = { open: false, q: '', type: 'all', tier: 'all', who: 'mine' }); }
var GROUPS = [['cap', 'Capstones'], ['Wep', 'Weapons'], ['Item', 'Items'], ['Skill', 'Skills'], ['Trinket', 'Trinkets'], ['Cons', 'Consumables']];
function groupOf(a) { return a.cap ? 'cap' : (a.type === 'Wep' || a.type === 'Item' || a.type === 'Skill' || a.type === 'Trinket' || a.type === 'Cons') ? a.type : 'Item'; }
var POTION = { 1: 'lesser_healing_potion', 2: 'healing_potion', 3: 'greater_healing_potion', 4: 'superior_healing_potion', 5: 'supreme_healing_potion' };
function kitFor(cls, t) { if (V5 && S.v5kit) return S.v5kit(cls, t); var B = window.SIRKBENCH; return B && B.loadout ? B.loadout(cls, t) : null; }
function testToolsHtml(pc, i) {
  var g = gtUI(i), s = '<div class="row"><button class="mini ghost" data-do="gtopen" data-a="' + i + '">' + (g.open ? 'Hide test tools' : 'Test tools: set a kit, give any action') + '</button></div>';
  if (!g.open) return s;
  s += '<div class="act"><div class="row small"><span class="muted">Set the test kit for Tier</span>' + [1, 2, 3, 4, 5].map(function (t) { return '<button class="mini" data-do="kit" data-a="' + i + '" data-b="' + t + '">' + t + '</button>'; }).join('') + '</div>' +
       '<p class="small muted">The bot\'s kit for that Tier (weapons, defense, shoes, fourth Skill) plus 2 of that Tier\'s healing potion. It is added to the inventory and brought; nothing is removed.</p>';
  var tiers = []; Object.keys(A).forEach(function (id) { var t = A[id].tier; if (tiers.indexOf(t) < 0) tiers.push(t); }); tiers.sort(function (x, y) { return x - y; });
  s += '<div class="row small"><input type="text" id="gt-q-' + i + '" data-gt="q" data-i="' + i + '" value="' + esc(g.q) + '" placeholder="Search names and text" aria-label="Search actions" style="width:170px">' +
       '<select id="gt-type-' + i + '" data-gt="type" data-i="' + i + '" aria-label="Type">' + [['all', 'Any type']].concat(GROUPS).map(function (o) { return '<option value="' + o[0] + '"' + (g.type === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>' +
       '<select id="gt-tier-' + i + '" data-gt="tier" data-i="' + i + '" aria-label="Tier"><option value="all">Any Tier</option>' + tiers.map(function (t) { return '<option value="' + t + '"' + (String(g.tier) === String(t) ? ' selected' : '') + '>Tier ' + t + '</option>'; }).join('') + '</select>' +
       '<select id="gt-who-' + i + '" data-gt="who" data-i="' + i + '" aria-label="Whose actions"><option value="mine"' + (g.who === 'mine' ? ' selected' : '') + '>' + esc(pc.cls) + ' and shared</option><option value="any"' + (g.who === 'any' ? ' selected' : '') + '>Every class</option></select></div>';
  var q = g.q.toLowerCase(), list = Object.keys(A).filter(function (id) {
    var a = A[id]; if (a.cls === 'base' || a.cls === 'fight' || /^recycle_/.test(id)) return false;
    if (g.who === 'mine' && !(a.cls === pc.cls || a.cls === 'all' || a.cls === 'boss')) return false;
    if (g.type !== 'all' && groupOf(a) !== g.type) return false;
    if (g.tier !== 'all' && String(a.tier) !== String(g.tier)) return false;
    return !q || (a.n + ' ' + a.t).toLowerCase().indexOf(q) >= 0;
  }).sort(function (x, y) { return A[y].tier - A[x].tier || A[x].n.localeCompare(A[y].n); });
  s += '<div class="inv">' + list.slice(0, 40).map(function (id) { var a = A[id], have = pc.inv.concat(stash()).filter(function (x) { return x === id; }).length;
    return '<div class="row spread" style="padding:4px 6px"><span><b>' + esc(a.n) + '</b> <span class="tag cost">' + costTxt(a) + '</span> <span class="tag">' + (a.cap ? 'Capstone' : a.type) + ' · ' + tierTxt(a) + (a.cls !== 'all' && a.cls !== 'boss' ? ' · ' + a.cls : '') + '</span>' + (have ? ' <span class="pill">have ' + have + '</span>' : '') + '<br><span class="small muted">' + esc(a.t) + '</span></span>' +
      '<span class="row"><button class="mini" data-do="giveact" data-a="' + i + '" data-b="' + id + ':1">Give</button>' + (a.type === 'Cons' ? '<button class="mini" data-do="giveact" data-a="' + i + '" data-b="' + id + ':4">Give 4</button>' : '') + '</span></div>'; }).join('') +
       (list.length > 40 ? '<p class="small muted">' + (list.length - 40) + ' more: narrow the search.</p>' : !list.length ? '<p class="small muted">Nothing matches.</p>' : '') + '</div></div>';
  return s;
}
function invHtml(pc, i, used, cn) {      // what this hero brings, plus the party's shared stash to pick from
  var f = invUI(i), q = f.q.toLowerCase(), mine = {}, inSt = {}, order = [], st = stash();
  pc.inv.forEach(function (id) { if (!A[id]) return; if (!mine[id] && !inSt[id]) order.push(id); mine[id] = (mine[id] || 0) + 1; });
  st.forEach(function (id) { if (!A[id]) return; if (!mine[id] && !inSt[id]) order.push(id); inSt[id] = (inSt[id] || 0) + 1; });
  var s = '<h3>Actions to bring (' + used + ' of ' + slots() + ') · Consumable stack: ' + (cn ? esc(A[cn].n) + ' ×' + stackOf(pc, cn) : 'none') + '</h3>';
  s += '<div class="row small"><input type="text" id="inv-q-' + i + '" data-inv="q" data-i="' + i + '" value="' + esc(f.q) + '" placeholder="Search" aria-label="Search the inventory" style="width:150px">' +
       ['all', 'brought', 'left'].map(function (k) { return '<button class="mini' + (f.show === k ? ' primary' : '') + '" data-do="invshow" data-a="' + i + '" data-b="' + k + '">' + { all: 'All', brought: 'Brought', left: 'In the stash' }[k] + '</button>'; }).join('') +
       '<span class="muted">' + st.length + ' in the shared stash</span></div>';
  GROUPS.forEach(function (gr) {
    var ids = order.filter(function (id) { var a = A[id], on = pc.load.indexOf(id) >= 0;
      return groupOf(a) === gr[0] && (f.show === 'all' || (f.show === 'brought') === on) && (!q || (a.n + ' ' + a.t).toLowerCase().indexOf(q) >= 0); })
      .sort(function (x, y) { return (pc.load.indexOf(y) >= 0) - (pc.load.indexOf(x) >= 0) || A[y].tier - A[x].tier || A[x].n.localeCompare(A[y].n); });
    if (!ids.length) return;
    var n = ids.reduce(function (t, id) { return t + (mine[id] || 0) + (inSt[id] || 0); }, 0), closed = f.closed[gr[0]];
    s += '<div class="row spread"><button class="mini ghost" data-do="invgrp" data-a="' + i + '" data-b="' + gr[0] + '">' + (closed ? '▸ ' : '▾ ') + gr[1] + ' (' + n + ')</button></div>';
    if (closed) return;
    s += '<div class="inv">';
    ids.forEach(function (id) {
      var a = A[id], on = pc.load.indexOf(id) >= 0, k = inSt[id] || 0, lock = a.cap && a.cls !== 'all' && a.cls !== pc.cls;
      var others = C.party.filter(function (p) { return p !== pc && p.load.indexOf(id) >= 0; }).map(function (p) { return p.name; });
      s += '<label><input type="checkbox" id="load-' + i + '-' + id + '" data-camp="load" data-i="' + i + '" data-id="' + id + '"' + (on ? ' checked' : '') + '>' +
        '<span><b>' + esc(a.n) + '</b>' + (on ? ' <span class="pill good">brought' + (isCons(id) ? ' ×' + (mine[id] || 0) : '') + '</span>' : '') + (k ? ' <span class="pill">' + k + ' in the stash</span>' : '') + (others.length ? ' <span class="pill warn">' + esc(others.join(', ')) + ' brings one</span>' : '') +
        ' <span class="tag cost">' + costTxt(a) + '</span> <span class="tag">' + a.type + ' · ' + tierTxt(a) + ' · ' + goldOf(id) + ' Gold' + rangeTxt(a) + (lock ? ' · ' + a.cls + ' only' : '') + '</span><br><span class="small muted">' + esc(a.t) + '</span></span>' +
        (k ? '<span class="row"><button class="mini ghost" data-do="drop1" data-a="' + i + '" data-b="' + id + '">Drop 1</button></span>' : '') + '</label>';
    });
    s += '</div>';
  });
  if (!order.length) s += '<p class="small muted">Nothing here yet.</p>';
  return s;
}
function campHtml() {
  var s = '<div class="row spread"><div><h1>Sirk Playtest Table</h1><p class="small muted">' + esc(S.stage) + ', played by hand · ' + esc(S.rules) + '</p>' +
          '<p class="small muted">Each character brings 5 actions and 1 Consumable stack (up to ' + (S.stackCap || 4) + ' copies of one Consumable; each use spends a copy).</p></div>' +
          '<span class="stats">Fights ' + C.fights + '</span></div>';
  s += '<div class="grid2 camp">';
  C.party.forEach(function (pc, i) {
    var st = stats(pc), used = regular(pc.load).length, seen = {}, cn = pc.load.filter(isCons)[0];
    s += '<div class="panel"><div class="row"><input type="text" id="name-' + i + '" data-camp="name" data-i="' + i + '" value="' + esc(pc.name) + '" aria-label="Character name" style="width:130px">' +
      sel('cls', i, Object.keys(S.classes), pc.cls) + (V5 ? '' : sel('bg', i, Object.keys(S.backgrounds), pc.bg)) +
      (C.party.length > 1 ? '<button class="mini ghost" data-do="rmchar" data-a="' + i + '">Remove</button>' : '') + '</div>' +
      '<div class="stats">Health ' + st.hp + (V5 ? '' : ' · Power ' + st.power) + ' · Armor ' + st.armor + (V5 ? '' : ' · Speed ' + st.speed) + ' · Intellect ' + st.int + ' · dice ' + poolTxt(pc) + '</div>' +
      '<div class="row small"><span class="muted">Test adjust (free)</span>' + ['hp', 'power', 'armor', 'speed', 'int'].map(function (k) {
        return '<button class="mini" data-do="mod" data-a="' + i + '" data-b="' + k + ':-1">' + k + ' −</button><button class="mini" data-do="mod" data-a="' + i + '" data-b="' + k + ':1">' + k + ' +</button>'; }).join('') + '</div>' +
      testToolsHtml(pc, i) + invHtml(pc, i, used, cn);
    s += '<p class="small muted">' + (V5 ? 'Class passive: ' : 'Background passive: ') + esc(S.backgrounds[pc.bg].passive) + '</p></div>';
  });
  s += '</div>';
  if (C.party.length < 4) s += '<div><button data-do="addchar">Add a character</button></div>';
  s += '<div class="panel"><h2>Choose a boss</h2><div class="bosses">';
  S.bosses.forEach(function (b) {
    if (V5 && S.v5closed && S.v5closed(b) && !AUTO) return;      // Tiers not yet updated for v5 are hidden from the Playtest Table
    var hp = bossHp(b, C.party.length);
    s += '<button class="bossbtn' + (PICK === b.id ? ' sel' : '') + '" style="border-left-color:' + b.color + '" data-do="pick" data-a="' + b.id + '"><b>' + esc(b.n) + '</b><span class="small muted">Tier ' + b.tier + ' · Health ' + hp + '</span>' +
      '<span class="small muted">Won ' + (C.wins[b.id] || 0) + ' · lost ' + ((C.losses || {})[b.id] || 0) + '</span></button>';
  });
  s += '</div>';
  if (PICK) { var pb = S.bosses.filter(function (x) { return x.id === PICK; })[0]; s += '<p class="small muted">' + esc(pb.blurb) + ' Drops: ' + pb.drops.map(function (d) { return esc(A[d].n); }).join(', ') + '.</p>'; }
  s += '<div><button class="primary" data-do="fight"' + (PICK ? '' : ' disabled') + '>' + (PICK ? 'Start the fight' : 'Pick a boss to start') + '</button></div>' + simHtml() + '</div>';
  s += townHtml();
  s += '<details class="panel"><summary>Save, load and reset the campaign</summary><p class="small muted">The campaign saves in this browser. To keep a backup or move it to another device, copy this text and paste it back here later.</p>' +
       '<textarea id="savebox" aria-label="Campaign save text">' + esc(JSON.stringify(C)) + '</textarea><div class="row"><button data-do="copy">Copy</button><button data-do="import">Load the text above</button><button class="ghost" data-do="reset">Start a new campaign</button></div></details>';
  return s;
}
function poolTxt(pc) {
  var n = { R: 0, Y: 0, B: 0, W: 0 }; pc.pool.forEach(function (x) { n[x] = (n[x] || 0) + 1; });
  return n.R + 'R ' + n.Y + 'Y ' + n.B + 'B' + (n.W ? ' ' + n.W + ' Wild' : '') + Object.keys(S.specialDice || {}).filter(function (k) { return n[k]; }).map(function (k) { return ' ' + n[k] + ' ' + S.specialDice[k].n; }).join('');
}
function spLeft(k) { var own = 0; C.party.forEach(function (p) { p.pool.forEach(function (x) { if (x === k) own++; }); }); return S.specialDice[k].supply - own; }      // finite: so many in the whole game
function denLocked() { return !!(window.SIRKUI && SIRKUI.U && SIRKUI.U.mode === 'camp') && !S.bosses.some(function (b) { return b.tier >= (S.denTier || 0) && b.tier < 6 && C.wins[b.id]; }); }
function svcShown(x) { return !(x.id.indexOf('den_') === 0 && denLocked()) && !(x.shopRow && x.shopRow.slice(1) === '5' && !shopOpen(5)); }
/* ---------- v5 Specialty Shop (user 2026-12-14): rows of 3 face-up cards, each from its own deck ---------- */
var SHOP_ROWS = [['c3', 'Tier 3 Class Specialties'], ['i3', 'Tier 3 any-class actions'], ['c5', 'Tier 5 Class Specialties'], ['i5', 'Tier 5 any-class actions']];
function shopOpen(t) {      // Tier t is open once a Tier t-1 boss is beaten (the Playtest Table: always)
  if (!(window.SIRKUI && SIRKUI.U && SIRKUI.U.mode === 'camp')) return true;
  return S.bosses.some(function (b) { return b.tier >= t - 1 && b.tier < 6 && C.wins[b.id]; });
}
function shopPrice(id) { return S.v5store && S.v5store.price[A[id].tier] || goldOf(id); }      // both shops charge the same: Tier 3 = 6, Tier 5 = 24 (user 2026-12-17); trade-in value stays the item's Gold value
function shopLocked() { return !!(V5 && S.v5shop) && !shopOpen(S.v5shop.opens); }
function shopState() {
  var sh = C.shop;
  if (!sh || !sh.deck) {
    sh = C.shop = { deck: {}, row: {} };
    SHOP_ROWS.forEach(function (r) {
      var combo = r[0][0] === 'c', t = r[0][1], ids = combo ? S.v5shop.combos : S.v5shop.ideas, n = combo ? S.v5shop.comboCopies : S.v5shop.ideaCopies, d = [];
      ids.forEach(function (id) { for (var k = 0; k < n; k++) d.push(id + '_s' + t); });
      sh.deck[r[0]] = d; sh.row[r[0]] = [];
    });
  }
  SHOP_ROWS.forEach(function (r) { var live = function (id) { return !/^recycle_/.test(id); }, k = r[0]; if (sh.deck[k]) sh.deck[k] = sh.deck[k].filter(live); if (sh.row[k]) sh.row[k] = sh.row[k].filter(live); });      // Recycle left the game (2026-12-26): off the shelves of old saves
  SHOP_ROWS.forEach(function (r) { shopFill(sh, r[0]); });
  return sh;
}
function shopFill(sh, k) { var row = sh.row[k], d = sh.deck[k]; while (row.length < 3 && d.length) row.push(d.splice(rnd(d.length), 1)[0]); }
/* ---------- v5 General Store (user 2026-12-17): 3 gear cards and 1 Trinket face up per Tier, gear only for the classes in play ---------- */
var STORE_ROWS = [['g3', 'Tier 3 gear'], ['t3', 'Tier 3 Trinket'], ['g5', 'Tier 5 gear'], ['t5', 'Tier 5 Trinket']];
function isStoreRow(k) { return STORE_ROWS.some(function (r) { return r[0] === k; }); }
function rowName(k) { return (SHOP_ROWS.concat(STORE_ROWS).filter(function (r) { return r[0] === k; })[0] || [0, ''])[1]; }
function storeDeck(k) {      // every card the row's deck starts with, less the ones the party owns (so a traded-in card is back in its deck)
  var trink = k[0] === 't', t = +k[1], d = [], own = stash().slice(); C.party.forEach(function (p) { own = own.concat(p.inv); });
  var ids = Object.keys(A).filter(function (id) { var a = A[id]; return a.tier === t && a.type !== 'Cons' && !a.v4only && !a.shop && (a.type === 'Trinket') === trink; });
  if (trink) ids.filter(function (id) { return A[id].cls === 'all'; }).forEach(function (id) { for (var n = 0; n < S.v5store.trinketCopies; n++) d.push(id); });
  else { var sets = C.party.map(function (p) { return p.cls; }); sets = sets.concat(sets.filter(function (c, i) { return sets.indexOf(c) === i; }));      // one set per hero plus a spare per class in play, so the row never runs dry (user 2026-12-17)
    sets.forEach(function (c) { ids.forEach(function (id) { if (A[id].cls === c || A[id].cls === 'all') d.push(id); }); }); }
  own.forEach(function (id) { var j = d.indexOf(id); if (j >= 0) d.splice(j, 1); });
  return d;
}
function storeState(fresh) {      // the face-up rows; fresh: shuffle the open rows back and draw again
  var st = C.store; if (!st || !st.row) st = C.store = { row: {} };
  STORE_ROWS.forEach(function (r) {
    var k = r[0], d = storeDeck(k), row = [], size = k[0] === 't' ? S.v5store.trinkets : S.v5store.gear;
    if (!fresh || !shopOpen(+k[1])) (st.row[k] || []).forEach(function (id) { var j = d.indexOf(id); if (j >= 0) { d.splice(j, 1); row.push(id); } });
    while (row.length < size && d.length) { var nw = d.filter(function (id) { return row.indexOf(id) < 0; }), id = (nw.length ? nw : d)[rnd((nw.length || d.length))]; d.splice(d.indexOf(id), 1); row.push(id); }      // a card that is already showing is drawn again
    st.row[k] = row;
  });
  return st;
}
function storeLocked() { return !!(V5 && S.v5store) && !shopOpen(3); }
function storeSvcs() {
  if (!V5 || !S.v5store || storeLocked()) return [];
  var st = storeState(), out = [];
  STORE_ROWS.forEach(function (r) {
    if (!shopOpen(+r[0][1])) return;
    st.row[r[0]].forEach(function (id, j) { out.push({ id: 'store:' + r[0] + ':' + j, n: 'General Store: ' + A[id].n + (A[id].cls !== 'all' ? ' (' + A[id].cls + ')' : '') + ' · Tier ' + A[id].tier, cost: S.v5store.price[A[id].tier], shopRow: r[0], shopIdx: j, shopId: id }); });
  });
  out.push({ id: 'store_refresh', n: 'General Store: Restock (new cards in every open row)', cost: S.v5store.refresh, storeRefresh: true });
  return out;
}
function shopSvcs() {
  if (!V5 || !S.v5shop || shopLocked()) return [];
  var sh = shopState(), out = [];
  SHOP_ROWS.forEach(function (r) {
    if (!shopOpen(+r[0][1])) return;
    sh.row[r[0]].forEach(function (id, j) { out.push({ id: 'shop:' + r[0] + ':' + j, n: 'Specialty Shop: ' + A[id].n + (A[id].cls !== 'all' ? ' (' + A[id].cls + ')' : '') + ' · Tier ' + A[id].tier, cost: shopPrice(id), shopRow: r[0], shopIdx: j, shopId: id }); });
  });
  out.push({ id: 'shop_refresh', n: 'Specialty Shop: Restock (3 new cards in every open row)', cost: S.v5shop.refresh, shopRefresh: true });
  return out;
}
function foundRemedies() { var all = window.SIRKUI && SIRKUI.U && SIRKUI.U.mode === 'test'; return Object.keys(all ? A : C.found || {}).filter(function (id) { return A[id] && A[id].fam === 'Remedy' && !A[id].v4only; }); }      // Testing: every Remedy
function svcCost(pc, sv) { return sv.costs ? sv.costs[pc.bought[sv.id] || 0] : sv.cost; }
function svcNote(pc, x) {      // a second line on a place's service button: how much is bought, what a potion heals
  if (x.deal) return '<small class="svcn">' + esc(x.deal) + '</small>';
  if (x.shopId) { var sa = A[x.shopId]; return '<small class="svcn">' + esc(sa.type === 'Trinket' ? 'Trinket' : costTxt(sa)) + (sa.rg ? ' · Range ' + sa.rg[0] + (sa.rg[1] !== sa.rg[0] ? '-' + sa.rg[1] : '') : '') + ' · ' + esc(sa.t) + '</small>'; }
  if (x.costs) { var nb = pc.bought[x.id] || 0; return '<small class="svcn">' + esc(pc.name) + ' has bought ' + nb + ' of ' + x.costs.length + (x.stat === 'hp' ? ' (+' + nb * x.amt + ' Health)' : '') + '</small>'; }
  if (x.cons && A[x.cons] && A[x.cons].fx.hl) return '<small class="svcn">Each heals ' + A[x.cons].fx.hl + ' (yourself) · for Tier ' + A[x.cons].tier + ' fights</small>';
  if (x.remedy) { var fr = foundRemedies(); return '<small class="svcn">' + (fr.length ? 'Found: ' + fr.map(function (id) { return esc(A[id].n); }).join(', ') : 'None found yet') + '</small>'; }
  return '';
}
function poolHtml(pc) {      // the buyer's dice, as colored chips (Gambler's Den)
  var n = {}; pc.pool.forEach(function (x) { n[x] = (n[x] || 0) + 1; });
  var names = { R: 'red', Y: 'yellow', B: 'blue', W: 'wild' };
  return '<div class="poolrow"><b>' + esc(pc.name) + "'s dice (" + pc.pool.length + '):</b> ' + ['R', 'Y', 'B', 'W'].concat(Object.keys(S.specialDice || {})).filter(function (k) { return n[k]; }).map(function (k) {
    var sd = S.specialDice && S.specialDice[k]; return '<span class="pchip ' + k + '">' + n[k] + '× ' + (sd ? sd.n + ' (' + sd.faces.join('') + ')' : names[k]) + '</span>'; }).join('') + '</div>';
}
function locOf(x) { return x.n.split(':')[0]; }
function townList() {      // the Town Hub's services; v5 adds one Smith service per action the buyer brings (a pip of their choice)
  if (!V5 || !S.smith) return S.town;
  var pc = C.party[TRADE.buyer] || C.party[0], out = storeSvcs().concat(S.town, shopSvcs());
  if (pc) regular(pc.load).forEach(function (aid) { var a = A[aid]; if (!a || a.type === 'Trinket' || a.cap || !(a.tier >= 1 && a.tier <= 5)) return;
    out.push({ id: 'smith:' + aid, n: 'Smith: ' + a.n + (pipOf(pc, aid) ? ' (has a ' + pipOf(pc, aid) + ' pip)' : ' +1 color pip'), cost: Math.max(1, goldOf(aid)), smith: aid }); });
  return out;
}      // the Town Hub place a service belongs to (General Store, Fighter's Guild, ...)
/* the two shops on the phone: a section per Tier, a labelled group per row, then what a refresh deals (user 2026-12-17) */
function isShop(loc) { return !!V5 && (loc === 'General Store' && !!S.v5store || loc === 'Specialty Shop' && !!S.v5shop); }
function shopSections(loc, list, btn) {
  var gs = loc === 'General Store', rows = gs ? STORE_ROWS : SHOP_ROWS, sh = gs ? storeState() : shopState(), s = '', deal = [], total = 0;
  var name = { g: ['Class Gear card', 'Class Gear cards'], t: ['Trinket', 'Trinkets'], c: ['Class Specialty', 'Class Specialties'], i: ['Any-Class Action', 'Any-Class Actions'] }, head = { g: 'Class Gear', t: 'Trinkets', c: 'Class Combo Pieces', i: 'Any-Class Actions' }, tu = UI.town || (UI.town = { q: '', closed: {} });
  function key(t) { return (gs ? 'store' : 'shop') + t; }
  function cnt(k, n) { return n + ' ' + name[k[0]][n === 1 ? 0 : 1]; }
  function left(k) { return gs ? storeDeck(k).length - sh.row[k].length : sh.deck[k].length; }
  [3, 5].forEach(function (t) {
    var open = shopOpen(t), mine = rows.filter(function (r) { return +r[0][1] === t; });
    s += '<section class="shoptier t' + t + (open ? '' : ' shut') + '">' + (open ? '<button class="tierhd" data-do="towngrp" data-a="' + key(t) + '" aria-expanded="' + !tu.closed[key(t)] + '"><span>' + (tu.closed[key(t)] ? '▸' : '▾') + ' Tier ' + t + '</span><span>' + mine.reduce(function (n, r) { return n + sh.row[r[0]].length; }, 0) + ' cards</span></button>' : '<h3>Tier ' + t + '</h3>');
    if (!open) { s += '<p class="small">Opens once you beat any Tier ' + (t - 1) + ' boss. Adds ' + mine.map(function (r) { return cnt(r[0], gs && r[0][0] === 't' ? S.v5store.trinkets : gs ? S.v5store.gear : 3); }).join(' and ') + '.</p></section>'; return; }
    mine.forEach(function (r) { var k = r[0], n = sh.row[k].length, lf = left(k);
      if (tu.closed[key(t)]) return;
      s += '<div class="shopgrp"><b>' + head[k[0]] + '</b><span>' + (n ? n + ' shown · ' + lf + ' left in deck' : 'Sold out') + '</span></div>' + list.filter(function (x) { return x.shopRow === k; }).map(btn).join(''); });
    deal.push('Tier ' + t + ': ' + mine.map(function (r) { total += sh.row[r[0]].length; return cnt(r[0], sh.row[r[0]].length); }).join(' and '));
    s += '</section>';
  });
  var rf = list.filter(function (x) { return x.storeRefresh || x.shopRefresh; })[0];
  if (rf) s += btn({ id: rf.id, n: loc + ': Restock: deal ' + total + ' new cards', cost: rf.cost, deal: deal.join('. ') + '. The cards shown shuffle back into their decks first.' });
  return s;
}
function townHtml(loc) {      // loc: show only that place's services, as buttons (the phone game's town map); none: every service in a menu (Playtest Table)
  if (TRADE.buyer >= C.party.length) TRADE = { buyer: 0, svc: TRADE.svc, picks: [] };
  var list = townList().filter(svcShown).filter(function (x) { return !loc || locOf(x) === loc; });
  if (!list.some(function (x) { return x.id === TRADE.svc; })) { TRADE.svc = list.length ? list[0].id : TRADE.svc; TRADE.picks = []; }
  var pc = C.party[TRADE.buyer], sv = townList().filter(function (x) { return x.id === TRADE.svc; })[0], cost = svcCost(pc, sv), offered = 0;
  TRADE.picks = TRADE.picks.filter(function (j) { return j < stash().length; });
  TRADE.picks.forEach(function (j) { offered += goldOf(stash()[j]); });
  function svcBtn(x) { var c = svcCost(pc, x); return '<button class="svc' + (x.id === TRADE.svc ? ' sel' : '') + '" data-do="townsvc" data-a="' + x.id + '"><span>' + esc(x.shopId ? A[x.shopId].n + (A[x.shopId].cls !== 'all' ? ' (' + A[x.shopId].cls + ')' : '') : x.n.split(': ').slice(1).join(': ') || x.n) + svcNote(pc, x) + '</span><span class="stats">' + (c == null ? 'maxed' : c + ' Gold') + (x.sdie ? ' · ' + spLeft(x.sdie) + ' left' : '') + '</span></button>'; }
  var s = '<div class="panel"><h2>Town Hub</h2><p class="small muted">There is no Gold counter. Trade in actions, and their Gold values pay the price; no change is given.' + (denLocked() ? " The Gambler's Den opens once you beat a Tier " + S.denTier + ' boss.' : '') + (sv && sv.sdie ? ' ' + S.specialDice[sv.sdie].n + ' dice left in the game: ' + spLeft(sv.sdie) + ' of ' + S.specialDice[sv.sdie].supply + '. It gives no color bonus.' : '') + '</p><div class="row">' +
    '<select id="town-buyer" data-town="buyer" aria-label="Who is buying">' + C.party.map(function (p, i) { return '<option value="' + i + '"' + (i === TRADE.buyer ? ' selected' : '') + '>' + esc(p.name) + '</option>'; }).join('') + '</select>' +
    (loc ? '</div>' + (loc === "Gambler's Den" ? poolHtml(pc) : '') + '<div class="svcs" id="town-svc">' + (isShop(loc) ? shopSections(loc, list, svcBtn) : list.map(svcBtn).join('')) + '</div>' :
    '<select id="town-svc" data-town="svc" aria-label="What to buy">' + list.map(function (x) { var c = svcCost(pc, x); return '<option value="' + x.id + '"' + (x.id === TRADE.svc ? ' selected' : '') + '>' + esc(x.n) + (c == null ? ' (maxed)' : ' · ' + c + ' Gold') + '</option>'; }).join('') + '</select></div>');
  var tu = UI.town || (UI.town = { q: '', closed: {} }), tq = tu.q.toLowerCase(), byId = {}, order = [];
  stash().forEach(function (id, j) { if (!A[id] || isCons(id)) return; if (!byId[id]) { byId[id] = []; order.push(id); } byId[id].push(j); });      // Consumables can't be traded in
  if (loc && sv) s += '<div class="buying"><span class="small">Trading for</span>' + '<div class="row spread"><b>' + esc(sv.shopId ? A[sv.shopId].n + ' · Tier ' + A[sv.shopId].tier : sv.deal || sv.storeRefresh || sv.shopRefresh ? 'Restock' : sv.n.split(': ').slice(1).join(': ') || sv.n) + '</b><span class="stats">' + offered + ' of ' + (cost == null ? '–' : cost) + ' Gold</span></div>' + (sv.shopId ? '<span class="small">' + esc((A[sv.shopId].type === 'Trinket' ? '' : costTxt(A[sv.shopId]) + ' · ') + A[sv.shopId].t) + '</span>' : '') + '</div>';      // stays on screen while the stash scrolls (user 2026-12-17)
  s += '<h3>Trade in from the shared stash</h3><p class="small muted">Actions a hero brings stay with them: untick them in the Camp to trade them in.</p><div class="row small"><input type="text" id="town-q" data-town="q" value="' + esc(tu.q) + '" placeholder="Search" aria-label="Search what to trade in" style="width:150px">' +
       (TRADE.picks.length ? '<button class="mini ghost" data-do="tradeclear">Untick all (' + TRADE.picks.length + ')</button>' : '') + '<span class="muted">Consumables can\'t be traded in.</span></div>';
  GROUPS.forEach(function (gr) {
    var ids = order.filter(function (id) { var a = A[id]; return groupOf(a) === gr[0] && (!tq || (a.n + ' ' + a.t).toLowerCase().indexOf(tq) >= 0); })
      .sort(function (x, y) { return goldOf(y) - goldOf(x) || A[x].n.localeCompare(A[y].n); });
    if (!ids.length) return;
    var closed = tu.closed[gr[0]], picked = ids.reduce(function (t, id) { return t + byId[id].filter(function (j) { return TRADE.picks.indexOf(j) >= 0; }).length; }, 0);
    s += '<div class="row"><button class="mini ghost" data-do="towngrp" data-a="' + gr[0] + '">' + (closed ? '▸ ' : '▾ ') + gr[1] + ' (' + ids.reduce(function (t, id) { return t + byId[id].length; }, 0) + (picked ? ', ' + picked + ' ticked' : '') + ')</button></div>';
    if (closed) return;
    s += '<div class="inv">';
    ids.forEach(function (id) {
      var a = A[id], js = byId[id], np = js.filter(function (j) { return TRADE.picks.indexOf(j) >= 0; }).length, on = pc.load.indexOf(id) >= 0;
      var info = '<span><b>' + esc(a.n) + '</b>' + (js.length > 1 ? ' <span class="pill">×' + js.length + '</span>' : '') + (on ? ' <span class="pill warn">brought</span>' : '') + ' <span class="tag">' + a.type + ' · ' + tierTxt(a) + rangeTxt(a) + '</span></span>';
      if (js.length === 1) s += '<label><input type="checkbox" id="trade-' + js[0] + '" data-town="pick" data-j="' + js[0] + '"' + (np ? ' checked' : '') + '>' + info + '<span class="stats">' + goldOf(id) + ' Gold</span></label>';
      else s += '<div class="row spread" style="padding:5px 6px">' + info + '<span class="row"><button class="mini" data-do="tradeq" data-a="' + id + '" data-b="-1"' + (np ? '' : ' disabled') + '>−</button><span class="stats">' + np + ' of ' + js.length + ' · ' + goldOf(id) + ' Gold each</span><button class="mini" data-do="tradeq" data-a="' + id + '" data-b="1"' + (np < js.length ? '' : ' disabled') + '>+</button></span></div>';
    });
    s += '</div>';
  });
  if (!order.length) s += '<p class="small muted">Nothing to trade in.</p>';
  s += '</div><div class="row spread"><span class="stats">Offered ' + offered + ' of ' + (cost == null ? '–' : cost) + ' Gold</span><button class="primary" data-do="buy"' + (cost != null && offered >= cost ? '' : ' disabled') + '>' +
    (cost == null ? 'Already at the limit' : offered >= cost ? 'Trade' : 'Tick ' + (cost - offered) + ' more Gold of actions') + '</button></div></div>';
  return s;
}
function sel(kind, i, opts, cur) {
  return '<select id="' + kind + '-' + i + '" data-camp="' + kind + '" data-i="' + i + '" aria-label="' + (kind === 'cls' ? 'Class' : 'Background') + '">' + opts.map(function (o) { return '<option' + (o === cur ? ' selected' : '') + '>' + o + '</option>'; }).join('') + '</select>';
}
function lootHtml() {
  var s = '<h1>Loot from the ' + esc(LOOT.boss.n) + '</h1><div class="grid2 camp">';
  C.party.forEach(function (pc, i) {
    var a = A[LOOT.drops[i]];
    s += '<div class="panel"><h3>' + esc(pc.name) + ' finds</h3><div class="row"><b>' + esc(a.n) + '</b><span class="tag cost">' + costTxt(a) + '</span><span class="tag">' + a.type + ' · ' + tierTxt(a) + ' · ' + goldOf(LOOT.drops[i]) + ' Gold' + rangeTxt(a) + '</span>' +
      (a.cls === 'boss' ? '<span class="pill warn">Boss Tier drop</span>' : '') + '</div><p class="small muted">' + esc(a.t) + '</p>' +
      (LOOT.extra && LOOT.extra[i] ? (function () { var x = A[LOOT.extra[i]]; return '<div class="row"><b>' + esc(x.n) + '</b><span class="tag cost">' + costTxt(x) + '</span><span class="tag">' + x.type + ' · ' + tierTxt(x) + ' · ' + goldOf(LOOT.extra[i]) + ' Gold' + rangeTxt(x) + '</span>' + (x.cls === 'boss' ? '<span class="pill warn">Boss Tier drop</span>' : '') + '<span class="tag">second drop</span></div><p class="small muted">' + esc(x.t) + '</p>'; })() : '') +
      (LOOT.cons && LOOT.cons[i] ? (function () { var k = A[LOOT.cons[i]]; return '<div class="row"><b>' + esc(k.n) + '</b><span class="tag cost">' + costTxt(k) + '</span><span class="tag">Consumable · ' + tierTxt(k) + '</span>' + (k.fam === 'Remedy' ? '<span class="pill good">The Apothecary now sells it</span>' : '') + '</div><p class="small muted">' + esc(k.t) + '</p>'; })() : '') + '</div>';
  });
  return s + '</div><p class="small muted">Drops are in each inventory. Choose what to bring, or trade, back at camp.</p><div><button class="primary" data-do="camp">Back to camp</button></div>';
}
function render() {
  if (window.SIRKUI) { window.SIRKUI.render(); return; }      // the phone game (Tales of Sirk app) draws its own screens
  var el = document.getElementById('app'), s = V === 'fight' ? fightHtml() : V === 'loot' ? lootHtml() : campHtml();
  if (ASK) s += '<div class="veil"><div class="sheet"><h2>' + esc(ASK.title) + '</h2><div class="row">' + ASK.opts.map(function (o, i) { return '<button data-do="answer" data-a="' + i + '">' + esc(o.label) + '</button>'; }).join('') + '</div></div></div>';
  if (TOAST) s += '<div class="toast" role="status">' + esc(TOAST) + '</div>';
  el.innerHTML = s;
  var lg = document.getElementById('log'); if (lg) lg.scrollTop = lg.scrollHeight;
}

/* ---------- events ---------- */
var H = {
  hex: function (a) { tapHex(unkey(a)); },
  selchar: function (a) { if (!(F.mode && F.mode.k === 'move')) F.sel = { ci: +a, dice: [], en: F.sel.en }; },
  droporb: function () { var c = F.chars[F.sel.ci]; if (!F.orb || F.orb.holder !== F.sel.ci || F.mode) return; F.orb.pos = c.pos.slice(); F.orb.holder = null; F.orb.streak = 0; log('', c.name + ' puts the Orb down.'); },
  twinback: function () { var c = F.chars[F.sel.ci]; if (!c.twinMark || F.mode || F.phase !== 'act') return; if (occupied(c.twinMark, F.sel.ci)) { toast('The marker hex is taken.'); return; } c.pos = c.twinMark.slice(); c.twinMark = null; log('', c.name + ' steps back to the Twinned Step marker.'); },
  seltwin: function () { if (F.twin && F.twin.hp > 0 && (F.phase === 'act' || F.phase === 'reveal') && !F.mode) { swapTwin(); F.sel.en = null; } },
  selen: function (a) { F.sel.en = +a < 0 ? null : +a; },
  die: function (a) {
    var id = +a, c = F.chars[F.sel.ci], m = F.mode;
    if (m && m.k === 'reroll') {
      var d = c.hand.filter(function (x) { return x.id === id; })[0]; if (!d) return;
      d.v = roll(d.c); log('', '  Rerolled to ' + dieTxt(d) + '.'); if (--m.left <= 0) F.mode = null; return;
    }
    var i = F.sel.dice.indexOf(id);
    if (i >= 0) F.sel.dice.splice(i, 1); else { if (F.sel.dice.length >= (V5 ? 6 : 2)) F.sel.dice = []; F.sel.dice.push(id); }
  },
  use: function (a) { useAction(F.sel.ci, a); },
  park: function (a) { park(F.sel.ci, a); },
  resolve: function (a) { resolveCd(F.sel.ci, a); },
  store: function (a) { storeDie(F.sel.ci, a); },
  passive: function () { passive(F.sel.ci); },
  setdie: function () { var c = F.chars[F.sel.ci], d = selDice(c)[0]; if (!d || !(c.setLeft > 0) || F.phase !== 'act') { toast('Select one die first.'); return; } ask('Weighted Die: set it to', [1, 2, 3, 4, 5, 6].map(function (x) { return { label: String(x), val: x }; }), function (x) { d.v = x; c.setLeft = 0; c.hp -= c.t6.setCost; c.hurt = true; log('', c.name + "'s Weighted Die sets a die to " + dieTxt(d) + ' (takes ' + c.t6.setCost + '). Health ' + Math.max(0, c.hp) + '.'); }); },
  nudge: function (a) { var c = F.chars[F.sel.ci], d = selDice(c)[0]; if (!d || !(c.nudgeLeft > 0) || F.phase !== 'act') { toast('Select one die first.'); return; } var nv = d.v + (+a); if (nv < 1 || nv > 6) { toast('A die stays between 1 and 6.'); return; } d.v = nv; c.nudgeLeft--; log('', c.name + "'s Weighted Die turns a die to " + dieTxt(d) + '.'); },
  eye: function () { var c = F.chars[F.sel.ci]; if (c.eye > 0 && F.phase === 'act' && !F.mode) { c.eye--; F.mode = { k: 'reroll', ci: F.sel.ci, left: 1 }; } },
  reveal: function () { if (!F.place.length) reveal(); },
  boss: bossAct,
  endmove: function () { if (F.mode && F.mode.k === 'move') endMove(); else F.mode = null; },
  apply: applyPlan,
  loot: rollLoot,
  lose: function () { spendCons(); C.fights++; C.losses = C.losses || {}; C.losses[F.boss.def.id] = (C.losses[F.boss.def.id] || 0) + 1; save(); F = null; V = 'camp'; },
  quit: function () { ASK = { title: 'Leave this fight? It will not be counted.', opts: [{ label: 'Leave', val: 1 }, { label: 'Keep playing', val: 0 }], cb: function (v) { if (v) { F = null; V = 'camp'; } } }; },
  camp: function () { V = 'camp'; LOOT = null; },
  answer: function (a) { var q = ASK; ASK = null; q.cb(q.opts[+a].val); },
  tool: function (k, v) {
    var c = F.chars[F.sel.ci], d = selDice(c)[0];
    if (k === 'chp') c.hp = Math.min(c.max, c.hp + +v);
    else if (k === 'car') c.armor = Math.max(-c.baseArmor, c.armor + +v);
    else if (k === 'cen') c.energy = Math.max(0, c.energy + +v);
    else if (k === 'adddie') c.hand.push({ id: F.dieId++, v: 1 + rnd(6), c: v });
    else if (k === 'bhp') { F.boss.hp = Math.min(F.boss.max, F.boss.hp + +v); if (F.boss.hp <= 0) bossDown(); }
    else if (k === 'free') F.mode = { k: 'free', ci: F.sel.ci, boss: v === 'b' };
    else if (k === 'bturn') F.boss.face = ((F.boss.face == null ? 0 : F.boss.face) + (+v) + 6) % 6;
    else if (!d) toast('Select a die first.');
    else if (k === 'dv') d.v = Math.max(1, Math.min(6, d.v + +v));
    else if (k === 'dre') d.v = roll(d.c);
    else if (k === 'ddis') { spend(c, [d]); F.sel.dice = []; }
  },
  botturn: function (all) {
    if (F.phase !== 'act' || F.place.length || F.mode) { toast('Finish placing or moving first.'); return; }
    AUTO = true;
    try { if (all === '1') F.chars.forEach(function (c, i) { if (c.hp > 0) botChar(i, false); }); else botChar(F.sel.ci, false); }
    finally { AUTO = false; }
  },
  sim: function (a) { if (!PICK || SIM) return; SIM = { bid: PICK, n: 60, reckless: a === '1', done: 0, wins: 0, rounds: 0, down: 0, left: 0 }; setTimeout(simTick, 0); },
  /* camp */
  buy: function () {
    var pc = C.party[TRADE.buyer], sv = townList().filter(function (x) { return x.id === TRADE.svc; })[0], cost = svcCost(pc, sv), offered = 0;
    TRADE.picks.forEach(function (j) { offered += goldOf(stash()[j]); });
    if (cost == null || offered < cost) return;
    if (!svcShown(sv)) return;
    if (sv.sdie && spLeft(sv.sdie) <= 0) { toast('No ' + S.specialDice[sv.sdie].n + ' dice are left in the game.'); return; }
    if (sv.id === 'den_cut' && pc.pool.length <= S.minPool) { toast('A dice pool can\'t go below ' + S.minPool + ' dice.'); return; }
    function pay() {
      TRADE.picks.sort(function (x, y) { return y - x; }).forEach(function (j) { stash().splice(j, 1); });
      TRADE.picks = []; save();
    }
    var cols = { R: 'red', Y: 'yellow', B: 'blue' };
    function colOpts(have) { return Object.keys(cols).filter(function (k) { return !have || pc.pool.indexOf(k) >= 0; }).map(function (k) { return { label: cols[k], val: k }; }); }
    if (sv.storeRefresh) { pay(); storeState(true); TRADE.svc = 'store_refresh'; save(); toast('The General Store restocks.'); return; }
    if (sv.shopRefresh) {
      var shr = shopState(); pay();
      SHOP_ROWS.forEach(function (r) { if (!shopOpen(+r[0][1])) return; shr.deck[r[0]] = shr.deck[r[0]].concat(shr.row[r[0]]); shr.row[r[0]] = []; shopFill(shr, r[0]); });
      TRADE.svc = 'shop_refresh'; save(); toast('The Specialty Shop restocks.'); return;
    }
    if (sv.shopRow) {
      var gs = isStoreRow(sv.shopRow), shb = gs ? storeState() : shopState(), rowb = shb.row[sv.shopRow];
      if (rowb[sv.shopIdx] !== sv.shopId) { toast('That card has changed: pick again.'); return; }
      pay(); rowb.splice(sv.shopIdx, 1); stash().push(sv.shopId); if (gs) storeState(); else shopFill(shb, sv.shopRow); TRADE.svc = gs ? 'store_refresh' : 'shop_refresh'; save();
      ASK = { title: pc.name + ' buys ' + A[sv.shopId].n + ' (Tier ' + A[sv.shopId].tier + '): ' + A[sv.shopId].t + ' It goes to the shared stash.', opts: [{ label: 'OK', val: 1 }], cb: function () {} };
      return;
    }
    if (sv.smith) {
      if (pipOf(pc, sv.smith)) { toast(A[sv.smith].n + ' already has a pip: one upgrade per action.'); return; }
      ask('Smith: ' + A[sv.smith].n + ' gets +1 bonus when paid with which color?', [{ label: 'red', val: 'R' }, { label: 'yellow', val: 'Y' }, { label: 'blue', val: 'B' }], function (k) { pay(); pc.pips[sv.smith] = k; save(); toast(pc.name + ': ' + A[sv.smith].n + ' gets a ' + cols[k] + ' pip (+1 when paid with ' + cols[k] + ').'); });
    } else if (sv.tier) {
      var pool = Object.keys(A).filter(function (id) { var a = A[id]; return a.tier === sv.tier && a.type !== 'Cons' && !a.v4only && !a.shop && (a.cls === pc.cls || a.cls === 'all'); });
      var got = pool[rnd(pool.length)]; pay(); stash().push(got); save();
      ASK = { title: pc.name + ' receives ' + A[got].n + ': ' + A[got].t, opts: [{ label: 'OK', val: 1 }], cb: function () {} };
    } else if (sv.remedy) {
      var fr = foundRemedies();
      if (!fr.length) { toast('No Remedy has been found yet: the Apothecary sells one once a character draws it after a fight.'); return; }
      ask('Which Remedy (2 copies)?', fr.map(function (id) { return { label: A[id].n, val: id }; }), function (id) { pay(); stash().push(id, id); save(); toast(pc.name + ' buys 2 ' + A[id].n + 's.'); });
    } else if (sv.cons) {
      pay(); for (var q2 = 0; q2 < sv.qty; q2++) stash().push(sv.cons); save(); toast(pc.name + ' buys ' + sv.qty + ' ' + A[sv.cons].n + 's.');
    } else if (sv.stat) {
      pay(); pc.mods[sv.stat] += sv.amt; pc.bought[sv.id] = (pc.bought[sv.id] || 0) + 1; save(); toast(pc.name + ': ' + sv.n.split(': ')[1] + '.');
    } else if (sv.sdie) ask('Swap which die for the ' + S.specialDice[sv.sdie].n + ' die?', colOpts(true).concat(pc.pool.indexOf('W') >= 0 ? [{ label: 'wild', val: 'W' }] : []), function (k) {
      pay(); pc.pool[pc.pool.indexOf(k)] = sv.sdie; save(); toast(pc.name + ' swaps a ' + (cols[k] || 'wild') + ' die for the ' + S.specialDice[sv.sdie].n + ' die (' + S.specialDice[sv.sdie].faces.join(',') + ').'); });
    else if (sv.id === 'den_wild') { pay(); pc.pool.push('W'); save(); toast(pc.name + ' gains a Wild die.'); }
    else if (sv.id === 'den_cut') ask('Cut which die?', colOpts(true), function (k) { pay(); pc.pool.splice(pc.pool.indexOf(k), 1); save(); });
    else if (sv.id === 'den_color') ask('Change a die of which color?', colOpts(true), function (k) {
      ask('Change it to', colOpts(false).filter(function (o) { return o.val !== k; }), function (k2) { pay(); pc.pool[pc.pool.indexOf(k)] = k2; save(); });
    });
  },
  pick: function (a) { PICK = a; },
  fight: function () { if (PICK) startFight(PICK); },
  addchar: function () { var cls = Object.keys(S.classes)[C.party.length % 6]; C.party.push(newChar(cls, 'Mystic', cls)); save(); },
  rmchar: function (a) { var gone = C.party[+a]; if (gone) gone.inv.forEach(function (id) { stash().push(id); }); C.party.splice(+a, 1); UI = { inv: {}, gt: {} }; save(); },
  mod: function (a, b) { var p = b.split(':'); C.party[+a].mods[p[0]] += +p[1] * (p[0] === 'hp' ? 2 : 1); save(); },
  towngrp: function (a) { var tu = UI.town || (UI.town = { q: '', closed: {} }); tu.closed[a] = !tu.closed[a]; },
  tradeclear: function () { TRADE.picks = []; },
  townsvc: function (a) { if (TRADE.svc !== a) TRADE.picks = []; TRADE.svc = a; },
  tradeq: function (a, b) { var js = []; stash().forEach(function (id, j) { if (id === a) js.push(j); });
    if (+b > 0) { var nx = js.filter(function (j) { return TRADE.picks.indexOf(j) < 0; })[0]; if (nx != null) TRADE.picks.push(nx); }
    else { var pk = js.filter(function (j) { return TRADE.picks.indexOf(j) >= 0; }); if (pk.length) TRADE.picks.splice(TRADE.picks.indexOf(pk[pk.length - 1]), 1); } },
  gtopen: function (a) { var g = gtUI(+a); g.open = !g.open; },
  invshow: function (a, b) { invUI(+a).show = b; },
  invgrp: function (a, b) { var f = invUI(+a); f.closed[b] = !f.closed[b]; },
  giveact: function (a, b) { var p = b.split(':'), id = p[0], n = +p[1] || 1; for (var k = 0; k < n; k++) stash().push(id); save(); toast((n > 1 ? n + ' × ' : '') + A[id].n + ' added to the shared stash. Tick it to bring it.'); },
  drop1: function (a, b) { var st = stash(); if (st.indexOf(b) < 0) return;
    ASK = { title: 'Drop one ' + A[b].n + ' from the shared stash? It is gone for good.', opts: [{ label: 'Drop it', val: 1 }, { label: 'Keep it', val: 0 }], cb: function (v) { if (!v) return; var k = stash().indexOf(b); if (k >= 0) stash().splice(k, 1); save(); } }; },
  kit: function (a, b) {
    var pc = C.party[+a], t = +b, kit = kitFor(pc.cls, t), pot = POTION[t];
    if (!kit) { toast('The test kits are not loaded.'); return; }
    kit.forEach(function (id) { if (pc.inv.indexOf(id) < 0 && !takeFromStash(pc, id, 1)) pc.inv.push(id); });
    var have = pc.inv.filter(function (x) { return x === pot; }).length; have += takeFromStash(pc, pot, Math.max(0, 2 - have)); for (var k = have; k < 2; k++) pc.inv.push(pot);
    pc.load = kit.slice(0, slots()).concat([pot]); save(); toast(pc.name + ': Tier ' + t + ' test kit brought (' + kit.map(function (id) { return A[id].n; }).join(', ') + ', 2 ' + A[pot].n + 's).');
  },
  give: function (a, b) {
    var from = C.party[+a], id = from.inv[+b];
    ask('Give ' + A[id].n + ' to', C.party.map(function (p, i) { return { label: p.name, val: i }; }).filter(function (o) { return o.val !== +a; }), function (to) {
      from.inv.splice(+b, 1); if (from.inv.indexOf(id) < 0) from.load = from.load.filter(function (x) { return x !== id; });
      C.party[to].inv.push(id); save();
    });
  },
  copy: function () { var t = document.getElementById('savebox'); try { navigator.clipboard.writeText(t.value).then(function () { toast('Copied.'); render(); }, function () { t.select(); }); } catch (e) { t.select(); } },
  import: function () { try { var c = JSON.parse(document.getElementById('savebox').value); if (!c.party || !c.party.length) throw 0; C = c; save(); toast('Campaign loaded.'); } catch (e) { toast('That text is not a campaign save.'); } },
  reset: function () { ASK = { title: 'Start a new campaign? The current one is erased.', opts: [{ label: 'Start new', val: 1 }, { label: 'Cancel', val: 0 }], cb: function (v) { if (v) { C = newCampaign(); PICK = null; save(); } } }; }
};
document.addEventListener('click', function (e) {
  var el = e.target.closest('[data-do]'); if (!el || el.disabled) return;
  var fn = H[el.dataset.do]; if (!fn) return;
  if (el.tagName === 'BUTTON' && el.closest('label')) e.preventDefault();
  fn(el.dataset.a, el.dataset.b);
  render();
});
document.addEventListener('input', function (e) {      // search boxes update as you type and keep the cursor
  var el = e.target; if (!(el.dataset.gt === 'q' || el.dataset.inv === 'q' || el.dataset.town === 'q')) return;
  var i = +el.dataset.i, id = el.id; if (el.dataset.town) (UI.town || (UI.town = { q: '', closed: {} })).q = el.value; else if (el.dataset.gt) gtUI(i).q = el.value; else invUI(i).q = el.value;
  render(); var n = document.getElementById(id); if (n) { n.focus(); try { n.setSelectionRange(n.value.length, n.value.length); } catch (x) { /* not a text field */ } }
});
document.addEventListener('change', function (e) {
  var el = e.target, i = +el.dataset.i;
  if (el.dataset.set === 'slots') {
    C.slots = +el.value;
    C.party.forEach(function (pc) { pc.load = pc.load.slice(0, slots()); });
    save(); render(); return;
  }
  if (el.dataset.gt) { var g = gtUI(i); g[el.dataset.gt] = el.value; render(); return; }
  if (el.dataset.inv) { invUI(i)[el.dataset.inv] = el.value; render(); return; }
  if (el.dataset.town) {
    var tk = el.dataset.town;
    if (tk === 'q') { (UI.town || (UI.town = { q: '', closed: {} })).q = el.value; }
    else if (tk === 'buyer') TRADE = { buyer: +el.value, svc: TRADE.svc, picks: [] };
    else if (tk === 'svc') TRADE.svc = el.value;
    else { var j = +el.dataset.j, at = TRADE.picks.indexOf(j); if (el.checked && at < 0) TRADE.picks.push(j); if (!el.checked && at >= 0) TRADE.picks.splice(at, 1); }
    render(); return;
  }
  if (el.dataset.plan) { var st = F.plan.steps[i]; if (el.dataset.plan === 'on') st.on = el.checked; else st.amt = Math.max(0, +el.value || 0); return; }
  if (!el.dataset.camp) return;
  var pc = C.party[i], k = el.dataset.camp;
  if (k === 'name') pc.name = el.value.trim() || pc.cls;
  else if (k === 'bg') pc.bg = el.value;
  else if (k === 'cls') { var keepName = pc.name !== pc.cls; C.party[i] = newChar(el.value, pc.bg, keepName ? pc.name : el.value); }
  else if (k === 'load') {
    var id = el.dataset.id, a = A[id];
    if (el.checked && pc.inv.indexOf(id) < 0) takeFromStash(pc, id, isCons(id) ? (S.stackCap || 4) : 1);      // from the shared stash; save() puts it back if it can't be brought
    if (el.checked) {
      if (a.type === 'Gold') toast('Gold cards are traded in at the Town Hub; they are never brought into a fight.');
      else if (a.type === 'Cons') { if (pc.load.some(isCons) && pc.load.indexOf(id) < 0) toast('A character brings one Consumable stack: untick the other first.'); else if (pc.load.indexOf(id) < 0) pc.load.push(id); }
      else if (regular(pc.load).length >= slots()) toast('A character brings at most ' + slots() + ' actions, plus one Consumable stack.');
      else if (a.type === 'Trinket' && !a.cap && pc.load.some(function (x) { return A[x].type === 'Trinket' && !A[x].cap; })) toast('A character can bring at most 1 Trinket.');
      else if (a.cap && a.cls !== 'all' && a.cls !== pc.cls) toast(a.n + ' is a Capstone for the ' + a.cls + ' only.');
      else if (a.cap && pc.load.some(function (x) { return A[x].cap; })) toast('A character can bring at most 1 Capstone.');
      else if (pc.load.indexOf(id) < 0) pc.load.push(id);
    } else pc.load = pc.load.filter(function (x) { return x !== id; });
  }
  save(); render();
});
C = load();
if (!C.losses) C.losses = {};
tidy();
window.SIRKAPP = { state: function () { return { C: C, F: F, V: V, SIM: SIM, SIMRES: SIMRES, ASK: ASK, TOAST: TOAST, LOOT: LOOT, PICK: PICK }; }, H: H, render: render,
  /* for the phone game (ui.js): engine pieces it draws from, and a separate save slot */
  X: { S: S, A: A, key: key, unkey: unkey, px: px, HEXES: HEXES, DIRS: DIRS, WIND: WIND, WINDN: WINDN, R: R, dist: dist, same: same, add: add, reach: reach, zone: zone,
    isLava: isLava, isWater: isWater, isRaft: isRaft, isPillar: isPillar, onBack: onBack, occupied: occupied, forecast: forecast, autoTarget: autoTarget, botHint: botHint, canUse: canUse, costTxt: costTxt, cdNeed: cdNeed, isCd: isCd, armorOf: armorOf,
    interrupted: function () { return !!(F && F.card && F.card.interrupt && F.intr === F.round); }, pils: pils, hardened: hardened, bondOn: bondOn, tgt: tgt, tgTxt: tgTxt, planHtml: planHtml, drumTotal: drumTotal, orbPos: orbPos, stats: stats, slots: slots, regular: regular,
    isCons: isCons, stackOf: stackOf, poolTxt: poolTxt, invHtml: invHtml, townHtml: townHtml, locOf: locOf, denLocked: denLocked, shopLocked: shopLocked, storeLocked: storeLocked, storeState: storeState, storeDeck: storeDeck, setSlot: setSlot, stash: stash, testToolsHtml: testToolsHtml, simHtml: simHtml, bossHp: bossHp, esc: esc,
    rangeTxt: rangeTxt, tierTxt: tierTxt, goldOf: goldOf, trimPlace: trimPlace, placeOk: placeOk, placeTxt: placeTxt, tool: tool, hexLine: hexLine, faceOpts: faceOpts,
    save: save, newCampaign: newCampaign, lootPool: lootPool, drawCons: drawCons, V5: V5, bgName: bgName, baseActs: baseActs, pipOf: pipOf,
    useSave: function (k) { SAVE_KEY = k; C = load(); if (!C.losses) C.losses = {}; tidy(); F = null; V = 'camp'; LOOT = null; PICK = null; },
    leave: function () { F = null; V = 'camp'; LOOT = null; },
    setPick: function (id) { PICK = id; }, botPlace: function () { AUTO = true; try { botPlace(); } finally { AUTO = false; } } },
  zone: zone, lastLog: function () { return LASTLOG; },
  fight1: function (bid, reckless) { AUTO = true; try { return botFight(bid, reckless); } finally { AUTO = false; F = null; V = 'camp'; } },
  trace: function (arr) { TRACE = arr || null; },
  botOne: function (bid, reckless) { AUTO = true; try { return botFight(bid, reckless); } finally { AUTO = false; F = null; V = 'camp'; } },      // one fight with its full result (phases, first death, Health per phase)
  bot: function (bid, n, reckless) { AUTO = true; var w = 0, r = 0; try { for (var i = 0; i < n; i++) { var x = botFight(bid, reckless); w += x.won ? 1 : 0; r += x.rounds; } } finally { AUTO = false; F = null; V = 'camp'; } return { win: w / n, rounds: r / n }; } };
render();
})();
