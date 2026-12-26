/* Tales of Sirk: the phone game. It draws its own screens over the Playtest Table engine (app.js):
   rules, bosses and the bot all come from app.js and data.js, and every button uses the engine's handlers (data-do).
   Screens: title (Testing / Campaign) → overworld by Tier → boss → fight on a tilted hex board, with tokens that glide. */
(function () {
'use strict';
var APP = window.SIRKAPP, X = APP.X, H = APP.H, S = X.S, A = X.A, esc = X.esc;
var MODES = (window.SIRK && window.SIRK.v5) ? { test: { key: 'sirk-v5-app-test-v1', n: 'Testing' }, camp: { key: 'sirk-v5-app-campaign-v1', n: 'Campaign' } } : { test: { key: 'sirk-app-test-v1', n: 'Testing' }, camp: { key: 'sirk-app-campaign-v1', n: 'Campaign' } };
var U = { screen: 'title', mode: null, sheet: null, boss: null };
var REG = {
  0: ['The Proving Grounds', 'linear-gradient(160deg, #6f8f4a, #3f5a2a)'],
  1: ['The Color Lanes', 'linear-gradient(160deg, #a5793c, #5a3f22)'],
  2: ['Stormreach Wilds', 'linear-gradient(160deg, #4f7fa0, #24435c)'],
  3: ['The Molten Deep', 'linear-gradient(160deg, #a2482a, #4f1f14)'],
  4: ['The Iron Marches', 'linear-gradient(160deg, #6c6a78, #34323e)'],
  5: ['The Summit Realms', 'linear-gradient(160deg, #4d6a8c, #2a2f52)'],
  6: ["The Wee Wizard's Tower", 'linear-gradient(160deg, #6a3f9a, #2a1640)']
};
var CC = { Rogue: '#3d4150', Warrior: '#b0392d', Archer: '#2f7a38', Mage: '#3949ab', Cleric: '#d9d2c0', Barbarian: '#8d5524' };
var K = 0.6, SZ = 22, DEPTH = 7;
var ROLES = {      // how each class is meant to play (proposed wording, 2026-11-25)
  Rogue: ['close-range damage from small dice', 'A nimble close-range damage dealer. Daggers and shivs want low dice (3 or less), and Slice and Dice splits one die into two, so the Rogue turns small numbers into lots of damage.'],
  Warrior: ['the protector up front', 'The front-line protector. Low dice swing the sword, high dice (4+) raise the shield, and Taunt pulls the boss\'s attacks onto the Warrior to keep allies safe.'],
  Archer: ['ranged damage, built around 6s', 'Ranged damage from 2 to 4 hexes away. The bow needs a 6, so Steady Aim builds one up over time, and Quick Shot spends odd dice to shoot and step away.'],
  Mage: ['ranged damage from repeated numbers', 'Ranged damage that rewards matching numbers. The staff takes any die and Chains with the same number again, Arcane Blast wants exactly a 4, and Equilibrium nudges a die by 1 to fit.'],
  Cleric: ['the healer, on even dice', 'The healer. Even dice heal an ally within 3 or strike with the tome from range, and Divine Focus doubles the next action for a big heal or hit.'],
  Barbarian: ['heavy melee hits from odd dice', 'The heavy hitter up close. Odd dice swing the maul and Bash (2 Energy for a big hit), and Rage rerolls a die for 1 Health to chase high numbers.']
};
if (window.SIRK && window.SIRK.v5) ROLES = {      // v5.0 classes: combo, passive, active (Rulebook v5.0 section 6)
  Rogue: ['hit and run from the rear, on Doubles', 'Hit and run. Low dice feed the dagger and shiv, Doubles pay for Twin Fangs (move, then strike), and attacks after a move hit harder, more from the boss\'s rear. Shadow Dance rerolls your hand and makes your next action, or an ally\'s, free.'],
  Warrior: ['the protector, on pairs that sum to 7', 'The protector. The sword takes 5 or less, the shield 4 or more, and a pair that sums to 7 pays for Bracing Roar. Armor he gains also covers an ally next to him, and Challenge picks who the boss hits.'],
  Archer: ['ranged damage from far away, on exact numbers', 'Ranged damage from 2 to 4 hexes. The bow needs a 6, Quick Shot any odd die, and Disengage steps away for a bigger next shot. Every hex past 3 adds damage; Hunter\'s Dash moves and powers the next shot.'],
  Mage: ['one big hand, on straights', 'Times one big hand. The staff climbs (each repeat needs a die one higher), Arcane Blast wants a 4, and two dice in a row pay for Prism Shard. Keeps 2 dice for next round; Overcharge gives you or an ally 1 more Energy.'],
  Cleric: ['the healer, on even dice', 'The healer. Even dice heal or strike from range, two even dice pay for Twin Prayer, and once a round the Cleric can give an ally a die. Sanctify heals everyone nearby.'],
  Barbarian: ['taking hits to hit harder, on Dice Difference', 'The heavy hitter. Odd dice swing the maul, even dice Bash (2 Energy), and two dice 3 or more apart pay for Haymaker. After taking damage his first attack hits harder; Blood Rage trades 2 Health for a big hit, yours or an ally\'s.']
};
/* ---------- class portraits: original chibi heroes (SVG, viewBox 0 0 100 130) ---------- */
var OL = '#2a1a10';
function ln(d, w, col) { return '<path d="' + d + '" fill="none" stroke="' + (col || OL) + '" stroke-width="' + (w || 2.4) + '" stroke-linecap="round" stroke-linejoin="round"/>'; }
function sh(d, fill, w) { return '<path d="' + d + '" fill="' + fill + '" stroke="' + OL + '" stroke-width="' + (w || 2.4) + '" stroke-linejoin="round"/>'; }
function circ(x, y, r, fill, w) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + fill + '" stroke="' + OL + '" stroke-width="' + (w == null ? 2.4 : w) + '"/>'; }
function face(skin, o) {      // head, eyes and mouth (center 50,50)
  o = o || {};
  var s = circ(50, 52, 24, skin);
  s += '<ellipse cx="39" cy="58" rx="4" ry="2.4" fill="#f3a6a0" opacity=".7"/><ellipse cx="61" cy="58" rx="4" ry="2.4" fill="#f3a6a0" opacity=".7"/>';
  var eye = o.eye || '#3a2418';
  s += '<ellipse cx="41.5" cy="52" rx="3.2" ry="4.3" fill="' + eye + '"/><ellipse cx="58.5" cy="52" rx="3.2" ry="4.3" fill="' + eye + '"/><circle cx="42.6" cy="50.4" r="1.2" fill="#fff"/><circle cx="59.6" cy="50.4" r="1.2" fill="#fff"/>';
  if (o.brow) s += ln('M37 45.5 L45 47.5 M63 45.5 L55 47.5', 2.2);
  if (!o.noMouth) s += ln(o.mouth || 'M46.5 61 Q50 63.5 53.5 61', 2);
  return s;
}
function body(col, trim) {      // small rounded body and feet
  return sh('M33 98 Q31 80 40 74 L60 74 Q69 80 67 98 Z', col) + (trim ? sh('M44 74 L50 84 L56 74', trim, 2) : '') +
    sh('M36 98 L36 106 Q36 109 41 109 L46 109 L46 98 Z', '#5a3a22', 2.2) + sh('M54 98 L54 109 L59 109 Q64 109 64 106 L64 98 Z', '#5a3a22', 2.2);
}
var ART = {
  Warrior: function () {
    var s = '';
    s += sh('M74 30 L80 22 L83 24 L76 33 Z', '#c9ccd2', 2) + sh('M70 34 L74 30 L78 34 L74 38 Z', '#c9a04a', 2) + sh('M74 38 L62 74 L58 72 L70 36 Z', '#dfe3e8', 2.2);      // sword behind
    s += body('#b0392d', '#e6c36a');
    s += sh('M25 70 Q18 84 26 96 Q34 100 40 92 Q44 80 38 70 Q31 66 25 70 Z', '#3d5a96') + circ(32, 83, 4, '#e6c36a', 2);      // shield
    s += face('#f2cfa4', { brow: true });
    s += sh('M25 52 Q24 26 50 25 Q76 26 75 52 L68 52 Q67 37 50 36 Q33 37 32 52 Z', '#aab2bd') + sh('M47 25 L50 14 L53 25 Z', '#c0392b', 2) + ln('M50 25 L50 36', 2.2);      // helmet + plume
    s += sh('M60 78 Q66 76 68 82 Q66 88 60 86 Z', '#f2cfa4', 2);      // hand
    return s;
  },
  Rogue: function () {
    var s = '';
    s += body('#3d4150', '#6b4c8a');
    s += sh('M26 66 L20 60 L22 57 L29 63 Z', '#dfe3e8', 2) + sh('M74 66 L80 60 L78 57 L71 63 Z', '#dfe3e8', 2) + circ(30, 70, 4, '#f2cfa4', 2) + circ(70, 70, 4, '#f2cfa4', 2);      // daggers
    s += face('#eac39a', { noMouth: true, brow: true, eye: '#5a2d7a' });
    s += sh('M27 57 Q50 63 73 57 Q73 69 63 74 Q50 79 37 74 Q27 69 27 57 Z', '#4a4f62', 2.2) + ln('M34 66 Q50 70 66 66', 1.4, '#2b2e3a');      // cloth mask over the lower face
    s += sh('M22 60 Q20 24 50 21 Q80 24 78 60 Q74 44 66 40 Q50 34 34 40 Q26 44 22 60 Z', '#2b2e3a') + ln('M34 40 Q50 31 66 40', 2, '#6b4c8a');      // hood
    return s;
  },
  Archer: function () {
    var s = '';
    s += sh('M70 70 L80 50 L84 52 L75 72 Z', '#6a4020', 2) + ln('M77 46 L80 40 M80 46 L84 41', 2, '#efe4c8');      // quiver
    s += sh('M30 76 Q26 92 30 102 L70 102 Q74 92 70 76 Z', '#3f6a3a', 2.2);      // cloak behind
    s += body('#8a5a2b', '#3f6a3a');
    s += ln('M24 34 Q10 70 26 104', 3, '#5a3a18') + ln('M24 34 L26 104', 1.2, '#efe4c8');      // bow
    s += circ(28, 76, 4, '#e8b98c', 2);
    s += face('#e8b98c', { eye: '#4a3018' });
    s += sh('M30 50 Q32 38 50 37 Q68 38 70 50 Q64 44 56 45 Q52 41 46 45 Q36 44 30 50 Z', '#5a3418', 2);      // brown hair
    s += sh('M22 62 Q18 26 50 22 Q82 26 78 62 Q76 44 66 38 Q50 32 34 38 Q24 44 22 62 Z', '#4f7a3a') + ln('M30 36 Q50 26 70 36', 1.6, '#7aa05a');      // round cowl hood
    return s;
  },
  Mage: function () {
    var s = '';
    s += ln('M74 30 L70 104', 3.4, '#7a4a20') + circ(75, 27, 6, '#7fd3ff', 2.2) + '<circle cx="73.5" cy="25.5" r="2" fill="#fff"/>';      // staff + orb
    s += body('#3949ab', '#e6c36a');
    s += circ(71, 74, 4, '#f2cfa4', 2);
    s += face('#f2cfa4', { eye: '#2b3f8f' });
    s += sh('M30 50 Q36 40 50 39 Q64 40 70 50 L74 46 Q66 32 50 31 Q34 32 26 46 Z', '#dfe3e8', 2);      // hair fringe (white)
    s += sh('M18 44 Q50 34 82 44 Q74 48 50 46 Q26 48 18 44 Z', '#2f3d8f') + sh('M28 42 Q40 10 62 2 Q58 16 66 22 Q70 32 72 42 Q50 36 28 42 Z', '#3949ab') + sh('M30 39 Q50 33 70 39 L71 43 Q50 37 29 43 Z', '#e6c36a', 2) +
      '<path d="M54 22 L56 27 L61 27 L57 30 L59 35 L54 32 L49 35 L51 30 L47 27 L52 27 Z" fill="#ffe27a" stroke="' + OL + '" stroke-width="1.4"/>';      // pointed hat with a star
    return s;
  },
  Cleric: function () {
    var s = '';
    s += '<ellipse cx="50" cy="16" rx="16" ry="4.5" fill="none" stroke="#ffd54a" stroke-width="3"/>';      // halo
    s += body('#efe6cf', '#e0b040');
    s += sh('M44 80 L56 80 L56 94 L44 94 Z', '#8a3a2a', 2) + ln('M50 83 L50 91 M46.5 86.5 L53.5 86.5', 1.8, '#ffd54a');      // tome
    s += circ(42, 86, 3.6, '#f2cfa4', 2) + circ(58, 86, 3.6, '#f2cfa4', 2);
    s += face('#f2cfa4', { eye: '#4a6a9a' });
    s += sh('M24 58 Q20 26 50 22 Q80 26 76 58 Q72 44 64 40 Q50 36 36 40 Q28 44 24 58 Z', '#efe6cf') + sh('M36 41 Q50 35 64 41 Q60 46 50 45 Q40 46 36 41 Z', '#c98a3a', 2) + ln('M30 30 Q50 22 70 30', 2, '#e0b040');      // hood, hair, trim
    return s;
  },
  Barbarian: function () {
    var s = '';
    s += ln('M76 32 L66 98', 3.4, '#7a4a20') + sh('M66 22 L88 26 L85 42 L63 38 Z', '#8a8f96');      // maul
    s += body('#8d5524', null);
    s += sh('M30 74 Q38 66 50 70 Q62 66 70 74 Q64 80 50 78 Q36 80 30 74 Z', '#c9a46a', 2);      // fur collar
    s += circ(68, 72, 4.5, '#e0a978', 2) + circ(30, 84, 4.5, '#e0a978', 2);
    s += face('#e0a978', { brow: true, noMouth: true });
    s += sh('M30 58 Q32 82 50 86 Q68 82 70 58 Q62 66 50 66 Q38 66 30 58 Z', '#8a4a1f') + ln('M45 69 Q50 72 55 69', 2);      // beard
    s += sh('M27 46 Q28 28 50 27 Q72 28 73 46 Z', '#8a8f96') + sh('M28 40 Q14 36 12 18 Q22 30 32 32 Z', '#efe4c8', 2) + sh('M72 40 Q86 36 88 18 Q78 30 68 32 Z', '#efe4c8', 2) + ln('M27 46 L73 46', 2.6);      // horned helm
    return s;
  }
};
var CLASS_BG = { Rogue: ['#5a4a7a', '#2a2340'], Warrior: ['#c0574a', '#5a1f18'], Archer: ['#5a9a5a', '#1f4a24'], Mage: ['#5a6acb', '#1f2a6a'], Cleric: ['#e8d7a8', '#8a6a2a'], Barbarian: ['#b07a4a', '#4a2a12'] };
var ARTN = 0;
function classArt(cls, opts) {      // a portrait: opts.bg draws a colored backdrop (card frames); opts.w sets the width
  opts = opts || {}; var f = ART[cls]; if (!f) return '';
  var id = 'cg' + (ARTN++), bg = CLASS_BG[cls] || ['#777', '#333'];
  return '<svg class="cart" viewBox="0 0 100 120" width="' + (opts.w || 80) + '" aria-hidden="true">' +
    (opts.bg ? '<defs><radialGradient id="' + id + '" cx="50%" cy="38%" r="70%"><stop offset="0" stop-color="' + bg[0] + '"/><stop offset="1" stop-color="' + bg[1] + '"/></radialGradient></defs><rect x="0" y="0" width="100" height="120" rx="8" fill="url(#' + id + ')"/>' : '') +
    '<ellipse cx="50" cy="111" rx="22" ry="4" fill="rgba(0,0,0,.3)"/>' + f() + '</svg>';
}

function roleTxt(cls) { return ROLES[cls] ? ROLES[cls][1] : ''; }
function st() { return APP.state(); }
function C() { return st().C; }
function tiers() { var t = []; S.bosses.forEach(function (b) { if (t.indexOf(b.tier) < 0) t.push(b.tier); }); return t.sort(function (a, b) { return a - b; }); }
function v5closed(t, id) { if (id && S.v5openBoss && S.v5openBoss[id]) return false; if (!id && S.v5openBoss && S.bosses.some(function (b) { return b.tier === t && S.v5openBoss[b.id]; })) return false; return !!(X.V5 && S.v5open != null && t > S.v5open); }      // a Tier (or boss) not yet updated for v5; S.v5openBoss opens single bosses of a later Tier
function unlocked(t, id) {
  if (v5closed(t, id)) return false;
  if (U.mode !== 'camp') return true;
  var ts = tiers(), i = ts.indexOf(t); if (i <= 0) return true;
  var prev = ts[i - 1], w = C().wins || {};
  return S.bosses.some(function (b) { return b.tier === prev && w[b.id]; });
}
var POTION = { 1: 'lesser_healing_potion', 2: 'healing_potion', 3: 'greater_healing_potion', 4: 'superior_healing_potion', 5: 'supreme_healing_potion' };
function initials(n) { var w = n.replace(/^The /, '').split(' '); return w.indexOf('and') > 0 ? w[0][0] + '&' + w[2][0] : w.map(function (x) { return x[0]; }).join('').slice(0, 2); }
function beaten() { var w = C().wins || {}; return Object.keys(w).filter(function (k) { return w[k] > 0; }).length; }
function campOpen() { return U.mode !== 'camp' || !!(C().wins || {}).slime; }
function townOpen() { return U.mode === 'test' || U.mode === 'camp' && beaten() >= 2; }      // Testing: always open, every place and Tier (user 2026-12-17)
function cdHero(F) { var c = F.chars[F.sel.ci]; return c && c.hp > 0 && c.acts.some(function (id) { return X.isCd(A[id]); }); }
function firstFight() { return U.mode === 'camp' && !C().fights; }
function kitTier(t) { return Math.max(1, Math.min(5, t)); }

/* ---------- handlers (added to the engine's table, so its click and change listeners call them) ---------- */
H.uimode = function (m) { U.mode = m; X.useSave(MODES[m].key); U.screen = 'world'; U.sheet = null; try { localStorage.setItem('sirk-app-mode', m); } catch (e) { /* no storage */ } };
H.uiscreen = function (s) { U.screen = s; U.sheet = null; U.townLoc = null; U.hero = null; if (s === 'title') U.titleSub = null; window.scrollTo(0, 0); };
H.uiboss = function (id) { var bb = S.bosses.filter(function (x) { return x.id === id; })[0]; if (bb && v5closed(bb.tier, bb.id)) { U.sheet = 'v5locked'; return; } U.boss = id; X.setPick(id); U.sheet = 'boss'; };
H.uisheet = function (s) { U.sheet = s || null; };
H.uigo = function (id, kit) {
  var b = S.bosses.filter(function (x) { return x.id === id; })[0]; if (!b || v5closed(b.tier, b.id)) return;
  S.benchHp = kit === '1';      // test kits also get the Tier's benchmark Health
  if (kit === '1') C().party.forEach(function (pc) {      // the Tier's test kit plus 2 of its healing potions (same kits as the Playtest Table)
    var t = kitTier(b.tier), kit = X.V5 && S.v5kit ? S.v5kit(pc.cls, t) : window.SIRKBENCH.loadout(pc.cls, t), pot = POTION[t];
    kit.forEach(function (id) { if (pc.inv.indexOf(id) < 0) pc.inv.push(id); });
    for (var k = pc.inv.filter(function (x) { return x === pot; }).length; k < 2; k++) pc.inv.push(pot);
    pc.load = kit.slice(0, X.slots()).concat([pot]);
  });
  X.save();
  X.setPick(id); U.sheet = null; H.fight(); U.screen = 'fight'; window.scrollTo(0, 0);
};
H.uiwin = function () { var F = st().F, c = C(); c.wins[F.boss.def.id] = (c.wins[F.boss.def.id] || 0) + 1; c.fights++; X.save(); X.leave(); U.screen = 'world'; };
H.uilose = function () { H.lose(); U.screen = 'world'; };
H.uiloot = function () { H.loot(); };
H.uibotplace = function () { X.botPlace(); };
H.uibegin = function () { C().started = true; X.save(); U.screen = 'world'; };
var APPLY0 = H.apply;
H.apply = function () {
  var F = st().F; if (!F || !F.plan) return APPLY0();
  var name = F.card && F.card.n, bhp = F.boss.hp, bn = F.boss.def.n, ph = F.ph, hp = F.chars.map(function (c) { return c.hp; }), why = whyTxt(F), l0 = F.log.length;
  APPLY0();
  var F2 = st().F; if (!F2) return;
  var parts = [];
  F2.chars.forEach(function (c, i) { if (hp[i] <= 0) return; var d = hp[i] - Math.max(0, c.hp); if (c.hp <= 0) parts.push(c.name + ' is defeated'); else if (d > 0) parts.push(c.name + ' −' + d); else if (d < 0) parts.push(c.name + ' +' + (-d)); });
  if (!parts.length) parts.push('nobody was hurt');
  var bl = F2.phase === 'won' ? bn + ' is defeated!' : F2.ph !== ph ? bn + ': phase ' + (F2.ph + 1) + ' begins' : bn + ' ' + Math.max(0, F2.boss.hp) + ' / ' + F2.boss.max + (F2.boss.hp > bhp ? ' (healed ' + (F2.boss.hp - bhp) + ')' : '');
  var what = F2.log.slice(l0 + 1).filter(function (l) { return l.c !== 'hd' && !/ is at \d+| Health \d+\.?$/.test(l.t) || /defeated|Staggered|knocked|pushed|heals|grows|summon|rises|marks?|Blight|Shadow|Stone|Sunder|Crushed/.test(l.t); }).map(function (l) { return l.t.trim(); }).slice(0, 3);
  U.recap = { a: name, b: parts.join(' · '), c: bl, d: why, e: U.mode === 'camp' ? what : [] }; U.recapFresh = true; clearTimeout(U.recapT);
  if (U.mode !== 'camp') U.recapT = setTimeout(function () { U.recap = null; render(); }, 6000);      // Campaign: it stays until the next card is revealed
};
function whyTxt(F) {      // why the boss's card went where it did, in plain words
  var c = F.card, t = F.target != null ? F.chars[F.target] : null, n = t ? t.name : '';
  if (t && t.taunt && /closest|furthest|ldd|shadow/.test(c.tg)) return n + "'s Taunt pulled the attack onto them.";
  switch (c.tg) {
    case 'closest': return t ? n + ' was the closest hero to it.' : '';
    case 'furthest': return t ? n + ' was the furthest hero from it.' : '';
    case 'ldd': return t ? n + ' dealt damage to it last this round. Whoever hits last draws this attack.' : 'Nobody dealt damage, so the players chose.';
    case 'shadow': return t ? n + ' had the most Shadow.' : '';
    case 'lowest': return t ? n + ' had the lowest Health. It goes after the weakest hero.' : '';
    case 'adjacent': return 'It hits everyone standing next to it.';
    case 'all': return 'It affects every hero.';
    case 'self': return 'It powers itself up instead of attacking.';
    case 'orb': return t ? 'It tracks ' + n + '.' : '';
  }
  return '';
}
var REVEAL0 = H.reveal;
H.reveal = function () { U.recap = null; REVEAL0(); };
H.uirecapx = function () { U.recap = null; };
function hintKey(F) { var m = F.mode; return F.log.length + '/' + F.sel.ci + '/' + (m ? m.k + m.left : '') + '/' + F.round; }
H.uihint = function () {
  var F = st().F; if (!F) return; var h = X.botHint(F.sel.ci); U.hint = h; U.hintK = hintKey(F);
  if (h && h.kind === 'hex') { U.pick = X.key(h.hex); U.pickM = F.mode; }
};
H.uihintx = function () { U.hint = null; };
function hintOn(F) { if (U.hint && U.hintK !== hintKey(F)) U.hint = null; return U.hint; }
H.uitickx = function () { U.tick = null; };
// a reminder when heroes still have Energy and dice as the boss is about to act
function nagOff() { try { return localStorage.getItem('sirk-app-nonag') === '1'; } catch (e) { return false; } }
function idle(F) { return F.chars.filter(function (c) { return c.hp > 0 && c.energy > 0 && c.hand.length; }); }
var BOSS0 = H.boss;
H.boss = function () {
  var F = st().F;
  if (F && F.phase === 'act' && !F.place.length && !nagOff() && !U.nagOk && idle(F).length) { U.nag = true; return; }
  U.nagOk = false; U.nag = false; BOSS0();
};
H.uinagx = function () { U.nag = false; };
H.uinaggo = function () { U.nag = false; U.nagOk = true; H.boss(); };
H.uinagoff = function () { try { localStorage.setItem('sirk-app-nonag', '1'); } catch (e) { /* no storage */ } H.uinaggo(); };
// tap a hex once to preview a move, again (or Move here) to make it; a tap on another hex moves the preview
var HEX0 = H.hex;
function hexPicking(F) { var m = F && F.mode; return !!(F && (F.place.length || (m && (m.k === 'move' || m.k === 'free')))); }
H.hex = function (a) {
  var F = st().F, m = F && F.mode;
  if (m && (m.k === 'move' || m.k === 'free') && okHexes(F)[a] && !(U.pick === a && U.pickM === m)) { U.pick = a; U.pickM = m; return; }
  U.pick = null; HEX0(a);
};
H.uimovego = function () { var a = U.pick; U.pick = null; if (a) HEX0(a); };
H.uimovex = function () { U.pick = null; };
H.uipsel = function (i) { U.ps = +i; };
H.uipill = function (i) { var p = U.pills && U.pills[+i]; if (p) { U.pillTip = p; } };
H.uipillx = function () { U.pillTip = null; };
H.uiback = function () { H.camp(); U.screen = 'world'; };

/* ---------- small pieces ---------- */
function pill(cls, t) { return '<span class="pill ' + (cls || '') + '">' + esc(t) + '</span>'; }
function overlays() {
  var s = st(), out = '';
  if (s.ASK) out += '<div class="veil"><div class="sheet"><h2>' + esc(s.ASK.title) + '</h2><div class="row">' + s.ASK.opts.map(function (o, i) { return '<button data-do="answer" data-a="' + i + '">' + esc(o.label) + '</button>'; }).join('') + '</div></div></div>';
  out += termSheet();
  if (s.TOAST) out += '<div class="toast" role="status">' + esc(s.TOAST) + '</div>';
  return out;
}
function bar(title, sub, btns) {
  return '<div class="bar"><div class="row spread"><div><h1>' + esc(title) + '</h1>' + (sub ? '<div class="small">' + sub + '</div>' : '') + '</div><div class="row">' + (btns || '') + '</div></div></div>';
}

/* ---------- title ---------- */
function campSave() { try { var t = localStorage.getItem(MODES.camp.key), c = t && JSON.parse(t); return c && c.party && c.party.length ? c : null; } catch (e) { return null; } }
H.uicampmenu = function () { U.titleSub = 'camp'; U.sheet = null; };
H.uicompanion = function () { location.href = 'companion/'; };
H.uititleback = function () { U.titleSub = null; U.sheet = null; };
H.uinewgame = function (sure) {
  var c0 = campSave(); if (c0 && (c0.started || c0.fights) && sure !== '1') { U.sheet = 'newgame'; return; }
  try { localStorage.setItem(MODES.camp.key, JSON.stringify(X.newCampaign())); } catch (e) { /* no storage */ }
  U.titleSub = null; U.sheet = null; H.uimode('camp');
};
H.uiloadsave = function () {
  var t = document.getElementById('loadbox'), c;
  try { c = JSON.parse(t.value); if (!c.party || !c.party.length) throw 0; } catch (e) { U.loadErr = 'That text is not a campaign save.'; return; }
  try { localStorage.setItem(MODES.camp.key, JSON.stringify(c)); } catch (e) { /* no storage */ }
  U.loadErr = null; U.titleSub = null; H.uimode('camp');
};
H.uicontinue = function () { U.titleSub = null; H.uimode('camp'); };
function campMenuHtml() {      // after Campaign on the title screen: Continue, New game, backups
  var c = campSave(), has = c && (c.started || c.fights), beaten = c ? Object.keys(c.wins || {}).filter(function (k) { return c.wins[k] > 0; }).length : 0;
  var s = '<div class="title"><h1>Campaign</h1>';
  if (has) s += '<div class="savecard"><b>' + c.party.map(function (p) { return esc(p.name) + ' (' + esc(p.cls) + ')'; }).join(' · ') + '</b><div class="small">' + c.fights + ' fight' + (c.fights === 1 ? '' : 's') + ' won · ' + beaten + ' boss' + (beaten === 1 ? '' : 'es') + ' beaten</div></div>' +
    '<button class="primary" data-do="uicontinue">Continue</button><button data-do="uinewgame">New game</button>';
  else s += '<div class="sub">No campaign saved on this phone yet.</div><button class="primary" data-do="uinewgame">New game</button>';
  s += '<details class="savebk"><summary>Backups</summary><p class="small">The campaign saves on this phone by itself. To move it to another phone, copy the text, then paste it there and load it.</p>' +
    (has ? '<textarea id="savebox" readonly aria-label="Save text">' + esc(JSON.stringify(c)) + '</textarea><div class="row"><button class="mini" data-do="copy">Copy this save</button></div>' : '') +
    '<textarea id="loadbox" aria-label="Paste a save to load" placeholder="Paste a saved campaign here"></textarea>' + (U.loadErr ? '<div class="small" style="color:#ff9f8f">' + esc(U.loadErr) + '</div>' : '') +
    '<div class="row"><button class="mini" data-do="uiloadsave">Load the pasted save</button></div></details>' +
    '<button class="ghost" data-do="uititleback">Back</button></div>';
  if (U.sheet === 'newgame') s += '<div class="veil"><div class="sheet"><h2>Start a new campaign?</h2><p>The saved campaign (' + c.fights + ' fights won) will be erased. Copy it under Backups first if you want to keep it.</p><div class="row"><button class="primary" data-do="uinewgame" data-a="1">Erase and start new</button><button data-do="uisheet">Cancel</button></div></div></div>';
  return s;
}
function titleHtml() {
  if (U.titleSub === 'camp') return campMenuHtml();
  var crest = '<svg width="120" height="120" viewBox="-60 -60 120 120" aria-hidden="true"><polygon points="0,-52 45,-26 45,26 0,52 -45,26 -45,-26" fill="#2a2340" stroke="#f2cf6a" stroke-width="4"/>' +
    '<polygon points="0,-34 29,-17 29,17 0,34 -29,17 -29,-17" fill="#5a3d8c" stroke="#f2e3b8" stroke-width="2"/><path d="M0 -22 L6 -4 L22 -4 L9 6 L14 22 L0 12 L-14 22 L-9 6 L-22 -4 L-6 -4 Z" fill="#f2cf6a"/></svg>';
  return '<div class="title">' + crest + '<h1>Tales of Sirk</h1><div class="sub">A dice boss battler. Everyone plays from this phone.</div>' +
    '<button class="primary" data-do="uicampmenu">Campaign</button>' +
    '<button data-do="uimode" data-a="test">Testing</button>' +
    '<button data-do="uicompanion">Table Companion</button>' +
    '<div class="note">Campaign: start with the starter kits, win loot, trade at the Town Hub, and each Tier opens when you beat a boss of the Tier before it.<br>Testing: every boss is open, and you can hand out Tier kits and any action.<br>Table Companion: for games on a real board. Gear, Gold, the Town Hub, loot and how each boss works.</div>' + (window.SIRK_VERSION ? '<div class="ver">Version ' + esc(window.SIRK_VERSION) + (window.SIRK_CHANNEL === 'dev' ? ' · dev' : '') + (S.v5 ? ' · v5.0 rules' : '') + '</div>' : '') + '</div>';
}

/* ---------- overworld ---------- */
/* ---------- the map: one long island in a teal sea, a biome per Tier, a winding path down to the Wee Wizard (2026-11-29) ---------- */
var BIOME = {      // land, light patches, cliff edge, props
  0: ['#86c25a', '#a6d874', '#4f7f2c', ['tree', 'bush', 'tree', 'flower']],
  1: ['#d8b45c', '#ead08a', '#8f6f2c', ['field', 'hay', 'tree', 'field']],
  2: ['#7c9a78', '#9ab596', '#46624a', ['pine', 'rock', 'cloud', 'pine']],
  3: ['#6e3b2c', '#8c4b33', '#2e1610', ['lava', 'crag', 'ember', 'crag']],
  4: ['#8b8c96', '#a6a7b0', '#4c4c56', ['fort', 'banner', 'rock', 'rock']],
  5: ['#dbe6f1', '#f8fbff', '#7f97b2', ['peak', 'snowpine', 'peak', 'snowpine']],
  6: ['#4b2f73', '#6a4a98', '#22113a', ['crystal', 'spark', 'crystal', 'spark']]
};
function mrng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function mprop(k, x, y, s) {      // one small decoration, drawn around (x, y) at scale s
  function T(inner) { return '<g transform="translate(' + x.toFixed(1) + ',' + y.toFixed(1) + ') scale(' + s.toFixed(2) + ')">' + inner + '</g>'; }
  switch (k) {
    case 'tree': return T('<ellipse cx="0" cy="2" rx="9" ry="3" fill="#0003"/><rect x="-2" y="-6" width="4" height="8" fill="#6b4a2a"/><circle cx="0" cy="-12" r="9" fill="#3f8a3a" stroke="#244f22" stroke-width="1.5"/><circle cx="-3" cy="-15" r="3" fill="#5aa84f"/>');
    case 'bush': return T('<ellipse cx="0" cy="0" rx="9" ry="6" fill="#4d9a42" stroke="#2c5e26" stroke-width="1.3"/><circle cx="-3" cy="-2" r="2" fill="#e85a6a"/>');
    case 'flower': return T('<circle cx="0" cy="0" r="2.5" fill="#fff6a8"/><circle cx="5" cy="3" r="2" fill="#ff9fc0"/><circle cx="-4" cy="4" r="2" fill="#fff"/>');
    case 'field': return T('<g transform="skewX(-12)"><rect x="-16" y="-8" width="32" height="16" rx="2" fill="#b98c3c" stroke="#7a5a22" stroke-width="1"/><path d="M-14 -4 H14 M-14 0 H14 M-14 4 H14" stroke="' + ['#c8372d', '#e0a815', '#2f6fca'][Math.round(x + y) % 3] + '" stroke-width="2"/></g>');
    case 'hay': return T('<ellipse cx="0" cy="2" rx="8" ry="3" fill="#0003"/><path d="M-7 1 Q0 -14 7 1 Z" fill="#e8c35c" stroke="#9a7a2a" stroke-width="1.2"/>');
    case 'pine': return T('<ellipse cx="0" cy="2" rx="7" ry="2.5" fill="#0003"/><path d="M0 -22 L8 -4 L-8 -4 Z M0 -14 L9 2 L-9 2 Z" fill="#2f5f3a" stroke="#1a3a22" stroke-width="1.2"/>');
    case 'rock': return T('<path d="M-9 2 L-6 -6 L1 -9 L8 -4 L9 2 Z" fill="#7a7468" stroke="#3a362e" stroke-width="1.3"/><path d="M-3 -5 L2 -7" stroke="#a49c8c" stroke-width="1.5"/>');
    case 'cloud': return T('<path d="M-12 0 Q-12 -8 -4 -8 Q-2 -14 5 -12 Q12 -12 12 -4 Q16 0 10 2 L-10 2 Q-14 2 -12 0 Z" fill="#d7dde3" stroke="#6f7c88" stroke-width="1.2"/><path d="M1 3 L-2 10 L2 9 L-1 16" stroke="#ffd54a" stroke-width="2" fill="none"/>');
    case 'lava': return T('<ellipse cx="0" cy="0" rx="13" ry="6" fill="#ff7a2a" stroke="#3a120a" stroke-width="2"/><ellipse cx="-3" cy="-1" rx="5" ry="2" fill="#ffd25a"/>');
    case 'crag': return T('<path d="M-10 3 L-5 -12 L0 -6 L5 -16 L11 3 Z" fill="#3f2620" stroke="#160a06" stroke-width="1.3"/><path d="M5 -16 L3 -9" stroke="#ff7a2a" stroke-width="1.5"/>');
    case 'ember': return T('<path d="M0 -10 Q6 -3 0 2 Q-6 -3 0 -10 Z" fill="#ff9a3a"/><path d="M0 -5 Q3 -1 0 1 Q-3 -1 0 -5 Z" fill="#ffe27a"/>');
    case 'fort': return T('<ellipse cx="0" cy="3" rx="13" ry="3" fill="#0003"/><rect x="-11" y="-12" width="22" height="15" fill="#6e6f7a" stroke="#2e2f36" stroke-width="1.3"/><path d="M-11 -12 v-4 h4 v4 M-2 -12 v-4 h4 v4 M7 -12 v-4 h4 v4" fill="#6e6f7a" stroke="#2e2f36" stroke-width="1.3"/><rect x="-3" y="-4" width="6" height="7" fill="#2e2f36"/>');
    case 'banner': return T('<path d="M0 3 V-20" stroke="#3a3a3a" stroke-width="1.6"/><path d="M0 -20 L12 -16 L0 -12 Z" fill="#b3352a" stroke="#5a1a14" stroke-width="1"/>');
    case 'peak': return T('<ellipse cx="0" cy="3" rx="16" ry="3.5" fill="#0002"/><path d="M-16 3 L-2 -22 L4 -12 L8 -17 L18 3 Z" fill="#8a9ab0" stroke="#45546a" stroke-width="1.3"/><path d="M-6 -14 L-2 -22 L3 -13 L0 -15 L-3 -12 Z M6 -14 L8 -17 L11 -12 Z" fill="#fff"/>');
    case 'snowpine': return T('<path d="M0 -20 L7 -4 L-7 -4 Z M0 -12 L8 2 L-8 2 Z" fill="#2f5f4a" stroke="#1a3a2a" stroke-width="1.1"/><path d="M-3 -13 L0 -20 L3 -13 Z M-4 -4 L0 -12 L4 -4 Z" fill="#fff"/>');
    case 'crystal': return T('<path d="M0 -20 L6 -6 L0 3 L-6 -6 Z" fill="#b48ef0" stroke="#3e2d70" stroke-width="1.3"/><path d="M8 -10 L12 -3 L8 3 L4 -3 Z" fill="#8fd3ff" stroke="#2d4a70" stroke-width="1.1"/><path d="M0 -20 L0 3" stroke="#e6d8ff" stroke-width="1"/>');
    case 'spark': return T('<path d="M0 -6 L1.5 -1.5 L6 0 L1.5 1.5 L0 6 L-1.5 1.5 L-6 0 L-1.5 -1.5 Z" fill="#ffe27a"/>');
  }
  return '';
}
function towerArt(x, y) {      // the Wee Wizard's tower at the end of the path
  return '<g transform="translate(' + x + ',' + y + ')"><ellipse cx="0" cy="6" rx="34" ry="8" fill="#0005"/><rect x="-18" y="-70" width="36" height="76" fill="#5a3d8c" stroke="#1a0b30" stroke-width="2"/>' +
    '<path d="M-18 -50 H18 M-18 -30 H18 M-18 -10 H18" stroke="#3e2766" stroke-width="2"/><path d="M-26 -70 L0 -112 L26 -70 Z" fill="#2a1a4a" stroke="#1a0b30" stroke-width="2"/><path d="M-3 -96 L0 -104 L3 -96 L10 -94 L3 -92 L0 -84 L-3 -92 L-10 -94 Z" fill="#ffd54a"/>' +
    '<rect x="-6" y="-58" width="12" height="14" rx="6" fill="#ffd54a"/><path d="M-8 6 V-8 Q0 -16 8 -8 V6 Z" fill="#1a0b30"/></g>';
}
function catmull(pts) {      // a smooth path through every node
  var d = 'M' + pts[0][0].toFixed(1) + ' ' + pts[0][1].toFixed(1);
  for (var i = 0; i < pts.length - 1; i++) {
    var p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    d += ' C' + (p1[0] + (p2[0] - p0[0]) / 6).toFixed(1) + ' ' + (p1[1] + (p2[1] - p0[1]) / 6).toFixed(1) + ' ' + (p2[0] - (p3[0] - p1[0]) / 6).toFixed(1) + ' ' + (p2[1] - (p3[1] - p1[1]) / 6).toFixed(1) + ' ' + p2[0].toFixed(1) + ' ' + p2[1].toFixed(1);
  }
  return d;
}
var MAPW = 390, ZIG = [0.5, 0.27, 0.73, 0.4, 0.66, 0.3, 0.7];
function mapLayout() {      // where every Tier band and boss node sits (cached: the layout never changes)
  if (mapLayout.c) return mapLayout.c;
  var y = 18, bands = [], nodes = [], k = 0;
  tiers().forEach(function (t) {
    var bs = S.bosses.filter(function (b) { return b.tier === t; }), top = y;
    y += 104;      // the region plaque
    bs.forEach(function (b, i) { var x = MAPW * ZIG[k % ZIG.length]; if (t === 6) x = MAPW * 0.5; nodes.push({ b: b, t: t, x: x, y: y + (t === 6 ? 150 : 0) }); y += 104; k++; });
    if (t === 6) y += 150;
    y += 16; bands.push({ t: t, y0: top, y1: y });
  });
  return (mapLayout.c = { bands: bands, nodes: nodes, h: y + 24 });
}
function mapSvg() {
  var L = mapLayout(), H = L.h, s = '<svg class="mapsvg" viewBox="0 0 ' + MAPW + ' ' + H + '" preserveAspectRatio="xMidYMin meet" aria-hidden="true">';
  s += '<defs><pattern id="wv" width="40" height="22" patternUnits="userSpaceOnUse"><path d="M0 11 Q10 5 20 11 T40 11" stroke="#ffffff22" stroke-width="2" fill="none"/></pattern></defs>';
  s += '<rect width="' + MAPW + '" height="' + H + '" fill="#2a8189"/><rect width="' + MAPW + '" height="' + H + '" fill="url(#wv)"/>';
  L.bands.forEach(function (bd) {      // each band's land: wobbly edges, a cliff rim, light patches, props
    var pal = BIOME[bd.t] || BIOME[0], r = mrng(bd.t * 977 + 13), left = [], right = [], step = 26, y0 = bd.y0 - 4, y1 = bd.y1 + 4;
    for (var y = y0; y <= y1 + step; y += step) { var yy = Math.min(y, y1); left.push([20 + r() * 16, yy]); right.push([MAPW - 20 - r() * 16, yy]); if (yy === y1) break; }
    var poly = left.concat(right.reverse()).map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' ');
    s += '<polygon points="' + left.concat(right).map(function (p) { return (p[0] + (p[0] < MAPW / 2 ? -7 : 7)).toFixed(1) + ',' + p[1].toFixed(1); }).join(' ') + '" fill="#7fd0c4" opacity=".55"/>';      // the shallows
    s += '<polygon points="' + poly + '" fill="' + pal[2] + '" transform="translate(0,6)"/><polygon points="' + poly + '" fill="' + pal[0] + '"/>';
    for (var p = 0; p < (bd.y1 - bd.y0) / 70; p++) s += '<ellipse cx="' + (60 + r() * 270).toFixed(0) + '" cy="' + (bd.y0 + r() * (bd.y1 - bd.y0)).toFixed(0) + '" rx="' + (24 + r() * 40).toFixed(0) + '" ry="' + (10 + r() * 16).toFixed(0) + '" fill="' + pal[1] + '" opacity=".6"/>';
    var ns = L.nodes.filter(function (n) { return n.t === bd.t; });
    for (var q = 0, tries = 0; q < (bd.y1 - bd.y0) / 34 && tries < 200; tries++) {      // props stay off the path and the nodes
      var px = 44 + r() * (MAPW - 88), py = bd.y0 + 60 + r() * (bd.y1 - bd.y0 - 70);
      if (ns.some(function (n) { return Math.abs(n.x - px) < 64 && Math.abs(n.y - py) < 54; })) continue;
      if (Math.abs(px - pathX(py)) < 34) continue;
      s += mprop(pal[3][q % pal[3].length], px, py, 0.9 + r() * 0.5); q++;
    }
  });
  var pts = L.nodes.map(function (n) { return [n.x, n.y]; });
  s += '<path d="' + catmull(pts) + '" stroke="#0004" stroke-width="18" fill="none" stroke-linecap="round" transform="translate(0,3)"/><path d="' + catmull(pts) + '" stroke="#f6e9bd" stroke-width="13" fill="none" stroke-linecap="round"/><path d="' + catmull(pts) + '" stroke="#d9c58c" stroke-width="2" stroke-dasharray="2 9" fill="none"/>';
  var last = L.nodes[L.nodes.length - 1]; s += towerArt(last.x, last.y - 46);
  return s + '</svg>';
}
function pathX(y) {      // the path's x at a height (for keeping props off it)
  var ns = mapLayout().nodes; for (var i = 0; i < ns.length - 1; i++) if (y >= ns[i].y && y <= ns[i + 1].y) { var f = (y - ns[i].y) / (ns[i + 1].y - ns[i].y); return ns[i].x + (ns[i + 1].x - ns[i].x) * f; }
  return MAPW / 2;
}
function mapHtml() {
  var L = mapLayout(), c = C(), w = c.wins || {}, H = L.h, front = null;
  L.nodes.forEach(function (n) { if (!front && unlocked(n.t) && !w[n.b.id]) front = n.b.id; });
  var s = '<div class="map" style="aspect-ratio:' + MAPW + '/' + H + '">' + mapSvg();
  L.bands.forEach(function (bd, i) {
    var reg = REG[bd.t] || ['Tier ' + bd.t], open = unlocked(bd.t), top = 100 * (bd.y0 + 8) / H;
    if (i) s += '<div class="mgear" style="top:' + (100 * (bd.y0 - 4) / H) + '%"><span>' + esc((X.V5 ? GEAR5 : GEAR)[bd.t] || '') + '</span></div>';
    s += '<div class="mplaque' + (open ? '' : ' lockd') + '" style="top:' + (top + 0.6) + '%"><b>' + esc(reg[0]) + '</b><span>' + (bd.t === 6 ? 'Final' : 'Tier ' + bd.t) + (open ? '' : v5closed(bd.t) ? ' · 🔒 not in v5.0 yet' : ' · 🔒 beat a Tier ' + (bd.t - 1) + ' boss') + '</span></div>';
    if (!open) s += '<div class="mfog" style="top:' + (100 * bd.y0 / H) + '%;height:' + (100 * (bd.y1 - bd.y0) / H) + '%"></div>';
  });
  L.nodes.forEach(function (n) {
    var b = n.b, open = unlocked(n.t, b.id), ini = initials(b.n);
    s += '<button class="node mnode' + (b.id === front ? ' front' : '') + (open ? '' : ' lockd') + '" style="left:' + (100 * n.x / MAPW) + '%;top:' + (100 * n.y / H) + '%" data-do="' + (open ? 'uiboss' : 'uisheet') + '" data-a="' + (open ? b.id : v5closed(n.t, b.id) ? 'v5locked' : 'locked') + '"' + (b.id === front ? ' id="mfront"' : '') + '>' +
      '<span class="crest" style="background:' + b.color + '">' + esc(ini) + (w[b.id] ? '<span class="won">✓</span>' : '') + '</span><span class="nm">' + esc(b.n) + '</span></button>';
  });
  return s + '</div>';
}

