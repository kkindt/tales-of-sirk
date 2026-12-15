/* Tales of Sirk v5.0 balance bench (2026-12-05). Separate from bench.js (v4.7), which stays as it is.
   Run: node v5bench.js <command>   (commands at the bottom)

   WHAT CHANGES FROM v4.7
   - Hand: 4 dice + Intellect every round (not Energy + Intellect). The boss card's Energy still caps actions.
   - Combo costs: one action (1 Energy) paid with several dice: [Doubles], [Doubles 2-], [Triples], [Pair 7], [Pair 11],
     [Set 13], [Straight 2], [Straight 3+], [Sum 15+], [Diff 3+], [Diff 5], [Even pair].
     A colour bonus applies when any of the cost dice is that colour.
   - Class passives (vision doc, proposed numbers below).

   DAMAGE TEST (offense)  One character, 5 rounds, the Red Knight's Energies (2,2,2,2,2,1,1,3; the 3 reshuffles; average 1.9),
     pool 5 red / 5 yellow / 5 blue. Each round the best turn is found by trying every way to spend the dice.
     Score = damage + 1.17 per hex moved (up to 2 a round), as in v4.7. In v5 movement always counts: bosses move from Tier 0.
     The kit = its 4 starting actions + Strike + Swift Step + the class passive.
   DEFENSE TEST  Average Armor or healing one action gives per round when used with the best die of a 4-die hand
     (0 when the hand can't pay it), up to the round's hit (4.1 at Tier 1, as v4.7).
   WORTH USING  An action's leave-one-out gain: the kit's score minus the kit without it.

   ASSUMPTIONS (change here, say so in the session log)                                                                    */
'use strict';
var DECK = [2, 2, 2, 2, 2, 1, 1, 3], MOVE_VALUE = 1.17, MOVE_CAP = 2, HAND = +(process.env.HAND || 4), HIT1 = 4.1;
var DIST = 3;            // Archer: hexes to the boss when shooting (3; 4 after Disengage this round, up to the attack's Range)
var REAR_SHARE = 0.3;    // Rogue: share of attacks made from the boss's rear
var TOOK_HIT = 0.6;      // Barbarian: chance he took damage last round (two players; the boss hits one)
var ALLY_ADJ = 0.5;      // Warrior: chance an ally is adjacent when he gains Armor
var CHARS_NEAR = 2;      // Bracing Roar: characters within 2 (the boss + one ally)
var BOSS_MOVED = process.env.BM ? +process.env.BM : 0.5;   // chance a round starts with the boss out of reach: a melee attack (Range 1) needs 1 hex of movement first
var DIE_VALUE = process.env.DV ? +process.env.DV : null;
var DISC_NOW = 0;        // dice in your discard at the start of the turn (Bone Pile and other Discard payoffs)
var ARMIX = 0.6;         // drops: a point of Armor on an attack is worth this much score (a boss hit lands most rounds; about 60% of it counts)    // value of one extra die to an average kit for a round (measured: dieValue)

function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function Pool(rand) { this.rand = rand; this.pool = 'RRRRRYYYYYBBBBB'.split(''); this.discard = []; }
Pool.prototype.draw = function (n) {
  var out = [];
  for (var i = 0; i < n; i++) {
    if (!this.pool.length) { this.pool = this.discard; this.discard = []; }
    if (!this.pool.length) break;
    out.push({ v: 1 + Math.floor(this.rand() * 6), c: this.pool.splice(Math.floor(this.rand() * this.pool.length), 1)[0] });
  }
  return out;
};
Pool.prototype.back = function (dice) { var self = this; dice.forEach(function (d) { self.pool.push(d.c); }); };

