/* Sirk Companion: the Town Hub, loot and boss guide for playing at the table. It never plays the game for you: dice, board and turns stay on the table.
   Data: ../data.js + ../v5data.js (prices, items, bosses) and guide.js (wording, made by tools/bossbook/build.js). State: C, saved on this phone. */
(function () {
'use strict';
var S = window.SIRK, A = S.actions, G = window.SIRK_GUIDE, KEY = 'sirk-companion-v1', CLS = Object.keys(G.classes), DN = { R: 'red', Y: 'yellow', B: 'blue', W: 'Wild' };
var C = null, UNDO = [], U = { buyer: 0, sheet: null, loot: null, peek: {}, tt: 0 };
function $(id) { return document.getElementById(id); }
function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function rnd(n) { return Math.floor(Math.random() * n); }
function boss(id) { return S.bosses.filter(function (b) { return b.id === id; })[0]; }
function guide(id) { return G.bosses.filter(function (b) { return b.id === id; })[0]; }

/* ---------- state ---------- */
function fresh() { return { v: 1, heroes: [], bag: [], cons: {}, wins: {}, found: {}, rows: {}, open: 0 }; }
function hero(n, cls, tier) { var ids = S.v5kit(cls, tier || 1); return { n: n || cls, cls: cls, gold: 0, pit: 0, guild: 0, dice: { R: 5, Y: 5, B: 5 }, load: ids.map(function (id) { return { id: id }; }), con: null }; }
function good(c) { return !!(c && c.v === 1 && Array.isArray(c.heroes) && Array.isArray(c.bag) && c.heroes.every(function (h) { return h && G.classes[h.cls] && Array.isArray(h.load) && h.dice && typeof h.gold === 'number'; }) && c.wins && c.cons && c.found && c.rows); }
function clean(c) { var ok = function (x) { return x && A[x.id] && G.acts[x.id]; }; c.bag = c.bag.filter(ok); c.heroes.forEach(function (h) { h.load = h.load.filter(ok); if (h.con && !G.acts[h.con.id]) h.con = null; }); Object.keys(c.rows).forEach(function (k) { c.rows[k] = c.rows[k].filter(function (id) { return G.acts[id]; }); }); return c; }
function load() { try { var c = JSON.parse(localStorage.getItem(KEY)); if (good(c)) return clean(c); } catch (e) { /* start fresh */ } return fresh(); }
function save() { try { localStorage.setItem(KEY, JSON.stringify(C)); } catch (e) { toast('This browser can’t save. Keep the page open.'); } }
/* every change goes through act(), so Undo always works */
function act(msg, f) { var was = JSON.stringify(C), r = f(); if (r === false) return; UNDO.push(was); if (UNDO.length > 40) UNDO.shift(); fill(); save(); U.sheet = null; render(); if (msg || r) toast(r || msg, true); }
function toast(t, undo) { var e = $('toast'); e.innerHTML = '<span>' + t + '</span>' + (undo ? '<button data-do="undo">Undo</button>' : ''); e.hidden = false; clearTimeout(U.tt); U.tt = setTimeout(function () { e.hidden = true; }, undo ? 7000 : 4000); }

/* ---------- rules ---------- */
function beaten() { return Object.keys(C.wins).filter(function (id) { return C.wins[id]; }).length; }
function tierOpen(t) { return t <= 1 && (t === 0 || !!C.wins.slime) || C.open >= t || S.bosses.some(function (b) { return b.tier >= t - 1 && b.tier < 6 && C.wins[b.id]; }); }
function hubOpen() { return C.open >= 2 || beaten() >= 2; }
function gold(id) { return S.gold[A[id].tier] || 0; }
function kind(id) { return G.acts[id].k; }
function lockedTo(id) { return A[id].cap && CLS.indexOf(A[id].cls) >= 0 ? A[id].cls : null; }
function canPip(x) { var a = A[x.id]; return !x.pip && a.type !== 'Trinket' && a.type !== 'Cons' && !a.cap && a.tier >= 1 && a.tier <= 5; }
function whyNot(h, id) {      // why a hero can't bring this action
  if (h.load.length >= 5) return h.n + ' already brings 5 actions.';
  if (lockedTo(id) && lockedTo(id) !== h.cls) return G.acts[id].n + ' is a Capstone for the ' + lockedTo(id) + ' only.';
  if (kind(id) === 'Trinket' && h.load.some(function (x) { return kind(x.id) === 'Trinket'; })) return 'A hero brings at most 1 Trinket.';
  if (kind(id) === 'Capstone' && h.load.some(function (x) { return kind(x.id) === 'Capstone'; })) return 'A hero brings at most 1 Capstone.';
  return '';
}
function stat(h) { var s = { hp: S.baseHealth + 10 * h.pit, int: h.guild, armor: 0 }; h.load.forEach(function (x) { var e = A[x.id].fx && A[x.id].fx.eq; if (e) ['hp', 'int', 'armor'].forEach(function (k) { s[k] += e[k] || 0; }); }); return s; }
function owned() { return C.heroes.reduce(function (l, h) { return l.concat(h.load); }, C.bag).map(function (x) { return x.id; }); }
function team() { return C.heroes.reduce(function (n, h) { return n + h.gold; }, 0); }
function pay(h, cost) {      // the buyer pays first; teammates cover the rest
  if (team() < cost) return null; var left = cost, who = [];
  [h].concat(C.heroes.filter(function (x) { return x !== h; })).forEach(function (x) { var p = Math.min(x.gold, left); if (p) { x.gold -= p; left -= p; if (x !== h) who.push(esc(x.n) + ' chipped in ' + p); } });
  return who.length ? ' ' + who.join(', ') + '.' : '';
}
/* shops: face-up rows, each dealt from a deck of every copy the team doesn't own (Rulebook 11) */
var ROWS = { g3: ['Tier 3 class gear', 3], t3: ['Tier 3 Trinket', 1], g5: ['Tier 5 class gear', 3], t5: ['Tier 5 Trinket', 1], c3: ['Tier 3 Class Specialties', 3], i3: ['Tier 3 any-class actions', 3], c5: ['Tier 5 Class Specialties', 3], i5: ['Tier 5 any-class actions', 3] };
var SHOPS = { store: ['g3', 't3', 'g5', 't5'], specialty: ['c3', 'i3', 'c5', 'i5'] };
function deck(k) {
  var t = +k[1], d = [], own = owned(), add = function (id, n) { while (n--) d.push(id); };
  if (k[0] === 'i') S.v5shop.ideas.forEach(function (id) { add(id + '_s' + t, S.v5shop.ideaCopies); });
  else if (k[0] === 'c') S.v5shop.combos.forEach(function (id) { add(id + '_s' + t, S.v5shop.comboCopies); });
  else {
    var ids = Object.keys(G.acts).filter(function (id) { var a = A[id]; return a.tier === t && a.type !== 'Cons' && !a.shop && !a.v4only && (a.type === 'Trinket') === (k[0] === 't'); });
    if (k[0] === 't') ids.forEach(function (id) { if (A[id].cls === 'all') add(id, S.v5store.trinketCopies); });
    else { var cl = C.heroes.map(function (h) { return h.cls; }); cl = cl.concat(cl.filter(function (c, i) { return cl.indexOf(c) === i; })); cl.forEach(function (c) { ids.forEach(function (id) { if (A[id].cls === c || A[id].cls === 'all') add(id, 1); }); }); }
  }
  own.forEach(function (id) { var i = d.indexOf(id); if (i >= 0) d.splice(i, 1); }); return d;
}
function deal(k, again) {
  var d = deck(k), row = [], size = ROWS[k][1];
  if (!again) (C.rows[k] || []).forEach(function (id) { var i = d.indexOf(id); if (i >= 0) { d.splice(i, 1); row.push(id); } });
  while (row.length < size && d.length) { var nw = d.filter(function (id) { return row.indexOf(id) < 0; }), id = (nw.length ? nw : d)[rnd(nw.length || d.length)]; d.splice(d.indexOf(id), 1); row.push(id); }
  C.rows[k] = row;
}
function fill() { if (C.heroes.length) Object.keys(ROWS).forEach(function (k) { if (tierOpen(+k[1])) deal(k); }); }

/* ---------- pieces ---------- */
function go(h) { if (location.hash === '#' + h) render(); else location.hash = h; }
var GAME = '<button data-do="game" aria-label="Open the phone game">Phone game</button>';
function top(t, back, right) { return '<header class="top">' + (back ? '<button class="back" data-do="go" data-a="' + back + '" aria-label="Back">←</button>' : '') + '<h1>' + t + '</h1>' + (right || '') + '</header>'; }
function coin(n) { return '<span class="coin">' + n + ' Gold</span>'; }
function en(n) { var s = ''; for (var i = 0; i < n; i++) s += '<i></i>'; return '<span class="en" role="img" aria-label="' + n + ' Energy">' + s + '</span>'; }
function pip(x) { return x.pip ? ' <span class="dot d' + x.pip + '" role="img" aria-label="' + DN[x.pip] + ' pip"></span>' : ''; }
function info(id, x) {
  var a = G.acts[id], who = CLS.indexOf(A[id].cls) >= 0 && (A[id].cap || A[id].shop) ? ' · ' + A[id].cls : '';
  return '<div class="hd"><b>' + esc(a.n) + (x ? pip(x) : '') + '</b><span class="mt">' + a.k + who + '</span></div><div class="mt">' + (a.c ? '<b>' + a.c + '</b>' + (a.e === 0 ? ' Free' : a.e === 2 ? ' 2 Energy' : '') + (a.r ? ' · ' + a.r : '') : a.k === 'Capstone' ? 'Upgrades a class power' : 'Always on') + '</div><div>' + a.t + '</div>';
}
function item(x, d, a, b) { return '<button class="it" data-do="' + d + '" data-a="' + a + '" data-b="' + b + '">' + info(x.id, x) + '</button>'; }
function chips(act) { return '<div class="chips" role="group" aria-label="Who is buying?">' + C.heroes.map(function (h, i) { return '<button style="--hc:' + G.classes[h.cls].color + '" data-do="buyer" data-a="' + i + '" aria-pressed="' + (i === U.buyer) + '">' + esc(h.n) + '<br><small>' + h.gold + ' Gold</small></button>'; }).join('') + '</div>'; }
function pool(h) { return '<div class="pool">' + Object.keys(h.dice).filter(function (k) { return h.dice[k]; }).map(function (k) { var sd = S.specialDice[k]; return '<span><i class="dot d' + k + '"></i>' + h.dice[k] + ' ' + (sd ? sd.n + ' (' + sd.faces.join(' ') + ')' : DN[k]) + '</span>'; }).join('') + '</div>'; }
function buyBtn(d, a, b, cost, word) { return '<button class="pri buy" data-do="' + d + '" data-a="' + a + '" data-b="' + b + '"' + (team() < cost ? ' disabled' : '') + '>' + (team() < cost ? 'Costs ' + cost + ' Gold (your team has ' + team() + ')' : (word || 'Buy') + ' for ' + cost + ' Gold') + '</button>'; }

/* ---------- screens ---------- */
var V = {};
V.setup = function () {
  return top('Tales of Sirk', '', GAME) + '<section class="pan"><h2>Who is playing?</h2><p>The companion keeps your team’s gear and Gold, runs the Town Hub and explains the bosses. The dice and the board stay on the table.</p>' +
    C.heroes.map(function (h, i) { return '<div class="it row sp"><span><b>' + esc(h.n) + '</b>' + (h.n === h.cls ? '' : ' the ' + h.cls) + '</span><button data-do="unhero" data-a="' + i + '" aria-label="Remove ' + esc(h.n) + '">Remove</button></div>'; }).join('') +
    (C.heroes.length < 4 ? '<label for="hn">Hero name</label><input type="text" id="hn" maxlength="18" placeholder="Optional" autocomplete="off"><p><b>Tap a class to add the hero:</b></p><div class="pl">' + CLS.map(function (c) { return '<button style="--c:' + G.classes[c].color + ';border-color:' + G.classes[c].color + '" data-do="addhero" data-a="' + c + '"><b style="color:var(--c)">' + c + '</b><span class="small">' + G.classes[c].blurb + '</span></button>'; }).join('') + '</div>' : '') +
    (C.heroes.length ? '<p></p><button class="pri" style="width:100%" data-do="begin">Start with ' + C.heroes.length + (C.heroes.length > 1 ? ' heroes' : ' hero') + '</button>' : '') + '<p></p><button data-do="sheet" data-a="restore" style="width:100%">Load a saved team</button></section>';
};
V.party = function () {
  return top('Your team', '', GAME + '<button data-do="go" data-a="more">More</button>') + C.heroes.map(function (h, i) { var s = stat(h);
    return '<section class="pan" style="--c:' + G.classes[h.cls].color + '"><div class="band"><h2>' + esc(h.n) + '</h2><p>' + h.cls + ' · ' + s.hp + ' Health · draws ' + (S.hand + s.int) + ' dice' + (s.armor ? ' · ' + s.armor + ' Armor' : '') + '</p></div>' +
      '<div class="row sp"><span class="coin">Gold</span><div class="step"><button data-do="gold" data-a="' + i + '" data-b="-1" aria-label="1 less Gold for ' + esc(h.n) + '">−</button><b>' + h.gold + '</b><button data-do="gold" data-a="' + i + '" data-b="1" aria-label="1 more Gold for ' + esc(h.n) + '">+</button></div></div>' +
      '<p>' + h.load.map(function (x) { return esc(G.acts[x.id].n) + pip(x); }).join(', ') + (h.con ? ', ' + h.con.n + ' × ' + esc(G.acts[h.con.id].n) : '') + '</p><button style="width:100%" data-do="go" data-a="hero/' + i + '">Gear and powers</button></section>'; }).join('') + bag();
};
function bag() {
  var cons = Object.keys(C.cons).filter(function (id) { return C.cons[id]; });
  return '<section class="pan"><h2>Team bag</h2>' + (C.bag.length || cons.length ? '<p class="muted">Tap an item to hand it out or sell it.</p>' : '<p class="muted">Empty. Loot and purchases land here.</p>') + C.bag.map(function (x, i) { return item(x, 'item', 'b', i); }).join('') +
    cons.map(function (id) { return '<button class="it" data-do="sheet" data-a="con" data-b="' + id + '"><div class="hd"><b>' + C.cons[id] + ' × ' + esc(G.acts[id].n) + '</b><span class="mt">Consumable</span></div><div>' + G.acts[id].t + '</div></button>'; }).join('') + '</section>';
}
V.hero = function (i) {
  var h = C.heroes[+i]; if (!h) return V.party(); var g = G.classes[h.cls], s = stat(h), o = '';
  for (var k = h.load.length; k < 5; k++) o += '<button class="it empty" data-do="sheet" data-a="bring" data-b="' + i + '">Empty slot: bring something from the bag</button>';
  return top(esc(h.n), 'party') + '<div style="--c:' + g.color + '"><section class="pan"><div class="band"><h2>' + h.cls + '</h2><p>' + g.blurb + '</p></div><div class="hp" style="grid-template-columns:repeat(4,1fr)"><div><b>' + s.hp + '</b>Health</div><div><b>' + (S.hand + s.int) + '</b>dice drawn</div><div><b>' + s.armor + '</b>Armor</div><div><b>' + h.gold + '</b>Gold</div></div>' +
    '<dl><dt>PASSIVE</dt><dd>' + g.passive + '</dd><dt>ACTIVE [12!] · ' + g.an + '</dt><dd>' + g.active + '</dd></dl></section>' +
    '<section class="pan"><h2>Brings ' + h.load.length + ' of 5</h2>' + h.load.map(function (x, j) { return item(x, 'item', i, j); }).join('') + o + '</section>' +
    '<section class="pan"><h2>Consumable</h2>' + (h.con ? '<div class="it">' + '<div class="hd"><b>' + h.con.n + ' × ' + esc(G.acts[h.con.id].n) + '</b></div><div>' + G.acts[h.con.id].t + '</div><div class="row" style="margin-top:8px"><button class="pri g1" data-do="drink" data-a="' + i + '">Used one</button><button class="g1" data-do="uncon" data-a="' + i + '">Back to the bag</button></div></div>' : '<p class="muted">None. Tap a Consumable in the team bag to hand it out (up to 4 of one kind).</p>') + '</section>' +
    '<section class="pan"><h2>Dice pool</h2>' + pool(h) + '</section></div>';
};
var PLACES = {
  smith: ['Smith', 'Upgrade an action with a color pip'], pit: ['Brawler’s Pit', '+10 Health, for good'], guild: ['Mage’s Guild', 'Draw 1 more die, for good'], apothecary: ['Apothecary', 'Potions and Remedies'],
  store: ['General Store', 'Class gear and Trinkets', 3], specialty: ['Specialty Shop', 'Combos and actions for anyone', 3], den: ['Gambler’s Den', 'Change your dice', 4]
};
V.town = function (p) {
  if (U.buyer >= C.heroes.length) U.buyer = 0;
  if (!hubOpen()) return top('Town Hub') + '<section class="pan"><h2>The gates are still shut</h2><p>Beat two different bosses and the Town Hub opens. You’ve beaten ' + beaten() + '.</p><p>Won one at the table? Open it under Bosses and tap “We won!”</p><button class="pri" data-do="go" data-a="bosses">To the bosses</button></section>';
  if (p && PLACES[p] && (!PLACES[p][2] || tierOpen(PLACES[p][2]))) return top(PLACES[p][0], 'town') + chips() + PLACE[p](C.heroes[U.buyer]);
  return top('Town Hub', '', coin(team())) + '<section class="pan"><h2>Where to?</h2><div class="pl">' + Object.keys(PLACES).map(function (k) { var x = PLACES[k], shut = x[2] && !tierOpen(x[2]); return '<button class="' + (shut ? 'shut' : '') + '" data-do="go" data-a="town/' + k + '"' + (shut ? ' disabled' : '') + '><b>' + x[0] + '</b><span class="small">' + (shut ? 'Opens with Tier ' + x[2] : x[1]) + '</span></button>'; }).join('') + '</div></section>' + bag();
};
var PLACE = {
  smith: function (h) { var l = h.load.map(function (x, j) { return [x, j]; }); return '<section class="pan"><h2>Pips for ' + esc(h.n) + '</h2><p>Pay an action with a die of the pip’s color and it gets +1: to the part with a color bonus, else its damage, else its first number. One pip per action, for good.</p>' + l.map(function (q) { var x = q[0]; return '<div class="it">' + info(x.id, x) + (canPip(x) ? buyBtn('sheet', 'smith', q[1], Math.max(1, gold(x.id)), 'Add a pip') : '<p class="muted small">' + (x.pip ? 'Already has a ' + DN[x.pip] + ' pip.' : 'Can’t take a pip.') + '</p>') + '</div>'; }).join('') + '</section>'; },
  pit: function (h) { return grow(h, 'pit', '+10 Health', 'hp', 'now has ' + stat(h).hp + ' Health'); },
  guild: function (h) { return grow(h, 'guild', '+1 Intellect', 'int', 'now draws ' + (S.hand + stat(h).int) + ' dice a round'); },
  apothecary: function (h) {
    var f = Object.keys(C.found).filter(function (id) { return C.found[id]; });
    return '<section class="pan"><h2>Potions</h2><p>Always 2 at a time. They go into the team bag.</p>' + S.town.filter(function (x) { return x.cons; }).map(function (x) { return '<div class="it"><div class="hd"><b>2 × ' + esc(G.acts[x.cons].n) + '</b></div><div>' + G.acts[x.cons].t + '</div>' + buyBtn('potion', x.cons, x.cost, x.cost) + '</div>'; }).join('') + '</section>' +
      '<section class="pan"><h2>Remedies</h2>' + (f.length ? f.map(function (id) { return '<div class="it"><div class="hd"><b>2 × ' + esc(G.acts[id].n) + '</b></div><div>' + G.acts[id].t + '</div>' + buyBtn('potion', id, 4, 4) + '</div>'; }).join('') : '<p class="muted">Find a Remedy after a fight and it’s for sale here.</p>') + '</section>'; },
  store: function (h) { return shop('store', h); }, specialty: function (h) { return shop('specialty', h); },
  den: function (h) { var n = Object.keys(h.dice).reduce(function (t, k) { return t + h.dice[k]; }, 0);
    return '<section class="pan"><h2>' + esc(h.n) + '’s ' + n + ' dice</h2>' + pool(h) + '</section><section class="pan"><h2>Change them</h2>' + S.town.filter(function (x) { return x.id.indexOf('den_') === 0; }).map(function (x) { var sd = x.sdie && S.specialDice[x.sdie], left = sd ? sd.supply - C.heroes.reduce(function (t, q) { return t + (q.dice[x.sdie] || 0); }, 0) : 1, stop = !left ? 'None left in the game.' : x.id === 'den_cut' && n <= S.minPool ? 'Keep at least ' + S.minPool + ' dice.' : '';
      return '<div class="it"><b>' + (sd ? '<i class="dot d' + x.sdie + '"></i> Swap a die for ' + sd.n : { den_color: 'Change one die to any color', den_wild: 'Add a Wild die', den_cut: 'Remove a die' }[x.id]) + '</b><div>' + (sd ? 'Faces ' + sd.faces.join(' ') + '. No color bonus. ' + left + ' left.' : x.id === 'den_wild' ? 'It counts as every color.' : x.id === 'den_cut' ? 'Fewer dice, more often the ones you like.' : 'Red, yellow or blue.') + '</div>' + (stop ? '<p class="muted small">' + stop + '</p>' : x.id === 'den_wild' ? buyBtn('wild', '', '', x.cost) : buyBtn('sheet', 'den', x.id, x.cost)) + '</div>'; }).join('') + '</section>'; }
};
function grow(h, k, what, id, now) { var sv = S.town.filter(function (x) { return x.id === id; })[0], n = h[k]; return '<section class="pan"><h2>' + what + ' for ' + esc(h.n) + '</h2><p>' + esc(h.n) + ' ' + now + '. Bought ' + n + ' of 3.</p>' + (n < 3 ? buyBtn('grow', k, sv.costs[n], sv.costs[n]) : '<p class="muted">That’s the most a hero can have.</p>') + '</section>'; }
function shop(p, h) {
  return SHOPS[p].filter(function (k) { return tierOpen(+k[1]); }).map(function (k) { return '<section class="pan"><h2>' + ROWS[k][0] + '</h2>' + ((C.rows[k] || []).map(function (id, j) { var w = A[id].cls !== 'all' && k[0] !== 'c' ? '<p class="small muted">For the ' + A[id].cls + '</p>' : ''; return '<div class="it">' + info(id) + w + buyBtn('buy', k, j, S.v5store.price[+k[1]]) + '</div>'; }).join('') || '<p class="muted">Sold out.</p>') + '</section>'; }).join('') +
    (tierOpen(5) ? '' : '<section class="pan"><p class="muted">Tier 5 goods arrive once you beat a Tier 4 boss.</p></section>') + '<section class="pan"><h2>Don’t like what you see?</h2><p>Restock deals new cards in every row here.</p>' + buyBtn('restock', p, '', S.v5store.refresh, 'Restock') + '</section>';
}
V.bosses = function () {
  return top('Bosses', '', '<button data-do="go" data-a="words">Costs & words</button>') + [0, 1, 2, 3, 4, 5, 6].map(function (t) { var o = tierOpen(t); return '<section class="pan"><h2>' + (t === 6 ? 'Final boss' : 'Tier ' + t + ' · ' + G.regions[t]) + '</h2>' + (o ? '' : '<p class="muted">Locked. ' + (t === 1 ? 'Beat the Giant Slime' : 'Beat any Tier ' + (t - 1) + ' boss') + ' to open it.</p>') +
    S.bosses.filter(function (b) { return b.tier === t; }).map(function (b) { return '<button class="bl' + (o ? '' : ' shut') + '" style="--c:' + guide(b.id).pages[0].color + '" data-do="go" data-a="boss/' + b.id + '"><i></i><span>' + esc(b.n) + '</span><small>' + (C.wins[b.id] ? 'Beaten' + (C.wins[b.id] > 1 ? ' × ' + C.wins[b.id] : '') : o ? '' : 'Locked') + '</small></button>'; }).join('') + '</section>'; }).join('');
};
V.boss = function (id, ph) {
  var b = boss(id), g = guide(id); if (!b) return V.bosses(); ph = +ph || 0; var p = g.pages[ph] || g.pages[0], n = C.heroes.length;
  if (!tierOpen(b.tier) && !U.peek[id]) return top(esc(b.n), 'bosses') + '<section class="pan" style="--c:' + p.color + '"><h2>Stop! Spoilers ahead</h2><p>Your team hasn’t opened ' + (b.tier === 6 ? 'the final boss' : 'Tier ' + b.tier) + ' yet.</p><button data-do="peek" data-a="' + id + '">Show me anyway</button></section>';
  var hp = function (v, t) { return (t ? '<h3>' + t + '</h3>' : '') + '<div class="hp">' + v.map(function (x, i) { return '<div class="' + (i + 1 === n ? 'me' : '') + '"><b>' + x + '</b>' + (i + 1) + (i ? ' heroes' : ' hero') + '</div>'; }).join('') + '</div>'; };
  var dl = function (l) { return '<dl>' + l.map(function (r) { return '<dt>' + r[0] + '</dt><dd>' + r[1] + '</dd>'; }).join('') + '</dl>'; }, tabs = id === 'twins' ? ['Both twins', 'Sol alone', 'Luna alone'] : g.pages.map(function (x, i) { return 'Phase ' + (i + 1); });
  return top(p.name, 'bosses') + (g.pages.length > 1 ? '<div class="chips" role="group" aria-label="Phase">' + tabs.map(function (t, i) { return '<button style="--hc:' + g.pages[i].color + '" data-do="phase" data-a="' + id + '" data-b="' + i + '" aria-pressed="' + (i === ph) + '">' + t + '</button>'; }).join('') + '</div>' : '') +
    '<div style="--c:' + p.color + '"><section class="pan"><h2>' + (p.phase ? p.phase.split(' · ').pop().toLowerCase().replace(/^./, function (c) { return c.toUpperCase(); }) : 'Set up') + '</h2>' + (p.hps ? p.hps.map(function (h) { return hp(h[1], h[0].charAt(0) + h[0].slice(1).toLowerCase() + '’s Health'); }).join('') : p.hp ? '<h3>Health</h3>' + hp(p.hp) : '') + '<div class="set">' + p.map + '<div>' + p.legend + '<p>' + p.setup + '</p><p class="tip">' + p.tip + '</p></div></div></section>' +
    (p.mech.length ? '<section class="mech"><h2>Boss mechanics</h2>' + dl(p.mech) + '</section>' : '') +
    '<section class="pan"><h2>Attacks</h2><p class="muted">Boss deck: spades ' + p.atk[0].k.split(' ')[0] + ' to ' + p.atk[p.atk.length - 1 - (id === 'behemoth' ? 2 : 0)].k.split(' ').pop() + '.' + (id === 'behemoth' ? ' The 9 and 10 join later.' : '') + '</p>' + p.atk.map(function (a) { return '<div class="it"><div class="hd"><b>' + a.n + '</b><span class="mt"><b>' + a.k + '</b> ♠</span></div><div class="mt">' + en(a.e) + ' ' + a.g + (a.r ? ' · ' + a.r : '') + '</div>' + (a.tags.length ? '<div>' + a.tags.map(function (t) { return '<span class="tag">' + t + '</span>'; }).join('') + '</div>' : '') + '<div>' + a.t + '</div>' + (demo(id, ph, a.n) ? '<button class="how" data-do="how" data-a="' + id + '/' + ph + '" data-b="' + a.n + '">See how it works</button>' : '') + '</div>'; }).join('') + '</section>' +
    (p.words.length ? '<section class="pan"><h2>Keywords</h2>' + dl(p.words) + '</section>' : '') +
    (b.drops.length ? '<section class="pan"><h2>Can drop</h2>' + b.drops.map(function (d) { return '<div class="it">' + info(d) + '<div class="mt">Sells for ' + gold(d) + ' Gold</div></div>'; }).join('') + '</section>' : '') +
    '<button class="pri" style="width:100%;min-height:56px;font-size:19px" data-do="' + (b.tier === 6 ? 'crown' : 'go') + '" data-a="' + (b.tier === 6 ? id : 'loot/' + id) + '">We won!</button></div>';
};
/* how an attack works: pictures played by the real engine (demos.js, made by tools/bossbook/demos.js) */
var HC = [['Warrior', '#a32a20', 'W'], ['Archer', '#2f6b3c', 'A'], ['Rogue', '#5a3d86', 'R']], DD = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
function plain(s) { return String(s).replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&#39;|&quot;|[’']/g, ''); }
function demo(id, ph, n) { var d = (window.SIRK_DEMOS || {})[id] || {}, k = Object.keys(d).filter(function (x) { return x.split('/')[0] === String(ph) && plain(x.slice(x.indexOf('/') + 1)) === plain(n); })[0]; return k ? d[k] : null; }
function board(f, col, label) {
  var s = 20, W3 = Math.sqrt(3), o = [], top = [], P = function (h) { return [s * W3 * (h[0] + h[1] / 2), s * 1.5 * h[1]]; }, n1 = function (v) { return +v.toFixed(1); }, set = function (l) { var m = {}; (l || []).forEach(function (h) { m[h] = 1; }); return m; };
  var M = set(f.m), SF = set(f.s), Z = set(f.z), LV = set(f.l), FR = set(f.r), hexAt = function (h, r, a) { var c = P(h); return '<polygon points="' + [0, 1, 2, 3, 4, 5].map(function (i) { var t = Math.PI / 180 * (60 * i - 30); return n1(c[0] + r * Math.cos(t)) + ',' + n1(c[1] + r * Math.sin(t)); }).join(' ') + '" ' + a + '/>'; };
  var txt = function (x, y, t, a) { return '<text x="' + n1(x) + '" y="' + n1(y) + '" text-anchor="middle" font-weight="700" ' + a + '>' + t + '</text>'; };
  var arrow = function (a, b, c) { var p = P(a), q = P(b), dx = q[0] - p[0], dy = q[1] - p[1], L = Math.sqrt(dx * dx + dy * dy); if (L < 1) return ''; dx /= L; dy /= L; var e = [q[0] - dx * 15, q[1] - dy * 15], g = [e[0] - dx * 8, e[1] - dy * 8]; return '<line x1="' + n1(p[0]) + '" y1="' + n1(p[1]) + '" x2="' + n1(g[0]) + '" y2="' + n1(g[1]) + '" stroke="' + c + '" stroke-width="3" stroke-dasharray="5 4"/><polygon points="' + n1(e[0]) + ',' + n1(e[1]) + ' ' + n1(g[0] - dy * 6) + ',' + n1(g[1] + dx * 6) + ' ' + n1(g[0] + dy * 6) + ',' + n1(g[1] - dx * 6) + '" fill="' + c + '"/>'; };
  for (var r = -4; r <= 4; r++) for (var q = -4; q <= 4; q++) { if (Math.abs(q + r) > 4) continue; var h = [q, r], rim = Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)) === 4, fill = f.w && rim ? '#a9cbe6' : f.c && rim ? '#eac3b4' : LV[h] ? '#f0b36a' : FR[h] ? '#f0a04b' : '#fffaf0';
    if (SF[h]) fill = '#a5d49a'; if (Z[h]) fill = f.g ? '#a5d49a' : '#eda79c'; if (M[h]) fill = '#e5786a'; o.push(hexAt(h, s, 'fill="' + fill + '" stroke="#8a7a60" stroke-width="1"')); }
  (f.p || []).forEach(function (h) { o.push(hexAt(h, 13, 'fill="#8f7fd0" stroke="#3a2d70" stroke-width="2"')); }); (f.o || []).forEach(function (h) { var c = P(h); o.push('<circle cx="' + n1(c[0]) + '" cy="' + n1(c[1]) + '" r="13" fill="#8d8579" stroke="#3b352c" stroke-width="2"/>'); });
  (f.k || []).forEach(function (h) { var c = P(h); o.push('<circle cx="' + n1(c[0]) + '" cy="' + n1(c[1]) + '" r="15.5" fill="none" stroke="#1f5fae" stroke-width="3.5"/>'); });
  (f.a || []).forEach(function (a) { var c = P(a), k = { bomb: ['#2b2b2b', '#fff', 'B'], drum: ['#8a4b1e', '#fff', 'D'], crystal: ['#8f63c9', '#fff', 'C'], sentry: ['#b07d10', '#fff', 'S'], rock: ['#6d675d', '#fff', ''], boar: ['#6b3a1e', '#fff', ''] }[a[2]]; o.push('<rect x="' + n1(c[0] - 11) + '" y="' + n1(c[1] - 11) + '" width="22" height="22" rx="5" fill="' + k[0] + '" stroke="#fff" stroke-width="1.5"/>' + txt(c[0], c[1] + 5, k[2], 'font-size="14" fill="' + k[1] + '"')); });
  if (f.bm) top.push(arrow(f.bm, f.b, '#2a2116')); (f.hm || []).forEach(function (h, i) { top.push(arrow(h, f.h[i], HC[i][1])); });
  var boss = function (h, face, t, c) { var p = P(h), g = ''; if (face != null) { var d = P(DD[face]), L = Math.sqrt(d[0] * d[0] + d[1] * d[1]), x = d[0] / L, y = d[1] / L; g = '<polygon points="' + n1(p[0] + x * 27) + ',' + n1(p[1] + y * 27) + ' ' + n1(p[0] + x * 14 - y * 10) + ',' + n1(p[1] + y * 14 + x * 10) + ' ' + n1(p[0] + x * 14 + y * 10) + ',' + n1(p[1] + y * 14 - x * 10) + '" fill="#2a2116"/>'; } top.push(g + '<circle cx="' + n1(p[0]) + '" cy="' + n1(p[1]) + '" r="16" fill="' + c + '" stroke="#2a2116" stroke-width="2.5"/>' + txt(p[0], p[1] + 6, t, 'font-size="17" fill="#fff"')); };
  boss(f.b, f.f, f.n || '★', f.n ? f.n === 'S' ? '#b4471c' : '#2f5fae' : col); if (f.t) boss(f.t, f.t[2], f.t[3], f.t[3] === 'S' ? '#b4471c' : '#2f5fae');
  f.h.forEach(function (h, i) { var p = P(h); top.push('<circle cx="' + n1(p[0]) + '" cy="' + n1(p[1]) + '" r="11.5" fill="' + HC[i][1] + '" stroke="#fff" stroke-width="2"/>' + txt(p[0], p[1] + 5, HC[i][2], 'font-size="14" fill="#fff"')); });
  if (f.q) { var oq = P(f.q); top.push('<circle cx="' + n1(oq[0] + 10) + '" cy="' + n1(oq[1] - 10) + '" r="6" fill="#f0c030" stroke="#2a2116" stroke-width="2"/>'); }
  if (f.x) { var c = P(f.x); top.push('<g fill="none" stroke="#c01f14" stroke-width="3"><circle cx="' + n1(c[0]) + '" cy="' + n1(c[1]) + '" r="16"/><path d="' + [[0, -1], [1, 0], [0, 1], [-1, 0]].map(function (d) { return 'M' + n1(c[0] + d[0] * 12) + ' ' + n1(c[1] + d[1] * 12) + 'L' + n1(c[0] + d[0] * 21) + ' ' + n1(c[1] + d[1] * 21); }).join('') + '"/></g>'); }
  if (f.d) f.h.forEach(function (h, i) { if (!f.d[i]) return; var p = P(h), t = '−' + f.d[i], w = 12 + t.length * 7.5; top.push('<rect x="' + n1(p[0] - w / 2) + '" y="' + n1(p[1] - 30) + '" width="' + w + '" height="19" rx="6" fill="#a01f14" stroke="#fff" stroke-width="1.5"/>' + txt(p[0], p[1] - 15.5, t, 'font-size="15" fill="#fff"')); });
  if (f.wd) { var wv = P(f.wd), wl = Math.sqrt(wv[0] * wv[0] + wv[1] * wv[1]), wx = wv[0] / wl, wy = wv[1] / wl; top.push('<g transform="translate(-122,-118)"><g stroke="#2560b5" stroke-width="4" fill="none" stroke-linecap="round"><path d="M' + n1(-wx * 16) + ' ' + n1(-wy * 16) + 'L' + n1(wx * 14) + ' ' + n1(wy * 14) + '"/><path d="M' + n1(wx * 4 - wy * 9) + ' ' + n1(wy * 4 + wx * 9) + 'L' + n1(wx * 16) + ' ' + n1(wy * 16) + 'L' + n1(wx * 4 + wy * 9) + ' ' + n1(wy * 4 - wx * 9) + '"/></g>' + txt(0, 36, 'Wind', 'font-size="14" fill="#2560b5"') + '</g>'); }
  return '<svg viewBox="-160 -160 320 306" role="img" aria-label="' + esc(label) + '" font-family="Alegreya Sans, system-ui, sans-serif">' + o.join('') + top.join('') + '</svg>';
}
/* loot: roll at the table and tap the number, or let the app roll */
V.loot = function (id) {
  var b = boss(id); if (!b || b.tier === 6) return V.bosses(); if (!U.loot || U.loot.id !== id) U.loot = { id: id, r: C.heroes.map(function () { return null; }) };
  var g = S.v5goldCard[b.tier], first = b.first && !C.wins[id], done = U.loot.r.every(Boolean);
  return top('Loot', 'boss/' + id) + '<section class="pan" style="--c:' + guide(id).pages[0].color + '"><h2>' + esc(b.n) + (id === 'twins' ? ' are' : ' is') + ' down!</h2><p>' + (first ? 'Your first win here: every hero gets ' + esc(G.acts[b.first].n) + '.' : g ? 'Each hero rolls a die. <b>1–2:</b> a drop from ' + esc(b.n) + '. <b>3–6:</b> ' + g + ' Gold.' + (b.tier === 5 ? ' Then everyone draws a Relic.' : '') : 'Every hero gets a drop.') + ' Half the time you also find a Consumable.</p>' +
    (done ? '' : '<button style="width:100%" data-do="rollall">' + (g && !first ? 'Roll for everyone' : 'Open the loot') + '</button>') + '</section>' +
    C.heroes.map(function (h, i) { var r = U.loot.r[i]; return '<section class="pan" style="--c:' + G.classes[h.cls].color + '"><h2>' + esc(h.n) + '</h2>' + (r ? (r.die ? '<p>Rolled a ' + r.die + '.</p>' : '') + (r.gold ? '<p class="coin" style="font-size:20px">' + r.gold + ' Gold</p>' : '') + [r.drop, r.relic, r.con].filter(Boolean).map(function (d) { return '<div class="it">' + info(d) + '</div>'; }).join('') : g && !first ? '<p>What did you roll?</p><div class="dice">' + [1, 2, 3, 4, 5, 6].map(function (v) { return '<button data-do="rolled" data-a="' + i + '" data-b="' + v + '">' + v + '</button>'; }).join('') + '</div>' : '<p class="muted">Waiting for the loot.</p>') + '</section>'; }).join('') +
    (done ? '<button class="pri" style="width:100%;min-height:56px;font-size:19px" data-do="take" data-a="' + id + '">Take it all</button>' : '');
};
function rollFor(b, i, die) {
  var h = C.heroes[i], g = S.v5goldCard[b.tier], first = b.first && !C.wins[b.id], r = {}, own = b.drops.filter(function (d) { return !lockedTo(d) || lockedTo(d) === h.cls; });
  if (first) r.drop = b.first; else if (!g) r.drop = own[rnd(own.length)]; else { r.die = die || 1 + rnd(6); if (r.die <= 2 && own.length) r.drop = own[rnd(own.length)]; else r.gold = g; }
  if (b.tier === 5) r.relic = S.v5relics[rnd(S.v5relics.length)];
  if (Math.random() < S.consChance) { var l = Object.keys(G.acts).filter(function (d) { return A[d].fam === 'Remedy' || A[d].fam === 'Curio'; }); r.con = l[rnd(l.length)]; }
  U.loot.r[i] = r;
}
V.words = function () { return top('Costs and words', 'bosses') + '<section class="pan"><h2>Costs</h2><table>' + G.costs.map(function (x) { return '<tr><td>[' + x[0] + ']</td><td>' + x[1] + '</td></tr>'; }).join('') + '</table></section><section class="pan"><h2>Words on your actions</h2><dl>' + G.words.map(function (x) { return '<dt>' + x[0] + '</dt><dd>' + x[1] + '</dd>'; }).join('') + '</dl></section>'; };
V.more = function () {
  return top('More', 'party') + '<section class="pan"><h2>Fix something by hand</h2><p>For anything that happened without the app. Every change can be undone.</p><label for="addq">Add an item to the bag</label><select id="addq" data-ch="additem"><option value="">Choose an item…</option>' + Object.keys(G.acts).sort(function (a, b) { return G.acts[a].n < G.acts[b].n ? -1 : 1; }).map(function (id) { var t = A[id].tier; return '<option value="' + id + '">' + esc(G.acts[id].n) + (A[id].type === 'Cons' ? '' : ' (' + G.acts[id].k + ', Tier ' + t + ')') + '</option>'; }).join('') + '</select>' +
    '<label for="wins">Mark a boss beaten, or not</label><select id="wins" data-ch="win"><option value="">Choose a boss…</option>' + S.bosses.map(function (b) { return '<option value="' + b.id + '">' + esc(b.n) + (C.wins[b.id] ? ' (beaten)' : '') + '</option>'; }).join('') + '</select></section>' +
    '<section class="pan"><h2>Jump to a Tier</h2><p>For playtests: opens the Tier, gives every hero its class gear, and buys the Health the bosses are tuned for. This replaces the gear, Gold and bag you have.</p><div class="row">' + [2, 3, 4, 5].map(function (t) { return '<button class="g1" style="padding:8px 4px" data-do="sheet" data-a="jump" data-b="' + t + '">Tier ' + t + '</button>'; }).join('') + '</div></section>' +
    '<section class="pan"><h2>Save and share</h2><p>Your team is saved on this phone only. Copy it to move to another one.</p><div class="row"><button class="g1" data-do="copy">Copy my team</button><button class="g1" data-do="sheet" data-a="restore">Load a team</button></div></section>' +
    '<section class="pan"><h2>New campaign</h2><button style="color:var(--bad)" data-do="sheet" data-a="new">Start over…</button></section><p class="small" style="color:#b9ab8a;text-align:center">' + esc(window.SIRK_VERSION || '') + '</p>';
};
/* ---------- sheets ---------- */
function where(a, b) { return a === 'b' ? C.bag[+b] : C.heroes[+a] && C.heroes[+a].load[+b]; }
var SH = {
  item: function (a, b) { var x = where(a, b); if (!x) return ''; var v = gold(x.id); return '<h2>' + esc(G.acts[x.id].n) + '</h2><div class="it">' + info(x.id, x) + '</div>' +
      (a === 'b' ? C.heroes.map(function (h, i) { var w = whyNot(h, x.id); return '<button class="' + (w ? '' : 'pri') + '" data-do="give" data-a="' + i + '" data-b="' + b + '"' + (w ? ' disabled' : '') + '>' + (w || 'Give to ' + esc(h.n)) + '</button>'; }).join('') : '<button class="pri" data-do="tobag" data-a="' + a + '" data-b="' + b + '">Put it in the bag</button>') +
      C.heroes.map(function (h, i) { return a !== 'b' && +a !== i ? '' : '<button data-do="sell" data-a="' + a + '" data-b="' + b + '" data-c="' + i + '">Sell: ' + v + ' Gold for ' + esc(h.n) + '</button>'; }).join(''); },
  how: function (a, n) { var q = a.split('/'), d = demo(q[0], q[1], n), i = Math.min(U.fr || 0, d.f.length - 1), f = d.f[i], c = d.c[i], b = guide(q[0]).pages[+q[1]], last = i === d.f.length - 1, k = [], K = function (c, t) { k.push('<span><i style="background:' + c + '"></i>' + t + '</span>'); };
    HC.forEach(function (h) { K(h[1], h[0]); }); if (f.m || f.z && !f.g) K('#e5786a', f.m ? 'Marked' : 'Gets hit'); if (f.s || f.g) K('#a5d49a', f.g ? 'Behind him' : 'Safe'); if (f.w) K('#a9cbe6', 'Water'); if (f.c) K('#eac3b4', 'Cliff edge'); if (f.l) K('#f0b36a', 'Lava'); if (f.k) k.push('<span><i style="background:none;border:3px solid #1f5fae"></i>' + (c[1].indexOf('meteor') >= 0 && !/token/.test(d.t) || /meteor/i.test(n) && !/token/.test(d.t) ? 'Meteor' : 'Soak token') + '</span>'); if (f.q) K('#f0c030', 'The Orb'); if (f.p) K('#8f7fd0', 'Pillar'); if (f.o) K('#8d8579', 'Boulder'); if (f.r) K('#f0a04b', 'Fire');
    var ad = {}; (f.a || []).forEach(function (x) { ad[x[2]] = 1; }); [['bomb', '#2b2b2b', 'Bomb'], ['drum', '#8a4b1e', 'War Drum'], ['crystal', '#8f63c9', 'Crystal'], ['sentry', '#b07d10', 'Sentry'], ['rock', '#6d675d', 'Rock'], ['boar', '#6b3a1e', 'Boar']].forEach(function (x) { if (ad[x[0]]) K(x[1], x[2]); });
    return '<div class="demo"><div class="row sp"><h2>' + n + '</h2><span class="muted small">Step ' + (i + 1) + ' of ' + d.f.length + '</span></div>' + board(f, b.color, c[1]) + '<div class="key">' + k.join('') + '</div><div class="st" aria-live="polite"><p><b>' + c[0] + '</b></p><p>' + c[1] + '</p>' + (last && d.t ? '<p class="tip">' + d.t + '</p>' : '') + '</div><div class="nx"><button data-do="frame" data-a="-1"' + (i ? '' : ' disabled') + '>Back</button><button class="pri" style="background:' + b.color + ';border-color:' + b.color + '" data-do="frame" data-a="1">' + (last ? 'Play again' : 'Next') + '</button></div></div>'; },
  con: function (id) { return '<h2>' + esc(G.acts[id].n) + '</h2><p>' + G.acts[id].t + '</p>' + C.heroes.map(function (h, i) { return '<button class="pri" data-do="givecon" data-a="' + i + '" data-b="' + id + '">Give to ' + esc(h.n) + ' (up to ' + S.stackCap + ')</button>'; }).join('') + '<p class="muted small">A hero carries one kind. What they had goes back to the bag.</p>'; },
  bring: function (i) { var h = C.heroes[+i]; return '<h2>What does ' + esc(h.n) + ' bring?</h2>' + (C.bag.length ? C.bag.map(function (x, j) { var w = whyNot(h, x.id); return w ? '<div class="it empty">' + esc(G.acts[x.id].n) + ': ' + w + '</div>' : item(x, 'give', i, j); }).join('') : '<p>The bag is empty.</p>'); },
  smith: function (j) { var h = C.heroes[U.buyer], x = h.load[+j]; return '<h2>A pip on ' + esc(G.acts[x.id].n) + '</h2><p>Which color? It stays for good.</p>' + ['R', 'Y', 'B'].map(function (k) { return '<button data-do="pip" data-a="' + j + '" data-b="' + k + '"><i class="dot d' + k + '"></i> ' + DN[k] + '</button>'; }).join(''); },
  den: function (id) { var h = C.heroes[U.buyer], sv = S.town.filter(function (x) { return x.id === id; })[0], from = Object.keys(h.dice).filter(function (k) { return h.dice[k] && (DN[k] && k !== 'W' || k === 'W' && sv.sdie); });
    if (id === 'den_color') return '<h2>Change one die</h2>' + from.map(function (k) { return ['R', 'Y', 'B'].filter(function (q) { return q !== k; }).map(function (q) { return '<button data-do="den" data-a="' + id + '" data-b="' + k + q + '"><i class="dot d' + k + '"></i> ' + DN[k] + ' → <i class="dot d' + q + '"></i> ' + DN[q] + '</button>'; }).join(''); }).join('');
    return '<h2>' + (sv.sdie ? 'Swap out which die?' : 'Remove which die?') + '</h2>' + from.map(function (k) { return '<button data-do="den" data-a="' + id + '" data-b="' + k + (sv.sdie || '') + '"><i class="dot d' + k + '"></i> ' + DN[k] + ' (' + h.dice[k] + ')</button>'; }).join(''); },
  jump: function (t) { return '<h2>Jump to Tier ' + t + '?</h2><p>Your gear, Gold, bag and Town Hub purchases are replaced.</p><button class="pri" data-do="jump" data-a="' + t + '">Jump to Tier ' + t + '</button>'; },
  'new': function () { return '<h2>Start over?</h2><p>This clears your team, Gold and wins on this phone.</p><button class="pri" style="background:var(--bad);border-color:var(--bad)" data-do="newgame">Clear and start over</button>'; },
  restore: function () { return '<h2>Load a team</h2><label for="rt">Paste the copied text here</label><textarea id="rt" rows="5"></textarea><button class="pri" data-do="restore">Load it</button>'; }
};

/* ---------- actions ---------- */
function toBag(id, n) { if (A[id].type === 'Cons') { C.cons[id] = (C.cons[id] || 0) + (n || 1); if (A[id].fam === 'Remedy') C.found[id] = true; } else C.bag.push({ id: id }); }
var D = {
  game: function () { location.href = '../'; },
  go: function (a) { U.sheet = null; go(a); }, buyer: function (a) { U.buyer = +a; render(true); }, peek: function (a) { U.peek[a] = 1; render(); }, phase: function (a, b) { history.replaceState(null, '', '#boss/' + a + '/' + b); render(); },
  how: function (a, b) { U.fr = 0; D.sheet('how', a, b); }, frame: function (d) { var q = U.sheet, n = demo(q[1].split('/')[0], q[1].split('/')[1], q[2]).f.length; U.fr = d === '1' ? (U.fr + 1) % n : Math.max(0, U.fr - 1); render(true); },
  sheet: function (a, b, c) { $('toast').hidden = true; U.sheet = [a, b, c]; render(true); }, item: function (a, b) { $('toast').hidden = true; U.sheet = ['item', a, b]; render(true); }, close: function () { U.sheet = null; render(true); },
  undo: function () { if (!UNDO.length) return; C = JSON.parse(UNDO.pop()); U.loot = null; U.sheet = null; if (U.buyer >= C.heroes.length) U.buyer = 0; save(); render(true); toast('Undone.', UNDO.length > 0); },
  addhero: function (c) { var n = $('hn').value.trim(); C.heroes.push(hero(n, c)); save(); render(); }, unhero: function (i) { C.heroes.splice(+i, 1); save(); render(true); }, begin: function () { C.on = true; UNDO = []; save(); go('party'); },
  gold: function (i, d) { var h = C.heroes[+i]; if (h.gold + +d < 0) return; h.gold += +d; save(); render(true); },
  give: function (i, j) { act('', function () { var h = C.heroes[+i], x = C.bag[+j]; if (!x || whyNot(h, x.id)) return false; C.bag.splice(+j, 1); h.load.push(x); return esc(h.n) + ' brings ' + esc(G.acts[x.id].n) + '.'; }); },
  tobag: function (i, j) { act('', function () { var x = C.heroes[+i].load.splice(+j, 1)[0]; C.bag.push(x); return esc(G.acts[x.id].n) + ' is in the bag.'; }); },
  sell: function (a, b, c) { act('', function () { var l = a === 'b' ? C.bag : C.heroes[+a].load, x = l.splice(+b, 1)[0], h = C.heroes[+c]; h.gold += gold(x.id); return 'Sold ' + esc(G.acts[x.id].n) + '. ' + esc(h.n) + ' gets ' + gold(x.id) + ' Gold.'; }); },
  givecon: function (i, id) { act('', function () { var h = C.heroes[+i], had = h.con; if (had && had.id !== id) { C.cons[had.id] = (C.cons[had.id] || 0) + had.n; had = null; } var n = Math.min(C.cons[id] || 0, S.stackCap - (had ? had.n : 0)); if (!n) return h.con = had, esc(h.n) + ' can’t carry more.'; C.cons[id] -= n; h.con = { id: id, n: n + (had ? had.n : 0) }; return esc(h.n) + ' carries ' + h.con.n + ' × ' + esc(G.acts[id].n) + '.'; }); },
  uncon: function (i) { act('Back in the bag.', function () { var h = C.heroes[+i]; C.cons[h.con.id] = (C.cons[h.con.id] || 0) + h.con.n; h.con = null; }); },
  drink: function (i) { act('Used one.', function () { var h = C.heroes[+i]; if (--h.con.n < 1) h.con = null; }); },
  buy: function (k, j) { act('', function () { var id = (C.rows[k] || [])[+j], w = id && pay(C.heroes[U.buyer], S.v5store.price[+k[1]]); if (!id || w === null) return false; C.rows[k].splice(+j, 1); toBag(id); return esc(G.acts[id].n) + ' is in the bag.' + w; }); },
  restock: function (p) { act('', function () { var w = pay(C.heroes[U.buyer], S.v5store.refresh); if (w === null) return false; SHOPS[p].forEach(function (k) { if (tierOpen(+k[1])) deal(k, true); }); return 'New cards in every row.' + w; }); },
  potion: function (id, cost) { act('', function () { var w = pay(C.heroes[U.buyer], +cost); if (w === null) return false; toBag(id, 2); return '2 × ' + esc(G.acts[id].n) + ' in the bag.' + w; }); },
  grow: function (k, cost) { act('', function () { var h = C.heroes[U.buyer], w = h[k] < 3 ? pay(h, +cost) : null; if (w === null) return false; h[k]++; return esc(h.n) + ' gets ' + (k === 'pit' ? '+10 Health.' : '+1 Intellect.') + w; }); },
  pip: function (j, k) { act('', function () { var h = C.heroes[U.buyer], x = h.load[+j]; if (!x || !canPip(x)) return false; var w = pay(h, Math.max(1, gold(x.id))); if (w === null) return false; x.pip = k; return esc(G.acts[x.id].n) + ' has a ' + DN[k] + ' pip.' + w; }); },
  wild: function () { act('', function () { var h = C.heroes[U.buyer], w = pay(h, 5); if (w === null) return false; h.dice.W = (h.dice.W || 0) + 1; return esc(h.n) + ' gains a Wild die.' + w; }); },
  den: function (id, m) { act('', function () { var h = C.heroes[U.buyer], sv = S.town.filter(function (x) { return x.id === id; })[0]; if (!h.dice[m[0]]) return false; var w = pay(h, sv.cost); if (w === null) return false; h.dice[m[0]]--; if (m[1]) h.dice[m[1]] = (h.dice[m[1]] || 0) + 1; return esc(h.n) + '’s dice pool has changed.' + w; }); },
  rolled: function (i, v) { rollFor(boss(U.loot.id), +i, +v); render(true); }, rollall: function () { U.loot.r.forEach(function (r, i) { if (!r) rollFor(boss(U.loot.id), i); }); render(true); },
  take: function (id) { var L = U.loot; if (!L || !L.r.every(Boolean)) return; U.loot = null; var was = hubOpen(); act('', function () { L.r.forEach(function (r, i) { if (r.gold) C.heroes[i].gold += r.gold; [r.drop, r.relic, r.con].forEach(function (d) { if (d) toBag(d); }); }); C.wins[id] = (C.wins[id] || 0) + 1; return !was && hubOpen() ? 'The Town Hub is open!' : 'Loot shared out. Items are in the team bag.'; }); go('party'); },
  crown: function (id) { act('You beat the game. All of it.', function () { C.wins[id] = (C.wins[id] || 0) + 1; }); },
  jump: function (t) { t = +t; act('Ready for Tier ' + t + '.', function () { C.heroes = C.heroes.map(function (h) { var x = hero(h.n, h.cls, t); x.pit = t >= 5 ? 2 : t >= 4 ? 1 : 0; return x; }); C.bag = []; C.cons = {}; C.rows = {}; C.open = t; }); },
  newgame: function () { C = fresh(); UNDO = []; U.buyer = 0; U.sheet = null; U.loot = null; save(); $('toast').hidden = true; go('party'); },
  copy: function () { var t = JSON.stringify(C), ok = function () { toast('Copied. Paste it into Load a team on the other phone.'); }; if (navigator.clipboard) navigator.clipboard.writeText(t).then(ok, function () { toast('This browser won’t let me copy.'); }); else toast('This browser won’t let me copy.'); },
  restore: function () { try { var c = JSON.parse($('rt').value); if (!good(c)) throw 0; clean(c); act('Team loaded.', function () { C = c; if (C.heroes.length) C.on = true; }); } catch (e) { toast('That isn’t a saved team. Copy the whole text and try again.'); } },
  additem: function (id) { if (id) act(esc(G.acts[id].n) + ' is in the bag.', function () { toBag(id); }); }, win: function (id) { if (id) act('', function () { if (C.wins[id]) delete C.wins[id]; else C.wins[id] = 1; return esc(boss(id).n) + (C.wins[id] ? ' is marked beaten.' : ' is no longer marked beaten.'); }); }
};

/* ---------- drawing ---------- */
var LAST = '';
function render(stay) {
  var r = location.hash.slice(1).split('/'), v = !C.on ? 'setup' : V[r[0]] && r[0] !== 'setup' ? r[0] : 'party', y = window.scrollY, here = v + '/' + r.slice(1).join('/');
  var f = document.activeElement, k = f && f.dataset && f.dataset.do ? [f.dataset.do, f.dataset.a, f.dataset.b] : null;
  if (v !== 'loot') U.loot = null;
  $('app').innerHTML = V[v](r[1], r[2]);
  $('over').innerHTML = (C.on ? '<nav aria-label="Main">' + [['party', 'Team', ['party', 'hero', 'more']], ['town', 'Town Hub', ['town']], ['bosses', 'Bosses', ['bosses', 'boss', 'loot', 'words']]].map(function (t) { return '<button data-do="go" data-a="' + t[0] + '"' + (t[2].indexOf(v) >= 0 ? ' aria-current="page"' : '') + '>' + t[1] + '</button>'; }).join('') + '</nav>' : '') +
    (U.sheet ? '<div class="veil"><div class="sheet" role="dialog" aria-modal="true" tabindex="-1">' + SH[U.sheet[0]](U.sheet[1], U.sheet[2]) + '<button data-do="close">' + (U.sheet[0] === 'how' ? 'Close' : 'Never mind') + '</button></div></div>' : '');
  window.scrollTo(0, stay === true || here === LAST ? y : 0); LAST = here;
  if (U.sheet) document.querySelector('.sheet').focus({ preventScroll: true });
  else if (k) { var m = [].filter.call(document.querySelectorAll('[data-do]'), function (e) { return e.dataset.do === k[0] && e.dataset.a === k[1] && e.dataset.b === k[2]; })[0]; if (m) m.focus({ preventScroll: true }); }
}
document.addEventListener('click', function (e) {
  if (e.target.classList && e.target.classList.contains('veil')) return D.close();
  var b = e.target.closest && e.target.closest('[data-do]'); if (b && !b.disabled) D[b.dataset.do](b.dataset.a, b.dataset.b, b.dataset.c);
});
document.addEventListener('change', function (e) { var k = e.target.dataset && e.target.dataset.ch; if (k) D[k](e.target.value); });
document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && U.sheet) D.close(); });
window.addEventListener('hashchange', function () { U.sheet = null; render(); });
C = load(); fill(); render();
window.SIRKTABLE = { get C() { return C; }, set C(x) { C = x; }, U: U, D: D, deck: deck, tierOpen: tierOpen, hubOpen: hubOpen, whyNot: whyNot, stat: stat, render: render };
})();