function worldHtml() {
  var c = C(), w = c.wins || {}, s = '';
  s += bar(MODES[U.mode].n, c.party.map(function (p) { return esc(p.name); }).join(' · ') + ' · fights ' + c.fights,
    '<button class="mini" data-do="uiscreen" data-a="title">Title</button>');
  s += mapHtml();
  if (U.sheet === 'boss') s += bossSheet();
  if (U.sheet === 'campl') s += '<div class="veil" data-do="uisheet"><div class="sheet"><h2>Camp is locked</h2><p>Beat the Giant Slime to open the Camp, where your heroes equip what they find.</p><button data-do="uisheet">OK</button></div></div>';
  if (U.sheet === 'townl') s += '<div class="veil" data-do="uisheet"><div class="sheet"><h2>Town Hub is locked</h2><p>Beat two different bosses to open the Town Hub (' + beaten() + ' of 2 so far).</p><button data-do="uisheet">OK</button></div></div>';
  if (U.sheet === 'v5locked') s += '<div class="veil" data-do="uisheet"><div class="sheet"><h2>Not in v5.0 yet</h2><p>This Tier still has its v4.7 bosses. It opens for testing once it is reworked for v5.</p><button data-do="uisheet">OK</button></div></div>';
  if (U.sheet === 'locked') s += '<div class="veil" data-do="uisheet"><div class="sheet"><h2>Locked</h2><p>Beat a boss of the Tier before it to open this region.</p><button data-do="uisheet">OK</button></div></div>';
  return s;
}
function bossSheet() {
  var b = S.bosses.filter(function (x) { return x.id === U.boss; })[0], c = C(); if (!b) return '';
  var hp = X.bossHp(b, c.party.length), kt = kitTier(b.tier);
  var s = '<div class="veil"><div class="sheet"><div class="row spread"><h2>' + esc(b.n) + '</h2><button class="mini ghost" data-do="uisheet">Close</button></div>' +
    '<div class="row">' + pill('', b.tier === 6 ? 'Final boss' : 'Tier ' + b.tier) + pill('', 'Health ' + (b.phases ? b.phases.map(function (p) { return Math.round(p.hp * c.party.length / 2); }).join(' + ') : hp)) +
    pill('good', 'Won ' + ((c.wins || {})[b.id] || 0)) + pill('bad', 'Lost ' + ((c.losses || {})[b.id] || 0)) + '</div>' +
    '<p class="small">' + esc(b.blurb) + '</p>' + (b.drops.length ? '<p class="small muted">Drops: ' + b.drops.map(function (d) { return esc(A[d].n); }).join(', ') + '.</p>' : '<p class="small muted">No drops.</p>');
  if (U.mode === 'test') s += '<div class="row"><button class="primary" data-do="uigo" data-a="' + b.id + '" data-b="1">Fight with Tier ' + kt + ' kits</button><button data-do="uigo" data-a="' + b.id + '" data-b="0">Fight with my party</button></div>' +
    '<details class="act"><summary>Auto-play: let the bot fight it</summary>' + X.simHtml() + '</details>';
  else s += '<div class="row"><button class="primary" data-do="uigo" data-a="' + b.id + '" data-b="0">Fight</button></div>';
  return s + '</div></div>';
}