/* ---------- costs: every way to pay from the unused dice. Returns arrays of hand indexes. ---------- */
function subsets(idx, k) { var out = []; (function go(s, from) { if (s.length === k) { out.push(s.slice()); return; } for (var i = from; i < idx.length; i++) { s.push(idx[i]); go(s, i + 1); s.pop(); } })([], 0); return out; }
function allSubsets(idx) { var out = []; for (var m = 1; m < (1 << idx.length); m++) { var s = []; for (var i = 0; i < idx.length; i++) if (m >> i & 1) s.push(idx[i]); out.push(s); } return out; }
function single(test) { return function (hand, free) { return free.filter(function (i) { return test(hand[i].v); }).map(function (i) { return [i]; }); }; }
function straightOk(vals, len, orMore) { if (orMore ? vals.length < len : vals.length !== len) return false; var s = vals.slice().sort(function (a, b) { return a - b; }); for (var i = 1; i < s.length; i++) if (s[i] !== s[i - 1] + 1) return false; return true; }
var COST = {
  any: single(function () { return true; }), odd: single(function (v) { return v % 2; }), even: single(function (v) { return !(v % 2); }),
  lte2: single(function (v) { return v <= 2; }), lte3: single(function (v) { return v <= 3; }), lte4: single(function (v) { return v <= 4; }), lte5: single(function (v) { return v <= 5; }),
  gte3: single(function (v) { return v >= 3; }), gte4: single(function (v) { return v >= 4; }), gte5: single(function (v) { return v >= 5; }),
  eq1: single(function (v) { return v === 1; }), eq4: single(function (v) { return v === 4; }), eq5: single(function (v) { return v === 5; }), eq6: single(function (v) { return v === 6; }),
  doubles: function (h, f) { return subsets(f, 2).filter(function (s) { return h[s[0]].v === h[s[1]].v; }); },
  doubles2: function (h, f) { return subsets(f, 2).filter(function (s) { return h[s[0]].v === h[s[1]].v && h[s[0]].v <= 2; }); },
  triples: function (h, f) { return subsets(f, 3).filter(function (s) { return h[s[0]].v === h[s[1]].v && h[s[1]].v === h[s[2]].v; }); },
  pair7: function (h, f) { return subsets(f, 2).filter(function (s) { return h[s[0]].v + h[s[1]].v === 7; }); },
  pair11: function (h, f) { return subsets(f, 2).filter(function (s) { return h[s[0]].v + h[s[1]].v >= 11; }); },
  sum15: function (h, f) { return subsets(f, 3).concat(subsets(f, 4)).filter(function (s) { return s.reduce(function (t, i) { return t + h[i].v; }, 0) >= 15; }); },      // [Sum 15+]: any 3 or 4 dice
  set13: function (h, f) { return subsets(f, 3).filter(function (s) { return h[s[0]].v + h[s[1]].v + h[s[2]].v >= 13; }); },
  straight2: function (h, f) { return subsets(f, 2).filter(function (s) { return Math.abs(h[s[0]].v - h[s[1]].v) === 1; }); },
  straight3: function (h, f) { return allSubsets(f).filter(function (s) { return straightOk(s.map(function (i) { return h[i].v; }), 3, true); }); },
  straight4: function (h, f) { return allSubsets(f).filter(function (s) { return straightOk(s.map(function (i) { return h[i].v; }), 4, true); }); },
  sum15: function (h, f) { return allSubsets(f).filter(function (s) { return s.reduce(function (t, i) { return t + h[i].v; }, 0) >= 15; }); },
  diff3: function (h, f) { return subsets(f, 2).filter(function (s) { return Math.abs(h[s[0]].v - h[s[1]].v) >= 3; }); },
  diff5: function (h, f) { return subsets(f, 2).filter(function (s) { return Math.abs(h[s[0]].v - h[s[1]].v) === 5; }); },
  evenpair: function (h, f) { return subsets(f, 2).filter(function (s) { return !(h[s[0]].v % 2) && !(h[s[1]].v % 2); }); }
};
/* sums for Store and Countdown costs (drops; 2026-12-06): 'sum2_N' two dice that sum to N or more (Store: park one, pay with the other);
   'cd_N' one or two dice that sum to N or more (a Countdown filled in one turn) */
[5, 6, 7, 8, 9, 10, 11, 12].forEach(function (N) {
  COST['sum2_' + N] = function (h, f) { return subsets(f, 2).filter(function (s) { return h[s[0]].v + h[s[1]].v >= N; }); };
  COST['cd_' + N] = function (h, f) { return subsets(f, 1).concat(subsets(f, 2)).filter(function (s) { return s.reduce(function (t, i) { return t + h[i].v; }, 0) >= N; }); };
});

/* ---------- actions (v5 data, Tier 1 starting kits; numbers are the ones under test) ----------
   d flat damage · dv + the cost die's value · perDie per cost die · perDiff per point between the two dice · r red bonus
   mv move · y yellow move bonus · mvFirst the move happens before the hit · nx next attack +N (r: nxR) · nxRanged next ranged attack +N
   ranged (Range 2+) · chain · e Energy (default 1) · draw dice drawn · flat (no bonuses: Strike, Swift Step)
   ar Armor · b blue bonus · arPer Armor per character within 2 · hl heal yourself · hlAlly heal an ally          */
var A = {
  strike: { n: 'Strike', c: 'any', d: 1, flat: true },
  swift_step: { n: 'Swift Step', c: 'any', mv: 1, flat: true },
  dashing_shoes: { n: 'Dashing Shoes', c: 'odd', mv: 2, y: 1 },
  iron_dagger: { n: 'Iron Dagger', c: 'lte3', dv: 1, r: 1 },
  iron_shiv: { n: 'Iron Shiv', c: 'gte4', d: 1, nx: 3, nxR: 1 },
  iron_sword: { n: 'Iron Sword', c: 'lte5', dv: 1, r: 1 },
  iron_shield: { n: 'Iron Shield', c: 'gte4', ar: 2, b: 1 },
  oak_bow: { n: 'Oak Bow', c: 'eq6', d: 4, r: 1, ranged: 4 },
  quick_shot: { n: 'Quick Shot', c: 'odd', d: 2, ranged: 4 },      // v5: no move (playtest 2026-12-05: movement is Disengage / Shoes / Hunter's Dash)
  oak_staff: { n: 'Oak Staff', c: 'any', d: 2, r: 2, chain: true, chainUp: true, ranged: 4 },      // v5: Chain repeats need a die one higher (climbs a straight)
  arcane_blast: { n: 'Arcane Blast', c: 'eq4', d: 4, r: 1, ranged: 4 },
  old_tome: { n: 'Old Tome', c: 'even', d: 2, r: 1, ranged: 3 },
  healing_light: { n: 'Healing Light', c: 'even', hl: 2, b: 1 },
  iron_maul: { n: 'Iron Maul', c: 'odd', dv: 1, r: 1 },
  bash: { n: 'Bash', c: 'even', d: 6, r: 2, e: 2 },            // v5: [Even] (was [Odd]), decided 2026-12-05; 6 (was 3) so a 2-Energy turn is worth it
  /* combo pieces (Tier 1 versions; N tuned here) */
  twin_fangs: { n: 'Twin Fangs', c: 'doubles', mv: 2, mvFirst: true, d: 1, r: 1 },
  bracing_roar: { n: 'Bracing Roar', c: 'pair7', arPer: 2, b: 1 },
  disengage: { n: 'Disengage', c: 'even', mv: 3, nxRanged: 2, away: true },
  prism_shard: { n: 'Prism Shard', c: 'straight2', d: 3, r: 1, draw: 1, ranged: 4 },
  twin_prayer: { n: 'Twin Prayer', c: 'evenpair', hl: 2, hlAlly: 1, b: 1 },
  wild_swing: { n: 'Wild Swing', c: 'diff3', d: 2, perDiff: 1, r: 1 }      // v5: 2 + 1 per point (playtest: was barely worth two dice)
};
/* class passives (proposed numbers) */
var PASSIVE = {
  Rogue: { afterMove: 1, rear: 1 },        // after you move, your first attack this round +1; +1 more from the rear (REAR_SHARE)
  Warrior: { allyArmor: true },            // Armor you gain also covers one adjacent ally (defense only)
  Archer: { perHex: 1, hexFrom: 3 },       // ranged attacks +1 per hex past 3
  Mage: { keep: 2 },                       // keep up to 2 unspent dice for next round
  Cleric: { give: 1 },                     // once per round, give an ally one of your dice
  Barbarian: { hurtHit: 1 }                // if you took damage last round, your first attack this round +1
};
/* class actives: free Countdowns (no Energy to resolve). Leftover dice are parked at the end of a turn (Mage keeps hers first);
   at the start of a turn more dice can be parked to fire it. Proposed numbers. SELF_HP: a point of your own Health is worth this much. */
