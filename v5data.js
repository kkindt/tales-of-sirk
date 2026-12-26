/* Tales of Sirk v5.0 data patch (branch v5, 2026-12-06). Loaded after data.js and bench.js, before app.js.
   Source: Rulebook v5.0 (Claude Doc ff002201, rev 31) and the v5.0 Vision doc. Everything here overrides v4.7 data.
   - S.v5 turns on the v5 rules in app.js / ui.js: 4 dice + Intellect a round, combo costs, 0-Energy actions once per round,
     no Power, Speed or backgrounds (each class has its own passive and a free [12!] active), the Smith (+1 colour pip).
   - New cost kinds: 'pair7' 'evenpair' 'straight2' 'straight3' 'diff3' 'triples' (and 'doubles' as before).
   - New fx: perDiff (damage per point of Dice Difference) · chainUp (Chain repeats need a die one higher) ·
     nxRng (next ranged attack +N) · drg (Range checked after a move-first) · sp 'roar' 'twinprayer' 'give' 'draw1'.
   - Boss card fields: leapReveal ('furthest' | 'lowest': a target-hex token on that character's hex on reveal) ·
     op ['leap', dmg, splash] (the boss leaps onto the token) · dmg target 'adjFront' (adjacent and in his front). */
(function () {
  var S = window.SIRK, A = S.actions;
  S.v5 = true;
  S.rules = 'Rulebook v5.0, rev 531';
  S.stage = 'v5: every boss from Tier 0 to the Wee Wizard';
  S.hand = 4;                      /* 4 dice + Intellect every round (4) */
  S.activeNeed = 12;               /* class actives: free [12!] Countdowns (proposed) */

  function act(id, o) { A[id] = o; }
  function patch(id, o) { var a = A[id]; for (var k in o) a[k] = o[k]; }

  /* ---------- starting kits: three base actions + a Tier 1 combo piece (decided 2026-12-05) ---------- */
  S.classes = {
    Rogue:     { start: ['iron_dagger', 'iron_shiv', 'dashing_shoes', 'twin_fangs'] },
    Warrior:   { start: ['iron_sword', 'iron_shield', 'dashing_shoes', 'bracing_roar'] },
    Archer:    { start: ['oak_bow', 'quick_shot', 'dashing_shoes', 'disengage'] },
    Mage:      { start: ['oak_staff', 'arcane_blast', 'dashing_shoes', 'prism_shard'] },
    Cleric:    { start: ['old_tome', 'healing_light', 'dashing_shoes', 'holy_burst'] },
    Barbarian: { start: ['iron_maul', 'bash', 'dashing_shoes', 'wild_swing'] }
  };

  /* ---------- the class passive and active live where the background did (keyed by class) ---------- */
  S.backgrounds = {
    Rogue:     { n: 'Shadow Dance', passive: "After you move, your first attack this round deals +1 damage, +1 more from the boss's rear.", active: 'Reroll any number of dice in your hand. Your next action this round, or the next one of an ally within 3, costs 0 Energy.', sp: 'v5_shadow' },
    Warrior:   { n: 'Challenge', passive: 'Armor you gain also covers one adjacent ally.', active: "Choose which character this round's single-target boss ability targets, and gain 3 Armor this round.", sp: 'v5_challenge' },
    Archer:    { n: "Hunter's Dash", passive: 'Your ranged attacks deal +1 damage per hex past 3 between you and the target.', active: 'Move up to 3. Then your next attack this round, or the next one of an ally within 3, deals +2 damage.', sp: 'v5_hunt' },
    Mage:      { n: 'Overcharge', passive: 'Keep up to 2 unspent dice for next round (mark them with Hold a Die).', active: 'You or an ally within 3 gains 1 Energy this round.', sp: 'v5_over' },
    Cleric:    { n: 'Sanctify', passive: 'Once per round, give an ally one of the dice in your hand (Give a Die, 0 Energy).', active: 'Heal yourself and each ally within 2 for 4; healing past full Health becomes Armor this round.', sp: 'v5_sanct' },
    Barbarian: { n: 'Blood Rage', passive: 'If you took damage last round, your first attack this round deals +1 damage.', active: 'Take 2 damage. Your next attack this round, or the next one of an ally within 3, deals +3 damage.', sp: 'v5_blood' }
  };

  S.v5aid = !(typeof process !== 'undefined' && process.env && process.env.AID === '0');      // Class Actives can go to an ally within 3 (user 2026-12-25; AID=0 in the Node tools = the old self-only rule)

  /* ---------- Tier 1 base actions (v5 numbers) ---------- */
  patch('iron_sword', { c: ['lte', 5], t: 'Deal [?](+R) damage.' });
  patch('quick_shot', { t: 'Deal 2 damage.', fx: { d: 2 } });
  patch('oak_staff', { t: 'Deal 2(+2R) damage. Chain, climbing: each repeat needs a die one higher than the last.', fx: { d: 2, r: 2, chain: true, chainUp: true } });
  patch('bash', { c: 'even', e: 2, t: 'Deal 6(+2R) damage. Costs 2 Energy.', fx: { d: 6, r: 2 } });
  patch('iron_shiv', { t: 'Deal 1 damage. Next attack this round deals +3(+R).' });

  /* ---------- Tier 1 combo pieces ---------- */
  act('twin_fangs',   { n: 'Twin Fangs', type: 'Skill', cls: 'Rogue', tier: 1, c: 'doubles', t: 'Move up to 2, then deal 1(+R) damage to an enemy next to you.', fx: { mv: 2, mvFirst: true, d: 1, r: 1, drg: [1, 1] } });
  act('bracing_roar', { n: 'Bracing Roar', type: 'Skill', cls: 'Warrior', tier: 1, c: 'pair7', t: 'Gain 2 Armor this round for each character within 2, you and the boss included (up to 4 characters), +B.', fx: { sp: 'roar', arPer: 2, nCap: 4, b: 1 } });
  act('disengage',    { n: 'Disengage', type: 'Skill', cls: 'Archer', tier: 1, c: 'even', t: 'Move up to 3, ending further from the boss. Your next ranged attack this round deals +2 damage.', fx: { mv: 3, nxRng: 2 } });
  act('prism_shard',  { n: 'Prism Shard', type: 'Skill', cls: 'Mage', tier: 1, c: 'straight2', rg: [2, 4], t: 'Deal 3(+R) damage, then draw and roll 1 die.', fx: { d: 3, r: 1, sp: 'draw1' } });
  act('twin_prayer',  { n: 'Twin Prayer', type: 'Skill', cls: 'Cleric', tier: 1, c: 'evenpair', t: 'Heal yourself for 2(+B) and an ally within 1-3 for 1(+B).', fx: { sp: 'twinprayer', hlSelf: 2, hlAlly: 1, b: 1 } });
  act('wild_swing',   { n: 'Haymaker', type: 'Skill', cls: 'Barbarian', tier: 1, c: 'diff3', rg: [1, 1], t: 'Deal 2 damage, +1 per point of Dice Difference (+R).', fx: { d: 2, perDiff: 1, r: 1 } });
  /* the Mage's passive: hold up to 2 dice to keep for next round (no Energy, not an action; tap again to let go) */
  act('hold_die',     { n: 'Hold a Die', type: 'Base', cls: 'base', tier: 0, c: 'any', e: 0, t: 'Mage passive: keep this die for next round if you don\'t spend it (up to 2). Tap a held die again to let it go.', fx: { sp: 'hold', keep: true, flat: true, passive: true } });
  /* the Cleric's passive as a 0-Energy class action (not in a slot) */
  act('give_die',     { n: 'Give a Die', type: 'Base', cls: 'base', tier: 0, c: 'any', e: 0, t: 'Cleric passive, once per round: give the die to an ally. It goes into their hand.', fx: { sp: 'give', keep: true, flat: true } });

  /* ---------- General Gear: Tiers 1, 3 and 5 only (decided 2026-12-04; numbers 2026-12-05, Rulebook v5.0 9.3) ---------- */
  var T3 = {
    mithril_dagger:  { c: ['lte', 3], t: 'Deal [?]+1(+R) damage.', fx: { dv: 1, d: 1, r: 1 } },
    mithril_shiv:    { c: ['gte', 4], t: 'Deal 1 damage. Next attack this round deals +6(+2R).', fx: { d: 1, nx: [6, 2, 0] } },
    mithril_sword:   { c: ['lte', 5], t: 'Deal [?]+1(+R) damage.', fx: { dv: 1, d: 1, r: 1 } },
    mithril_shield:  { c: ['gte', 4], t: 'Gain 3(+B) Armor this round.', fx: { ar: 3, b: 1 } },
    yew_bow:         { c: ['eq', 6], t: 'Deal 5(+R) damage.', fx: { d: 5, r: 1 } },
    quick_shot_2:    { c: 'odd', t: 'Deal 4 damage.', fx: { d: 4 } },
    yew_staff:       { c: 'any', t: 'Deal 3(+2R) damage. Chain, climbing.', fx: { d: 3, r: 2, chain: true, chainUp: true } },
    arcane_blast_2:  { c: ['eq', 4], t: 'Deal 5(+2R) damage.', fx: { d: 5, r: 2 } },
    gilded_tome:     { c: 'even', t: 'Deal 3(+R) damage.', fx: { d: 3, r: 1 } },
    healing_light_2: { c: 'even', t: 'Heal yourself or an ally within 1-3 for 3(+B).', fx: { hl: 3, b: 1, hrg: 3 } },
    mithril_maul:    { c: 'odd', t: 'Deal [?]+2(+3R) damage.', fx: { dv: 1, d: 2, r: 3 } },
    bash_2:          { c: 'even', e: 2, t: 'Deal 7(+2R) damage. Costs 2 Energy.', fx: { d: 7, r: 2 } }
  };
  var T5 = {
    starmetal_dagger: { c: ['lte', 3], t: 'Deal [?]+2(+3R) damage.', fx: { dv: 1, d: 2, r: 3 } },
    starmetal_shiv:   { c: ['gte', 4], t: 'Deal 1 damage. Next attack this round deals +7(+3R).', fx: { d: 1, nx: [7, 3, 0] } },
    starmetal_sword:  { c: ['lte', 5], t: 'Deal [?]+2(+2R) damage.', fx: { dv: 1, d: 2, r: 2 } },
    starmetal_shield: { c: ['gte', 4], t: 'Gain 4(+B) Armor this round.', fx: { ar: 4, b: 1 } },
    elderwood_bow:    { c: ['eq', 6], t: 'Deal 7(+R) damage.', fx: { d: 7, r: 1 } },
    quick_shot_4:     { c: 'odd', t: 'Deal 5 damage.', fx: { d: 5 } },
    elderwood_staff:  { c: 'any', t: 'Deal 4(+2R) damage. Chain, climbing.', fx: { d: 4, r: 2, chain: true, chainUp: true } },
    arcane_blast_4:   { c: ['eq', 4], t: 'Deal 6(+4R) damage.', fx: { d: 6, r: 4 } },
    ancient_tome:     { c: 'even', t: 'Deal 4(+R) damage.', fx: { d: 4, r: 1 } },
    healing_light_4:  { c: 'even', t: 'Heal yourself or an ally within 1-3 for 4(+B).', fx: { hl: 4, b: 1, hrg: 3 } },
    starmetal_maul:   { c: 'odd', t: 'Deal [?]+4(+3R) damage.', fx: { dv: 1, d: 4, r: 3 } },
    bash_4:           { c: 'even', e: 2, t: 'Deal 10(+3R) damage. Costs 2 Energy.', fx: { d: 10, r: 3 } }
  };
  [T3, T5].forEach(function (T) { for (var id in T) patch(id, T[id]); });
  /* v4.7 General Gear at Tiers 2 and 4 and the Speed / Power Trinkets: gone in v5 (never dropped or sold) */
  ['swift_boots', 'steel_dagger', 'steel_shiv', 'steel_sword', 'steel_shield', 'willow_bow', 'quick_shot_1', 'willow_staff', 'arcane_blast_1', 'bound_tome', 'healing_light_1', 'steel_maul', 'bash_1',
   'adamant_dagger', 'adamant_shiv', 'adamant_sword', 'adamant_shield', 'ironwood_bow', 'quick_shot_3', 'ironwood_staff', 'arcane_blast_3', 'runed_tome', 'healing_light_3', 'adamant_maul', 'bash_3',
   'feather_anklet', 'might_ring'].forEach(function (id) { if (A[id]) A[id].v4only = true; });

  /* Tier 0-1 Boss Tier drops retuned to the v5 curve (2026-12-06, tools/v5drops.js; proposed): each within about 0.15 of
     a Tier 1.5 (Slime) or Tier 2.5 item for the three classes it suits best; defensive ones at 0.588 x the Tier's hit */
  patch('gelatin_guard', { t: 'Gain 2(+B) Armor this round.', fx: { ar: 2, b: 1 } });
  patch('goo_toss', { t: 'Deal 2(+2R) damage.', fx: { d: 2, r: 2 } });
  patch('knights_greatsword', { t: 'Deal 5(+R) damage.', fx: { d: 5, r: 1 } });
  patch('knights_plate', { t: 'Gain 3(+B) Armor this round. Equipped: +4 Health.', fx: { ar: 3, b: 1, eq: { hp: 4 } } });
  patch('charge', { t: 'Move up to 3(+Y) in a straight line to a hex adjacent to an enemy. Deal 2(+R) damage to it.', fx: { mv: 3, y: 1, mvFirst: true, d: 2, r: 1, drg: [1, 1] } });
  patch('sweep', { t: 'Deal 4(+R) damage to every enemy adjacent to you. Take 1 damage.', fx: { d: 4, r: 1, self: 1, aoe: 1 } });
  patch('amethyst_staff', { t: 'Deal 2(+R) damage. Chain. If you have not moved this round, deal 1 more.', fx: { d: 2, r: 1, chain: true, still: 1 } });
  patch('void_orb', { t: 'Charge. Deal 2(+R) damage and gain 2(+B) Armor this round.', fx: { d: 2, r: 1, ar: 2, b: 1 } });
  patch('beam', { t: 'Charge. Deal 4(+2R) damage in a line towards the target. The first character or enemy in the line takes it, allies included.', fx: { d: 4, r: 2 } });
  patch('blip', { t: 'Teleport to an empty hex up to 3 away. This does not count as moving.' });
  patch('troll_club', { t: 'Deal 1 damage. If a [6] was used, deal 4(+R) instead.', fx: { d: 1, ifv: { v: 6, d: 4, r: 1 } } });
  patch('troll_hide', { t: 'Gain 1(+B) Armor this round. If a [4] was used, gain 4(+B) instead.', fx: { ar: 1, b: 1, ifv: { v: 4, ar: 4 } } });
  patch('regrowth', { t: 'Heal yourself or an ally within 1-3 for 2(+B). If a [4] was used, heal 3(+B) instead.', fx: { hl: 2, b: 1, hrg: 3, ifv: { v: 4, hl: 3 } } });
  patch('monks_knuckles', { t: 'Deal 2(+2R) damage, then move 1(+Y). Chain.', fx: { d: 2, r: 2, mv: 1, y: 1, chain: true } });
  patch('hand_wraps', { t: 'Move up to 2(+Y). Your next attack this round deals +2 damage. You take 1 extra damage from the boss ability this round.', fx: { mv: 2, y: 1, nx: [2, 0, 0], vuln: 1 } });
  patch('hundred_fists', { t: 'Deal 2(+2R) damage. One of the two dice goes back to your hand, and later uses of this action cost 0 Energy this round.', fx: { d: 2, r: 2, back1: true, repFree: true } });      // user 2026-12-07; 2(+2R) lands on the curve (2(+R) measured 0.54)
  patch('hooked_dagger', { t: 'Deal [?](+2R) damage. If you moved this round, deal 1(+Y) more.', fx: { dv: 1, r: 2, moved: [1, 1] } });
  patch('bandit_boots', { t: 'Move up to 3(+Y). Your next attack this round deals +1(+R) damage.', fx: { mv: 3, y: 1, nx: [1, 1, 0] } });
  patch('hit_and_run', { t: 'Deal 2(+2R) damage, then move up to 1(+Y).', fx: { d: 2, r: 2, mv: 1, y: 1 } });
  patch('ambush', { t: 'Teleport to an empty hex adjacent to an enemy within 4. Your next attack this round deals +2 damage.', fx: { sp: 'teleport', tp: 4, nx: [2, 0, 0], adjBoss: true } });
  patch('golem_core', { t: 'Gain 1(+B) Armor this round. If you have 4 or more dice in your discard, gain 2 more.', fx: { ar: 1, b: 1, arDiscard: [4, 2] } });
  patch('bulwark', { t: 'Gain 3(+B) Armor this round. Each ally adjacent to you gains 1 Armor this round.', fx: { ar: 3, b: 1, allyAr: 1 } });

  /* Consumables (decided 2026-12-06): the Tonics are cut; potions (Apothecary), Remedies and Curios stay */
  Object.keys(A).forEach(function (id) { if (A[id].fam === 'Tonic') A[id].v4only = true; });
  /* Gold cards (decided 2026-12-06): every random drop that isn't one of the boss's own drops is a Gold card worth that
     drop's value. Traded in at the Town Hub like an action; never equipped. One card per value. */
  // Gold values (user 2026-12-16, from tools/v5budget.js): Boss Tier drops by boss Tier 0-5 are worth 3 / 5 / 8 / 13 / 21 / 34 (Fibonacci);
  // a Gold card from a Tier 1-5 boss is worth 4 / 6 / 10 / 16 / 24, whatever item it stands for. Item Gold values (1 / 2 / 4 / 8 / 16) and the Store stay.
  // Boss Tier drops changed to 3 / 6 / 10 / 16 / 24 / 34 (user 2026-12-17: rounder numbers; a Tier T boss's drop = a Gold card one Tier up).
  S.gold[1.5] = 3; S.gold[2.5] = 6; S.gold[3.5] = 10; S.gold[4.5] = 16; S.gold[5.5] = 24; S.gold[6.5] = 34;
  S.v5goldCard = { 1: 4, 2: 6, 3: 10, 4: 16, 5: 24 };
  S.goldCards = [];
  Object.keys(S.v5goldCard).forEach(function (bt) { var v = S.v5goldCard[bt]; if (A['gold_' + v]) return;
    A['gold_' + v] = { n: v + ' Gold', type: 'Gold', cls: 'gold', tier: +bt, gv: v, c: 'any', e: 0, t: 'A Gold card worth ' + v + ' Gold. Trade it in at the Town Hub like an action. It is never brought into a fight.', fx: {} };
    S.goldCards.push('gold_' + v); });
  Object.keys(S.gold).forEach(function (t) { var v = S.gold[t]; if (!v || A['gold_' + v]) return;
    A['gold_' + v] = { n: v + ' Gold', type: 'Gold', cls: 'gold', tier: +t, gv: v, c: 'any', e: 0, t: 'A Gold card worth ' + v + ' Gold. Trade it in at the Town Hub like an action. It is never brought into a fight.', fx: {} };
    S.goldCards.push('gold_' + v); });

  /* Testing kits ("Fight with Tier N kits"): the starting kit with its General Gear at the Tier below or equal (1, 3, 5) */
  var UP = { 3: { iron_dagger: 'mithril_dagger', iron_shiv: 'mithril_shiv', iron_sword: 'mithril_sword', iron_shield: 'mithril_shield', oak_bow: 'yew_bow', quick_shot: 'quick_shot_2', oak_staff: 'yew_staff', arcane_blast: 'arcane_blast_2', old_tome: 'gilded_tome', healing_light: 'healing_light_2', iron_maul: 'mithril_maul', bash: 'bash_2', dashing_shoes: 'fleet_boots' },
             5: { iron_dagger: 'starmetal_dagger', iron_shiv: 'starmetal_shiv', iron_sword: 'starmetal_sword', iron_shield: 'starmetal_shield', oak_bow: 'elderwood_bow', quick_shot: 'quick_shot_4', oak_staff: 'elderwood_staff', arcane_blast: 'arcane_blast_4', old_tome: 'ancient_tome', healing_light: 'healing_light_4', iron_maul: 'starmetal_maul', bash: 'bash_4', dashing_shoes: 'fleet_boots' } };
  S.v5kit = function (cls, tier) { var t = tier >= 5 ? 5 : tier >= 3 ? 3 : 1; return S.classes[cls].start.map(function (id) { return t > 1 && UP[t][id] ? UP[t][id] : id; }); };
  if (typeof process !== 'undefined' && process.env && process.env.KITUP) { var kit0 = S.v5kit, COMBO = ['twin_fangs', 'bracing_roar', 'disengage', 'prism_shard', 'holy_burst', 'wild_swing']; S.v5kit = function (cls, tier) { var t = tier >= 5 ? 5 : tier >= 3 ? 3 : 1; return kit0(cls, tier).map(function (id) { return t > 1 && COMBO.indexOf(id) >= 0 ? id + '_s' + t : id; }); }; }      // test (2026-12-15): kits carry the Specialty Shop's Tier 3 / 5 combo piece

  /* ---------- Town Hub: the Smith replaces the Fighter's Guild; the Training Gym is cut (decided 2026-12-03) ---------- */
  S.town = S.town.filter(function (x) { return x.id !== 'power' && x.id !== 'speed' && x.id !== 'store2' && x.id !== 'store4'; });      // Tiers 2 and 4 come from Smith upgrades (user, 2026-12-06)
  /* General Store (user 2026-12-17): same rule as the Specialty Shop. A face-up row of 3 gear cards and 1 Trinket for Tier 3, and the same for Tier 5 once it opens; bought cards are replaced, refresh for 2 Gold.
     Gear deck: one set for each hero in play plus a spare set per class (that class's General Gear and class drop of the Tier; Fleet Boots at Tier 3). Trinket deck: 2 of each. A traded-in card goes back to its deck. */
  S.town = S.town.filter(function (x) { return x.id !== 'store3' && x.id !== 'store5'; });
  S.v5store = { price: { 3: 6, 5: 24 }, refresh: 2, gear: 3, trinkets: 1, trinketCopies: 2 };
  /* Mage's Guild and Brawler's Pit repriced (user 2026-12-17: permanent, no action slot). tools/v5trink.js, both heroes, win-rate lift:
     Tier 3 +1 Intellect +9, +10 Health +16; Tier 5 +1 Intellect +21 and +10 Health +21, as much as the Titan Amulet (+20, a 24 Gold Trinket).
     Both now cost a Tier 3 card, then double: 6, 12, 24 (were 2 / 4 / 8 and 5 / 10 / 20). */
  S.town.forEach(function (sv) { if (sv.id === 'int' || sv.id === 'hp') sv.costs = [6, 12, 24]; });
  /* the v4.7 Findable abilities were a parking place for unused ideas: out of the game (user, 2026-12-06) */
  ['shadowstep', 'quick_shoes', 'blue_shoes'].forEach(function (id) { if (A[id]) A[id].v4only = true; });
  S.smith = { colors: ['R', 'Y', 'B'] };      /* one pip per action: +1 colour bonus of the player's choice; cost = the action's Gold value (proposed) */

  /* ---------- bosses: Tier 0-1 reworks (draft 2026-12-06, Vision doc) ---------- */
  function boss(id) { return S.bosses.filter(function (b) { return b.id === id; })[0]; }
  var slime = boss('slime');
  slime.hp = 26; slime.facing = true;
  slime.blurb = "Teaching boss. Slam hits hard but doesn't move, so step away; Plop marks the furthest hero's hex with a crosshair, then the Slime leaps onto it, so nobody is safe far away.";
  slime.cards = [
    { n: 'Slam', e: 2, count: 2, tg: 'closest', rg: 1, t: "The Slime doesn't move. Deal 6 damage to the closest character next to it; nobody next to it, it misses.", ops: [['dmg', 6, 'target']] },
    { n: 'Slither', e: 1, count: 1, tg: 'closest', rg: 1, t: 'Move up to 2 toward the closest character. Deal 3 damage.', ops: [['move', 2, 'toward'], ['dmg', 3, 'target']] },
    { n: 'Plop', e: 2, count: 2, tg: 'furthest', leapReveal: 'furthest', t: "On reveal, a crosshair marks the furthest character's hex. The Slime leaps onto it: a character still there takes 6 and is pushed 1; characters next to where it lands take 2.", ops: [['leap', 6, 2]] },
    { n: 'Acid Spray', e: 3, count: 1, shuffle: true, tg: 'closest', rg: 3, t: 'Deal 3 damage to the closest character and to every character next to them.', ops: [['dmg', 3, 'tAdj']] }
  ];
  var rk = boss('red_knight');
  rk.hp = 34; rk.facing = true;
  rk.blurb = 'He faces and rushes. Get behind him on Sweep, off the line on Rush, and punish the Opening.';
  rk.cards = [
    { n: 'Slice', e: 2, count: 3, tg: 'closest', rg: 1, t: 'Move up to 2 toward the closest character. Deal 4 damage.', ops: [['move', 2, 'toward'], ['dmg', 4, 'target']] },
    { n: 'Thrust', e: 2, count: 2, tg: 'ldd', rg: 1, t: 'Move up to 3 toward whoever dealt damage last. Deal 4 damage.', ops: [['move', 3, 'toward'], ['dmg', 4, 'target']] },
    { n: 'Sweep', e: 1, count: 2, tg: 'adjacent', t: 'Deal 4 damage to each adjacent character in his front. His rear is safe.', ops: [['dmg', 4, 'adjFront']] },
    { n: 'Rush', e: 3, count: 1, shuffle: true, tg: 'furthest', mark: 'line', md: 5, opening: 2, t: 'On reveal, the line toward the furthest character is marked. He rushes: 5 damage to everyone on the line, and he ends next to the target. Opening 2: his rear takes +2 next round.', ops: [['marks'], ['tpadj']] }
  ];
  /* the phone game's Rules sheet (ui.js RULES) for the reworked bosses */


  /* Tier 2 Boss Tier drops (Tier 3.5) on the v5 curve (proposed 2026-12-07, tools/v5drops.js; 1.00 = on the curve) */
  patch('storm_rod', { t: 'Deal 2(+R) damage. Linger.', fx: { d: 2, r: 1, linger: true } });      // 1.10 (was 3: 1.90)
  patch('thunder_gauntlet', { t: 'Deal [?](+R) damage. Linger.', fx: { dv: 1, r: 1, linger: true } });      // 1.08 (was [?]+1: 1.69)
  patch('static_cloak', { t: 'Gain 1(+B) Armor this round. Linger.', fx: { ar: 1, b: 1, linger: true } });      // 0.84 (was 2(+B): 1.41)
  patch('rolling_thunder', { t: 'Deal 2(+R) damage to every enemy adjacent to you. Linger.', fx: { d: 2, r: 1, aoe: 1, linger: true } });      // 1.24 on one enemy (was 2: 0.60)
  patch('wind_bow', { t: 'Deal 3 damage, then move up to 1(+Y).', fx: { d: 3, mv: 1, y: 1 } });      // 1.21 (was 4: 1.94)
  patch('feather_cloak', { t: "Gain 3(+B) Armor this round. You are Steady this round.", fx: { ar: 3, b: 1, noPush: true } });      // 1.22 (was 4(+B): 1.53)
  patch('tailwind', { t: 'Move up to 3(+Y). Your next attack this round deals +2(+R) damage.', fx: { mv: 3, y: 1, nx: [2, 1, 0] } });      // 1.00 (was +3(+R): 1.47)
  patch('ember_blade', { t: 'Deal 2(+2R) damage. If you moved this round, deal 2 more.', fx: { d: 2, r: 2, moved: [2, 0] } });      // 1.17 (was +3: 1.67)
  patch('flare_wand', { t: 'Deal 2(+R) damage. If you moved this round, deal 2 more.', fx: { d: 2, r: 1, moved: [2, 0] } });      // 1.07 (was +3: 1.62)
  patch('fireproof_cloak', { t: 'Gain 3(+B) Armor this round. You take no damage from marked hexes this round.', fx: { ar: 3, b: 1, fireproof: true } });      // 1.22 (was 4(+B))
  patch('flame_burst', { t: 'Deal 3(+R) damage to every enemy within 2 of you.', fx: { d: 3, r: 1, aoe: 2 } });      // 0.79 on one enemy (was 3(+2R): 1.28)
  patch('siege_hammer', { t: 'Deal [?] damage.', fx: { dv: 1 } });      // 1.20 (was [?](+2R): 1.62)
  patch('boulder_sling', { t: 'Deal 4(+R) damage.', fx: { d: 4, r: 1 } });      // 1.12 (was 5(+R): 1.90)
  patch('stone_buckler', { t: 'Gain 3(+B) Armor this round. Each ally adjacent to you gains 1 Armor this round.', fx: { ar: 3, b: 1, allyAr: 1 } });      // as Bulwark (was 4(+B), allies +2)
  patch('shoulder_charge', { t: 'Move up to 2(+Y) to a hex adjacent to an ally. Your next attack this round deals +2(+R) damage.', fx: { mv: 2, y: 1, nx: [2, 1, 0] } });      // 1.00 (was +3: 1.21)
  patch('boar_spear', { t: 'Deal 4(+R) damage.', fx: { d: 4, r: 1 } });      // 1.12 (was 4(+2R): 1.45)
  patch('hunting_bow', { t: 'Deal 3(+2R) damage.', fx: { d: 3, r: 2 } });      // 0.93 (was 4(+R): 1.23)
  patch('thick_hide', { t: 'Gain 2(+B) Armor this round, plus 1 for each enemy adjacent to you.', fx: { ar: 2, b: 1, arAdjEnemy: 1 } });      // about 1.2 (was 3(+B) +1 each)
  patch('tusk_charge', { t: 'Move up to 3(+Y) in a straight line. Deal 1(+2R) damage to every enemy you pass or end next to.', fx: { mv: 3, y: 1, mvFirst: true, d: 1, r: 2, aoe: 1 } });      // 1.21 (was 2(+R): 1.38)
  /* ---------- Tier 2 bosses: v5 Facing and Openings (draft 2026-12-07); Health and hits retuned for 4-die hands with the v5 bot ---------- */
  function t2(id, o, cards) { var b = boss(id); b.facing = true; for (var k in o) b[k] = o[k]; b.cards.forEach(function (c) { var p = cards[c.n]; if (p) for (var k2 in p) c[k2] = p[k2]; }); }
  t2('storm_herald', { hp: 60, ringHeal: 4, blurb: 'Delayed attack. Never moves, but turns to face the closest hero. Its rings are deadly but you can see them coming; most cards Linger, so you face this ring and the last one. It heals 4 for each hero its rings hit. Thunderstorm leaves its rear open.' }, {
    'Lightning Bolt': { faceRev: 'closest', t: 'Deal 20 damage to every character 3 or more hexes from the Storm Herald.', ops: [['ring', 20, 3, 9]] },
    'Rolling Thunder': { faceRev: 'closest', t: 'Deal 30 damage to every character adjacent to the Storm Herald. Linger.', ops: [['ring', 30, 1, 1]] },
    'Static Field': { faceRev: 'closest', t: 'Deal 18 damage to every character 2 or 3 hexes from the Storm Herald. Linger.', ops: [['ring', 18, 2, 3]] },
    Thunderstorm: { faceRev: 'closest', opening: 2, t: 'Deal 6 damage to all characters. Linger. Opening 2: its rear takes +2 next round.', ops: [['ring', 6, 0, 9]] } });
  t2('gale_roc', { hp: 78, blurb: 'Windy arena. Its attacks barely touch heroes upwind but are deadly downwind, and downwind heroes are Blown away: pushed 2 with the wind and Staggered. After a Dive its rear is open.' }, {
    'Gale Feathers': { faceRev: 'closest', t: 'Deal 2 damage, or 23 to characters downwind.', ops: [['wind', 2, 23]] },
    Gust: { faceRev: 'closest', t: 'Deal 2 damage, or 26 to characters downwind. Then the wind blows.', ops: [['wind', 2, 26], ['blow']] },
    Tempest: { faceRev: 'closest', t: 'Deal 3 damage, or 29 to characters downwind. Then the wind blows.', ops: [['wind', 3, 29], ['blow']] },
    Dive: { opening: 2, t: 'Move up to 4 towards the target. Deal 5 damage, or 20 if the target is downwind. Opening 2: its rear takes +2 next round.', ops: [['move', 4, 'toward'], ['dive', 5, 20]] } });
  t2('cinder_wyrm', { hp: 76, blurb: 'Damage areas. Never moves, but turns to face its target. Each card marks hexes with fire when it is revealed; step out before it resolves, because the fire is deadly. A hero hit by marked hexes is Staggered: 1 less Energy next round. Inferno leaves its rear open.' }, {
    'Flame Line': { md: 20, t: 'When revealed: mark a line of hexes from the Cinder Wyrm through the target to the arena edge. Deal 3 damage. Marked hexes deal 20 damage.', ops: [['dmg', 3, 'target'], ['marks']] },
    'Ring of Fire': { md: 20, t: 'When revealed: mark every hex adjacent to the Cinder Wyrm. Deal 2 damage. Marked hexes deal 20 damage.', ops: [['dmg', 2, 'target'], ['marks']] },
    Meteor: { md: 18, t: "When revealed: mark the target's hex and every hex adjacent to it. Deal 2 damage. Marked hexes deal 18 damage.", ops: [['dmg', 2, 'target'], ['marks']] },
    Inferno: { md: 21, faceRev: 'closest', opening: 2, t: 'When revealed: mark every hex that is not adjacent to the Cinder Wyrm. Deal 3 damage. Marked hexes deal 21 damage. Opening 2: its rear takes +2 next round.', ops: [['dmg', 3, 'all'], ['marks']] } });
  t2('siege_ogre', { hp: 54, blurb: 'Split damage. Does not move, but turns to face its target. Smash and Earthshaker are split between the target and everyone next to it, and a lone target takes double; Ground Pound hits everyone next to its target. Earthshaker leaves its rear open.' }, {
    'Ground Pound': { t: 'Deal 12 damage to the target and every character adjacent to it.', ops: [['dmg', 12, 'tAdj']] },
    'Boulder Toss': { t: 'Deal 2 damage.', ops: [['dmg', 2, 'target']] },
    Earthshaker: { opening: 2, t: 'Deal 14 split damage. Alone, the target takes 28. Opening 2: its rear takes +2 next round.' } });
  t2('tusk_matriarch', { hp: 38, herd: 3, blurb: 'Summons. She starts with 3 boars and Call the Herd brings 3 more. While any boar lives she is Hardened (half damage from attacks). Boars have 5 Health, move 1 and deal 3 to the closest hero after her ability. Tusk Sweep only hits her front; after a Rush her rear is open.' }, {
    Gore: { t: 'Move up to 2 toward the closest character. Deal 9 damage.', ops: [['move', 2, 'toward'], ['dmg', 9, 'target']] },
    'Tusk Sweep': { t: 'Deal 20 damage to each adjacent character in her front. Her rear is safe.', ops: [['dmg', 20, 'adjFront']] },
    Rush: { opening: 2, t: 'Move up to 4 towards the target. Deal 3 damage. Opening 2: her rear takes +2 next round.', ops: [['move', 4, 'toward'], ['dmg', 3, 'target']] } });


  S.v5rules = {
    slime: { sum: 'The first boss. It faces the hero it attacks.', pts: ["Slam hits the closest hero next to it for 6, but the Slime doesn't move. Step away and it misses.", 'Slither moves it up to 2 toward the closest hero and hits for 3.', 'Plop puts a crosshair on the furthest hero\'s hex. When it acts, the Slime leaps there: still on it, you take 6 and are pushed 1. Next to it, 2.', 'Acid Spray also hits everyone next to the target, so spread out.', 'Attacks from its rear (the green side) are where the Rogue shines.'] },
    red_knight: { sum: 'A rushing knight. He faces his target, and his rear is safe.', pts: ['Slice and Thrust move him toward his target (up to 2 or 3) and hit for 4.', 'Sweep hits only the heroes next to him in his front. Stand behind him.', 'Rush marks the line to the furthest hero: everyone on it takes 22 and he rushes down it.', 'After Rush he is Exposed (Opening 2): attacks from his rear deal 2 more next round.'] }
  };
  /* the other Tier 1 bosses (drafts approved by the user 2026-12-06); Health 40 is a first guess for 4-die hands */
  S.statusText.counter = 'Counter Stance: a hero who hits him from his front takes 2';
  function rework(id, o) { var b = boss(id); b.facing = true; for (var k in o) b[k] = o[k]; }
  rework('purple_mage', { hp: 40, blurb: 'A caster who strikes from range. Step out of the marked Beam, spread out for Burst, and chase him after a Blip.', cards: [
    { n: 'Beam', e: 2, count: 2, tg: 'ldd', rg: 4, mark: 'line', t: 'On reveal, the line toward whoever dealt damage last is marked. Deal 6 damage to the first character on it.', ops: [['markfirst', 6]] },
    { n: 'Burst', e: 2, count: 3, tg: 'closest', rg: 4, t: 'Deal 4 damage to the closest character and every character next to them.', ops: [['dmg', 4, 'tAdj']] },
    { n: 'Blip', e: 1, count: 2, tg: 'furthest', opening: 2, t: 'Teleport next to the furthest character, then deal 1 damage to every adjacent character. Opening 2: his rear takes +2 next round.', ops: [['tpadj'], ['dmg', 1, 'adjB']] },
    { n: 'Pull', e: 3, count: 1, shuffle: true, tg: 'all', t: 'Push every character 1 toward him. A character who hits him or terrain takes 5.', ops: [['pull']] } ] });
  rework('green_troll', { hp: 40, blurb: 'A tough troll who heals. Hit him from behind while he regenerates, and step away from Stink.', cards: [
    { n: 'Rock Throw', e: 2, count: 2, tg: 'furthest', rg: 4, t: 'Deal 1 damage. That character cannot use yellow dice next round.', ops: [['dmg', 1, 'target'], ['cflag', 'noYellowNext']] },
    { n: 'Bonk', e: 2, count: 3, tg: 'ldd', rg: 1, t: 'Move up to 2 toward whoever dealt damage last. Deal 5 damage.', ops: [['move', 2, 'toward'], ['dmg', 5, 'target']] },
    { n: 'Stink', e: 2, count: 2, tg: 'adjacent', t: 'Deal 2 damage to every adjacent character. If any are hit, Stink stays and is recast with the next boss ability.', ops: [['stink']] },
    { n: 'Regeneration', e: 1, count: 1, shuffle: true, tg: 'self', t: 'Until his next ability he heals 2 each time he takes damage, except from hits from his rear.', ops: [['bstatus', 'regen']] } ] });
  rework('orange_monk', { hp: 40, blurb: 'A fast fighter with flurries of small hits. Armor beats many small hits; attack from his rear in Counter Stance.', cards: [
    { n: 'Flurry', e: 2, count: 3, tg: 'closest', rg: 1, t: 'Move up to 2 toward the closest character. Deal 3 damage twice.', ops: [['move', 2, 'toward'], ['dmg', 3, 'target', 2]] },
    { n: 'Palm Strike', e: 2, count: 2, tg: 'ldd', rg: 1, t: 'Move up to 2 toward whoever dealt damage last. Deal 3 damage and push them 1 away.', ops: [['move', 2, 'toward'], ['dmg', 3, 'target'], ['push', 1]] },
    { n: 'Open Stance', e: 1, count: 2, tg: 'adjacent', t: 'Deal 3 damage to every adjacent character. Until his next ability he takes 1 extra damage from each hit.', ops: [['dmg', 3, 'adjB'], ['bstatus', 'open']] },
    { n: 'Counter Stance', e: 2, count: 1, tg: 'closest', t: 'He turns to face the closest character. Until his next ability, a hero who hits him from his front takes 2.', ops: [['bstatus', 'counter']] },
    { n: 'Hundred Fists', e: 3, count: 1, shuffle: true, tg: 'lowest', rg: 1, t: 'Move up to 3 toward the character with the lowest Health. Deal 1 damage 5 times.', ops: [['move', 3, 'toward'], ['dmg', 1, 'target', 5]] } ] });
  rework('yellow_bandit', { hp: 40, blurb: 'A slippery bandit who darts in and out. Chase him, and protect the hero the crosshair marks.', cards: [
    { n: 'Lunge', e: 2, count: 3, tg: 'furthest', rg: 1, t: 'Move up to 4 toward the furthest character. Deal 4 damage, +1 if he moved 3 or more.', ops: [['move', 4, 'toward'], ['lunge', 4]] },
    { n: 'Hit and Run', e: 2, count: 2, tg: 'closest', rg: 1, t: 'Deal 3 damage to the closest character, then move up to 3 away from them.', ops: [['dmg', 3, 'target'], ['move', 3, 'away']] },
    { n: 'Throwing Knives', e: 1, count: 2, tg: 'ldd', rg: 3, t: 'Deal 2 damage to whoever dealt damage last, then move up to 2 away from them.', ops: [['dmg', 2, 'target'], ['move', 2, 'away']] },
    { n: 'Ambush', e: 3, count: 1, shuffle: true, tg: 'lowest', leapReveal: 'lowest', opening: 2, t: "On reveal, a crosshair marks the hex of the character with the lowest Health. He appears on it: a character still there takes 6 and is pushed 1; characters next to him take 2. Opening 2: his rear takes +2 next round.", ops: [['leap', 6, 2]] } ] });
  rework('blue_golem', { hp: 40, blurb: 'A slow stone golem with a shield. Get behind the Bulwark, and stay out of reach for Avalanche.', cards: [
    { n: 'Stone Fist', e: 2, count: 3, tg: 'closest', rg: 1, t: 'Move up to 1 toward the closest character. Deal 5 damage.', ops: [['move', 1, 'toward'], ['dmg', 5, 'target']] },
    { n: 'Bulwark', e: 2, count: 2, tg: 'adjacent', t: 'Deal 1 damage to every adjacent character. Until his next ability, hits from his front deal 2 less; hits from his rear are full.', ops: [['dmg', 1, 'adjB'], ['bstatus', 'bulwark']] },
    { n: 'Grind', e: 1, count: 2, tg: 'ldd', rg: 1, t: 'Deal 3 damage to whoever dealt damage last. They move 2 dice from their pool to their discard.', ops: [['dmg', 3, 'target'], ['grind']] },
    { n: 'Avalanche', e: 3, count: 1, shuffle: true, tg: 'all', t: 'Deal 5 damage to characters next to him and 2 to everyone else.', ops: [['dmg', 5, 'adjB'], ['dmg', 2, 'others']] } ] });
  S.v5rules.purple_mage = { sum: 'A caster who strikes from range. He faces his target.', pts: ['Beam marks a line toward whoever dealt damage last. The first hero on it takes 6, so step out of the line.', 'Burst hits the closest hero and everyone next to them for 4. Spread out.', 'Blip teleports him next to the furthest hero. Afterwards he is Exposed: his rear takes +2 next round.', 'Pull drags everyone 1 toward him; hitting him or terrain costs 5.'] };
  S.v5rules.green_troll = { sum: 'A tough troll who heals himself.', pts: ["Rock Throw hits the furthest hero; they can't use yellow dice next round.", 'Bonk moves him up to 2 toward whoever dealt damage last and hits for 5.', 'Stink hurts everyone next to him and keeps going while it hits someone.', 'Regeneration heals him 2 per hit, but hits from his rear stop it.'] };
  S.v5rules.orange_monk = { sum: 'A fast fighter with flurries of small hits.', pts: ['Flurry and Palm Strike move him up to 2. Armor takes something off every small hit.', 'Open Stance hits everyone next to him, then he takes 1 extra from each hit.', 'Counter Stance: hitting him from his front costs you 2. Attack from his rear.', 'Hundred Fists rushes the hero with the lowest Health: 1 damage five times.'] };
  S.v5rules.yellow_bandit = { sum: 'A slippery bandit who darts in and out.', pts: ['Lunge jumps up to 4 at the furthest hero.', 'Hit and Run and Throwing Knives strike, then he backs away. Chase him.', 'Ambush puts a crosshair on the lowest-Health hero. Step off it: whoever stays takes 6. Afterwards his rear takes +2 next round.'] };
  S.v5rules.blue_golem = { sum: 'A slow stone golem with a shield.', pts: ['Stone Fist moves him 1 and hits the closest hero for 5.', 'Bulwark: hits from his front deal 2 less until his next ability. Get behind him.', 'Grind sends 2 of the target\'s dice from their pool to the discard.', 'Avalanche hits everyone next to him for 5 and everyone else for 2.'] };
  S.v5rules.storm_herald = { sum: 'A storm caller who never moves, but turns to face the closest hero.', pts: ['Each card hits a ring: next to it, 2 to 3 hexes away, or 3 and further.', "Most cards Linger: last round's ring strikes again. Find a ring that is safe from both.", 'It heals 4 for every hero its rings hit.', 'Thunderstorm leaves it Exposed: hit its rear for +2 next round.'] };
  S.v5rules.gale_roc = { sum: 'A giant bird in a windy arena.', pts: ['The wind blows one way. Shaded hexes are downwind of the Roc.', 'Every attack hits much harder on heroes downwind.', 'Downwind heroes are Blown away: pushed 2 with the wind and Staggered.', 'After a Dive it is Exposed: hit its rear for +2 next round.'] };
  S.v5rules.cinder_wyrm = { sum: 'A fire wyrm who never moves, but turns to face its target.', pts: ['When a card is revealed, it marks hexes with fire. Step out before it acts.', 'Heroes hit by marked hexes are Staggered: 1 less Energy next round.', 'Inferno burns everything not next to it, then leaves it Exposed: get behind it.'] };
  S.v5rules.siege_ogre = { sum: 'A huge ogre whose blows are shared. It never moves, but turns to face its target.', pts: ['Smash and Earthshaker are split damage: the target and everyone next to them share it. Alone, the target takes double.', 'Ground Pound hits the furthest hero and everyone next to them: spread out again.', 'Earthshaker leaves it Exposed: hit its rear for +2 next round.'] };
  S.v5rules.tusk_matriarch = { sum: 'A boar queen who calls her herd.', pts: ['She starts with 3 boars. Call the Herd brings 3 more. While any boar lives, she is Hardened.', 'Boars have 5 Health. After her ability each moves 1 and hits the closest hero for 3.', 'Tusk Sweep only hits her front. After a Rush she is Exposed: hit her rear for +2.', 'Tap a boar on the board to aim at it.'] };
  /* ---------- Tier 1 pass 2 (user 2026-12-07): dodgeable hits are deadly, hits you can't dodge stay moderate. One common card per boss
     becomes dodgeable; Health about +15%. Target with the v5 bot (pairs, starting kits): reckless under 10%, careful about 90%+ ---------- */
  t2('red_knight', { hp: 40 }, {
    Slice: { t: 'Move up to 2 toward the closest character. Deal 10 damage.', ops: [['move', 2, 'toward'], ['dmg', 10, 'target']] },
    Thrust: { tg: 'closest', rg: null, mark: 'line', md: 21, t: 'On reveal, the line toward the closest character is marked. He thrusts along it: 21 damage to everyone on the line. He does not move.', ops: [['marks']] },
    Sweep: { t: 'Deal 21 damage to each adjacent character in his front. His rear is safe.', ops: [['dmg', 21, 'adjFront']] },
    Rush: { md: 22, t: 'On reveal, the line toward the furthest character is marked. He rushes down it: 22 damage to everyone on the line, and he stops on the last free hex before where the target stood. Opening 2: his rear takes +2 next round.', ops: [['marks'], ['charge']] } });
  t2('purple_mage', { hp: 46, pullDmg: 10 }, {
    Beam: { t: 'On reveal, the line toward whoever dealt damage last is marked. Deal 18 damage to the first character on it.', ops: [['markfirst', 18]] },
    Burst: { mark: 'tAdj', md: 14, t: "On reveal, the closest character's hex and every hex next to it are marked. Marked hexes take 14 damage.", ops: [['marks']] },
    Blip: { t: 'Teleport next to the furthest character, then deal 4 damage to every adjacent character. Opening 2: his rear takes +2 next round.', ops: [['tpadj'], ['dmg', 4, 'adjB']] },
    Pull: { t: 'Push every character 1 toward him. A character who hits him or terrain takes 10.' } });
  t2('green_troll', { hp: 46, stinkDmg: 7 }, {
    'Rock Throw': { mark: 'tAdj', md: 14, t: "On reveal, the furthest character's hex and every hex next to it are marked. Marked hexes take 14 damage, and the target can't use yellow dice next round.", ops: [['marks'], ['cflag', 'noYellowNext']] },
    Bonk: { t: 'Move up to 2 toward whoever dealt damage last. Deal 10 damage.', ops: [['move', 2, 'toward'], ['dmg', 10, 'target']] },
    Stink: { t: 'Deal 7 damage to every adjacent character. If any are hit, Stink stays and is recast with the next boss ability.' } });
  t2('orange_monk', { hp: 46 }, {
    Flurry: { t: "Move up to 2 toward the closest character. Deal 5 damage twice, or three times if he didn't need to move.", ops: [['move', 2, 'toward'], ['dmg', 5, 'target', 2, 'still', 3]] },
    'Palm Strike': { tg: 'adjacent', rg: null, t: 'Deal 20 damage to each adjacent character in his front. His rear is safe.', ops: [['dmg', 20, 'adjFront']] },
    'Open Stance': { t: 'Deal 17 damage to every adjacent character. Until his next ability he takes 1 extra damage from each hit.', ops: [['dmg', 17, 'adjB'], ['bstatus', 'open']] },
    'Hundred Fists': { t: 'Move up to 3 toward the character with the lowest Health. Deal 2 damage 5 times.', ops: [['move', 3, 'toward'], ['dmg', 2, 'target', 5]] } });
  t2('yellow_bandit', { hp: 46 }, {
    Lunge: { rg: null, mark: 'line', md: 22, t: 'On reveal, the line toward the furthest character is marked. He dashes down it: 22 damage to everyone on the line, and he stops on the last free hex before where the target stood.', ops: [['marks'], ['charge']] },
    'Hit and Run': { t: 'Deal 8 damage to the closest character, then move up to 3 away from them.', ops: [['dmg', 8, 'target'], ['move', 3, 'away']] },
    'Throwing Knives': { t: 'Deal 4 damage to whoever dealt damage last, then move up to 2 away from them.', ops: [['dmg', 4, 'target'], ['move', 2, 'away']] },
    Ambush: { t: 'On reveal, a crosshair marks the hex of the character with the lowest Health. He appears on it: a character still there takes 22 and is pushed 1; characters next to him take 3. Opening 2: his rear takes +2 next round.', ops: [['leap', 22, 3]] } });
  t2('blue_golem', { hp: 46 }, {
    'Stone Fist': { rg: null, mark: 'tAdj', md: 21, t: "On reveal, the closest character's hex and every hex next to it are marked. Marked hexes take 21 damage. He does not move.", ops: [['marks']] },
    Grind: { t: 'Deal 7 damage to whoever dealt damage last. They move 2 dice from their pool to their discard.', ops: [['dmg', 7, 'target'], ['grind']] },
    Avalanche: { t: 'Deal 22 damage to characters next to him and 1 to everyone else.', ops: [['dmg', 22, 'adjB'], ['dmg', 1, 'others']] } });

  S.v5rules.red_knight = { sum: 'A rushing knight. He faces his target; his front is deadly, his rear is safe.', pts: ['Slice moves him up to 2 toward the closest hero and hits for 10.', 'Thrust and Rush mark a line on reveal: step off it or take 21-22. Thrust stays put; Rush sends him down the line. After Rush his rear takes +2 next round.', 'Sweep hits the heroes next to him in his front for 21. Stand behind him.'] };
  S.v5rules.purple_mage = { sum: 'A caster who strikes from range. Dodge his marks.', pts: ['Beam marks a line toward whoever dealt damage last: the first hero on it takes 18.', 'Burst marks the closest hero\'s hex and every hex next to it: 14 there. Spread out and step off.', 'Blip teleports him next to the furthest hero (4 to those next to him); then his rear takes +2.', 'Pull draws everyone 1 closer; bumping into him or terrain costs 10.'] };
  S.v5rules.green_troll = { sum: 'A tough troll who heals himself.', pts: ["Rock Throw marks the furthest hero's hex and the hexes around it: 14 there.", 'Bonk moves him up to 2 toward whoever dealt damage last and hits for 10.', 'Stink hits everyone next to him for 7 and keeps going while it hits someone.', 'Regeneration heals him 2 per hit, but hits from his rear stop it.'] };
  S.v5rules.orange_monk = { sum: 'A fast fighter. His front and his stances are deadly.', pts: ["Flurry moves him up to 2 and hits the closest hero twice for 5, or three times if he didn't need to move. Don't stand still next to him.", 'Palm Strike hits the heroes next to him in his front for 20. Stand behind him.', 'Open Stance hits everyone next to him for 17, then he takes 1 extra from each hit.', 'Counter Stance: hitting him from his front costs you 2. Hundred Fists rushes the lowest-Health hero: 2 damage 5 times.'] };
  S.v5rules.yellow_bandit = { sum: 'A slippery bandit who darts in and out.', pts: ['Lunge marks a line toward the furthest hero: 22 to everyone on it as he dashes down it.', 'Hit and Run and Throwing Knives strike, then he backs away. Chase him.', 'Ambush puts a crosshair on the lowest-Health hero. Step off it: whoever stays takes 22. Afterwards his rear takes +2.'] };
  S.v5rules.blue_golem = { sum: 'A slow stone golem with a shield.', pts: ["Stone Fist marks the closest hero's hex and every hex next to it: 21 there. Step out.", 'Bulwark: hits from his front deal 2 less until his next ability. Get behind him.', "Grind hits for 7 and sends 2 of the target's dice from their pool to the discard.", 'Avalanche hits everyone next to him for 22 and everyone else for 1. Back off.'] };
  S.v5rules.storm_herald.pts[2] = 'Its rings hit hard (16-18) but Thunderstorm, which hits everyone, is small (6). It heals 4 for every hero its rings hit.';
  S.v5rules.gale_roc.pts[1] = 'Every attack is small upwind but hits hard downwind (16-18).';
  S.v5rules.cinder_wyrm.pts[0] = 'When a card is revealed, it marks hexes with fire (16-18 damage). Step out before it acts.';
  S.v5rules.tusk_matriarch.pts[2] = 'Tusk Sweep hits her front for 17. After a Rush she is Exposed: hit her rear for +2.';
  /* ---------- Tier 1 pass 3 (user 2026-12-08): too brutal. A hero should drop after about three mistakes, not one:
     two dodgeable hits plus one hit you can't dodge is about 20 (a hero's Health). Dodgeable hits about 8, the rest about 4. ---------- */
  t2('red_knight', {}, {
    Slice: { t: 'Move up to 2 toward the closest character. Deal 4 damage.', ops: [['move', 2, 'toward'], ['dmg', 4, 'target']] },
    Thrust: { md: 8, t: 'On reveal, the line toward the closest character is marked. He thrusts along it: 8 damage to everyone on the line. He does not move.' },
    Sweep: { t: 'Deal 8 damage to each adjacent character in his front. His rear is safe.', ops: [['dmg', 8, 'adjFront']] },
    Rush: { md: 9, t: 'On reveal, the line toward the furthest character is marked. He rushes down it: 9 damage to everyone on the line, and he stops on the last free hex before where the target stood. Opening 2: his rear takes +2 next round.' } });
  t2('purple_mage', { pullDmg: 5 }, {
    Beam: { t: 'On reveal, the line toward whoever dealt damage last is marked. Deal 8 damage to the first character on it.', ops: [['markfirst', 8]] },
    Burst: { md: 7, t: "On reveal, the closest character's hex and every hex next to it are marked. Marked hexes take 7 damage." },
    Blip: { t: 'Teleport next to the furthest character, then deal 2 damage to every adjacent character. Opening 2: his rear takes +2 next round.', ops: [['tpadj'], ['dmg', 2, 'adjB']] },
    Pull: { t: 'Push every character 1 toward him. A character who hits him or terrain takes 5.' } });
  t2('green_troll', { stinkDmg: 3 }, {
    'Rock Throw': { md: 7, t: "On reveal, the furthest character's hex and every hex next to it are marked. Marked hexes take 7 damage, and the target can't use yellow dice next round." },
    Bonk: { t: 'Move up to 2 toward whoever dealt damage last. Deal 5 damage.', ops: [['move', 2, 'toward'], ['dmg', 5, 'target']] },
    Stink: { t: 'Deal 3 damage to every adjacent character. If any are hit, Stink stays and is recast with the next boss ability.' } });
  t2('orange_monk', {}, {
    Flurry: { t: "Move up to 2 toward the closest character. Deal 2 damage twice, or three times if he didn't need to move.", ops: [['move', 2, 'toward'], ['dmg', 2, 'target', 2, 'still', 3]] },
    'Palm Strike': { t: 'Deal 8 damage to each adjacent character in his front. His rear is safe.', ops: [['dmg', 8, 'adjFront']] },
    'Open Stance': { t: 'Deal 7 damage to every adjacent character. Until his next ability he takes 1 extra damage from each hit.', ops: [['dmg', 7, 'adjB'], ['bstatus', 'open']] },
    'Hundred Fists': { t: 'Move up to 3 toward the character with the lowest Health. Deal 1 damage 5 times.', ops: [['move', 3, 'toward'], ['dmg', 1, 'target', 5]] } });
  t2('yellow_bandit', {}, {
    Lunge: { md: 8, t: 'On reveal, the line toward the furthest character is marked. He dashes down it: 8 damage to everyone on the line, and he stops on the last free hex before where the target stood.' },
    'Hit and Run': { t: 'Deal 4 damage to the closest character, then move up to 3 away from them.', ops: [['dmg', 4, 'target'], ['move', 3, 'away']] },
    'Throwing Knives': { t: 'Deal 2 damage to whoever dealt damage last, then move up to 2 away from them.', ops: [['dmg', 2, 'target'], ['move', 2, 'away']] },
    Ambush: { t: 'On reveal, a crosshair marks the hex of the character with the lowest Health. He appears on it: a character still there takes 9 and is pushed 1; characters next to him take 2. Opening 2: his rear takes +2 next round.', ops: [['leap', 9, 2]] } });
  t2('blue_golem', {}, {
    'Stone Fist': { md: 8, t: "On reveal, the closest character's hex and every hex next to it are marked. Marked hexes take 8 damage. He does not move." },
    Grind: { t: 'Deal 4 damage to whoever dealt damage last. They move 2 dice from their pool to their discard.', ops: [['dmg', 4, 'target'], ['grind']] },
    Avalanche: { t: 'Deal 9 damage to characters next to him and 1 to everyone else.', ops: [['dmg', 9, 'adjB'], ['dmg', 1, 'others']] } });
  S.v5rules.red_knight.pts = ['Slice moves him up to 2 toward the closest hero and hits for 4.', 'Thrust and Rush mark a line on reveal: step off it or take 11-12. Thrust stays put; Rush sends him down the line. After Rush his rear takes +2 next round.', 'Sweep hits the heroes next to him in his front for 11. Stand behind him.'];
  S.v5rules.purple_mage.pts = ['Beam marks a line toward whoever dealt damage last: the first hero on it takes 11.', "Burst marks the closest hero's hex and every hex next to it: 10 there. Spread out and step off.", 'Blip teleports him next to the furthest hero (2 to those next to him); then his rear takes +2.', 'Pull draws everyone 1 closer; bumping into him or terrain costs 5.'];
  S.v5rules.green_troll.pts = ["Rock Throw marks the furthest hero's hex and the hexes around it: 10 there.", 'Bonk moves him up to 2 toward whoever dealt damage last and hits for 5.', 'Stink hits everyone next to him for 3 and keeps going while it hits someone.', 'Regeneration heals him 2 per hit, but hits from his rear stop it.'];
  S.v5rules.orange_monk.pts = ["Flurry moves him up to 2 and hits the closest hero twice for 2, or three times if he didn't need to move. Don't stand still next to him.", 'Palm Strike hits the heroes next to him in his front for 11. Stand behind him.', 'Open Stance hits everyone next to him for 10, then he takes 1 extra from each hit.', 'Counter Stance: hitting him from his front costs you 2. Hundred Fists rushes the lowest-Health hero: 1 damage 5 times.'];
  S.v5rules.yellow_bandit.pts = ['Lunge marks a line toward the furthest hero: 11 to everyone on it as he dashes down it.', 'Hit and Run and Throwing Knives strike, then he backs away. Chase him.', 'Ambush puts a crosshair on the lowest-Health hero. Step off it: whoever stays takes 12. Afterwards his rear takes +2.'];
  S.v5rules.blue_golem.pts = ["Stone Fist marks the closest hero's hex and every hex next to it: 11 there. Step out.", 'Bulwark: hits from his front deal 2 less until his next ability. Get behind him.', "Grind hits for 4 and sends 2 of the target's dice from their pool to the discard.", 'Avalanche hits everyone next to him for 12 and everyone else for 1. Back off.'];
  /* ---------- Mistakes ladder (user 2026-12-08): Tier 1 two dodgeable hits drop a hero (about 11 each); Tier 2 one dodgeable hit
     almost drops a hero (16-18 of 20 Health); Tier 3 one drops a hero unless Health was boosted; Tier 4+ one drops any hero without
     a lot of Armor and support. Hits you can't dodge stay about 4-5. ---------- */
  function setHit(id, card, n, val, txtFrom, txtTo) { var b = boss(id), c = b.cards.filter(function (x) { return x.n === card; })[0]; if (val.md != null) c.md = val.md; if (val.ops) c.ops = val.ops; if (txtFrom) c.t = c.t.replace(txtFrom, txtTo); }
  setHit('red_knight', 'Thrust', 0, { md: 11 }, '8 damage', '11 damage');
  setHit('red_knight', 'Sweep', 0, { ops: [['dmg', 11, 'adjFront']] }, '8 damage', '11 damage');
  setHit('red_knight', 'Rush', 0, { md: 12 }, '9 damage', '12 damage');
  setHit('purple_mage', 'Beam', 0, { ops: [['markfirst', 11]] }, '8 damage', '11 damage');
  setHit('purple_mage', 'Burst', 0, { md: 10 }, 'take 7', 'take 10');
  setHit('green_troll', 'Rock Throw', 0, { md: 10 }, 'take 7', 'take 10');
  setHit('orange_monk', 'Palm Strike', 0, { ops: [['dmg', 11, 'adjFront']] }, '8 damage', '11 damage');
  setHit('orange_monk', 'Open Stance', 0, { ops: [['dmg', 10, 'adjB'], ['bstatus', 'open']] }, '7 damage', '10 damage');
  setHit('yellow_bandit', 'Lunge', 0, { md: 11 }, '8 damage', '11 damage');
  setHit('yellow_bandit', 'Ambush', 0, { ops: [['leap', 12, 2]] }, 'takes 9', 'takes 12');
  setHit('blue_golem', 'Stone Fist', 0, { md: 11 }, 'take 8', 'take 11');
  setHit('blue_golem', 'Avalanche', 0, { ops: [['dmg', 12, 'adjB'], ['dmg', 1, 'others']] }, '9 damage', '12 damage');
  setHit('storm_herald', 'Lightning Bolt', 0, { ops: [['ring', 17, 3, 9]] }, '20 damage', '17 damage');
  setHit('storm_herald', 'Rolling Thunder', 0, { ops: [['ring', 18, 1, 1]] }, '30 damage', '18 damage');
  setHit('storm_herald', 'Static Field', 0, { ops: [['ring', 16, 2, 3]] }, '18 damage', '16 damage');
  setHit('gale_roc', 'Gale Feathers', 0, { ops: [['wind', 2, 16]] }, 'or 23', 'or 16');
  setHit('gale_roc', 'Gust', 0, { ops: [['wind', 2, 17], ['blow']] }, 'or 26', 'or 17');
  setHit('gale_roc', 'Tempest', 0, { ops: [['wind', 3, 18], ['blow']] }, 'or 29', 'or 18');
  setHit('gale_roc', 'Dive', 0, { ops: [['move', 4, 'toward'], ['dive', 5, 16]] }, 'or 20', 'or 16');
  setHit('cinder_wyrm', 'Flame Line', 0, { md: 17 }, 'deal 20', 'deal 17');
  setHit('cinder_wyrm', 'Ring of Fire', 0, { md: 17 }, 'deal 20', 'deal 17');
  setHit('cinder_wyrm', 'Meteor', 0, { md: 16 }, 'deal 18', 'deal 16');
  setHit('cinder_wyrm', 'Inferno', 0, { md: 18 }, 'deal 21', 'deal 18');
  setHit('siege_ogre', 'Smash', 0, { ops: [['split', 9]] }, 'Deal 10 split damage. Alone, the target takes 20.', 'Deal 9 split damage. Alone, the target takes 18.');
  setHit('siege_ogre', 'Ground Pound', 0, { ops: [['dmg', 12, 'tAdj']] });      // 16 took careful pairs to 58%: grouping for Smash, they both ate it
  setHit('siege_ogre', 'Earthshaker', 0, { ops: [['split', 9]] }, 'Deal 14 split damage. Alone, the target takes 28.', 'Deal 9 split damage. Alone, the target takes 18.');
  setHit('tusk_matriarch', 'Tusk Sweep', 0, { ops: [['dmg', 17, 'adjFront']] }, '20 damage', '17 damage');
  setHit('tusk_matriarch', 'Gore', 0, { ops: [['move', 2, 'toward'], ['dmg', 6, 'target']] }, '9 damage', '6 damage');
  setHit('siege_ogre', 'Earthshaker', 0, { ops: [['quake', 8]] });      // user 2026-12-08: spread, not split
  boss('siege_ogre').cards.filter(function (c) { return c.n === 'Earthshaker'; })[0].t = 'Deal 8 damage to the target. The quake spreads through every character touching it: each takes 8, plus 8 more for each other hit character next to them. Spread out! Opening 2: its rear takes +2 next round.';
  boss('siege_ogre').blurb = 'Split and spread. Does not move, but turns to face its target. Smash is split between the target and everyone next to it (a lone target takes double), so group up; Earthshaker spreads through every hero touching its target and hits harder for each neighbor, so spread out. Earthshaker leaves its rear open.';
  S.v5rules.siege_ogre = { sum: 'A huge ogre. It never moves, but turns to face its target.', pts: ['Smash is split: the target and everyone next to them share it. Alone, the target takes 18. Group up.', 'Earthshaker spreads through every hero touching its target: 8 each, plus 8 per hit neighbor. Spread out!', 'Ground Pound hits the furthest hero and everyone next to them for 12.', 'Earthshaker leaves it Exposed: hit its rear for +2 next round.'] };
  /* Tier 3 Boss Tier drops (Tier 4.5) on the v5 curve (proposed 2026-12-08, tools/v5drops.js). v4.7 damage drops measured 1.3-3.4x.
     Armor drops lowered below (user 2026-12-08); Cauterizing Sigil kept. */
  patch('runic_blade', { t: "Deal 3(+2R) damage. Mark the target's hex: at the end of the round, an enemy still on it takes 3 more.", fx: { d: 3, r: 2, stay: 3 } });      // 0.94
  patch('rune_staff', { t: "Deal 3(+2R) damage. Mark the target's hex: at the end of the round, an enemy still on it takes 3 more.", fx: { d: 3, r: 2, stay: 3 } });      // about 1.1 (was 7(+2R): 2.66)
  patch('rune_step', { t: 'Teleport to an empty hex up to 3 away. Your next attack this round deals +4 damage.', fx: { sp: 'teleport', tp: 3, nx: [4, 0, 0] } });      // 0.87 (was +6: 1.46)
  patch('magma_maul', { t: 'Deal 7(+4R) damage.', fx: { d: 7, r: 4 } });      // about 1.0 (was 9(+15R): 2.35)
  patch('fire_bolt', { t: 'Deal 6 damage.', fx: { d: 6 } });      // about 1.1 (was 7: 1.58)
  patch('molten_burst', { t: 'Deal 5(+2R) damage to every enemy within 2 of you.', fx: { d: 5, r: 2, aoe: 2 } });      // about 1.1 on one enemy (was 11(+2R): 3.39)
  patch('meteor_fist', { t: 'Deal 5(+4R) damage.', fx: { d: 5, r: 4 } });      // about 1.1 (was 5(+10R): 2.11)
  patch('star_bow', { t: 'Charge. Deal 5(+4R) damage.', fx: { d: 5, r: 4 } });      // about 1.0 (was 6(+10R): 2.33)
  patch('nova', { t: 'Deal 18 damage to every enemy within 2 of you.', fx: { d: 18, aoe: 2 } });      // about 1.0 (was 11: 0.52)
  patch('branding_iron', { t: 'Deal 4 damage. If the target moves this round, deal 3 more.', fx: { d: 4, ifMoves: 3 } });      // about 1.06 (was 5 +5: 1.96)
  patch('eruption_strike', { t: 'Deal 11 damage to a target 1 hex away, 8 to one 2 hexes away, or 5 to one 3 hexes away.' });      // about 1.0 (was 10/7/4: 0.85); amounts in app.js 'eruption'
  patch('shard_knife', { t: 'Deal 5(+R) damage. Chain.', fx: { d: 5, r: 1, chain: true } });      // about 0.92 (was 7(+R): 1.70)
  patch('prism_lance', { t: 'Deal 6(+4R) damage.', fx: { d: 6, r: 4 } });      // about 1.0 (was 9(+15R): 2.87)
  patch('shatterpoint', { t: 'Your next attack this round deals +7 damage and ignores Hardened.', fx: { sp: 'pierce', nx: [7, 0, 0] } });      // about 0.87 (was +9: 1.36)
  /* Tier 3 Armor drops lowered (user 2026-12-08) to sit with the Warrior and Cleric support lines; to compare against the v5 Pool actions later */
  patch('juggernaut_plate', { t: 'Gain 5(+B) Armor this round.', fx: { ar: 5, b: 1 } });      // was 9(+B)
  patch('star_aegis', { t: 'Gain 4(+B) Armor this round. If you soak this round, you are not Starstruck.', fx: { ar: 4, b: 1, noStar: true } });      // was 8(+B)
  patch('warding_rune', { t: 'Gain 3(+B) Armor this round. Linger.', fx: { ar: 3, b: 1, linger: true } });      // was 7(+6B)
  patch('mirror_shard', { t: 'You or an ally within 1-3 gains 4(+B) Armor this round.', fx: { sp: 'allyArmor', aar: 4, b: 1 } });      // was 6(+8B)
  patch('obsidian_plate', { t: 'Gain 1(+B) Armor this round, +1 for every 2 dice in your discard (up to +4).', fx: { ar: 1, b: 1, arPerDiscard: [0.5, 4] } });      // was 2(+B), +1 per die up to +8
  /* ---------- Tier 3 bosses for v5 (draft 2026-12-08): Facing and an Opening; mistakes ladder: a dodgeable hit (22-24) drops a 20-Health hero
     unless Health was boosted (one Brawler's Pit: +10); hits that can't be dodged about 4-5. Measured with Tier 3 gear, +10 Health, no potions. ---------- */
  t2('rune_warden', { hp: 70, blurb: 'Damage areas and delayed attack. Never moves, but turns to face the closest hero. Every card marks hexes and Lingers, so the runes explode again at the end of the next round: find a hex clear of both layers. The runes are deadly. It heals 3 for each hero its marked hexes hit. Doom Sigil leaves its rear open.' }, {
    'Rune Line': { faceRev: 'closest', md: 23, t: 'When revealed: mark a line of hexes from the Rune Warden through the target to the arena edge. Deal 4 damage. Marked hexes deal 23 damage. Linger.', ops: [['dmg', 4, 'target'], ['marks']] },
    'Rune Circle': { md: 23, t: "When revealed: mark the target's hex and every hex adjacent to it. Deal 4 damage. Marked hexes deal 23 damage. Linger.", ops: [['dmg', 4, 'target'], ['marks']] },
    'Far Runes': { faceRev: 'closest', md: 22, t: 'When revealed: mark every hex 3 or more hexes from the Rune Warden. Deal 3 damage. Marked hexes deal 22 damage. Linger.', ops: [['dmg', 3, 'all'], ['marks']] },
    'Near Runes': { faceRev: 'closest', md: 6, t: 'When revealed: mark every hex adjacent to the Rune Warden. Deal 3 damage. Marked hexes deal 6 damage. Linger.', ops: [['dmg', 3, 'all'], ['marks']] },
    'Doom Sigil': { faceRev: 'closest', md: 24, opening: 2, t: "When revealed: mark every character's hex. Deal 5 damage. Marked hexes deal 24 damage. Linger. Opening 2: its rear takes +2 next round.", ops: [['dmg', 5, 'all'], ['marks']] } });
  t2('magma_colossus', { hp: 76, blurb: 'Lava floor. Each card places safe hexes (green) when revealed; when it resolves, every hero not on one takes the lava (deadly) and is Staggered. On Fault Line the furthest hero lays a trail of safe hexes as it moves. Fault Line leaves its rear open.' }, {
    'Magma Fist': { lava: 23, t: 'When revealed: safe tokens on every hex 1 or 2 from the Magma Colossus. Move 2. Deal 5 damage. Lava deals 23.', ops: [['move', 2, 'toward'], ['dmg', 5, 'target'], ['lava']] },
    'Crust Shift': { lava: 23, t: 'When revealed: safe tokens on every hex 2 or 3 from the Magma Colossus. Deal 3 damage. Lava deals 23. Then it moves 1 hex toward the closest character.', ops: [['dmg', 3, 'all'], ['lava'], ['move', 1, 'toward']] },
    'Cinder Rain': { faceRev: 'closest', lava: 23, t: 'When revealed: place one safe token on an empty hex next to each character (players choose). Deal 2 damage. Lava deals 23.', ops: [['dmg', 2, 'all'], ['lava']] },
    'Fault Line': { faceRev: 'closest', lava: 23, opening: 2, t: 'When revealed: a safe token under the furthest character; this round, every hex it moves through gets a safe token too. Deal 4 damage. Lava deals 23. Opening 2: its rear takes +2 next round.', ops: [['dmg', 4, 'all'], ['lava']] } });
  t2('comet_caller', { hp: 58, blurb: 'Soak. Never moves, but turns to face the closest hero. Each card places soak tokens (you pick the hexes). A hero on a token takes its soak damage; a token nobody stands on blasts everyone (deadly). A soaker is Starstruck until the end of the next round and takes double if they soak again. Supernova leaves its rear open.' }, {
    'Falling Star': { faceRev: 'closest', soak: [[2, 4, 23]], t: 'When revealed: place a soak token on a hex 2 from the Comet Caller. Deal 2 damage. Soak 4, blast 23.', ops: [['dmg', 2, 'all'], ['soak']] },
    'Star Beam': { faceRev: 'closest', soak: [[2, 4, 23, true]], t: 'When revealed: place a soak token on a hex 2 from the Comet Caller. Deal 2 damage. Soak 4, blast 23. The first character on the line from the Comet Caller to the token soaks it instead.', ops: [['dmg', 2, 'all'], ['soak']] },
    'Meteor Shower': { faceRev: 'closest', soak: [[1, 3, 22], [3, 3, 22]], t: 'When revealed: place a soak token next to the Comet Caller and another on a hex 3 from it. Deal 2 damage. Soak 3 each, blast 22 each.', ops: [['dmg', 2, 'all'], ['soak']] },
    'Gravity Well': { faceRev: 'closest', soak: [[1, 3, 22]], t: 'When revealed: place a soak token next to the Comet Caller. Deal 2 damage. Soak 3, blast 22.', ops: [['dmg', 2, 'all'], ['soak']] },
    Supernova: { faceRev: 'closest', soak: [[2, 6, 24]], opening: 2, t: 'When revealed: place a soak token on a hex 2 from the Comet Caller. Deal 3 damage. Soak 6, blast 24. Opening 2: its rear takes +2 next round.', ops: [['dmg', 3, 'all'], ['soak']] } });
  t2('earth_juggernaut', { hp: 68, blurb: 'Boss movement. It is Hardened (half damage from attacks), but its own fire tokens hurt it in full (7). Tokens stay until Detonate, and whenever a card resolves a hero standing on one takes 22 (deadly): lead it onto its cracks and keep off them yourself. Detonate leaves its rear open.' }, {
    'Seismic Slam': { t: "Move 3 toward the target. Deal 5 damage. Then place a fire token on every hex in a line from the Earth Juggernaut through the target's hex to the arena edge.", ops: [['move', 3, 'toward'], ['dmg', 5, 'target'], ['firecheck', 22, 7], ['fireline']] },
    Brand: { t: "Move 2 toward the target. Deal 3 damage. Then place a fire token on the target's hex and on the hex behind it.", ops: [['move', 2, 'toward'], ['dmg', 3, 'target'], ['firecheck', 22, 7], ['firebrand']] },
    'Quake Stomp': { t: "When revealed: place a fire token on every character's hex. Move 1 toward the closest character. Deal 2 damage.", ops: [['move', 1, 'toward'], ['dmg', 2, 'all'], ['firecheck', 22, 7]] },
    Detonate: { opening: 2, t: "Move 1 toward the closest character. Deal 3 damage. Then place a fire token on that character's hex, and every fire token explodes: 22 damage to every hero on or next to one, 7 to the Earth Juggernaut. Then remove every fire token. Opening 2: its rear takes +2 next round.", ops: [['move', 1, 'toward'], ['dmg', 3, 'all'], ['firetarget'], ['detonate', 22, 7]] } });
  t2('crystal_sovereign', { hp: 34, blurb: 'Extra mechanic. Never moves, but turns to face the closest hero. Crystal pillars block movement and stop Crystal Lance; while any stands she is Hardened, and when a card resolves each pillar deals 8 to every hero next to it. A pillar breaks after 3 hits, whatever the damage. Resonance leaves her rear open.' }, {
    'Crystal Lance': { md: 23, t: 'When revealed: mark a line of hexes from the Crystal Sovereign through the target to the arena edge, stopping at the first pillar. Deal 4 damage. Marked hexes deal 23 damage.', ops: [['dmg', 4, 'target'], ['marks'], ['pulse', 8]] },
    'Prism Wall': { faceRev: 'closest', t: 'Deal 3 damage. Then place a crystal pillar on an empty hex next to the Crystal Sovereign (players choose).', ops: [['dmg', 3, 'all'], ['pulse', 8], ['pillar', 1]] },
    'Shard Spire': { faceRev: 'closest', t: 'Deal 3 damage. Then place a crystal pillar on an empty hex 3 from the Crystal Sovereign (players choose).', ops: [['dmg', 3, 'all'], ['pulse', 8], ['pillar', 3]] },
    Resonance: { faceRev: 'closest', opening: 2, t: 'Deal 4 damage. The Crystal Sovereign heals 3 for each pillar standing. Then place one pillar next to it and one 3 hexes from it. Opening 2: her rear takes +2 next round.', ops: [['dmg', 4, 'all'], ['pulse', 8], ['pillarheal', 3], ['pillar', 1], ['pillar', 3]] } });
  /* ---------- v5 theme actions replace Tier 0-3 boss drops (Drop mapping tab, user 2026-12-08/09; numbers from tools/v5newdrops.js,
     1.00 = on the curve). A cap names what it caps: "(up to +4 damage)" (user 2026-12-09). ---------- */
  function nd(id, o) { o.cls = o.cls || 'boss'; A[id] = o; }
  // Tier 1 bosses (Tier 2.5 drops)
  nd('rooted_strike', { n: 'Rooted Strike', type: 'Wep', tier: 2.5, c: ['gte', 5], rg: [1, 1], t: "Deal 2(+2R) damage, +2 if you haven't moved this round.", fx: { d: 2, r: 2, still: 2 } });      // 0.95
  nd('bulwark_stance', { n: 'Bulwark Stance', type: 'Item', tier: 2.5, c: ['gte', 4], t: 'Gain half [?], rounded up (+B) Armor this round.', fx: { arHalfV: true, ar: 1, b: 1 } });      // x1.09
  nd('counterweight', { n: 'Counterweight', type: 'Skill', tier: 2.5, c: 'any', t: "Once per round: set another die in your hand to 7 minus this die's value. This die stays in your hand.", fx: { sp: 'counterweight', keep: true, once: true } });
  nd('quick_draw', { n: 'Quick Draw', type: 'Wep', tier: 2.5, c: 'any', rg: [1, 1], t: 'Deal 3(+R) damage. Draw a die.', fx: { d: 3, r: 1, sp: 'draw1' } });      // 1.11
  nd('prism_cascade', { n: 'Prism Cascade', type: 'Skill', tier: 2.5, c: 'straight3', rg: [2, 4], t: 'Deal 2 damage for each die in the straight, +R.', fx: { d: 0, perDie: 2, r: 1 } });      // 0.97
  nd('second_wind', { n: 'Second Wind', type: 'Skill', tier: 2.5, c: 'diff3', t: 'Heal yourself for half the difference between the two dice, rounded down (+B). Linger.', fx: { sp: 'secondwind', b: 1, linger: true } });      // x1.17
  nd('pinning_shot', { n: 'Pinning Shot', type: 'Wep', tier: 2.5, c: ['eq', 5], rg: [2, 4], t: "Deal 4(+R) damage. The boss is Slowed: its moves this round are 2 shorter (never below 1).", fx: { d: 4, r: 1, sp: 'slow2' } });      // 0.98 (the Slow not counted)
  nd('rhythm_band', { n: 'Rhythm Band', type: 'Trinket', tier: 2.5, t: 'Equipped: a Chain repeat may use a die one higher or lower than it needs.', fx: { eq: {}, rhythm: 1 } });
  nd('needle', { n: 'Needle', type: 'Wep', tier: 2.5, c: ['eq', 1], rg: [1, 1], t: 'Deal 3(+R) damage, +3 if you moved this round.', fx: { d: 3, r: 1, moved: [3, 0] } });      // 1.09
  nd('free_step', { n: 'Free Step', type: 'Item', tier: 2.5, c: ['eq', 1], e: 0, t: 'Move up to 2. Costs 0 Energy.', fx: { mv: 2 } });
  nd('flurry_blade', { n: 'Flurry Blade', type: 'Wep', tier: 2.5, c: 'any', rg: [1, 1], t: 'Deal 3(+R) damage. Chain.', fx: { d: 3, r: 1, chain: true } });      // 0.85
  nd('shadow_slip', { n: 'Shadow Slip', type: 'Skill', tier: 2.5, c: 'doubles', t: "Teleport to an empty hex in the boss's rear within 3.", fx: { sp: 'teleport', tp: 3, rearTp: true } });
  nd('bone_pile', { n: 'Bone Pile', type: 'Wep', tier: 2.5, c: 'any', rg: [1, 1], t: 'Deal 1(+R) damage, +1 for every 2 dice in your discard (up to +4 damage).', fx: { d: 1, r: 1, dmgPerDisc: [0.5, 4] } });      // 0.98
  nd('lockstep', { n: 'Lockstep', type: 'Skill', tier: 2.5, c: 'pair7', t: 'You and every ally next to you gain 3(+B) Armor this round.', fx: { ar: 3, b: 1, allyArSame: true } });      // x0.82 counting only you
  // Tier 2 bosses (Tier 3.5 drops)
  nd('resonance', { n: 'Resonance', type: 'Trinket', tier: 3.5, t: 'Equipped: when one of your Linger attacks resolves again, it deals +2 damage.', fx: { eq: {}, reson: 2 } });      // set by hand
  nd('sanctuary', { n: 'Sanctuary', type: 'Skill', tier: 3.5, c: 'even', t: 'Heal every ally next to you for 3(+B). Linger.', fx: { sp: 'sanctuary', hlA: 3, b: 1, linger: true } });      // x1.06
  nd('volley', { n: 'Volley', type: 'Wep', tier: 3.5, c: 'odd', rg: [3, 5], t: 'Deal 3(+2R) damage. Only from 3 hexes or more.', fx: { d: 3, r: 2 } });      // 0.93
  nd('hunters_mark', { n: "Hunter's Mark", type: 'Wep', tier: 3.5, c: ['eq', 6], rg: [2, 4], t: 'Deal 5(+2R) damage. This round, your ranged attacks deal +1 for each hex past 2 to their target.', fx: { d: 5, r: 2, markHex: true } });      // 1.07
  nd('grappling_hook', { n: 'Grappling Hook', type: 'Item', tier: 3.5, c: 'odd', t: 'Move an ally within 3 up to 2 hexes.', fx: { sp: 'grapple' } });
  nd('reckless_charge', { n: 'Reckless Rush', type: 'Skill', tier: 3.5, c: 'diff3', t: 'Move up to the difference between the two dice, then deal 2(+R) damage to an enemy next to you.', fx: { mvDiff: true, mvFirst: true, d: 2, r: 1, drg: [1, 1] } });      // 0.87
  nd('shared_strength', { n: 'Shared Strength', type: 'Skill', tier: 3.5, c: 'even', t: "An ally's next attack this round deals +3(+2R) damage.", fx: { sp: 'shared', sh: 3, shR: 2 } });      // 0.78 (scored as your own hit)
  nd('splitting_maul', { n: 'Splitting Maul', type: 'Wep', tier: 3.5, c: 'diff5', rg: [1, 1], t: 'Pay with a [1] and a [6]: deal 10(+2R) damage to the boss, and 5 to every add next to it.', fx: { d: 10, r: 2, addsNear: 5 } });      // 1.00 (adds not counted)
  nd('anchor_stance', { n: 'Anchor Stance', type: 'Item', tier: 3.5, c: 'even', t: "Gain 3(+B) Armor this round. You are Steady this round.", fx: { ar: 3, b: 1, noPush: true } });      // x1.06
  nd('intervene', { n: 'Intervene', type: 'Skill', tier: 3.5, c: 'pair7', t: 'Move up to 2, next to an ally. This round, boss abilities that target that ally alone target you instead.', fx: { mv: 2, sp: 'intervene' } });
  nd('unbridled', { n: 'Unbridled', type: 'Wep', tier: 3.5, c: 'any', rg: [1, 1], t: 'Spend all your remaining Energy (this action included): deal 3 damage for each Energy spent (+2R).', fx: { d: 0, dumpE: 3, r: 2 } });      // 0.85
  nd('iron_lungs', { n: 'Iron Lungs', type: 'Trinket', tier: 3.5, t: 'Equipped: when an action spends all your remaining Energy, gain 2 Armor this round for each Energy spent.', fx: { eq: {}, lungs: 2 } });      // set by hand
  patch('ember_blade', { c: ['gte', 5], t: 'Deal 3(+2R) damage, +2 if you moved this round.', fx: { d: 3, r: 2, moved: [2, 0] } });      // 0.98 (was [Any] 2(+2R) +2: the high-die cousin of Needle)
  // Tier 3 bosses (Tier 4.5 drops)
  nd('wind_up_hammer', { n: 'Wind-Up Hammer', type: 'Wep', tier: 4.5, c: ['cd', 9], rg: [1, 1], t: 'Deal 7 damage.', fx: { d: 7 } });      // 0.96
  nd('clockwork_charm', { n: 'Clockwork Charm', type: 'Trinket', tier: 4.5, t: 'Equipped: the first die you park on a Countdown each round counts +2.', fx: { eq: {}, hg: 2 } });
  nd('charged_lance', { n: 'Charged Lance', type: 'Wep', tier: 4.5, c: ['gte', 5], store: true, rg: [1, 2], t: 'Charge. Deal 3(+3R) damage.', fx: { d: 3, r: 3 } });      // 0.92
  nd('ember_refrain', { n: 'Ember Refrain', type: 'Trinket', tier: 4.5, t: 'Equipped: when you Refresh your dice pool, deal 8 damage to the boss and to every add next to you.', fx: { eq: {}, refrain: 8 } });      // set by hand
  nd('snake_eyes', { n: 'Snake Eyes', type: 'Wep', tier: 4.5, c: 'doubles2', rg: [1, 1], t: 'Deal 10(+3R) damage, then move up to 2.', fx: { d: 10, r: 3, mv: 2 } });      // 1.05
  nd('arcane_ladder', { n: 'Arcane Ladder', type: 'Skill', tier: 4.5, c: 'straight4', rg: [2, 4], t: 'Deal 26(+3R) damage.', fx: { d: 26, r: 3 } });      // 1.01 (Mage 1.98; hand test)
  nd('bloodied_cleave', { n: 'Bloodied Hatchet', type: 'Wep', tier: 4.5, c: 'odd', rg: [1, 1], t: 'Deal 3(+3R) damage, +3 while you are at half Health or lower.', fx: { d: 3, r: 3, low: 3 } });      // 1.02
  nd('prism_edge', { n: 'Prism Edge', type: 'Wep', tier: 4.5, c: 'any', rg: [1, 1], t: 'Deal 1 damage, +2 for each colour among the dice you have spent this round (this one included).', fx: { d: 1, perColor: 2 } });      // 0.98
  nd('called_shot', { n: 'Called Shot', type: 'Skill', tier: 4.5, c: 'any', t: 'This round, your attacks paid with a die showing the same number as this die deal +9 damage.', fx: { sp: 'called', callN: 9 } });      // 1.06 (Mage 1.68; hand test)
  // Class drop: Rally Cry replaces Taunt (the Warrior's Challenge active already works like Taunt; user 2026-12-09)
  nd('rally_cry', { n: 'Rally Cry', type: 'Skill', cls: 'Warrior', tier: 2, c: 'pair7', t: 'An ally within 3 gains 1 Energy this round.', fx: { sp: 'rallycry' } });
  /* Class drops (user 2026-12-09): only the Tier 5 versions exist in v5, under the original names (Steady Aim, not Steadier Aim).
     They drop from any Tier 4 or Tier 5 boss (for that hero's class) and the General Store's Tier 5 roll can sell them. */
  ['slice_and_dice', 'taunt', 'steady_aim', 'equilibrium', 'divine_focus', 'rage', 'booming_taunt'].forEach(function (id) { if (A[id]) A[id].v4only = true; });
  /* Class-drop numbers (user 2026-12-11, measured 2026-12-10 with tools/v5classdrops.js, Tier 5 kit 5th slot vs the best Tier 5.5 drop):
     Slice and Dice [6] 0.88 (was [Any] 1.98), Steady Aim [7!] 1.19 (was [6!] 1.27), Equilibrium twice a round 0.97 (was once 0.83),
     Divine Focus [8!] 1.09 (was [7!] 1.25); Rally Cry 1.45 and Rage 1.06 unchanged. */
  patch('slice_and_dice_nice', { n: 'Slice and Dice', classDrop: true, c: ['eq', 6], t: 'The 6 becomes two dice that sum to 6 (1 and 5, 2 and 4, or 3 and 3), in its colour. Once per round. Costs no Energy.' });
  patch('steadier_aim', { n: 'Steady Aim', classDrop: true, c: ['cd', 7] });
  patch('balance', { n: 'Equilibrium', classDrop: true, t: 'Raise or lower the cost die by 2. It stays in your hand. Twice per round. Costs no Energy.' });
  A.balance.fx = { sp: 'adjust2', keep: true, perRound: 2 };
  patch('divine_fervor', { n: 'Divine Focus', classDrop: true, c: ['cd', 8] });
  patch('rage_moar', { n: 'Rage', classDrop: true });
  patch('rally_cry', { tier: 5, e: 0, classDrop: true, t: 'An ally within 3 gains 1 Energy this round. Costs no Energy.' });      // the Tier 5 version: free, like the other class drops (0-Energy actions once per round)
  S.v5classDrops = { Rogue: 'slice_and_dice_nice', Warrior: 'rally_cry', Archer: 'steadier_aim', Mage: 'balance', Cleric: 'divine_fervor', Barbarian: 'rage_moar' };
  patch('obsidian_plate', { t: 'Gain 1(+B) Armor this round, +1 for every 2 dice in your discard (up to +4 Armor).' });
  /* Caps name what they cap (user 2026-12-09) */
  patch('ward_stone', { t: 'Equipped: gain 1 Armor for every die in your discard (up to +8 Armor).' });
  patch('hold_die', { t: "Mage passive: keep this die for next round if you don't spend it (up to 2 dice). Tap a held die again to let it go." });
  var NEWDROPS = {
    red_knight: ['rooted_strike', 'bulwark_stance', 'charge', 'counterweight'],
    purple_mage: ['quick_draw', 'void_orb', 'prism_cascade', 'blip'],
    green_troll: ['troll_club', 'troll_hide', 'second_wind', 'pinning_shot'],
    orange_monk: ['monks_knuckles', 'hand_wraps', 'rhythm_band', 'hundred_fists'],
    yellow_bandit: ['needle', 'free_step', 'flurry_blade', 'shadow_slip'],
    blue_golem: ['bone_pile', 'golem_core', 'lockstep', 'salvage'],
    storm_herald: ['resonance', 'thunder_gauntlet', 'sanctuary', 'rolling_thunder'],
    gale_roc: ['volley', 'hunters_mark', 'feather_cloak', 'grappling_hook'],
    cinder_wyrm: ['ember_blade', 'reckless_charge', 'fireproof_cloak', 'shared_strength'],
    siege_ogre: ['splitting_maul', 'boulder_sling', 'anchor_stance', 'intervene'],
    tusk_matriarch: ['unbridled', 'hunting_bow', 'iron_lungs', 'tusk_charge'],
    rune_warden: ['runic_blade', 'wind_up_hammer', 'warding_rune', 'clockwork_charm'],
    magma_colossus: ['charged_lance', 'ember_refrain', 'obsidian_plate', 'molten_burst'],
    comet_caller: ['snake_eyes', 'star_bow', 'star_aegis', 'arcane_ladder'],
    earth_juggernaut: ['branding_iron', 'cauterizing_sigil', 'juggernaut_plate', 'bloodied_cleave'],
    crystal_sovereign: ['shard_knife', 'prism_edge', 'mirror_shard', 'called_shot']
  };
  for (var bid in NEWDROPS) { var bb = boss(bid), old = bb.drops.slice(); bb.drops = NEWDROPS[bid]; bb.v47drops = old; }
  /* ---------- Tier 4 bosses for v5 (draft 2026-12-09): one Opening 3 card each; mistakes ladder: a hit you can step out of (34) drops a 30-Health
     hero; a split deals 36 to a lone hero; tank-busters (a move-then-hit on one hero, which melee can't really dodge) are Heavy 18-20, about
     60% of base Health, so Armor and Challenge matter; unavoidable hits 5-10.
     Measured with Tier 3 gear + Smith pips, base Health 30, 2 Greater Healing Potions each. ---------- */
  t2('plague_abbot', { hp: 74, blurb: 'Facing, splits and Attrition 1. He walks toward his target and turns to face it. Plague Smash and Pestilence are split between the target and everyone next to it; a lone target takes double (36) and he heals 6. Every character a split hits gains Blight. Contagion is a Cleave: everyone in his front within 2 is hit and gains Blight. Miasma gives Blight to everyone standing next to another character. Blight halves healing; at 3 Blight a character is Overcome: 6 damage (Armor applies) and Staggered. Every character loses 1 Health at the end of each round. Pestilence leaves his rear open.' }, {
    'Plague Smash': { t: 'Move up to 3 toward the target. Deal 18 split damage (alone: 36). Every character it hits gains 1 Blight.', ops: [['move', 3, 'toward'], ['split', 18, 'blight']] },
    Contagion: { t: 'Cleave. Deal 7 damage to the target and to every other character in front of the Plague Abbot within 2. Every character hit gains 1 Blight.', ops: [['cleave', 7, 2, 'blight']] },
    Miasma: { t: 'Deal 4 damage to every character. Every character adjacent to another character gains 1 Blight.', ops: [['dmg', 4, 'all'], ['blightAdj']] },
    Pestilence: { opening: 3, t: 'Move up to 3 toward the target. Every character gains 1 Blight. Then deal 18 split damage (alone: 36), which gives no further Blight. Opening 3: his rear takes +3 next round.', ops: [['move', 3, 'toward'], ['blightAll'], ['split', 18]] } });
  t2('eclipse_oracle', { hp: 92, eclipsed: [10, 6], blurb: 'Soak and Shadow. Never moves. When a card is revealed she turns to face whoever has the most Shadow (none: the closest). Her cards place soak tokens; a soaker gains 1 Shadow, and a token nobody stands on blasts everyone (30-34, deadly). At 3 Shadow a character is Eclipsed: 10 damage (Armor applies) and she heals 6. Shadow Lance is a Cleave on the most Shadow and leaves her rear open (Opening 3).' }, {
    'Umbral Orb': { soak: [[2, 6, 34]], t: 'When revealed: place a soak token on a hex 2 from the Eclipse Oracle (players choose). Deal 2 damage. Soak 6, blast 34.' },
    'Shadow Lance': { opening: 3, t: 'Cleave. Deal 10 damage to the character with the most Shadow (ties: players choose) and to every other character in front of the Eclipse Oracle within 4. Opening 3.', ops: [['cleave', 10, 4]] },
    'Twin Moons': { soak: [[1, 5, 30], [3, 5, 30]], t: 'When revealed: place a soak token next to the Eclipse Oracle and another on a hex 3 from it. Deal 2 damage. Soak 5 each, blast 30 each.' },
    Eclipse: { t: 'Deal 4 damage to every character, plus 4 for each Shadow they have. Then every character\'s Shadow goes back to 0.', ops: [['eclipse', 4, 4]] } });
  t2('powder_baron', { hp: 144, bombs: { dmg: 16, boss: 16, fuse: 2 }, blurb: 'Facing, Heavy and moving bombs. He walks toward his target and turns to face it. Lit Keg and Powder Storm light bombs when revealed. After each of his abilities every bomb crawls 1 hex toward the closest character; a bomb explodes at the end of the round after it was lit, or at once when any attack hits it: 16 damage to every character next to it (Armor applies) and 16 to the Powder Baron if he is next to it. A blast sets off bombs next to it. Tap a bomb to aim at it. Maul Slam is Heavy (20): if more than half gets through Armor, the target is Staggered. Powder Storm leaves his rear open.' }, {
    'Maul Slam': { t: 'Move up to 3 toward the target. Heavy: deal 20 damage.', ops: [['move', 3, 'toward'], ['heavy', 20]] },
    'Sweeping Fuse': { t: 'Move up to 2 toward the target. Cleave: deal 7 damage to the target and to every other character in front of the Powder Baron within 1.', ops: [['move', 2, 'toward'], ['cleave', 7, 1]] },
    'Powder Storm': { opening: 3 } });
  t2('basilisk_matron', { hp: 125, blurb: 'Facing and Tail. Her front petrifies and her rear lashes. Petrifying Gaze turns her to the closest character when revealed and again when it resolves, then hits everyone in her front within 4 (14) and gives them Stone. Tail Lash hits everyone in her rear within 2 (34, deadly) and doesn\'t turn her. Serpent\'s Coil hits her front and rear within 3 (34). At 3 Stone a character is Petrified: Staggered, and can\'t move next round (others can still move them). Her flanks are the safe ground. Coil Strike lunges at the furthest hero (Heavy 20) and leaves her rear open.' }, {
    'Petrifying Gaze': { t: 'When revealed, and again when it resolves: she turns to face the closest character. Deal 14 damage to every character in her front within 4; each gains 1 Stone.', ops: [['zone', 'front', 14, 4, 'stone']] },
    'Tail Lash': { t: 'Tail: deal 34 damage to every character in her rear within 2. She doesn\'t turn.', ops: [['zone', 'rear', 34, 2]] },
    'Coil Strike': { opening: 3, t: 'Move up to 6 toward the target. Heavy: deal 20 damage. Opening 3: her rear takes +3 next round.', ops: [['move', 6, 'toward'], ['heavy', 20]] },
    "Serpent's Coil": { t: 'When revealed: she turns to face the furthest character. Deal 34 damage to every character in her front or her rear within 3; those in front gain 1 Stone.', ops: [['zone', 'both', 34, 3, 'stone']] } });
  t2('iron_warlord', { hp: 72, drums: { hp: 3, hits: true, bonus: 0, sunder: 1, grow: 0, heal: 1, start: 1 }, blurb: 'Facing, Heavy and Sunder, with War Drums. He walks toward his target and turns to face it. Crushing Blow is Heavy (16) and gives its target Sunder: 2 less Armor per stack (up to 3 stacks), fading by 1 in a round without a new one. Rotate who deals damage last, or use Challenge. The fight starts with one War Drum, and War Cry and Drumroll place more in the corners (3 hits to break one). Every hit he lands gives 1 more Sunder for each drum, and each drum heals him 1 at the end of every round. Drumroll hits everyone next to him or a drum, and leaves his rear open.' }, {
    'Crushing Blow': { t: 'Move up to 3 toward the target. Heavy: deal 16 damage. The target gains 1 Sunder.', ops: [['move', 3, 'toward'], ['heavy', 16, 'sunder']] },
    'Cleaving Sweep': { t: 'Move up to 2 toward the target. Cleave: deal 7 damage to the target and to every other character in front of him within 1.', ops: [['move', 2, 'toward'], ['cleave', 7, 1]] } });
  (function () { var d = boss('iron_warlord').cards.filter(function (c) { return c.n === 'Drumroll'; })[0]; d.ops = [['dmg', 14, 'drumNear']]; d.t = 'When revealed: place two War Drums the same way. Deal 14 damage to every character next to him or next to a War Drum.'; d.opening = 3; d.t += ' Opening 3: his rear takes +3 next round.'; })();
  (function () { var d = boss('powder_baron').cards.filter(function (c) { return c.n === 'Powder Storm'; })[0]; d.t += ' Opening 3: his rear takes +3 next round.'; })();
  /* ---------- Tier 4 boss drops for v5 (Tier 5.5; Drop mapping rows 76-95, user 2026-12-10). Numbers from tools/v5newdrops.js
     (1.00 = on the curve) or set by hand where the test can't hold the action. ---------- */
  nd('blood_price', { n: 'Blood Price', type: 'Skill', tier: 5.5, c: 'any', t: 'Take 3 damage. Draw 2 dice.', fx: { self: 3, sp: 'draw2' } });
  nd('low_blow', { n: 'Low Blow', type: 'Wep', tier: 5.5, c: ['lte', 2], rg: [1, 1], t: 'Deal 5(+4R) damage. Your next action this round costs 1 less Energy (not actions that spend all your remaining Energy).', fx: { d: 5, r: 4, sp: 'lowblow' } });      // 0.94
  nd('shadow_pair', { n: 'Shadow Pair', type: 'Wep', tier: 5.5, c: 'doubles', rg: [1, 1], t: "Deal 4(+4R) damage, doubled if you are in the boss's rear.", fx: { d: 4, r: 4, rearX: 2 } });      // 1.16
  nd('arcane_surge', { n: 'Arcane Surge', type: 'Skill', tier: 5.5, c: 'sum15', rg: [2, 4], t: 'Pay with 3 or 4 dice that sum to 15 or more: deal 8(+4R) damage.', fx: { d: 8, r: 4 } });      // 1.01 (Mage 1.35)
  nd('earthsplitter', { n: 'Earthsplitter', type: 'Wep', tier: 5.5, c: 'diff3', t: 'Spend all your remaining Energy (this action included): deal 4 damage for each Energy spent (+4R) to every enemy within 1.', fx: { d: 0, dumpE: 4, r: 4, aoe: 1 } });      // 0.90 (one enemy counted)
  nd('long_draw', { n: 'Long Draw', type: 'Wep', tier: 5.5, c: ['eq', 6], rg: [2, 5], t: 'Deal 3(+4R) damage, +3 for each hex past 2 to the target.', fx: { d: 3, r: 4, perHex: 3 } });      // 0.87
  nd('backstab', { n: 'Backstab', type: 'Wep', tier: 5.5, c: ['lte', 3], rg: [1, 1], t: "Deal 2(+4R) damage, tripled if you are in the boss's rear.", fx: { d: 2, r: 4, rearX: 3 } });      // 1.10
  nd('cycle_charm', { n: 'Cycle Charm', type: 'Trinket', tier: 5.5, t: 'Equipped: once per round, when you spend a [1], draw a die.', fx: { eq: {}, cycle: 1 } });
  nd('sweeping_arc', { n: 'Sweeping Arc', type: 'Wep', tier: 5.5, c: ['gte', 4], t: 'Deal 4(+4R) damage to every enemy within 1.', fx: { d: 4, r: 4, aoe: 1 } });      // 0.96 (one enemy counted)
  nd('rally_banner', { n: 'Rally Banner', type: 'Skill', tier: 5.5, c: ['gte', 4], t: 'Every ally next to you deals +3(+4R) damage on their next attack this round.', fx: { sp: 'banner', bn: 3, bnR: 4 } });      // 0.87
  nd('last_stand', { n: 'Last Stand', type: 'Skill', cls: 'Warrior', tier: 5.5, c: 'set13', t: 'Pay with 3 dice that sum to 13 or more. Taunt: boss abilities that target a specific character target you instead this round. This round, you take half damage, rounded up.', fx: { sp: 'laststand' } });      // user's idea (double Health, then halve it) written as its exact equivalent
  patch('miasma_step', { t: 'Move up to 2(+Y). Your next attack this round deals +4(+4R) damage.', fx: { mv: 2, y: 1, nx: [4, 4, 0] } });      // 1.02 (was +6(+14R))
  patch('abbots_rosary', { t: 'Equipped: your healing actions (not Consumables) heal +3, and remove 1 Blight from the target first.', fx: { eq: {}, rosary: 3 } });      // was +5
  patch('umbral_veil', { t: 'Charge. Gain 4(+B) Armor this round, and every ally next to you gains 2. If you soak this round, you take half the soak damage (rounded down).', fx: { ar: 4, b: 1, allyAr: 2, halfSoak: true } });      // x1.14 yourself (was 9(+B), allies 5)
  patch('oracles_eye', { t: 'Equipped: +1 Intellect. Once per round, you may reroll a die in your hand.', fx: { eq: { int: 1 }, rerolls: 1 } });      // was +3 Intellect, 2 rerolls
  patch('blast_shield', { t: "Take 2 damage, then gain 8(+B) Armor this round. You can't be Staggered this round.", fx: { self: 2, selfFirst: true, ar: 8, b: 1, noStagger: true } });      // user 2026-12-10: a true blast before the shield
  patch('short_fuse', { t: 'Equipped: your Countdowns need 2 less to resolve (a [12!] class active resolves at 10).', fx: { eq: {}, fuse: 2 } });      // was 3 less
  patch('gorgon_sling', { t: "Deal 3(+4R) damage, +3 if you are in the boss's flank.", fx: { d: 3, r: 4, flank: 3 } });      // 0.85 (was 6(+2R) +6)
  patch('stoneform', { t: "Spend all your Energy, this action's included. Gain 2(+B) Armor this round for each Energy spent. For the rest of the round you are Steady, and you can't move.", fx: { sp: 'stoneform', ars: 2, b: 1 } });      // was 4(+B) per Energy
  patch('iron_pauldron', { t: "Equipped: +8 Health. You can't be Staggered by Heavy hits.", fx: { eq: { hp: 8 }, noStaggerEq: true } });      // was +16
  var NEWDROPS4 = {
    plague_abbot: ['blood_price', 'low_blow', 'miasma_step', 'abbots_rosary'],
    eclipse_oracle: ['shadow_pair', 'arcane_surge', 'umbral_veil', 'oracles_eye'],
    powder_baron: ['earthsplitter', 'long_draw', 'blast_shield', 'short_fuse'],
    basilisk_matron: ['backstab', 'gorgon_sling', 'stoneform', 'cycle_charm'],
    iron_warlord: ['sweeping_arc', 'rally_banner', 'last_stand', 'iron_pauldron']
  };
  for (var bid4 in NEWDROPS4) { var bb4 = boss(bid4), old4 = bb4.drops.slice(); bb4.drops = NEWDROPS4[bid4]; bb4.v47drops = old4; }
  /* ---------- Tier 5 for v5 (draft 2026-12-10): the Peak Tyrant first. Mistakes ladder at Tier 5 (base Health 40): a hit you can step out
     of is 46 (Ground Slam's front, a rolling boulder); the tank-buster is Heavy 26 on the closest (steered by who stands closest, or
     Challenge); hits nobody can dodge are 8-10. Opening 4 (Tier 4: 3). Measured with Tier 5 General Gear, base Health 40,
     2 Supreme Healing Potions each. ---------- */
  t2('peak_tyrant', { hp: 150, boulderCrush: 46, blurb: "Mountain top, knockback and boulders, with Facing, Cleave, an Opening, a Heavy hit and Attrition 1. He holds the summit and never moves, but turns to face his target. The outer ring is the cliff edge: a character knocked past it falls and is defeated. His blows knock characters back 2, straight away from him; a character or a boulder in the way stops it (2 damage), so standing behind an ally braces them. Before each of his abilities every boulder rolls 1 hex down its line: a character in its way takes 46 and is knocked back 2. At the end of each round, every character next to a boulder is knocked back 2. Ground Slam hits everyone in front of and next to him for 46: stand in his rear or step away. Hammer Blow is Heavy (26) on the closest character. Thin air: everyone loses 1 Health at the end of every round." }, {
    'Boulder Roll': { t: 'Deal 10 damage and knock the target back 2. Then summon a boulder next to the Peak Tyrant on his facing line (the first empty hex along that line).', ops: [['dmg', 10, 'target'], ['kb', 2, 'target'], ['bsum', 'near']] },
    'Hammer Blow': { t: 'Heavy: deal 26 damage, and knock the target back 2.', ops: [['heavy', 26], ['kb', 2, 'target']] },
    'Ground Slam': { opening: 4, t: 'When revealed, he turns to face the closest character. Deal 46 damage to every character in front of and next to him, and knock them back 2. Opening 4: his rear takes +4 next round.', ops: [['zone', 'front', 46, 1], ['kb', 2, 'hit']] },
    'Boulder Hurl': { t: 'Deal 10 damage and knock the target back 2. Then summon a boulder on his facing line, as far from him as the target stood (the first empty hex closer in if that hex is taken).', ops: [['dmg', 10, 'target'], ['kb', 2, 'target'], ['bsum', 'far']] },
    Avalanche: { t: 'When revealed: summon a boulder next to the Peak Tyrant on each of the three lines of his front (the first empty hex along each line). Deal 8 damage to every character.', ops: [['dmg', 8, 'all']] } });
  /* Tide Leviathan, reworked for the table (user 2026-12-24: too much to track by hand; he stays the boss that teaches phases). One board
     that never changes: the outer ring is water. Phase 1 he hunts from six coves; phase 2 he is stranded in the center. No tide, rafts,
     current or tentacles. Tier 5 ladder: hits you can step out of 46, Heavy 26, hits nobody can dodge 8-10, Openings 4. */
  (function () {
    var b = boss('tide_leviathan'), L = { hp: 70, hp2: 112, bite: 26, spit: 10, wave: 46, spray: 8, tow: 8, breach: 46, near: 16, htIn: 24, htOut: 8, thrash: 10, tail: 46, snap: 26, roll: 46, rollOut: 10, water: 6, swept: 12, open: 4 };
    if (typeof process !== 'undefined' && process.env && process.env.LEVV) { var o = JSON.parse(process.env.LEVV); for (var k in o) L[k] = o[k]; }      // sweeps
    ['tide', 'rafts', 'tentacles', 'back', 'breachCalm'].forEach(function (f) { delete b[f]; });
    b.hp = L.hp; b.two = true; b.facing = true; b.startNear = 2; b.shore = L.water;
    var p1 = [
      { n: 'Bite', e: 3, count: 2, tg: 'closest', t: 'Cleave: ' + L.bite + ' damage to the target and every other character in his front within 1. If nobody is next to him, he spits instead: ' + L.spit + ' damage to the target.', ops: [['bite', L.bite, L.spit]] },
      { n: 'Tidal Wave', e: 3, count: 2, tg: 'all', swim: 'furthest', ahead: true, md: L.wave, t: 'When revealed: he swims 1 cove toward the furthest character, then the line straight ahead of him is marked, edge to edge. Marked hexes deal ' + L.wave + ' damage; everyone else takes ' + L.spray + '.', ops: [['marks'], ['offmarks', L.spray]] },
      { n: 'Undertow', e: 2, count: 2, tg: 'all', t: 'Every character is pulled 1 toward the closest water, then takes ' + L.tow + ' damage.', ops: [['undertow', L.tow]] },
      { n: 'Breach', e: 3, count: 2, tg: 'furthest', leapReveal: 'furthest', opening: L.open, t: "When revealed: a crosshair marks the furthest character's hex. He leaps onto it: a character still there takes " + L.breach + ' and is pushed 1; every character next to where he lands takes ' + L.near + '. He is stranded there all next round: he still acts, but he can\'t swim or turn. Opening ' + L.open + '.', ops: [['leap', L.breach, L.near]] },
      { n: 'High Tide', e: 4, count: 1, shuffle: true, tg: 'all', t: 'Shuffle. Deal ' + L.htIn + ' damage to every character in the water or next to it, and ' + L.htOut + ' to everyone else.', ops: [['shorehit', L.htIn, L.htOut]] }];
    var p2 = [
      { n: 'Thrash', e: 3, count: 2, tg: 'all', t: 'Deal ' + L.thrash + ' damage to every character, then knock each back 1.', ops: [['dmg', L.thrash, 'all'], ['kb', 1, 'hit']] },
      { n: 'Tail Sweep', e: 3, count: 2, tg: 'all', tailRev: 'furthest', t: 'When revealed: he turns his tail toward the furthest character. Tail: ' + L.tail + ' damage to every character in his rear within 3, knocked back 2.', ops: [['zone', 'rear', L.tail, 3], ['kb', 2, 'hit']] },
      { n: 'Head Snap', e: 3, count: 2, tg: 'closest', t: 'Heavy: deal ' + L.snap + ' damage to the closest character.', ops: [['heavy', L.snap]] },
      { n: 'Death Roll', e: 4, count: 1, shuffle: true, tg: 'all', opening: L.open, t: 'Shuffle. Deal ' + L.roll + ' damage to every character within 2 of him, and ' + L.rollOut + ' to everyone else. Opening ' + L.open + '.', ops: [['ring', L.roll, 1, 2], ['ring', L.rollOut, 3, 9]] }];
    b.cards = p1;
    b.phases = [{ hp: L.hp, cards: p1, coves: true, beached: false, swept: 0, shore: L.water }, { hp: L.hp2, cards: p2, coves: false, beached: true, swept: L.swept, shore: L.water }];
    b.phaseTxt = 'The water stays where it is. The middle was safe; now the edge is where you drown.';
    b.blurb = 'Two phases on one board. The outer ring is water all fight: ending the round in it costs ' + L.water + ' Health past Armor and Staggers you. Phase 1: he hunts from six coves, the corners just inside the water, and always faces the center. Breach strands him on dry land for a round: that is when you can reach his back. At 0 Health the round ends and he throws himself into the center for phase 2 (' + L.hp2 + ' Health for two). He never moves again, but his blows knock you back: swept into the water costs ' + L.swept + ' Health past Armor and Staggers you.';
  })();
  /* Twin bosses for v5 (draft 2026-12-13): the Tier 5 ladder as the Peak Tyrant. Steered and move-then-hit hits 26 (Solar Cleave,
     Sundering Blow Heavy), marks you can step off 46 (Sunfire Ring, Solar Flare, Moonbeam), phase 1 soak 14 / blast 12, tether split 24, Twin Strike 10
     from each twin, hits nobody can dodge 5-10, Openings 4. Health 35 + 30, phase 2 bonus 18 (bot 63-65% / 6-7%). Bond, Orbit, the tether and the Eclipse decks keep their rules. */
  (function () {
    var b = boss('twins'), T = { sol: 35, luna: 30, bonus: 18, cleave: 26, sunder: 26, lanceS: 14, lanceB: 12, tether: 24, theal: 10, snap: 16, swap: 10, strike: 10, open: 4, echo: 6,
      gCleave: 26, gSunder: 26, ringAll: 6, ringMark: 46, flareAll: 8, flareMark: 46, gLanceAll: 5, gLanceS: 20, gLanceB: 16, beamT: 6, beamMark: 46, pull: 10, fullS: 13, fullB: 20 };
    if (typeof process !== 'undefined' && process.env && process.env.TWV) { var o = JSON.parse(process.env.TWV); for (var k in o) T[k] = o[k]; }      // sweeps
    var tw = b.twins; b.hp = T.sol; tw.sol.hp = T.sol; tw.luna.hp = T.luna; tw.bonus = T.bonus; tw.echo = T.echo;
    function cd(list, n) { return list.filter(function (c) { return c.n === n; })[0]; }
    var c = b.cards, k;
    k = cd(c, 'Solar Cleave'); k.t = 'Sol: move up to 2 toward the target. Cleave: ' + T.cleave + ' damage to the target and every other character in his front within 1.'; k.ops = [['move', 2, 'toward'], ['cleave', T.cleave, 1]];
    k = cd(c, 'Sundering Blow'); k.t = 'Sol: move up to 3 toward the target. Heavy: ' + T.sunder + ' damage. The target gains 1 Sunder.'; k.ops = [['move', 3, 'toward'], ['heavy', T.sunder, 'sunder']];
    k = cd(c, 'Moon Lance'); k.soak = [[3, T.lanceS, T.lanceB]]; k.t = 'Luna: when revealed, place a soak token 3 from Luna (players choose). Soak ' + T.lanceS + ', blast ' + T.lanceB + '.';
    k = cd(c, 'Eclipse Tether'); k.ops = [['tether', T.tether, T.theal, T.snap]]; k.t = 'Both: when revealed, the hexes on the line between the twins are marked. The characters on them split ' + T.tether + ' damage. If nobody stands on them, the tether snaps: every character takes ' + T.snap + ', both twins heal ' + T.theal + ' and are Hardened next round. (Twins side by side: the two hexes next to both hold it.)';
    k = cd(c, 'Mirror Swap'); k.opening = T.open; k.ops = [['mswap', T.swap]]; k.t = 'Both: the twins trade places and turn to face away from each other; each deals ' + T.swap + ' to every character next to it. Opening ' + T.open + '.';
    k = cd(c, 'Twin Strike'); k.ops = [['tstrike', T.strike]]; k.t = 'Both. Shuffle. Each twin deals ' + T.strike + ' to the character closest to it (both hits if it is the same one).';
    b.cards.forEach(function (cc) { if (cc.twin === 'sol' || cc.twin === 'luna') { var other = cc.twin === 'sol' ? 'Luna' : 'Sol'; cc.t += ' Orbit: ' + other + ' steps 1 toward the closest character, turns to face them and deals ' + T.echo + ' to every character next to ' + (other === 'Luna' ? 'her' : 'him') + '.'; } });
    c = tw.sol.grief;
    k = cd(c, 'Solar Cleave'); k.t = 'Move up to 2 toward the target. Cleave: ' + T.gCleave + ' damage to the target and every other character in his front within 1.'; k.ops = [['move', 2, 'toward'], ['cleave', T.gCleave, 1]];
    k = cd(c, 'Sundering Blow'); k.t = 'Move up to 3 toward the target. Heavy: ' + T.gSunder + ' damage. The target gains 1 Sunder.'; k.ops = [['move', 3, 'toward'], ['heavy', T.gSunder, 'sunder']];
    k = cd(c, 'Sunfire Ring'); k.md = T.ringMark; k.t = 'When revealed: mark every hex next to Sol. Deal ' + T.ringAll + ' damage to every character. Marked hexes deal ' + T.ringMark + '.'; k.ops = [['dmg', T.ringAll, 'all'], ['marks']];
    k = cd(c, 'Solar Flare'); k.md = T.flareMark; k.t = "Shuffle. When revealed: mark every character's hex. Deal " + T.flareAll + ' damage to every character. Marked hexes deal ' + T.flareMark + '.'; k.ops = [['dmg', T.flareAll, 'all'], ['marks']];
    c = tw.luna.grief;
    k = cd(c, 'Moon Lance'); k.soak = [[3, T.gLanceS, T.gLanceB]]; k.t = 'When revealed: place a soak token 3 from Luna (players choose). Deal ' + T.gLanceAll + ' damage to every character. Soak ' + T.gLanceS + ', blast ' + T.gLanceB + '.'; k.ops = [['dmg', T.gLanceAll, 'all'], ['soak']];
    k = cd(c, 'Moonbeam'); k.md = T.beamMark; k.t = 'When revealed: mark a line from Luna through the target to the arena edge. Deal ' + T.beamT + ' damage to the target. Marked hexes deal ' + T.beamMark + '.'; k.ops = [['dmg', T.beamT, 'target'], ['marks']];
    k = cd(c, 'Lunar Pull'); k.t = 'Deal ' + T.pull + ' damage to every character, then pull everyone 1 toward Luna (5 damage if blocked).'; k.ops = [['dmg', T.pull, 'all'], ['pull']];
    k = cd(c, 'Full Moon'); k.soak = [[1, T.fullS, T.fullB], [3, T.fullS, T.fullB]]; k.t = 'Shuffle. When revealed: a soak token next to Luna and one 3 from her. Soak ' + T.fullS + ' each, blast ' + T.fullB + ' each.';
  })();
  /* Stonehide Behemoth for v5 (draft 2026-12-13): the endurance fight on the Tier 5 ladder. Under v5 rules the v4.7 numbers won 15%:
     Tremor, Rockslide and rising Attrition (hits nobody can dodge) wore 40-Health heroes down. Here: hits on everyone 6-8, Reinforce
     (next to him, step out; 2 copies) 46, Rockslide marks every hero's hex (46), Heavy 26 / 30, Crushed +6 a stack, Health 75 for two
     (bot 64-67% / 18-19%, 12 rounds). Plating, stages and Tremor's discard keep their rules. */
  (function () {
    var b = boss('behemoth'), V = { hp: 75, grind: 26, crushed: 6, sweep: 16, tremor: 6, reinf: 46, reinfBreak: 16, rock: 8, rockMark: 46, reinfN: 2, stomp: 30, stompAdj: 6, att: [1, 2, 3] };
    if (typeof process !== 'undefined' && process.env && process.env.BHV) { var o = JSON.parse(process.env.BHV); for (var k in o) V[k] = o[k]; }      // sweeps
    b.hp = V.hp; b.crushed = V.crushed; b.attrition = V.att[0]; b.stages[0].attrition = V.att[1]; b.stages[1].attrition = V.att[2];
    function cd(list, n) { return list.filter(function (c) { return c.n === n; })[0]; }
    var c = b.cards, k;
    k = cd(c, 'Grinding Blow'); k.t = 'Move up to 2 toward the target. Heavy: deal ' + V.grind + ' damage. The target gains 1 Crushed (+' + V.crushed + ' to his hits on them per stack, up to 3).'; k.ops = [['move', 2, 'toward'], ['heavy', V.grind], ['crushed']];
    k = cd(c, 'Quake Sweep'); k.t = 'Move up to 1 toward the target. Cleave: deal ' + V.sweep + ' damage to the target and to every other character in his front within 1.'; k.ops = [['move', 1, 'toward'], ['cleave', V.sweep, 1]];
    k = cd(c, 'Tremor'); k.t = 'When revealed: every character puts their highest die into the discard. Deal ' + V.tremor + ' damage to every character.'; k.ops = [['dmg', V.tremor, 'all']];
    k = cd(c, 'Reinforce'); k.t = 'He grows back 1 plate (up to 2). Deal ' + V.reinf + ' damage to every character next to him: step away. Break it: a hit of 10 or more from next to him before this resolves stops the plate, and the blast deals ' + V.reinfBreak + ' instead.'; k.ops = [['dmg', V.reinf, 'adjB'], ['plate', 1]]; k.breakable = V.reinfBreak;
    k.count = V.reinfN;
    k = b.stages[0].card; k.t = 'Shuffle. When revealed: Tremor (every character puts their highest die into the discard)' + (V.rockMark ? ", and mark every character's hex: rocks fall there. Deal " + V.rock + ' damage to every character. Marked hexes deal ' + V.rockMark + '.' : '. Deal ' + V.rock + ' damage to every character.'); k.ops = [['dmg', V.rock, 'all']].concat(V.rockMark ? [['marks']] : []);
    if (V.rockMark) { k.mark = 'chars'; k.md = V.rockMark; }
    k = b.stages[1].card; k.t = 'Shuffle. Move up to 3 toward the target. Heavy: deal ' + V.stomp + ' damage; the target gains 1 Crushed. Then deal ' + V.stompAdj + ' damage to every other character next to him.'; k.ops = [['move', 3, 'toward'], ['heavy', V.stomp], ['crushed'], ['dmg', V.stompAdj, 'adjB']];
  })();
  /* ---------- Tier 5 Boss Tier drops for v5 (user marks 2026-12-14, Drop mapping rows 96-111): three Capstones per boss + one
     theme action. A Capstone is a class-locked Trinket that upgrades the class passive or active (one per hero). Numbers from
     tools/v5caps.js (Tier 5 kit, passive + active on, against the class's best Tier 5.5 drop as a fifth action x 2.75 / 2.25). ---------- */
  S.v5capN = { mountains: 3, quarry: 2, sightMove: 8, sightStay: 6, avalanche: 2, maelstrom: 4, eclipse: 3, provoke: 2, moonwell: 10, sunplate: 6 };
  function cap(id, cls, n, kind, t) { nd(id, { n: n, type: 'Trinket', cls: cls, cap: true, tier: 6.5, t: 'Capstone (' + kind + '). ' + t, fx: { eq: {}, cap5: id } }); }
  cap('mountains_fury', 'Barbarian', "Mountain's Fury", 'passive', 'Your passive becomes: if you took damage last round, your first attack this round deals +3 and every other attack +1.');      // 0.93
  cap('summit_sight', 'Archer', 'Summit Sight', 'active', "Hunter's Dash becomes: move up to 3 and your next attack this round deals +8, or stay put and your next two attacks this round deal +6 each.");      // 1.08
  cap('avalanche_mind', 'Mage', 'Avalanche Mind', 'active', 'Overcharge becomes: gain 1 Energy this round and draw 2 dice.');      // 1.32 (draw 1 = 0.57)
  cap('riptide', 'Rogue', 'Riptide', 'passive', "Your passive becomes: after you move, your first two attacks this round deal +2 each, +2 more from the boss's rear.");      // 0.94
  cap('tidecaller', 'Cleric', 'Tidecaller', 'passive', 'Your passive becomes: twice per round, give an ally one of the dice in your hand; you may raise or lower the die you give by 1.');
  cap('maelstrom_mind', 'Mage', 'Maelstrom Mind', 'passive', 'Your passive becomes: hold up to 4 dice for next round. An attack paid with a held die deals +4.');      // 1.00
  cap('sunplate_guard', 'Warrior', 'Sunplate Guard', 'passive', 'Your passive becomes: Armor you gain also covers one adjacent ally. Once per round, when a boss hit on you is stopped by your Armor while you are next to the boss, it takes that much damage (up to 6).');
  cap('eclipse_dance', 'Rogue', 'Eclipse Dance', 'active', "Shadow Dance becomes: you may teleport to a hex in the boss's rear within 3, then reroll any number of dice. Your next action this round costs 0 Energy, and your next attack this round deals +3.");      // 0.95
  cap('moonwell', 'Cleric', 'Moonwell', 'active', 'Sanctify becomes: heal yourself and each ally within 2 for 10; all healing past full Health becomes Armor this round (every heal, not just Sanctify).');      // 0.81 before the overheal
  cap('provoke', 'Warrior', 'Provoke', 'active', "Challenge becomes: choose which character this round's single-target boss ability targets and gain 3 Armor; the boss turns to face that character, and every hit on the boss this round deals +2.");      // 1.28 with one ally
  cap('quarry_rage', 'Barbarian', 'Quarry Rage', 'active', 'Blood Rage becomes: take 2 damage; every attack you make this round deals +2.');      // 1.03
  cap('eagle_eye', 'Archer', 'Eagle Eye', 'passive', 'Your passive becomes: your ranged attacks deal +1 damage per hex past 1 between you and the target (was past 3).');      // 1.24
  A.give_die.fx.perRound = 1; A.give_die.fx.perRoundCap = 'tidecaller';      // Tidecaller: Give a Die twice a round (checked in app.js)
  patch('climbing_hooks', { t: "Gain 6(+B) Armor this round. You are Steady this round.", fx: { ar: 6, b: 1, noPush: true } });      // set by hand: a step above Juggernaut Plate 5(+B)
  patch('anchor_chain', { t: 'Gain 6(+B) Armor this round. If you end the round in water, lava or a marked hex, gain 1 Energy next round.', fx: { ar: 6, b: 1, anchorE: true } });
  boss('peak_tyrant').drops = ['mountains_fury', 'summit_sight', 'avalanche_mind', 'climbing_hooks'];
  boss('tide_leviathan').drops = ['riptide', 'tidecaller', 'maelstrom_mind', 'anchor_chain'];
  boss('twins').drops = ['sunplate_guard', 'eclipse_dance', 'moonwell', 'twinned_step'];
  patch('cairn_prayer', { cap: false, tier: 6.5, t: 'Heal yourself or an ally within 1-3 for 5(+B), +1 for each die in your discard (up to +5).', fx: { hl: 5, b: 1, hrg: 3, hlDisc: 1, hlDiscN: 5 } });      // set by pattern (the defense test caps heals at the hit); about Climbing Hooks 6(+B) with a few dice discarded
  boss('behemoth').drops = ['provoke', 'quarry_rage', 'eagle_eye', 'cairn_prayer'];      // Cairn Prayer in place of Bedrock Charm (user 2026-12-14)
  /* Relic pool (user 2026-12-14): each Tier 5 boss's second drop per hero rolls here. Any-class Capstones count toward the one-Capstone
     limit. Numbers set by hand for v5 (hands of 4+ dice make [6]s and Chains more common): to check in bot fights and hand play. */
  patch('executioners_mark', { tier: 6.5, t: 'Equipped: attacks paid with a [6] deal +6 damage.', fx: { eq: {}, six: 6 } });
  patch('prayer_beads', { tier: 6.5, t: 'Equipped: every Chain repeat deals +6 damage.', fx: { eq: {}, chainB: 6 } });
  patch('momentum_band', { tier: 6.5, t: 'Equipped: once per round, when you end a move next to an enemy, deal damage equal to the hexes you moved, +2.', fx: { eq: {}, momHit: 2 } });
  patch('menders_charm', { tier: 6.5, t: 'Equipped: your heals (not Consumables) heal +4, and an ally you heal may move 1.', fx: { eq: {}, mend: 4 } });
  patch('ward_stone', { tier: 6.5, t: 'Equipped: gain 1 Armor for every blue die in your discard (up to +6 Armor).', fx: { eq: {}, ward: [1, 6, 'B'] } });
  patch('anchor_sigil', { tier: 6.5, t: "Equipped: while you haven't moved this round, your attacks deal +2 damage.", fx: { eq: {}, anchor: 2 } });
  patch('hourglass', { tier: 6.5, t: 'Equipped: once per round, the first die you park on a Countdown counts +4.', fx: { eq: {}, hg: 4 } });
  patch('weighted_die', { tier: 6.5 });
  patch('bedrock_charm', { tier: 6.5, t: "Equipped: +4 Armor while you haven't moved this round (being pushed, pulled or knocked back doesn't count).", fx: { eq: {}, stillAr: 4 } });
  ['omni_orb', 'colorcast', 'pegasian_shoes', 'observation_haki'].forEach(function (id) { patch(id, { tier: 6.5 }); });
  S.v5relics = ['omni_orb', 'colorcast', 'pegasian_shoes', 'observation_haki', 'executioners_mark', 'prayer_beads', 'momentum_band', 'menders_charm', 'ward_stone', 'anchor_sigil', 'hourglass', 'weighted_die', 'bedrock_charm'];
  /* ---------- Specialty Shop (user 2026-12-14): one Town Hub building in place of per-shop shelves. Opens with Tier 3; its Tier 5 rows
     with Tier 5. Rows of 3 face-up cards (Tier 3 combo pieces, Tier 3 ideas, Tier 5 combo pieces, Tier 5 ideas); a bought card is replaced
     from its deck; refresh every open row for 2 Gold. Copies: 2 of each idea and 4 of each combo piece per Tier (the user's suggestion).
     N from tools/v5shop.js and v5combo.js where the bench measures them (drop curve, best three classes); the rest set by pattern. ---------- */
  function shop(id, t, o) { o.tier = t; o.shop = true; o.cls = o.cls || 'all'; o.type = o.type || 'Item'; A[id] = o; }
  [3, 5].forEach(function (t) {
    var f = t === 5, s = '_s' + t;
    shop('whetstone' + s, t, { n: 'Whetstone', c: 'any', e: 0, t: f ? 'Raise or lower another die in your hand by up to 2.' : 'Lower another die in your hand by up to 2.', fx: { sp: 'whet', amt: 2, up: f } });
    shop('grit_teeth' + s, t, { n: 'Grit Teeth', c: 'any', e: 0, t: 'Take ' + (f ? 2 : 3) + ' damage. Set another die in your hand to 1 or 6.', fx: { sp: 'grit', self: f ? 2 : 3 } });
    shop('dyers_thumb' + s, t, { n: "Dyer's Thumb", c: 'any', e: 0, t: f ? 'The next two dice you use this round count as Wild.' : 'The next die you use this round counts as Wild.', fx: { sp: f ? 'wild2' : 'wild' } });
    shop('second_glance' + s, t, { n: 'Second Glance', c: 'any', e: 0, t: 'Put ' + (f ? 'up to 2 dice' : 'a die') + ' from your hand into your discard, then draw that many.', fx: { sp: 'glance', amt: f ? 2 : 1 } });
    shop('recall' + s, t, { n: 'Recall', c: 'any', e: 0, t: f ? 'Draw 2 dice.' : 'Draw a die.', fx: { sp: f ? 'draw2' : 'draw1' } });
    shop('focus_well' + s, t, { n: 'Focus Well', c: 'any', e: 0, t: 'Keep ' + (f ? 'up to 2 other dice' : 'another die') + ' in your hand until next round (if unspent).', fx: { sp: 'focus', amt: f ? 2 : 1 } });
    shop('capacitor' + s, t, { n: 'Capacitor', type: 'Trinket', t: 'Equipped: you may Charge ' + (f ? 'three dice' : 'two dice') + ' a round.', fx: { eq: {}, storeN: f ? 2 : 1 } });
    shop('sequence_ward' + s, t, { n: 'Sequence Ward', c: 'straight3', t: 'Gain ' + (f ? 3 : 2) + ' Armor this round for each die in the straight, +' + (f ? 3 : 2) + 'B.', fx: { sp: 'seqward', ars: f ? 3 : 2, b: f ? 3 : 2 } });      // proposed 12-14 (the defense test caps at one round's hit, so it can't value big Armor); colour bonus once
    shop('echo_brand' + s, t, { n: 'Echo Brand', c: ['gte', 5], rg: [1, 1], t: 'Linger. Deal ' + (f ? '2(+4R)' : '1(+3R)') + ' damage.', fx: { linger: true, d: f ? 2 : 1, r: f ? 4 : 3 } });      // [5+] (user 12-14): 0.95 / 1.13 ([4+] stepped 0.68 to 1.71)
    shop('adrenaline_rush' + s, t, { n: 'Adrenaline Rush', c: 'odd', e: 0, t: 'Take ' + (f ? 2 : 3) + ' damage. Gain 1 Energy this round.', fx: { sp: 'adren', self: f ? 2 : 3 } });
    shop('lunge' + s, t, { n: 'Lunge', c: 'odd', rg: [1, 1], t: 'Move up to 2, then deal ' + (f ? '2(+3R)' : '1(+2R)') + ' damage to an enemy next to you.', fx: { mv: 2, mvFirst: true, d: f ? 2 : 1, r: f ? 3 : 2, drg: [1, 1] } });      // 1.11 / 1.11
    shop('momentum_boots' + s, t, { n: 'Momentum Boots', c: 'any', t: 'Move up to 3. Your next attack this round deals ' + (f ? '2(+3R)' : '1(+2R)') + ' more.', fx: { mv: 3, nx: [f ? 2 : 1, f ? 3 : 2, 0] } });      // 1.11 / 1.05
    shop('flicker_knife' + s, t, { n: 'Flicker Knife', c: ['eq', 1], e: 0, rg: [1, 1], t: 'Deal ' + (f ? '8(+3R)' : '5(+2R)') + ' damage. Costs 0 Energy.', fx: { d: f ? 8 : 5, r: f ? 3 : 2 } });      // 0.87 / 1.05
    shop('triple_threat' + s, t, { n: 'Triple Threat', c: 'triples', rg: [1, 1], t: 'Deal ' + (f ? 6 : 3) + ' damage three times; each hit from the boss\'s rear deals ' + (f ? 6 : 3) + ' more.', fx: { d: f ? 6 : 3, times: 3, rear: f ? 6 : 3 } });      // 0.82 / 1.11
    shop('grave_dig' + s, t, { n: 'Grave Dig', c: 'any', e: 0, t: 'Put the top ' + (f ? 3 : 2) + ' dice of your pool into your discard.', fx: { sp: 'gravedig', amt: f ? 3 : 2 } });
    shop('ash_shield' + s, t, { n: 'Ash Shield', c: 'odd', t: 'Gain 1 Armor this round for each die in your discard (up to ' + (f ? 4 : 3) + ').', fx: { arPerDiscard: [1, f ? 4 : 3] } });      // x0.93 / x1.04
    shop('recycle' + s, t, { n: 'Recycle', c: 'any', e: 0, t: 'Take ' + (f ? 'up to 2 dice' : 'a die') + ' from your discard, roll ' + (f ? 'them' : 'it') + ' and add ' + (f ? 'them' : 'it') + ' to your hand.', fx: { sp: 'recycle', amt: f ? 2 : 1 } });
    shop('helping_hand' + s, t, { n: 'Helping Hand', type: 'Skill', c: 'even', e: 0, t: 'Pick an ally within 3. Their next action this round that deals damage, gives Armor or heals does ' + (f ? 6 : 3) + ' more, once.', fx: { sp: 'help', hN: f ? 6 : 3 } });      // user 2026-12-26, in Recycle's place: 0.48 / 1.24 (as a free hit of N)
    shop('blessing' + s, t, { n: 'Blessing', c: 'even', t: 'Give ' + (f ? 'up to 2 of your other dice' : 'another of your dice') + ' to an ally within 3. ' + (f ? 'They become' : 'It becomes') + ' Wild until spent.', fx: { sp: 'bless', amt: f ? 2 : 1 } });
    /* class combo pieces: Tier 3 / 5 versions of the starting Tier 1 piece */
    shop('twin_fangs' + s, t, { n: 'Twin Fangs', type: 'Skill', cls: 'Rogue', c: 'doubles', t: 'Move up to ' + (f ? 3 : 2) + ', then deal ' + (f ? '4(+2R)' : '3(+R)') + ' damage to an enemy next to you.', fx: { mv: f ? 3 : 2, mvFirst: true, d: f ? 4 : 3, r: f ? 2 : 1, drg: [1, 1] } });      // 1.01 / 0.95
    shop('bracing_roar' + s, t, { n: 'Bracing Roar', type: 'Skill', cls: 'Warrior', c: 'pair7', t: 'Gain ' + (f ? 4 : 3) + ' Armor this round for each character within 2, you and the boss included (up to 4 characters), +' + (f ? '2B' : 'B') + '.', fx: { sp: 'roar', arPer: f ? 4 : 3, nCap: 4, b: f ? 2 : 1 } });      // pattern
    shop('disengage' + s, t, { n: 'Disengage', type: 'Skill', cls: 'Archer', c: 'even', t: 'Move up to 3, ending further from the boss. Your next ranged attack this round deals +' + (f ? 6 : 4) + ' damage.', fx: { mv: 3, nxRng: f ? 6 : 4 } });      // 1.09 / 1.13
    shop('prism_shard' + s, t, { n: 'Prism Shard', type: 'Skill', cls: 'Mage', c: 'straight2', rg: [2, 4], t: 'Deal 4(+' + (f ? '2R' : 'R') + ') damage, then draw and roll 1 die.', fx: { d: 4, r: f ? 2 : 1, sp: 'draw1' } });      // 0.77 / 0.78
    shop('twin_prayer' + s, t, { n: 'Twin Prayer', type: 'Skill', cls: 'Cleric', c: 'evenpair', t: 'Heal yourself for ' + (f ? '5(+2B)' : '4(+B)') + ' and an ally within 1-3 for ' + (f ? '4(+2B)' : '3(+B)') + '.', fx: { sp: 'twinprayer', hlSelf: f ? 5 : 4, hlAlly: f ? 4 : 3, b: f ? 2 : 1 } });      // pattern
    shop('wild_swing' + s, t, { n: 'Haymaker', type: 'Skill', cls: 'Barbarian', c: 'diff3', rg: [1, 1], t: 'Deal ' + (f ? 1 : 4) + ' damage, +' + (f ? 2 : 1) + ' per point of Dice Difference (+' + (f ? '2R' : 'R') + ').', fx: { d: f ? 1 : 4, perDiff: f ? 2 : 1, r: f ? 2 : 1 } });      // 1.05 / 0.91 (T5 +2 per point, user 12-14)
  });
  ['whetstone', 'grit_teeth', 'dyers_thumb', 'second_glance', 'recall', 'focus_well', 'grave_dig', 'recycle', 'adrenaline_rush', 'helping_hand'].forEach(function (id) { [3, 5].forEach(function (t) { A[id + '_s' + t].t += ' Costs 0 Energy (once per round).'; }); });      // user 2026-12-14: utility is free
  S.v5shop = { opens: 3, opens5: 5, refresh: 2, ideaCopies: 2, comboCopies: 4,
    ideas: ['whetstone', 'grit_teeth', 'dyers_thumb', 'second_glance', 'recall', 'focus_well', 'capacitor', 'sequence_ward', 'echo_brand', 'adrenaline_rush', 'lunge', 'momentum_boots', 'flicker_knife', 'triple_threat', 'grave_dig', 'ash_shield', 'helping_hand', 'blessing'],      // Recycle is out of the game (user 2026-12-26; too close to Salvage). Its cards stay defined for old saves
   
    combos: ['twin_fangs', 'bracing_roar', 'disengage', 'prism_shard', 'holy_burst', 'wild_swing'] };
  S.v5shop.ideas.push('twin_prayer');      // Twin Prayer moves to the ideas row, any class (user 2026-12-15); Holy Burst is the Cleric combo piece
  S.v5mistakes = { 1: 'Two dodgeable hits drop a hero', 2: 'One dodgeable hit almost drops a hero', 3: 'One dodgeable hit drops a hero unless Health was boosted', 4: 'One dodgeable hit drops any hero without a lot of Armor and support' };
  /* ---------- The Wee Wizard (Final boss) for v5 (draft 2026-12-14): every mechanic kept (crystals and beams; the Orb, Sentries and
     the Annihilation Beam; lava rows, meteors, Arcane Bastion, rock enrage, Rage Quit); hits resized to the Tier 5 mistakes ladder
     (base Health 40). Soaks small, blasts big. Dodgeable hits 40-46, the Heavy 22, hits on everyone 2-6 (three phases of them
     add up: a 46 / 26 / 8-10 draft won 0%), Openings 4. Target (user 2026-12-14): careful about 45% in plain
     Tier 5 kits (no Capstones or boss drops), reckless near 0%. Sweeps: MGV='{"hp1":80,...}' (tools/v5mg.js). ---------- */
  (function () {
    var b = boss('mad_mage'), V = {
      hp1: 50, hp2: 34, hp3: 128,      // even numbers (user 12-16)      // for two. Target careful 25-30% in plain Tier 5 kits (user 12-14); phase 3 the longest
      // with Shiv [4+], Tome [Odd], Sanctify overheal, Opening 8, Bastion rear x2 (12-15): tools/v5mg.js n12 seeds 1/7/13/21: careful 24/29/28/25%, reckless 1-3%, 15 rounds (4.1 / 4.7 / 5.4)
      // closing lava (user 2026-12-26) in place of swapping rows and the 12-round Rage Quit: hp3 96 gave 37-44%, 128 gives 30-32% (n14, seeds 3 / 11; rows 30-34%); phase 3 about 6 rounds
      // phase 1: the Charging (an unblocked beam heals him and adds +2 to his hits: +3 snowballed 40-Health heroes)
      beamDmg: 2, beamHeal: 16, empower: 2, swarmAll: 0, soak: 2, blast: 6, split: 14, growth: 3, dice: 5, overBase: 3, overPer: 2, nova: 46, novaN: 1,
      // phase 2: Get Back the Orb (weaker Sentries made it harder: they are what stops the Beam)
      summon: 3, sentryHp: 20, surge: 14, lance: 46, hex: 10, audit: 2, annih: 40, burnBase: 3, burnStep: 2,
      // phase 3: Unbound, the climax (Sword Sweep turns on reveal, so the closest hero can step behind him; Bastion: small shield, big miss)
      sweep: 46, rune: 22, fallAll: 3, mSoak: 4, mBlast: 16, mBoss: 16, shield: 15, cata: 24, opening: 4, sweepOpen: 8, basRear: 1,      // Opening 8 and rear hits double on the Bastion (user 2026-12-15: get melee back into the fight)
      lavaMove: 2, lavaEnd: 4, lavaRing: 4, lavaCenter: 1, rockRage: 2, rageQuit: 0
    };
    if (typeof process !== 'undefined' && process.env && process.env.MGV) { var o = JSON.parse(process.env.MGV); for (var k in o) V[k] = o[k]; }
    S.v5mg = V; S.v5basRear = !!V.basRear;
    var P = b.phases;
    function cd(list, n) { return list.filter(function (c) { return c.n === n; })[0]; }
    var c, k;
    // Phase 1
    P[0].hp = V.hp1; P[0].empower = V.empower; P[0].beams = { dmg: V.beamDmg, heal: V.beamHeal }; c = P[0].cards;
    k = cd(c, 'Meteor Swarm'); k.soakN = { extra: 1, rings: [2, 3], soak: V.soak, blast: V.blast }; k.ops = [['dmg', V.swarmAll, 'all'], ['soak']];
    k.t = 'Party Count. When revealed: one soak meteor per character, plus 1, on hexes 2 or 3 from him (players choose). Deal ' + V.swarmAll + ' damage to every character. A character on a meteor soaks it (' + V.soak + '); an unsoaked meteor blasts everyone (' + V.blast + ') and leaves a rock.';
    k = cd(c, 'Arcane Split'); k.ops = [['split', V.split]]; k.t = 'Deal ' + V.split + ' split damage to whoever last dealt damage and every character next to them. Alone, the target takes ' + 2 * V.split + '.';
    k = cd(c, 'Crystal Growth'); k.ops = [['dmg', V.growth, 'all']]; k.t = 'When revealed: a crystal grows in a free corner of the arena (roll a die). Deal ' + V.growth + ' damage to every character.';
    k = cd(c, 'Pick Up Your Dice'); k.ops = [['dmg', V.dice, 'all']]; k.t = "When revealed: every character's highest die goes straight to the discard. Deal " + V.dice + ' damage to every character.';
    k = cd(c, 'Orb Overcharge'); k.ops = [['perCrystal', V.overBase, V.overPer]]; k.t = 'Shuffle. Deal ' + V.overBase + ' damage to every character, plus ' + V.overPer + ' for each crystal standing.';
    if (V.novaN && !cd(c, 'Arcane Nova')) c.push({ n: 'Arcane Nova', e: 3, count: V.novaN, tg: 'all', t: 'The Orb flares: deal ' + V.nova + ' damage to every character next to him. Step away.', ops: [['dmg', V.nova, 'adjB']] });
    // Phase 2
    P[1].hp = V.hp2; P[1].orbBurn = { base: V.burnBase, step: V.burnStep }; P[1].sentry = { hp: V.sentryHp, mv: 1, surge: V.surge }; c = P[1].cards;
    k = cd(c, 'Summon Sentries'); k.ops = [['dmg', V.summon, 'all'], ['sentries', 2]];
    k.t = 'Two Elemental Sentries rise next to him (' + V.sentryHp + ' Health; after each of his abilities they walk 1 toward the Orb or its holder; reaching it: Orb Surge, ' + V.surge + ' to every character). Deal ' + V.summon + ' damage to every character.';
    k = cd(c, 'Elemental Lance'); k.md = V.lance; k.t = 'When revealed: mark a line from him through the closest character to the arena edge. Marked hexes deal ' + V.lance + '. Step off the line.';
    k = cd(c, 'Hex Bolt'); k.ops = [['dmg', V.hex, 'target']]; k.t = 'Deal ' + V.hex + ' damage to the character with the lowest Health.';
    k = cd(c, 'Inventory Audit'); k.ops = [['audit', V.audit]]; k.t = 'Every character takes ' + V.audit + ' damage for each Weapon they brought.';
    k = cd(c, 'Annihilation Beam'); k.ops = [['annihilate', V.annih]];
    k.t = 'Shuffle. The beam tracks its target: when it resolves, it fires along the line from him through the Orb holder (no holder: the furthest character) to the arena edge. Deal ' + V.annih + ' damage to every character on that line, until an Elemental Sentry (or a rock) on it stops the beam.';
    // Phase 3
    P[2].hp = V.hp3; P[2].lava = { move: V.lavaMove, end: V.lavaEnd, ring: V.lavaRing, center: !!V.lavaCenter }; P[2].meteor = { soak: V.mSoak, blast: V.mBlast, boss: V.mBoss }; P[2].rockRage = V.rockRage; P[2].rageQuit = V.rageQuit; c = P[2].cards;
    k = cd(c, 'Sword Sweep'); k.tg = 'all'; delete k.rg; k.faceRev = 'closest'; k.opening = V.sweepOpen; k.ops = [['zone', 'front', V.sweep, 1]]; k.t = 'When revealed, he turns to face the closest character. Deal ' + V.sweep + ' damage to every character in front of and next to him: get behind him. Opening ' + V.sweepOpen + ': his rear takes +' + V.sweepOpen + ' next round.';
    k = cd(c, 'Runeblade Strike'); k.ops = [['move', 3, 'toward'], ['heavy', V.rune]]; k.t = 'Move up to 3 toward whoever last dealt damage. Heavy: ' + V.rune + ' damage.';
    k = cd(c, 'Meteor Fall'); k.ops = [['dmg', V.fallAll, 'all']];
    k.t = "Party Count. When revealed: a meteor is marked on every character's hex; it lands at the end of the next round. A character on it soaks it (" + V.mSoak + '); if he stands on it he takes ' + V.mBoss + '; otherwise it blasts everyone for ' + V.mBlast + ' and leaves a rock. Deal ' + V.fallAll + ' damage to every character.';
    k = cd(c, 'Arcane Bastion'); k.bastion = V.shield; k.ops = [['bastion', V.cata, V.opening]];
    k.t = 'Shuffle. When revealed: he stands still behind a ' + V.shield + '-point shield (for two characters; your hits break it first). If it still stands when this card resolves: Cataclysm, ' + V.cata + ' damage to every character. If it breaks: he is Exposed (Opening ' + V.opening + ').'; if (V.basRear) k.t += ' Hits from his rear count double against the shield.';
    P[2].phaseTxt = 'Phase 3: the Wee Wizard Unbound. He shatters the Orb, draws a magic sword and leaps to the center. The outer ring is lava, and every reshuffle of his deck it closes in by one ring. Meteors land at the end of the next round. Every rock adds +' + V.rockRage + ' to his hits.';
    b.hp = V.hp1;
  })();
  /* Tiers not yet reworked for v5 can't be played on the v5 build (user 2026-12-07). Raise this as each Tier is updated. */
  if (typeof process !== 'undefined' && process.env && process.env.ROGAR) { var rg0 = process.env.ROGAR.split(','); S.v5rogueAr = { per: +rg0[0], cap: +(rg0[1] || 99) }; }      // test: Rogue +Armor per hex moved (ROGAR=per,cap)
  if (typeof process !== 'undefined' && process.env && process.env.ROGFLIP) S.v5rogueFlip = true;      // test: Rogue flips one die a round to 7 - its value
  ['iron_shiv', 'steel_shiv', 'mithril_shiv', 'adamant_shiv', 'starmetal_shiv'].forEach(function (id) { if (A[id]) A[id].c = ['gte', 4]; });      // Shiv costs [4+] at every Tier (user 2026-12-15): low dice to the Dagger, high dice to the Shiv
  if (typeof process !== 'undefined' && process.env && process.env.SHIV) ['iron_shiv', 'steel_shiv', 'mithril_shiv', 'adamant_shiv', 'starmetal_shiv'].forEach(function (id) { if (A[id]) A[id].c = ['gte', +process.env.SHIV]; });      // test: Shiv costs [N+]
  ['old_tome', 'bound_tome', 'gilded_tome', 'runed_tome', 'ancient_tome'].forEach(function (id) {      // Tome line costs [Odd], 1 less damage (user 2026-12-15): odd dice to the Tome, even dice to the heals
    var a = A[id]; if (!a) return; a.c = 'odd'; a.fx.d -= 1; a.t = 'Deal ' + a.fx.d + '(' + (a.fx.r > 1 ? '+' + a.fx.r + 'R' : '+R') + ') damage.';
  });
  if (typeof process !== 'undefined' && process.env && process.env.NOGIFT) S.v5noGift = true;      // test: the bot never uses the Cleric's Give a Die
  if (typeof process !== 'undefined' && process.env && process.env.TOME) ['old_tome', 'bound_tome', 'gilded_tome', 'runed_tome', 'ancient_tome'].forEach(function (id) { if (A[id]) A[id].c = process.env.TOME; });      // test: Tome cost (e.g. odd)
  if (typeof process !== 'undefined' && process.env && process.env.GIFTE) S.v5giftE = true;      // test: Give a Die also gives the ally 1 Energy this round
  if (typeof process !== 'undefined' && process.env && process.env.TOMED) ['old_tome', 'bound_tome', 'gilded_tome', 'runed_tome', 'ancient_tome'].forEach(function (id) { if (A[id] && A[id].fx) A[id].fx.d = Math.max(1, A[id].fx.d + +process.env.TOMED); });      // test: Tome damage change
  S.v5sanctOver = true; S.v5moonAll = true;      // user 2026-12-15: Sanctify's overheal becomes Armor; the Moonwell Capstone makes every overheal Armor this round
  if (typeof process !== 'undefined' && process.env && process.env.MPRAY && A.moonwell_prayer) A.moonwell_prayer.fx.revive = true;      // test: Moonwell Prayer also brings back a die from the discard
  /* ---------- Heal and Armor pass (user's calls on the v5 Pool "Heal & Armor" tab, 2026-12-15) ---------- */
  (function () {
    function set(id, n, txt) { var a = A[id]; if (!a) return; for (var k in n) a.fx[k] = n[k]; if (txt) a.t = txt; }
    // kit lines +1: Healing Light 3 / 4 / 5 (+B), Shields 3 / 4 / 5 (+B)
    [['healing_light', 3], ['healing_light_2', 4], ['healing_light_4', 5]].forEach(function (r) { set(r[0], { hl: r[1] }, 'Heal yourself or an ally within 1-3 for ' + r[1] + '(+B).'); });
    [['iron_shield', 3], ['mithril_shield', 4], ['starmetal_shield', 5]].forEach(function (r) { set(r[0], { ar: r[1] }, 'Gain ' + r[1] + '(+B) Armor this round.'); });
    // Bracing Roar: with only you and the boss, just behind the Shield; allies make it better
    // Bracing Roar (2026-12-16): blue bonus per character at every Tier: 1(+B) / 1(+2B) / 2(+B) per character (just behind the same Tier's Shield with you and the boss; Tier 3 ties Mithril)
    [['bracing_roar', 1, 1], ['bracing_roar_s3', 1, 2], ['bracing_roar_s5', 2, 1]].forEach(function (r) { var a = A[r[0]]; if (!a) return; a.fx.arPer = r[1]; a.fx.b = r[2]; a.fx.bPer = true;
      a.t = 'Gain ' + r[1] + '(+' + (r[2] > 1 ? r[2] + 'B' : 'B') + ') Armor this round for each character within 2, you and the boss included (up to 4 characters).'; });
    // Second Wind (2026-12-16): no colour bonus; Ash Shield Tier 5: up to 8
    if (A.second_wind) { A.second_wind.fx.b = 0; A.second_wind.t = 'Heal yourself for half the difference between the two dice, rounded down. Linger.'; }
    if (A.ash_shield_s5) { A.ash_shield_s5.fx.arPerDiscard = [1, 8]; A.ash_shield_s5.t = 'Gain 1 Armor this round for each die in your discard (up to 8).'; }
    // Holy Burst replaces Twin Prayer as the Cleric combo piece: N = 1 / 2 / 3, blue only on the first part
    [['holy_burst', 1, 1, 1], ['holy_burst_s3', 3, 2, 1], ['holy_burst_s5', 5, 3, 2]].forEach(function (r) { var N = r[2], bb = r[3] > 1 ? '(+' + r[3] + 'B)' : '(+B)';
      A[r[0]] = { n: 'Holy Burst', type: 'Skill', cls: 'Cleric', tier: r[1], c: 'evenpair', fx: { sp: 'holyburst', hbN: N, b: r[3] },
        t: 'Target the boss within 1-3: deal ' + 2 * N + bb + ' damage, and heal each hero next to the boss for ' + N + '. Or target yourself or an ally within 1-3: heal them for ' + 2 * N + bb + ', and deal ' + N + ' damage to each enemy next to them.' };
      if (r[1] > 1) { A[r[0]].shop = true; A[r[0]].type = 'Skill'; } });
    // Twin Prayer: Specialty Shop ideas row, any class, a little less efficient (Tier 3: 3 / 2 (+B); Tier 5: 4 / 3 (+2B))
    [['twin_prayer_s3', 3, 2, 2], ['twin_prayer_s5', 4, 3, 2]]      // Tier 3 +2B too (user 12-16)
   .forEach(function (r) { var a = A[r[0]]; if (!a) return; a.cls = 'all'; a.type = 'Item'; a.fx.hlSelf = r[1]; a.fx.hlAlly = r[2]; a.fx.b = r[3];
      var bb = r[3] > 1 ? '(+' + r[3] + 'B)' : '(+B)'; a.t = 'Heal yourself for ' + r[1] + bb + ' and an ally within 1-3 for ' + r[2] + bb + '.'; });
    // Bulwark Stance [3-] [?](+B); Lockstep: you 3(+B), each ally next to you 2; Cauterizing Sigil [?]+2(+B)
    var bw = A.bulwark_stance; bw.c = ['lte', 3]; bw.fx = { arV: true, ar: 1, b: 2 }; bw.t = 'Gain [?](+2B) Armor this round.';      // +2B since 2026-12-16
    var ls = A.lockstep; ls.fx = { ar: 3, b: 1, allyAr: 2 }; ls.t = 'Gain 3(+B) Armor this round, and every ally next to you gains 2.';
    set('cauterizing_sigil', { hl: 2 }, 'Heal yourself or an ally within 1-3 for [?]+2(+B). The target is Staggered (1 less Energy next round).');
    // Stoneform: 5 Armor per Energy, +B once
    var sf = A.stoneform; sf.fx.ars = 5; sf.fx.b = 1; sf.fx.bOnce = true; sf.t = "Spend all your Energy, this action's included. Gain 5 Armor this round for each Energy spent, +B. For the rest of the round you are Steady, and you can't move.";
    // Provoke: Challenge's Armor 3 -> 6 while you hold it
    S.v5capN.provokeAr = 6; if (A.provoke) A.provoke.t = A.provoke.t.replace('gain 3 Armor', 'gain 6 Armor');
    // Echo (2026-12-16): a player action that resolves again at the start of next round is "Echo"; "Linger" is for boss cards only
    Object.keys(A).forEach(function (id) { var a = A[id]; if (a && a.fx && a.fx.linger && a.t) a.t = a.t.replace(/\bLinger\b/g, 'Echo'); });
    if (A.resonance) A.resonance.t = 'Equipped: when one of your Echo attacks resolves again, it deals +2 damage.';
    ['echo_brand_s3', 'echo_brand_s5'].forEach(function (id) { if (A[id]) A[id].n = 'Resonant Brand'; });
    // Specialty Shop ideas (2026-12-16): Twin Prayer costs [Even doubles]; new Shimmer ([Even doubles], Range 1-3: deal N, every attack on the target this round heals its attacker N(+B))
    ['twin_prayer_s3', 'twin_prayer_s5'].forEach(function (id) { if (A[id]) A[id].c = 'evendoubles'; });
    [[3, 2, 1], [5, 3, 2]].forEach(function (r) { var bb = r[2] > 1 ? '(+' + r[2] + 'B)' : '(+B)';
      A['shimmer_s' + r[0]] = { n: 'Shimmer', type: 'Skill', cls: 'all', tier: r[0], shop: true, c: 'evendoubles', rg: [1, 3], fx: { sp: 'shimmer', shN: r[1], shB: r[2] },
        t: 'Deal ' + r[1] + ' damage. Every attack on the target this round heals its attacker ' + r[1] + bb + '.' }; });
    if (S.v5shop && S.v5shop.ideas.indexOf('shimmer') < 0) S.v5shop.ideas.push('shimmer');
  })();
  // Health retune (2026-12-16): the heal / Armor pass and Holy Burst lifted Tiers 3-5; Health brings each back to its Tier's careful target (Tier 3 about 75%, Tier 4 about 70%, Tier 5 about 65%)
  (function () { var hp = { rune_warden: 80, magma_colossus: 86, comet_caller: 64, earth_juggernaut: 74, powder_baron: 148, eclipse_oracle: 106, iron_warlord: 82, behemoth: 86, basilisk_matron: 126 };      // even numbers, rounded up (user 12-16: easier to scale at the table)
    S.bosses.forEach(function (b) { if (hp[b.id]) b.hp = hp[b.id];
      if (b.id === 'twins' && b.twins) { b.twins.sol.hp = 40; b.twins.luna.hp = 34; b.twins.bonus = 20; b.hp = 40; } }); })();
  /* Tier 2 retune (2026-12-17, user: careful pairs to about 80%): starter kits + a pip on each action, no potions, all 15 pairs, 32 fights a pair, seeds 5 / 11 / 23.
     Small hits that can't be dodged grow toward the 4-5 guideline; Health moves where fights are short. Before: 95 / 91 / 93 / 85 / 93%. */
  (function () {
    function bs(id) { return S.bosses.filter(function (b) { return b.id === id; })[0]; }
    function set(id, n, o) { bs(id).cards.filter(function (c) { return c.n === n; }).forEach(function (c) { for (var k in o) c[k] = o[k]; }); }
    function txt(id, n, a, b) { bs(id).cards.filter(function (c) { return c.n === n; }).forEach(function (c) { c.t = c.t.split(a).join(b); }); }
    set('storm_herald', 'Lightning Bolt', { ops: [['dmg', 2, 'all'], ['ring', 15, 3, 9]], t: 'Deal 2 damage to every character, and 15 more to every character 3 or more hexes from the Storm Herald.' });
    set('gale_roc', 'Gale Feathers', { ops: [['wind', 3, 16]] }); txt('gale_roc', 'Gale Feathers', 'Deal 2 damage', 'Deal 3 damage');
    set('gale_roc', 'Gust', { ops: [['wind', 3, 17], ['blow']] }); txt('gale_roc', 'Gust', 'Deal 2 damage', 'Deal 3 damage');
    bs('cinder_wyrm').hp = 74;
    [['Flame Line', 3, 4, 'target'], ['Ring of Fire', 2, 3, 'target'], ['Meteor', 2, 4, 'target'], ['Inferno', 3, 5, 'all']].forEach(function (x) { set('cinder_wyrm', x[0], { ops: [['dmg', x[2], x[3]], ['marks']] }); txt('cinder_wyrm', x[0], 'Deal ' + x[1] + ' damage', 'Deal ' + x[2] + ' damage'); });
    bs('siege_ogre').hp = 60;
    bs('tusk_matriarch').hp = 42;
    set('tusk_matriarch', 'Rush', { ops: [['move', 4, 'toward'], ['dmg', 8, 'target']] }); txt('tusk_matriarch', 'Rush', 'Deal 3 damage', 'Deal 8 damage');
    S.v5rules.storm_herald.pts[2] = 'Its rings hit hard (16-18). Lightning Bolt also deals 2 to everyone, and Thunderstorm deals 6 to everyone. It heals 4 for every hero its rings hit.';
    S.v5rules.tusk_matriarch.pts[2] = 'Tusk Sweep hits her front for 17. Rush runs down the furthest hero for 8 and leaves her Exposed: hit her rear for +2.';
  })();
  /* Amulet and Bracelet for v5 (2026-12-17, tools/v5trink.js): as a fifth action a Trinket costs no die and no Energy, so it should lift careful pairs more than a good attack but less than the best
     Shield or heal. Win-rate lift, both heroes: Tier 3 Flicker Knife +14, Healing Light +2 +31, Life Amulet +23 (kept), Iron Heart +4/+1 +30, now +2/+1 +26. Tier 5 Flicker Knife +14, Healing Light +4 +18, Titan +15 and Mithril Heart +10/+1 both above it. */
  (function () { var T = { iron_heart_bracelet: [2, 1], titan_amulet: [12, 0], mithril_heart_bracelet: [6, 1] };
    Object.keys(T).forEach(function (id) { var x = T[id]; S.actions[id].fx = { eq: x[1] ? { hp: x[0], armor: x[1] } : { hp: x[0] } }; S.actions[id].t = 'Equipped: +' + x[0] + ' Health' + (x[1] ? ', +' + x[1] + ' Armor' : '') + '.'; }); })();
  /* Tier 3 Health above (2026-12-17): retuned without potions, as 9.1 says (the 12-16 sweep had 2 each): careful, n16, seeds 3 / 11 / 23: Rune Warden 73%, Magma Colossus 73, Comet Caller 76, Earth Juggernaut 74, Crystal Sovereign 76 (unchanged, 40).
     Charms and Lenses at Tiers 3 and 5 (user 2026-12-17). New ids, so the loot pools of Tier 1-4 bosses hardly move. v5trink lifts, two seeds: Mithril Charm +28 / +25, Scholar's Lens +20 / +15, Starmetal Charm +18 / +16, Archmage's Lens +23 / +26.
     +1 Armor alone would be a worse Iron Heart Bracelet, so the Tier 3 Charm trades Health for a second Armor. */
  (function () { function tr(id, n, tier, t, eq) { S.actions[id] = { n: n, type: 'Trinket', cls: 'all', tier: tier, t: 'Equipped: ' + t, fx: { eq: eq } }; }
    tr('mithril_charm', 'Mithril Charm', 3, '+2 Armor, -6 Health.', { armor: 2, hp: -6 });
    tr('scholars_lens', "Scholar's Lens", 3, '+1 Intellect, +2 Health.', { int: 1, hp: 2 });
    tr('starmetal_charm', 'Starmetal Charm', 5, '+2 Armor.', { armor: 2 });
    tr('archmages_lens', "Archmage's Lens", 5, '+2 Intellect.', { int: 2 }); })();
  /* boss sheet text brought up to the v5 numbers (2026-12-17) */
  (function () { function fix(id, list) { S.bosses.forEach(function (b) { if (b.id === id) list.forEach(function (x) { if (b.blurb.indexOf(x[0]) < 0 && typeof process !== 'undefined' && process.env) throw new Error(id + ' blurb: ' + x[0]); b.blurb = b.blurb.split(x[0]).join(x[1]); }); }); }
    fix('twins', [['on everyone for 18', 'on everyone for 16'], ["keeps its Health (+24) with the fallen twin's power: Sol's Scorched Grief or Luna's Cold Grief", 'keeps its Health (+20) and draws from its Eclipse deck: Solar Eclipse or Lunar Eclipse']]);
    fix('behemoth', [['+10 per stack', '+6 per stack'], ['or Taunt', 'or use Challenge']]);
    fix('mad_mage', [['+3 more for the rest', '+2 more for the rest'], ['burns 3, 6, 9...', 'burns 3, 5, 7...'], ['(20 to everyone)', '(14 to everyone)'], ['ending the round on it 6', 'ending the round on it 4'], ['(soak 10, him 16, else an 8 blast and a rock)', '(soak 4, him 16, else a 16 blast and a rock)'], ['break a 20 shield or take a 25 Cataclysm', 'break a 15 shield (hits from his rear count double) or take a 24 Cataclysm']]); })();
  S.v5open = 4;      // Tier 4 opened 2026-12-09 (bosses retuned; their drops not yet)
  S.v5openBoss = { peak_tyrant: true, tide_leviathan: true, twins: true, behemoth: true, mad_mage: true };      // single bosses of a later Tier opened as they are reworked (Peak Tyrant 2026-12-10)
  S.v5closed = function (b) { return !!b && b.tier > S.v5open && !S.v5openBoss[b.id]; };
  S.v5rules.rune_warden = { sum: 'A rune keeper who never moves, but turns to face the closest hero. Every card marks hexes and Lingers.', pts: ['Marked runes explode when the card acts (22-24), then again at the end of the next round.', "Find a hex clear of both this round's and last round's runes. The ring next to it is the mildest (6).", 'It heals 3 for every hero its runes hit. Doom Sigil marks every hero; afterwards its rear takes +2.'] };
  S.v5rules.magma_colossus = { sum: 'A lava giant. Stand on the green safe hexes when the card acts.', pts: ['Lava hits everyone off a safe hex for 23 and Staggers them.', 'Magma Fist moves it 2 and hits for 5; Crust Shift moves it 1 after the lava.', 'Fault Line: the furthest hero lays a trail of safe hexes as they move. Afterwards its rear takes +2.'] };
  S.v5rules.comet_caller = { sum: 'A star caller who never moves, but turns to face the closest hero.', pts: ['Each card places soak tokens. A hero on a token takes the small soak damage (3-6).', 'A token nobody stands on blasts everyone for 22-24. Always soak.', 'A soaker is Starstruck until the end of the next round: soaking again costs double. Take turns.', 'Supernova leaves it Exposed: its rear takes +2 next round.'] };
  S.v5rules.earth_juggernaut = { sum: 'A walking mountain. Hardened: your attacks do half.', pts: ['Its cards leave fire tokens. A hero on one when a card acts takes 22; the Juggernaut takes 7, in full.', 'Lead it onto its own fire, and keep off it yourself.', 'Detonate blows up every token: 22 to heroes on or next to one, 7 to the Juggernaut. Afterwards its rear takes +2.'] };
  S.v5rules.plague_abbot = { sum: 'A plague priest who spreads Blight. He walks toward his target and turns to face them.', pts: ['Plague Smash and Pestilence are split: stand next to the target to share it. Alone, the target takes 36 and he heals 6.', 'Contagion hits everyone in his front within 2. Miasma gives Blight to everyone standing next to someone.', 'Blight is a Stack that fades and bursts. Any Blight halves your healing. Burst: 6 damage and Staggered.', 'Attrition 1: every hero loses 1 Health each round. Pestilence leaves his rear open (+3).'] };
  S.v5rules.eclipse_oracle = { sum: 'A moon seer who never moves. Her soaks give Shadow.', pts: ['On reveal she faces whoever has the most Shadow.', 'Her cards place soak tokens. Soaking gives 1 Shadow. An unsoaked token blasts everyone for 30-34.', 'Shadow is a Stack that bursts at 3: 10 damage, and she heals 6. Eclipse hits 4, plus 4 per Shadow, then clears it.', 'Shadow Lance leaves her Exposed: hit her from behind for 3 more.'] };
  S.v5rules.powder_baron = { sum: 'A bomber with a heavy maul. He walks toward his target and turns to face them.', pts: ['Lit Keg and Powder Storm light bombs. Bombs crawl 1 hex toward the closest hero after each of his abilities.', 'A bomb explodes at the end of the next round, or as soon as it is hit: 16 to everyone next to it, 16 to him.', 'Maul Slam is Heavy (20): keep Armor up on whoever dealt damage last. Tap a bomb to aim at it.', 'Powder Storm leaves his rear open (+3).'] };
  S.v5rules.basilisk_matron = { sum: 'A serpent queen. Her front petrifies, her tail lashes. Her flanks are safe.', pts: ['Petrifying Gaze faces the closest hero and hits everyone in her front (14). Each gains 1 Stone; at 3 you are Petrified (Staggered, and you can\'t move next round).', 'Tail Lash hits everyone behind her for 34. Serpent\'s Coil hits front and back within 3 for 34.', 'Coil Strike lunges up to 6 at the furthest hero: Heavy 20. Afterwards her rear takes +3.'] };
  S.v5rules.tide_leviathan = { sum: 'A sea beast with two phases on one board: first he hunts from the edge, then he is stranded in the middle.', pts: ['The outer ring is water, all fight. End a round in it and you lose 6 and are Staggered.', 'Phase 1: he sits in one of six coves and faces the center. Tidal Wave swims him 1 cove, then marks the line straight ahead: 46 on it, 8 off it.', 'Breach: a crosshair marks the furthest hero. Step off it: he leaps there for 46, and 16 to everyone next to it. Next round he lies stranded: he acts from there but can\'t swim or turn, so hit his rear for +4. Then he slides back to the closest cove.', 'At 0 Health he throws himself into the center: phase 2. He never moves again.', 'Phase 2: Thrash knocks everyone back 1, Tail Sweep hits 46 behind him, Death Roll 46 within 2 of him. Knocked into the water: 12 Health and Staggered, and you climb out next round.'] };
  S.v5rules.twins = { sum: 'Sol (red) and Luna (blue): two bosses, one deck. Each card names Sol, Luna or Both; the other twin Orbits (steps toward the closest hero, hits next to it for 6).', pts: ['Bond: while the twins are within 2 of each other, both are Hardened. Pull them apart.', 'Eclipse Tether: stand on the line between them to split 24, or it snaps: 16 to everyone and both heal.', 'Moon Lance: one hero soaks 14, or everyone takes 12.', 'Sundering Blow is Heavy 26 with Sunder on whoever dealt damage last.', 'When one falls, the round ends and the survivor gains 20 Health and draws from its Eclipse deck, with marks worth 46: step off them.'] };
  S.v5rules.mad_mage = { sum: 'The final boss, in three phases, all about separating the Wee Wizard from the Orb. Spoilers: his next card is always shown.', pts: ['Phase 1 (50 for two): he never moves. Crystals in the corners beam at him every round end: stand on the line to block (2 to you), or he heals 16 and his hits get +2. Break crystals (3 hits).', 'Meteor Swarm: one meteor per hero, plus 1. Stand on one to soak it (2); an unsoaked meteor blasts everyone for 6 and leaves a rock. Arcane Split: stand next to the target to share 14 (alone: 28). Arcane Nova: 46 to everyone next to him, step away.', 'Phase 2 (34): he is Hardened unless a hero holds the Orb (Seize it on its hex; no Weapons while you hold it; it burns 3, 5, 7...). Sentries walk to the Orb: one that reaches it deals 14 to everyone. Keep a Sentry in the Annihilation Beam line (40). Step off the Elemental Lance line (46).', 'Phase 3 (128): he leaps to the center, faces and walks. The outer ring is lava (2 a hex, 4 to end on it) and closes in by one ring with every reshuffle. Sword Sweep turns to the closest on reveal: get behind him (46; Opening 8). Runeblade is Heavy 22. Soak your meteor (4) or it blasts everyone for 16. Break the Bastion shield (15; hits from his rear count double) or take 24. Every rock adds +2 to his hits.'] };
  S.v5rules.behemoth = { sum: 'The endurance fight: he walks to his target, his stone plates soak your hits, and the arena gets worse as his Health drops.', pts: ['Plating: each plate takes 1 off every hit on him. A hit of 10 or more cracks one; Reinforce grows one back.', 'Reinforce hits everyone next to him for 46: step away when it is revealed, or break it: a hit of 10 or more from next to him before it resolves stops the plate and shrinks the blast to 16.', 'Grinding Blow is Heavy 26 and gives Crushed, a Stack that fades (+6 to his hits on that hero for each). Trade who deals damage last.', 'Tremor: when revealed, everyone discards their highest die. Attrition grows 1, 2, 3 at 2/3 and 1/3 Health, and his plates grow back.', 'Rockslide (from 2/3 Health) marks every hero\'s hex: rocks fall there for 46. Step off.'] };
  S.v5rules.peak_tyrant = { sum: 'A giant on the summit. He never moves, but turns to face his target. The outer ring is a cliff: fall off and you are out.', pts: ['Ground Slam hits everyone in front of and next to him for 46. Get behind him or step away; it leaves his rear open (+4).', 'Hammer Blow is Heavy (26) on the closest hero. Choose who stands closest, or use Challenge.', 'Boulders roll 1 hex down their line before each of his abilities: 46 to anyone in the way, then knocked back 2.', 'His hits knock you back 2. Stand with an ally or a boulder behind you near the edge, and never next to a boulder at the end of a round.', 'Thin air: everyone loses 1 Health every round.'] };
  S.v5rules.iron_warlord = { sum: 'A warlord with war drums. He walks toward his target and turns to face them.', pts: ['Crushing Blow is Heavy (16) and gives Sunder, a Stack that fades: 2 less Armor for each. Rotate who deals damage last, or use Challenge.', 'War Drums appear in the corners (3 hits to break one, whatever the damage). Each makes his hits give 1 more Sunder and heals him 1 every round. Break them.', 'Drumroll hits everyone next to him or a drum: stay clear of both.', 'Drumroll leaves his rear open (+3).'] };
  S.v5rules.crystal_sovereign = { sum: 'A crystal queen who never moves. While any pillar stands she is Hardened.', pts: ['Crystal Lance marks a line toward the closest hero, stopped by pillars: 23 there.', 'Each pillar hits every hero next to it for 8 when a card acts. 3 hits break a pillar, whatever the damage.', 'Resonance heals her 3 per pillar and adds two more; afterwards her rear takes +2.'] };
  /* ---------- Rocks and Crash, Interrupt N: first tests (user 2026-12-26) ---------- */
  (function () {
    var rk = boss('red_knight'), rush = rk.cards.filter(function (c) { return c.n === 'Rush'; })[0], thr = rk.cards.filter(function (c) { return c.n === 'Thrust'; })[0];
    /* Break 3 retune: with 3 hits per object, never more than 2 pillars or 2 drums stand at once (bot: Sovereign 73% -> 26% -> 79%, Warlord 44% -> 18% -> 50%, no pips) */
    var wz = boss('mad_mage'); wz.blurb = wz.blurb.replace(/lava rows swap every round \([^)]*\)/, 'he leaps to the center; the outer ring is lava and closes in by one ring with every reshuffle (entering lava 2 a hex, ending the round on it 4, past Armor)').replace(/; Rage Quit after 12 rounds of the phase/, '');
    var cs = boss('crystal_sovereign'), iw = boss('iron_warlord'), two = ' Never more than 2 stand at once.';
    cs.pillarMax = 2; iw.drums.max = 2;
    cs.blurb += two; iw.blurb += ' Never more than 2 drums stand at once.';
    S.v5rules.crystal_sovereign.pts.push('Never more than 2 pillars stand at once.'); S.v5rules.iron_warlord.pts.push('Never more than 2 drums stand at once.');
    rk.rocks = { n: 2, ring: 2, crash: 6 };
    rush.t += ' If a rock is in his way he crashes into it and takes 6.';
    rk.blurb += ' Two rocks stand near him: a rock stops a marked line, then breaks. If he rushes into one, he takes 6.';
    S.v5rules.red_knight.pts.push('Rocks (2): a rock stops a marked line, so hide behind one. Then it breaks. If he rushes into one he takes 6. When his deck is reshuffled, place one rock back.');
    var th = boss('storm_herald').cards.filter(function (c) { return c.n === 'Thunderstorm'; })[0];
    th.interrupt = { n: 7, drop: 'linger', txt: "Thunderstorm won't strike again next round." };
    th.t = th.t.replace('Linger.', "Linger. Interrupt 7: it won't strike again next round.");
    S.v5rules.storm_herald.pts.push('Thunderstorm has Interrupt 7: land one hit of 7 or more before it acts and it won\'t strike again next round. Stack your bonuses on one hero.');
  })();
})();