/* ---------- party / camp ---------- */
function lab(t, inner) { return '<label class="fld"><span>' + t + '</span>' + inner + '</label>'; }
function heroFields(pc, i, c) {
  return '<div class="row" style="align-items:flex-end">' + lab('Name', '<input type="text" id="name-' + i + '" data-camp="name" data-i="' + i + '" value="' + esc(pc.name) + '" style="width:120px">') +
    lab('Class', selHtml('cls', i, Object.keys(S.classes), pc.cls)) + (X.V5 ? '' : lab('Background', selHtml('bg', i, Object.keys(S.backgrounds), pc.bg))) +
    (c.party.length > 1 ? '<button class="mini ghost" data-do="rmchar" data-a="' + i + '">Remove</button>' : '') + '</div>';
}
function selHtml(kind, i, opts, cur) { return '<select id="' + kind + '-' + i + '" data-camp="' + kind + '" data-i="' + i + '" aria-label="' + (kind === 'cls' ? 'Class' : 'Background') + '">' + opts.map(function (o) { return '<option' + (o === cur ? ' selected' : '') + '>' + o + '</option>'; }).join('') + '</select>'; }
/* ---------- Camp: the party overview, then one hero's status screen ---------- */
var TYPEC = { Wep: ['#b0392d', 'Weapon'], Item: ['#2f6fca', 'Item'], Skill: ['#2f7a38', 'Skill'], Trinket: ['#9a6a00', 'Trinket'], Cons: ['#6a3f9a', 'Consumable'], cap: ['#c79a2a', 'Capstone'] };
TYPEC.Gold = ['#b8860b', 'Gold'];
function typeOf(a) { return a.cap ? TYPEC.cap : TYPEC[a.type] || ['#555', a.type]; }
function statChips(pc) {
  var t = X.stats(pc);
  return '<div class="schips"><span title="Health">❤ ' + t.hp + '</span>' + (X.V5 ? '' : '<span title="Power">⚔ ' + t.power + '</span>') + '<span title="Armor">⛨ ' + t.armor + '</span>' + (X.V5 ? '' : '<span title="Speed">➤ ' + t.speed + '</span>') + '<span title="Intellect">✦ ' + t.int + '</span></div>';
}
var LEGEND = [['❤', 'Health', 'You are defeated at 0. Starts at 20 (30 against Tier 4 bosses, 40 against Tier 5).'], ['⚔', 'Power', '+1 damage to every action that deals damage.'], ['⛨', 'Armor', 'Takes 1 off every boss hit.'], ['➤', 'Speed', '+1 to every action that moves you.'], ['✦', 'Intellect', 'Draw 1 more die each round. You still get only as many actions as the card\'s Energy.']]
if (window.SIRK && window.SIRK.v5) LEGEND = [LEGEND[0], LEGEND[2], ['✦', 'Intellect', 'Draw 1 more die each round, on top of the 4 everyone draws. You still get only as many actions as the card\'s Energy.']];;
function legendHtml() {      // what the stat and dice chips mean; tap to open
  var row = LEGEND.map(function (l) { return '<span><b>' + l[0] + '</b> ' + l[1] + '</span>'; }).join('');
  if (!U.legend) return '<button class="legend" data-do="uilegend">' + row + '<span class="lmore">?</span></button>';
  return '<button class="legend open" data-do="uilegend"><span class="lhead">What the chips mean <span class="lmore">✕</span></span>' + LEGEND.map(function (l) { return '<span class="lrow"><b>' + l[0] + ' ' + l[1] + '</b> ' + l[2] + '</span>'; }).join('') +
    '<span class="lrow"><b>Dice</b> Your dice pool. Any die can pay a cost. <i class="pchip R">red</i> gives (+R) damage bonuses, <i class="pchip Y">yellow</i> (+Y) movement, <i class="pchip B">blue</i> (+B) defense and healing. <i class="pchip W">wild</i> counts as every color.</span></button>';
}
H.uilegend = function () { U.legend = !U.legend; };
function diceChips(pc) {
  var n = {}; pc.pool.forEach(function (x) { n[x] = (n[x] || 0) + 1; });
  var nm = { R: 'red', Y: 'yellow', B: 'blue', W: 'wild' };
  return '<div class="poolrow">' + ['R', 'Y', 'B', 'W'].concat(Object.keys(S.specialDice || {})).filter(function (k) { return n[k]; }).map(function (k) { var sd = S.specialDice && S.specialDice[k]; return '<span class="pchip ' + k + '">' + n[k] + '× ' + (sd ? sd.n : nm[k]) + '</span>'; }).join('') + '</div>';
}
H.uihero = function (i) { U.hero = i == null || i === '' ? null : +i; U.sheet = null; window.scrollTo(0, 0); };
H.uislot = function (k) { U.tip = null; U.slot = k; U.sheet = 'slot'; };
H.uiswap = function (id) {
  var pc = C().party[U.hero], cur = slotCur(pc, U.slot), why = X.setSlot(U.hero, cur, id || null);
  if (why) { U.slotErr = why; return; }
  U.slotErr = null; U.sheet = null;
};
function slotCur(pc, k) { return k === 'cons' ? pc.load.filter(X.isCons)[0] || null : X.regular(pc.load)[+k] || null; }
function partyHtml() {
  var c = C(), test = U.mode === 'test';
  if (U.hero != null && c.party[U.hero]) return heroHtml(c.party[U.hero], U.hero);
  U.hero = null;
  var s = bar(test ? 'Party & kits' : 'Camp', test ? 'Tap a hero to set their kit. Nothing here costs anything.' : 'Tap a hero to choose what they bring.', '');
  s += '<div class="hgrid">' + c.party.map(function (pc, i) {
    var t = X.stats(pc), n = X.regular(pc.load).length, cn = pc.load.filter(X.isCons)[0];
    return '<button class="hframe" data-do="uihero" data-a="' + i + '"><span class="hnum">' + (i + 1) + '</span>' + classArt(pc.cls, { bg: true, w: 120 }) +
      '<span class="hname">' + esc(pc.name) + '</span><span class="small">' + esc(pc.cls) + (X.V5 ? '' : ' · ' + esc(pc.bg)) + '</span>' +
      '<span class="hbar"><i style="width:100%"></i></span>' + statChips(pc) +
      '<span class="small">' + n + ' of 5 actions · ' + (cn ? A[cn].n.replace(/ Potion$/, '') + ' ×' + X.stackOf(pc, cn) : 'no Consumable') + '</span></button>';
  }).join('') + (c.party.length < 4 ? '<button class="hframe add" data-do="addchar"><span class="plus">+</span><span class="hname">Add a hero</span></button>' : '') + '</div>';
  s += legendHtml();
  s += '<div class="row" style="padding:0 12px"><button class="mini" data-do="uisheet" data-a="stash">Shared stash (' + X.stash().length + ')</button>' + (U.mode === 'camp' ? '<button class="mini ghost2" data-do="uitutreset">Replay the tutorial</button>' : '') + '</div>';
  if (U.mode === 'camp') s += '<p class="small muted" style="padding:0 12px">New game and backups are on the title screen.</p>';
  else s += '<details class="panel"><summary>Save, load and reset</summary><p class="small muted">This mode saves on this phone. Copy the text to keep a backup.</p><textarea id="savebox" aria-label="Save text">' + esc(JSON.stringify(c)) + '</textarea><div class="row"><button data-do="copy">Copy</button><button data-do="import">Load the text above</button><button class="ghost" data-do="reset">Start over</button></div></details>';
  if (U.sheet === 'stash') s += stashSheet();
  return s;
}
function stashSheet() {
  var st = X.stash(), cnt = {}, order = [];
  st.forEach(function (id) { if (!A[id]) return; if (!cnt[id]) { cnt[id] = 0; order.push(id); } cnt[id]++; });
  order.sort(function (x, y) { return A[y].tier - A[x].tier || A[x].n.localeCompare(A[y].n); });
  return '<div class="veil"><div class="sheet"><div class="row spread"><h2>Shared stash</h2><button class="mini" data-do="uisheet">Close</button></div><p class="small muted">Everything the party owns that no hero is bringing. Tap a hero, then one of their action frames, to bring something.</p>' +
    (order.length ? order.map(function (id) { var a = A[id], tc = typeOf(a); return '<div class="srow"><span class="tdot" style="background:' + tc[0] + '"></span><span><b>' + esc(a.n) + '</b>' + (cnt[id] > 1 ? ' ×' + cnt[id] : '') + ' <span class="tag cost">' + X.costTxt(a) + '</span> <span class="tag">' + tc[1] + ' · ' + X.tierTxt(a) + ' · ' + X.goldOf(id) + ' Gold</span><br><span class="small">' + gloss(a.t) + '</span></span><button class="mini ghost" data-do="drop1" data-a="0" data-b="' + id + '">Drop 1</button></div>'; }).join('') : '<p>The stash is empty.</p>') + '</div></div>';
}
function slotFrame(a, k, extra, aid) {
  if (!a) return '<button class="slot empty" data-do="uislot" data-a="' + k + '"><span class="plus">+</span><span class="small">Empty</span></button>';
  var tc = typeOf(a);
  return '<button class="slot" data-do="uislot" data-a="' + k + '"' + (aid ? ' data-tip="' + aid + '"' : '') + ' style="--tc:' + tc[0] + '"><span class="sband">' + tc[1] + '</span><span class="sname">' + esc(a.n) + '</span><span class="tag cost">' + X.costTxt(a) + '</span>' + (extra || '') + '</button>';
}
function heroHtml(pc, i) {
  var c = C(), test = U.mode === 'test', cn = pc.load.filter(X.isCons)[0], reg = X.regular(pc.load);
  var s = '<div class="bar"><div class="row spread"><button class="mini back" data-do="uihero">◀ ' + (test ? 'Party' : 'Camp') + '</button><div style="text-align:right"><h1>' + esc(pc.name) + '</h1><div class="small">' + esc(pc.cls) + (X.V5 ? '' : ' · ' + esc(pc.bg)) + '</div></div></div></div>';
  s += '<div class="herostage">' + classArt(pc.cls, { bg: true, w: 150 }) + '<div class="hinfo">' + statChips(pc) + diceChips(pc) + '<div class="role">' + esc(roleTxt(pc.cls)) + '</div></div></div>' + legendHtml();
  if (X.V5) s += '<div class="panel"><b>Class Passive:</b> ' + esc(S.backgrounds[pc.bg].passive) + '<br><b>Class Active, ' + esc(S.backgrounds[pc.bg].n) + ' [' + (S.activeNeed || 7) + '!]:</b> ' + esc(S.backgrounds[pc.bg].active) + ' <span class="small muted">Free to resolve, no color bonus. Leftover dice park on it at the end of each round.</span>' + (pc.pips && Object.keys(pc.pips).length ? '<br><b>Smith pips:</b> ' + Object.keys(pc.pips).map(function (id) { return esc(A[id] ? A[id].n : id) + ' <span class="pip pip' + pc.pips[id] + '">+' + pc.pips[id] + '</span>'; }).join(', ') : '') + '</div>';
  s += '<details class="panel"><summary>Edit hero: name, class' + (X.V5 ? '' : ', background') + '</summary>' + heroFields(pc, i, c) + (X.V5 ? '' : '<p class="small muted">Background passive: ' + esc(S.backgrounds[pc.bg].passive) + '<br>Active: ' + esc(S.backgrounds[pc.bg].active) + '</p>') + '</details>';
  if (test) s += '<details class="panel"' + ((window.SIRKTT || {})[i] ? ' open' : '') + ' ontoggle="(window.SIRKTT = window.SIRKTT || {})[' + i + '] = this.open"><summary>Test tools</summary><div class="row small"><span class="muted">Adjust</span>' + (X.V5 ? ['hp', 'armor', 'int'] : ['hp', 'power', 'armor', 'speed', 'int']).map(function (k) { return '<button class="mini" data-do="mod" data-a="' + i + '" data-b="' + k + ':-1">' + k + ' −</button><button class="mini" data-do="mod" data-a="' + i + '" data-b="' + k + ':1">' + k + ' +</button>'; }).join('') + '</div>' + X.testToolsHtml(pc, i) + '</details>';
  s += '<div class="slots"><div class="slotgrid">';
  for (var k = 0; k < 5; k++) s += slotFrame(reg[k] ? A[reg[k]] : null, k, '', reg[k]);
  s += '</div>' + (cn ? '<button class="slot cons" data-do="uislot" data-a="cons" data-tip="' + cn + '"><span class="sname">' + esc(A[cn].n) + ' ×' + X.stackOf(pc, cn) + '</span><span class="small">Consumable stack</span></button>' : '<button class="slot cons empty" data-do="uislot" data-a="cons"><span class="sname">+ Consumable stack</span><span class="small">up to 4 copies of one Consumable</span></button>') + '</div>';
  if (U.sheet === 'slot') s += slotSheet(pc);
  return s;
}
function slotSheet(pc) {
  var k = U.slot, cur = slotCur(pc, k), cons = k === 'cons', st = X.stash(), cnt = {}, order = [];
  st.forEach(function (id) { if (!A[id] || A[id].type === 'Gold' || X.isCons(id) !== cons || id === cur) return; if (!cnt[id]) { cnt[id] = 0; order.push(id); } cnt[id]++; });
  order.sort(function (x, y) { return A[y].tier - A[x].tier || A[x].n.localeCompare(A[y].n); });
  var s = '<div class="veil"><div class="sheet"><div class="row spread"><h2>' + (cons ? 'Consumable stack' : 'Action ' + (+k + 1)) + '</h2><button class="mini" data-do="uisheet">Close</button></div>';
  if (U.slotErr) s += '<p class="small" style="color:#b3352a">' + esc(U.slotErr) + '</p>';
  if (cur) { var a = A[cur], tc = typeOf(a); s += '<div class="srow cur"><span class="tdot" style="background:' + tc[0] + '"></span><span><b>' + esc(a.n) + '</b> <span class="tag cost">' + X.costTxt(a) + '</span> <span class="tag">' + tc[1] + ' · ' + X.tierTxt(a) + X.rangeTxt(a) + '</span><br><span class="small">' + gloss(a.t) + '</span></span><button class="mini" data-do="uiswap" data-a="">Take off</button></div>'; }
  s += '<h3>' + (cur ? 'Swap for' : 'Bring') + ' (from the shared stash)</h3>';
  s += order.length ? order.map(function (id) {
    var a = A[id], tc = typeOf(a), lock = a.cap && a.cls !== 'all' && a.cls !== pc.cls;
    return '<div class="srow' + (lock ? ' lockd' : '') + '"><span class="tdot" style="background:' + tc[0] + '"></span><span><b>' + esc(a.n) + '</b>' + (cnt[id] > 1 ? ' ×' + cnt[id] : '') + ' <span class="tag cost">' + X.costTxt(a) + '</span> <span class="tag">' + tc[1] + ' · ' + X.tierTxt(a) + X.rangeTxt(a) + (lock ? ' · ' + a.cls + ' only' : '') + '</span><br><span class="small">' + gloss(a.t) + '</span></span>' + (lock ? '' : '<button class="mini primary" data-do="uiswap" data-a="' + id + '">Bring</button>') + '</div>';
  }).join('') : '<p class="small muted">' + (cons ? 'No Consumables in the stash. The Apothecary sells potions.' : 'Nothing else in the stash yet. Beat bosses for loot.') + '</p>';
  return s + '</div></div>';
}
var GEAR = {      // what each region is balanced for (rulebook 9.1)
  0: 'Gear: starter kit', 1: 'Gear: starter kit',
  2: 'Gear: two Tier 2 actions each (Tier 1 drops)', 3: 'Gear: two Tier 3 actions each (Tier 2 drops)',
  4: 'Gear: Tier 4 kit + a defense · Health 30', 5: 'Gear: Tier 5 kit + a defense · Health 40',
  6: 'Gear: full Tier 5 kit; Capstones help'
};
var GEAR5 = {      // v5 (Rulebook 9.1): the 4 starting actions at the region's General Gear Tier; the fifth slot is for drops
  0: 'Gear: starter kit', 1: 'Gear: starter kit',
  2: 'Gear: starter kit + a Smith pip on each action',
  3: 'Gear: Tier 3 kit · Health 30 (Brawler\'s Pit)',
  4: 'Gear: Tier 3 kit + pips, 2 potions · Health 30',
  5: 'Gear: Tier 5 kit, 2 potions · Health 40',
  6: 'Gear: Tier 5 kit, 2 potions · Health 40'
};
var SHORT = { 'General Store': 'Gear for your classes and a Trinket, face up.', 'Smith': 'Add a color pip to an action you bring.', 'Specialty Shop': 'Class Specialties and any-class actions, face up.' };      // shorter notes on the town map (v5)
var PLACES = [      // the Town Hub map: each place opens its own menu
  ['General Store', 'GS', '#8a6a3a', (window.SIRK && window.SIRK.v5store) ? 'Three Class Gear cards for the classes in your party and one Trinket, face up: Tier 3 now and Tier 5 once Tier 5 opens. A bought card is replaced at once; Restock the whole store for 2 Gold.' : 'Trade in actions for a random action of a chosen Tier.'],
  (window.SIRK && window.SIRK.v5) ? ['Smith', 'Sm', '#a2482a', 'Upgrade an action you bring with a pip: its color bonus grows by 1, on the same part the bonus already adds to (damage, Armor, healing or movement), when it is paid with the color you choose. A bonus counts once per action, however many dice of that color pay for it. One upgrade per action; it costs the action\'s Gold value.'] : ["Fighter's Guild", 'FG', '#a2482a', '+1 Power for good.'],
  ["Mage's Guild", 'MG', '#3949ab', '+1 Intellect for good: one more die each round.'],
  (window.SIRK && window.SIRK.v5) ? null : ['Training Gym', 'TG', '#2f7a38', '+1 Speed for good.'],
  ["Brawler's Pit", 'BP', '#7a3a2a', '+10 Health for good.'],
  ['Apothecary', 'Ap', '#5a8a7a', 'Healing potions and Remedies you have found.'],
  ["Gambler's Den", 'GD', '#6a3f9a', 'Change die colors, gain a Wild die, cut dice, or buy one of the few special dice.'],
  (window.SIRK && window.SIRK.v5) ? ['Specialty Shop', 'SS', '#2a6a7a', 'Rows of three face-up cards: Class Specialties and actions any class can use, Tier 3 now and Tier 5 once Tier 5 opens. A bought card is replaced at once; Restock the whole shop for 2 Gold.'] : null
].filter(Boolean);
H.uitown = function (loc) { U.townLoc = loc || null; window.scrollTo(0, 0); };
// bottom menu bar (like Clash Royale's): Camp, Map, Town Hub
var ICON = {
  party: '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M3 27 L16 5 L29 27 Z" fill="#c9733a" stroke="#2a1608" stroke-width="2"/><path d="M16 5 L13 27 M16 5 L19 27" stroke="#2a1608" stroke-width="1.5"/><path d="M12 27 L16 17 L20 27 Z" fill="#2a1608"/></svg>',
  world: '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M3 7 L11 4 L21 8 L29 5 L29 25 L21 28 L11 24 L3 27 Z" fill="#e8d7a8" stroke="#2a1608" stroke-width="2"/><path d="M11 4 L11 24 M21 8 L21 28" stroke="#2a1608" stroke-width="1.5"/><circle cx="16" cy="15" r="2.5" fill="#c8372d"/></svg>',
  town: '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M4 14 L12 7 L20 14 Z" fill="#a2482a" stroke="#2a1608" stroke-width="2"/><rect x="6" y="14" width="12" height="13" fill="#e8d7a8" stroke="#2a1608" stroke-width="2"/><path d="M17 12 L23 6 L29 12 Z" fill="#3949ab" stroke="#2a1608" stroke-width="2"/><rect x="19" y="12" width="8" height="15" fill="#d9c79a" stroke="#2a1608" stroke-width="2"/><rect x="10" y="20" width="4" height="7" fill="#2a1608"/></svg>'
};
H.uigold = function (v) { if (U.mode !== 'test' || !A['gold_' + v]) return; X.stash().push('gold_' + v); X.save(); };      // Testing: a free Gold card
H.uinav = function (k) {
  if (k === 'party' && !campOpen()) { U.screen = 'world'; U.sheet = 'campl'; return; }
  if (k === 'town' && !townOpen()) { U.screen = 'world'; U.sheet = U.mode === 'camp' ? 'townl' : 'townt'; return; }
  H.uiscreen(k);
};
function navHtml() {
  var cur = U.screen === 'party' ? 'party' : U.screen === 'town' ? 'town' : 'world', camp = U.mode === 'camp';
  var tabs = [['party', camp ? 'Camp' : 'Party & kits', campOpen()], ['world', 'Map', true]].concat([['town', 'Town Hub', townOpen()]]);
  return '<nav class="nav">' + tabs.map(function (t) { return '<button class="navb' + (t[0] === cur ? ' on' : '') + (t[2] ? '' : ' lockd') + '" data-do="uinav" data-a="' + t[0] + '">' + ICON[t[0]] + (t[2] ? '' : '<span class="navlock">🔒</span>') + '<span>' + t[1] + '</span></button>'; }).join('') + '</nav>';
}
/* ---------- the Town Hub: every place drawn as its building along a street (2026-11-29) ---------- */
var BLD = {
  "General Store": '<path d="M10 44 L50 22 L90 44 Z" fill="#a2482a" stroke="#3a1608" stroke-width="2"/><rect x="16" y="44" width="68" height="44" fill="#e8d7a8" stroke="#3a2a10" stroke-width="2"/>' +
    '<path d="M12 46 H88 V58 Q83 64 78 58 Q73 64 68 58 Q63 64 58 58 Q53 64 48 58 Q43 64 38 58 Q33 64 28 58 Q23 64 18 58 Q15 62 12 58 Z" fill="#fff" stroke="#3a2a10" stroke-width="1.5"/><path d="M22 46 V60 M34 46 V60 M46 46 V60 M58 46 V60 M70 46 V60 M82 46 V60" stroke="#c8372d" stroke-width="5"/>' +
    '<rect x="24" y="66" width="22" height="16" fill="#8fc3e8" stroke="#3a2a10" stroke-width="1.5"/><rect x="56" y="64" width="18" height="24" fill="#6b4a2a" stroke="#3a2a10" stroke-width="1.5"/><circle cx="28" cy="78" r="3" fill="#e0a815"/><circle cx="36" cy="76" r="3" fill="#c8372d"/>',
  "Fighter's Guild": '<rect x="12" y="34" width="76" height="54" fill="#9a8f80" stroke="#2e2a24" stroke-width="2"/><path d="M12 34 v-8 h10 v8 M28 34 v-8 h10 v8 M44 34 v-8 h12 v8 M62 34 v-8 h10 v8 M78 34 v-8 h10 v8" fill="#9a8f80" stroke="#2e2a24" stroke-width="2"/>' +
    '<path d="M40 88 V64 Q50 52 60 64 V88 Z" fill="#3a2a1a" stroke="#1a120a" stroke-width="1.5"/><circle cx="50" cy="44" r="11" fill="#b3352a" stroke="#3a0e0a" stroke-width="1.5"/><path d="M43 37 L57 51 M57 37 L43 51" stroke="#e8e8ee" stroke-width="3"/><path d="M20 50 h10 M70 50 h10 M20 62 h10 M70 62 h10" stroke="#6a6258" stroke-width="2"/>',
  "Mage's Guild": '<rect x="34" y="34" width="32" height="54" fill="#3949ab" stroke="#121a4a" stroke-width="2"/><path d="M26 36 L50 -2 L74 36 Z" fill="#283593" stroke="#121a4a" stroke-width="2"/><path d="M47 10 L50 3 L53 10 L60 12 L53 14 L50 21 L47 14 L40 12 Z" fill="#ffd54a"/>' +
    '<rect x="44" y="44" width="12" height="14" rx="6" fill="#8fd3ff" stroke="#121a4a" stroke-width="1.5"/><path d="M42 88 V74 Q50 66 58 74 V88 Z" fill="#121a4a"/><rect x="14" y="58" width="22" height="30" fill="#5c6bc0" stroke="#121a4a" stroke-width="2"/><path d="M10 60 L25 44 L40 60 Z" fill="#283593" stroke="#121a4a" stroke-width="2"/><circle cx="76" cy="30" r="2" fill="#ffd54a"/><circle cx="84" cy="46" r="1.5" fill="#fff"/>',
  "Training Gym": '<rect x="18" y="52" width="64" height="36" fill="#c9a26a" stroke="#3a2410" stroke-width="2"/><path d="M4 54 Q20 50 26 38 H74 Q80 50 96 54 Z" fill="#8a2f22" stroke="#2a0e08" stroke-width="2"/><path d="M14 38 Q28 34 32 22 H68 Q72 34 86 38 Z" fill="#a2382a" stroke="#2a0e08" stroke-width="2"/>' +
    '<rect x="40" y="62" width="20" height="26" fill="#3a2410"/><path d="M26 58 V88 M74 58 V88" stroke="#6b3a1a" stroke-width="4"/><rect x="42" y="26" width="16" height="8" fill="#f3e6c4" stroke="#2a0e08" stroke-width="1"/><path d="M46 30 h8" stroke="#2a0e08" stroke-width="1.5"/>',
  "Brawler's Pit": '<ellipse cx="50" cy="70" rx="44" ry="20" fill="#7a5a3a" stroke="#2a1608" stroke-width="2"/><ellipse cx="50" cy="68" rx="34" ry="13" fill="#c9a26a" stroke="#5a3a1a" stroke-width="1.5"/>' +
    '<path d="M12 70 V44 M88 70 V44 M30 82 V56 M70 82 V56 M50 86 V60" stroke="#4a2e14" stroke-width="4"/><path d="M12 48 Q30 60 30 60 Q50 64 50 64 Q70 60 70 60 Q88 48 88 48" stroke="#c8372d" stroke-width="2.5" fill="none"/><path d="M12 56 Q30 68 30 68 Q50 72 50 72 Q70 68 70 68 Q88 56 88 56" stroke="#c8372d" stroke-width="2.5" fill="none"/>' +
    '<path d="M42 30 L58 30 L56 44 L44 44 Z" fill="#e0a815" stroke="#5a3a10" stroke-width="1.5"/><path d="M42 33 Q34 34 38 40 M58 33 Q66 34 62 40" stroke="#e0a815" stroke-width="2.5" fill="none"/><rect x="46" y="44" width="8" height="5" fill="#8a6a2a"/>',
  "Apothecary": '<path d="M12 46 L50 18 L88 46 Z" fill="#3f8a6a" stroke="#123a2a" stroke-width="2"/><rect x="20" y="46" width="60" height="42" fill="#efe4c8" stroke="#3a2a10" stroke-width="2"/><path d="M20 46 L80 88 M80 46 L20 88" stroke="#a88a5a" stroke-width="2" opacity=".5"/>' +
    '<rect x="44" y="62" width="14" height="26" fill="#6b4a2a" stroke="#3a2a10" stroke-width="1.5"/><path d="M70 30 V40" stroke="#3a2a10" stroke-width="2"/><path d="M64 40 h12 v4 l4 10 q0 8 -10 8 q-10 0 -10 -8 l4 -10 Z" fill="#e2574a" stroke="#3a0e0a" stroke-width="1.5"/><rect x="67" y="36" width="6" height="5" fill="#8a6a2a"/>' +
    '<circle cx="30" cy="62" r="6" fill="#8fc3e8" stroke="#3a2a10" stroke-width="1.5"/><path d="M76 84 q4 -10 8 0 M14 84 q4 -12 8 0" stroke="#3f8a3a" stroke-width="3" fill="none"/>',
  "Specialty Shop": '<rect x="14" y="40" width="72" height="48" fill="#d9c7a0" stroke="#3a2a10" stroke-width="2"/><path d="M8 42 L20 24 H80 L92 42 Z" fill="#2a6a7a" stroke="#0e2a30" stroke-width="2"/><path d="M20 24 L26 42 M34 24 L36 42 M50 24 V42 M66 24 L64 42 M80 24 L74 42" stroke="#e8d7a8" stroke-width="2.5"/>' +
    '<rect x="20" y="50" width="26" height="22" fill="#8fc3e8" stroke="#3a2a10" stroke-width="1.5"/><rect x="24" y="56" width="6" height="12" rx="1" fill="#e2574a" stroke="#3a0e0a" stroke-width="1" transform="rotate(-8 27 62)"/><rect x="33" y="55" width="7" height="13" rx="1" fill="#f3e6c4" stroke="#3a2a10" stroke-width="1" transform="rotate(6 36 61)"/>' +
    '<rect x="56" y="54" width="20" height="34" fill="#6b4a2a" stroke="#3a2a10" stroke-width="1.5"/><circle cx="72" cy="72" r="1.6" fill="#e0a815"/><path d="M40 10 h20 v10 h-20 Z" fill="#f3e6c4" stroke="#3a2a10" stroke-width="1.5"/><path d="M45 15 h10" stroke="#2a6a7a" stroke-width="2"/><path d="M44 20 L40 24 M56 20 L60 24" stroke="#3a2a10" stroke-width="1.5"/>',
  "Gambler's Den": '<path d="M4 88 Q2 40 30 22 Q50 10 70 22 Q98 40 96 88 Z" fill="#5a4a6a" stroke="#1e1428" stroke-width="2"/><path d="M28 88 Q26 54 50 48 Q74 54 72 88 Z" fill="#1a0f26"/>' +
    '<path d="M30 30 L36 20 L42 30 L36 36 Z" fill="#b48ef0" stroke="#3e2d70" stroke-width="1"/><path d="M66 34 L72 26 L78 36 L72 40 Z" fill="#8fd3ff" stroke="#2d4a70" stroke-width="1"/><path d="M14 60 L19 52 L24 62 Z" fill="#ff9fc0" stroke="#6a2040" stroke-width="1"/>' +
    '<circle cx="44" cy="66" r="4" fill="#ffd54a"/><circle cx="56" cy="72" r="3" fill="#ffd54a"/><rect x="45" y="76" width="10" height="10" rx="2" fill="#fff" stroke="#1a0f26" stroke-width="1" transform="rotate(14 50 81)"/><circle cx="50" cy="81" r="1.3" fill="#1a0f26"/>' +
    '<path class="twk" d="M84 18 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2 Z" fill="#ffe27a"/><path class="twk t2" d="M14 30 l1.5 4 4 1.5 -4 1.5 -1.5 4 -1.5 -4 -4 -1.5 4 -1.5 Z" fill="#fff"/><path class="twk t3" d="M60 8 l1.2 3 3 1.2 -3 1.2 -1.2 3 -1.2 -3 -3 -1.2 3 -1.2 Z" fill="#b48ef0"/>'
};
if (typeof BLD !== 'undefined') BLD.Smith = BLD["Fighter's Guild"];
function bldSvg(name) { return '<svg class="bld" viewBox="0 0 100 96" aria-hidden="true"><ellipse cx="50" cy="90" rx="44" ry="6" fill="#0004"/>' + (BLD[name] || '') + '</svg>'; }
function townMapHtml() {      // a winding street with the places along it, two by two
  var s = '<div class="townmap"><svg class="street" viewBox="0 0 390 760" preserveAspectRatio="none" aria-hidden="true"><path d="M195 0 C330 110 60 220 195 330 C330 440 60 550 195 660 L195 760" stroke="#0003" stroke-width="64" fill="none" transform="translate(0,4)"/><path d="M195 0 C330 110 60 220 195 330 C330 440 60 550 195 660 L195 760" stroke="#b9a37a" stroke-width="58" fill="none"/><path d="M195 0 C330 110 60 220 195 330 C330 440 60 550 195 660 L195 760" stroke="#cdb98e" stroke-width="44" fill="none" stroke-dasharray="10 6"/></svg>';
  var spots = [[24, 2], [74, 9], [26, 28], [74, 35], [24, 54], [74, 61], [50, 77]];
  PLACES.forEach(function (p, i) {
    var lk = p[0] === "Gambler's Den" && X.denLocked() ? 'denl' : p[0] === 'Specialty Shop' && X.shopLocked && X.shopLocked() ? 'shopl' : p[0] === 'General Store' && X.storeLocked && X.storeLocked() ? 'storel' : '', locked = !!lk, sp = spots[i] || [50, 90];
    s += '<button class="tbld' + (locked ? ' lockd' : '') + '" style="left:' + sp[0] + '%;top:' + sp[1] + '%" data-do="' + (locked ? 'uisheet' : 'uitown') + '" data-a="' + (locked ? lk : esc(p[0])) + '">' + bldSvg(p[0]) + (locked ? '<span class="tlock">🔒</span>' : '') + '<span class="tsign">' + esc(p[0]) + '</span><span class="tnote">' + esc((X.V5 && SHORT[p[0]]) || p[3]) + '</span></button>';
  });
  return s + '</div>';
}