var CD = +(process.env.CD || 12), SELF_HP = 0.5;
var ACTIVE = {
  Rogue: { reroll: true, free: 1 },        // reroll any number of dice in your hand; your next action this round costs 0 Energy
  Warrior: { value: 3 },                   // choose who this round's single-target boss ability hits and gain 3(+B) Armor (team value)
  Archer: { mv: 3, nx: 2 },                // move up to 3; your next attack this round +2
  Mage: { en: 1 },                         // gain 1 Energy this round (adding a die was worth about 1 a fire: dice aren't the limit)
  Cleric: { value: 4 },                    // heal yourself and each ally within 2 for 4 (team value: 2 targets x 4 x 0.5 used)
  Barbarian: { self: 2, nx: 3 }            // take 2 damage; your next attack this round +3 (was +4, to offset Wild Swing)
};
var KIT = {
  Rogue: ['iron_dagger', 'iron_shiv', 'dashing_shoes', 'twin_fangs'],
  Warrior: ['iron_sword', 'iron_shield', 'dashing_shoes', 'bracing_roar'],
  Archer: ['oak_bow', 'quick_shot', 'dashing_shoes', 'disengage'],
  Mage: ['oak_staff', 'arcane_blast', 'dashing_shoes', 'prism_shard'],
  Cleric: ['old_tome', 'healing_light', 'dashing_shoes', 'twin_prayer'],
  Barbarian: ['iron_maul', 'bash', 'dashing_shoes', 'wild_swing']
};

/* Overrides for sweeps: OV='{"A":{"twin_fangs":{"d":1}},"P":{"Rogue":{"afterMove":1}},"K":{"Archer":[...]}}' */
if (process.env.OV) { var OV = JSON.parse(process.env.OV); for (var oa in OV.A || {}) { A[oa] = A[oa] || {}; for (var ok in OV.A[oa]) A[oa][ok] = OV.A[oa][ok]; } for (var op in OV.P || {}) PASSIVE[op] = OV.P[op]; for (var oc in OV.C || {}) ACTIVE[oc] = OV.C[oc]; for (var ok2 in OV.K || {}) KIT[ok2] = OV.K[ok2]; }
/* General Gear at Tiers 3 and 5 (v5: only Tiers 1, 3, 5; a Smith upgrade fills 2 and 4). Solved 2026-12-05 so each class's kit
   (these lines, Fleet Boots, its Tier 1 combo piece and passive) scores CURVE x its Tier 1 kit. Shield and Healing Light: the
   share of a hit that grows with the curve, plus the class-identity premium (about half a Tier). */
var CURVE = { 1: 1.0, 2: 1.125, 3: 1.25, 4: 1.375, 5: 1.5 };      // linear (user, 2026-12-05; was 1.0/1.2/1.35/1.45/1.5)
A.fleet_boots = { n: 'Fleet Boots', c: 'any', mv: 3, y: 1 };
/* Tiers 3 and 5: costs unchanged, each Tier adds at least +1 base (so it never looks like a Smith pip); solved per class by
   tools/v5linsolve.js. Tiers 2 and 4: the Tier below + one Smith pip (+1 colour bonus). */
