/* Tales of Sirk: all game data for the playtest app, in one place.
   Source: Rulebook v4.6 (Working Draft), rev 69. Stages 1-3 = Tier 0-3 bosses, the gear they can drop, and the Town Hub.
   Edit numbers here; the app reads everything from this object.

   Action fields
     n name · type Wep/Item/Skill/Trinket · cls class name, 'all' (shared) or 'boss' (Boss Tier drop) · tier
     c cost: 'any' 'even' 'odd' ['eq',6] ['lte',3] ['gte',4] 'doubles' ['cd',7] (Countdown)
     store true = Charge action (a parked die adds to the cost die; called Store before 2026-12-18) · e Energy (default 1) · rg [min,max] Range to the boss
     t rules text shown to the player
     fx what the app does for you:
       d base damage · dv add the die's value · r red bonus to damage · times number of hits
       still extra damage if you haven't moved · moved [extra, yellowExtra] if you moved · ramp each repeat +1
       mv move up to N · mvv move up to the die's value · y yellow bonus to movement · mvFirst move before the damage
       ar Armor this round · b blue bonus to Armor or healing · arDiscard [dice, extra] · allyAr Armor for adjacent allies
       hl heal · nx [bonus, redExtra, yellowExtra] added to your next attack · self damage to yourself
       vuln extra damage you take from the boss ability this round · chain true · once true (once per round) · keep true (die stays in hand)
       ifv {v: die value, ...fields that replace the ones above when that value was used}
       sp special handler in the app · eq {hp,armor,int,power,speed} while Equipped
       aoe N hits every enemy within N hexes of you · linger true (the die is parked; the action resolves again next round)
       noPush true (wind and pushes can't move you this round) · fireproof true (no damage from marked hexes this round)
       arAdjEnemy N extra Armor per enemy next to you · arPerDiscard [perDie, max] · aar Armor for you or an ally (sp allyArmor)
       stay N extra damage at the end of the round if the boss is still on that hex · ifMoves N extra if the boss moves this round
       hlv add the die's value to the heal · scorchT the healed character is Scorched · noStar (not Starstruck if you soak)
*/
window.SIRK = {
  rules: 'Rulebook v4.7, rev 206',
  stage: 'Tiers 0-3, Tier 4 Plague Abbot, Eclipse Oracle, Powder Baron, Basilisk Matron and Iron Warlord with drops (proposed), Tier 5 Peak Tyrant, Tide Leviathan, Twin bosses and Stonehide Behemoth (proposed), Final boss the Wee Wizard (phases 1-2, proposed), Tier 5 General Gear, Trinkets and fourth Skills, Tier 6 shared drops and Peak Tyrant Capstones (proposed), two drops per character from Tier 5 bosses, Consumables (proposed)',
  baseHealth: 20,
  baseHealthByTier: { 4: 30, 5: 40, 6: 40 },   /* testing benchmark only, not a rule: how much Health a hero is expected to have built up by Tier 4 / 5 (benchHp in app.js) */
  maxLoadout: 5,
  stackCap: 4,                /* Consumables (proposed): a character brings 5 actions plus one Consumable stack of up to 4 copies */
  consChance: 0.5,           /* chance that each character finds a Consumable after a won fight (proposed 2026-11-26; was every fight) */
  potionAssume: 2,            /* balance assumption: half a stack of the Tier's healing potion */
  classes: {
    Rogue:     { start: ['iron_dagger', 'iron_shiv', 'dashing_shoes', 'slice_and_dice'] },
    Warrior:   { start: ['iron_sword', 'iron_shield', 'dashing_shoes', 'taunt'] },
    Archer:    { start: ['oak_bow', 'quick_shot', 'dashing_shoes', 'steady_aim'] },
    Mage:      { start: ['oak_staff', 'arcane_blast', 'dashing_shoes', 'equilibrium'] },
    Cleric:    { start: ['old_tome', 'healing_light', 'dashing_shoes', 'divine_focus'] },
    Barbarian: { start: ['iron_maul', 'bash', 'dashing_shoes', 'rage'] }
  },
  /* Backgrounds (proposed retune, 2026-11-16). Each active is a [7!] Countdown that costs no Energy to resolve.
     trig = what rolls the passive die, once per round: move / hurt (took damage last round) / d16 (paid a cost with a 1 or a 6) /
     two (bonuses of two different colors this round) / low (used a die showing 2 or lower) / cd (one of your Countdowns resolved). */
  backgrounds: {
    Ranger:    { trig: 'move', passive: 'Once per round, on your turn, when you move, roll 1 die.', active: 'Move up to 3. Your next attack this round deals +3 damage.', sp: 'bg_ranger' },
    Berserker: { trig: 'hurt', passive: 'At the start of your turn, if you took damage last round, roll 1 die.', active: 'Take 2 damage. Your next attack this round deals +6 damage.', sp: 'bg_berserk' },
    Mystic:    { trig: 'd16', passive: 'Once per round, when you pay a cost with a die showing 1 or 6, roll 1 die.', active: 'Add any number die to hand.', sp: 'addany' },
    Tactician: { trig: 'two', passive: 'Once per round, when you get bonuses of two different colors in the same round, roll 1 die.', active: "You choose which character this round's boss ability targets (abilities that target one character).", sp: 'bg_target' },
    Thief:     { trig: 'low', passive: 'Once per round, when you use a die showing 2 or lower, roll 1 die.', active: 'Reroll any number of dice in your hand.', sp: 'rerollall' },
    Warlock:   { trig: 'cd', passive: 'Once per round, when one of your Countdowns resolves, roll 1 die.', active: 'Add 3 to each of your other Countdowns. If you have none, add a [6] die to hand.', sp: 'cd3' }
  },
  actions: {
    /* Baseline: every character has these; no Tier, no bonuses */
    strike:     { n: 'Strike', type: 'Base', cls: 'base', tier: 0, c: 'any', rg: [1, 1], t: '1 damage. Not affected by bonuses.', fx: { d: 1, flat: true } },
    swift_step: { n: 'Swift Step', type: 'Base', cls: 'base', tier: 0, c: 'any', t: 'Move 1. Not affected by bonuses.', fx: { mv: 1, flat: true } },

    /* Shared General Gear */
    dashing_shoes: { n: 'Dashing Shoes', type: 'Item', cls: 'all', tier: 1, c: 'odd', t: 'Move up to 2(+Y).', fx: { mv: 2, y: 1 } },
    swift_boots:   { n: 'Swift Boots', type: 'Item', cls: 'all', tier: 2, c: 'any', t: 'Move up to 2(+Y).', fx: { mv: 2, y: 1 } },

    /* Rogue */
    iron_dagger:    { n: 'Iron Dagger', type: 'Wep', cls: 'Rogue', tier: 1, c: ['lte', 3], rg: [1, 1], t: 'Deal [?](+R) damage.', fx: { dv: 1, r: 1 } },
    steel_dagger:   { n: 'Steel Dagger', type: 'Wep', cls: 'Rogue', tier: 2, c: ['lte', 3], rg: [1, 1], t: 'Deal [?]+1(+2R) damage.', fx: { dv: 1, d: 1, r: 2 } },
    iron_shiv:      { n: 'Iron Shiv', type: 'Wep', cls: 'Rogue', tier: 1, c: ['lte', 2], rg: [1, 1], t: 'Deal 1 damage. Next attack this round deals 3(+R) more.', fx: { d: 1, nx: [3, 1, 0] } },
    steel_shiv:     { n: 'Steel Shiv', type: 'Wep', cls: 'Rogue', tier: 2, c: ['lte', 2], rg: [1, 1], t: 'Deal 1 damage. Next attack this round deals 6(+R) more.', fx: { d: 1, nx: [6, 1, 0] } },
    slice_and_dice: { n: 'Slice and Dice', type: 'Skill', cls: 'Rogue', tier: 3, c: 'any', t: 'Add 2 dice that sum up to the cost die. Splitting a [1] adds two [1] dice.', fx: { sp: 'split' } },

    /* Warrior */
    iron_sword:   { n: 'Iron Sword', type: 'Wep', cls: 'Warrior', tier: 1, c: ['lte', 4], rg: [1, 1], t: 'Deal [?](+R) damage.', fx: { dv: 1, r: 1 } },
    steel_sword:  { n: 'Steel Sword', type: 'Wep', cls: 'Warrior', tier: 2, c: ['lte', 4], rg: [1, 1], t: 'Deal [?]+1(+R) damage.', fx: { dv: 1, d: 1, r: 1 } },
    iron_shield:  { n: 'Iron Shield', type: 'Wep', cls: 'Warrior', tier: 1, c: ['gte', 4], t: 'Gain 2(+B) Armor this round.', fx: { ar: 2, b: 1 } },
    steel_shield: { n: 'Steel Shield', type: 'Wep', cls: 'Warrior', tier: 2, c: ['gte', 3], t: 'Gain 3(+B) Armor this round.', fx: { ar: 3, b: 1 } },
    taunt:        { n: 'Taunt', type: 'Skill', cls: 'Warrior', tier: 2, c: ['gte', 4], rg: [1, 2], t: 'Boss abilities that target a specific character target you instead this round.', fx: { sp: 'taunt' } },

    /* Archer */
    oak_bow:      { n: 'Oak Bow', type: 'Wep', cls: 'Archer', tier: 1, c: ['eq', 6], rg: [2, 4], t: 'Deal 4(+R) damage.', fx: { d: 4, r: 1 } },
    willow_bow:   { n: 'Willow Bow', type: 'Wep', cls: 'Archer', tier: 2, c: ['gte', 5], rg: [2, 4], t: 'Deal 5(+2R) damage.', fx: { d: 5, r: 2 } },
    quick_shot:   { n: 'Quick Shot', type: 'Skill', cls: 'Archer', tier: 1, c: 'odd', rg: [2, 4], t: 'Deal 2 damage, move 1(+Y).', fx: { d: 2, mv: 1, y: 1 } },
    quick_shot_1: { n: 'Quick Shot +1', type: 'Skill', cls: 'Archer', tier: 2, c: 'odd', rg: [2, 4], t: 'Deal 2 damage, move 2(+Y).', fx: { d: 2, mv: 2, y: 1 } },
    steady_aim:   { n: 'Steady Aim', type: 'Skill', cls: 'Archer', tier: 1, c: ['cd', 6], t: 'Add a [6] die to hand.', fx: { sp: 'add6' } },

    /* Mage */
    oak_staff:      { n: 'Oak Staff', type: 'Wep', cls: 'Mage', tier: 1, c: 'any', rg: [2, 4], t: 'Deal 1(+R) damage. Chain.', fx: { d: 1, r: 1, chain: true } },
    willow_staff:   { n: 'Willow Staff', type: 'Wep', cls: 'Mage', tier: 2, c: 'any', rg: [2, 4], t: 'Deal 2(+2R) damage. Chain.', fx: { d: 2, r: 2, chain: true } },
    arcane_blast:   { n: 'Arcane Blast', type: 'Skill', cls: 'Mage', tier: 1, c: ['eq', 4], rg: [2, 4], t: 'Deal 4(+R) damage.', fx: { d: 4, r: 1 } },
    arcane_blast_1: { n: 'Arcane Blast +1', type: 'Skill', cls: 'Mage', tier: 2, c: ['eq', 4], rg: [2, 4], t: 'Deal 5(+R) damage.', fx: { d: 5, r: 1 } },
    equilibrium:    { n: 'Equilibrium', type: 'Skill', cls: 'Mage', tier: 3, c: 'any', t: 'Raise or lower the cost die by 1. It stays in your hand.', fx: { sp: 'adjust1', keep: true } },

    /* Cleric */
    old_tome:        { n: 'Old Tome', type: 'Wep', cls: 'Cleric', tier: 1, c: 'even', rg: [1, 3], t: 'Deal 2(+R) damage.', fx: { d: 2, r: 1 } },
    bound_tome:      { n: 'Bound Tome', type: 'Wep', cls: 'Cleric', tier: 2, c: 'even', rg: [1, 3], t: 'Deal 3(+2R) damage.', fx: { d: 3, r: 2 } },
    healing_light:   { n: 'Healing Light', type: 'Skill', cls: 'Cleric', tier: 1, c: 'even', t: 'Heal yourself or an ally within 1-3 for 2(+B).', fx: { hl: 2, b: 1, hrg: 3 } },
    healing_light_1: { n: 'Healing Light +1', type: 'Skill', cls: 'Cleric', tier: 2, c: 'even', t: 'Heal yourself or an ally within 1-3 for 4(+B).', fx: { hl: 4, b: 1, hrg: 3 } },
    divine_focus:    { n: 'Divine Focus', type: 'Skill', cls: 'Cleric', tier: 1, c: ['cd', 7], t: 'Your next action this round has double effect, including bonuses.', fx: { sp: 'double' } },

    /* Barbarian */
    iron_maul:  { n: 'Iron Maul', type: 'Wep', cls: 'Barbarian', tier: 1, c: 'odd', rg: [1, 1], t: 'Deal [?](+R) damage.', fx: { dv: 1, r: 1 } },
    steel_maul: { n: 'Steel Maul', type: 'Wep', cls: 'Barbarian', tier: 2, c: 'odd', rg: [1, 1], t: 'Deal [?]+1(+2R) damage.', fx: { dv: 1, d: 1, r: 2 } },
    bash:       { n: 'Bash', type: 'Skill', cls: 'Barbarian', tier: 1, c: 'odd', e: 2, rg: [1, 1], t: 'Deal 3(+2R) damage. Costs 2 Energy.', fx: { d: 3, r: 2 } },
    bash_1:     { n: 'Bash +1', type: 'Skill', cls: 'Barbarian', tier: 2, c: 'odd', e: 2, rg: [1, 1], t: 'Deal 6(+2R) damage. Costs 2 Energy.', fx: { d: 6, r: 2 } },
    rage:       { n: 'Rage', type: 'Skill', cls: 'Barbarian', tier: 2, c: 'any', t: 'Reroll the cost die. Take 1 damage.', fx: { sp: 'rage', keep: true } },

    /* Findable abilities (any boss whose item Tiers include them) */
    shadowstep:  { n: 'Shadowstep', type: 'Skill', cls: 'all', tier: 2, c: 'doubles', t: 'Move up to 3. Next attack this round deals 1(+Y) more.', fx: { mv: 3, nx: [1, 0, 1] } },
    quick_shoes: { n: 'Quick Shoes', type: 'Item', cls: 'all', tier: 1, c: ['lte', 3], t: 'Move up to [?].', fx: { mvv: 1 } },
    blue_shoes:  { n: 'Blue Shoes', type: 'Item', cls: 'all', tier: 2, c: ['cd', 7], t: 'Teleport to an empty hex exactly 3 away. Speed does not apply.', fx: { sp: 'teleport', tp: 3, exact: true } },

    /* General Gear Trinkets, Tier 2 */
    heart_amulet: { n: 'Heart Amulet', type: 'Trinket', cls: 'all', tier: 2, t: 'Equipped: +6 Health.', fx: { eq: { hp: 6 } } },
    iron_charm:   { n: 'Iron Charm', type: 'Trinket', cls: 'all', tier: 2, t: 'Equipped: +1 Armor.', fx: { eq: { armor: 1 } } },
    sages_lens:   { n: "Sage's Lens", type: 'Trinket', cls: 'all', tier: 2, t: 'Equipped: +1 Intellect, +2 Health.', fx: { eq: { int: 1, hp: 2 } } },

    /* Giant Slime Boss Tier drops (Tier 1.5) */
    gelatin_guard: { n: 'Gelatin Guard', type: 'Wep', cls: 'boss', tier: 1.5, c: 'any', t: 'Gain 1(+B) Armor this round.', fx: { ar: 1, b: 1 } },
    goo_toss:      { n: 'Goo Toss', type: 'Skill', cls: 'boss', tier: 1.5, c: 'even', rg: [2, 3], t: 'Deal 2 damage.', fx: { d: 2 } },
    wobble:        { n: 'Wobble', type: 'Skill', cls: 'boss', tier: 1.5, c: 'any', t: 'Reroll a die in your hand.', fx: { sp: 'reroll1' } },
    acid_blast:    { n: 'Acid Blast', type: 'Skill', cls: 'boss', tier: 1.5, c: ['cd', 10], t: 'Deal 4 damage to all characters adjacent to you, allies included.', fx: { sp: 'acid', d: 4 } },

    /* Red Knight Boss Tier drops (Tier 2.5) */
    knights_greatsword: { n: "Knight's Greatsword", type: 'Wep', cls: 'boss', tier: 2.5, c: ['eq', 6], rg: [1, 1], t: 'Deal 6(+R) damage.', fx: { d: 6, r: 1 } },
    knights_plate:      { n: "Knight's Plate", type: 'Item', cls: 'boss', tier: 2.5, c: ['gte', 5], t: 'Gain 5(+B) Armor this round. Equipped: +4 Health.', fx: { ar: 5, b: 1, eq: { hp: 4 } } },
    charge:             { n: 'Bull Rush', type: 'Skill', cls: 'boss', tier: 2.5, c: ['eq', 5], t: 'Move up to 3(+Y) in a straight line to a hex adjacent to an enemy. Deal 5(+2R) damage to it.', fx: { mv: 3, y: 1, mvFirst: true, d: 5, r: 2, drg: [1, 1] } },
    sweep:              { n: 'Sweep', type: 'Skill', cls: 'boss', tier: 2.5, c: 'even', t: 'Deal 4(+2R) damage to every enemy adjacent to you. Take 1 damage.', fx: { d: 4, r: 2, self: 1, aoe: 1 } },

    /* Purple Mage Boss Tier drops */
    amethyst_staff: { n: 'Amethyst Staff', type: 'Wep', cls: 'boss', tier: 2.5, c: 'any', rg: [2, 4], t: 'Deal 2 damage. Chain. If you have not moved this round, deal 1 more.', fx: { d: 2, chain: true, still: 1 } },
    void_orb:       { n: 'Void Orb', type: 'Item', cls: 'boss', tier: 2.5, c: ['gte', 8], store: true, rg: [1, 3], t: 'Charge. Deal 3(+R) damage and gain 3(+B) Armor this round.', fx: { d: 3, r: 1, ar: 3, b: 1 } },
    beam:           { n: 'Beam', type: 'Skill', cls: 'boss', tier: 2.5, c: ['gte', 10], store: true, rg: [1, 4], t: 'Charge. Deal 8(+R) damage in a line towards the target. The first character or enemy in the line takes it, allies included.', fx: { d: 8, r: 1 } },
    blip:           { n: 'Blip', type: 'Skill', cls: 'boss', tier: 2.5, c: 'odd', t: 'Teleport to an empty hex up to 3 away. This does not count as moving, and Speed does not apply.', fx: { sp: 'teleport', tp: 3 } },

    /* Green Troll Boss Tier drops */
    troll_club: { n: 'Troll Club', type: 'Wep', cls: 'boss', tier: 2.5, c: 'any', rg: [1, 1], t: 'Deal 2 damage. If a [6] was used, deal 6(+R) instead.', fx: { d: 2, ifv: { v: 6, d: 6, r: 1 } } },
    troll_hide: { n: 'Troll Hide', type: 'Item', cls: 'boss', tier: 2.5, c: 'any', t: 'Gain 2(+B) Armor this round. If a [4] was used, gain 6(+B) instead.', fx: { ar: 2, b: 1, ifv: { v: 4, ar: 6 } } },
    regrowth:   { n: 'Regrowth', type: 'Skill', cls: 'boss', tier: 2.5, c: 'any', t: 'Heal yourself or an ally within 1-3 for 3(+B). If a [4] was used, heal 6(+B) instead.', fx: { hl: 3, b: 1, hrg: 3, ifv: { v: 4, hl: 6 } } },
    rock_toss:  { n: 'Rock Toss', type: 'Skill', cls: 'boss', tier: 2.5, c: 'any', rg: [2, 4], t: "Deal 1 damage. The target's next Move is 1 shorter, or 3 shorter if a [4] was used, to a minimum of 1.", fx: { d: 1, sp: 'slow' } },

    /* Orange Monk Boss Tier drops */
    monks_knuckles: { n: "Monk's Knuckles", type: 'Wep', cls: 'boss', tier: 2.5, c: 'any', rg: [1, 1], t: 'Deal 2(+R) damage, then move 1(+Y). Chain.', fx: { d: 2, r: 1, mv: 1, y: 1, chain: true } },
    hand_wraps:     { n: 'Hand Wraps', type: 'Item', cls: 'boss', tier: 2.5, c: 'any', t: 'Move up to 2(+Y). Your next attack this round deals +3(+R) damage. You take 1 extra damage from the boss ability this round.', fx: { mv: 2, y: 1, nx: [3, 1, 0], vuln: 1 } },
    flurry:         { n: 'Flurry', type: 'Skill', cls: 'boss', tier: 2.5, c: 'any', rg: [1, 1], t: 'Deal 3(+R) damage. Chain. Each repeat this round deals 1 more than the last.', fx: { d: 3, r: 1, chain: true, ramp: true } },
    hundred_fists:  { n: 'Hundred Fists', type: 'Skill', cls: 'boss', tier: 2.5, c: 'doubles', rg: [1, 1], t: 'Deal 2 damage 4 times. You take 1 extra damage from the boss ability this round.', fx: { d: 2, times: 4, vuln: 1 } },

    /* Yellow Bandit Boss Tier drops */
    hooked_dagger: { n: 'Hooked Dagger', type: 'Wep', cls: 'boss', tier: 2.5, c: ['lte', 3], rg: [1, 1], t: 'Deal [?]+1(+2R) damage. If you moved this round, deal 1(+Y) more.', fx: { dv: 1, d: 1, r: 2, moved: [1, 1] } },
    bandit_boots:  { n: 'Bandit Boots', type: 'Item', cls: 'boss', tier: 2.5, c: 'any', t: 'Move up to 3(+Y). Your next attack this round deals +2 damage.', fx: { mv: 3, y: 1, nx: [2, 0, 0] } },
    hit_and_run:   { n: 'Hit and Run', type: 'Skill', cls: 'boss', tier: 2.5, c: 'odd', rg: [1, 1], t: 'Deal 3(+R) damage, then move up to 1(+Y).', fx: { d: 3, r: 1, mv: 1, y: 1 } },
    ambush:        { n: 'Ambush', type: 'Skill', cls: 'boss', tier: 2.5, c: ['cd', 6], t: 'Teleport to an empty hex adjacent to an enemy within 4. Your next attack this round deals +3 damage.', fx: { sp: 'teleport', tp: 4, nx: [3, 0, 0], adjBoss: true } },

    /* Blue Golem Boss Tier drops */
    golem_fist: { n: 'Golem Fist', type: 'Wep', cls: 'boss', tier: 2.5, c: 'even', rg: [1, 1], t: 'Deal 3 damage. Gain 1(+B) Armor this round.', fx: { d: 3, ar: 1, b: 1 } },
    golem_core: { n: 'Golem Core', type: 'Item', cls: 'boss', tier: 2.5, c: 'any', t: 'Gain 2(+B) Armor this round. If you have 4 or more dice in your discard, gain 2 more.', fx: { ar: 2, b: 1, arDiscard: [4, 2] } },
    bulwark:    { n: 'Bulwark', type: 'Skill', cls: 'boss', tier: 2.5, c: ['gte', 4], t: 'Gain 4(+B) Armor this round. Each ally adjacent to you gains 2 Armor this round.', fx: { ar: 4, b: 1, allyAr: 2 } },
    salvage:    { n: 'Salvage', type: 'Skill', cls: 'boss', tier: 2.5, c: ['lte', 2], e: 0, t: 'Take 2 dice from your discard, roll them, and add them to your hand. Once per round. Costs no Energy.', fx: { sp: 'salvage', once: true } },

    /* General Gear, Tier 3 (drops from Tier 2 bosses) */
    fleet_boots:     { n: 'Fleet Boots', type: 'Item', cls: 'all', tier: 3, c: 'any', t: 'Move up to 3(+Y).', fx: { mv: 3, y: 1 } },
    mithril_dagger:  { n: 'Mithril Dagger', type: 'Wep', cls: 'Rogue', tier: 3, c: ['lte', 3], rg: [1, 1], t: 'Deal [?]+2(+2R) damage.', fx: { dv: 1, d: 2, r: 2 } },
    mithril_shiv:    { n: 'Mithril Shiv', type: 'Wep', cls: 'Rogue', tier: 3, c: ['lte', 2], rg: [1, 1], t: 'Deal 1 damage. Next attack this round deals 8(+R) more.', fx: { d: 1, nx: [8, 1, 0] } },
    mithril_sword:   { n: 'Mithril Sword', type: 'Wep', cls: 'Warrior', tier: 3, c: ['lte', 5], rg: [1, 1], t: 'Deal [?]+1(+R) damage.', fx: { dv: 1, d: 1, r: 1 } },
    mithril_shield:  { n: 'Mithril Shield', type: 'Wep', cls: 'Warrior', tier: 3, c: ['gte', 3], t: 'Gain 4(+2B) Armor this round.', fx: { ar: 4, b: 2 } },
    yew_bow:         { n: 'Yew Bow', type: 'Wep', cls: 'Archer', tier: 3, c: ['gte', 5], rg: [2, 4], t: 'Deal 6(+2R) damage.', fx: { d: 6, r: 2 } },
    quick_shot_2:    { n: 'Quick Shot +2', type: 'Skill', cls: 'Archer', tier: 3, c: 'odd', rg: [2, 4], t: 'Deal 3 damage, move 2(+Y).', fx: { d: 3, mv: 2, y: 1 } },
    yew_staff:       { n: 'Yew Staff', type: 'Wep', cls: 'Mage', tier: 3, c: 'any', rg: [2, 4], t: 'Deal 3(+2R) damage. Chain.', fx: { d: 3, r: 2, chain: true } },
    arcane_blast_2:  { n: 'Arcane Blast +2', type: 'Skill', cls: 'Mage', tier: 3, c: ['eq', 4], rg: [2, 4], t: 'Deal 6(+2R) damage.', fx: { d: 6, r: 2 } },
    gilded_tome:     { n: 'Gilded Tome', type: 'Wep', cls: 'Cleric', tier: 3, c: 'even', rg: [1, 3], t: 'Deal 4(+2R) damage.', fx: { d: 4, r: 2 } },
    healing_light_2: { n: 'Healing Light +2', type: 'Skill', cls: 'Cleric', tier: 3, c: 'even', t: 'Heal yourself or an ally within 1-3 for 7(+B).', fx: { hl: 7, b: 1, hrg: 3 } },
    mithril_maul:    { n: 'Mithril Maul', type: 'Wep', cls: 'Barbarian', tier: 3, c: 'odd', rg: [1, 1], t: 'Deal [?]+2(+3R) damage.', fx: { dv: 1, d: 2, r: 3 } },
    bash_2:          { n: 'Bash +2', type: 'Skill', cls: 'Barbarian', tier: 3, c: 'odd', e: 2, rg: [1, 1], t: 'Deal 8(+2R) damage. Costs 2 Energy.', fx: { d: 8, r: 2 } },

    /* General Gear Trinkets, Tier 3 */
    life_amulet:         { n: 'Life Amulet', type: 'Trinket', cls: 'all', tier: 3, t: 'Equipped: +9 Health.', fx: { eq: { hp: 9 } } },
    iron_heart_bracelet: { n: 'Iron Heart Bracelet', type: 'Trinket', cls: 'all', tier: 3, t: 'Equipped: +4 Health, +1 Armor.', fx: { eq: { hp: 4, armor: 1 } } },
    feather_anklet:      { n: 'Feather Anklet', type: 'Trinket', cls: 'all', tier: 3, t: 'Equipped: +1 Speed.', fx: { eq: { speed: 1 } } },

    /* Storm Herald Boss Tier drops (Tier 3.5): actions that Linger */
    storm_rod:        { n: 'Storm Rod', type: 'Wep', cls: 'boss', tier: 3.5, c: 'even', rg: [2, 4], t: 'Deal 3 damage. Linger.', fx: { d: 3, linger: true } },
    thunder_gauntlet: { n: 'Thunder Gauntlet', type: 'Wep', cls: 'boss', tier: 3.5, c: ['lte', 3], rg: [1, 1], t: 'Deal [?]+1 damage. Linger.', fx: { dv: 1, d: 1, linger: true } },
    static_cloak:     { n: 'Static Cloak', type: 'Item', cls: 'boss', tier: 3.5, c: 'any', t: 'Gain 2(+B) Armor this round. Linger.', fx: { ar: 2, b: 1, linger: true } },
    rolling_thunder:  { n: 'Rolling Thunder', type: 'Skill', cls: 'boss', tier: 3.5, c: 'any', t: 'Deal 2 damage to every enemy adjacent to you. Linger.', fx: { d: 2, aoe: 1, linger: true } },

    /* Gale Roc Boss Tier drops */
    roc_talon:     { n: 'Roc Talon', type: 'Wep', cls: 'boss', tier: 3.5, c: 'any', rg: [1, 1], t: 'Deal 2(+2R) damage, then move up to 1(+Y).', fx: { d: 2, r: 2, mv: 1, y: 1 } },
    wind_bow:      { n: 'Wind Bow', type: 'Wep', cls: 'boss', tier: 3.5, c: 'odd', rg: [2, 4], t: 'Deal 4 damage, then move up to 1(+Y).', fx: { d: 4, mv: 1, y: 1 } },
    feather_cloak: { n: 'Feather Cloak', type: 'Item', cls: 'boss', tier: 3.5, c: 'any', t: "Gain 4(+B) Armor this round. The wind and pushes can't move you this round.", fx: { ar: 4, b: 1, noPush: true } },
    tailwind:      { n: 'Tailwind', type: 'Skill', cls: 'boss', tier: 3.5, c: 'any', t: 'Move up to 3(+Y). Your next attack this round deals +3(+R) damage.', fx: { mv: 3, y: 1, nx: [3, 1, 0] } },

    /* Cinder Wyrm Boss Tier drops */
    ember_blade:     { n: 'Ember Blade', type: 'Wep', cls: 'boss', tier: 3.5, c: 'any', rg: [1, 1], t: 'Deal 2(+2R) damage. If you moved this round, deal 3 more.', fx: { d: 2, r: 2, moved: [3, 0] } },
    flare_wand:      { n: 'Flare Wand', type: 'Wep', cls: 'boss', tier: 3.5, c: 'any', rg: [2, 4], t: 'Deal 2(+R) damage. If you moved this round, deal 3 more.', fx: { d: 2, r: 1, moved: [3, 0] } },
    fireproof_cloak: { n: 'Fireproof Cloak', type: 'Item', cls: 'boss', tier: 3.5, c: 'any', t: 'Gain 4(+B) Armor this round. You take no damage from marked hexes this round.', fx: { ar: 4, b: 1, fireproof: true } },
    flame_burst:     { n: 'Flame Burst', type: 'Skill', cls: 'boss', tier: 3.5, c: 'any', t: 'Deal 3(+2R) damage to every enemy within 2 of you.', fx: { d: 3, r: 2, aoe: 2 } },

    /* Siege Ogre Boss Tier drops */
    siege_hammer:    { n: 'Siege Hammer', type: 'Wep', cls: 'boss', tier: 3.5, c: ['gte', 5], rg: [1, 1], t: 'Deal [?](+2R) damage.', fx: { dv: 1, r: 2 } },
    boulder_sling:   { n: 'Boulder Sling', type: 'Wep', cls: 'boss', tier: 3.5, c: 'even', rg: [2, 4], t: 'Deal 5(+R) damage.', fx: { d: 5, r: 1 } },
    stone_buckler:   { n: 'Stone Buckler', type: 'Item', cls: 'boss', tier: 3.5, c: 'any', t: 'Gain 4(+B) Armor this round. Each ally adjacent to you gains 2 Armor this round.', fx: { ar: 4, b: 1, allyAr: 2 } },
    shoulder_charge: { n: 'Shoulder Rush', type: 'Skill', cls: 'boss', tier: 3.5, c: 'any', t: 'Move up to 2(+Y) to a hex adjacent to an ally. Your next attack this round deals +3 damage.', fx: { mv: 2, y: 1, nx: [3, 0, 0] } },

    /* Tusk Matriarch Boss Tier drops */
    boar_spear:  { n: 'Boar Spear', type: 'Wep', cls: 'boss', tier: 3.5, c: 'even', rg: [1, 2], t: 'Deal 4(+2R) damage.', fx: { d: 4, r: 2 } },
    hunting_bow: { n: 'Hunting Bow', type: 'Wep', cls: 'boss', tier: 3.5, c: 'odd', rg: [2, 4], t: 'Deal 4(+R) damage.', fx: { d: 4, r: 1 } },
    thick_hide:  { n: 'Thick Hide', type: 'Item', cls: 'boss', tier: 3.5, c: 'any', t: 'Gain 3(+B) Armor this round, plus 1 for each enemy adjacent to you.', fx: { ar: 3, b: 1, arAdjEnemy: 1 } },
    tusk_charge: { n: 'Tusk Rush', type: 'Skill', cls: 'boss', tier: 3.5, c: 'any', t: 'Move up to 3(+Y) in a straight line. Deal 2(+R) damage to every enemy you pass or end next to.', fx: { mv: 3, y: 1, mvFirst: true, d: 2, r: 1, aoe: 1 } },

    /* Consumables (proposed, 2026-11-17): brought in the Consumable slot as a stack of up to 4 copies of one item; each use spends a copy for good.
       Healing potions heal only yourself, a flat amount with no colour bonus (about 15% of base Health each: 2 / 3 / 4 at base 20, 5 at base 30, 7 at base 40). No Gold value: they can't be traded in. */
    lesser_healing_potion:   { n: 'Lesser Healing Potion', type: 'Cons', cls: 'all', tier: 1, c: 'any', t: 'Heal yourself for 2. Consumable.', fx: { hl: 2, hrg: 0 } },
    healing_potion:          { n: 'Healing Potion', type: 'Cons', cls: 'all', tier: 2, c: 'any', t: 'Heal yourself for 3. Consumable.', fx: { hl: 3, hrg: 0 } },
    greater_healing_potion:  { n: 'Greater Healing Potion', type: 'Cons', cls: 'all', tier: 3, c: 'any', t: 'Heal yourself for 4. Consumable.', fx: { hl: 4, hrg: 0 } },
    superior_healing_potion: { n: 'Superior Healing Potion', type: 'Cons', cls: 'all', tier: 4, c: 'any', t: 'Heal yourself for 5. Consumable.', fx: { hl: 5, hrg: 0 } },
    supreme_healing_potion:  { n: 'Supreme Healing Potion', type: 'Cons', cls: 'all', tier: 5, c: 'any', t: 'Heal yourself for 7. Consumable.', fx: { hl: 7, hrg: 0 } },

    /* Plague Abbot Boss Tier drops (Tier 5.5, 18 Gold) */
    plague_cleaver: { n: 'Plague Cleaver', type: 'Wep', cls: 'boss', tier: 5.5, c: ['gte', 5], rg: [1, 1], t: 'Deal 7(+2R) damage, +6 if you are at half Health or lower.', fx: { d: 7, r: 2, low: 6 } },
    plague_sling:   { n: 'Plague Sling', type: 'Wep', cls: 'boss', tier: 5.5, c: 'odd', rg: [2, 4], t: 'Deal 5 damage, +6 if you are at half Health or lower. Chain.', fx: { d: 5, low: 6, chain: true } },
    miasma_step:    { n: 'Miasma Step', type: 'Skill', cls: 'boss', tier: 5.5, c: ['gte', 5], t: 'Move up to 2(+Y). Your next attack this round deals +6(+14R) damage.', fx: { mv: 2, y: 1, nx: [6, 14, 0] } },
    abbots_rosary:  { n: "Abbot's Rosary", type: 'Trinket', cls: 'boss', tier: 5.5, t: 'Equipped: your healing actions (not Consumables) heal +5, and remove 1 Blight from the target first.', fx: { eq: {}, rosary: 5 } },

    /* Eclipse Oracle Boss Tier drops (Tier 5.5, 18 Gold) */
    eclipse_fang:   { n: 'Eclipse Fang', type: 'Wep', cls: 'boss', tier: 5.5, c: 'odd', rg: [1, 1], t: 'Deal 5(+R) damage, +6 if you moved this round.', fx: { d: 5, r: 1, moved: [6, 0] } },
    starfall_staff: { n: 'Starfall Staff', type: 'Wep', cls: 'boss', tier: 5.5, c: ['cd', 10], rg: [2, 4], t: 'Deal 10 damage.', fx: { d: 10 } },
    umbral_veil:    { n: 'Umbral Veil', type: 'Skill', cls: 'boss', tier: 5.5, c: ['gte', 4], store: true, t: 'Charge. Gain 9(+B) Armor this round, and every ally adjacent to you gains 5. If you soak this round, you take half the soak damage (rounded down).', fx: { ar: 9, b: 1, allyAr: 5, halfSoak: true } },
    oracles_eye:    { n: "Oracle's Eye", type: 'Trinket', cls: 'boss', tier: 5.5, t: 'Equipped: +3 Intellect. Twice per round, you may reroll a die in your hand.', fx: { eq: { int: 3 }, rerolls: 2 } },
    /* Powder Baron Boss Tier drops (Tier 5.5, 18 Gold; proposed 2026-11-18) */
    keg_maul:       { n: 'Keg Maul', type: 'Wep', cls: 'boss', tier: 5.5, c: ['gte', 9], store: true, rg: [1, 1], t: 'Charge. Deal 5(+12R) damage.', fx: { d: 5, r: 12 } },
    blunderbuss:    { n: 'Blunderbuss', type: 'Wep', cls: 'boss', tier: 5.5, c: ['eq', 6], rg: [2, 3], t: 'Deal 10(+28R) damage. Take 2 damage.', fx: { d: 10, r: 28, self: 2 } },
    blast_shield:   { n: 'Blast Shield', type: 'Item', cls: 'boss', tier: 5.5, c: ['gte', 3], t: "Gain 5(+9B) Armor this round. You can't be Staggered this round.", fx: { ar: 5, b: 9, noStagger: true } },
    short_fuse:     { n: 'Short Fuse', type: 'Trinket', cls: 'boss', tier: 5.5, t: 'Equipped: your Countdowns, background active included, need 3 less to resolve (a [7!] resolves at 4).', fx: { eq: {}, fuse: 3 } },

    /* Basilisk Matron Boss Tier drops (Tier 5.5, 18 Gold; proposed 2026-11-19) */
    basilisk_fang: { n: 'Basilisk Fang', type: 'Wep', cls: 'boss', tier: 5.5, c: 'odd', rg: [1, 1], t: "Deal 5(+R) damage, +6 if you are in the boss's rear.", fx: { d: 5, r: 1, rear: 6 } },
    gorgon_sling:  { n: 'Gorgon Sling', type: 'Wep', cls: 'boss', tier: 5.5, c: ['gte', 5], rg: [2, 4], t: "Deal 6(+2R) damage, +6 if you are in the boss's flank.", fx: { d: 6, r: 2, flank: 6 } },
    stoneform:     { n: 'Stoneform', type: 'Skill', cls: 'boss', tier: 5.5, c: 'any', t: "Spend all your Energy, this action's included. Gain 4(+B) Armor this round for each Energy spent. For the rest of the round you can't move or be moved (no pushes, pulls or knockback).", fx: { sp: 'stoneform', ars: 4, b: 1 } },
    mirror_scale:  { n: 'Mirror Scale', type: 'Trinket', cls: 'boss', tier: 5.5, t: 'Equipped: once per round, ignore the first Blight, Shadow, Stone or Sunder you would gain.', fx: { eq: {}, mirror: true } },

    /* Iron Warlord Boss Tier drops (Tier 5.5, 18 Gold; proposed 2026-11-19) */
    warlords_axe:  { n: "Warlord's Axe", type: 'Wep', cls: 'boss', tier: 5.5, c: ['gte', 5], rg: [1, 1], t: 'Deal 5(+14R) damage. Chain.', fx: { d: 5, r: 14, chain: true } },
    war_horn:      { n: 'War Horn', type: 'Item', cls: 'boss', tier: 5.5, c: ['gte', 3], t: 'Gain 4(+9B) Armor this round, and every ally within 2 gains 5.', fx: { ar: 4, b: 9, allyAr: 5, allyRg: 2 } },
    challenge:     { n: 'Challenge', type: 'Skill', cls: 'boss', tier: 5.5, c: ['gte', 3], rg: [1, 2], t: 'Boss abilities that target a specific character target you instead this round. Gain 4(+B) Armor this round.', fx: { sp: 'taunt', ar: 4, b: 1 } },
    iron_pauldron: { n: 'Iron Pauldron', type: 'Trinket', cls: 'boss', tier: 5.5, t: "Equipped: +16 Health. You can't be Staggered.", fx: { eq: { hp: 16 }, noStaggerEq: true } },

    /* Consumable Findables (proposed, 2026-11-17). Drawn one per character after each won fight (draw: Tonic 1/2, Remedy 1/3, Curio 1/6).
       Tonics: simple boosts scaled by Tier (Armor about 1.5x a potion's heal). Remedies: answers to boss mechanics, no Tier; once found, sold at the Apothecary.
       Curios: one-time rule-benders, no Tier, rare. */
    iron_tonic_1: { n: 'Lesser Iron Tonic', type: 'Cons', fam: 'Tonic', cls: 'all', tier: 1, c: 'any', t: 'Gain 3 Armor this round. Consumable.', fx: { ar: 3, flat: true } },
    fire_flask_1: { n: 'Lesser Fire Flask', type: 'Cons', fam: 'Tonic', cls: 'all', tier: 1, c: 'any', rg: [1, 3], t: 'Deal 3 damage to an enemy within 1-3. Consumable.', fx: { d: 3, flat: true } },
    iron_tonic_2: { n: 'Iron Tonic', type: 'Cons', fam: 'Tonic', cls: 'all', tier: 2, c: 'any', t: 'Gain 4 Armor this round. Consumable.', fx: { ar: 4, flat: true } },
    fire_flask_2: { n: 'Fire Flask', type: 'Cons', fam: 'Tonic', cls: 'all', tier: 2, c: 'any', rg: [1, 3], t: 'Deal 5 damage to an enemy within 1-3. Consumable.', fx: { d: 5, flat: true } },
    iron_tonic_3: { n: 'Greater Iron Tonic', type: 'Cons', fam: 'Tonic', cls: 'all', tier: 3, c: 'any', t: 'Gain 6 Armor this round. Consumable.', fx: { ar: 6, flat: true } },
    fire_flask_3: { n: 'Greater Fire Flask', type: 'Cons', fam: 'Tonic', cls: 'all', tier: 3, c: 'any', rg: [1, 3], t: 'Deal 6 damage to an enemy within 1-3. Consumable.', fx: { d: 6, flat: true } },
    iron_tonic_4: { n: 'Superior Iron Tonic', type: 'Cons', fam: 'Tonic', cls: 'all', tier: 4, c: 'any', t: 'Gain 8 Armor this round. Consumable.', fx: { ar: 8, flat: true } },
    fire_flask_4: { n: 'Superior Fire Flask', type: 'Cons', fam: 'Tonic', cls: 'all', tier: 4, c: 'any', rg: [1, 3], t: 'Deal 8 damage to an enemy within 1-3. Consumable.', fx: { d: 8, flat: true } },
    iron_tonic_5: { n: 'Supreme Iron Tonic', type: 'Cons', fam: 'Tonic', cls: 'all', tier: 5, c: 'any', t: 'Gain 10 Armor this round. Consumable.', fx: { ar: 10, flat: true } },
    fire_flask_5: { n: 'Supreme Fire Flask', type: 'Cons', fam: 'Tonic', cls: 'all', tier: 5, c: 'any', rg: [1, 3], t: 'Deal 10 damage to an enemy within 1-3. Consumable.', fx: { d: 10, flat: true } },
    stoneskin_3: { n: 'Greater Stoneskin Draught', type: 'Cons', fam: 'Tonic', cls: 'all', tier: 3, c: 'any', t: '+1 Armor for the rest of the fight. Once per fight. Consumable.', fx: { sp: 'stoneskin', amt: 1, fightOnce: true } },
    stoneskin_4: { n: 'Superior Stoneskin Draught', type: 'Cons', fam: 'Tonic', cls: 'all', tier: 4, c: 'any', t: '+2 Armor for the rest of the fight. Once per fight. Consumable.', fx: { sp: 'stoneskin', amt: 2, fightOnce: true } },
    stoneskin_5: { n: 'Supreme Stoneskin Draught', type: 'Cons', fam: 'Tonic', cls: 'all', tier: 5, c: 'any', t: '+3 Armor for the rest of the fight. Once per fight. Consumable.', fx: { sp: 'stoneskin', amt: 3, fightOnce: true } },
    antidote:       { n: 'Antidote', type: 'Cons', fam: 'Remedy', cls: 'all', tier: 0, c: 'any', t: 'Remove all your Blight and heal 4 for each Blight removed. You gain no Blight this round. Consumable.', fx: { sp: 'antidote' } },
    smoke_bomb:     { n: 'Smoke Bomb', type: 'Cons', fam: 'Remedy', cls: 'all', tier: 0, c: 'any', t: "This round the boss can't target you or any ally next to you, and it doesn't turn. If no one is left to target, its single-target attack misses. Consumable.", fx: { sp: 'smoke' } },
    fire_tonic:     { n: 'Fire Tonic', type: 'Cons', fam: 'Remedy', cls: 'all', tier: 0, c: 'any', t: 'You take no damage from marked hexes, lava or fire tokens this round. Consumable.', fx: { sp: 'firetonic' } },
    hourglass_sand: { n: 'Hourglass Sand', type: 'Cons', fam: 'Curio', cls: 'all', tier: 0, c: 'any', e: 0, t: 'Shuffle your discard back into your pool, then roll 1 die. Costs no Energy. Consumable.', fx: { sp: 'hourglass' } },
    blank_scroll:   { n: 'Blank Scroll', type: 'Cons', fam: 'Curio', cls: 'all', tier: 0, c: 'any', e: 0, t: 'Your next action this round costs no Energy, and its die stays in your hand. Costs no Energy. Consumable.', fx: { sp: 'scroll' } },
    swap_stone:     { n: 'Swap Stone', type: 'Cons', fam: 'Curio', cls: 'all', tier: 0, c: 'any', t: 'Swap places with an ally or an enemy within 3. This does not count as moving. Consumable.', fx: { sp: 'swap' } },
    lucky_coin:     { n: 'Lucky Coin', type: 'Cons', fam: 'Curio', cls: 'all', tier: 0, c: 'any', e: 0, t: 'Set one die in your hand to any value. Costs no Energy. Consumable.', fx: { sp: 'coin' } },

    /* Fight-only action (Crystal Sovereign) */
    seize_orb: { n: 'Seize the Orb', type: 'Fight', cls: 'fight', tier: 0, c: 'any', t: 'Pick up the Orb of Omnipotence from your hex. While you hold it you can use only Items and Skills, and it burns you at the end of every round. Putting it down is free. Only against the Wee Wizard.', fx: { sp: 'seize' } },
    shatter: { n: 'Shatter', type: 'Fight', cls: 'fight', tier: 0, c: ['gte', 4], t: 'Remove a crystal pillar next to you. Only in this fight.', fx: { sp: 'shatter' } },

    /* General Gear, Tier 4 (drops from Tier 3 bosses) */
    adamant_dagger:  { n: 'Adamant Dagger', type: 'Wep', cls: 'Rogue', tier: 4, c: ['lte', 3], rg: [1, 1], t: 'Deal [?]+3(+2R) damage.', fx: { dv: 1, d: 3, r: 2 } },
    adamant_shiv:    { n: 'Adamant Shiv', type: 'Wep', cls: 'Rogue', tier: 4, c: ['lte', 2], rg: [1, 1], t: 'Deal 1 damage. Next attack this round deals 10(+R) more.', fx: { d: 1, nx: [10, 1, 0] } },
    adamant_sword:   { n: 'Adamant Sword', type: 'Wep', cls: 'Warrior', tier: 4, c: ['lte', 5], rg: [1, 1], t: 'Deal [?]+2(+R) damage.', fx: { dv: 1, d: 2, r: 1 } },
    adamant_shield:  { n: 'Adamant Shield', type: 'Wep', cls: 'Warrior', tier: 4, c: ['gte', 3], t: 'Gain 6(+3B) Armor this round.', fx: { ar: 6, b: 3 } },
    ironwood_bow:    { n: 'Ironwood Bow', type: 'Wep', cls: 'Archer', tier: 4, c: ['gte', 5], rg: [2, 4], t: 'Deal 7(+2R) damage.', fx: { d: 7, r: 2 } },
    quick_shot_3:    { n: 'Quick Shot +3', type: 'Skill', cls: 'Archer', tier: 4, c: 'odd', rg: [2, 4], t: 'Deal 4 damage, move 2(+Y).', fx: { d: 4, mv: 2, y: 1 } },
    ironwood_staff:  { n: 'Ironwood Staff', type: 'Wep', cls: 'Mage', tier: 4, c: 'any', rg: [2, 4], t: 'Deal 4(+2R) damage. Chain.', fx: { d: 4, r: 2, chain: true } },
    arcane_blast_3:  { n: 'Arcane Blast +3', type: 'Skill', cls: 'Mage', tier: 4, c: ['eq', 4], rg: [2, 4], t: 'Deal 7(+2R) damage.', fx: { d: 7, r: 2 } },
    runed_tome:      { n: 'Runed Tome', type: 'Wep', cls: 'Cleric', tier: 4, c: 'even', rg: [1, 3], t: 'Deal 5(+3R) damage.', fx: { d: 5, r: 3 } },
    healing_light_3: { n: 'Healing Light +3', type: 'Skill', cls: 'Cleric', tier: 4, c: 'even', t: 'Heal yourself or an ally within 1-3 for 10(+B).', fx: { hl: 10, b: 1, hrg: 3 } },
    adamant_maul:    { n: 'Adamant Maul', type: 'Wep', cls: 'Barbarian', tier: 4, c: 'odd', rg: [1, 1], t: 'Deal [?]+3(+3R) damage.', fx: { dv: 1, d: 3, r: 3 } },
    bash_3:          { n: 'Bash +3', type: 'Skill', cls: 'Barbarian', tier: 4, c: 'odd', e: 2, rg: [1, 1], t: 'Deal 10(+2R) damage. Costs 2 Energy.', fx: { d: 10, r: 2 } },

    /* General Gear, Tier 5 (drops from Tier 4 bosses; rulebook 9.3, not benchmarked before 2026-11-19) */
    starmetal_dagger: { n: 'Starmetal Dagger', type: 'Wep', cls: 'Rogue', tier: 5, c: ['lte', 3], rg: [1, 1], t: 'Deal [?]+4(+2R) damage.', fx: { dv: 1, d: 4, r: 2 } },
    starmetal_shiv:   { n: 'Starmetal Shiv', type: 'Wep', cls: 'Rogue', tier: 5, c: ['lte', 2], rg: [1, 1], t: 'Deal 1 damage. Next attack this round deals 12(+R) more.', fx: { d: 1, nx: [12, 1, 0] } },
    starmetal_sword:  { n: 'Starmetal Sword', type: 'Wep', cls: 'Warrior', tier: 5, c: 'any', rg: [1, 1], t: 'Deal [?]+1(+2R) damage.', fx: { dv: 1, d: 1, r: 2 } },
    starmetal_shield: { n: 'Starmetal Shield', type: 'Wep', cls: 'Warrior', tier: 5, c: ['gte', 3], t: 'Gain 8(+2B) Armor this round.', fx: { ar: 8, b: 2 } },
    elderwood_bow:    { n: 'Elderwood Bow', type: 'Wep', cls: 'Archer', tier: 5, c: ['gte', 5], rg: [2, 4], t: 'Deal 8(+2R) damage.', fx: { d: 8, r: 2 } },
    quick_shot_4:     { n: 'Quick Shot +4', type: 'Skill', cls: 'Archer', tier: 5, c: 'odd', rg: [2, 4], t: 'Deal 5 damage, move 2(+Y).', fx: { d: 5, mv: 2, y: 1 } },
    elderwood_staff:  { n: 'Elderwood Staff', type: 'Wep', cls: 'Mage', tier: 5, c: 'any', rg: [2, 4], t: 'Deal 5(+2R) damage. Chain.', fx: { d: 5, r: 2, chain: true } },
    arcane_blast_4:   { n: 'Arcane Blast +4', type: 'Skill', cls: 'Mage', tier: 5, c: ['eq', 4], rg: [2, 4], t: 'Deal 8(+2R) damage.', fx: { d: 8, r: 2 } },
    ancient_tome:     { n: 'Ancient Tome', type: 'Wep', cls: 'Cleric', tier: 5, c: 'even', rg: [1, 3], t: 'Deal 6(+3R) damage.', fx: { d: 6, r: 3 } },
    healing_light_4:  { n: 'Healing Light +4', type: 'Skill', cls: 'Cleric', tier: 5, c: 'even', t: 'Heal yourself or an ally within 1-3 for 12(+B).', fx: { hl: 12, b: 1, hrg: 3 } },
    starmetal_maul:   { n: 'Starmetal Maul', type: 'Wep', cls: 'Barbarian', tier: 5, c: 'odd', rg: [1, 1], t: 'Deal [?]+4(+3R) damage.', fx: { dv: 1, d: 4, r: 3 } },
    bash_4:           { n: 'Bash +4', type: 'Skill', cls: 'Barbarian', tier: 5, c: 'odd', e: 2, rg: [1, 1], t: 'Deal 12(+2R) damage. Costs 2 Energy.', fx: { d: 12, r: 2 } },

    /* Tier 5 fourth Skills (rulebook 9.3; drop from Tier 4 bosses, class-filtered) */
    booming_taunt:       { n: 'Booming Taunt', type: 'Skill', cls: 'Warrior', tier: 5, c: ['gte', 4], rg: [1, 4], t: 'Gain 4(+B) Armor this round and Taunt: boss abilities that target a specific character target you instead this round.', fx: { sp: 'taunt', ar: 4, b: 1 } },
    slice_and_dice_nice: { n: 'Slice and Dice Nice', type: 'Skill', cls: 'Rogue', tier: 5, c: 'any', e: 0, t: 'Add 2 dice that sum up to the cost die. Splitting a [1] adds two [1] dice. Once per round. Costs no Energy.', fx: { sp: 'split', once: true } },
    steadier_aim:        { n: 'Steadier Aim', type: 'Skill', cls: 'Archer', tier: 5, c: ['cd', 6], t: 'Add a [6] die to hand. The next action using this die as its cost spends no Energy this round.', fx: { sp: 'add6free' } },
    balance:             { n: 'Balance', type: 'Skill', cls: 'Mage', tier: 5, c: 'any', e: 0, t: 'Raise or lower the cost die by 2. It stays in your hand. Once per round. Costs no Energy.', fx: { sp: 'adjust2', keep: true, once: true } },
    divine_fervor:       { n: 'Divine Fervor', type: 'Skill', cls: 'Cleric', tier: 5, c: ['cd', 7], t: 'Your next action this round has triple effect, including bonuses.', fx: { sp: 'triple' } },
    rage_moar:           { n: 'Rage Moar', type: 'Skill', cls: 'Barbarian', tier: 5, c: 'any', e: 0, t: 'Reroll the cost die. Take 1 damage. Twice per round. Costs no Energy.', fx: { sp: 'rage', keep: true, perRound: 2 } },

    /* Peak Tyrant Boss Tier drops (Tier 6.5, 26 Gold; retuned 2026-11-20; rulebook 9.9.1) */
    summit_maul:    { n: 'Summit Maul', type: 'Wep', cls: 'boss', tier: 6.5, c: ['gte', 5], rg: [1, 1], t: "Deal 3(+2R) damage, +8 if you haven't moved this round.", fx: { d: 3, r: 2, still: 8 } },
    boulder_toss:   { n: 'Boulder Toss', type: 'Wep', cls: 'boss', tier: 6.5, c: 'odd', rg: [2, 4], t: 'Deal 4(+10R) damage, then move up to 1(+Y) straight away from the target.', fx: { d: 4, r: 10, mv: 1, y: 1 } },
    climbing_hooks: { n: 'Climbing Hooks', type: 'Item', cls: 'boss', tier: 6.5, c: ['gte', 3], t: "Gain 9(+2B) Armor this round. You can't be knocked back this round.", fx: { ar: 9, b: 2, noPush: true } },
    rockslide_maul: { n: 'Rockslide Maul', type: 'Wep', cls: 'Barbarian', cap: true, tier: 6.5, c: ['eq', 5], rg: [1, 1], t: 'Capstone. Deal 7 damage, +1 for each Health you are missing.', fx: { d: 7, miss: 1 } },
    summit_longbow: { n: 'Summit Longbow', type: 'Wep', cls: 'Archer', cap: true, tier: 6.5, c: ['gte', 5], rg: [2, 4], t: "Capstone. Deal 4(+8R) damage, +2 for each hex to the target if you haven't moved this round. Gain 0(+6B) Armor this round.", fx: { d: 4, r: 8, hexStill: 2, arB: 6 } },
    avalanche_orb:  { n: 'Avalanche Orb', type: 'Skill', cls: 'Mage', cap: true, tier: 6.5, c: ['gte', 12], store: true, multi: true, rg: [2, 4], t: 'Capstone. Charge: any number of dice can be charged on it each round. Deal 4(+8R) damage.', fx: { d: 4, r: 8 } },
    bedrock_charm:  { n: 'Bedrock Charm', type: 'Trinket', cls: 'boss', tier: 6.5, t: "Equipped: +6 Armor while you haven't moved this round (being pushed, pulled or knocked back doesn't count).", fx: { eq: {}, stillAr: 6 } },

    /* Tide Leviathan Boss Tier drops (Tier 6.5, 26 Gold; proposed 2026-11-22; names are placeholders; rulebook 9.9.2) */
    riptide_knives: { n: 'Riptide Knives', type: 'Wep', cls: 'Rogue', cap: true, tier: 6.5, c: 'any', rg: [1, 1], t: 'Capstone. Deal 8 damage. If you paid with a [1], the Energy is refunded.', fx: { d: 8, refund1: true } },
    coral_longbow:  { n: 'Coral Longbow', type: 'Wep', cls: 'Archer', cap: true, tier: 6.5, c: ['gte', 5], rg: [2, 4], t: 'Capstone. Deal 4(+8Y)(+8B) damage, +6 if you are next to an ally.', fx: { d: 4, yd: 8, bd: 8, ally: 6 } },
    maelstrom_orb:  { n: 'Maelstrom Orb', type: 'Skill', cls: 'Mage', cap: true, tier: 6.5, c: ['cd', 12], rg: [2, 4], t: 'Capstone. Countdown. When it resolves, deal 3 damage for each die in your hand (the dice stay in your hand).', fx: { d: 0, perHand: 3 } },
    anchor_chain:   { n: 'Tide Anchor', type: 'Item', cls: 'boss', tier: 6.5, c: ['gte', 3], t: 'Gain 9(+2B) Armor this round. If you end the round in water, lava or a marked hex, gain 1 Energy next round.', fx: { ar: 9, b: 2, anchorE: true } },

    /* Twin bosses (Sol and Luna) Boss Tier drops (Tier 6.5, 26 Gold; proposed 2026-11-23; names are placeholders; rulebook 9.9.3) */
    sunplate_slam:   { n: 'Sunplate Slam', type: 'Wep', cls: 'Warrior', cap: true, tier: 6.5, c: ['gte', 4], rg: [1, 1], t: 'Capstone. This round, after the boss acts, deal twice your Armor in damage to it if you are next to it.', fx: { d: 0, armDmg: 2 } },
    penumbra_blade:  { n: 'Penumbra Blade', type: 'Wep', cls: 'Rogue', cap: true, tier: 6.5, c: 'any', rg: [1, 1], t: "Capstone. Move up to 2(+Y), then deal 4 damage, doubled if you are directly behind the target (on its rear line).", fx: { mv: 2, y: 1, mvFirst: true, d: 4, behind: 2 } },
    moonwell_prayer: { n: 'Moonwell Prayer', type: 'Skill', cls: 'Cleric', cap: true, tier: 6.5, c: 'even', t: 'Capstone. Heal yourself or an ally within 1-3 for 16(+B). Healing past full Health becomes Armor this round at half (rounded down).', fx: { hl: 16, b: 1, hrg: 3, overAr: 0.5 } },
    twinned_step:    { n: 'Twinned Step', type: 'Item', cls: 'boss', tier: 6.5, c: 'any', t: 'Set a marker in your hex, then move up to 3(+2Y). Any time this round, step back to the marker at no cost.', fx: { mv: 3, y: 2, sp: 'twinstep' } },

    /* Stonehide Behemoth Boss Tier drops (Tier 6.5, 26 Gold; proposed 2026-11-24; names are placeholders; rulebook 9.9.4) */
    stonewall_aegis: { n: 'Stonewall Aegis', type: 'Wep', cls: 'Warrior', cap: true, tier: 6.5, c: 'any', t: 'Capstone. Gain 7(+4B) Armor this round. If a blue die paid the cost, the Energy is refunded.', fx: { ar: 7, b: 4, refundB: true } },
    quarry_hammer:   { n: 'Quarry Hammer', type: 'Wep', cls: 'Barbarian', cap: true, tier: 6.5, c: 'any', rg: [1, 1], t: 'Capstone. Deal 2(+8R) damage. Add any number of extra red dice from your hand at no Energy; each adds the red bonus again.', fx: { d: 2, r: 8, dumpR: true } },
    cairn_prayer:    { n: 'Cairn Prayer', type: 'Skill', cls: 'Cleric', cap: true, tier: 6.5, c: 'even', t: 'Capstone. Heal yourself or an ally within 1-3 for 4(+B), plus 3 for each die in your discard (up to 6 dice).', fx: { hl: 4, b: 1, hrg: 3, hlDisc: 3, hlDiscN: 6 } },

    /* Tier 6 shared drops (proposed 2026-11-22): only Tier 5 bosses drop them (Tier 6 items, 24 Gold); rulebook 9.3 and 9.9. Tuned in Tier 5 kits. */
    omni_orb:          { n: 'Omni-orb', type: 'Item', cls: 'all', cap: true, tier: 6, c: 'any', t: 'Capstone. Deal 0(+8R) damage to an enemy within 1-3. Heal you or an ally within 1-3 for 0(+8B). Move you or an ally up to 0(+3Y). The app moves you; move an ally by hand.', fx: { d: 0, r: 8, drg: [1, 3], omniB: 8, omniY: 3, hrg: 3 } },
    colorcast:         { n: 'Colorcast', type: 'Skill', cls: 'all', cap: true, tier: 6, c: ['cd', 12], rg: [1, 4], t: 'Capstone. Countdown. Deal 5 damage once for each color among the dice that filled it (up to 3 hits).', fx: { d: 5, colorHits: true } },
    pegasian_shoes:    { n: 'Pegasian Shoes', type: 'Item', cls: 'all', cap: true, tier: 6, c: 'any', t: 'Capstone. Move up to 3(+2Y). Your next action this round adds +4(+2Y) once to each of its numbers (damage, Armor, healing, movement), after doubling or tripling.', fx: { mv: 3, y: 2, peg: [4, 2] } },
    observation_haki:  { n: 'Observation Haki', type: 'Skill', cls: 'all', cap: true, tier: 6, c: 'any', e: 2, t: "Capstone. Park a stance die: the die stays on this action from round to round. Spend a die showing the same number to dodge: until the end of the round the boss's abilities don't damage or affect you (Attrition still does), and you can't soak or share a split. Using any other die swaps the stance die. Costs 2 Energy.", fx: { sp: 'haki', keep: true } },
    executioners_mark: { n: "Executioner's Mark", type: 'Trinket', cls: 'all', tier: 6, t: 'Equipped: attacks paid with a [6] deal +12 damage.', fx: { eq: {}, six: 12 } },
    prayer_beads:      { n: 'Prayer Beads', type: 'Trinket', cls: 'all', tier: 6, t: 'Equipped: every Chain repeat deals +14 damage.', fx: { eq: {}, chainB: 14 } },
    momentum_band:     { n: 'Momentum Band', type: 'Trinket', cls: 'all', tier: 6, t: 'Equipped: your first attack each round after you move deals +7 damage.', fx: { eq: {}, mom: 7 } },
    menders_charm:     { n: "Mender's Charm", type: 'Trinket', cls: 'all', tier: 6, t: 'Equipped: your heals (not Consumables) heal +6, and an ally you heal may move 1.', fx: { eq: {}, mend: 6 } },
    ward_stone:        { n: 'Ward Stone', type: 'Trinket', cls: 'all', tier: 6, t: 'Equipped: gain 1 Armor for every die in your discard (up to +8).', fx: { eq: {}, ward: [1, 8] } },
    anchor_sigil:      { n: 'Anchor Sigil', type: 'Trinket', cls: 'all', tier: 6, t: "Equipped: while you haven't moved this round, your attacks deal +3 damage.", fx: { eq: {}, anchor: 3 } },
    hourglass:         { n: 'Hourglass', type: 'Trinket', cls: 'all', tier: 6, t: 'Equipped, always on: your Countdowns need 3 less (background active included). Once per round: the first die you park on a Countdown counts +4.', fx: { eq: {}, hg: 4, fuse: 3 } },
    weighted_die:      { n: 'Weighted Die', type: 'Trinket', cls: 'all', tier: 6, t: 'Equipped: once per round, set a die in your hand to any value. Take 2 damage.', fx: { eq: {}, setAny: true, setCost: 2 } },

    /* General Gear Trinkets, Tier 5 */
    titan_amulet:           { n: 'Titan Amulet', type: 'Trinket', cls: 'all', tier: 5, t: 'Equipped: +15 Health.', fx: { eq: { hp: 15 } } },
    mithril_heart_bracelet: { n: 'Mithril Heart Bracelet', type: 'Trinket', cls: 'all', tier: 5, t: 'Equipped: +10 Health, +1 Armor.', fx: { eq: { hp: 10, armor: 1 } } },

    /* General Gear Trinkets, Tier 4 */
    vigor_amulet:         { n: 'Vigor Amulet', type: 'Trinket', cls: 'all', tier: 4, t: 'Equipped: +12 Health.', fx: { eq: { hp: 12 } } },
    steel_heart_bracelet: { n: 'Steel Heart Bracelet', type: 'Trinket', cls: 'all', tier: 4, t: 'Equipped: +7 Health, +1 Armor.', fx: { eq: { hp: 7, armor: 1 } } },
    steel_charm:          { n: 'Steel Charm', type: 'Trinket', cls: 'all', tier: 4, t: 'Equipped: +2 Armor.', fx: { eq: { armor: 2 } } },
    sages_crown:          { n: "Sage's Crown", type: 'Trinket', cls: 'all', tier: 4, t: 'Equipped: +2 Intellect, +4 Health.', fx: { eq: { int: 2, hp: 4 } } },
    might_ring:           { n: 'Might Ring', type: 'Trinket', cls: 'all', tier: 4, t: 'Equipped: +1 Power.', fx: { eq: { power: 1 } } },

    /* Rune Warden Boss Tier drops (Tier 4.5) */
    runic_blade:  { n: 'Runic Blade', type: 'Wep', cls: 'boss', tier: 4.5, c: ['gte', 5], rg: [1, 1], t: "Deal 4(+2R) damage. Mark the target's hex: at the end of the round, an enemy still on it takes 3 more.", fx: { d: 4, r: 2, stay: 3 } },
    rune_staff:   { n: 'Rune Staff', type: 'Wep', cls: 'boss', tier: 4.5, c: 'doubles', rg: [2, 4], t: "Deal 7(+2R) damage. Mark the target's hex: at the end of the round, an enemy still on it takes 3 more.", fx: { d: 7, r: 2, stay: 3 } },
    warding_rune: { n: 'Warding Rune', type: 'Item', cls: 'boss', tier: 4.5, c: ['gte', 5], t: 'Gain 7(+6B) Armor this round. Linger.', fx: { ar: 7, b: 6, linger: true } },
    rune_step:    { n: 'Rune Step', type: 'Skill', cls: 'boss', tier: 4.5, c: ['cd', 7], t: 'Teleport to an empty hex up to 3 away. Your next attack this round deals +6 damage.', fx: { sp: 'teleport', tp: 3, nx: [6, 0, 0] } },

    /* Magma Colossus Boss Tier drops */
    magma_maul:     { n: 'Magma Maul', type: 'Wep', cls: 'boss', tier: 4.5, c: ['eq', 6], rg: [1, 1], t: 'Deal 9(+15R) damage.', fx: { d: 9, r: 15 } },
    fire_bolt:      { n: 'Fire Bolt', type: 'Wep', cls: 'boss', tier: 4.5, c: ['cd', 8], rg: [2, 4], t: 'Deal 7 damage.', fx: { d: 7 } },
    obsidian_plate: { n: 'Obsidian Plate', type: 'Item', cls: 'boss', tier: 4.5, c: 'any', t: 'Gain 2(+B) Armor this round, +1 for each die in your discard (up to +8).', fx: { ar: 2, b: 1, arPerDiscard: [1, 8] } },
    molten_burst:   { n: 'Molten Burst', type: 'Skill', cls: 'boss', tier: 4.5, c: 'doubles', t: 'Deal 11(+2R) damage to every enemy within 2 of you.', fx: { d: 11, r: 2, aoe: 2 } },

    /* Comet Caller Boss Tier drops */
    meteor_fist: { n: 'Meteor Fist', type: 'Wep', cls: 'boss', tier: 4.5, c: ['lte', 2], rg: [1, 1], t: 'Deal 5(+10R) damage.', fx: { d: 5, r: 10 } },
    star_bow:    { n: 'Star Bow', type: 'Wep', cls: 'boss', tier: 4.5, c: ['gte', 10], store: true, rg: [2, 4], t: 'Charge. Deal 6(+10R) damage.', fx: { d: 6, r: 10 } },
    star_aegis:  { n: 'Star Aegis', type: 'Item', cls: 'boss', tier: 4.5, c: ['lte', 3], t: 'Gain 8(+B) Armor this round. If you soak this round, you are not Starstruck.', fx: { ar: 8, b: 1, noStar: true } },
    nova:        { n: 'Nova', type: 'Skill', cls: 'boss', tier: 4.5, c: ['cd', 12], t: 'Deal 11 damage to every enemy within 2 of you.', fx: { d: 11, aoe: 2 } },

    /* Earth Juggernaut Boss Tier drops */
    branding_iron:     { n: 'Branding Iron', type: 'Wep', cls: 'boss', tier: 4.5, c: 'odd', rg: [1, 1], t: 'Deal 5 damage. If the target moves this round, deal 5 more.', fx: { d: 5, ifMoves: 5 } },
    cauterizing_sigil: { n: 'Cauterizing Sigil', type: 'Item', cls: 'boss', tier: 4.5, c: ['gte', 3], t: 'Heal yourself or an ally within 1-3 for [?]+3(+B). The target is Scorched (draws 1 fewer die next round, minimum 1).', fx: { hl: 3, hlv: 1, b: 1, hrg: 3, scorchT: true } },
    juggernaut_plate:  { n: 'Juggernaut Plate', type: 'Item', cls: 'boss', tier: 4.5, c: 'odd', t: 'Gain 9(+B) Armor this round.', fx: { ar: 9, b: 1 } },
    eruption_strike:   { n: 'Eruption Strike', type: 'Skill', cls: 'boss', tier: 4.5, c: ['cd', 11], rg: [1, 3], t: 'Deal 10 damage to a target 1 hex away, 7 to one 2 hexes away, or 4 to one 3 hexes away.', fx: { sp: 'eruption' } },

    /* Crystal Sovereign Boss Tier drops */
    shard_knife:  { n: 'Shard Knife', type: 'Wep', cls: 'boss', tier: 4.5, c: ['lte', 3], rg: [1, 1], t: 'Deal 7(+R) damage. Chain.', fx: { d: 7, r: 1, chain: true } },
    prism_lance:  { n: 'Prism Lance', type: 'Wep', cls: 'boss', tier: 4.5, c: ['eq', 6], rg: [2, 4], t: 'Deal 9(+15R) damage.', fx: { d: 9, r: 15 } },
    mirror_shard: { n: 'Mirror Shard', type: 'Item', cls: 'boss', tier: 4.5, c: ['gte', 4], t: 'You or an ally within 1-3 gains 6(+8B) Armor this round.', fx: { sp: 'allyArmor', aar: 6, b: 8 } },
    shatterpoint: { n: 'Shatterpoint', type: 'Skill', cls: 'boss', tier: 4.5, c: ['cd', 8], t: 'Your next attack this round deals +9 damage and ignores Hardened.', fx: { sp: 'pierce', nx: [9, 0, 0] } }
  },

  /* Boss cards. tg target: closest / furthest / ldd (last dealt damage) / adjacent / all / self.
     rg Range, checked after the boss moves. ops run in order:
       ['move', n, 'toward'|'away']  ['tpadj'] teleport next to the target
       ['dmg', n, who, times]  who: target / adjB (next to the boss) / tAdj (target and characters next to it) / all / others (not next to the boss) / line
       ['lunge', n] damage, +1 if the boss moved 3 or more  ['push', n] target away from the boss  ['pull'] everyone 1 toward the boss, 5 damage if blocked
       ['bstatus', key] boss status until its next ability  ['cflag', key] on the target  ['grind'] target moves 2 dice from pool to discard  ['stink']
       ['note', text] something to do by hand
     Tier 2: ['ring', n, from, to] damage to characters that many hexes away · ['split', n] split damage
       ['wind', n, downwind] everyone, more if downwind (and Blown away) · ['dive', n, downwind] the target · ['blow'] the wind blows
       ['marks'] the card's marked hexes deal md damage (mark: line / adjB / tAdj / notAdjB, placed on reveal) · ['summon', n] boars
     Boss flags: two (Health is listed for two characters) · ringHeal · wind · herd (starting boars; Hardened while any lives)
     Card flags: linger · tt (target text)
     Tier 3: ['lava'] characters off the safe hexes take the card's lava damage (safe: r12 / r23 / each / trail, placed on reveal)
       ['soak'] the card's soak tokens (soak: [[distance, soak, blast, beam?]...], placed by the players on reveal)
       ['firecheck', n] everything on a fire token takes n · ['fireline'] ['firebrand'] ['firetarget'] place fire tokens · ['detonate', n]
       ['pulse', n] each pillar hits adjacent characters · ['pillar', distance] the players place a pillar · ['pillarheal', n] per pillar
     Boss flags: markHeal · scorch · mired · hardened (always) · shatter + pillars (starting pillars) · fireReveal on a card */
  bosses: [
    { id: 'slime', n: 'Giant Slime', tier: 0, hp: 18, color: '#6b9a3a', gold: 3,
      blurb: 'Teaching boss. Every ability targets the closest character.',
      drops: ['gelatin_guard', 'goo_toss', 'wobble', 'acid_blast'], first: 'acid_blast',
      cards: [
        { n: 'Slam', e: 2, count: 2, tg: 'closest', rg: 1, t: 'Deal 4 damage. The Slime does not move.', ops: [['dmg', 4, 'target']] },
        { n: 'Slither', e: 2, count: 2, tg: 'closest', rg: 1, t: 'Move up to 3 towards the target. Deal 2 damage.', ops: [['move', 3, 'toward'], ['dmg', 2, 'target']] },
        { n: 'Acid Spray', e: 3, count: 1, shuffle: true, tg: 'closest', rg: 3, t: 'Deal 3 damage to the target and all characters adjacent to it.', ops: [['dmg', 3, 'tAdj']] }
      ] },
    { id: 'red_knight', n: 'Red Knight', tier: 1, hp: 22, color: '#b8322a', gold: 4,
      blurb: 'Red lane. Exact-number costs and self-damage for bigger hits.',
      drops: ['knights_greatsword', 'knights_plate', 'charge', 'sweep'],
      cards: [
        { n: 'Slice', e: 2, count: 3, tg: 'closest', rg: 1, t: 'Move 2. Deal 4 damage.', ops: [['move', 2, 'toward'], ['dmg', 4, 'target']] },
        { n: 'Thrust', e: 2, count: 2, tg: 'ldd', rg: 1, t: 'Move 3. Deal 4 damage.', ops: [['move', 3, 'toward'], ['dmg', 4, 'target']] },
        { n: 'Sweep', e: 1, count: 2, tg: 'adjacent', t: 'Deal 4 damage to all adjacent characters.', ops: [['dmg', 4, 'adjB']] },
        { n: 'Rush', e: 3, count: 1, shuffle: true, tg: 'furthest', t: 'Move in a line to an empty space adjacent to the target. Deal 5 damage to the target and to characters moved through.', ops: [['move', 9, 'toward'], ['dmg', 5, 'target'], ['note', 'Characters the Red Knight moved through also take 5: add those hits by hand.']] }
      ] },
    { id: 'purple_mage', n: 'Purple Mage', tier: 1, hp: 22, color: '#7a4bb0', gold: 4,
      blurb: 'Purple lane. Stored dice pay for big hits, with bonuses for not moving.',
      drops: ['amethyst_staff', 'void_orb', 'beam', 'blip'],
      cards: [
        { n: 'Beam', e: 2, count: 2, tg: 'ldd', rg: 4, t: 'Deal 6 damage in a line towards the target. The first character in line takes it.', ops: [['dmg', 6, 'line']] },
        { n: 'Burst', e: 2, count: 3, tg: 'closest', rg: 4, t: 'Deal 4 damage to the target and all characters adjacent to it.', ops: [['dmg', 4, 'tAdj']] },
        { n: 'Blip', e: 1, count: 2, tg: 'furthest', t: 'Move to an empty space adjacent to the target, then deal 1 damage to all adjacent characters.', ops: [['tpadj'], ['dmg', 1, 'adjB']] },
        { n: 'Pull', e: 3, count: 1, shuffle: true, tg: 'all', t: 'Push every character 1 towards the Purple Mage. Characters take 5 damage if they hit the Purple Mage or terrain.', ops: [['pull']] }
      ] },
    { id: 'green_troll', n: 'Green Troll', tier: 1, hp: 22, color: '#3f8a4f', gold: 4,
      blurb: 'Green lane. Support that scales with the die, and exact-number upgrades.',
      drops: ['troll_club', 'troll_hide', 'regrowth', 'rock_toss'],
      cards: [
        { n: 'Rock Throw', e: 2, count: 2, tg: 'furthest', rg: 4, t: 'Deal 1 damage. That character cannot use yellow dice next round.', ops: [['dmg', 1, 'target'], ['cflag', 'noYellowNext']] },
        { n: 'Bonk', e: 2, count: 3, tg: 'ldd', rg: 1, t: 'Move 1. Deal 5 damage.', ops: [['move', 1, 'toward'], ['dmg', 5, 'target']] },
        { n: 'Stink', e: 2, count: 2, tg: 'adjacent', t: 'Deal 2 damage to all adjacent characters. If any are hit, Stink stays and is recast with the next boss ability.', ops: [['stink']] },
        { n: 'Regeneration', e: 1, count: 1, shuffle: true, tg: 'self', t: 'Until the next ability, the Green Troll heals 2 each time it takes damage.', ops: [['bstatus', 'regen']] }
      ] },
    { id: 'orange_monk', n: 'Orange Monk', tier: 1, hp: 22, color: '#d9792b', gold: 4,
      blurb: 'Orange lane. Chained small hits and moves, paid for by taking more damage.',
      drops: ['monks_knuckles', 'hand_wraps', 'flurry', 'hundred_fists'],
      cards: [
        { n: 'Flurry', e: 2, count: 3, tg: 'closest', rg: 1, t: 'Move 2. Deal 3 damage twice.', ops: [['move', 2, 'toward'], ['dmg', 3, 'target', 2]] },
        { n: 'Palm Strike', e: 2, count: 2, tg: 'ldd', rg: 1, t: 'Move 2. Deal 3 damage and push the target 1 away.', ops: [['move', 2, 'toward'], ['dmg', 3, 'target'], ['push', 1]] },
        { n: 'Open Stance', e: 1, count: 2, tg: 'adjacent', t: 'Deal 3 damage to all adjacent characters. Until the next ability, the Orange Monk takes 1 extra damage from each hit.', ops: [['dmg', 3, 'adjB'], ['bstatus', 'open']] },
        { n: 'Hundred Fists', e: 3, count: 1, shuffle: true, tg: 'lowest', rg: 1, t: 'Move 3. Deal 1 damage 5 times.', ops: [['move', 3, 'toward'], ['dmg', 1, 'target', 5]] }
      ] },
    { id: 'yellow_bandit', n: 'Yellow Bandit', tier: 1, hp: 22, color: '#c79a12', gold: 4,
      blurb: 'Yellow lane. Big moves, and attacks that do more after you move.',
      drops: ['hooked_dagger', 'bandit_boots', 'hit_and_run', 'ambush'],
      cards: [
        { n: 'Lunge', e: 2, count: 3, tg: 'furthest', rg: 1, t: 'Move up to 4 towards the target. Deal 4 damage, +1 if it moved 3 or more.', ops: [['move', 4, 'toward'], ['lunge', 4]] },
        { n: 'Hit and Run', e: 2, count: 2, tg: 'closest', rg: 1, t: 'Deal 3 damage, then move up to 3 away from the target.', ops: [['dmg', 3, 'target'], ['move', 3, 'away']] },
        { n: 'Throwing Knives', e: 1, count: 2, tg: 'ldd', rg: 3, t: 'Deal 2 damage, then move up to 2 away from the target.', ops: [['dmg', 2, 'target'], ['move', 2, 'away']] },
        { n: 'Ambush', e: 3, count: 1, shuffle: true, tg: 'lowest', t: 'Teleport to an empty hex adjacent to the target. Deal 6 damage.', ops: [['tpadj'], ['dmg', 6, 'target']] }
      ] },
    { id: 'blue_golem', n: 'Blue Golem', tier: 1, hp: 22, color: '#2f6fca', gold: 4,
      blurb: 'Blue lane. Armor and shields, plus actions that use your discard.',
      drops: ['golem_fist', 'golem_core', 'bulwark', 'salvage'],
      cards: [
        { n: 'Stone Fist', e: 2, count: 3, tg: 'closest', rg: 1, t: 'Move 1. Deal 5 damage.', ops: [['move', 1, 'toward'], ['dmg', 5, 'target']] },
        { n: 'Bulwark', e: 2, count: 2, tg: 'adjacent', t: 'Deal 1 damage to all adjacent characters. Until the next ability, each hit on the Blue Golem deals 2 less damage.', ops: [['dmg', 1, 'adjB'], ['bstatus', 'bulwark']] },
        { n: 'Grind', e: 1, count: 2, tg: 'ldd', rg: 1, t: 'Deal 3 damage. That character moves 2 dice from their pool to their discard.', ops: [['dmg', 3, 'target'], ['grind']] },
        { n: 'Avalanche', e: 3, count: 1, shuffle: true, tg: 'all', t: 'Deal 5 damage to characters adjacent to the Blue Golem and 2 damage to everyone else.', ops: [['dmg', 5, 'adjB'], ['dmg', 2, 'others']] }
      ]
    },
    { id: 'storm_herald', n: 'Storm Herald', tier: 2, hp: 64, two: true, color: '#5b6fd6', gold: 6, ringHeal: 3,
      blurb: 'Delayed attack. Never moves. Its storm strikes in rings and most cards Linger, so you face this ring and the last one. It heals 3 for each character its rings hit.',
      drops: ['storm_rod', 'thunder_gauntlet', 'static_cloak', 'rolling_thunder'],
      cards: [
        { n: 'Lightning Bolt', e: 2, count: 3, tg: 'all', tt: 'characters 3 or more away', t: 'Deal 8 damage to every character 3 or more hexes from the Storm Herald.', ops: [['ring', 8, 3, 9]] },
        { n: 'Rolling Thunder', e: 2, count: 2, tg: 'all', tt: 'all adjacent characters', linger: true, t: 'Deal 13 damage to every character adjacent to the Storm Herald. Linger.', ops: [['ring', 13, 1, 1]] },
        { n: 'Static Field', e: 1, count: 2, tg: 'all', tt: 'characters 2-3 away', linger: true, t: 'Deal 8 damage to every character 2 or 3 hexes from the Storm Herald. Linger.', ops: [['ring', 8, 2, 3]] },
        { n: 'Thunderstorm', e: 3, count: 1, shuffle: true, tg: 'all', linger: true, t: 'Deal 8 damage to all characters. Linger.', ops: [['ring', 8, 0, 9]] }
      ] },
    { id: 'gale_roc', n: 'Gale Roc', tier: 2, hp: 64, two: true, color: '#3f9bb0', gold: 6, wind: true,
      blurb: 'Windy arena. Every attack hits much harder on characters downwind of it, and they are Blown away: pushed 2 with the wind and 1 less Energy next round. Shaded hexes are downwind.',
      drops: ['roc_talon', 'wind_bow', 'feather_cloak', 'tailwind'],
      cards: [
        { n: 'Gale Feathers', e: 2, count: 3, tg: 'all', t: 'Deal 4 damage, or 11 to characters downwind.', ops: [['wind', 4, 11]] },
        { n: 'Gust', e: 2, count: 2, tg: 'all', t: 'Deal 2 damage, or 13 to characters downwind. Then the wind blows.', ops: [['wind', 2, 13], ['blow']] },
        { n: 'Dive', e: 1, count: 2, tg: 'furthest', rg: 1, t: 'Move up to 4 towards the target. Deal 3 damage, or 10 if the target is downwind.', ops: [['move', 4, 'toward'], ['dive', 3, 10]] },
        { n: 'Tempest', e: 3, count: 1, shuffle: true, tg: 'all', t: 'Deal 4 damage, or 15 to characters downwind. Then the wind blows.', ops: [['wind', 4, 15], ['blow']] }
      ] },
    { id: 'cinder_wyrm', n: 'Cinder Wyrm', tier: 2, hp: 62, two: true, color: '#c2501f', gold: 6, scorch: true,
      blurb: 'Damage areas. Never moves. Each card marks hexes with fire when it is revealed; step out before it resolves. A character hit by marked hexes is Scorched: 1 fewer die next round.',
      drops: ['ember_blade', 'flare_wand', 'fireproof_cloak', 'flame_burst'],
      cards: [
        { n: 'Flame Line', e: 2, count: 3, tg: 'closest', rg: 4, mark: 'line', md: 7, t: 'When revealed: mark a line of hexes from the Cinder Wyrm through the target to the arena edge. Deal 4 damage. Marked hexes deal 7 damage.', ops: [['dmg', 4, 'target'], ['marks']] },
        { n: 'Ring of Fire', e: 2, count: 2, tg: 'closest', rg: 4, mark: 'adjB', md: 7, t: 'When revealed: mark every hex adjacent to the Cinder Wyrm. Deal 2 damage. Marked hexes deal 7 damage.', ops: [['dmg', 2, 'target'], ['marks']] },
        { n: 'Meteor', e: 1, count: 2, tg: 'furthest', rg: 4, mark: 'tAdj', md: 6, t: "When revealed: mark the target's hex and every hex adjacent to it. Deal 2 damage. Marked hexes deal 6 damage.", ops: [['dmg', 2, 'target'], ['marks']] },
        { n: 'Inferno', e: 3, count: 1, shuffle: true, tg: 'all', mark: 'notAdjB', md: 8, t: 'When revealed: mark every hex that is not adjacent to the Cinder Wyrm. Deal 4 damage. Marked hexes deal 8 damage.', ops: [['dmg', 4, 'all'], ['marks']] }
      ] },
    { id: 'siege_ogre', n: 'Siege Ogre', tier: 2, hp: 54, two: true, color: '#7d6a4a', gold: 6,
      blurb: 'Split damage. Does not move. Smash and Earthshaker are split between the target and everyone next to it, and a lone target takes double; Ground Pound hits everyone next to its target.',
      drops: ['siege_hammer', 'boulder_sling', 'stone_buckler', 'shoulder_charge'],
      cards: [
        { n: 'Smash', e: 2, count: 3, tg: 'ldd', rg: 4, t: 'Deal 10 split damage. Alone, the target takes 20.', ops: [['split', 10]] },
        { n: 'Ground Pound', e: 2, count: 2, tg: 'furthest', rg: 4, t: 'Deal 7 damage to the target and every character adjacent to it.', ops: [['dmg', 7, 'tAdj']] },
        { n: 'Boulder Toss', e: 1, count: 2, tg: 'furthest', rg: 4, t: 'Deal 4 damage.', ops: [['dmg', 4, 'target']] },
        { n: 'Earthshaker', e: 3, count: 1, shuffle: true, tg: 'lowest', rg: 4, t: 'Deal 14 split damage. Alone, the target takes 28.', ops: [['split', 14]] }
      ] },
    { id: 'tusk_matriarch', n: 'Tusk Matriarch', tier: 2, hp: 44, two: true, color: '#8a4a3a', gold: 6, herd: 2,
      blurb: 'Summons. She starts with 2 boars and Call the Herd brings 3 more. While any boar lives she is Hardened (half damage from attacks). Boars have 5 Health, move 1 and deal 3 to the closest character after her ability. Tap an enemy on the board to aim at it.',
      drops: ['boar_spear', 'hunting_bow', 'thick_hide', 'tusk_charge'],
      cards: [
        { n: 'Gore', e: 2, count: 3, tg: 'closest', rg: 1, t: 'Move 2. Deal 7 damage.', ops: [['move', 2, 'toward'], ['dmg', 7, 'target']] },
        { n: 'Tusk Sweep', e: 2, count: 2, tg: 'adjacent', t: 'Deal 6 damage to all adjacent characters.', ops: [['dmg', 6, 'adjB']] },
        { n: 'Rush', e: 1, count: 2, tg: 'furthest', rg: 1, t: 'Move up to 4 towards the target. Deal 5 damage.', ops: [['move', 4, 'toward'], ['dmg', 5, 'target']] },
        { n: 'Call the Herd', e: 3, count: 1, shuffle: true, tg: 'self', t: 'Place 3 boars on empty hexes adjacent to the Tusk Matriarch.', ops: [['summon', 3]] }
      ] },
    { id: 'rune_warden', n: 'Rune Warden', tier: 3, hp: 88, two: true, color: '#4a7f8c', gold: 10, markHeal: 3,
      blurb: 'Damage areas and delayed attack. Never moves. Every card marks hexes and Lingers, so the runes explode again at the end of the next round: find a hex clear of both layers. It heals 3 for each character its marked hexes hit.',
      drops: ['runic_blade', 'rune_staff', 'warding_rune', 'rune_step'],
      cards: [
        { n: 'Rune Line', e: 2, count: 3, tg: 'closest', rg: 4, mark: 'line', md: 8, linger: true, t: 'When revealed: mark a line of hexes from the Rune Warden through the target to the arena edge. Deal 2 damage. Marked hexes deal 8 damage. Linger.', ops: [['dmg', 2, 'target'], ['marks']] },
        { n: 'Rune Circle', e: 2, count: 2, tg: 'furthest', rg: 4, mark: 'tAdj', md: 8, linger: true, t: "When revealed: mark the target's hex and every hex adjacent to it. Deal 2 damage. Marked hexes deal 8 damage. Linger.", ops: [['dmg', 2, 'target'], ['marks']] },
        { n: 'Far Runes', e: 1, count: 1, tg: 'all', mark: 'far3', md: 7, linger: true, t: 'When revealed: mark every hex 3 or more hexes from the Rune Warden. Deal 2 damage. Marked hexes deal 7 damage. Linger.', ops: [['dmg', 2, 'all'], ['marks']] },
        { n: 'Near Runes', e: 1, count: 1, tg: 'all', mark: 'adjB', md: 3, linger: true, t: 'When revealed: mark every hex adjacent to the Rune Warden. Deal 2 damage. Marked hexes deal 3 damage. Linger.', ops: [['dmg', 2, 'all'], ['marks']] },
        { n: 'Doom Sigil', e: 3, count: 1, shuffle: true, tg: 'all', mark: 'chars', md: 10, linger: true, t: "When revealed: mark every character's hex. Deal 4 damage. Marked hexes deal 10 damage. Linger.", ops: [['dmg', 4, 'all'], ['marks']] }
      ] },
    { id: 'magma_colossus', n: 'Magma Colossus', tier: 3, hp: 86, two: true, color: '#b5461d', gold: 10, mired: true,
      blurb: 'Lava floor. Each card places safe hexes (green) when revealed; when it resolves, every character not on one takes its lava damage and is Mired (1 less Energy next round). On Fault Line the furthest character lays a trail of safe hexes as it moves.',
      drops: ['magma_maul', 'fire_bolt', 'obsidian_plate', 'molten_burst'],
      cards: [
        { n: 'Magma Fist', e: 2, count: 3, tg: 'closest', rg: 1, safe: 'r12', lava: 7, t: 'When revealed: safe tokens on every hex 1 or 2 from the Magma Colossus. Move 2. Deal 6 damage. Lava deals 7.', ops: [['move', 2, 'toward'], ['dmg', 6, 'target'], ['lava']] },
        { n: 'Crust Shift', e: 2, count: 2, tg: 'closest', tt: 'all characters', safe: 'r23', lava: 7, t: 'When revealed: safe tokens on every hex 2 or 3 from the Magma Colossus. Deal 2 damage. Lava deals 7. Then it moves 1 hex toward the closest character.', ops: [['dmg', 2, 'all'], ['lava'], ['move', 1, 'toward']] },
        { n: 'Cinder Rain', e: 1, count: 2, tg: 'all', safe: 'each', lava: 7, t: 'When revealed: place one safe token on an empty hex next to each character (players choose). Deal 1 damage. Lava deals 7.', ops: [['dmg', 1, 'all'], ['lava']] },
        { n: 'Fault Line', e: 3, count: 1, shuffle: true, tg: 'all', safe: 'trail', lava: 14, t: 'When revealed: a safe token under the furthest character; this round, every hex it moves through gets a safe token too. Deal 3 damage. Lava deals 14.', ops: [['dmg', 3, 'all'], ['lava']] }
      ] },
    { id: 'comet_caller', n: 'Comet Caller', tier: 3, hp: 72, two: true, color: '#4b4fa8', gold: 10, starstruck: true,
      blurb: 'Soak. Never moves. Each card places soak tokens (you pick the hexes). A character on a token takes its soak damage; a token nobody stands on blasts everyone. A soaker is Starstruck until the end of the next round and takes double if they soak again.',
      drops: ['meteor_fist', 'star_bow', 'star_aegis', 'nova'],
      cards: [
        { n: 'Falling Star', e: 2, count: 2, tg: 'all', soak: [[2, 3, 8]], t: 'When revealed: place a soak token on a hex 2 from the Comet Caller. Deal 1 damage. Soak 3, blast 8.', ops: [['dmg', 1, 'all'], ['soak']] },
        { n: 'Star Beam', e: 2, count: 1, tg: 'all', soak: [[2, 3, 8, true]], t: 'When revealed: place a soak token on a hex 2 from the Comet Caller. Deal 1 damage. Soak 3, blast 8. The first character on the line from the Comet Caller to the token soaks it instead.', ops: [['dmg', 1, 'all'], ['soak']] },
        { n: 'Meteor Shower', e: 2, count: 2, tg: 'all', soak: [[1, 2, 7], [3, 2, 7]], t: 'When revealed: place a soak token next to the Comet Caller and another on a hex 3 from it. Deal 1 damage. Soak 2 each, blast 7 each.', ops: [['dmg', 1, 'all'], ['soak']] },
        { n: 'Gravity Well', e: 1, count: 2, tg: 'all', soak: [[1, 2, 7]], t: 'When revealed: place a soak token next to the Comet Caller. Deal 1 damage. Soak 2, blast 7.', ops: [['dmg', 1, 'all'], ['soak']] },
        { n: 'Supernova', e: 3, count: 1, shuffle: true, tg: 'all', soak: [[2, 4, 14]], t: 'When revealed: place a soak token on a hex 2 from the Comet Caller. Deal 2 damage. Soak 4, blast 14.', ops: [['dmg', 2, 'all'], ['soak']] }
      ] },
    { id: 'earth_juggernaut', n: 'Earth Juggernaut', tier: 3, hp: 86, two: true, color: '#6a5a3c', gold: 10, hardened: true,
      blurb: 'Boss movement. It is Hardened (half damage from attacks), but its own fire tokens hurt it in full. Tokens stay until Detonate, and whenever a card resolves anything standing on one takes 6, the Juggernaut included: lead it onto its cracks. When it has a choice of where to stop, the app stops it on a token.',
      drops: ['branding_iron', 'cauterizing_sigil', 'juggernaut_plate', 'eruption_strike'],
      cards: [
        { n: 'Seismic Slam', e: 2, count: 3, tg: 'ldd', rg: 1, t: "Move 3 toward the target. Deal 7 damage. Then place a fire token on every hex in a line from the Earth Juggernaut through the target's hex to the arena edge.", ops: [['move', 3, 'toward'], ['dmg', 7, 'target'], ['firecheck', 6], ['fireline']] },
        { n: 'Brand', e: 2, count: 2, tg: 'ldd', rg: 1, t: "Move 2 toward the target. Deal 2 damage. Then place a fire token on the target's hex and on the hex behind it.", ops: [['move', 2, 'toward'], ['dmg', 2, 'target'], ['firecheck', 6], ['firebrand']] },
        { n: 'Quake Stomp', e: 1, count: 2, tg: 'closest', tt: 'all characters', fireReveal: true, t: "When revealed: place a fire token on every character's hex. Move 1 toward the closest character. Deal 1 damage.", ops: [['move', 1, 'toward'], ['dmg', 1, 'all'], ['firecheck', 6]] },
        { n: 'Detonate', e: 3, count: 1, shuffle: true, tg: 'closest', tt: 'all characters', t: "Move 1 toward the closest character. Deal 2 damage. Then place a fire token on that character's hex, and every fire token explodes: 6 damage to everything on or next to one, the Earth Juggernaut included. Then remove every fire token.", ops: [['move', 1, 'toward'], ['dmg', 2, 'all'], ['firetarget'], ['detonate', 6]] }
      ] },
    { id: 'crystal_sovereign', n: 'Crystal Sovereign', tier: 3, hp: 60, two: true, color: '#8a6fc9', gold: 10, shatter: true, pillars: [[0, -1], [0, 3]],
      blurb: 'Extra mechanic. Never moves. Crystal pillars block movement and stop Crystal Lance; while any stands she is Hardened, and when a card resolves each pillar deals 2 to every character next to it. Everyone has Shatter ([4+]) to remove a pillar next to them.',
      drops: ['shard_knife', 'prism_lance', 'mirror_shard', 'shatterpoint'],
      cards: [
        { n: 'Crystal Lance', e: 2, count: 3, tg: 'closest', rg: 4, mark: 'line', md: 6, t: 'When revealed: mark a line of hexes from the Crystal Sovereign through the target to the arena edge, stopping at the first pillar. Deal 2 damage. Marked hexes deal 6 damage.', ops: [['dmg', 2, 'target'], ['marks'], ['pulse', 2]] },
        { n: 'Prism Wall', e: 2, count: 2, tg: 'all', t: 'Deal 2 damage. Then place a crystal pillar on an empty hex next to the Crystal Sovereign (players choose).', ops: [['dmg', 2, 'all'], ['pulse', 2], ['pillar', 1]] },
        { n: 'Shard Spire', e: 1, count: 2, tg: 'all', t: 'Deal 2 damage. Then place a crystal pillar on an empty hex 3 from the Crystal Sovereign (players choose).', ops: [['dmg', 2, 'all'], ['pulse', 2], ['pillar', 3]] },
        { n: 'Resonance', e: 3, count: 1, shuffle: true, tg: 'all', t: 'Deal 3 damage. The Crystal Sovereign heals 3 for each pillar standing. Then place one pillar next to it and one 3 hexes from it.', ops: [['dmg', 3, 'all'], ['pulse', 2], ['pillarheal', 3], ['pillar', 1], ['pillar', 3]] }
      ] },
    { id: 'plague_abbot', n: 'Plague Abbot', tier: 4, hp: 98, two: true, color: '#6f7a3a', gold: 18, facing: true, attrition: 1, loneHeal: 6,
      blurb: 'Facing and Attrition 1 (proposed rework). He walks toward his target and turns to face it; red hexes are his front, green his rear. Plague Smash and Pestilence are split between the target and everyone next to it (alone: double, and he heals 6); every character a split hits gains Blight. Contagion is a Cleave: everyone in his front within 2 is hit and gains Blight. Miasma gives Blight to everyone standing next to another character. Healing on a character with Blight is halved. At 3 Blight a character is Overcome: 6 damage (Armor applies), 1 less Energy next round. Every character loses 1 Health at the end of each round.',
      drops: ['plague_cleaver', 'plague_sling', 'miasma_step', 'abbots_rosary'],
      cards: [
        { n: 'Plague Smash', e: 3, count: 3, tg: 'ldd', rg: 1, t: 'Move up to 3 toward the target. Deal 17 split damage. Every character it hits gains 1 Blight.', ops: [['move', 3, 'toward'], ['split', 17, 'blight']] },
        { n: 'Contagion', e: 2, count: 2, tg: 'closest', rg: 2, t: 'Cleave. Deal 6 damage to the target and to every other character in front of the Plague Abbot within 2. Every character hit gains 1 Blight.', ops: [['cleave', 6, 2, 'blight']] },
        { n: 'Miasma', e: 2, count: 2, tg: 'all', t: 'Deal 3 damage to every character. Every character adjacent to another character gains 1 Blight.', ops: [['dmg', 3, 'all'], ['blightAdj']] },
        { n: 'Pestilence', e: 3, count: 1, shuffle: true, tg: 'lowest', rg: 1, t: 'Move up to 3 toward the target. Every character gains 1 Blight. Then deal 17 split damage, which gives no further Blight.', ops: [['move', 3, 'toward'], ['blightAll'], ['split', 17]] }
      ] },
    { id: 'eclipse_oracle', n: 'Eclipse Oracle', tier: 4, hp: 112, two: true, color: '#3a3f7a', gold: 18, facing: true, faceShadow: true, soakShadow: true, eclipsed: [12, 6],
      blurb: 'Facing and Opening (proposed rework). Never moves. When a card is revealed she turns to face whoever has the most Shadow (none: the closest). Her cards place soak tokens; a soaker gains 1 Shadow, and a token nobody stands on blasts everyone. At 3 Shadow a character is Eclipsed: 12 damage (Armor applies) and she heals 6. Shadow Lance is a Cleave on the most Shadow and leaves her Exposed (Opening 6): until the end of the next round she does not turn on reveal, and each character\'s first attack from her rear deals 6 more.',
      drops: ['eclipse_fang', 'starfall_staff', 'umbral_veil', 'oracles_eye'],
      cards: [
        { n: 'Umbral Orb', e: 3, count: 3, tg: 'all', soak: [[2, 8, 20]], t: 'When revealed: place a soak token on a hex 2 from the Eclipse Oracle (players choose). Deal 2 damage. Soak 8, blast 20.', ops: [['dmg', 2, 'all'], ['soak']] },
        { n: 'Shadow Lance', e: 2, count: 2, tg: 'shadow', rg: 4, opening: 6, t: 'Cleave. Deal 20 damage to the character with the most Shadow (ties: players choose) and to every other character in front of the Eclipse Oracle within 4. Opening 6.', ops: [['cleave', 20, 4]] },
        { n: 'Twin Moons', e: 2, count: 2, tg: 'all', soak: [[1, 6, 14], [3, 6, 14]], t: 'When revealed: place a soak token next to the Eclipse Oracle and another on a hex 3 from it. Deal 2 damage. Soak 6 each, blast 14 each.', ops: [['dmg', 2, 'all'], ['soak']] },
        { n: 'Eclipse', e: 3, count: 1, shuffle: true, tg: 'all', t: "Deal 4 damage to every character, plus 6 for each Shadow they have. Then every character's Shadow goes back to 0.", ops: [['eclipse', 4, 6]] }
      ] },
    { id: 'powder_baron', n: 'Powder Baron', tier: 4, hp: 150, two: true, color: '#8a5a2b', gold: 18, facing: true, bombs: { dmg: 12, boss: 16, fuse: 2 },
      blurb: 'Facing, Cleave and Heavy, with moving bombs (proposed). He walks toward his target and turns to face it. Lit Keg and Powder Storm light bombs when revealed. After each of his abilities every bomb crawls 1 hex toward the closest character; a bomb explodes at the end of the round after it was lit, or at once when any attack hits it: 12 damage to every character next to it (Armor applies) and 16 to the Powder Baron if he is next to it. A blast sets off bombs next to it. Tap a bomb to aim at it. Maul Slam is Heavy: if more than half gets through Armor, the target is Staggered (1 less Energy next round).',
      drops: ['keg_maul', 'blunderbuss', 'blast_shield', 'short_fuse'],
      cards: [
        { n: 'Maul Slam', e: 3, count: 3, tg: 'ldd', rg: 1, t: 'Move up to 3 toward the target. Heavy: deal 26 damage.', ops: [['move', 3, 'toward'], ['heavy', 26]] },
        { n: 'Sweeping Fuse', e: 2, count: 2, tg: 'closest', rg: 1, t: 'Move up to 2 toward the target. Cleave: deal 11 damage to the target and to every other character in front of the Powder Baron within 1.', ops: [['move', 2, 'toward'], ['cleave', 11, 1]] },
        { n: 'Lit Keg', e: 2, count: 2, tg: 'furthest', rg: 4, bombReveal: 'furthest', t: 'When revealed: light a bomb on an empty hex next to the furthest character, the one closest to the Powder Baron (players choose ties). Deal 6 damage to that character.', ops: [['dmg', 6, 'target']] },
        { n: 'Powder Storm', e: 3, count: 1, shuffle: true, tg: 'all', bombReveal: 'each', t: 'When revealed: light a bomb on an empty hex next to every character, the one closest to the Powder Baron. Deal 5 damage to every character.', ops: [['dmg', 5, 'all']] }
      ] }
    ,{ id: 'basilisk_matron', n: 'Basilisk Matron', tier: 4, hp: 145, two: true, color: '#5f7d4a', gold: 18, facing: true, stone: true,
      blurb: "Facing and Tail (proposed). Her front petrifies and her rear lashes. Petrifying Gaze turns her to the closest character when revealed, then hits everyone in her front within 4 and gives them Stone. Tail Lash hits everyone in her rear within 2 and doesn't turn her. At 3 Stone a character is Petrified: no Energy next round, and their Stone goes back to 0. Stone doesn't fade, so the team takes turns being closest. Her flanks are the safe ground, and she keeps turning.",
      drops: ['basilisk_fang', 'gorgon_sling', 'stoneform', 'mirror_scale'],
      cards: [
        { n: 'Petrifying Gaze', e: 3, count: 3, tg: 'all', faceRev: 'closest', faceRes: 'closest', t: 'When revealed, and again when it resolves: she turns to face the closest character. Deal 14 damage to every character in her front within 4; each gains 1 Stone.', ops: [['zone', 'front', 14, 4, 'stone']] },
        { n: 'Tail Lash', e: 2, count: 2, tg: 'all', t: "Tail: deal 26 damage to every character in her rear within 2. She doesn't turn.", ops: [['zone', 'rear', 26, 2]] },
        { n: 'Coil Strike', e: 2, count: 2, tg: 'furthest', rg: 1, t: 'Move up to 6 toward the target. Deal 24 damage.', ops: [['move', 6, 'toward'], ['dmg', 24, 'target']] },
        { n: "Serpent's Coil", e: 3, count: 1, shuffle: true, tg: 'all', faceRev: 'furthest', t: 'When revealed: she turns to face the furthest character. Deal 14 damage to every character in her front or her rear within 3; those in front gain 1 Stone.', ops: [['zone', 'both', 14, 3, 'stone']] }
      ] }
    ,{ id: 'iron_warlord', n: 'Iron Warlord', tier: 4, hp: 100, two: true, color: '#6e6e78', gold: 18, facing: true, drums: { hp: 10, bonus: 1, grow: 0, heal: 1, start: 1 },
      blurb: "Facing, Heavy and Sunder, with War Drums (proposed). He walks toward his target and turns to face it. Crushing Blow is Heavy and gives its target Sunder: 2 less Armor per stack, up to 3, fading by 1 in a round without a new one; below 0 Armor it adds damage taken. Rotate who deals damage last, or Taunt, so no one takes two in a row. The fight starts with one War Drum, and War Cry and Drumroll place more (Health 10) in the arena's corners, rolled like the wind. Every hit he lands deals 1 more for each drum, and each drum heals him 1 at the end of every round.",
      drops: ['warlords_axe', 'war_horn', 'challenge', 'iron_pauldron'],
      cards: [
        { n: 'Crushing Blow', e: 3, count: 3, tg: 'ldd', rg: 1, t: 'Move up to 3 toward the target. Heavy: deal 17 damage. The target gains 1 Sunder.', ops: [['move', 3, 'toward'], ['heavy', 17, 'sunder']] },
        { n: 'Cleaving Sweep', e: 2, count: 2, tg: 'closest', rg: 1, t: 'Move up to 2 toward the target. Cleave: deal 10 damage to the target and to every other character in front of him within 1.', ops: [['move', 2, 'toward'], ['cleave', 10, 1]] },
        { n: 'War Cry', e: 2, count: 2, tg: 'all', drumReveal: 1, t: 'When revealed: roll a die and place a War Drum in that corner (a taken corner rolls again). Deal 4 damage to every character.', ops: [['dmg', 4, 'all']] },
        { n: 'Drumroll', e: 3, count: 1, shuffle: true, tg: 'all', drumReveal: 2, t: 'When revealed: place two War Drums the same way. Deal 6 damage to every character.', ops: [['dmg', 6, 'all']] }
      ] }
    ,{ id: 'peak_tyrant', n: 'Peak Tyrant', tier: 5, hp: 195, two: true, color: '#7a6a55', gold: 26, facing: true, attrition: 1, mountain: true, boulders: true, startNear: 2,
      blurb: "Mountain top, knockback and boulders, with Facing, an Opening, a Heavy hit and Attrition 1 (Tier 5, proposed). He holds the summit and never moves, but turns to face his target. The outer ring is the cliff edge: a character knocked past it falls and is defeated. His blows knock characters back 2, straight away from him; a character or a boulder in the way stops it (2 damage), so standing behind an ally braces them. Before each of his abilities every boulder rolls 1 hex down its line, outermost first: whoever is in its way takes half their maximum Health and is knocked back 2. At the end of the round, everyone next to a boulder is knocked back 2, straight away from it. Every character loses 1 Health at the end of each round.",
      drops: ['rockslide_maul', 'summit_longbow', 'avalanche_orb', 'climbing_hooks'],      // Capstones (proposed 2026-11-22); Summit Maul and Boulder Toss kept as data, Bedrock Charm moves to the fourth Tier 5 boss
      cards: [
        { n: 'Boulder Roll', e: 3, count: 2, tg: 'closest', rg: 4, t: 'Deal 18 damage and knock the target back 2. Then summon a boulder next to the Peak Tyrant on his facing line (the first empty hex along that line).', ops: [['dmg', 18, 'target'], ['kb', 2, 'target'], ['bsum', 'near']] },
        { n: 'Hammer Blow', e: 4, count: 1, tg: 'closest', rg: 4, t: 'Heavy: deal 32 damage, and knock the target back 2.', ops: [['heavy', 32], ['kb', 2, 'target']] },
        { n: 'Ground Slam', e: 3, count: 2, tg: 'closest', rg: 1, opening: 8, t: 'Cleave: deal 10 damage to the target and to every other character in front of and adjacent to the Peak Tyrant, and knock them back 2. Opening 8.', ops: [['cleave', 10, 1], ['kb', 2, 'hit']] },
        { n: 'Boulder Hurl', e: 2, count: 2, tg: 'furthest', rg: 4, t: 'Deal 12 damage and knock the target back 2. Then summon a boulder on his facing line, as far from him as the target stood (the first empty hex closer in if that hex is taken).', ops: [['dmg', 12, 'target'], ['kb', 2, 'target'], ['bsum', 'far']] },
        { n: 'Avalanche', e: 4, count: 1, shuffle: true, tg: 'all', boulderReveal: true, t: 'When revealed: summon a boulder next to the Peak Tyrant on each of the three lines of his front (the first empty hex along each line). Deal 13 damage to every character.', ops: [['dmg', 13, 'all']] }
      ] }
    ,{ id: 'tide_leviathan', n: 'Tide Leviathan', tier: 5, hp: 70, two: true, color: '#2f6f8f', gold: 26, facing: true, startNear: 2,
      tide: { start: 1, max: 3, dmg: 6 }, rafts: [[[-4, 1], [-4, 2]], [[4, -1], [4, -2]]], tentacles: { hp: 10, lash: 12 },
      back: { hp: 110, two: true, fall: 16, cards: [
        { n: 'Thrash', e: 3, count: 2, tg: 'all', t: 'Deal 16 damage to every character, then knock each 1 hex toward the closer side of his back (from the spine, the players choose a side). Off his back = falls in.', ops: [['dmg', 16, 'all'], ['side', 1]] },
        { n: 'Crest', e: 3, count: 2, tg: 'all', crestRes: true, t: 'When it resolves: roll a die for a side (1-3 one side, 4-6 the other). A wave deals 26 damage to every character on that side or on the spine and pushes them 2 toward the other side. Off his back = falls in.', ops: [['crest', 26, 2]] },
        { n: 'Head Snap', e: 3, count: 2, tg: 'closest', rg: 9, t: 'Heavy: deal 34 damage to the character closest to his head.', ops: [['heavy', 34]] },
        { n: 'Deep Dive', e: 4, count: 1, shuffle: true, tg: 'all', opening: 8, t: 'Shuffle. Deal 30 damage to every character not on his spine. Opening 8.', ops: [['spine', 30]] }
      ] },
      blurb: "Rising tide, rafts, tentacles and a dive (Tier 5, proposed). Blue hexes are water: ending the round in water (not on a raft) costs 6 Health past Armor and Mires you (1 less Energy next round). The tide covers rings from the edge in (at most 3: the center and the ring around it stay dry); cards raise or lower it, and it rises at the end of any round no one stands on the hex in front of his mouth. Two 2-hex rafts drift 1 hex each round with the current (rolled like the wind) and carry whoever stands on them. Tentacles (10 Health) rise in the water and, after each of his abilities, pull the closest character within 2 one hex toward them, then lash a character next to them for 12. Tail Slap turns his tail toward the furthest character and sprays everyone else. Submerge: he dives (no damage to him, no turning) and Breaches next boss turn on the marked hex: Heavy on and next to it, then Opening 8. Phase 2 (when phase 1 Health hits 0): the arena floods except his back, a 3-wide strip along his spine with his head at the far end; every attack from his back reaches him; pushed off his back you fall in (16 Health past Armor, Mired) and climb back on next round. Thrash knocks everyone 1 toward the closer side, Crest's wave side is rolled as it resolves (the spine is always hit), Head Snap hits whoever is closest to his head, Deep Dive hits everyone off the spine.",
      drops: ['riptide_knives', 'coral_longbow', 'maelstrom_orb', 'anchor_chain'],
      cards: [
        { n: 'Bite', e: 3, count: 2, tg: 'closest', rg: 1, t: 'Move up to 2 toward the target. Cleave: 30 damage to the target and every other character in his front within 1.', ops: [['move', 2, 'toward'], ['cleave', 30, 1]] },
        { n: 'Tail Slap', e: 3, count: 2, tg: 'all', tailRev: 'furthest', t: 'When revealed: he turns his tail toward the furthest character. Tail: 28 damage to every character in his rear within 3, knocked back 2. Spray: 12 damage to everyone else.', ops: [['zone', 'rear', 28, 3], ['kb', 2, 'hit'], ['spray', 12, 3]] },
        { n: 'Tentacle Rise', e: 2, count: 2, tg: 'all', tentReveal: true, t: 'When revealed: a tentacle rises in the water hex closest to each character. Deal 8 damage to every character in water. At the end of every round, each tentacle pulls the closest character within 2 one hex toward it, then lashes a character next to it for 12.', ops: [['waterdmg', 8, 0]] },
        { n: 'Submerge', e: 3, count: 1, tg: 'furthest', t: 'The tide rises one ring. Mark the hex under the target and dive: the wave deals 10 damage to every character in water and 5 to everyone else. Next boss turn, before the card: Breach, Heavy 34 to everyone on or next to the marked hex, then Opening 8.', ops: [['tide', 1], ['submerge', 34, 8], ['waterdmg', 10, 5]] },
        { n: 'Ebb and Lunge', e: 3, count: 1, tg: 'furthest', rg: 3, t: 'The tide falls one ring. Move up to 4 toward the target. Water jet (Range 3): deal 26 damage.', ops: [['tide', -1], ['move', 4, 'toward'], ['dmg', 26, 'target']] },
        { n: 'High Tide', e: 4, count: 1, shuffle: true, tg: 'all', tideReveal: 1, pull2: true, t: 'When revealed: the tide rises one ring. Deal 20 damage to every character in water and 10 to everyone else. Every tentacle pulls twice.', ops: [['waterdmg', 20, 10]] }
      ] },{ id: 'twins', n: 'Sol and Luna', tier: 5, hp: 48, two: true, color: '#9a5a8a', gold: 26, facing: true,
      twins: { bond: 2, bondW: 20, echo: 6, bonus: 24, echoTo: 'char',
        sol: { n: 'Sol', hp: 48, color: '#c0532b', griefN: 'Solar Eclipse (Attrition 1, fire around him, his hits grow)', attrition: 1, grief: [
          { n: 'Solar Cleave', e: 3, count: 2, tg: 'closest', rg: 1, t: 'Move up to 2 toward the target. Cleave: 34 damage to the target and every other character in his front within 1.', ops: [['move', 2, 'toward'], ['cleave', 34, 1]] },
          { n: 'Sundering Blow', e: 3, count: 2, tg: 'ldd', rg: 1, t: 'Move up to 3 toward the target. Heavy: 37 damage. The target gains 1 Sunder.', ops: [['move', 3, 'toward'], ['heavy', 37, 'sunder']] },
          { n: 'Sunfire Ring', e: 3, count: 2, tg: 'all', mark: 'adjB', md: 23, t: 'When revealed: mark every hex next to Sol. Deal 6 damage to every character. Marked hexes deal 23.', ops: [['dmg', 6, 'all'], ['marks']] },
          { n: 'Solar Flare', e: 4, count: 1, shuffle: true, tg: 'all', mark: 'chars', md: 22, t: "Shuffle. When revealed: mark every character's hex. Deal 9 damage to every character. Marked hexes deal 22.", ops: [['dmg', 9, 'all'], ['marks']] }
        ] },
        luna: { n: 'Luna', hp: 40, color: '#4a5fb0', griefN: 'Lunar Eclipse (moon beams and soaks, she pulls you in)', grief: [
          { n: 'Moon Lance', e: 3, count: 2, tg: 'all', soak: [[3, 23, 17]], t: 'When revealed: place a soak token 3 from Luna (players choose). Deal 5 damage to every character. Soak 23, blast 17.', ops: [['dmg', 5, 'all'], ['soak']] },
          { n: 'Moonbeam', e: 3, count: 2, tg: 'closest', rg: 4, mark: 'line', md: 28, t: 'When revealed: mark a line from Luna through the target to the arena edge. Deal 6 damage to the target. Marked hexes deal 28.', ops: [['dmg', 6, 'target'], ['marks']] },
          { n: 'Lunar Pull', e: 3, count: 2, tg: 'all', t: 'Deal 13 damage to every character, then pull everyone 1 toward Luna (5 damage if blocked).', ops: [['dmg', 13, 'all'], ['pull']] },
          { n: 'Full Moon', e: 4, count: 1, shuffle: true, tg: 'all', soak: [[1, 13, 26], [3, 13, 26]], t: 'Shuffle. When revealed: a soak token next to Luna and one 3 from her. Soak 13 each, blast 26 each.', ops: [['soak']] }
        ] } },
      blurb: "Twin bosses (Tier 5, proposed first draft). Sol (red) and Luna (blue) each have their own Health and Facing and share one deck: each card names Sol, Luna or Both. The twin a card doesn't name Orbits: it steps 1 toward the closest character, turns to face them and hits everyone next to it for 6. Bond: while the twins stand within 2 hexes of each other, every hit on a twin is halved, so pull them apart. Eclipse Tether marks the line between them: stand on it to split its damage, or it snaps on everyone for 18 and both twins heal and are Hardened. Mirror Swap trades their places back to back. When a twin falls the round ends and the survivor keeps its Health (+24) with the fallen twin's power: Sol's Scorched Grief or Luna's Cold Grief.",
      drops: ['sunplate_slam', 'penumbra_blade', 'moonwell_prayer', 'twinned_step'],
      cards: [
        { n: 'Solar Cleave', twin: 'sol', e: 3, count: 2, tg: 'closest', rg: 1, t: 'Sol: move up to 2 toward the target. Cleave: 31 damage to the target and every other character in his front within 1.', ops: [['move', 2, 'toward'], ['cleave', 31, 1]] },
        { n: 'Sundering Blow', twin: 'sol', e: 3, count: 2, tg: 'ldd', rg: 1, t: 'Sol: move up to 3 toward the target. Heavy: 32 damage. The target gains 1 Sunder.', ops: [['move', 3, 'toward'], ['heavy', 32, 'sunder']] },
        { n: 'Moon Lance', twin: 'luna', e: 3, count: 2, tg: 'all', soak: [[3, 22, 15]], t: 'Luna: when revealed, place a soak token 3 from Luna (players choose). Soak 22, blast 15.', ops: [['soak']] },
        { n: 'Eclipse Tether', twin: 'both', e: 3, count: 2, tg: 'all', tetherReveal: true, t: 'Both: when revealed, the hexes on the line between the twins are marked. The characters on them split 32 damage. If nobody stands on them, the tether snaps: every character takes 18, both twins heal 10 and are Hardened next round. (Twins side by side: the two hexes next to both hold it.)', ops: [['tether', 32, 10, 18]] },
        { n: 'Mirror Swap', twin: 'both', e: 2, count: 1, tg: 'all', opening: 8, t: 'Both: the twins trade places and turn to face away from each other; each deals 13 to every character next to it. Opening 8.', ops: [['mswap', 13]] },
        { n: 'Twin Strike', twin: 'both', e: 4, count: 1, shuffle: true, tg: 'all', t: 'Both. Shuffle. Each twin deals 22 to the character closest to it (both hits if it is the same one).', ops: [['tstrike', 22]] }
      ] }
    ,{ id: 'behemoth', n: 'Stonehide Behemoth', tier: 5, hp: 105, two: true, color: '#6b6256', gold: 26, facing: true, attrition: 1,
      plating: { start: 2, crack: 10, max: 2 }, crushed: 10,
      stages: [
        { at: 2 / 3, attrition: 2, txt: 'shakes the arena: rocks rain down.', card: { n: 'Rockslide', e: 4, count: 1, shuffle: true, tg: 'all', tremor: true, t: 'Shuffle. When revealed: Tremor (every character puts their highest die into the discard). Deal 15 damage to every character.', ops: [['dmg', 15, 'all']] } },
        { at: 1 / 3, attrition: 3, txt: 'rears up in fury.', card: { n: 'Crushing Stomp', e: 4, count: 1, shuffle: true, tg: 'ldd', rg: 1, t: 'Shuffle. Move up to 3 toward the target. Heavy: deal 37 damage; the target gains 1 Crushed. Then deal 9 damage to every other character next to him.', ops: [['move', 3, 'toward'], ['heavy', 37], ['crushed'], ['dmg', 9, 'adjB']] } }
      ],
      blurb: "Endurance: Plating, Crushed, Tremor and Attrition that grows (Tier 5, proposed first draft). He walks toward his target and turns to face it. Plating: he starts with 2 plates, and each takes 1 off every hit on him; a single hit of 10 or more (before Plating) cracks a plate, and Reinforce grows one back. Grinding Blow is Heavy and gives Crushed: his hits on that character deal +10 per stack (up to 3), fading by 1 in a round without a new one, so trade who deals damage last, or Taunt. Tremor: when revealed, every character's highest die goes straight to the discard. Attrition 1. At 2/3 and 1/3 Health a new stage starts: every plate grows back, Attrition rises by 1, and a new card is shuffled in (Rockslide, then Crushing Stomp).",
      drops: ['stonewall_aegis', 'quarry_hammer', 'cairn_prayer', 'bedrock_charm'],
      cards: [
        { n: 'Grinding Blow', e: 3, count: 2, tg: 'ldd', rg: 1, t: 'Move up to 2 toward the target. Heavy: deal 29 damage. The target gains 1 Crushed.', ops: [['move', 2, 'toward'], ['heavy', 29], ['crushed']] },
        { n: 'Quake Sweep', e: 2, count: 2, tg: 'closest', rg: 1, t: 'Move up to 1 toward the target. Cleave: deal 13 damage to the target and to every other character in his front within 1.', ops: [['move', 1, 'toward'], ['cleave', 13, 1]] },
        { n: 'Tremor', e: 3, count: 2, tg: 'all', tremor: true, t: 'When revealed: every character puts their highest die into the discard. Deal 9 damage to every character.', ops: [['dmg', 9, 'all']] },
        { n: 'Reinforce', e: 2, count: 1, tg: 'all', t: 'He grows back 1 plate (up to 2). Deal 22 damage to every character next to him.', ops: [['dmg', 22, 'adjB'], ['plate', 1]] }
      ] }
    ,{ id: 'mad_mage', n: 'The Wee Wizard', tier: 6, hp: 55, two: true, color: '#5a3d8c', gold: 0, spoilers: true, meteorRocks: true,
      blurb: "Final boss (proposed first draft, 9.11): three phases, all about separating the Wee Wizard from the Orb of Omnipotence. Spoilers: the next card of his deck is always shown. Meteor rocks: an unsoaked meteor blasts everyone and leaves a rock (terrain, 3 hits to break, any hit counts as 1). Phase 1, the Charging: he holds the Orb up in the middle and never moves. Crystals grow in the corners (3 hits to break), so each beam runs straight to him (tinted purple on the board); at the end of every round each one beams to him: the first character on the line blocks it and takes 2 past Armor; terrain stops it; otherwise he heals 16 and his hits deal +3 more for the rest of the phase. Phase 2: knocked into a corner, the Orb in the opposite corner; he takes half damage unless a character holds the Orb (Seize the Orb on its hex; only Items and Skills while holding; it burns 3, 6, 9... past Armor each round held; putting it down is free). Elemental Sentries walk toward the Orb or its holder; reaching it = Orb Surge (20 to everyone). Annihilation Beam tracks its target (the Orb holder, else the furthest character): when it resolves it hits everyone on the line from him through them, until a Sentry or rock stops it. Sentries have 20 Health and walk 1. Phase 3: he shatters the Orb and goes melee with a sword (Facing); lava rows swap every round (entering lava 2 a hex, ending the round on it 6, past Armor); Meteor Fall marks every character's hex, landing at the end of the next round (soak 10, him 16, else an 8 blast and a rock); Arcane Bastion: break a 20 shield or take a 25 Cataclysm; every rock +2 to his hits; Rage Quit after 12 rounds of the phase. Tap a crystal or rock to aim at it.",
      drops: [],
      phases: [
        { hp: 70, facing: false, empower: 3, beams: { dmg: 2, heal: 16 }, phaseTxt: 'Phase 1: the Charging.',
          startCrystals: 1,
          cards: [
            { n: 'Meteor Swarm', e: 3, count: 2, tg: 'all', soakN: { extra: 1, rings: [2, 3], soak: 5, blast: 5 }, t: 'Party Count. When revealed: one soak meteor per character, plus 1, on hexes 2 or 3 from him (players choose). Deal 2 damage to every character. Soak 6, blast 7; an unsoaked meteor leaves a rock.', ops: [['dmg', 2, 'all'], ['soak']] },
            { n: 'Arcane Split', e: 3, count: 2, tg: 'ldd', rg: 9, t: 'Deal 10 split damage to whoever last dealt damage and every character next to them. Alone, the target takes 20.', ops: [['split', 10]] },
            { n: 'Crystal Growth', e: 2, count: 2, tg: 'all', crystalReveal: 1, t: 'When revealed: a crystal grows in a free corner of the arena (roll a die). Deal 3 damage to every character.', ops: [['dmg', 3, 'all']] },
            { n: 'Pick Up Your Dice', e: 3, count: 1, tg: 'all', tremor: true, t: "When revealed: every character's highest die goes straight to the discard. Deal 5 damage to every character.", ops: [['dmg', 5, 'all']] },
            { n: 'Orb Overcharge', e: 4, count: 1, shuffle: true, tg: 'all', t: 'Shuffle. Deal 3 damage to every character, plus 2 for each crystal standing.', ops: [['perCrystal', 3, 2]] }
          ] },
        { hp: 40, facing: false, orbPhase: true, corner: true, beams: null, empower: 0, startCrystals: 0, startSentries: 1, orbBurn: { base: 3, step: 3 }, sentry: { hp: 20, mv: 1, surge: 20 },
          phaseTxt: 'Phase 2: Get Back the Orb. He takes half damage while the Orb is on the ground; seize it to deal full damage. Elemental Sentries walk toward the Orb, or whoever holds it; one that reaches it unleashes an Orb Surge on everyone. Only a Sentry (or a rock) stops his Annihilation Beam.',
          cards: [
            { n: 'Summon Sentries', e: 2, count: 2, tg: 'all', t: 'Two Elemental Sentries rise next to him (20 Health; after each of his abilities they walk 1 toward the Orb or its holder; reaching it: Orb Surge, 20 to every character). Deal 4 damage to every character.', ops: [['dmg', 4, 'all'], ['sentries', 2]] },
            { n: 'Elemental Lance', e: 3, count: 2, tg: 'closest', rg: 9, mark: 'line', md: 16, t: 'When revealed: mark a line from him through the closest character to the arena edge. Marked hexes deal 16.', ops: [['marks']] },
            { n: 'Hex Bolt', e: 3, count: 1, tg: 'lowest', rg: 9, t: 'Deal 14 damage to the character with the lowest Health.', ops: [['dmg', 14, 'target']] },
            { n: 'Inventory Audit', e: 2, count: 1, tg: 'all', t: 'Every character takes 3 damage for each Weapon they brought.', ops: [['audit', 3]] },
            { n: 'Annihilation Beam', e: 4, count: 1, shuffle: true, tg: 'orb', tt: 'the Orb holder (none: the furthest character)', t: 'Shuffle. The beam tracks its target: when it resolves, it fires along the line from him through the Orb holder (no holder: the furthest character) to the arena edge. Deal 30 damage to every character on that line, until an Elemental Sentry (or a rock) on it stops the beam.', ops: [['annihilate', 30]] }
          ] },
        { hp: 60, facing: true, orbPhase: false, orbGone: true, corner: null, startSentries: 0, lava: { move: 2, end: 6 }, meteor: { soak: 10, blast: 8, boss: 16 }, rockRage: 2, rageQuit: 12,
          phaseTxt: 'Phase 3: the Wee Wizard Unbound. He shatters the Orb and draws a magic sword: he walks toward his target and turns to face it. Lava rows swap every round. Meteors land at the end of the next round. Every rock adds +2 to his hits. If he stands after 12 rounds of this phase, he Rage Quits.',
          cards: [
            { n: 'Sword Sweep', e: 3, count: 2, tg: 'closest', rg: 1, t: 'Move up to 2 toward the target. Cleave: 14 damage to the target and every other character in his front within 1.', ops: [['move', 2, 'toward'], ['cleave', 14, 1]] },
            { n: 'Runeblade Strike', e: 3, count: 2, tg: 'ldd', rg: 1, t: 'Move up to 3 toward whoever last dealt damage. Heavy: 22 damage.', ops: [['move', 3, 'toward'], ['heavy', 22]] },
            { n: 'Meteor Fall', e: 2, count: 2, tg: 'all', meteorReveal: true, t: "Party Count. When revealed: a meteor is marked on every character's hex; it lands at the end of the next round. A character on it soaks it (10); if he stands on it he takes 16; otherwise it blasts everyone for 8 and leaves a rock. Deal 3 damage to every character.", ops: [['dmg', 3, 'all']] },
            { n: 'Arcane Bastion', e: 5, count: 1, shuffle: true, tg: 'self', bastion: 20, t: 'Shuffle. When revealed: he stands still behind a 20-point shield (for two characters; your hits break it first). If it still stands when this card resolves: Cataclysm, 25 damage to every character. If it breaks: he is Exposed (Opening 8).', ops: [['bastion', 25, 8]] }
          ] }
      ],
      cards: [] }
  ],
  /* Town Hub (section 11). No Gold counter: you trade in actions, and their Gold values pay the price (no change given).
     Gold by Tier: 1, 2, 4, 8, 16 (a hypothetical Tier 6: 24); a Boss Tier drop is worth the best item Tier its boss drops, plus 2. */
  town: [
    { id: 'store2', n: 'General Store: a random Tier 2 action', cost: 3, tier: 2 },
    { id: 'store3', n: 'General Store: a random Tier 3 action', cost: 6, tier: 3 },
    { id: 'store4', n: 'General Store: a random Tier 4 action', cost: 12, tier: 4 },
    { id: 'store5', n: 'General Store: a random Tier 5 action', cost: 24, tier: 5 },
    { id: 'power', n: "Fighter's Guild: +1 Power", stat: 'power', amt: 1, costs: [4, 8, 16] },
    { id: 'int', n: "Mage's Guild: +1 Intellect", stat: 'int', amt: 1, costs: [2, 4, 8] },
    { id: 'speed', n: 'Training Gym: +1 Speed', stat: 'speed', amt: 1, costs: [4, 8] },
    { id: 'hp', n: "Brawler's Pit: +10 Health", stat: 'hp', amt: 10, costs: [5, 10, 20] },
    { id: 'pot1', n: 'Apothecary: 2 Lesser Healing Potions', cost: 1, cons: 'lesser_healing_potion', qty: 2 },
    { id: 'pot2', n: 'Apothecary: 2 Healing Potions', cost: 2, cons: 'healing_potion', qty: 2 },
    { id: 'pot3', n: 'Apothecary: 2 Greater Healing Potions', cost: 4, cons: 'greater_healing_potion', qty: 2 },
    { id: 'pot4', n: 'Apothecary: 2 Superior Healing Potions', cost: 8, cons: 'superior_healing_potion', qty: 2 },
    { id: 'pot5', n: 'Apothecary: 2 Supreme Healing Potions', cost: 16, cons: 'supreme_healing_potion', qty: 2 },
    { id: 'remedy', n: 'Apothecary: 2 of a Remedy you have found', cost: 4, remedy: true },
    { id: 'den_color', n: "Gambler's Den: change one die to any color", cost: 5 },
    { id: 'den_sp_G', n: "Gambler's Den: a High-lean die (green: 3,4,5,5,6,6)", cost: 5, sdie: 'G' },
    { id: 'den_sp_S', n: "Gambler's Den: a Low-lean die (gray: 1,1,2,2,3,4)", cost: 5, sdie: 'S' },
    { id: 'den_sp_T', n: "Gambler's Den: a High die (teal: 4,4,5,5,6,6)", cost: 10, sdie: 'T' },
    { id: 'den_sp_L', n: "Gambler's Den: a Low die (white: 1,1,2,2,3,3)", cost: 10, sdie: 'L' },
    { id: 'den_wild', n: "Gambler's Den: gain a Wild die", cost: 5 },
    { id: 'den_cut', n: "Gambler's Den: cut a die from the pool", cost: 5 }
  ],
  minPool: 10,
  /* Special dice (proposed 2026-11-27): bought at the Gambler's Den by swapping out a die; their faces are remapped and they give NO color bonus.
     Finite: supply = how many exist in the whole game, first come first served. The Den opens in Campaign once a Tier denTier boss is beaten. */
  specialDice: {
    G: { n: 'High-lean', color: 'green', faces: [3, 4, 5, 5, 6, 6], supply: 2 },
    T: { n: 'High', color: 'teal', faces: [4, 4, 5, 5, 6, 6], supply: 2 },
    S: { n: 'Low-lean', color: 'gray', faces: [1, 1, 2, 2, 3, 4], supply: 2 },
    L: { n: 'Low', color: 'white', faces: [1, 1, 2, 2, 3, 3], supply: 2 }
  },
  denTier: 3,      /* the Gambler's Den opens once a Tier 3 boss is beaten (Tier 4 open); decided 2026-11-27 */
  statusText: {
    regen: 'Regeneration: heals 2 each time it takes damage',
    open: 'Open Stance: takes 1 extra damage from each hit',
    bulwark: 'Bulwark: each hit deals 2 less',
    stink: 'Stink lingers: recast with the next ability'
  },
  gold: { 0: 0, 1: 1, 1.5: 3, 2: 2, 2.5: 4, 3: 4, 3.5: 6, 4: 8, 4.5: 10, 5: 16, 5.5: 18, 6: 24, 6.5: 26 }
};