function townScreen() {
  var head = bar('Town Hub', U.townLoc ? esc(U.townLoc) : 'Pick a place to visit.', (U.townLoc ? '<button class="mini" data-do="uitown">Back to the town</button>' : ''));
  if (U.mode === 'test' && S.v5goldCard) head += '<div class="panel" id="testgold"><b>Test tools: add Gold cards</b><p class="small muted">Free, so you can try any purchase. Every place is open here. The party holds ' + X.stash().reduce(function (t, id) { return t + (A[id] && A[id].type === 'Gold' ? A[id].gv : 0); }, 0) + ' Gold in cards.</p><div class="row">' + Object.keys(S.v5goldCard).map(function (t) { var v = S.v5goldCard[t]; return '<button class="mini" data-do="uigold" data-a="' + v + '">+' + v + '</button>'; }).join('') + '</div></div>';
  if (U.townLoc) {
    var pl = PLACES.filter(function (p) { return p[0] === U.townLoc; })[0];
    return head + '<div class="panel"><div class="row" style="flex-wrap:nowrap"><span style="width:76px;flex:none">' + bldSvg(U.townLoc) + '</span><p class="small">' + esc(pl ? pl[3] : '') + '</p></div>' + X.townHtml(U.townLoc).replace('<div class="panel">', '<div>').replace('<h2>Town Hub</h2>', '').replace(/ The Gambler's Den opens once you beat a Tier \d+ boss\./, '') + '</div>';
  }
  var s = head + townMapHtml() + '<p class="small muted" style="padding:0 12px;color:#cdbd97">There is no Gold counter: actions are traded in, and their Gold values pay the price. No change is given.</p>';
  if (U.sheet === 'denl') s += '<div class="veil" data-do="uisheet"><div class="sheet"><h2>Gambler\'s Den is closed</h2><p>The Den opens once Tier 4 is open: beat any Tier ' + S.denTier + ' boss.</p><button data-do="uisheet">OK</button></div></div>';
  if (U.sheet === 'storel') s += '<div class="veil" data-do="uisheet"><div class="sheet"><h2>The General Store is closed</h2><p>It opens once Tier 3 is open: beat any Tier 2 boss. Its Tier 5 cards arrive with Tier 5.</p><button data-do="uisheet">OK</button></div></div>';
  if (U.sheet === 'shopl') s += '<div class="veil" data-do="uisheet"><div class="sheet"><h2>The Specialty Shop is closed</h2><p>It opens once Tier 3 is open: beat any Tier 2 boss. Its Tier 5 rows open with Tier 5.</p><button data-do="uisheet">OK</button></div></div>';
  return s;
}
function setupHtml() {
  var c = C(), s = bar('Choose your heroes', 'Up to 4 heroes. Everyone plays from this phone.', '<button class="mini" data-do="uiscreen" data-a="title">Title</button>');
  c.party.forEach(function (pc, i) {
    var stt = X.stats(pc);
    s += '<div class="panel setuphero"><div class="row" style="align-items:flex-start;flex-wrap:nowrap">' + classArt(pc.cls, { bg: true, w: 84 }) + '<div><h3>Hero ' + (i + 1) + '</h3>' + heroFields(pc, i, c) + '</div></div>' + '<div class="role">' + esc(roleTxt(pc.cls)) + '</div><div class="small muted">Starts with: ' + pc.load.map(function (id) { return esc(A[id].n); }).join(', ') + '.</div>' +
      '<div class="small muted">' + (X.V5 ? 'Class Passive: ' : 'Background: ') + esc(S.backgrounds[pc.bg].passive) + '</div></div>';
  });
  if (c.party.length < 4) s += '<div class="row" style="padding:0 10px"><button data-do="addchar">Add a hero</button></div>';
  return s + '<div class="dock"><div><button class="primary" data-do="uibegin">Begin the adventure</button></div></div>';
}
function lootHtml() {
  var L = st().LOOT, c = C(), s = bar('Victory!', 'Loot from the ' + esc(L.boss.n) + '. It all goes into the party\'s shared stash: equip it in the Camp.', '');
  c.party.forEach(function (pc, i) {
    var items = [L.drops[i], L.extra && L.extra[i], L.cons && L.cons[i]].filter(Boolean);
    s += '<div class="panel"><h3>' + esc(pc.name) + ' finds</h3>' + items.map(function (id) { var a = A[id]; return '<div class="act"><div class="row"><b>' + esc(a.n) + '</b><span class="tag cost">' + X.costTxt(a) + '</span><span class="tag">' + a.type + ' · ' + X.tierTxt(a) + '</span>' + (a.cls === 'boss' || a.cap ? pill('warn', a.cap ? 'Capstone' : 'Boss drop') : '') + '</div><div class="t">' + esc(a.t) + '</div></div>'; }).join('') + '</div>';
  });
  return s + '<div class="dock"><div><button class="primary" data-do="uiback">Back to the map</button></div></div>';
}

/* ---------- fight: board ---------- */
function proj(h) { var p = X.px(h); return [p[0], p[1] * K]; }
function hexPts(c, dy) { var out = []; for (var i = 0; i < 6; i++) { var a = Math.PI / 180 * (60 * i - 30); out.push((c[0] + (SZ - 0.6) * Math.cos(a)).toFixed(1) + ',' + (c[1] + dy + (SZ - 0.6) * Math.sin(a) * K).toFixed(1)); } return out.join(' '); }
function okHexes(F) {
  var m = F.mode, ok = {};
  if (F.place.length) X.HEXES.forEach(function (h) { if (X.placeOk(F.place[0], h)) ok[X.key(h)] = 1; });
  else if (m && (m.k === 'move' || m.k === 'free')) { var r = X.reach(m.ci, m); for (var k in r) ok[k] = 1; }
  else if (F.phase === 'reveal' && F.round === 0) X.HEXES.forEach(function (h) { var d = X.dist(h, [0, 0]); if ((F.boss.def.startNear ? d >= 1 && d <= F.boss.def.startNear : d === X.R) && !X.occupied(h, F.sel.ci)) ok[X.key(h)] = 1; });
  return ok;
}
var GROUND = {      // each Tier's arena floor: tile top, rim, side, the stage behind it, and a texture drawn over plain tiles (2026-11-30)
  0: { top: '#86c45c', rim: '#74b04c', side: '#4a7a2c', bg: ['#3d5a34', '#16201a'], pat: '<pattern id="gt" width="14" height="10" patternUnits="userSpaceOnUse"><path d="M2 8 l1 -4 M4 8 l-1 -3 M9 4 l1 -3 M11 4 l-1 -2" stroke="#4f8f34" stroke-width="1.1"/><circle cx="7" cy="8" r=".9" fill="#c9e88a"/></pattern>' },
  1: { top: '#d8b664', rim: '#c9a352', side: '#8a6a2a', bg: ['#5a4a2a', '#1e1810'], pat: '<pattern id="gt" width="16" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(-18)"><path d="M0 3.5 H16" stroke="#b08a3c" stroke-width="1.6"/><circle cx="5" cy="1.2" r=".9" fill="#6f9a3a"/><circle cx="13" cy="1.2" r=".9" fill="#6f9a3a"/></pattern>' },
  2: { top: '#9aae8c', rim: '#89a07c', side: '#4c6550', bg: ['#34463e', '#141a18'], pat: '<pattern id="gt" width="18" height="13" patternUnits="userSpaceOnUse"><path d="M3 10 l2 -4 l2 4 M12 5 l1.5 -3 l1.5 3" stroke="#5f7a58" stroke-width="1.1" fill="none"/><circle cx="10" cy="11" r="1.2" fill="#7d7d74"/></pattern>' },
  3: { top: '#7c4c3a', rim: '#6c3f30', side: '#2e1610', bg: ['#4a1e14', '#120806'], pat: '<pattern id="gt" width="26" height="18" patternUnits="userSpaceOnUse"><path d="M1 4 L8 7 L12 3 L19 9 L25 6 M6 16 L11 12 L17 15" stroke="#2e140c" stroke-width="1.4" fill="none"/><path d="M8 7 L12 3 M11 12 L17 15" stroke="#ff7a2a" stroke-width=".9" opacity=".7"/></pattern>' },
  4: { top: '#a3a4ad', rim: '#93949e', side: '#4c4c56', bg: ['#3a3a44', '#141418'], pat: '<pattern id="gt" width="22" height="14" patternUnits="userSpaceOnUse"><path d="M0 0.5 H22 M11 0 V14" stroke="#7c7d88" stroke-width="1"/><circle cx="3" cy="3.5" r="1" fill="#d6d7de"/><circle cx="19" cy="3.5" r="1" fill="#d6d7de"/><circle cx="14" cy="10" r="1" fill="#d6d7de"/></pattern>' },
  5: { top: '#e3ecf5', rim: '#d0dceb', side: '#7f97b2', bg: ['#4a5a78', '#161c28'], pat: '<pattern id="gt" width="18" height="13" patternUnits="userSpaceOnUse"><circle cx="4" cy="4" r="1" fill="#a9bfd8"/><circle cx="13" cy="9" r="1.2" fill="#ffffff"/><path d="M12 2 h3 M13.5 .5 v3" stroke="#bcd0e6" stroke-width=".8"/></pattern>' },
  6: { top: '#5f4386', rim: '#523a76', side: '#22113a', bg: ['#3a2460', '#0e0618'], pat: '<pattern id="gt" width="24" height="16" patternUnits="userSpaceOnUse"><path d="M5 3 l3 5 l-6 0 Z" stroke="#9a7ad0" stroke-width=".9" fill="none"/><circle cx="17" cy="11" r="1.1" fill="#ffd54a" opacity=".8"/><circle cx="20" cy="4" r=".8" fill="#e6d8ff"/></pattern>' }
};
function ground(F) { var t = F.boss.def.tier; return GROUND[t] || GROUND[t >= 6 ? 6 : 0]; }
function tileColor(F, h, k, beam) {
  var bd = F.boss.def;
  if (F.marks && F.marks.hex[k]) return ['#e0644f', '#8e3427'];
  if (F.lmarks && F.lmarks.hex[k]) return ['#eb9a86', '#94503f'];
  if (F.safe && F.safe.hex[k]) return ['#86c97a', '#4b7d42'];
  if (F.fire && F.fire[k]) return ['#f08a3a', '#9a4c17'];
  if (X.isPillar(h)) return ['#a58fd8', '#5e4b8f'];
  if (bd.lava && X.isLava(h)) return ['#f2763a', '#8a2f12'];
  if (bd.tide && X.isRaft(h)) return ['#b58a56', '#6a4a26'];
  if ((bd.tide || F.back || bd.shore) && X.isWater(h)) return ['#6fa6dd', '#2f5c8c'];
  if (bd.coves && X.dist(h, [0, 0]) === X.R - 1 && X.DIRS.some(function (d) { return d[0] * (X.R - 1) === h[0] && d[1] * (X.R - 1) === h[1]; })) return ['#e6cf96', '#9a7c42'];
  if (beam[k]) return ['#c7a6f0', '#6c4a9a'];
  if (F.wind != null && X.dist(X.add(h, X.WIND[F.wind]), F.boss.pos) > X.dist(h, F.boss.pos) && !X.same(h, F.boss.pos)) return ['#dbe9c4', '#7a8a62', 'gw'];
  var g = ground(F);
  return [X.dist(h, [0, 0]) === X.R ? g.rim : g.top, g.side, 'gt'];      // plain floor: the Tier's ground and its texture
}
function pickHex(F) {      // the previewed move, while its move is still the one open
  if (!U.pick || !F.mode || F.mode !== U.pickM || !okHexes(F)[U.pick]) { U.pick = null; return null; }
  return X.unkey(U.pick);
}
function tilesSvg(F) {
  var ok = okHexes(F), bd = F.boss.def, beam = {}, s = '';
  if (bd.beams) F.adds.forEach(function (a) { if (a.crystal) X.hexLine(a.pos, F.boss.pos).slice(0, -1).forEach(function (h) { beam[X.key(h)] = 1; }); });
  var hs = X.HEXES.slice().sort(function (a, b) { return proj(a)[1] - proj(b)[1]; });
  s += '<defs>' + ground(F).pat + '<pattern id="gw" width="22" height="9" patternUnits="userSpaceOnUse"><path d="M1 3 q5 -3 10 0 M10 7 q5 -3 10 0" stroke="#ffffff" stroke-width="1.1" fill="none" opacity=".8"/></pattern></defs>';
  hs.forEach(function (h) { var c = proj(h), col = tileColor(F, h, X.key(h), beam); s += '<polygon points="' + hexPts(c, DEPTH) + '" fill="' + col[1] + '" stroke="#1b1610" stroke-width="1"/>'; s += '<polygon points="' + hexPts(c, 0) + '" fill="' + col[0] + '" stroke="#3a2f1e" stroke-width="1" data-do="hex" data-a="' + X.key(h) + '"' + (ok[X.key(h)] ? ' data-ok="1"' : '') + '/>';  if (col[2]) s += '<polygon points="' + hexPts(c, 0) + '" fill="url(#' + col[2] + ')" pointer-events="none"/>';});
  if (bd.facing && F.boss.face != null) hs.forEach(function (h) { var z = X.zone(h, F.boss.pos, F.boss.face); if (z === 'front' || z === 'rear') s += '<polygon points="' + hexPts(proj(h), 0) + '" fill="' + (z === 'front' ? '#d62f1f' : '#2f9a3a') + '" opacity=".14" pointer-events="none"/>'; });
  hs.forEach(function (h) { if (ok[X.key(h)]) { var c = proj(h); s += '<polygon points="' + hexPts(c, 0) + '" fill="#ffe27a" opacity=".35" stroke="#ffd54a" stroke-width="2.2" pointer-events="none"/>'; } });
  var pk = pickHex(F);
  if (pk) { var m = F.mode, from = proj(m.boss ? F.boss.pos : F.chars[m.ci].pos), to = proj(pk);
    s += '<line x1="' + from[0] + '" y1="' + from[1] + '" x2="' + to[0] + '" y2="' + to[1] + '" stroke="#fff3c4" stroke-width="2.2" stroke-dasharray="4 3" pointer-events="none"/>';
    s += '<polygon class="pickhex" points="' + hexPts(to, 0) + '" fill="#fff3c4" opacity=".7" stroke="#ffffff" stroke-width="3" pointer-events="none"/>'; }
  return s;
}
function rangeOf(a) {      // [min, max] hexes for an action's Range, or null
  if (!a) return null;
  if (a.rg) return a.rg;
  if (a.fx && a.fx.hrg) return [0, a.fx.hrg];
  if (a.fx && a.fx.aoe) return [1, a.fx.aoe];
  return null;
}
function rangeInfo(F) {      // while an action's bubble is open: the hexes it reaches from the chosen hero
  var a = U.tip && A[U.tip], rg = rangeOf(a), c = F.chars[F.sel.ci];
  if (!rg || !c || !c.pos || c.hp <= 0 || !F.boss.pos) return null;
  var d = X.dist(c.pos, F.boss.pos);
  return { rg: rg, c: c, d: d, ok: d >= rg[0] && d <= rg[1] };
}
function rangeSvg(F) {
  var ri = rangeInfo(F); if (!ri) return '';
  var s = '';
  X.HEXES.forEach(function (h) { var d = X.dist(ri.c.pos, h); if (d >= Math.max(1, ri.rg[0]) && d <= ri.rg[1]) s += '<polygon points="' + hexPts(proj(h), 0) + '" fill="#3fb6ff" opacity=".32" stroke="#bfe8ff" stroke-width="1.4" pointer-events="none"/>'; });
  s += '<polygon points="' + hexPts(proj(ri.c.pos), 0) + '" fill="none" stroke="#ffffff" stroke-width="2.4" pointer-events="none"/>';
  var bp = proj(F.boss.pos);
  s += '<polygon points="' + hexPts(bp, 0) + '" fill="none" stroke="' + (ri.ok ? '#3ddc6a' : '#ff4a3a') + '" stroke-width="3.2" stroke-dasharray="' + (ri.ok ? '0' : '5 3') + '" pointer-events="none"/>';
  return s;
}
function rangeTopSvg(F) {      // drawn over the tokens: says at the boss whether it can be hit
  var ri = rangeInfo(F); if (!ri) return '';
  var b = proj(F.boss.pos), t = ri.ok ? 'IN RANGE' : 'OUT OF RANGE', w = t.length * 5.4 + 10;
  return '<g transform="translate(' + b[0] + ',' + (b[1] + 14) + ')" pointer-events="none"><rect x="' + (-w / 2) + '" y="-7" width="' + w + '" height="13" rx="6" fill="' + (ri.ok ? '#1d8a3e' : '#b3261e') + '" stroke="#fff" stroke-width="1.2"/><text y="3" text-anchor="middle" font-size="8" font-weight="700" fill="#fff">' + t + '</text></g>';
}
function rangeLine(F) {
  var ri = rangeInfo(F); if (!ri) return '';
  var need = ri.rg[1] === 1 ? 'to be next to it' : ri.rg[0] <= 1 ? 'to be ' + ri.rg[1] + ' or closer' : ri.rg[0] === ri.rg[1] ? 'to be exactly ' + ri.rg[0] + ' away' : 'to be ' + ri.rg[0] + '-' + ri.rg[1] + ' away';
  return '<div class="small rline"><i class="rsw"></i>Blue hexes are in Range of ' + esc(ri.c.name) + '. ' + esc(F.boss.def.n) + ' is ' + ri.d + ' away: ' + (ri.ok ? '<b style="color:#1d8a3e">in Range</b>' : '<b style="color:#c0392b">out of Range</b> (needs ' + need + ')') + '.</div>';
}
function pickSvg(F) {      // drawn over the tokens, so the chosen hex shows even behind a hero
  var pk = pickHex(F); if (!pk) return '';
  var c = proj(pk);
  return '<g transform="translate(' + c[0] + ',' + c[1] + ')" pointer-events="none"><polygon points="' + hexPts([0, 0], 0) + '" fill="none" stroke="#ffffff" stroke-width="2.5" stroke-dasharray="5 3"/>' +
    '<path class="pin" d="M0 -3 L-6 -14 A7 7 0 1 1 6 -14 Z" fill="#ffd54a" stroke="#3a2f1e" stroke-width="1.5"/><circle cx="0" cy="-17" r="2.6" fill="#3a2f1e"/></g>';
}
function marksSvg(F) {
  var s = '';
  if (F.tgthex) { var tq = proj(F.tgthex);      // v5 target-hex token: a crosshair where the boss will land
    s += '<g pointer-events="none"><ellipse cx="' + tq[0] + '" cy="' + tq[1] + '" rx="15" ry="9" fill="rgba(224,48,42,.22)" stroke="#e0302a" stroke-width="2.5"/><ellipse cx="' + tq[0] + '" cy="' + tq[1] + '" rx="7" ry="4.2" fill="none" stroke="#e0302a" stroke-width="2"/>' +
      '<path d="M' + (tq[0] - 19) + ' ' + tq[1] + ' H' + (tq[0] - 9) + ' M' + (tq[0] + 9) + ' ' + tq[1] + ' H' + (tq[0] + 19) + ' M' + tq[0] + ' ' + (tq[1] - 12) + ' V' + (tq[1] - 6) + ' M' + tq[0] + ' ' + (tq[1] + 6) + ' V' + (tq[1] + 12) + '" stroke="#e0302a" stroke-width="2.2"/>' +
      '<text x="' + tq[0] + '" y="' + (tq[1] + 21) + '" text-anchor="middle" font-size="7.5" font-weight="700" fill="#ffd7cf" stroke="#3a0a08" stroke-width="2" paint-order="stroke">LANDS HERE</text></g>'; }
  F.soaks.forEach(function (t) { var p = proj(t.hex); s += '<ellipse cx="' + p[0] + '" cy="' + p[1] + '" rx="15" ry="9" fill="rgba(60,110,220,.35)" stroke="#2f5bd0" stroke-width="2.5" pointer-events="none"/><text x="' + p[0] + '" y="' + (p[1] - 10) + '" text-anchor="middle" font-size="8" font-weight="700" fill="#1d3f9a" pointer-events="none">' + (t.beam ? 'BEAM' : 'SOAK') + '</text>'; });
  (F.meteors || []).forEach(function (mt) { var p = proj(mt.hex); s += '<ellipse cx="' + p[0] + '" cy="' + p[1] + '" rx="15" ry="9" fill="rgba(200,40,30,.25)" stroke="#c0392b" stroke-width="2.5" stroke-dasharray="' + (mt.due === F.round ? '2 2' : '5 3') + '" pointer-events="none"/><text x="' + p[0] + '" y="' + (p[1] + 15) + '" text-anchor="middle" font-size="7.5" font-weight="700" fill="#ffd7cf" pointer-events="none">' + (mt.due === F.round ? 'LANDS NOW' : 'NEXT ROUND') + '</text>'; });
  if (F.breach) { var bp = proj(F.breach.hex); s += '<ellipse cx="' + bp[0] + '" cy="' + bp[1] + '" rx="17" ry="10" fill="none" stroke="#1f4f8f" stroke-width="3" stroke-dasharray="4 3" pointer-events="none"/>'; }
  (F.rocks || []).forEach(function (p) { var c = proj(p), x = c[0], y = c[1]; s += '<g pointer-events="none"><ellipse cx="' + x + '" cy="' + (y + 2) + '" rx="15" ry="6" fill="rgba(0,0,0,.4)"/><path d="M' + (x - 15) + ' ' + (y + 2) + ' L' + (x - 13) + ' ' + (y - 13) + ' L' + (x - 4) + ' ' + (y - 23) + ' L' + (x + 8) + ' ' + (y - 19) + ' L' + (x + 15) + ' ' + (y - 5) + ' L' + (x + 11) + ' ' + (y + 4) + ' Z" fill="#8d8272" stroke="#2f271d" stroke-width="1.6"/><path d="M' + (x - 4) + ' ' + (y - 23) + ' L' + (x - 1) + ' ' + (y - 9) + ' L' + (x + 15) + ' ' + (y - 5) + '" fill="none" stroke="#5a5040" stroke-width="1.3"/></g>'; });
  (F.boulders || []).forEach(function (b) { var c = proj(b.pos); s += '<ellipse cx="' + c[0] + '" cy="' + (c[1] - 6) + '" rx="12" ry="10" fill="#8a7a63" stroke="#3a3024" stroke-width="2" pointer-events="none"/>'; });
  return s;
}
var NEXTUID = 1;
function uid(o) { if (!o._u) Object.defineProperty(o, '_u', { value: NEXTUID++, enumerable: false }); return o._u; }
function charArt(c, i, sel, dmg, targeted, left) {
  var col = CC[c.cls] || '#777', s = '<ellipse cx="0" cy="1" rx="11" ry="4.5" fill="rgba(0,0,0,.4)"/>';
  if (sel) s += '<ellipse cx="0" cy="1" rx="15" ry="6.5" fill="none" stroke="#ffd54a" stroke-width="2.5"/>';
  s += '<path d="M-9 1 L-6 -15 Q0 -19 6 -15 L9 1 Z" fill="' + col + '" stroke="#120e0a" stroke-width="1.3"/>';
  s += '<circle cx="0" cy="-21" r="6" fill="#f0cfa2" stroke="#120e0a" stroke-width="1.3"/>';
  if (c.cls === 'Warrior') s += '<path d="M-6.5 -22 Q0 -31 6.5 -22 Z" fill="#9aa3ad" stroke="#120e0a" stroke-width="1"/>';
  else if (c.cls === 'Mage') s += '<path d="M-7 -24 L0 -38 L7 -24 Z" fill="#3949ab" stroke="#120e0a" stroke-width="1"/>';
  else if (c.cls === 'Cleric') s += '<ellipse cx="0" cy="-29" rx="6" ry="2" fill="none" stroke="#f2cf6a" stroke-width="1.8"/>';
  else if (c.cls === 'Barbarian') s += '<path d="M-6 -24 L-10 -31 L-4 -26 M6 -24 L10 -31 L4 -26" stroke="#f2e3b8" stroke-width="2" fill="none"/>';
  else if (c.cls === 'Archer') s += '<path d="M-6.5 -21 Q0 -32 6.5 -21 L4 -24 Q0 -27 -4 -24 Z" fill="#2f7a38" stroke="#120e0a" stroke-width="1"/>';
  else if (c.cls === 'Rogue') s += '<path d="M-6.5 -20 Q0 -33 6.5 -20 L3 -23 L-3 -23 Z" fill="#2a2d38" stroke="#120e0a" stroke-width="1"/>';
  s += '<text x="0" y="-5" text-anchor="middle" font-size="9" font-weight="700" fill="' + (c.cls === 'Cleric' ? '#2a2116' : '#fff') + '">' + (i + 1) + '</text>';
  if (targeted) s += '<path d="M-6 -58 L6 -58 L0 -50 Z" fill="#e0302a" stroke="#000" stroke-width="1"><animate attributeName="opacity" values="1;.35;1" dur="1.2s" repeatCount="indefinite"/></path>';
  if (dmg > 0) { var ko = dmg >= c.hp, lbl = ko ? '−' + dmg + ' KO' : '−' + dmg, bw = lbl.length * 5.6 + 6;
    var bx = left ? -8 - bw : 8; s += '<rect x="' + bx + '" y="-38" width="' + bw + '" height="12" rx="6" fill="' + (ko ? '#1a0000' : '#c62828') + '" stroke="#fff" stroke-width="1"/><text x="' + (bx + bw / 2) + '" y="-29.3" text-anchor="middle" font-size="8.5" font-weight="700" fill="#fff">' + lbl + '</text>'; }
  var w = 20, f = Math.max(0, c.hp) / c.max;
  s += '<rect x="-10" y="-46" width="' + w + '" height="3.5" fill="#000"/><rect x="-10" y="-46" width="' + (w * f).toFixed(1) + '" height="3.5" fill="' + (f > 0.5 ? '#4cc35d' : f > 0.25 ? '#e0b030' : '#e0503a') + '"/>';
  return s;
}
function bossArt(b, F, twin) {
  var col = b.def.color || '#555', ini = initials(b.def.n), s = '';
  if (b.def.facing && b.face != null) { var d = proj(X.DIRS[b.face]), l = Math.sqrt(d[0] * d[0] + d[1] * d[1]), ux = d[0] / l, uy = d[1] / l, tx = ux * 30, ty = uy * 30;
    s += '<polygon points="' + (ux * 16 - uy * 7).toFixed(1) + ',' + (uy * 16 + ux * 4).toFixed(1) + ' ' + tx.toFixed(1) + ',' + ty.toFixed(1) + ' ' + (ux * 16 + uy * 7).toFixed(1) + ',' + (uy * 16 - ux * 4).toFixed(1) + '" fill="#ffd54a" stroke="#000" stroke-width="1.2" opacity="' + (twin ? 0.6 : 1) + '"/>'; }
  s += '<ellipse cx="0" cy="1" rx="17" ry="7" fill="rgba(0,0,0,.45)"/>';
  if (!twin && (F.adds.length || F.twin) && F.sel.en == null) s += '<ellipse cx="0" cy="1" rx="20" ry="8.5" fill="none" stroke="#ffd54a" stroke-width="2.5"/>';
  s += '<path d="M-15 1 L-12 -24 Q0 -34 12 -24 L15 1 Z" fill="' + col + '" stroke="#0d0a08" stroke-width="1.6"/>';
  s += '<path d="M-10 -27 L-15 -40 L-4 -31 M10 -27 L15 -40 L4 -31" stroke="#f2e3b8" stroke-width="2.4" fill="none"/>';
  s += '<circle cx="-4.5" cy="-18" r="2" fill="#ffe27a"/><circle cx="4.5" cy="-18" r="2" fill="#ffe27a"/>';
  s += '<text x="0" y="-5" text-anchor="middle" font-size="10" font-weight="700" fill="#fff">' + esc(ini) + '</text>';
  var sts = Object.keys(b.status || {}).map(function (k) { return (S.statusText[k] || k).split(':')[0].split(' ')[0].toUpperCase(); });
  if (sts.length) { var tw = sts.join(' ').length * 5.4 + 8; s += '<rect x="' + (-tw / 2) + '" y="-56" width="' + tw + '" height="11" rx="5.5" fill="#7a1f6a" stroke="#fff" stroke-width="1"/><text x="0" y="-47.7" text-anchor="middle" font-size="8" font-weight="700" fill="#fff">' + esc(sts.join(' ')) + '</text>'; }
  if (F.boss.def.lava == null && F.submerged && !twin) s = '<ellipse cx="0" cy="0" rx="18" ry="7" fill="#1f4f8f" opacity=".7"/>';
  return s;
}
function addArt(a, F, sel) {
  var s = '<ellipse cx="0" cy="1" rx="10" ry="4" fill="rgba(0,0,0,.4)"/>' + (sel ? '<ellipse cx="0" cy="1" rx="14" ry="6" fill="none" stroke="#ffd54a" stroke-width="2.5"/>' : '');
  if (a.crystal) s += '<path d="M0 -26 L8 -10 L0 1 L-8 -10 Z" fill="#b48ef0" stroke="#3e2d70" stroke-width="1.5"/>';
  else if (a.rock) s += '<path d="M-10 0 L-9 -10 L-2 -15 L7 -12 L10 -3 L6 1 Z" fill="#7d6f5c" stroke="#2f271d" stroke-width="1.5"/>';
  else if (a.sentry) s += '<path d="M-8 1 L-6 -24 L0 -30 L6 -24 L8 1 Z" fill="#2f9a9a" stroke="#0e3434" stroke-width="1.5"/><circle cx="0" cy="-20" r="3" fill="#ffe27a"/>';
  else if (a.drum) s += '<ellipse cx="0" cy="-14" rx="9" ry="4" fill="#c9a15a" stroke="#3a2a10" stroke-width="1.3"/><path d="M-9 -14 L-9 -2 Q0 3 9 -2 L9 -14" fill="#8a5a2b" stroke="#3a2a10" stroke-width="1.3"/>';
  else if (a.bomb) s += '<circle cx="0" cy="-8" r="8" fill="#222" stroke="#000" stroke-width="1.3"/><path d="M4 -15 Q8 -20 11 -18" stroke="#f08a3a" stroke-width="2" fill="none"/>';
  else if (a.tentacle) s += '<path d="M-4 1 Q-10 -10 -2 -16 Q6 -22 0 -30" stroke="#2f8a8a" stroke-width="6" fill="none" stroke-linecap="round"/>';
  else s += '<path d="M-10 0 Q-11 -12 0 -13 Q11 -12 10 0 Z" fill="#7a4a2a" stroke="#2a1608" stroke-width="1.3"/>';
  s += '<text x="0" y="-' + (a.crystal || a.sentry || a.tentacle ? 33 : 19) + '" text-anchor="middle" font-size="9" font-weight="700" fill="#fff" stroke="#000" stroke-width="2.5" paint-order="stroke">' + (a.bomb ? a.fuse : a.hp) + '</text>';
  return s;
}
function bkey(b) { return 'b-' + (b.def.n || 'boss').replace(/\W/g, ''); }      // a boss token keeps its key when the twins trade roles, so tapping the other twin doesn't make them glide past each other
function syncTokens(F) {
  var layer = document.getElementById('toks'); if (!layer) return;
  layer.style.pointerEvents = hexPicking(F) ? 'none' : ''; layer.style.opacity = hexPicking(F) ? '.6' : '';      // a hero standing in front can't steal a tap meant for the hex behind it
  var want = [];
  F.adds.forEach(function (a, i) { want.push({ k: 'a' + uid(a), pos: a.pos, art: addArt(a, F, F.sel.en === i), d: 'selen', a: String(i) }); });
  if (F.twin && F.twin.hp > 0) want.push({ k: bkey(F.twin), pos: F.twin.pos, art: bossArt(F.twin, F, true), d: 'seltwin', a: '1' });
  want.push({ k: bkey(F.boss), pos: F.boss.pos, art: bossArt(F.boss, F, false), d: 'selen', a: '-1' });
  F.chars.forEach(function (c, i) { var pv = U.pv; want.push({ k: 'c' + i, pos: c.pos, art: charArt(c, i, i === F.sel.ci && c.hp > 0, pv && c.hp > 0 ? Math.round(pv.per[i]) : 0, pv && pv.ti === i, proj(c.pos)[0] > 110), d: 'selchar', a: String(i), dead: c.hp <= 0 }); });
  if (F.orb) { var op = X.orbPos(); want.push({ k: 'orb', pos: op, lift: F.orb.holder != null ? 52 : 6, art: '<circle cx="0" cy="-8" r="6.5" fill="#f2c94c" stroke="#7a5a10" stroke-width="2"/><circle cx="-2" cy="-10" r="2" fill="#fff6c0"/>', d: '', a: '' }); }
  var have = {}; Array.prototype.forEach.call(layer.children, function (g) { have[g.getAttribute('data-k')] = g; });
  want.forEach(function (t) {
    var p = proj(t.pos), g = have[t.k], y = p[1] - (t.lift || 0);
    if (!g) { g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.setAttribute('data-k', t.k); g.setAttribute('class', 'tk'); g.style.transition = 'none'; g.style.transform = 'translate(' + p[0] + 'px,' + y + 'px)'; layer.appendChild(g); g.getBoundingClientRect(); g.style.transition = ''; g._p = t.pos.slice(); }
    var steps = g._p ? X.dist(g._p, t.pos) : 0; g._p = t.pos.slice();
    g.style.transitionDuration = Math.min(0.9, 0.18 + 0.12 * steps) + 's';
    g.style.transform = 'translate(' + p[0] + 'px,' + y + 'px)';
    g.style.opacity = t.dead ? '.35' : '1';
    if (t.d) { g.setAttribute('data-do', t.d); g.setAttribute('data-a', t.a); } else { g.removeAttribute('data-do'); g.style.pointerEvents = 'none'; }
    if (g._art !== t.art) { g.innerHTML = t.art; g._art = t.art; }
    delete have[t.k];
  });
  for (var k in have) layer.removeChild(have[k]);
  var kids = Array.prototype.slice.call(layer.children);      // stand back-to-front, so a token nearer the bottom of the screen covers the one behind it
  var order = kids.slice().sort(function (a, b) { return (a._p ? proj(a._p)[1] : 0) - (b._p ? proj(b._p)[1] : 0) || (a.getAttribute('data-k') === 'orb') - (b.getAttribute('data-k') === 'orb'); });
  if (order.some(function (g, i) { return g !== kids[i]; })) {      // reorder after the glide: moving a node in the page cancels its transition
    clearTimeout(syncTokens.t); syncTokens.t = setTimeout(function () { var l2 = document.getElementById('toks'); if (!l2) return; var k2 = Array.prototype.slice.call(l2.children), o2 = k2.slice().sort(function (a, b) { return (a._p ? proj(a._p)[1] : 0) - (b._p ? proj(b._p)[1] : 0) || (a.getAttribute('data-k') === 'orb') - (b.getAttribute('data-k') === 'orb'); }); if (o2.some(function (g, i) { return g !== k2[i]; })) o2.forEach(function (g) { l2.appendChild(g); }); }, 950);
  }
}

/* ---------- fight: panels ---------- */
function fightPills(F) {      // chips under the boss bar; tap one for what it means
  var b = F.boss, bd = b.def, o = [];
  function add(cls, label, why) { o.push([cls, label, why]); }
  Object.keys(b.status).forEach(function (k) { add('bad', 'Now: ' + (S.statusText[k] || k).split(':')[0], (S.statusText[k] || k) + ', until its next ability.'); });
  if (bd.phases) add('warn', 'Phase ' + (F.ph + 1) + ' of ' + bd.phases.length, 'At 0 Health the round ends and the next phase starts with new cards and rules.');
  if (bd.spoilers && F.deck.length) add('', 'Next: ' + F.deck[F.deck.length - 1].n, 'Spoilers: the next card of his deck is always shown.');
  if (F.emp) add('bad', 'Empowered +' + bd.empower * F.emp, 'Each crystal beam that reached him adds ' + bd.empower + ' to his hits for the rest of the phase.');
  if (bd.facing) add('', 'Facing', 'It turns toward its target. Red-tinted hexes are its front, green its rear.');
  if (X.hardened() && !(F.twin && X.bondOn()) && !(bd.orbPhase && F.orb)) add('warn', 'Hardened', 'Every hit is halved, rounded down' + (bd.herd ? ' while a boar lives.' : bd.shatter ? ' while a pillar stands.' : '.'));
  if (F.twin && F.twin.hp > 0) add(X.bondOn() ? 'bad' : 'good', X.bondOn() ? 'Bond: Hardened' : 'Bond broken', 'While the twins stand within ' + bd.twins.bond + ' of each other, both are Hardened.');
  if (F.p2) add('warn', bd.twins[F.p2].griefN, griefTxt(F));
  if (bd.plating) add('warn', 'Plating ' + F.plates + ' · Stage ' + F.stage, 'Each plate takes 1 off every hit. A hit of ' + bd.plating.crack + '+ cracks one.');
  if (bd.drums && F.adds.some(function (a) { return a.drum; })) add('warn', 'Drums +' + X.drumTotal(), 'Every War Drum adds to his hits and heals him at the end of each round. Break them.');
  if (F.exposed) add('good', 'Exposed +' + F.exposed.n, 'Until the end of round ' + F.exposed.round + ', each hero\'s first attack from its rear deals ' + F.exposed.n + ' more.');
  if (F.back) add('warn', 'On his back', 'Only his back is dry. Falling off costs Health and Staggers you.'); else if (bd.shore) { add('warn', F.stranded ? 'Stranded' : 'Water', F.stranded ? 'He can’t swim or turn this round. Hit him from behind, then he slides back to the closest cove.' : 'The outer ring is water. End the round in it and you lose ' + bd.shore + ' Health past Armor and are Staggered (1 less Energy next round).'); } else if (bd.tide) add('warn', 'Tide ' + F.tide + (F.submerged ? ' · submerged' : ''), 'Ending the round in water costs ' + bd.tide.dmg + ' Health past Armor and ' + (X.V5 ? 'Staggers you (1 less Energy next round).' : 'Mires you.'));
  if (bd.attrition) add('warn', 'Attrition ' + bd.attrition, 'Every hero loses ' + bd.attrition + ' Health at the end of each round, past Armor.');
  if (F.wind != null) add('', 'Wind ' + X.WINDN[F.wind], 'Heroes downwind take more and are blown away.');
  if (bd.ringHeal) add('bad', 'Heals from rings', 'It heals ' + bd.ringHeal + ' for each hero its rings hit.');
  if (bd.markHeal) add('bad', 'Heals from runes', 'It heals ' + bd.markHeal + ' for each hero its marked hexes hit.');
  if (bd.loneHeal) add('bad', 'Feeds on loners', 'When a split hits a hero standing alone, it heals ' + bd.loneHeal + '.');
  if (bd.scorch) add('', 'Staggers', 'Heroes hit by marked hexes are Staggered: 1 less Energy next round.');
  if (bd.rocks) add('', 'Rocks ' + (F.rocks || []).length, 'A rock stops a marked line, then breaks. If he rushes into one he takes ' + bd.rocks.crash + '. A reshuffle brings one back.');
  if (F.card && F.card.interrupt) { if (X.interrupted()) add('good', 'Interrupted!', F.card.interrupt.txt); else if (F.phase === 'act') add('warn', 'Interrupt ' + F.card.interrupt.n, 'One hit of ' + F.card.interrupt.n + ' or more before it acts: ' + F.card.interrupt.txt); }
  if (bd.mired) add('', 'Staggers', 'Heroes hit by lava are Staggered: 1 less Energy next round.');
  if (bd.starstruck) add('', 'Starstruck', 'A hero who soaks takes double from the next soak until the end of the next round.');
  if (bd.soakShadow) add('', 'Shadow', 'Soaking gives 1 Shadow. At 3 it bursts: the hero is Eclipsed.');
  if (bd.lava) { add('warn', 'Lava ' + bd.lava.move + '/hex · ' + bd.lava.end + ' at end', 'Each lava hex you enter costs ' + bd.lava.move + ' Health, ending the round on lava ' + bd.lava.end + ', past Armor.' + (bd.lava.ring ? ' It starts as the outer ring. Every reshuffle of his deck, it closes in by one ring.' : '')); if (bd.rageQuit) add('bad', 'Rage Quit ' + (F.phRound || 0) + '/' + bd.rageQuit, 'If he stands after ' + bd.rageQuit + ' rounds of this phase, he flips the table.'); var nr = F.adds.filter(function (a) { return a.rock; }).length; if (bd.rockRage && nr) add('bad', 'Rocks +' + bd.rockRage * nr, 'Every rock adds ' + bd.rockRage + ' to his hits. Break them.'); }
  if (F.bastion) add('bad', 'Bastion ' + F.bastion.hp + '/' + F.bastion.max, 'Break the shield this round or everyone takes the Cataclysm.');
  if (F.orb) add(F.orb.holder != null ? 'good' : 'bad', F.orb.holder != null ? 'Orb: ' + F.chars[F.orb.holder].name + ' (burn ' + (bd.orbBurn.base + bd.orbBurn.step * F.orb.streak) + ')' : 'Orb down: Hardened', 'He is Hardened unless a hero holds the Orb. It burns its holder more every round.');
  if (F.linger) add('warn', 'Lingering: ' + F.linger.n, F.linger.t + ' It resolves again after this round\'s card.');
  if (F.safe) add('good', 'Green = safe', 'Everyone off the green hexes takes the lava damage when the card resolves.');
  F.soaks.forEach(function (t) { add('', (t.beam ? 'Beam ' : 'Soak ') + t.soak + ' / blast ' + t.blast, 'A hero on the token takes ' + t.soak + '. If nobody does, everyone takes ' + t.blast + '.'); });
  U.pills = o;
  return o.map(function (p, i) { return '<span class="pill ' + p[0] + '" data-do="uipill" data-a="' + i + '">' + esc(p[1]) + '</span>'; }).join('');
}


function dieName(c, id) { var d = c.hand.filter(function (x) { return x.id === id; })[0]; var sd = d && S.specialDice && S.specialDice[d.c]; return d ? (sd ? sd.color + ' ' + sd.n : ({ R: 'red', Y: 'yellow', B: 'blue', W: 'wild' }[d.c] || '')) + ' ' + d.v : 'a'; }
function hintHtml(F) {
  var h = hintOn(F); if (!h) return '';
  var c = F.chars[F.sel.ci], a = h.aid && h.aid !== 'bg' ? A[h.aid] : null, an = h.aid === 'bg' ? c.bg + ' (your background)' : a ? a.n : '', t;
  if (h.kind === 'hex') t = 'The pin marks a good hex to move to. Tap it again, or Move here.';
  else if (h.kind === 'resolve') t = an + ' is full: tap Resolve on it.';
  else if (h.kind === 'use') { var fx = a.fx, why = fx.sp === 'taunt' ? "Taunt pulls the boss's attack onto you." : fx.hl ? 'A heal where it is needed most.' : fx.ar ? "Armor soaks the boss's coming hit." : (fx.d != null || fx.dv) ? 'It is the best hit you can make right now.' : (fx.mv || fx.sp === 'teleport') ? 'Moving gets you into Range, or out of harm\'s way.' : '';
    t = 'Tap the ' + h.ids.map(function (id) { return dieName(c, id); }).join(' and the ') + ' die' + (h.ids.length > 1 ? 's' : '') + ', then tap ' + an + (h.en != null && F.adds[h.en] ? ' (aim at the ' + F.adds[h.en].n + ' first: tap it on the board)' : '') + '. ' + why; }
  else if (h.kind === 'park' && !(h.aid === 'bg' && firstFight() && !X.V5)) t = 'Nothing fits well now. Park the ' + dieName(c, h.ids[0]) + ' on ' + an + ': Countdowns save dice for later, at no Energy.';
  else t = 'Nothing useful is left for ' + c.name + ' this round. Switch heroes, or end the round.';
  return '<div class="card prompt hintcard row spread"><span><b>Hint:</b> ' + esc(t) + '</span><button class="mini" data-do="uihintx">OK</button></div>';
}
function nextHtml(F) {      // this hero is done: point to whoever still has Energy and dice
  if (F.phase !== 'act' || F.mode || F.place.length) return '';
  var c = F.chars[F.sel.ci]; if (c.hp > 0 && c.energy > 0 && c.hand.length) return '';
  var rest = F.chars.map(function (o, i) { return [o, i]; }).filter(function (p) { return p[1] !== F.sel.ci && p[0].hp > 0 && p[0].energy > 0 && p[0].hand.length; });
  if (!rest.length) return '';
  return '<div class="card prompt row spread"><span><b>' + esc(c.name) + '</b> is done' + (c.hp > 0 ? ' this round' : '') + '. Next:</span><span class="row" style="margin:0">' + rest.map(function (p) { return '<button class="mini primary" data-do="selchar" data-a="' + p[1] + '">' + esc(p[0].name) + ' (' + p[0].energy + ' Energy)</button>'; }).join('') + '</span></div>';
}
function promptHtml(F) {
  var hh = hintHtml(F); if (hh && !(U.pick && F.mode)) return hh;
  var m = F.mode;
  if (F.place.length) return '<div class="card prompt"><b>' + esc(X.placeTxt(F.place[0])) + '</b> Tap a glowing hex.<div class="row"><button class="mini" data-do="uibotplace">Let the bot place them</button></div></div>';
  if (U.pick && m && (m.k === 'move' || m.k === 'free')) return '<div class="card prompt row spread"><span><b>' + esc(m.boss ? F.boss.def.n : F.chars[m.ci].name) + '</b>: move to the white hex? Tap it again to confirm.</span><span class="row" style="margin:0"><button class="mini" data-do="uimovego">Move here</button><button class="mini ghost" data-do="uimovex">Back</button></span></div>';
  if (m && m.k === 'move') return '<div class="card prompt row spread"><span><b>' + esc(F.chars[m.ci].name) + '</b>: ' + (m.tp ? 'tap a glowing hex to teleport' : 'move up to ' + m.left + ' more: tap a glowing hex') + '</span><button class="mini" data-do="endmove">Done</button></div>';
  if (m && m.k === 'reroll') return '<div class="card prompt row spread"><span>Tap a die to reroll it (' + m.left + ' left).</span><button class="mini" data-do="endmove">Done</button></div>';
  if (m && m.k === 'free') return '<div class="card prompt row spread"><span>Tap any empty hex.</span><button class="mini" data-do="endmove">Cancel</button></div>';
  if (F.phase === 'reveal' && F.round === 0) return '<div class="card prompt">Tap a hero, then a glowing hex, to set where they start. Then reveal the first card.</div>';
  return nextHtml(F);
}


function diceHtml(F) {
  var c = F.chars[F.sel.ci], s = '';
  var fl = [];
  if (c.next) fl.push('next attack +' + c.next); if (c.help) fl.push('Helping Hand +' + c.help); if (c.mult > 1) fl.push(c.mult === 3 ? 'next action tripled' : 'next action doubled'); if (c.taunt) fl.push('Taunt'); if (c.moved) fl.push('moved');
  if (c.still) fl.push(!c.moved ? 'Bedrock +' + c.still : 'Bedrock lost'); if (c.lost) fl.push('1 less Energy next round'); if (c.noYellow) fl.push('no yellow dice'); if (F.ldd === F.sel.ci) fl.push('last dealt damage'); if (c.dodge) fl.push('dodging');
  s += '<div class="flags">' + (fl.length ? fl.map(function (f) { return pill('', f); }).join('') : '<span class="small muted">' + (c.hand.length ? c.hand.length + (c.hand.length === 1 ? ' die' : ' dice') : '') + '</span>') + '</div>';      // a fixed one-line strip, so the dice never shift
  var seen = (U.seen = U.seen || {}), sk = F.sel.ci, sv = seen[sk];      // dice this hero hasn't shown yet this round tumble in
  if (!sv || sv.F !== F || sv.r !== F.round) sv = seen[sk] = { F: F, r: F.round, ids: {} };
  var nNew = 0;
  s += '<div class="dice">' + (c.hand.length ? c.hand.map(function (d) { var fresh = !sv.ids[d.id] && F.phase === 'act'; sv.ids[d.id] = 1; if (fresh) nNew++;
    return '<button class="die ' + d.c + (d.held ? ' held' : '') + (F.sel.dice.indexOf(d.id) >= 0 ? ' sel' : '') + (c.noYellow && d.c === 'Y' ? ' off' : '') + (fresh ? ' roll' : '') + (hintOn(F) && (U.hint.ids || []).indexOf(d.id) >= 0 ? ' hint' : '') + '" style="' + (fresh ? 'animation-delay:' + (nNew - 1) * 70 + 'ms' : '') + '" data-do="die" data-a="' + d.id + '" data-v="' + d.v + '" aria-label="' + d.c + ' die showing ' + d.v + '"><span class="dv">' + d.v + '</span><small>' + (DLAB[d.c] || d.c) + '</small></button>'; }).join('') : '<span class="small muted">' + (F.phase === 'reveal' ? 'Dice are rolled when the boss card is revealed.' : 'No dice in hand.') + '</span>') + '</div>';
  if (nNew) U.rolled = nNew;
  return s;
}
function tumble() {      // rolling dice flicker through numbers before they land
  var ds = document.querySelectorAll('#fdice .die.roll'); if (!ds.length) return;
  Array.prototype.forEach.call(ds, function (d, i) { var sp = d.querySelector('.dv'), n = 0, end = 7 + i * 2;
    var t = setInterval(function () { if (!sp.isConnected) { clearInterval(t); return; } n++; sp.textContent = n >= end ? d.getAttribute('data-v') : 1 + Math.floor(Math.random() * 6); if (n >= end) clearInterval(t); }, 60); });
  var fd = document.getElementById('fdice'); if (fd && U.rolled) { var b = document.createElement('div'); b.className = 'rolled'; b.textContent = U.rolled === 1 ? 'New die!' : 'Dice rolled!'; fd.appendChild(b); setTimeout(function () { if (b.parentNode) b.parentNode.removeChild(b); }, 1600); }
  U.rolled = 0;
}
function topHtml(F) {
  var b = F.boss;
  return '<div class="bar fbar"><div class="fhead"><div style="flex:1;min-width:0"><div class="row spread" style="margin:0"><h1>' + esc(b.def.n) + '</h1><span class="small">' + Math.max(0, b.hp) + ' / ' + b.max + ' · R' + F.round + '</span></div>' +
    '<div class="hp"><i style="width:' + Math.max(0, 100 * b.hp / b.max) + '%"></i></div>' +
    (F.twin && F.twin.hp > 0 ? '<div class="row spread" style="margin:2px 0 0"><span class="small">' + esc(F.twin.def.n) + '</span><span class="small">' + Math.max(0, F.twin.hp) + ' / ' + F.twin.max + '</span></div><div class="hp"><i style="width:' + Math.max(0, 100 * F.twin.hp / F.twin.max) + '%;background:' + F.twin.def.color + '"></i></div>' : '') +
    '</div>' + (firstFight() ? '' : '<button class="mini" data-do="uisheet" data-a="rules" aria-label="Boss rules">Rules</button><button class="mini" data-do="uisheet" data-a="log" aria-label="Fight log">Log</button>') + '<button class="mini" data-do="uisheet" data-a="more" aria-label="More">⋯</button></div>' +
    '<div class="pills">' + fightPills(F) + '</div></div>';
}
function cardHtml(F) {      // the boss card, folded to one line (tap to read it all)
  if (!F.card || F.phase === 'reveal') return '<div class="card cmini"><span class="small">' + (F.round === 0 ? 'Place your heroes, then reveal the first card.' : 'Reveal the next boss card.') + '</span></div>';
  var open = U.cardOpen === true;
  return '<div class="card cmini' + (open ? ' open' : '') + '" data-do="uicard"><div class="row" style="margin:0;flex-wrap:nowrap"><h3>' + esc(F.card.n) + '</h3><span class="pill">E' + F.card.e + '</span><span class="small ctgt">' + (U.pv && U.pv.ti != null ? '→ <b style="color:#ff8a80">' + esc(F.chars[U.pv.ti].name) + '</b>' : esc(X.tgTxt(F.card))) + '</span><span class="small">' + (open ? '▾' : '▸') + '</span></div>' +
    (open ? '<div class="small" style="color:#cdbd97">Target: ' + esc(X.tgTxt(F.card)) + (F.card.rg ? ' · Range ' + F.card.rg : '') + (F.card.shuffle ? ' · reshuffles' : '') + '</div><div class="t">' + gloss(F.card.t) + '</div>' : '<div class="t one">' + gloss(F.card.t) + '</div>') + '</div>';
}
H.uicard = function () { U.cardOpen = !(U.cardOpen === true); };
function dockHtml(F) {      // the big button, now at the top beside the boss card
  var b = '';
  if (F.phase === 'reveal') b = '<button class="primary" data-do="reveal"' + (F.place.length ? ' disabled' : '') + '><b>Reveal</b><small>' + (F.round === 0 ? 'first card' : 'next card') + '</small></button>';
  else if (F.phase === 'act') { var le = idle(F).reduce(function (t, c) { return t + c.energy; }, 0);
    b = '<button class="primary" data-do="boss"' + (F.place.length ? ' disabled' : '') + '><b>Done</b><small>' + (le ? le + ' Energy left' : 'boss acts') + '</small></button>'; }
  else if (F.phase === 'won') b = U.mode === 'camp' ? '<button class="primary" data-do="uiloot"><b>Victory!</b><small>loot</small></button>' : '<button class="primary" data-do="uiwin"><b>Victory!</b><small>map</small></button>';
  else if (F.phase === 'lost') b = '<button class="primary" data-do="uilose"><b>Defeat</b><small>map</small></button>';
  else b = '<button class="primary" disabled><b>…</b><small>boss acts</small></button>';
  return b;
}
function charsHtml(F) {      // party tabs down the left, the chosen hero expanded
  return F.chars.map(function (o, i) {
    var f = Math.max(0, o.hp) / o.max, sel = i === F.sel.ci, st2 = [];
    if (o.blight) st2.push('Blight ' + o.blight); if (o.stone) st2.push('Stone ' + o.stone); if (o.sunder) st2.push('Sunder ' + o.sunder); if (o.crushed) st2.push('Crushed ' + o.crushed); if (o.shadow) st2.push('Shadow ' + o.shadow);
    return '<button class="ptab' + (sel ? ' sel' : '') + (o.hp <= 0 ? ' dead' : '') + '" data-do="selchar" data-a="' + i + '"><span class="pnum">' + (i + 1) + '</span>' + classArt(o.cls, { bg: true, w: 38 }) +
      '<span class="pinfo"><span class="nm">' + esc(o.name) + '</span><span class="hp"><i style="width:' + (100 * f) + '%"></i></span><span class="stats">' + Math.max(0, o.hp) + '/' + o.max + '</span><span class="stats"><b>E ' + o.energy + '</b>' + (X.armorOf(o) ? ' · Ar ' + X.armorOf(o) : '') + '</span>' +
      (st2.length ? '<span class="dbfs">' + st2.map(function (x) { return '<span class="dbf">' + x + '</span>'; }).join('') + '</span>' : '') + '</span></button>';      // debuff stacks as dark red pills, on every tab (12-16: the old pink text was hard to read on the gold tab)
  }).join('');
}
function helpHtml(F) {
  var c = F.chars[F.sel.ci]; if (F.phase !== 'act' || c.hp <= 0) return '';
  return '<button class="mini hintbtn" data-do="uihint">Hint</button><div class="small muted" style="margin-top:4px">Bot plays</div><button class="mini ghost2" data-do="botturn" data-a="0">' + esc(c.name) + '</button><button class="mini ghost2" data-do="botturn" data-a="1">Everyone</button>';
}
var AFC = { Base: ['#6e5f47', 'Basic'], Fight: ['#8a6a2a', 'Fight'] };
function frameColor(a) { return AFC[a.type] || typeOf(a); }
function actFrame(F, ci, aid, kind) {      // one action frame: tap to use (or park / resolve a Countdown), hold for details
  var c = F.chars[ci], a = A[aid], e = a.e == null ? 1 : a.e, tc = frameColor(a), act = F.phase === 'act', picked = act && F.sel.dice.length > 0, cls = 'afr act' + (kind ? ' ' + kind : ''), sub = '', dd = 'use';
  if (X.isCd(a)) {
    var stv = c.cd[aid] || { val: 0 }, need = X.cdNeed(aid, c), full = stv.val >= need;
    cls += ' cdact' + (full || picked ? ' can' : ''); dd = full ? 'resolve' : 'park';
    sub = '<span class="cdbar"><i style="width:' + Math.min(100, 100 * stv.val / need) + '%"></i><b>' + stv.val + '/' + need + '</b></span>';
  } else {
    var why = act ? X.canUse(ci, aid) : 'x', dieBad = /does not meet|Select one die|Select two dice|No yellow/.test(why);
    cls += !why ? ' can' : picked && dieBad ? ' dim' : '';
    if (a.type === 'Cons') sub = '<span class="asub">' + (c.cons[aid] || 0) + ' left</span>';
    else if (c.stored[aid]) sub = '<span class="asub">charged ' + c.stored[aid].v + '</span>';
    else if (a.fx.chain && c.chain[aid] != null) sub = '<span class="asub">Chain ' + c.chain[aid] + '</span>';
    var bc = bonusColors(a), pd = c.hand.filter(function (d) { return F.sel.dice.indexOf(d.id) >= 0; })[0];
    if (picked && pd && !dieBad && (bc[pd.c] || (pd.c === 'W' && Object.keys(bc).length))) sub = '<span class="asub bonus">color bonus!</span>';
    if (picked && why && !dieBad) sub = '<span class="asub bad">' + esc(why.replace(/\.$/, '').slice(0, 22)) + '</span>';
  }
  if (hintOn(F) && U.hint.aid === aid && ci === F.sel.ci) cls += ' hintact';
  return '<button class="' + cls + '" data-do="' + dd + '" data-a="' + aid + '" data-tip="' + aid + '" style="--tc:' + tc[0] + '">' + (kind === 'base' ? '' : '<span class="sband">' + tc[1] + '</span>') + '<span class="sname">' + esc(a.n) + (X.V5 && X.pipOf(C().party[c.pi], aid) ? ' <span class="pip pip' + X.pipOf(C().party[c.pi], aid) + '">+' + X.pipOf(C().party[c.pi], aid) + '</span>' : '') + '</span><span class="arow"><span class="tag cost">' + X.costTxt(a) + '</span>' + (e !== 1 ? '<span class="tag">' + e + 'E</span>' : '') + '</span>' + sub + '</button>';
}
function bgHtml(F) {      // the background active: a Countdown bar above the action frames
  if (firstFight() && !X.V5) return '';      // v5: the Class Active and Class Passive both start in the first fight (user 2026-12-18)
  var c = F.chars[F.sel.ci], bst = c.cd.bg || { val: 0 }, need = X.cdNeed('bg', c), full = bst.val >= need;
  return '<div id="fbg" class="bgbar act' + (full ? ' can' : '') + (hintOn(F) && U.hint.aid === 'bg' ? ' hintact' : '') + '" data-tip="bg"><span class="bglab"><b>' + esc(X.bgName(c)) + '</b> <span class="tag cost">[' + need + '!]</span></span><span class="cdbar"><i style="width:' + Math.min(100, 100 * bst.val / need) + '%"></i><b>' + bst.val + '/' + need + '</b></span>' +
    '<button class="mini" data-do="park" data-a="bg">Park</button><button class="mini' + (full ? ' primary' : '') + '" data-do="resolve" data-a="bg"' + (full ? '' : ' disabled') + '>Resolve</button></div>';
}
function extraHtml(F) {
  var c = F.chars[F.sel.ci], ex = []; if (F.phase !== 'act' || c.hp <= 0) return '';
  if (c.t6 && c.t6.setAny) ex.push('<button class="mini" data-do="setdie"' + (c.setLeft > 0 ? '' : ' disabled') + '>Weighted Die (take ' + c.t6.setCost + ')</button>');
  if (c.t6 && c.t6.nudge) ex.push('<button class="mini" data-do="nudge" data-a="-1"' + (c.nudgeLeft > 0 ? '' : ' disabled') + '>Die −1</button><button class="mini" data-do="nudge" data-a="1"' + (c.nudgeLeft > 0 ? '' : ' disabled') + '>Die +1</button>');
  if (c.eyeMax) ex.push('<button class="mini" data-do="eye"' + (c.eye > 0 ? '' : ' disabled') + '>Reroll a die (' + c.eye + ')</button>');
  if (F.orb && F.orb.holder === F.sel.ci) ex.push('<button class="mini" data-do="droporb">Put the Orb down</button>');
  if (c.twinMark) ex.push('<button class="mini" data-do="twinback">Back to the marker</button>');
  return ex.length ? '<div class="row">' + ex.join('') + '</div>' : '';
}
function actionsHtml(F) {
  var c = F.chars[F.sel.ci], bd = F.boss.def;
  var own = [].concat(F.orb ? ['seize_orb'] : []).concat(c.acts.filter(function (aid) { return !X.isCons(aid); }));
  return own.map(function (aid) { return actFrame(F, F.sel.ci, aid); }).join('');
}
function baseHtml(F) {
  var c = F.chars[F.sel.ci], cons = c.acts.filter(function (aid) { return X.isCons(aid); });
  return X.baseActs(c).map(function (aid) { return actFrame(F, F.sel.ci, aid, 'base'); }).join('') + (cons.length ? actFrame(F, F.sel.ci, cons[0], 'cons') : '<span class="afr base cons none">No Consumable</span>');
}
function tipHtml(F) {      // hold an action (hover on a computer) for its details
  var aid = U.tip; if (!aid) return '';
  var c = F.chars[F.sel.ci];
  if (aid === 'bg') { var bg = S.backgrounds[c.bg]; return '<div class="tipb" data-do="uitipx"><b>' + esc(X.bgName(c)) + '</b> <span class="tag">' + (X.V5 ? 'Class Active' : 'Background') + '</span><p>' + (X.V5 ? 'Class Active' : 'Active') + ' (Countdown, free to resolve' + (X.V5 ? ', no color bonus; leftover dice park here at the end of the round' : '') + '): ' + gloss(bg.active) + '</p><p>' + (X.V5 ? 'Class Passive' : 'Passive') + ': ' + gloss(bg.passive) + '</p></div>'; }
  var a = A[aid]; if (!a) return '';
  var e = a.e == null ? 1 : a.e, ex = [];
  if (a.store) ex.push('<button class="mini" data-do="store" data-a="' + aid + '">Charge with the chosen die</button>');
  if (a.fx.sp === 'haki') ex.push(pill('', c.haki ? 'stance ' + c.haki.c + c.haki.v : 'no stance die'));
  if (F.phase === 'act' && X.canUse(F.sel.ci, aid) && !X.isCd(a)) ex.push('<span class="small" style="color:#ff9f8f">' + esc(X.canUse(F.sel.ci, aid)) + '</span>');
  return '<div class="tipb" data-do="uitipx"><b>' + esc(a.n) + '</b> <span class="tag cost">' + X.costTxt(a) + '</span> <span class="tag">' + frameColor(a)[1] + (e !== 1 ? ' · ' + e + ' Energy' : '') + (a.rg ? ' · Range ' + a.rg[0] + (a.rg[1] !== a.rg[0] ? '-' + a.rg[1] : '') : '') + '</span><p>' + gloss(a.t) + '</p>' + rangeLine(F) + (ex.length ? '<div class="row">' + ex.join('') + '</div>' : '') + '<div class="small muted">Tap to close.</div></div>';
}
H.uitipx = function () { U.tip = null; };
function plainTip() {      // outside a fight (the hero status screen): the action's full details
  var a = U.tip && A[U.tip]; if (!a) return '';
  var e = a.e == null ? 1 : a.e, tc = typeOf(a);
  return '<div class="tipb" data-do="uitipx"><b>' + esc(a.n) + '</b> <span class="tag cost">' + X.costTxt(a) + '</span> <span class="tag">' + tc[1] + ' · ' + X.tierTxt(a) + (e !== 1 ? ' · ' + e + ' Energy' : '') + X.rangeTxt(a) + '</span><p>' + gloss(a.t) + '</p><div class="small muted">Tap to close. Tap the frame to swap it.</div></div>';
}
function showTip() { var t = document.getElementById('ftip'); if (!t) return; var F = st().F, fight = F && st().V === 'fight'; t.innerHTML = fight ? tipHtml(F) : plainTip(); var g = fight && document.getElementById('grange'); if (g) { g.innerHTML = rangeSvg(F); document.getElementById('grtop').innerHTML = rangeTopSvg(F); } }
var LP = { t: null, fired: false, hov: null };      // long-press on touch, hover with a mouse
document.addEventListener('pointerdown', function (e) {
  var el = e.target.closest && e.target.closest('[data-tip]'); LP.fired = false; clearTimeout(LP.t); if (!el || e.pointerType === 'mouse') return;
  LP.t = setTimeout(function () { LP.fired = true; U.tip = el.getAttribute('data-tip'); showTip(); }, 450);
}, true);
['pointerup', 'pointercancel'].forEach(function (k) { document.addEventListener(k, function () { clearTimeout(LP.t); }, true); });
window.addEventListener('click', function (e) { if (LP.fired) { LP.fired = false; e.stopPropagation(); e.preventDefault(); } }, true);
document.addEventListener('contextmenu', function (e) { if (e.target.closest && e.target.closest('[data-tip]')) e.preventDefault(); });
document.addEventListener('pointerover', function (e) {
  if (e.pointerType !== 'mouse') return;
  var el = e.target.closest && e.target.closest('[data-tip]'), k = el ? el.getAttribute('data-tip') : null; if (k === LP.hov) return;
  LP.hov = k; clearTimeout(LP.h);
  LP.h = setTimeout(function () { U.tip = LP.hov; showTip(); }, LP.hov ? 350 : 150);
});
function moreSheet(F) {
  var c = F.chars[F.sel.ci], bd = F.boss.def;
  var s = '<div class="veil"><div class="sheet"><div class="row spread"><h2>More</h2><button class="mini" data-do="uisheet">Close</button></div>';
  if (U.mode === 'test') s += '<h3>Fix anything by hand</h3><div class="row">' + X.tool('chp', -1, 'Health −1') + X.tool('chp', 1, 'Health +1') + X.tool('car', -1, 'Armor −1') + X.tool('car', 1, 'Armor +1') + X.tool('cen', -1, 'Energy −1') + X.tool('cen', 1, 'Energy +1') + '</div><div class="row">' + X.tool('adddie', 'R', 'Red die') + X.tool('adddie', 'Y', 'Yellow die') + X.tool('adddie', 'B', 'Blue die') + X.tool('dv', -1, 'Die −1') + X.tool('dv', 1, 'Die +1') + X.tool('dre', 0, 'Reroll') + X.tool('ddis', 0, 'Discard') + '</div><div class="row">' + X.tool('free', 'c', 'Place ' + c.name) + X.tool('free', 'b', 'Place the boss') + (bd.facing ? X.tool('bturn', -1, 'Turn left') + X.tool('bturn', 1, 'Turn right') : '') + X.tool('bhp', -5, 'Boss −5') + X.tool('bhp', 5, 'Boss +5') + '</div>';
  if (U.mode === 'test') s += '<div class="row"><button class="mini" data-do="passive"' + (c.passiveUsed || F.phase !== 'act' ? ' disabled' : '') + '>Background passive by hand: roll 1 die</button></div>';
  s += '<div class="row" style="margin-top:10px"><button class="ghost" data-do="quit">Leave the fight</button></div>';
  return s + '</div></div>';
}

function bossCards(bd) {      // every card this boss can use, all phases and stages included
  var b = Object.getPrototypeOf(bd).id ? Object.getPrototypeOf(bd) : bd, out = [].concat(b.cards || []);
  (b.phases || []).forEach(function (p) { out = out.concat(p.cards || []); });
  (b.stages || []).forEach(function (g) { out.push(g.card); });
  if (b.back) out = out.concat(b.back.cards); if (b.twins) out = out.concat(b.twins.sol.grief, b.twins.luna.grief);
  return { b: b, cards: out };
}
function boardKey(F) {      // a key for the board, with only the things this boss uses
  var bc = bossCards(F.boss.def), b = bc.b, cs = bc.cards, k = ['Glowing hexes are where you can move or place.'];
  function any(f) { return cs.some(f); }
  if (b.facing || (b.phases || []).some(function (p) { return p.facing; })) k.push('Facing: the arrow shows where it faces; red-tinted hexes are its front, green-tinted its rear.');
  if (any(function (c) { return c.mark; })) k.push('Red hexes are marked: standing on them when the card resolves hurts.');
  if (any(function (c) { return c.safe; })) k.push('Green hexes are safe; everywhere else takes the lava damage.');
  if (any(function (c) { return c.soak || c.soakN || c.meteorReveal; })) k.push('Blue rings are soak tokens and red dashed rings are meteors: stand on one to soak it, or it blasts everyone.');
  if (b.boulders || any(function (c) { return /fire/.test(JSON.stringify(c.ops)) || c.fireReveal; })) k.push('Orange hexes are fire.');
  if ((b.phases || []).some(function (p) { return p.lava; })) k.push('Orange hexes are lava: the outer ring first, one ring closer with every reshuffle.');
  if (b.shore) k.push('Blue hexes are water. Sand hexes are his coves.');
  if (b.tide) k.push('Blue hexes are water and brown hexes are rafts.');
  if ((b.phases || []).some(function (p) { return p.beams; }) || b.beams) k.push('Purple hexes are crystal beam lines.');
  if (b.pillars || b.shatter) k.push('Purple spires are crystal pillars. Tap one to aim at it.');
  if (b.wind) k.push('Greener hexes are downwind of the boss.');
  return '<ul class="rpts small">' + k.map(function (t) { return '<li>' + t + '</li>'; }).join('') + '</ul>';
}
function griefTxt(F) {      // what changed when a twin fell (pill tooltip and the pop-up)
  var bd = baseDef(F), tw = bd.twins, sv = tw[F.p2], fl = tw[F.p2 === 'sol' ? 'luna' : 'sol'];
  return fl.n + ' fell. ' + sv.n + ' fights on alone (Eclipse): +' + Math.round(tw.bonus * st().C.party.length / 2) + ' Health, and ' + (F.p2 === 'luna' ? 'her' : 'his') + ' deck is now ' + sv.griefN + ': ' + sv.grief.map(function (c) { return c.n; }).join(', ') + '.' + (sv.attrition ? ' Attrition ' + sv.attrition + ': every hero loses ' + sv.attrition + ' Health at the end of each round.' : '') + ' Bond and Echo are gone.';
}
function sheetHtml(F) {
  if (U.sheet === 'grief') { var tw0 = baseDef(F).twins[F.p2]; return '<div class="veil"><div class="sheet"><h2>Phase 2: ' + esc(tw0.griefN.split(' (')[0]) + '</h2><p>' + esc(griefTxt(F)) + '</p><ul class="rpts small">' + tw0.grief.map(function (c) { return '<li><b>' + esc(c.n) + '</b> (' + c.e + ' Energy' + (c.count > 1 ? ', ' + c.count + ' copies' : '') + '): ' + esc(c.t) + '</li>'; }).join('') + '</ul><button data-do="uisheet">OK</button></div></div>'; }
  if (U.sheet === 'log') return '<div class="veil"><div class="sheet"><div class="row spread"><h2>Fight log</h2><button class="mini" data-do="uisheet">Close</button></div><div class="log" id="ulog">' + F.log.slice(-120).map(function (l) { return '<div class="' + l.c + '">' + esc(l.t) + '</div>'; }).join('') + '</div></div></div>';
  if (U.sheet === 'rules') { var bd = F.boss.def; return '<div class="veil"><div class="sheet"><div class="row spread"><h2>' + esc(baseDef(F).n) + '</h2><button class="mini" data-do="uisheet">Close</button></div>' + (bd.phases || F.boss.def.phaseTxt ? '<p class="pill warn" style="display:inline-block">Now: ' + esc((F.boss.def.phaseTxt || '').split(/[.:]/)[0] || 'Phase ' + (F.ph + 1)) + '</p>' : '') + rulesHtml(F.twin || F.p2 ? baseDef(F) : bd) + '<h3 class="rph">On the board</h3>' + boardKey(F) + '</div></div>'; }
  return '';
}
function preview(F) {      // what the boss card would do right now: its target and the damage each hero would take
  U.pv = null;
  if (F.phase !== 'act' || !F.card || F.place.length || st().ASK) return;
  try { var f = X.forecast(); U.pv = { per: f.per, ti: X.autoTarget(F.card) }; } catch (e) { U.pv = null; }
}
function snapOf(F) {
  var o = { id: F, ph: F.ph, bh: F.boss.hp, bt: F.boss.tkey, th: F.twin ? F.twin.hp : null, ch: F.chars.map(function (c) { return [c.hp, c.armor]; }), ad: {}, round: F.round, card: F.card };
  F.adds.forEach(function (a) { o.ad[uid(a)] = { hp: a.hp, pos: a.pos.slice(), n: a.n }; });
  return o;
}
function floatAt(pos, txt, cls, lift) {
  var fx = document.getElementById('fxl'); if (!fx) return;
  var p = proj(pos), g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  g.setAttribute('transform', 'translate(' + p[0] + ',' + (p[1] - (lift || 40)) + ')'); g.setAttribute('pointer-events', 'none');
  g.innerHTML = '<text class="flt ' + cls + '" text-anchor="middle">' + esc(txt) + '</text>';
  fx.appendChild(g); setTimeout(function () { if (g.parentNode) g.parentNode.removeChild(g); }, 1500);
}
function flash(k, cls) { var g = document.querySelector('#toks [data-k="' + k + '"]'); if (!g) return; g.classList.remove('hit', 'heal'); void g.getBoundingClientRect(); g.classList.add(cls); setTimeout(function () { g.classList.remove(cls); }, 650); }
function feedback(F) {      // compare with the last screen: float numbers over whatever changed
  var o = U.snap, n = snapOf(F); U.snap = n;
  if (!o || o.id !== F) { U.logN = F.log.length; return; }
  if (n.ph !== o.ph) floatAt(F.boss.pos, 'PHASE ' + (F.ph + 1) + '!', 'big', 50);
  else if (n.bt === o.bt) {
    var fl = F.log.slice(U.logN || 0), bn = F.boss.def.n, hits = 0, heal = 0;      // the log knows each hit and heal on him, even when they cancel out
    fl.forEach(function (l) { if (l.t.indexOf(bn + ' is at') < 0) return; var m = l.t.match(/deals (\d+)/); if (m) hits += +m[1]; var h = l.t.match(/it heals (\d+)/); if (h) heal += +h[1]; });
    if (hits || heal) { if (hits) { floatAt(F.boss.pos, '-' + hits, 'dmg', 52); flash(bkey(F.boss), 'hit'); } if (heal) setTimeout(function () { floatAt(F.boss.pos, '+' + heal + ' regen', 'heal', 66); }, 350); }
    var db = hits || heal ? 0 : n.bh - o.bh; if (db < 0) { floatAt(F.boss.pos, String(db), 'dmg', 52); flash(bkey(F.boss), 'hit'); } else if (db > 0) { floatAt(F.boss.pos, '+' + db, 'heal', 52); flash(bkey(F.boss), 'heal'); }
    if (F.twin && o.th != null && n.th != null && n.th !== o.th) { var dt = n.th - o.th; floatAt(F.twin.pos, (dt > 0 ? '+' : '') + dt, dt < 0 ? 'dmg' : 'heal', 52); flash(bkey(F.twin), dt < 0 ? 'hit' : 'heal'); } }
  F.chars.forEach(function (c, i) { var w = o.ch[i]; if (!w) return; var d = c.hp - w[0], da = c.armor - w[1];
    if (d < 0) { floatAt(c.pos, String(d), 'dmg', 50); flash('c' + i, 'hit'); } else if (d > 0) { floatAt(c.pos, '+' + d, 'heal', 50); flash('c' + i, 'heal'); }
    if (da > 0) floatAt(c.pos, '+' + da + ' Armor', 'arm', d ? 64 : 50); });
  F.adds.forEach(function (a) { var w = o.ad[uid(a)]; if (w && a.hp < w.hp) { floatAt(a.pos, a.hits ? 'hit' : String(a.hp - w.hp), 'dmg', 36); flash('a' + uid(a), 'hit'); } });
  Object.keys(o.ad).forEach(function (k) { if (!F.adds.some(function (a) { return String(uid(a)) === k; })) floatAt(o.ad[k].pos, /Crystal|Rock|Drum/.test(o.ad[k].n) ? 'broken!' : 'defeated!', 'big', 34); });
  // the ticker: what the log says just happened (not the boss's turn: the round recap shows that)
  var fresh = F.log.slice(U.logN || 0); U.logN = F.log.length;
  if (n.card !== o.card && F.card && F.phase === 'act') U.flip = true;
  if (U.recapFresh) { U.recapFresh = false; return; }      // the boss's turn: the round recap covers it
  if (!fresh.length) return;
  U.recap = null;      // a hero acted: their ticker replaces the last round's recap
  var lines = fresh.filter(function (l) { return l.c !== 'hd' && !/resolves .* on |resolves [^.]*\.$/.test(l.t); }).map(function (l) { return l.t.trim(); });
  if (!lines.length) return;
  U.tick = lines.slice(0, 4).join(' · ') + (lines.length > 4 ? ' …' : ''); clearTimeout(U.tickT);
  U.tickT = setTimeout(function () { U.tick = null; render(); }, 4500);
}
function fightRender(F) {
  var app = document.getElementById('app');
  preview(F);
  X.trimPlace(); document.body.classList.add('fightmode'); U.mapAt = false;
  if (!document.getElementById('fstage')) {
    app.innerHTML = '<div id="ftop"></div><div id="fcardrow"><div id="fcard"></div><div id="fdock"></div></div><div class="stage" id="fstage"><svg viewBox="-180 -112 360 228" role="img" aria-label="Hex arena"><g id="tiles"></g><g id="grange"></g><g id="gmarks"></g><g id="toks"></g><g id="grtop"></g><g id="gpick"></g><g id="fxl"></g></svg><div id="ftick"></div></div>' +
      '<div id="fprompt"></div><div id="flow"><div id="fleft"><div id="fchars"></div><div id="fhelp"></div></div><div id="fright"><div id="fdice"></div><div id="fbgw"></div><div id="fextra"></div><div id="factions"></div><div id="fbase"></div></div></div><div id="ftip"></div><div id="fover"></div>';
  }
  document.getElementById('ftop').innerHTML = topHtml(F);
  document.getElementById('tiles').innerHTML = tilesSvg(F);
  var gb = ground(F).bg, stg = document.getElementById('fstage'); if (stg) stg.style.background = 'radial-gradient(ellipse at 50% 40%, ' + gb[0] + ' 0%, ' + gb[1] + ' 80%)';
  document.getElementById('grange').innerHTML = rangeSvg(F); document.getElementById('grtop').innerHTML = rangeTopSvg(F);
  document.getElementById('gmarks').innerHTML = marksSvg(F);
  syncTokens(F);
  var gp = document.getElementById('gpick'); if (gp) gp.innerHTML = pickSvg(F);
  feedback(F);
  var tk = document.getElementById('ftick'), tt = U.tick && !U.recap ? U.tick : '', tn = tk.firstChild;      // keep the same box: rebuilding it on every render replayed its slide-in (the flicker)
  if (!tt) { if (tn) tk.innerHTML = ''; }
  else if (tn && tn.className === 'tick') { if (tn.textContent !== tt) { tn.textContent = tt; tn.classList.remove('bump'); void tn.offsetWidth; tn.classList.add('bump'); } }
  else tk.innerHTML = '<div class="tick" data-do="uitickx">' + esc(tt) + '</div>';
  document.getElementById('fprompt').innerHTML = promptHtml(F);
  document.getElementById('fchars').innerHTML = charsHtml(F);
  document.getElementById('fdice').innerHTML = diceHtml(F); tumble();
  document.getElementById('fhelp').innerHTML = helpHtml(F);
  document.getElementById('fbgw').innerHTML = bgHtml(F);
  document.getElementById('fextra').innerHTML = extraHtml(F);
  document.getElementById('factions').innerHTML = actionsHtml(F);
  document.getElementById('fbase').innerHTML = baseHtml(F);
  if (U.tip && !(A[U.tip] || U.tip === 'bg')) U.tip = null;
  document.getElementById('ftip').innerHTML = tipHtml(F);
  document.getElementById('fcard').innerHTML = cardHtml(F);
  if (U.flip) { U.flip = false; var cd = document.querySelector('#fcard .card'); if (cd) cd.classList.add('flip'); }
  document.getElementById('fdock').innerHTML = dockHtml(F);
  if (F.p2 && U.griefF !== F) { U.griefF = F; U.sheet = 'grief'; }      // a twin fell: show what changed once
  var s = st(), ov = sheetHtml(F);
  if (F.phase === 'resolve' && F.plan && !s.ASK) {
    if (U.mode !== 'camp') ov += X.planHtml();      // Testing keeps the plan sheet, where hits can be edited
    else if (!U.autoT) U.autoT = setTimeout(function () { U.autoT = null; var F2 = st().F; if (F2 && F2.phase === 'resolve' && F2.plan && !st().ASK) { H.apply(); render(); } }, 900);
  }
  var fc = document.querySelector('#fcard .card'); if (fc) fc.classList.toggle('acting', F.phase === 'resolve');
  if (U.sheet === 'more') ov += moreSheet(F);
  if (U.pillTip) ov += '<div class="veil" data-do="uipillx"><div class="sheet"><h2>' + esc(U.pillTip[1]) + '</h2><p>' + gloss(U.pillTip[2]) + '</p><button data-do="uipillx">OK</button></div></div>';
  if (U.nag && F.phase === 'act') { var il = idle(F);
    ov += '<div class="veil"><div class="sheet"><h2>Energy left over</h2><p>' + il.map(function (c) { return '<b>' + esc(c.name) + '</b> still has ' + c.energy + ' Energy and ' + c.hand.length + ' ' + (c.hand.length === 1 ? 'die' : 'dice'); }).join('<br>') + '</p><p class="small muted">Unused Energy and dice are lost when the boss acts. Strike and Swift Step take any die, and Countdowns take dice for free.</p>' +
      '<div class="row"><button class="primary" data-do="uinagx">Keep playing</button><button data-do="uinaggo">End the round anyway</button></div><div class="row"><button class="mini ghost" data-do="uinagoff">Don\'t remind me again</button></div></div></div>'; }
  var rsig = U.recap ? JSON.stringify(U.recap) + F.phase : '', rstill = rsig && rsig === U.recapSig; U.recapSig = rsig;      // the same recap again: no slide-in replay
  if (U.recap && !s.ASK) ov += '<div class="recap' + (U.mode === 'camp' ? ' camp' : '') + (rstill ? ' still' : '') + '" data-do="uirecapx" role="status"><b>' + esc(U.recap.a || 'Round') + ':</b> ' + esc(U.recap.b) + '<div>' + esc(U.recap.c) + '</div>' +
    (U.recap.d ? '<p class="why">Why: ' + esc(U.recap.d) + '</p>' : '') + (U.recap.e && U.recap.e.length ? '<ul class="what">' + U.recap.e.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>' : '') +
    (U.mode === 'camp' && F.phase === 'reveal' ? '<p class="small" style="margin:4px 0 0;color:#cdbd97">Tap to close · Reveal the next card when ready.</p>' : '') + '</div>';
  document.getElementById('fover').innerHTML = ov + overlays();
  var lg = document.getElementById('ulog'); if (lg) lg.scrollTop = lg.scrollHeight;
}

var RULES = {      // the fight's Rules sheet: short and consistent (written 2026-11-29; the long blurbs stay in data.js for the Playtest Table)
  slime: { sum: 'The first boss. It always goes after the closest hero.', pts: ['Slam hits hard but the Slime stays put.', 'Slither moves it toward you first.', 'Acid Spray also hits everyone standing next to the target, so spread out.'] },
  red_knight: { sum: 'A rushing knight who hits whoever is near.', pts: ['Slice moves him 2 toward the closest hero.', 'Thrust goes after whoever dealt damage last.', 'Sweep hits everyone next to him.', 'Rush sends him in a line at the furthest hero and hits everyone in the way.'] },
  purple_mage: { sum: 'A caster who strikes from range.', pts: ['Beam fires at whoever dealt damage last. The first hero in the line takes it.', 'Burst hits the closest hero and everyone next to them.', 'Blip teleports him next to the furthest hero.', 'Pull drags everyone 1 hex toward him. Bumping into him or terrain costs 5.'] },
  green_troll: { sum: 'A tough troll who heals himself.', pts: ['Rock Throw hits the furthest hero. They can\'t use yellow dice next round.', 'Bonk hits whoever dealt damage last.', 'Stink hurts everyone next to him, and keeps going while it hits someone.', 'Regeneration: until his next ability, he heals 2 every time he is hit. Hit him with fewer, bigger attacks.'] },
  orange_monk: { sum: 'A fast fighter with flurries of small hits.', pts: ['Flurry moves him 2 and hits the closest hero twice.', 'Palm Strike hits whoever dealt damage last and pushes them away.', 'Open Stance hits everyone next to him, then he takes 1 extra from each hit until his next ability.', 'Hundred Fists goes after the hero with the lowest Health.'] },
  yellow_bandit: { sum: 'A slippery bandit who darts in and out.', pts: ['Lunge jumps up to 4 at the furthest hero.', 'Hit and Run strikes, then runs up to 3 away.', 'Throwing Knives hits whoever dealt damage last, then he steps back.', 'Ambush teleports him next to the hero with the lowest Health.'] },
  blue_golem: { sum: 'A slow stone golem with a shield.', pts: ['Stone Fist hits the closest hero hard.', 'Bulwark: until his next ability, each hit on him deals 2 less.', 'Grind sends 2 of the target\'s dice from their pool to the discard.', 'Avalanche hits everyone: hard next to him, lightly further away.'] },
  storm_herald: { sum: 'A storm caller who never moves. Its attacks strike in rings around it.', pts: ['Each card hits a ring: next to it, 2 to 3 hexes away, or 3 and further.', 'Most cards Linger: last round\'s ring strikes again. Find a ring that is safe from both.', 'It heals 3 for every hero its rings hit.'] },
  gale_roc: { sum: 'A giant bird in a windy arena.', pts: ['The wind blows one way. Shaded hexes are downwind of the Roc.', 'Every attack hits much harder on heroes downwind.', 'Downwind heroes are Blown away: pushed 2 with the wind and 1 less Energy next round.', 'Gust and Tempest change the wind.'] },
  cinder_wyrm: { sum: 'A fire wyrm who never moves.', pts: ['When a card is revealed, it marks hexes with fire. Step out before it acts.', 'Heroes hit by marked hexes are Staggered: 1 less Energy next round.'] },
  siege_ogre: { sum: 'A huge ogre whose blows are shared. It never moves.', pts: ['Smash and Earthshaker are split damage: the target and everyone next to them share it.', 'A target standing alone takes double.', 'Ground Pound hits the furthest hero and everyone next to them.', 'Earthshaker goes after the hero with the lowest Health.'] },
  tusk_matriarch: { sum: 'A boar queen who calls her herd.', pts: ['She starts with 2 boars. Call the Herd brings 3 more.', 'While any boar lives, she takes half damage.', 'Boars have 5 Health. After her ability each moves 1 and hits the closest hero for 3.', 'Tap a boar on the board to aim at it.'] },
  rune_warden: { sum: 'A rune keeper who never moves. Every card marks hexes and Lingers.', pts: ['Marked runes explode when the card acts, then again at the end of the next round.', 'Find a hex that is clear of both this round\'s and last round\'s runes.', 'It heals 3 for every hero its runes hit.'] },
  magma_colossus: { sum: 'A lava giant. The floor is lava.', pts: ['When a card is revealed, it places safe hexes (green).', 'When it acts, every hero not on a safe hex takes lava damage and is Staggered: 1 less Energy next round.', 'Fault Line: the furthest hero leaves a trail of safe hexes as they move.'] },
  comet_caller: { sum: 'A star caller who never moves. Her meteors must be soaked.', pts: ['Each card places soak tokens. You choose the hexes.', 'A hero standing on a token takes its soak damage. A token nobody stands on blasts everyone.', 'A soaker is Starstruck until the end of the next round: a second soak hits them double.'] },
  earth_juggernaut: { sum: 'An armored giant that takes half damage from attacks.', pts: ['Its attacks leave fire tokens. They stay until Detonate.', 'Whenever a card acts, anything on a fire token takes 6. That includes the Juggernaut, in full.', 'Lead it onto its own cracks.'] },
  crystal_sovereign: { sum: 'A crystal queen who never moves.', pts: ['Crystal pillars block movement and stop Crystal Lance.', 'While any pillar stands, she takes half damage.', 'Each pillar hits everyone next to it for 2 when a card acts.', 'A pillar breaks after 3 hits, whatever the damage.'] },
  plague_abbot: { sum: 'A plague priest who spreads Blight.', pts: ['Facing: he walks toward his target and turns to face them.', 'Plague Smash and Pestilence are split damage. Alone, the target takes double and he heals 6.', 'Contagion hits everyone in his front within 2.', 'Blight halves your healing. At 3 Blight you are Overcome: 6 damage and 1 less Energy next round.', 'Attrition 1: everyone loses 1 Health at the end of every round.'] },
  eclipse_oracle: { sum: 'A moon seer who never moves. Her soaks give Shadow.', pts: ['On reveal she faces whoever has the most Shadow.', 'Her cards place soak tokens. Soaking gives 1 Shadow. An unsoaked token blasts everyone.', 'At 3 Shadow you are Eclipsed: 12 damage, and she heals 6.', 'Shadow Lance leaves her Exposed: hit her from behind for 6 more.'] },
  powder_baron: { sum: 'A bomber with a heavy maul.', pts: ['Facing: he walks toward his target and turns to face them.', 'Lit Keg and Powder Storm light bombs. Bombs crawl 1 hex toward the closest hero after each of his abilities.', 'A bomb explodes at the end of the next round, or as soon as it is hit: 12 to everyone next to it, 16 to him.', 'Maul Slam is Heavy. Tap a bomb to aim at it.'] },
  basilisk_matron: { sum: 'A serpent queen. Her front petrifies, her tail lashes.', pts: ['Petrifying Gaze faces the closest hero and hits everyone in her front. Each gains 1 Stone.', 'At 3 Stone you are Petrified: Staggered, and you can\'t move next round (allies can still move you). Stone never fades, so take turns being closest.', 'Tail Lash hits everyone behind her.', 'Coil Strike lunges up to 6 at the furthest hero.', 'Her sides are the safest place.'] },
  iron_warlord: { sum: 'A warlord with war drums.', pts: ['Facing: he walks toward his target and turns to face them.', 'Crushing Blow is Heavy and gives Sunder: 2 less Armor per stack. Rotate who deals damage last, or Taunt.', 'War Drums appear in the corners. Each adds 1 to his hits and heals him 1 every round. Break them.'] },
  peak_tyrant: { sum: 'A mountain king on a cliff top. He never moves.', pts: ['The outer ring is a cliff edge. Knocked past it, you fall and are defeated.', 'His blows knock you back 2. Standing behind an ally or a boulder stops it (2 damage).', 'Boulders roll 1 hex outward before each of his abilities: half your max Health and knocked back 2.', 'Ground Slam leaves him Exposed.', 'Attrition 1: everyone loses 1 Health every round.'] },
  tide_leviathan: { sum: 'A sea serpent with a rising tide.', pts: ['Blue hexes are water. Ending the round in water costs 6 Health and Staggers you.', 'The tide rises when nobody stands in front of his mouth at the end of a round.', 'Rafts drift each round and carry whoever stands on them.', 'Tentacles pull the closest hero toward them, then lash for 12.', 'Submerge: he dives and bursts up next round on the marked hex.'],
    ph: [{ t: 'Phase 2: on his back', pts: ['Only his back is dry. Falling off costs 16 Health, and you climb back on next round.', 'Crest washes one side and the spine. Deep Dive hits everyone off the spine.'] }] },
  twins: { sum: 'Two bosses, Sol and Luna, sharing one deck.', pts: ['Each card names Sol, Luna or both. The other twin Orbits: it steps toward the closest hero and hits everyone next to it for 6.', 'Bond: while the twins are within 2 hexes of each other, both are Hardened. Pull them apart.', 'Eclipse Tether: stand on the line between them to share its damage, or it snaps on everyone for 18.', 'Tap a twin to aim at it.'],
    ph: [{ t: 'When a twin falls', pts: ['The survivor keeps its Health (+24) and gains the fallen twin\'s power: Sol\'s Solar Eclipse or Luna\'s Lunar Eclipse.'] }] },
  behemoth: { sum: 'A stone giant built for a long fight.', pts: ['Plating: each plate takes 1 off every hit. A hit of 10 or more cracks one.', 'Grinding Blow is Heavy and gives Crushed: +10 to his hits on you per stack. Rotate, or Taunt.', 'Tremor: each hero\'s highest die is discarded.', 'At 2/3 and 1/3 Health his plates regrow, Attrition rises by 1, and a new card joins the deck.'] },
  mad_mage: { sum: 'The final boss: a very short wizard hungry for power. Separate him from the Orb.', pts: ['Spoilers: his next card is always shown.', 'Unsoaked meteors blast everyone and leave rocks (3 hits to break).'],
    ph: [{ t: 'Phase 1: the Charging', pts: ['Crystals grow in the corners and beam to him at the end of each round.', 'Stand in a beam to block it (2 damage), or break the crystal (3 hits). Each beam that reaches him heals him 16 and makes his hits stronger.'] },
         { t: 'Phase 2: Get Back the Orb', pts: ['He is Hardened while the Orb is on the ground. Seize the Orb on its hex.', 'The holder can use only Items and Skills, and burns more every round. Putting it down is free.', 'Sentries walk toward the Orb. If one reaches it: 20 to everyone.', 'Annihilation Beam fires through the Orb holder. Only a Sentry or a rock stops it.'] },
         { t: 'Phase 3: Unbound', pts: ['He fights with a sword and turns to face his target.', 'The outer ring is lava, and it closes in by one ring with every reshuffle. Entering lava costs 2 a hex, ending the round on it 4.', 'Meteors land on your hexes at the end of the next round. Soak them or they become rocks.', 'Arcane Bastion: break his shield in time or everyone takes 25.', 'Each rock adds 2 to his hits.'] }] }
};
if (window.SIRK && window.SIRK.v5rules) for (var _rk in window.SIRK.v5rules) RULES[_rk] = window.SIRK.v5rules[_rk];

function baseDef(F) { var pk = st().PICK, b = S.bosses.filter(function (x) { return x.id === pk; })[0]; if (b) return b; var bd = F.boss.def; return Object.getPrototypeOf(bd).id ? Object.getPrototypeOf(bd) : bd; }
function rulesHtml(bd) {
  var b = Object.getPrototypeOf(bd).id ? Object.getPrototypeOf(bd) : bd, r = RULES[b.id];
  if (!r) return '<p class="small">' + gloss(b.blurb) + '</p>';
  var s = '<p class="rsum">' + gloss(r.sum) + '</p><ul class="rpts">' + r.pts.map(function (t) { return '<li>' + gloss(t) + '</li>'; }).join('') + '</ul>';
  (r.ph || []).forEach(function (p) { s += '<h3 class="rph">' + esc(p.t) + '</h3><ul class="rpts">' + p.pts.map(function (t) { return '<li>' + gloss(t) + '</li>'; }).join('') + '</ul>'; });
  return s;
}

/* ---------- glossary: tap a term for a short definition ---------- */
var TERMS = {
  'past Armor': 'Damage past Armor ignores Armor completely.',
  'Range': 'How far an action reaches, in hexes. Range 1 means next to the target; Range 2-4 means 2 to 4 hexes away.',
  'Armor': 'Each point of Armor takes 1 off every hit you take. Armor from actions lasts until the end of the round.',
  'Energy': 'How many actions you can take this round. Every hero gets the boss card\'s Energy; most actions cost 1.',
  'Heavy': 'If more than half of a Heavy hit gets through your Armor, you are Staggered: 1 less Energy next round.',
  'Staggered': "1 less Energy next round (never more than 1). Blast Shield stops every source; Iron Pauldron stops Heavy hits.",
  'Cleave': 'Hits the target and every other hero in front of the boss, within its range.',
  'Opening': 'After this attack the boss is Exposed until the end of the next round: it doesn\'t turn on reveal, and each hero\'s first attack from its rear deals the Opening number more.',
  'Exposed': 'Until the end of the next round the boss doesn\'t turn on reveal, and each hero\'s first attack from its rear deals more.',
  'Linger': 'A boss card that resolves again: it waits beside the deck and acts again right after the next card.',
  'Echo': 'Your action resolves again at the start of next round, before anyone acts (its die stays parked on it).',
  'Charge': 'Once a round you may park a die on a Charge action (no Energy). Until the end of the round, its number adds to the die you pay with.',
  'Chain': 'You can use it again this round with a die showing the same number.',
  'Countdown': 'Park dice on it (no Energy) to add up their numbers over any number of rounds. When the total reaches the cost, Resolve it.',
  'Stack': 'A token on a hero, up to 3. Blight, Shadow, Stone, Sunder and Crushed are all Stacks. FADES: lose 1 in a round you gain none. BURSTS: at 3 it goes off, and you go back to 0.',
  'Blight': 'A Stack that fades and bursts. While you have any, healing on you is halved. Burst: you are Overcome, so you take damage and are Staggered.',
  'Shadow': 'A Stack that bursts, from soaking. Burst: you are Eclipsed, so you take damage and she heals.',
  'Stone': "A Stack that bursts. Burst: you are Petrified, so you are Staggered and can't move next round (others can still move you).",
  'Sunder': 'A Stack that fades. 2 less Armor for each. Below 0 Armor you take extra damage.',
  'Steady': "Nothing can push, pull or knock you back until the end of the round. You can still move yourself.",
  'Interrupt': 'Before the boss acts, land one single hit of that number or more on it. The attack still happens, but weaker: the card says what it loses. Hardened, Plating and the like don\'t lower the hit for this.',
  'Rock': 'Terrain. Nobody walks through it. A marked line stops at it, then the rock breaks. A boss that charges into it takes damage.',
  'Hardened': 'Every hit on it is halved, rounded down. A 1-damage hit does nothing. It is never halved twice.',
  'Attrition': 'Every hero loses that much Health at the end of each round, past Armor.',
  'Taunt': 'Boss abilities that target one hero target you instead this round.',
  'soak': 'Stand on a soak token when the card resolves to take its soak damage. If nobody does, it blasts everyone.',
  'split': 'Split damage is shared between the target and everyone next to them. A lone target takes double.',
  'Facing': 'The boss turns toward its target. Its front is tinted red and its rear green on the board.',
  'Crushed': 'A Stack that fades. His hits on you deal more for each.',
  'Plating': 'Each plate takes 1 off every hit on him. A single hit of 10 or more cracks a plate.',
  'Tremor': 'Each hero\'s highest die goes straight to the discard.',
  'Shuffle': 'After this card the boss deck is reshuffled, so every card can come up again.',
  'knock back': 'Pushed straight away from the boss. Anything in the way stops you and deals 2 damage.',
  'Party Count': 'Scales with the number of heroes.',
  'Capstone': 'A signature action. Each hero can bring only one.',
  'Consumable': 'Used up when used. A hero brings one stack of up to 4 copies.',
  'color bonus': 'Red, yellow and blue dice. An action with (+R), (+Y) or (+B) gets that bonus when you pay with a die of that color: (+2R) means +2 with a red die. Red is for attacks, yellow for moving, blue for defense and support. A Wild die counts as every color.',
  'lowest Health': 'The hero with the least Health when the boss acts is the target (ties: the players choose). Heal up or Taunt to protect them.',
  'Starstruck': 'After soaking, you take double from the next soak until the end of the next round.'
};
var TERMRE = new RegExp('\\b(' + Object.keys(TERMS).sort(function (a, b) { return b.length - a.length; }).map(function (k) { return k.replace(/ /g, '\\s'); }).join('|') + ')(s|ed|es)?\\b', 'g');
function gloss(text) { return colorize(esc(text).replace(TERMRE, function (m, k, suf) { var key = Object.keys(TERMS).filter(function (t) { return t.toLowerCase() === k.toLowerCase().replace(/\s/g, ' '); })[0]; return '<span class="term" data-do="uiterm" data-a="' + key + '">' + k + (suf || '') + '</span>'; })); }
var CNAME = { R: 'red', Y: 'yellow', B: 'blue' }, DLAB = { G: 'hi', T: 'HI', S: 'lo', L: 'LO' };      // special dice: no color bonus
function colorize(h) { return h.replace(/\((\+\d*)([RYB])\)/g, function (m, n, c) { return '<span class="cb c' + c + '" data-do="uiterm" data-a="color bonus">(' + n + c + ')</span>'; }); }
function bonusColors(a) { var o = {}; (a.t || '').replace(/\(\+\d*([RYB])\)/g, function (m, c) { o[c] = 1; }); return o; }
H.uiterm = function (k) { U.term = k; };
H.uitermx = function () { U.term = null; };
function termSheet() { return U.term && TERMS[U.term] ? '<div class="veil" data-do="uitermx"><div class="sheet"><h2>' + esc(U.term.charAt(0).toUpperCase() + U.term.slice(1)) + '</h2><p>' + esc(TERMS[U.term]) + '</p><button data-do="uitermx">OK</button></div></div>' : ''; }

/* ---------- new mechanics: one guide bubble the first time a Campaign fight has each ---------- */
function mechList(F) {
  var bc = bossCards(F.boss.def), b = bc.b, cs = bc.cards, js = JSON.stringify(cs.map(function (c) { return c.ops; })), ph = b.phases || [];
  function card(f) { return cs.some(f); }
  function op(n) { return js.indexOf('"' + n + '"') >= 0; }
  var L = [];
  function m(id, on, name, text) { if (on) L.push({ id: id, name: name, text: text }); }
  m('phases', ph.length || b.back || b.twins, 'Phases', "This boss fights in phases. When its Health reaches 0, the round ends and a new phase starts with new cards and rules.\n\nCheck Rules when it changes.");
  m('facing', b.facing || ph.some(function (p) { return p.facing; }), 'Facing', "This boss turns to face its target. Red-tinted hexes are its front, green-tinted hexes its rear.\n\nMany attacks only hit its front, so attack from behind.");
  m('cleave', op('cleave'), 'Cleave', "A Cleave hits the target and every other hero in front of the boss.\n\nSpread out, or stand to its side.");
  m('heavy', op('heavy'), 'Heavy hits', "If more than half of a Heavy hit gets through your Armor, you are Staggered: 1 less Energy next round.\n\nRaise your Armor when one is coming.");
  m('opening', card(function (c) { return c.opening; }) || op('submerge') || op('bastion'), 'Openings', "After some attacks the boss is Exposed until the end of the next round.\n\nEach hero's first attack from behind it deals extra damage.");
  m('marks', card(function (c) { return c.mark; }), 'Marked hexes', "Some cards turn hexes red when they are revealed.\n\nAnyone on a red hex when the boss acts takes damage. Step off first.");
  m('rocks', b.rocks, 'Rocks', "A rock stops a marked line, so you can hide behind one. Then it breaks.\n\nIf the boss charges into a rock, he takes damage. Tempt him.");
  m('interrupt', card(function (c) { return c.interrupt; }), 'Interrupt', "Some attacks show Interrupt and a number. Land one single hit that big before the boss acts, and the attack is weaker.\n\nStack your bonuses on one hero.");
  m('linger', card(function (c) { return c.linger; }), 'Linger', "A Lingering card acts again after the next card.\n\nWatch out for this round's danger and last round's.");
  m('split', op('split'), 'Split damage', "Split damage is shared by the target and every hero next to them.\n\nA hero standing alone takes double. Stand together for these.");
  m('soak', card(function (c) { return c.soak || c.soakN || c.meteorReveal || c.tetherReveal; }), 'Soaks', "Soak tokens must be covered. A hero standing on one takes its soak damage.\n\nIf nobody does, it blasts everyone for more.");
  m('safe', card(function (c) { return c.safe; }), 'Lava floor', "Each card makes some hexes safe (green).\n\nWhen it acts, everyone off the safe hexes takes lava damage and is Staggered: 1 less Energy next round.");
  m('wind', b.wind, 'Wind', "The wind blows one way. Shaded hexes are downwind of the boss.\n\nHeroes downwind take much more damage and get blown away.");
  m('hard', b.herd || b.hardened || b.shatter, 'Hardened', "While Hardened, every hit on the boss is halved, rounded down.\n\nIts Rules say how to break it.");
  m('blight', js.indexOf('blight') >= 0, 'Blight', "Blight is a Stack: up to 3 tokens. Any Blight halves your healing.\n\nIt fades by 1 in a round without new Blight. At 3 it bursts: damage, and you are Staggered.");
  m('stone', b.stone, 'Stone', "Stone is a Stack: up to 3 tokens. At 3 it bursts: you are Staggered and can't move next round.\n\nStone never fades, so take turns being closest.");
  m('sunder', js.indexOf('sunder') >= 0, 'Sunder', "Sunder is a Stack: up to 3 tokens, each taking 2 Armor. It fades by 1 in a round without new Sunder.\n\nRotate who gets hit, or Taunt.");
  m('attrition', b.attrition || (b.stages || []).length, 'Attrition', "Every hero loses Health at the end of each round, past Armor.\n\nLong fights wear you down.");
  m('drums', b.drums, 'War Drums', "War Drums appear in the corners. Each makes his hits stronger and heals him.\n\n3 hits break one, whatever the damage. Tap one to aim at it.");
  m('bombs', b.bombs, 'Bombs', "Bombs crawl toward the closest hero. They explode at the end of the next round, or when hit.\n\nTap one to aim at it.");
  m('shore', b.shore, 'Water and coves', "The outer ring is water. End a round in it and you lose Health and are Staggered.\n\nHe hunts from six coves. After Breach he is stranded on land for a round: get behind him.");
  m('tide', b.tide, 'Tide and rafts', "Ending the round in water costs Health and Staggers you.\n\nRafts drift and carry you. Tentacles pull heroes in.");
  m('knock', b.mountain || op('kb'), 'Knockback', "His blows knock heroes straight back. Past the cliff edge is a fall.\n\nKeep an ally or a boulder behind you.");
  m('plating', b.plating, 'Plating', "Plates take 1 off every hit. Only hits of 10 or more crack them.\n\nSave up for big attacks.");
  m('tremor', card(function (c) { return c.tremor; }), 'Tremor', "On some reveals, each hero's highest die is discarded.\n\nPlan with what is left.");
  m('twins', b.twins, 'Twin bosses', "Two bosses share one deck. While they stand within 2 of each other, both are Hardened: every hit is halved.\n\nPull them apart. Tap a twin to aim at it.");
  m('crystals', ph.some(function (p) { return p.beams; }), 'Crystal beams', "Crystals in the corners beam to the boss at the end of each round.\n\nStand in a beam's line to block it, or break the crystal (3 hits).");
  m('orb', ph.some(function (p) { return p.orbPhase; }), 'The Orb', "In phase 2 he is Hardened unless a hero holds the Orb. Seize it on its hex.\n\nIt burns its holder more every round.");
  m('lavarows', ph.some(function (p) { return p.lava; }), 'Closing lava', "In phase 3, the outer ring is lava. Every time he reshuffles his deck, it closes in by one ring.\n\nFinish him while there is floor left.");
  m('rocks', b.meteorRocks, 'Meteor rocks', "An unsoaked meteor leaves a rock.\n\nRocks are terrain and take 3 hits to break.");
  return L;
}

/* ---------- tutorial (Campaign): a highlight on one spot and a speech bubble ---------- */
function tutCtx() {
  var s = st(), c = C(), F = s.F, scr = s.V === 'fight' && F ? 'fight' : (U.mode === 'camp' && !c.started && !c.fights) ? 'setup' : (s.V === 'loot' && s.LOOT) ? 'loot' : U.screen;
  return { s: s, c: c, F: F, scr: scr, first: !c.fights, calm: F && F.phase === 'act' && !F.mode && !F.place.length && !s.ASK };
}
function guide(x) {      // the first turn's guided move: the chosen hero, still on the edge, with a move action and an odd die
  if (x.scr !== 'fight' || !x.first || !x.F || x.F.phase !== 'act' || x.F.round !== 1 || x.s.ASK) return null;
  var F = x.F, c = F.chars[F.sel.ci]; if (!c || c.hp <= 0 || c.moved || c.energy <= 0 || X.dist(c.pos, F.boss.pos) <= 1) return null;
  var id = c.acts.indexOf('dashing_shoes') >= 0 ? 'dashing_shoes' : null; if (!id) return null;
  var odd = c.hand.filter(function (d) { return d.v % 2; }), y = odd.filter(function (d) { return d.c === 'Y'; });
  if (!odd.length) return null;
  return { id: id, n: A[id].n, odd: y[0] || odd[0], ydie: !!y.length };
}
var TUT = [
  { id: 'setup', when: function (x) { return x.scr === 'setup'; }, sel: '#app .panel', text: "Welcome to Tales of Sirk!\n\nChoose your heroes. Pick a class for each one (up to 4).\n\nEach class plays differently, and its role is written under it. Tap Begin the adventure when you're ready." },
  { id: 'welcome', act: true, when: function (x) { return x.scr === 'world' && x.first && !U.sheet; }, sel: '.node[data-a=slime]', text: "This is the map. Each land holds the bosses of one Tier, and the path winds all the way down to the Wee Wizard's tower.\n\nBeat a boss to open the next Tier. Tap the Giant Slime to start." },
  { id: 'bosssheet', act: true, when: function (x) { return x.scr === 'world' && x.first && U.sheet === 'boss'; }, sel: '.veil .sheet', text: "This is the boss: its Health, how it fights and what it drops.\n\nTap Fight when you're ready." },
  { id: 'arena', when: function (x) { return x.scr === 'fight' && x.first && x.F.phase === 'reveal' && x.F.round === 0; }, sel: '#fstage', btn: "We're in place", text: "This is the arena. The boss stands in the middle, and your heroes are numbered.\n\nTap a hero, then a glowing hex on the edge, to place them. Tap the button below when everyone is ready." },
  { id: 'reveal', act: true, when: function (x) { return x.scr === 'fight' && x.first && x.F.phase === 'reveal' && x.F.round === 0; }, sel: '#fdock button', text: "Every round starts with the boss's next attack card.\n\nTap here to reveal it." },
  { id: 'card', when: function (x) { return x.scr === 'fight' && x.first && x.calm; }, sel: '#fcard', text: "This is the boss's attack for this round. It shows what the attack does, its Energy and its target.\n\nThe boss acts after your turn, so plan around it." },
  { id: 'energy', when: function (x) { return x.scr === 'fight' && x.first && x.calm; }, sel: '#fchars', text: "These are your heroes, with their Health, Energy and Armor.\n\nEveryone gets the card's Energy this round. Most actions cost 1 Energy. Tap a tab to switch heroes." },
  { id: 'roles', when: function (x) { return x.scr === 'fight' && x.first && x.calm; }, sel: '#fchars', text: function (x) { return 'Your team:\n\n' + x.F.chars.map(function (c) { return c.name + (c.name !== c.cls ? ' (' + c.cls + ')' : '') + ': ' + (ROLES[c.cls] ? ROLES[c.cls][0] : c.cls) + '.'; }).join('\n') + '\n\nLean into those roles when you pick actions.'; } },
  { id: 'dice', when: function (x) { return x.scr === 'fight' && x.first && x.calm; }, sel: '#fdice', text: "These are this hero's dice for the round. Each die has a number and a color.\n\nTap a die, then tap an action to use it. The tag on an action shows which dice it takes, like [Any] or [4-]." },
  { id: 'colors', when: function (x) { return x.scr === 'fight' && x.first && x.calm; }, sel: '#fdice', text: "Die colors give bonuses. Red is for attacks, yellow for moving, and blue for defense and support.\n\nAn action marked (+R), (+Y) or (+B) gets a bonus when you pay with that color. For example, Iron Sword with a red 3 deals 4." },
  { id: 'costs', when: function (x) { return x.scr === 'fight' && x.first && x.calm; }, sel: '#factions', text: "How to read costs:\n\n[Any]: any die.\n[Odd] or [Even]: an odd or even number.\n[4+]: 4 or higher. [4-]: 4 or lower.\n[6]: exactly a 6.\n[Doubles]: two dice with the same number." },
  { id: 'acts', when: function (x) { return x.scr === 'fight' && x.first && x.calm; }, sel: '#factions .act', text: "These frames are your hero's actions. Hold one to read what it does. Weapons hit the boss when it is in Range. Range 1 means next to it.\n\nStrike and Swift Step in the bottom row take any die, but they are weak. The Consumable sits beside them." },
  { id: 'mv1', act: true, when: function (x) { var g = guide(x); return g && !x.F.sel.dice.length && !x.F.mode; }, sel: function (x) { return '#fdice [data-a="' + guide(x).odd.id + '"]'; }, text: function (x) { var g = guide(x); return 'Heroes start on the edge, so most first turns begin with a move.\n\n' + g.n + ' takes an odd die' + (g.ydie ? '. A yellow one moves you 1 further' : '') + '. Tap this die.'; } },
  { id: 'mv2', act: true, when: function (x) { var g = guide(x); return g && x.F.sel.dice.length === 1 && g.odd && !x.F.mode && x.F.chars[x.F.sel.ci].hand.some(function (d) { return d.id === x.F.sel.dice[0] && d.v % 2; }); }, sel: function (x) { return '#factions [data-do=use][data-a="' + guide(x).id + '"]'; }, text: function (x) { return 'Now tap ' + guide(x).n + '.'; } },
  { id: 'mv3', act: true, when: function (x) { return x.scr === 'fight' && x.first && x.F.round === 1 && x.F.mode && x.F.mode.k === 'move'; }, sel: '#fstage', with: '#fprompt', text: "Tap a glowing hex toward the boss. Tap it again, or tap Move here, to confirm.\n\nYou don't have to use the whole move: tap Done to stop early." },
  { id: 'mv4', when: function (x) { var c = x.F && x.F.chars[x.F.sel.ci]; return x.scr === 'fight' && x.first && x.calm && x.F.round === 1 && c.moved && c.energy > 0; }, sel: '#factions', text: "Nice! Now spend the Energy you have left on an attack.\n\nTap a die that fits your weapon's cost, then tap the weapon. If the boss is still out of Range, move again.\n\nThen switch to your other heroes with the tabs on the left." },
  { id: 'countdown', when: function (x) { return x.scr === 'fight' && x.calm && (x.first && !X.V5 ? cdHero(x.F) : true); }, sel: function (x) { return x.first && !X.V5 ? '#factions .act.cdact' : '#fbg'; }, text: function (x) { return X.V5 ? "This bar is your hero's Class Active, a [12!] Countdown. A cost with ! adds up: park dice on it for free, over as many rounds as you like. Dice you don't spend park here by themselves at the end of each round.\n\nWhen it's full, tap Resolve to use it for free.\n\nYour class also has a Class Passive that is always on. Hold the bar to read both." : x.first ? 'A cost with ! is a Countdown, like [7!].\n\nTap a die, then tap the Countdown to park it there for free. Its total adds up over as many rounds as you like. When it reaches the number, tap it again to use it (1 Energy).\n\nIt is a good use for dice nothing else wants.' : 'A cost with ! is a Countdown, like [7!].\n\nPark dice on it for free to add up their numbers. When the total reaches the number, use it.\n\nEvery hero\'s ' + ((window.SIRK && window.SIRK.v5) ? 'class active' : 'background') + ' works this way: the bar above your actions. Park adds the chosen die, and Go uses it for free. Its passive gives you an extra die when its condition is met.'; } },
  { id: 'bgcd', when: function (x) { return x.scr === 'fight' && !x.first && x.calm && x.c.tut.countdown === 'first'; }, sel: '#fbg', text: (window.SIRK && window.SIRK.v5) ? "New this fight: your hero's class active.\n\nIt is the bar above your actions: a [12!] Countdown. Dice you don't spend park on it at the end of each round, and you can park more any time. When it is full, Resolve uses it for free." : "New this fight: your hero's background.\n\nIt is the bar above your actions: a Countdown like the one you used. Park adds the chosen die, and Go uses it for free. Its passive rolls you an extra die when its condition is met." },
  { id: 'bot', when: function (x) { return x.scr === 'fight' && x.first && x.calm; }, sel: '[data-do=uihint]', text: "Not sure what to do? Tap Hint. It shows the die and action the bot would pick, and why.\n\nThe bot can also play one hero, or everyone, for you." },
  { id: 'endturn', when: function (x) { return x.scr === 'fight' && x.first && x.calm; }, sel: '#fdock button', text: "When everyone is done, tap here and the boss acts.\n\nUnused dice and Energy don't carry over. The button shows how much Energy is still unused." },
  { id: 'recap1', when: function (x) { return x.scr === 'fight' && x.first && U.recap && x.F.phase === 'reveal' && !x.s.ASK; }, sel: '.recap', text: "The boss acted. This box shows what it did, to whom, and why.\n\nRead it, then reveal the next card. Keep going until the boss falls!" },
  { id: 'won', act: true, when: function (x) { return x.scr === 'fight' && x.first && x.F.phase === 'won'; }, sel: '#fdock button', text: "Victory! Tap here to see what your heroes found." },
  { id: 'loot', when: function (x) { return x.scr === 'loot'; }, sel: '#app .panel', text: "Loot goes into the party's shared stash.\n\nBack on the map, the Camp is now open. That is where you equip it." },
  { id: 'campopen', act: true, when: function (x) { return x.scr === 'world' && campOpen() && !U.sheet; }, sel: '[data-do=uinav][data-a=party]', text: "The Camp is open!\n\nTap Camp to choose what your heroes bring into the next fight." },
  { id: 'loadout', when: function (x) { return x.scr === 'party' && U.hero == null; }, sel: '.hgrid', text: "This is your party. Tap a hero to open their screen.\n\nEach hero brings up to 5 actions and 1 Consumable stack. Tap an action frame to swap it for something from the shared stash." },
  { id: 'townopen', act: true, when: function (x) { return x.scr === 'world' && townOpen() && !U.sheet; }, sel: '[data-do=uinav][data-a=town]', text: "You beat two bosses, so the Town Hub is open!\n\nTrade in actions you don't need for gear, stats, potions and dice." },
  { id: 'town', when: function (x) { return x.scr === 'town' && !U.townLoc; }, sel: '.townmap', text: "This is the town. Tap a place to visit it.\n\nPlaces with a lock open later: the shops with Tier 3, the Gambler's Den with Tier 4." },
  { id: 'town2', when: function (x) { return x.scr === 'town' && !!U.townLoc; }, sel: '#town-svc', text: "Pick who is buying and what to buy.\n\nThen tick actions from the shared stash to trade in. Their Gold values pay the price, and no change is given." }
];
function paras(t) { return String(t).split('\n\n').map(function (p) { return '<p>' + esc(p).replace(/\n/g, '<br>') + '</p>'; }).join(''); }
function coach() {
  var old = document.getElementById('coach'); if (old) old.parentNode.removeChild(old);
  U.coachSel = null;
  if (U.mode !== 'camp' || !U.mode) return;
  var c = C(); if (!c.tut) c.tut = {}; if (c.tut.off || U.screen === 'title') return;
  var x = tutCtx();
  if (U.tutShown && U.tutShown.indexOf('m_') !== 0) { var sh = TUT.filter(function (t) { return t.id === U.tutShown; })[0]; if (sh && sh.act && !sh.when(x)) { c.tut[sh.id] = 1; X.save(); } }
  var steps = TUT;
  if (x.scr === 'fight' && !x.first && x.F.round <= 1 && (x.F.phase === 'reveal' || x.calm)) steps = TUT.concat(mechList(x.F).map(function (mm) { return { id: 'm_' + mm.id, sel: '#fstage', title: 'New: ' + mm.name, text: mm.text, when: function () { return true; } }; }));
  var step = steps.filter(function (t) { return !c.tut[t.id] && t.when(x); })[0]; U.tutShown = step ? step.id : null;
  if (!step || x.s.ASK || (U.sheet && U.sheet !== 'boss')) return;
  var sel = typeof step.sel === 'function' ? step.sel(x) : step.sel, txt = typeof step.text === 'function' ? step.text(x) : step.text;
  var el = document.querySelector(sel); if (!el) return;
  try { el.scrollIntoView({ block: 'nearest' }); } catch (e) { /* old browser */ }
  var box = document.createElement('div'); box.id = 'coach';
  box.innerHTML = '<div class="coachhole"></div><div class="coachtip"><b class="who">' + esc(step.title || 'Sirk Guide') + '</b>' + paras(txt) + '<div class="row spread">' +
    (step.act ? '<span class="small muted">Tap the highlighted spot.</span>' : '<button class="primary mini" data-do="uitut" data-a="' + step.id + '">' + esc(step.btn || 'Got it') + '</button>') + '<button class="mini ghost" data-do="uitutoff">Skip the tutorial</button></div></div>';
  document.body.appendChild(box); U.coachSel = sel; U.coachWith = step.with || null; placeCoach(); setTimeout(placeCoach, 230);      // again after a sheet slides up
}
function placeCoach() {
  var box = document.getElementById('coach'); if (!box || !U.coachSel) return;
  var el = document.querySelector(U.coachSel), hole = box.firstChild, tip = box.lastChild; if (!el) return;
  var r = el.getBoundingClientRect(), w2 = U.coachWith && document.querySelector(U.coachWith), r2 = w2 && w2.getBoundingClientRect();
  if (r2 && r2.height > 0) r = { left: Math.min(r.left, r2.left), right: Math.max(r.right, r2.right), top: Math.min(r.top, r2.top), bottom: Math.max(r.bottom, r2.bottom), width: Math.max(r.right, r2.right) - Math.min(r.left, r2.left) };      // light up a second element too (the move prompt with Done)
  var vh = window.innerHeight, top = Math.max(4, r.top - 4), bot = Math.min(vh - 4, r.bottom + 4);
  hole.style.left = (r.left - 4) + 'px'; hole.style.width = (r.width + 8) + 'px'; hole.style.top = top + 'px'; hole.style.height = Math.max(10, bot - top) + 'px';
  var th = tip.offsetHeight || 140, below = vh - bot, above = top;
  if (below >= th + 14) tip.style.top = (bot + 10) + 'px';      // room under the highlight
  else if (above >= th + 14) tip.style.top = (top - th - 10) + 'px';      // room over it
  else if (below >= above) tip.style.top = Math.max(8, vh - th - 8) + 'px';      // no room either side: the bigger side, as clear of it as possible
  else tip.style.top = '8px';
}
document.addEventListener('scroll', placeCoach, true);
window.addEventListener('resize', placeCoach);
H.uitut = function (id) { C().tut = C().tut || {}; C().tut[id] = id === 'countdown' && firstFight() && !X.V5 ? 'first' : 1; X.save(); };
H.uitutoff = function () { C().tut = C().tut || {}; C().tut.off = true; X.save(); };
H.uitutreset = function () { C().tut = {}; X.save(); U.screen = 'world'; try { localStorage.removeItem('sirk-app-nonag'); } catch (e) { /* no storage */ } };

/* ---------- render ---------- */
function render() {
  var s = st(), app = document.getElementById('app');
  if (s.V === 'fight' && s.F) { U.screen = 'fight'; fightRender(s.F); coach(); return; }
  document.body.classList.remove('fightmode');
  if (U.screen === 'fight') U.screen = 'world';
  var html;
  if (!U.mode || U.screen === 'title') html = titleHtml();
  else if (s.V === 'loot' && s.LOOT) html = lootHtml();
  else if (U.mode === 'camp' && !C().started && !C().fights) html = setupHtml();
  else if (U.screen === 'party' && campOpen()) html = partyHtml();
  else if (U.screen === 'town' && townOpen()) html = townScreen();
  else html = worldHtml();
  if (U.mode && U.screen !== 'title' && !(s.V === 'loot' && s.LOOT) && !(U.mode === 'camp' && !C().started && !C().fights)) html += navHtml();
  if (U.screen !== 'party' || U.hero == null) U.tip = null;
  app.innerHTML = html + '<div id="ftip">' + plainTip() + '</div>' + overlays();
  if (U.screen !== 'world' || U.sheet) U.mapAt = U.screen === 'world' && U.mapAt; else if (!U.mapAt) { U.mapAt = true; var mf = document.getElementById('mfront'); if (mf) try { mf.scrollIntoView({ block: 'center' }); } catch (e) { /* old browser */ } }
  coach();
}
window.SIRKUI = { render: render, U: U };
try { var m0 = localStorage.getItem('sirk-app-mode'); if (m0 && MODES[m0]) { U.mode = m0; X.useSave(MODES[m0].key); U.screen = 'title'; } } catch (e) { /* no storage */ }
render();
})();