var GEAR = {
  3: { iron_dagger: { n: 'Mithril Dagger', c: 'lte3', dv: 1, d: 1, r: 1 }, iron_shiv: { n: 'Mithril Shiv', c: 'gte4', d: 1, nx: 6, nxR: 2 },
       iron_sword: { n: 'Mithril Sword', c: 'lte5', dv: 1, d: 1, r: 1 }, iron_shield: { n: 'Mithril Shield', c: 'gte4', ar: 3, b: 1 },
       oak_bow: { n: 'Yew Bow', c: 'eq6', d: 5, r: 1, ranged: 4 }, quick_shot: { n: 'Quick Shot +2', c: 'odd', d: 4, ranged: 4 },
       oak_staff: { n: 'Yew Staff', c: 'any', d: 3, r: 2, chain: true, chainUp: true, ranged: 4 }, arcane_blast: { n: 'Arcane Blast +2', c: 'eq4', d: 5, r: 2, ranged: 4 },
       old_tome: { n: 'Gilded Tome', c: 'even', d: 3, r: 1, ranged: 3 }, healing_light: { n: 'Healing Light +2', c: 'even', hl: 3, b: 1 },
       iron_maul: { n: 'Mithril Maul', c: 'odd', dv: 1, d: 2, r: 3 }, bash: { n: 'Bash +2', c: 'even', d: 7, r: 2, e: 2 }, dashing_shoes: A.fleet_boots },
  5: { iron_dagger: { n: 'Starmetal Dagger', c: 'lte3', dv: 1, d: 2, r: 3 }, iron_shiv: { n: 'Starmetal Shiv', c: 'gte4', d: 1, nx: 7, nxR: 3 },
       iron_sword: { n: 'Starmetal Sword', c: 'lte5', dv: 1, d: 2, r: 2 }, iron_shield: { n: 'Starmetal Shield', c: 'gte4', ar: 4, b: 1 },
       oak_bow: { n: 'Elderwood Bow', c: 'eq6', d: 7, r: 1, ranged: 4 }, quick_shot: { n: 'Quick Shot +4', c: 'odd', d: 5, ranged: 4 },
       oak_staff: { n: 'Elderwood Staff', c: 'any', d: 4, r: 2, chain: true, chainUp: true, ranged: 4 }, arcane_blast: { n: 'Arcane Blast +4', c: 'eq4', d: 6, r: 4, ranged: 4 },
       old_tome: { n: 'Ancient Tome', c: 'even', d: 4, r: 1, ranged: 3 }, healing_light: { n: 'Healing Light +4', c: 'even', hl: 4, b: 1 },
       iron_maul: { n: 'Starmetal Maul', c: 'odd', dv: 1, d: 4, r: 3 }, bash: { n: 'Bash +4', c: 'even', d: 10, r: 3, e: 2 }, dashing_shoes: A.fleet_boots }
};
function kitIds(cls, tier) { return KIT[cls].map(function (id) { if (tier === 1 || !GEAR[tier][id]) return id; var nid = id + '_t' + tier; A[nid] = GEAR[tier][id]; return nid; }); }
/* ---------- best turn ---------- */
function plan(ids, hand, spare, energy, cls, opts, need, hurt, start) {
  need = need || 0; start = start || {};
  var P = (opts && opts.passive === false) ? {} : (PASSIVE[cls] || {}), best = null, acts = ids.filter(function (id) { return !A[id].pre; }).map(function (id) { return [id, A[id]]; });
  function rec(h, used, en, st) {
    var score = st.dmg + MOVE_VALUE * Math.min(st.mv, MOVE_CAP);
    if (!best || score > best.score) best = { score: score, dmg: st.dmg, mv: st.mv, used: used, h: h, uses: st.uses, drawn: st.drawn };
    var free = []; for (var i = 0; i < h.length; i++) if (!(used >> i & 1)) free.push(i);
    if (!free.length) return;
    acts.forEach(function (pair) {
      var id = pair[0], a = pair[1], e0 = st.free || (a.repFree && st.rep && st.rep[id]) ? 0 : (a.e || 1);
      if (e0 > en && !h.some(function (x, i) { return x.free && !(used >> i & 1); })) return;
      COST[a.c](h, free).forEach(function (s) {
        var dice = s.map(function (i) { return h[i]; }), R = dice.some(function (x) { return x.c === 'R'; }), Y = dice.some(function (x) { return x.c === 'Y'; });
        var e = dice.some(function (x) { return x.free; }) ? 0 : e0; if (e > en) return;      // Steady Aim: the added [6] pays with no Energy
        if (a.dump) e = Math.max(e, en);      // v5 Energy dump: spend all your remaining Energy
        var mult = st.mult && !a.flat ? st.mult : 1;      // Divine Focus: the next action has triple effect
        if (a.chain && st.chain != null && dice[0].v !== (a.chainUp ? st.chain + 1 : st.chain)) return;
        var nx2n = st.nx2n || 0, hexUsed = st.hexUsed, mv = st.mv, nx = st.nx, nxr = st.nxr, moved = st.moved, away = st.away, dmg = st.dmg, apUsed = st.apUsed;
        var step = ((a.mv || 0) + (a.mvDiff ? Math.abs(dice[0].v - dice[1].v) : 0) + (Y && !a.flat ? (a.y || 0) : 0)) * mult;
        var cols = (st.cols || 0); dice.forEach(function (x) { cols |= x.c === 'R' ? 1 : x.c === 'Y' ? 2 : x.c === 'B' ? 4 : 0; });
        if (step && a.mvFirst) { mv += step; moved = true; }
        if (a.ifv && dice[0].v === a.ifv.v) { var a0 = a; a = {}; for (var kk in a0) a[kk] = a0[kk]; for (var kv in a0.ifv) a[kv] = a0.ifv[kv]; }      // 'if a [N] was used'
        var isAtk = a.d != null || a.dv || a.perDie || a.perDiff || a.dump;
        if (isAtk && !a.ranged && !a.flatOk && mv < need) return;      // melee: the boss moved, step in first
        if (isAtk) {
          var per = (a.d || 0) + (a.dv ? dice[0].v : 0) + (a.perDie ? a.perDie * dice.length : 0) + (a.perDiff ? a.perDiff * Math.abs(dice[0].v - dice[1].v) : 0) + (R && !a.flat ? (a.r || 0) : 0);
          if (a.dump) per += a.dump * e;      // N per Energy spent
          if (a.rearMul) per += (a.rearMul - 1) * ((a.d || 0) + (R && !a.flat ? a.r || 0 : 0)) * 0.3;      // from the boss's rear (30% of attacks)
          if (a.perHex && a.ranged) per += a.perHex * Math.max(0, Math.min(a.ranged, DIST + (away ? 1 : 0)) - 2);      // per hex past 2
          if (a.perDisc) per += Math.min(a.discCap || 99, Math.floor(a.perDisc * DISC_NOW));      // per die in your discard
          if (a.perColor) per += a.perColor * ((cols & 1) + (cols >> 1 & 1) + (cols >> 2 & 1));      // per colour spent this round
          if (st.called && dice[0].v === st.called.v && !a.flat) per += st.called.n;      // Called Shot
          if (st.markHex && a.ranged && !a.flat) per += Math.max(0, Math.min(a.ranged, DIST + (away ? 1 : 0)) - 2);      // Hunter's Mark
          if (a.still && !moved) per += a.still;
          if (a.movedB && moved) per += a.movedB + (Y ? (a.movedY || 0) : 0);
          if (a.grow && a.chain && st.chainN) per += a.grow * st.chainN;
          per *= (a.times || 1);
          if (!a.flat) {
            per += nx; nx = 0;
            if (a.ranged) { per += nxr; nxr = 0; if (P.perHex && !(P.hexOnce && st.hexUsed)) { per += P.perHex * Math.max(0, Math.min(a.ranged, DIST + (away ? 1 : 0)) - (P.hexFrom || 2)); hexUsed = true; } }
            if (P.hurtHit && st.hurt) { if ((apUsed || 0) < 1) { per += P.hurtHit; apUsed = (apUsed || 0) + 1; } else if (P.hurtAll) per += P.hurtAll; }      // Capstone Mountain's Fury: hurtAll on the later attacks
            if (P.afterMove && moved && (apUsed || 0) < (P.apCount || 1)) { per += P.afterMove + (P.rear || 0) * REAR_SHARE; apUsed = (apUsed || 0) + 1; }      // Capstone Riptide: apCount 2
            if (st.allAtk) per += st.allAtk;      // Capstones Quarry Rage, Provoke: every attack this round
            if (nx2n > 0) { per += st.nx2; nx2n--; }      // Capstone Summit Sight: the next two attacks
            per *= mult;      // triple effect, bonuses included
          }
          dmg += per;
        }
        if (a.selfDmg) dmg -= a.selfDmg * SELF_HP;      // damage you take: half a point each
        if (a.arMix) dmg += ARMIX * (a.arMix + (dice.some(function (x) { return x.c === 'B'; }) ? (a.b || 0) : 0));      // the Armor part of an attack
        if (a.nx) nx += (a.nx + (R ? (a.nxR || 0) : 0)) * mult;
        var called = st.called; if (a.callN) called = { v: dice[0].v, n: a.callN + (R ? (a.callR || 0) : 0) };
        var markHex = st.markHex || !!a.markHex;
        if (a.nxRanged) nxr += a.nxRanged;
        if (a.away) away = true;
        if (step && !a.mvFirst) { mv += step; moved = true; }
        var used2 = used; s.forEach(function (i, j) { if (!(a.refund && j === 0)) used2 |= 1 << i; });      // refund: one die goes back to your hand
        var rep = st.rep; if (a.repFree) { rep = {}; for (var rk in st.rep || {}) rep[rk] = 1; rep[id] = 1; }
        var h2 = h, drawn = st.drawn; if (a.draw && spare.length > drawn) { h2 = h.concat(spare.slice(drawn, drawn + a.draw)); drawn += a.draw; }
        var uses = st.uses.slice(); uses.push(id);
        rec(h2, used2, en - e, { mult: mult > 1 ? 0 : st.mult, cols: cols, called: called, markHex: markHex, free: 0, hurt: st.hurt, dmg: dmg, mv: mv, nx: nx, nxr: nxr, moved: moved, away: away, apUsed: apUsed, allAtk: st.allAtk, nx2: st.nx2, nx2n: nx2n, hexUsed: hexUsed, chain: a.chain ? dice[0].v : st.chain, chainN: a.chain ? (st.chainN || 0) + 1 : st.chainN, uses: uses, drawn: drawn, rep: rep });
      });
    });
  }
  rec(hand, 0, energy + (start.en || 0), { mult: start.mult || 0, free: start.free || 0, hurt: !!hurt, dmg: start.dmg || 0, mv: start.mv || 0, nx: start.nx || 0, nxr: 0, moved: false, away: false, apUsed: 0, allAtk: start.allAtk || 0, nx2: start.nx2 || 0, nx2n: start.nx2 ? 2 : 0, hexUsed: false, chain: null, uses: [], drawn: 0 });
  return best;
}


