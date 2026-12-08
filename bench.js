/* Tales of Sirk balance bench: the damage test and the defense test from rulebook 9.1, run on the actions in data.js.
   Plain functions, no screen. Used by cli.js (Node). Read claude/BALANCE.md for what the numbers mean.

   DAMAGE TEST  One character, 5 rounds, against the Red Knight's deck (it only sets the Energy each round: 2,2,2,2,2,1,1,3;
                the Energy 3 card reshuffles). Each round the character draws Energy + Intellect dice from a pool of
                5 red, 5 yellow, 5 blue, and plays the best possible turn (every order of dice and actions is tried).
                Result = average total damage. A Tier 1 kit scores about 22; each Tier step should add about 6.
   DEFENSE TEST A character with one defensive action, 5 rounds, hit once a round for 4.1 + 1.2 per Tier step.
                Each round it uses the action once with its best die. Result = damage taken. The Tier 1 Iron Shield
                takes 11.91 at 0 steps; an action is on target if it takes about that at (its Tier - 1) steps. */
(function (root) {
'use strict';
var S = root.SIRK, A = S.actions;
var DECK = [2, 2, 2, 2, 2, 1, 1, 3];          // Red Knight Energies; 3 = the reshuffle card
var MOVE_VALUE = 1.17, MOVE_CAP = 2;          // 1 hex of movement is worth 1.17 damage, up to 2 hexes a round
var RANGED = 0.9, TARGET_T1 = 22, STEP = 6, DEF_TARGET = 11.91, HIT0 = 4.1, HIT_STEP = 1.2;

/* The two starting attacks of each class at each Tier (the "kit" every damage test starts from). */
var KITS = {
  1: { Rogue: ['iron_dagger', 'iron_shiv'], Warrior: ['iron_sword'], Archer: ['oak_bow', 'quick_shot'], Mage: ['oak_staff', 'arcane_blast'], Cleric: ['old_tome'], Barbarian: ['iron_maul', 'bash'] },
  2: { Rogue: ['steel_dagger', 'steel_shiv'], Warrior: ['steel_sword'], Archer: ['willow_bow', 'quick_shot_1'], Mage: ['willow_staff', 'arcane_blast_1'], Cleric: ['bound_tome'], Barbarian: ['steel_maul', 'bash_1'] },
  3: { Rogue: ['mithril_dagger', 'mithril_shiv'], Warrior: ['mithril_sword'], Archer: ['yew_bow', 'quick_shot_2'], Mage: ['yew_staff', 'arcane_blast_2'], Cleric: ['gilded_tome'], Barbarian: ['mithril_maul', 'bash_2'] },
  4: { Rogue: ['adamant_dagger', 'adamant_shiv'], Warrior: ['adamant_sword'], Archer: ['ironwood_bow', 'quick_shot_3'], Mage: ['ironwood_staff', 'arcane_blast_3'], Cleric: ['runed_tome'], Barbarian: ['adamant_maul', 'bash_3'] },
  5: { Rogue: ['starmetal_dagger', 'starmetal_shiv'], Warrior: ['starmetal_sword'], Archer: ['elderwood_bow', 'quick_shot_4'], Mage: ['elderwood_staff', 'arcane_blast_4'], Cleric: ['ancient_tome'], Barbarian: ['starmetal_maul', 'bash_4'] }
};
/* A full loadout for the bot at each Tier: the kit above plus the class's defense or utility, shoes and fourth Skill. */
var EXTRA = {
  1: { Rogue: ['dashing_shoes', 'slice_and_dice'], Warrior: ['iron_shield', 'dashing_shoes', 'taunt'], Archer: ['dashing_shoes', 'steady_aim'], Mage: ['dashing_shoes', 'equilibrium'], Cleric: ['healing_light', 'dashing_shoes', 'divine_focus'], Barbarian: ['dashing_shoes', 'rage'] },
  2: { Rogue: ['swift_boots', 'slice_and_dice'], Warrior: ['steel_shield', 'swift_boots', 'taunt'], Archer: ['swift_boots', 'steady_aim'], Mage: ['swift_boots', 'equilibrium'], Cleric: ['healing_light_1', 'swift_boots', 'divine_focus'], Barbarian: ['swift_boots', 'rage'] },
  3: { Rogue: ['fleet_boots', 'slice_and_dice'], Warrior: ['mithril_shield', 'fleet_boots', 'taunt'], Archer: ['fleet_boots', 'steady_aim'], Mage: ['fleet_boots', 'equilibrium'], Cleric: ['healing_light_2', 'fleet_boots', 'divine_focus'], Barbarian: ['fleet_boots', 'rage'] },
  /* Tier 4: every character brings one defensive action (rulebook Open Question 8). The Warrior and Cleric have theirs; the others bring
     Juggernaut Plate ([Odd], 9(+B) Armor, a Tier 4.5 drop from a Tier 3 boss) until a class-by-class choice is made. */
  4: { Rogue: ['fleet_boots', 'slice_and_dice', 'juggernaut_plate'], Warrior: ['adamant_shield', 'fleet_boots', 'taunt'], Archer: ['fleet_boots', 'steady_aim', 'juggernaut_plate'], Mage: ['fleet_boots', 'equilibrium', 'juggernaut_plate'], Cleric: ['healing_light_3', 'fleet_boots', 'divine_focus'], Barbarian: ['fleet_boots', 'rage', 'juggernaut_plate'] },
  /* Tier 5: the Warrior and Cleric bring their own Tier 5 Shield and Healing Light; the others bring Blast Shield ([3+], 5(+9B), a Tier 5.5
     Powder Baron drop) as the stand-in (2026-11-19). With the Tier 5 fourth Skills (2026-11-20). */
  5: { Rogue: ['fleet_boots', 'slice_and_dice_nice', 'blast_shield'], Warrior: ['starmetal_shield', 'fleet_boots', 'booming_taunt'], Archer: ['fleet_boots', 'steadier_aim', 'blast_shield'], Mage: ['fleet_boots', 'balance', 'blast_shield'], Cleric: ['healing_light_4', 'fleet_boots', 'divine_fervor'], Barbarian: ['fleet_boots', 'rage_moar', 'blast_shield'] }
};
function loadout(cls, tier) { return KITS[tier][cls].concat(EXTRA[tier][cls]); }

var MISS_ASSUME = 18, HEX_ASSUME = 3, ALLY_ASSUME = 0.5, BEHIND_ASSUME = 0.4, ARMOR_ASSUME = 12;      // BEHIND: share of hits from directly behind (Move before); ARMOR: Armor held when Shield Slam is used (both checked in bot fights)      // ALLY_ASSUME: share of attacks made next to an ally (Tide Leviathan Archer Capstone; checked in bot fights)      // Capstones (2026-11-21): missing Health and range assumed in the damage test; checked in bot fights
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
function costOk(a, v) {
  var k = a.c; if (k === 'any') return true; if (k === 'even') return v % 2 === 0; if (k === 'odd') return v % 2 === 1;
  if (k[0] === 'eq') return v === k[1]; if (k[0] === 'lte') return v <= k[1]; if (k[0] === 'gte') return v >= k[1];
  return false;
}
function fxOf(a, v) { var fx = {}, k; for (k in a.fx) fx[k] = a.fx[k]; if (fx.ifv && v === fx.ifv.v) for (k in fx.ifv) fx[k] = fx.ifv[k]; return fx; }
function isCd(a) { return a.c && a.c[0] === 'cd'; }

/* Best turn with this hand: tries every order of dice and actions, including parking dice on Countdowns (free) and
   resolving a full Countdown (costs its Energy). pip = how much the planner values each point parked on a Countdown.
   Returns { score, dmg, mv, pr (Countdown values after the turn), parkedCols, resolved }. */
function trinketMods(ids) {             // passive effects of equipped Trinkets that the damage test counts
  var T = { six: 0, chainB: 0, mom: 0, anchor: 0, hg: 0, hgAll: 0, allB: 0 };
  ids.forEach(function (id) { var fx = A[id] && A[id].fx; if (!fx || A[id].type !== 'Trinket') return; T.six += fx.six || 0; T.chainB += fx.chainB || 0; T.mom += fx.mom || 0; T.anchor += fx.anchor || 0; T.hg += fx.hg || 0; T.allB += fx.allB || 0; T.hgAll += fx.hgAll || 0; });
  return T;
}
function plan(ids, hand0, energy, power, moveOn, pr0, pip, heldC) {
  heldC = heldC || {};
  var T = trinketMods(ids), MU = false;         // Tier 6 Lane Trinkets (2026-11-22): six, chainB, mom, anchor, hg
  var plain = ids.filter(function (id) { return A[id].c && !isCd(A[id]); }), cds = ids.filter(function (id) { return isCd(A[id]); }), stores = ids.filter(function (id) { return A[id].store; }), best = null;
  var fuse = ids.reduce(function (t, id) { return t + ((A[id].fx && A[id].fx.fuse) || 0); }, 0);       // Short Fuse: Countdowns need less
  function rec(hand, used, en, next, mv, chain, ramp, dmg, pr, parked, resolved, mult, st) {
    var prog = 0; cds.forEach(function (id) { prog += (pr[id] - pr0[id]) * pip; });
    var score = dmg + (moveOn ? MOVE_VALUE * Math.min(mv, MOVE_CAP) : 0) + prog;
    if (!best || score > best.score) best = { score: score, dmg: dmg, mv: mv, pr: pr, parked: parked, resolved: resolved };
    cds.forEach(function (id) {                                   // resolve a full Countdown
      var a = A[id], e = a.e == null ? 1 : a.e, fx = a.fx; if (pr[id] < Math.max(1, a.c[1] - fuse) || e > en) return;
      var p2 = {}, k; for (k in pr) p2[k] = pr[k]; p2[id] = 0;
      var hits = 1; if (fx.colorHits) { var cs = {}; (heldC[id] || []).forEach(function (x) { cs[x] = 1; }); parked.forEach(function (p) { if (p.id === id) cs[p.c] = 1; }); hits = Math.max(1, Object.keys(cs).length); }      // Colorcast: a hit per color
      var inHand = 0; for (var hb = 0; hb < hand.length; hb++) if (!(used >> hb & 1)) inHand++;
      var base0 = fx.perHand ? (fx.d || 0) + fx.perHand * inHand : fx.d;      // Capstone: damage per die still in hand when it resolves
      var got = fx.d != null ? (base0 * hits + next) * (fx.linger ? 1.8 : 1) * mult : 0, h2 = hand;
      if (fx.sp === 'add6' || fx.sp === 'add6free') h2 = hand.concat([{ v: 6, c: 'R' }]);
      rec(h2, used, en - e + (fx.sp === 'add6free' ? 1 : 0), fx.d != null ? 0 : next, mv, chain, ramp, dmg + got, p2, parked, resolved.concat([id]), fx.sp === 'double' ? 2 : fx.sp === 'triple' ? 3 : (fx.d != null ? 1 : mult), st);      // Steadier Aim: its [6] spends no Energy (counted as 1 Energy back)
    });
    for (var i = 0; i < hand.length; i++) {
      if (used >> i & 1) continue;
      var d = hand[i];
      for (var c = 0; c < cds.length; c++) {                       // park this die on a Countdown
        var p3 = {}, k3; for (k3 in pr) p3[k3] = pr[k3]; p3[cds[c]] += d.v + (T.hg && !parked.length ? T.hg : 0) + (T.hgAll || 0);      // Hourglass: the first die parked each round counts more
        rec(hand, used | 1 << i, en, next, mv, chain, ramp, dmg, p3, parked.concat([{ id: cds[c], c: d.c }]), resolved, mult, st);
      }
      for (var sc = 0; sc < stores.length; sc++) {                 // Store: once per round, park this die on a Store action (no Energy); multi-Store Capstones take any number
        if (st && !(A[stores[sc]].multi && st.id === stores[sc])) continue;
        rec(hand, used | 1 << i, en, next, mv, chain, ramp, dmg, pr, parked, resolved, mult, { id: stores[sc], v: (st ? st.v : 0) + d.v });
      }
      for (var k = 0; k < plain.length; k++) {
        var id = plain[k], a = A[id], e = a.e == null ? 1 : a.e, mask = 1 << i;
        if (e > en) continue;
        if (a.c === 'doubles') {
          var j = -1; for (var x = i + 1; x < hand.length; x++) if (!(used >> x & 1) && hand[x].v === d.v) { j = x; break; }
          if (j < 0) continue; mask |= 1 << j;
        } else if (a.store ? d.v + (st && st.id === id ? st.v : 0) < a.c[1] : !costOk(a, d.v)) continue;       // Store actions: the cost die plus the stored die
        var fx = fxOf(a, d.v);
        if (fx.chain && chain[id] != null && chain[id] !== d.v) continue;
        var R = d.c === 'R', Y = d.c === 'Y', Bl = d.c === 'B', got = 0, nx = next, r2 = ramp, m2 = mult;
        if (fx.d != null || fx.dv) {
          var per = (fx.d || 0) + (fx.dv ? d.v : 0) + (R && !fx.flat ? (fx.r || 0) : 0) + (fx.flat ? 0 : power);
          if (fx.still && mv === 0) per += fx.still;
          if (!fx.flat) per += (Y ? (fx.yd || 0) : 0) + (Bl ? (fx.bd || 0) : 0);      // yellow / blue damage bonuses
          if (fx.ally) per += fx.ally * ALLY_ASSUME;
          if (fx.armDmg) per += fx.armDmg * ARMOR_ASSUME;                     // Shield Slam: Armor assumed (spending it is not counted)
          if (fx.behind) per *= 1 + BEHIND_ASSUME * (fx.behind - 1);           // Move before: doubled from directly behind, assumed share                            // +N next to an ally, assumed
          if (fx.low) per += fx.low / 3;
          if (fx.miss) per += fx.miss * MISS_ASSUME;                          // Capstone: missing Health, assumed (measured in bot fights)
          if (fx.hexStill && mv === 0) per += fx.hexStill * HEX_ASSUME;        // Capstone: hexes to the target, assumed
          if (fx.rear) per += fx.rear / 2; if (fx.flank) per += fx.flank / 2;   // +N from the boss's rear or flank: counted at half                                      // +N at half Health or lower: counted at a third (rulebook 9.1)
          if (fx.moved && mv > 0) per += fx.moved[0] + (Y ? fx.moved[1] : 0);
          if (!fx.flat) { if (T.six && d.v === 6) per += T.six; if (T.chainB && fx.chain && chain[id] != null) per += T.chainB; if (T.anchor && mv === 0) per += T.anchor; if (T.allB) per += T.allB; }      // Strike ignores bonuses; allB: calibration probe only
          var momNow = !fx.flat && T.mom && mv > 0 && !MU; if (momNow) per += T.mom;
          if (fx.ramp) { per += ramp[id] || 0; r2 = {}; for (var q in ramp) r2[q] = ramp[q]; r2[id] = (ramp[id] || 0) + 1; }
          got = (per * (fx.times || 1) + next + (fx.stay || 0)) * mult; nx = 0; m2 = 1;
          if (fx.linger) got *= 1.8;                                          // the repeat next round, less the one lost in round 5
        }
        if (fx.nx) nx += fx.nx[0] + (R ? fx.nx[1] : 0) + (Y ? fx.nx[2] : 0);
        if (fx.peg) nx += fx.peg[0] + (Y ? fx.peg[1] : 0);      // Pegasian Shoes: counted as a next-attack bonus (its Armor, heal and move parts aren't)
        var step = (fx.mv || 0) + (fx.mvv ? d.v : 0); if (step && !fx.flat && Y) step += fx.y || 0; if (fx.omniY && Y) step += fx.omniY;
        var ch = chain; if (fx.chain) { ch = {}; for (var cc in chain) ch[cc] = chain[cc]; ch[id] = d.v; }
        var muS = MU; if ((fx.d != null || fx.dv) && typeof momNow !== 'undefined' && momNow) MU = true;
        var dumpSets = [0];                                                 // Dumping red: also try adding the k lowest spare red dice (each +r)
        if (fx.dumpR) { var reds = []; for (var z = 0; z < hand.length; z++) if (z !== i && !(used >> z & 1) && !(mask >> z & 1) && hand[z].c === 'R') reds.push(z); reds.sort(function (p, q) { return hand[p].v - hand[q].v; }); var bits = 0; reds.forEach(function (z) { bits |= 1 << z; dumpSets.push(bits); }); }
        dumpSets.forEach(function (bits, kd) {
          var extra = kd * (fx.r || 0) * mult;
          rec(hand, used | mask | bits, en - ((fx.refund1 && d.v === 1) || (fx.refundB && d.c === 'B') ? 0 : e), nx, mv + step, ch, r2, dmg + got + extra - (fx.self || 0), pr, parked, resolved, m2, st);
        });
        MU = muS; momNow = false;
      }
    }
  }
  rec(hand0, 0, energy, 0, 0, {}, {}, 0, pr0, [], [], 1, null);
  return best;
}

/* One 5-round run. opts: intel, power, move (count movement as value), pip. */
function fiveRounds(ids, rand, opts) {
  var pool = new Pool(rand), deck = [], total = 0, pr = {}, held = {};
  ids.forEach(function (id) { if (isCd(A[id])) { pr[id] = 0; held[id] = []; } });
  for (var r = 0; r < 5; r++) {
    if (!deck.length) { deck = DECK.slice(); for (var i = deck.length - 1; i > 0; i--) { var j = Math.floor(rand() * (i + 1)), t = deck[i]; deck[i] = deck[j]; deck[j] = t; } }
    var energy = deck.pop(), hand = pool.draw(energy + (opts.intel || 0));
    var pipv = opts.pip == null ? 0.6 : opts.pip, best = plan(ids, hand, energy, opts.power || 0, opts.move, pr, pipv, held);
    var usedSet = false, setCost = ids.reduce(function (m, id) { return Math.max(m, (A[id].fx && A[id].fx.setCost) || 0); }, 0);      /* Weighted Die: Health paid per use, 1 Health = 1 damage (Titan Amulet: +15 Health = 2.5 Trinket steps = 15) */
    if (ids.some(function (id) { return A[id].fx && (A[id].fx.setAny || A[id].fx.nudge); }) && hand.length) {      // Weighted Die (Tier 6 idea): once per round set a die to any value
      for (var si = 0; si < hand.length; si++) for (var sv = 1; sv <= 6; sv++) { var sa = ids.reduce(function (m, id) { return Math.max(m, (A[id].fx && (A[id].fx.setAny || A[id].fx.nudge)) || 0); }, 0); if (hand[si].v === sv || (sa !== true && sa < 6 && Math.abs(sv - hand[si].v) > sa)) continue;      /* setAny: true = any value, N = up or down by at most N */ var h3 = hand.map(function (x, xi) { return xi === si ? { v: sv, c: x.c } : x; }), b3 = plan(ids, h3, energy, opts.power || 0, opts.move, pr, pipv, held); if (b3.score > best.score + setCost) { best = b3; usedSet = true; } }
    }
    total += best.dmg + (opts.move ? MOVE_VALUE * Math.min(best.mv, MOVE_CAP) : 0);
    if (usedSet) total -= setCost;
    best.resolved.forEach(function (id) { held[id].forEach(function (c) { pool.discard.push(c); }); held[id] = []; });
    var parkedCount = {}; best.parked.forEach(function (p) { if (best.resolved.indexOf(p.id) < 0 || best.pr[p.id] > 0) held[p.id].push(p.c); else pool.discard.push(p.c); parkedCount[p.c] = (parkedCount[p.c] || 0) + 1; });
    hand.forEach(function (d) { if (parkedCount[d.c]) parkedCount[d.c]--; else pool.discard.push(d.c); });      // every die not parked is discarded
    pr = best.pr;
    if (energy === 3) deck = [];
  }
  return total;
}
function dmg5(ids, opts) {
  opts = opts || {};
  function run(pip) { var n = opts.n || 3000, rand = rng(opts.seed == null ? 3 : opts.seed), sum = 0, o = { intel: opts.intel, power: opts.power, move: opts.move, pip: pip }; for (var i = 0; i < n; i++) sum += fiveRounds(ids, rand, o); return sum / n; }
  if (!ids.some(function (id) { return isCd(A[id]); })) return run(0);
  return Math.max(run(0.3), run(0.7));          // Countdowns: two planning styles, keep the better
}
function usesMove(id) { var fx = A[id].fx; return !!(fx.mv || fx.mvv || fx.moved || fx.omniY || fx.mom || fx.anchor); }

/* Damage test for one action: how much it adds to a class's kit, against the target for its Tier. */
function damageTest(id, cls, opts) {
  opts = opts || {}; var a = A[id], kt = opts.kit || 1, move = opts.move != null ? opts.move : usesMove(id);
  var intel = opts.intel != null ? opts.intel : ((isCd(a) || a.c === 'doubles' || a.store) ? 1 : 0);       // Countdowns, Doubles and Store are tuned at Intellect 1
  var line = -1, t2; for (t2 = 1; t2 <= 5; t2++) if (KITS[t2][cls] && KITS[t2][cls].indexOf(id) >= 0) line = KITS[t2][cls].indexOf(id);
  var own = KITS[kt][cls].slice(), swapped = own.slice(); if (line >= 0) swapped[line] = id; else swapped.push(id);     // General Gear replaces its own line; anything else is added
  var tail = move ? ['swift_step', 'dashing_shoes'] : [], cdn = isCd(a) && (opts.n || 3000) > 600 ? 600 : opts.n;        // Countdown planning is slow: 600 runs
  var o = { n: cdn, seed: opts.seed, intel: intel, move: move, power: 0 };
  var base = dmg5(['strike'].concat(own, tail), o), withIt = dmg5(['strike'].concat(swapped, tail), o), target = (a.tier - kt) * STEP * (a.rg && a.rg[0] >= 2 ? RANGED : 1);      // ranged attacks (minimum Range 2+) tune to 90% (decided 2026-11-19)
  return { action: a.n, id: id, cls: cls, tier: a.tier, kitTier: kt, intel: intel, move: move, swap: line >= 0, base: base, with: withIt, gain: withIt - base, target: target,
           steps: (withIt - base) / STEP, verdict: verdict(withIt - base, target, 2.5) };
}
function verdict(got, target, tol) { return got > target + tol ? 'ABOVE target' : got < target - tol ? 'BELOW target' : 'on target'; }

/* Defense test. guard(d, discard) = Armor or healing the action gives with die d. */
function guardOf(id) {
  var a = A[id];
  return function (d, discard) {
    if (a.c === 'doubles' || isCd(a) || !costOk(a, d.v)) return 0;
    var fx = fxOf(a, d.v), B = d.c === 'B', g = 0;
    if (fx.ar) { g = fx.ar + (B ? (fx.b || 0) : 0); if (fx.arDiscard && discard >= fx.arDiscard[0]) g += fx.arDiscard[1]; if (fx.arPerDiscard) g += Math.min(fx.arPerDiscard[1], Math.floor(fx.arPerDiscard[0] * discard)); }
    if (fx.aar) g = fx.aar + (B ? (fx.b || 0) : 0);
    if (fx.hl) g = Math.max(g, fx.hl + (fx.hlv ? d.v : 0) + (B ? (fx.b || 0) : 0) + (fx.hlDisc ? fx.hlDisc * Math.min(fx.hlDiscN || 99, discard) : 0));
    return g;
  };
}
function taken(guard, steps, passive, opts) {
  opts = opts || {}; passive = passive || {};
  var n = opts.n || 20000, rand = rng(opts.seed == null ? 5 : opts.seed), hit = HIT0 + HIT_STEP * steps, tot = 0;
  for (var k = 0; k < n; k++) {
    var pool = new Pool(rand), deck = [];
    for (var r = 0; r < 5; r++) {
      if (!deck.length) { deck = DECK.slice(); for (var i = deck.length - 1; i > 0; i--) { var j = Math.floor(rand() * (i + 1)), t = deck[i]; deck[i] = deck[j]; deck[j] = t; } }
      var energy = deck.pop(), hand = pool.draw(energy), best = 0;
      hand.forEach(function (d) { best = Math.max(best, guard(d, pool.discard.length)); });
      tot += Math.max(0, hit - best - (passive.armor || 0) - (passive.perDisc ? Math.min(passive.perDisc[1], Math.floor(pool.discard.length / passive.perDisc[0])) : 0));
      hand.forEach(function (d) { pool.discard.push(d.c); });
      if (energy === 3) deck = [];
    }
  }
  return Math.max(0, tot / n - (passive.hp || 0));
}
function defenseTest(id, opts) {
  var a = A[id], eq = a.fx.eq, passive = a.type === 'Trinket' ? { armor: eq && eq.armor, hp: eq && eq.hp } : {}, guard = a.type === 'Trinket' ? guardOf('iron_shield') : guardOf(id);
  var steps = a.type === 'Trinket' ? 1 + 0.5 * (a.tier - 2) : a.tier - 1;      // Trinkets are priced at a premium: Tier 2 = 1 step, +0.5 per Tier
  var t = taken(guard, steps, passive, opts), lo = 0, hi = 8;
  for (var i = 0; i < 20; i++) { var mid = (lo + hi) / 2; if (taken(guard, mid, passive, { n: 4000, seed: 5 }) > DEF_TARGET) hi = mid; else lo = mid; }
  return { action: a.n, id: id, tier: a.tier, steps: steps, taken: t, target: DEF_TARGET, worthSteps: (lo + hi) / 2,
           verdict: t < DEF_TARGET - 0.8 ? 'ABOVE target (too strong)' : t > DEF_TARGET + 0.8 ? 'BELOW target (too weak)' : 'on target' };
}
function kitTable(opts) {
  var out = {};
  [1, 2, 3, 4, 5].forEach(function (t) { out[t] = {}; Object.keys(KITS[t]).forEach(function (c) { out[t][c] = dmg5(['strike'].concat(KITS[t][c]), opts); }); });
  return out;
}
/* VARIED-HIT DEFENSE TEST (def2, 2026-11-19). Same 5 rounds and Red Knight Energies as the defense test, but each card
   also sets how hard it hits, like a Tier 4 boss deck: the 3-Energy card and two 2-Energy cards are tank-busters (2x and
   1.5x the hit), the other three 2-Energy cards 0.7x, the 1-Energy cards 0.45x (average 1x). So Armor above the small
   hits isn't wasted on the big ones. Healing also restores Health lost in earlier rounds (banked; claude/sim/healbank.js).
   The target is the Tier 1 Iron Shield's own result at 0 steps in this test, so both tests agree at Tier 1. */
var DECK2 = [[3, 2.0], [2, 1.5], [2, 1.5], [2, 0.7], [2, 0.7], [2, 0.7], [1, 0.45], [1, 0.45]];
function partsOf(id) {
  var a = A[id];
  return function (d, discard) {
    if (a.c === 'doubles' || isCd(a) || !costOk(a, d.v)) return { ar: 0, hl: 0 };
    var fx = fxOf(a, d.v), Bl = d.c === 'B', ar = 0, hl = 0;
    if (fx.ar) { ar = fx.ar + (Bl ? (fx.b || 0) : 0); if (fx.arDiscard && discard >= fx.arDiscard[0]) ar += fx.arDiscard[1]; if (fx.arPerDiscard) ar += Math.min(fx.arPerDiscard[1], Math.floor(fx.arPerDiscard[0] * discard)); }
    if (fx.aar) ar = fx.aar + (Bl ? (fx.b || 0) : 0);
    if (fx.hl) hl = fx.hl + (fx.hlv ? d.v : 0) + (Bl ? (fx.b || 0) : 0) + (fx.hlDisc ? fx.hlDisc * Math.min(fx.hlDiscN || 99, discard) : 0);      // Die discard: heal per die in the discard
    return { ar: ar, hl: hl };
  };
}
function taken2(parts, steps, passive, opts) {
  opts = opts || {}; passive = passive || {};
  var n = opts.n || 20000, rand = rng(opts.seed == null ? 5 : opts.seed), hit = HIT0 + HIT_STEP * steps, tot = 0;
  for (var k = 0; k < n; k++) {
    var pool = new Pool(rand), deck = [], lost = 0;
    for (var r = 0; r < 5; r++) {
      if (!deck.length) { deck = DECK2.slice(); for (var i = deck.length - 1; i > 0; i--) { var j = Math.floor(rand() * (i + 1)), t = deck[i]; deck[i] = deck[j]; deck[j] = t; } }
      var card = deck.pop(), hand = pool.draw(card[0]), h = hit * card[1];
      var bestLoss = Math.max(0, h - (passive.armor || 0)), cand = lost + bestLoss;
      hand.forEach(function (d) { var p = parts(d, pool.discard.length), c = Math.max(0, lost + Math.max(0, h - p.ar - (passive.armor || 0)) - p.hl); if (c < cand) cand = c; });
      lost = cand;
      hand.forEach(function (d) { pool.discard.push(d.c); });
      if (card[0] === 3) deck = [];
    }
    tot += lost;
  }
  return Math.max(0, tot / n - (passive.hp || 0));
}
var DEF2_TARGET = null;
function defenseTest2(id, opts) {
  if (DEF2_TARGET == null) DEF2_TARGET = taken2(partsOf('iron_shield'), 0, {}, { n: 40000, seed: 5 });
  var a = A[id], eq = a.fx.eq, isT = a.type === 'Trinket', passive = isT ? { armor: eq && eq.armor, hp: eq && eq.hp } : {}, parts = isT ? partsOf('iron_shield') : partsOf(id);
  var steps = isT ? 1 + 0.5 * (a.tier - 2) : a.tier - 1;
  var t = taken2(parts, steps, passive, opts), lo = 0, hi = 9;
  for (var i = 0; i < 20; i++) { var mid = (lo + hi) / 2; if (taken2(parts, mid, passive, { n: 4000, seed: 5 }) > DEF2_TARGET) hi = mid; else lo = mid; }
  var slack = DEF2_TARGET * 0.8 / DEF_TARGET;          // same tolerance as the defense test, scaled to this test's target
  return { action: a.n, id: id, tier: a.tier, steps: steps, taken: t, target: DEF2_TARGET, worthSteps: (lo + hi) / 2,
           verdict: t < DEF2_TARGET - slack ? 'ABOVE target (too strong)' : t > DEF2_TARGET + slack ? 'BELOW target (too weak)' : 'on target' };
}
root.SIRKBENCH = { taken: taken, taken2: taken2, guardOf: guardOf, partsOf: partsOf, KITS: KITS, loadout: loadout, dmg5: dmg5, damageTest: damageTest, defenseTest: defenseTest, defenseTest2: defenseTest2, kitTable: kitTable, rng: rng, TARGET_T1: TARGET_T1, STEP: STEP, DEF_TARGET: DEF_TARGET };
})(typeof window !== 'undefined' ? window : globalThis);