/* ---------- class drops (2026-12-10): 0-Energy dice tricks and Countdowns used at the start of the turn ----------
   pre: 'split' Slice and Dice (a die becomes two dice that sum to it; a [1] becomes two 1s) · 'adjust' Equilibrium (+-by, the die stays)
   'reroll' Rage (reroll a die, take 1 damage, up to times a round; chosen on the expected value, then rolled) · 'six' Steady Aim
   ([6!] filled this turn, 1 Energy: add a [6] whose action costs no Energy) · 'focus' Divine Focus ([7!] filled this turn,
   1 Energy: next action x3) · 'rally' Rally Cry ([Pair 7], no Energy: an ally gains 1 Energy, worth ALLY_E)          */
var ALLY_E = 0;
function minSums(h, need, maxK) {      // subsets of 1..maxK dice summing to need or more, with no die to spare
  var idx = h.map(function (x, i) { return i; }), out = [];
  for (var k = 1; k <= maxK; k++) subsets(idx, k).forEach(function (sb) { var t = 0; sb.forEach(function (i) { t += h[i].v; }); if (t >= need && sb.every(function (i) { return t - h[i].v < need; })) out.push(sb); });
  return out;
}
function without(h, sb) { return h.filter(function (x, i) { return sb.indexOf(i) < 0; }); }
function mergeStart(a, b) { var o = {}; [a || {}, b || {}].forEach(function (s) { for (var k in s) o[k] = (k === 'mult') ? (s[k] || o[k]) : (o[k] || 0) + s[k]; }); return o; }
function planX(ids, hand, spare, energy, cls, opts, need, hurt, start, rand) {
  var pres = ids.filter(function (id) { return A[id].pre; });
  var best = plan(ids, hand, spare, energy, cls, opts, need, hurt, start);
  if (!pres.length) return best;
  function consider(id, h, en, st, adj) { if (en < 0) return; var b = plan(ids, h, spare, en, cls, opts, need, hurt, mergeStart(start, st)); b.score += adj || 0; if (b.score > best.score + 1e-9) { b.uses = b.uses.concat([id]); best = b; } }
  pres.forEach(function (id) {
    var a = A[id];
    var en0 = energy - (a.en || 0);      // variants: a.en = Energy it costs
    if (a.pre === 'split') hand.forEach(function (d, i) { if (a.minV && d.v < a.minV) return; var v = d.v, ss = v === 1 ? (a.noOne ? [] : [[1, 1]]) : []; for (var x = 1; x <= v / 2; x++) if (!(a.noDoubles && x === v - x)) ss.push([x, v - x]); ss.forEach(function (p) { consider(id, without(hand, [i]).concat([{ v: p[0], c: d.c }, { v: p[1], c: d.c }]), en0); }); });
    if (a.pre === 'adjust') { var dvs = a.upTo ? [-2, -1, 1, 2].filter(function (x) { return Math.abs(x) <= a.by; }) : [-a.by, a.by], hs = [hand];
      for (var tt = 0; tt < (a.times || 1); tt++) { var nh = []; hs.forEach(function (h0) { h0.forEach(function (d, i) { dvs.forEach(function (dv) { var v = d.v + dv; if (v < 1 || v > 6) return; var h2 = h0.slice(); h2[i] = { v: v, c: d.c }; nh.push(h2); }); }); }); hs = hs.concat(nh); }
      hs.slice(1).forEach(function (h2) { consider(id, h2, en0); }); }
    if (a.pre === 'six') minSums(hand, a.need, 2).forEach(function (sb) { consider(id, without(hand, sb).concat([{ v: 6, c: 'RYB'[Math.floor(rand() * 3)], free: true }]), energy - 1); });
    if (a.pre === 'focus') minSums(hand, a.need, 2).forEach(function (sb) { consider(id, without(hand, sb), energy - 1, { mult: a.mult }); });
    if (a.pre === 'rally') COST.pair7(hand, hand.map(function (x, i) { return i; })).forEach(function (sb) { consider(id, without(hand, sb), energy, { dmg: ALLY_E }); });
    if (a.pre === 'reroll') {      // reroll up to a.times dice, one at a time, each chosen on its expected value
      var h = hand, cost = 0;
      for (var t = 0; t < a.times; t++) {
        var cur = plan(ids, h, spare, energy, cls, opts, need, hurt, start).score, pick = -1, gain = SELF_HP * a.self;
        h.forEach(function (d, i) { var ev = 0; for (var v = 1; v <= 6; v++) { var h2 = h.slice(); h2[i] = { v: v, c: d.c }; ev += plan(ids, h2, spare, energy, cls, opts, need, hurt, start).score / 6; } if (ev - cur > gain) { gain = ev - cur; pick = i; } });
        if (pick < 0) break;
        h = h.slice(); h[pick] = { v: 1 + Math.floor(rand() * 6), c: h[pick].c }; cost += SELF_HP * a.self;
      }
      if (cost) { var b = plan(ids, h, spare, energy, cls, opts, need, hurt, start); b.score -= cost; b.uses = b.uses.concat([id]); best = b; }      // the reroll is spent: keep what it rolled
    }
  });
  return best;
}

/* ---------- 5 rounds ---------- */
function fiveRounds(ids, cls, rand, opts) {
  var cd = 0, fires = 0, pool = new Pool(rand), deck = [], total = 0, kept = [], hurt = false, uses = {}, P = (opts.passive === false) ? {} : (PASSIVE[cls] || {});
  for (var r = 0; r < 5; r++) {
    if (!deck.length) { deck = DECK.slice(); for (var i = deck.length - 1; i > 0; i--) { var j = Math.floor(rand() * (i + 1)), t = deck[i]; deck[i] = deck[j]; deck[j] = t; } }
    var energy = deck.pop(), hurt = r > 0 && rand() < TOOK_HIT, extra = (opts.intel || 0) + (P.hurtDraw && hurt ? P.hurtDraw : 0);
    var hadKept = kept.length, hand = kept.concat(pool.draw(HAND + extra)); kept = [];
    var need = rand() < BOSS_MOVED ? 1 : 0, spare = pool.draw(2), AC = opts.active === false ? null : ACTIVE[cls];
    DISC_NOW = pool.discard.length;
    var st0 = {}; if (opts.bonusEn) st0.en = opts.bonusEn; if (P.keptNx && hadKept) st0.nx = P.keptNx;      // Capstone: an attack paid with a held die (as the next attack)
    var best = planX(ids, hand, spare, energy, cls, opts, need, hurt, st0, rand), bestPark = [];
    if (AC) {      // try topping up the Countdown at the start of the turn to fire the active now
      var idx = hand.map(function (x, i) { return i; }), tries = cd >= CD ? [[]] : allSubsets(idx).filter(function (sb) { var t = cd; sb.forEach(function (i) { t += hand[i].v; }); return t >= CD && sb.every(function (i) { var t2 = t - hand[i].v; return t2 < CD; }); });
      var ACs = [AC].concat(AC.alt || []);      // an active with a choice (Summit Sight)
      tries.forEach(function (sb) { ACs.forEach(function (AC) {
        var rest = hand.filter(function (x, i) { return sb.indexOf(i) < 0; }), st = { dmg: (AC.value || 0) - (AC.self || 0) * SELF_HP, mv: AC.mv || 0, nx: AC.nx || 0, en: AC.en || 0, free: AC.free || 0, allAtk: AC.allAtk || 0, nx2: AC.nx2 || 0, mult: AC.mult || 0 };
        var hands = [rest];
        if (AC.reroll) hands = [rest.map(function (x) { return x.v <= 3 ? x : { v: 1 + Math.floor(rand() * 6), c: x.c }; })];      // reroll the high dice (a simple rule, no hindsight)
        if (AC.addDie) hands = [1, 2, 3, 4, 5, 6].map(function (v) { return rest.concat([{ v: v, c: 'W' }]); });
        if (AC.addRand) { var ad = []; for (var q = 0; q < AC.addRand; q++) ad.push({ v: 1 + Math.floor(rand() * 6), c: 'RYB'[Math.floor(rand() * 3)] }); hands = [rest.concat(ad)]; }      // draw dice
        if (opts.bonusEn) st.en += opts.bonusEn; if (P.keptNx && hadKept) st.nx += P.keptNx;
        hands.forEach(function (h2) { var b = planX(ids, h2, spare, energy, cls, opts, need, hurt, st, rand); if (b.score > best.score) { best = b; bestPark = sb; best.fired = true; } });
      }); });
      if (best.fired) { cd = 0; fires++; }
    }
    pool.back(spare.slice(best.drawn));
    total += best.score;
    best.uses.forEach(function (id) { uses[id] = (uses[id] || 0) + 1; });
    var left = []; for (var k = 0; k < best.h.length; k++) if (!(best.used >> k & 1)) left.push(best.h[k]); else pool.discard.push(best.h[k].c);
    if (P.keep && left.length) { left.sort(function (a, b) { return (b.v === 4) - (a.v === 4) || b.v - a.v; }); kept = left.splice(0, P.keep); }      // Mage: keep a 4 (Arcane Blast) or the highest
    if (P.give && left.length) { total += DIE_VALUE == null ? 0 : DIE_VALUE; left.sort(function (a, b) { return b.v - a.v; }); pool.discard.push(left.shift().c); }      // Cleric: the ally gets a die
    if (AC) left.forEach(function (d) { cd += d.v; });      // park every leftover die on the active
    left.forEach(function (d) { pool.discard.push(d.c); });
    if (energy === 3) deck = [];
  }
  return { total: total, uses: uses, fires: fires };
}
function run(ids, cls, opts) {
  opts = opts || {}; var n = opts.n || 4000, rand = rng(opts.seed == null ? 7 : opts.seed), sum = 0, uses = {}, fires = 0;
  for (var i = 0; i < n; i++) { var o = fiveRounds(['strike', 'swift_step'].concat(ids), cls, rand, opts); sum += o.total; fires += o.fires; for (var k in o.uses) uses[k] = (uses[k] || 0) + o.uses[k]; }
  for (var u in uses) uses[u] = uses[u] / n / 5;      // uses per round
  return { score: sum / n, uses: uses, fires: fires / n };
}

/* ---------- defense: average Armor / healing per round with the best die (or dice) of a 4-die hand, up to the hit ---------- */
function guardRun(id, opts) {
  opts = opts || {}; var a = A[id], n = opts.n || 40000, rand = rng(11), pool = new Pool(rand), tot = 0, hit = opts.hit || HIT1;
  for (var k = 0; k < n; k++) {
    if (k % 5 === 0) pool = new Pool(rand);
    var hand = pool.draw(HAND), free = hand.map(function (x, i) { return i; }), bestV = 0;
    COST[a.c](hand, free).forEach(function (s) {
      var Bl = s.some(function (i) { return hand[i].c === 'B'; }), v = 0, a0 = a;
      if (a0.ifv && hand[s[0]].v === a0.ifv.v) { a = {}; for (var k1 in a0) a[k1] = a0[k1]; for (var k2 in a0.ifv) a[k2] = a0.ifv[k2]; }
      if (a.ar) v = Math.min(hit, a.ar + (Bl ? a.b || 0 : 0));
      if (a.arDv) v = Math.min(hit, a.arDv * hand[s[0]].v + (a.arAdd || 0) + (Bl ? a.b || 0 : 0));      // Armor [?]
      if (a.hlPerDiff) v = Math.min(hit, a.hlPerDiff * Math.abs(hand[s[0]].v - hand[s[1]].v) + (Bl ? a.b || 0 : 0));      // heal per point of difference
      if (a.hlHalfDiff) v = Math.min(hit, (a.down ? Math.floor : Math.ceil)(Math.abs(hand[s[0]].v - hand[s[1]].v) / 2) + (Bl ? a.b || 0 : 0));      // heal half the difference, rounded up
      if (a.arHalfDv) v = Math.min(hit, Math.ceil(hand[s[0]].v / 2) + (Bl ? a.b || 0 : 0));      // Armor half [?], rounded up
      if (a.arPerDie) v = Math.min(hit, a.arPerDie * s.length + (Bl ? a.b || 0 : 0));      // Armor per die in the combo (Sequence Ward)
      if (a.halfDmg) v = Math.floor(hit / 2);      // take half damage this round (Last Stand as doubled-then-halved Health)
      if (a.dtimes) v *= a.dtimes;
      if (a.selfDmgDef) v -= a.selfDmgDef;      // you take this much first (Blast Shield)      // Linger defense (x1.8)
      if (a.arPer) v = Math.min(hit, a.arPer * CHARS_NEAR + (Bl ? a.b || 0 : 0));
      if (a.hl) v = Math.min(hit, a.hl + (Bl ? a.b || 0 : 0)) + (a.hlAlly ? Math.min(hit, a.hlAlly + (Bl ? a.b || 0 : 0)) : 0);
      bestV = Math.max(bestV, v); a = a0;
    });
    tot += bestV; pool.discard = pool.discard.concat(hand.map(function (x) { return x.c; }));
  }
  return tot / n;
}

/* ---------- commands ---------- */
function measureDieValue() {      // what one more die is worth to an average starting kit, per round
  var classes = Object.keys(KIT), d = 0;
  classes.forEach(function (c) { d += (run(KIT[c], c, { intel: 1, passive: false, n: 1500 }).score - run(KIT[c], c, { passive: false, n: 1500 }).score) / 5; });
  return d / classes.length;
}
function kitReport(n) {
  if (DIE_VALUE == null) DIE_VALUE = measureDieValue();
  var out = {};
  Object.keys(KIT).filter(function (c) { return !process.env.CLS || process.env.CLS.split(',').indexOf(c) >= 0; }).forEach(function (c) {
    var full = run(KIT[c], c, { n: n }), noP = run(KIT[c], c, { n: n, passive: false }), noA = run(KIT[c], c, { n: n, active: false }), loo = {};
    KIT[c].forEach(function (id) { loo[id] = full.score - run(KIT[c].filter(function (x) { return x !== id; }), c, { n: n }).score; });
    out[c] = { full: full.score, noPassive: noP.score, passive: full.score - noP.score, active: full.score - noA.score, fires: full.fires, loo: loo, uses: full.uses };
  });
  return out;
}
if (require.main === module) {
  var cmd = process.argv[2] || 'kits', N = +(process.env.N || 2000);
  if (cmd === 'kits') {
    var rep = kitReport(N);
    console.log('hand ' + HAND + ' dice, die value ' + DIE_VALUE.toFixed(2) + ' a round\n');
    Object.keys(rep).forEach(function (c) {
      var r = rep[c]; console.log(c.padEnd(10) + ' kit ' + r.full.toFixed(1) + '  (passive +' + r.passive.toFixed(1) + ', active +' + r.active.toFixed(1) + ', fired ' + r.fires.toFixed(1) + 'x in 5 rounds)');
      KIT[c].forEach(function (id) { console.log('    ' + A[id].n.padEnd(15) + ' worth ' + r.loo[id].toFixed(1).padStart(5) + '   used ' + ((r.uses[id] || 0)).toFixed(2) + '/round'); });
    });
  } else if (cmd === 'def') {
    ['iron_shield', 'bracing_roar', 'healing_light', 'twin_prayer'].forEach(function (id) { console.log(A[id].n.padEnd(15) + guardRun(id).toFixed(2) + ' a round'); });
  } else if (cmd === 'curve') {      // check the damage curve: each class's kit (gear + passive, active off: actives are a fixed class feature) at Tiers 3 and 5 against CURVE x its Tier 1 kit
    if (DIE_VALUE == null) DIE_VALUE = 0.55;
    Object.keys(KIT).forEach(function (c) {
      var CO = { n: N, active: false }, k1 = run(kitIds(c, 1), c, CO).score, line = c.padEnd(10) + ' T1 ' + k1.toFixed(1);
      [3, 5].forEach(function (t) { var k = run(kitIds(c, t), c, CO).score; line += '   T' + t + ' ' + k.toFixed(1) + ' (x' + (k / k1).toFixed(2) + ', target x' + CURVE[t] + ')'; });
      console.log(line);
    });
    [[1, 1], [3, 1.25], [5, 1.5]].forEach(function (tm) {
      var hit = HIT1 * tm[1], sh = tm[0] === 1 ? 'iron_shield' : 'iron_shield_t' + tm[0], hl = tm[0] === 1 ? 'healing_light' : 'healing_light_t' + tm[0];
      if (tm[0] > 1) { A[sh] = GEAR[tm[0]].iron_shield; A[hl] = GEAR[tm[0]].healing_light; }
      console.log('Defense T' + tm[0] + ' (hit ' + hit.toFixed(2) + ', target ' + (0.588 * hit).toFixed(2) + ', +15% identity ' + (0.588 * 1.15 * hit).toFixed(2) + '): ' + A[sh].n + ' ' + guardRun(sh, { hit: hit }).toFixed(2) + ', ' + A[hl].n + ' ' + guardRun(hl, { hit: hit }).toFixed(2));
    });
  } else if (cmd === 'diev') { console.log(measureDieValue().toFixed(2)); }
}
module.exports = { ACTIVE: ACTIVE, GEAR: GEAR, CURVE: CURVE, kitIds: kitIds, A: A, KIT: KIT, PASSIVE: PASSIVE, run: run, plan: plan, guardRun: guardRun, kitReport: kitReport, COST: COST, measureDieValue: measureDieValue,
  set: function (k, v) { if (k === 'DIE_VALUE') DIE_VALUE = v; if (k === 'ALLY_E') ALLY_E = v; } };
