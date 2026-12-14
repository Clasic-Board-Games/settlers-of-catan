// New Frontier rules engine: base-game settle-and-build rules for 3-4 players.
// Pure state + rule checks + simple bots. No DOM.
var NF = (function () {
  var RES = ['timber', 'concrete', 'power', 'food', 'steel'];
  var RNAME = { timber: 'Timber', concrete: 'Concrete', power: 'Power', food: 'Food', steel: 'Steel' };
  var TERR = { timber: 'Timberland', concrete: 'Quarry', power: 'Solar Farm', food: 'Farmland', steel: 'Iron Range', desert: 'Badlands' };
  var COST = {
    road: { timber: 1, concrete: 1 },
    town: { timber: 1, concrete: 1, power: 1, food: 1 },
    city: { steel: 3, food: 2 },
    venture: { steel: 1, power: 1, food: 1 }
  };
  var DEV = {
    crew: { name: 'Grid Crew', text: 'Move the Blackout and take 1 random card from a player beside it. Counts toward Top Crew.' },
    grant: { name: 'Highway Grant', text: 'Build 2 roads for free.' },
    drop: { name: 'Supply Drop', text: 'Take any 2 resources from the bank.' },
    takeover: { name: 'Hostile Takeover', text: 'Name a resource. Every player gives you all of theirs.' },
    vp: { name: 'Landmark', text: '1 victory point. Stays hidden until it wins you the game.' }
  };
  var LANDMARKS = ['Stadium', 'Tech Campus', 'City Hall', 'Museum', 'Transit Hub'];
  var PIPS = { 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 8: 5, 9: 4, 10: 3, 11: 2, 12: 1 };
  var TOKENS = [5, 2, 6, 3, 8, 10, 9, 12, 11, 4, 8, 10, 9, 4, 5, 6, 3, 11];
  var TOKENS56 = [2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5, 6, 6, 6, 8, 8, 8, 9, 9, 9, 10, 10, 10, 11, 11, 11, 12, 12];
  function mix(t, c, p, f, st, d) { var a = []; [['timber', t], ['concrete', c], ['power', p], ['food', f], ['steel', st], ['desert', d]].forEach(function (x) { for (var i = 0; i < x[1]; i++) a.push(x[0]); }); return a; }
  var S = 100, SQ3 = Math.sqrt(3);
  var DIRS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];

  function rng(seed) { var x = seed || 1; return function () { x = (x * 1103515245 + 12345) & 0x7fffffff; return x / 0x7fffffff; }; }
  function shuffle(a, R) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(R() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  // ---------- board geometry ----------
  function geometry(big) {
    var rows = big ? [3, 4, 5, 6, 5, 4, 3] : [3, 4, 5, 4, 3], hexes = [], mid = (rows.length - 1) / 2;
    rows.forEach(function (n, ri) {
      for (var c = 0; c < n; c++) hexes.push({ x: (c - (n - 1) / 2) * S * SQ3, y: (ri - mid) * 1.5 * S, row: ri, verts: [], nb: [] });
    });
    hexes.forEach(function (h, i) { hexes.forEach(function (o, j) { if (i !== j && Math.hypot(h.x - o.x, h.y - o.y) < S * SQ3 + 1) h.nb.push(j); }); });
    // spiral order: peel rings from the outside, each ring counterclockwise starting at the top-left corner
    var left = hexes.map(function (h, i) { return i; }), spiral = [];
    while (left.length) {
      var ring = left.filter(function (i) { return hexes[i].nb.filter(function (j) { return left.indexOf(j) >= 0; }).length < 6; });
      if (!ring.length) ring = left.slice();
      var cx = 0, cy = 0; ring.forEach(function (i) { cx += hexes[i].x; cy += hexes[i].y; }); cx /= ring.length; cy /= ring.length;
      var a0 = Math.atan2(hexes[left[0]].y - cy, hexes[left[0]].x - cx);
      var angOf = function (i) { var a = Math.atan2(hexes[i].y - cy, hexes[i].x - cx) - a0; while (a > 1e-6) a -= 2 * Math.PI; return -a; };
      ring.sort(function (i, j) { return angOf(i) - angOf(j); });
      spiral = spiral.concat(ring);
      left = left.filter(function (i) { return ring.indexOf(i) < 0; });
    }
    var verts = [], vkey = {};
    hexes.forEach(function (h, hi) {
      for (var c = 0; c < 6; c++) {
        var ang = Math.PI / 180 * (60 * c - 90);
        var x = h.x + S * Math.cos(ang), y = h.y + S * Math.sin(ang);
        var k = Math.round(x) + ',' + Math.round(y);
        if (vkey[k] == null) { vkey[k] = verts.length; verts.push({ x: x, y: y, hexes: [], adj: [], edges: [] }); }
        var vi = vkey[k];
        verts[vi].hexes.push(hi); h.verts.push(vi);
      }
    });
    var edges = [], ekey = {};
    hexes.forEach(function (h, hi) {
      for (var c = 0; c < 6; c++) {
        var a = h.verts[c], b = h.verts[(c + 1) % 6], k = Math.min(a, b) + '-' + Math.max(a, b);
        if (ekey[k] == null) { ekey[k] = edges.length; edges.push({ a: Math.min(a, b), b: Math.max(a, b), hexes: [] }); verts[a].adj.push(b); verts[b].adj.push(a); verts[a].edges.push(ekey[k]); verts[b].edges.push(ekey[k]); }
        edges[ekey[k]].hexes.push(hi);
      }
    });
    var coast = edges.map(function (e, i) { return i; }).filter(function (i) { return edges[i].hexes.length === 1; });
    function ang(i) { var e = edges[i], mx = (verts[e.a].x + verts[e.b].x) / 2, my = (verts[e.a].y + verts[e.b].y) / 2; return Math.atan2(my, mx); }
    coast.sort(function (i, j) { return ang(i) - ang(j); });
    return { hexes: hexes, verts: verts, edges: edges, coast: coast, spiral: spiral };
  }

  function create(names, bots, opts) {
    opts = opts || {};
    var R = rng(opts.seed || (Date.now() & 0xffff) + 7);
    var big = names.length > 4;
    var g = geometry(big);
    var s = { R: R, big: big, hexes: g.hexes, verts: g.verts, edges: g.edges, coast: g.coast, spiral: g.spiral };
    // terrain with the official mix; reshuffle until no two 6/8 tokens touch
    for (var tries = 0; tries < 200; tries++) {
      var terr = shuffle(big ? mix(6, 5, 6, 6, 5, 2) : mix(4, 3, 4, 4, 3, 1), R);
      var toks = big ? shuffle(TOKENS56.slice(), R) : TOKENS, t = 0;
      s.spiral.forEach(function (hi, i) { var h = s.hexes[hi]; h.type = terr[i]; h.num = h.type === 'desert' ? 0 : toks[t++]; });
      var bad = s.hexes.some(function (h) { return (h.num === 6 || h.num === 8) && h.nb.some(function (n) { var m = s.hexes[n].num; return m === 6 || m === 8; }); });
      if (!bad) break;
    }
    s.robber = s.spiral.filter(function (hi) { return s.hexes[hi].type === 'desert'; })[0];
    s.verts.forEach(function (v) { v.owner = -1; v.city = false; v.port = null; });
    s.edges.forEach(function (e) { e.owner = -1; });
    // 9 harbors on the coastline: 4 generic 3:1 and one 2:1 per resource
    var ptypes = shuffle(big ? ['any', 'any', 'any', 'any', 'any', 'timber', 'concrete', 'power', 'power', 'food', 'steel'] : ['any', 'any', 'any', 'any', 'timber', 'concrete', 'power', 'food', 'steel'], R);
    var spots = ptypes.map(function (x, i) { return Math.floor(i * s.coast.length / ptypes.length); });
    s.ports = spots.map(function (k, i) {
      var e = s.edges[s.coast[k]];
      s.verts[e.a].port = ptypes[i]; s.verts[e.b].port = ptypes[i];
      return { edge: s.coast[k], type: ptypes[i] };
    });
    var COLORS = ['#22c7f0', '#ff4f9a', '#9ee03a', '#ffb21f', '#a77bff', '#f2f2f2'];
    s.players = names.map(function (n, i) {
      return { name: n, bot: !!bots[i], color: COLORS[i], res: { timber: 0, concrete: 0, power: 0, food: 0, steel: 0 }, dev: [], played: 0, crews: 0, roads: 15, towns: 5, cities: 4, road: 0, vpCards: 0 };
    });
    var nb = big ? 24 : 19; s.bank = { timber: nb, concrete: nb, power: nb, food: nb, steel: nb };
    var deck = [];
    for (var i = 0; i < (big ? 20 : 14); i++) deck.push('crew');
    deck.push('grant', 'grant', 'drop', 'drop', 'takeover', 'takeover');
    if (big) deck.push('grant', 'drop', 'takeover');
    for (var j = 0; j < 5; j++) deck.push('vp');
    s.deck = shuffle(deck, R);
    s.lmIdx = 0;
    s.longest = -1; s.army = -1;
    s.first = opts.first != null ? opts.first : Math.floor(R() * names.length);
    var n = names.length, ord = [];
    for (var a = 0; a < n; a++) ord.push((s.first + a) % n);
    s.setupOrder = ord.concat(ord.slice().reverse());
    s.setupStep = 0; s.setupNeed = 'town'; s.setupLast = -1;
    s.turn = s.setupOrder[0]; s.turnNo = 0; s.phase = 'setup';
    s.rolled = false; s.devPlayed = false; s.dice = [1, 1];
    s.log = []; s.winner = -1; s.goal = opts.goal || 10;
    s.freeRoads = 0; s.discards = {};
    return s;
  }

  function actor(s) { return s.phase === 'special' ? s.builder : s.turn; }
  function log(s, t, who) { s.log.unshift({ t: t, who: who == null ? -1 : who }); if (s.log.length > 40) s.log.pop(); }
  function d6(s) { return 1 + Math.floor(s.R() * 6); }
  function total(p) { return RES.reduce(function (a, r) { return a + p.res[r]; }, 0); }
  function canPay(p, cost) { for (var r in cost) if (p.res[r] < cost[r]) return false; return true; }
  function pay(s, p, cost) { for (var r in cost) { p.res[r] -= cost[r]; s.bank[r] += cost[r]; } }

  // ---------- placement legality ----------
  function distanceOk(s, vi) { var v = s.verts[vi]; if (v.owner >= 0) return false; return v.adj.every(function (a) { return s.verts[a].owner < 0; }); }
  function touchesOwnRoad(s, vi, pi) { return s.verts[vi].edges.some(function (e) { return s.edges[e].owner === pi; }); }
  function legalTowns(s, pi, setup) {
    var out = [];
    for (var i = 0; i < s.verts.length; i++) if (distanceOk(s, i) && (setup || touchesOwnRoad(s, i, pi))) out.push(i);
    return out;
  }
  function roadOk(s, ei, pi) {
    var e = s.edges[ei]; if (e.owner >= 0) return false;
    return [e.a, e.b].some(function (v) {
      var vv = s.verts[v];
      if (vv.owner === pi) return true;
      if (vv.owner >= 0) return false; // opponent building blocks connection through it
      return vv.edges.some(function (x) { return x !== ei && s.edges[x].owner === pi; });
    });
  }
  function legalRoads(s, pi) {
    if (s.phase === 'setup') { var v = s.setupLast; return s.verts[v].edges.filter(function (e) { return s.edges[e].owner < 0; }); }
    var out = []; for (var i = 0; i < s.edges.length; i++) if (roadOk(s, i, pi)) out.push(i); return out;
  }
  function legalCities(s, pi) { var out = []; s.verts.forEach(function (v, i) { if (v.owner === pi && !v.city) out.push(i); }); return out; }

  // ---------- scoring ----------
  function vp(s, pi, showHidden) {
    var p = s.players[pi], v = 0;
    s.verts.forEach(function (x) { if (x.owner === pi) v += x.city ? 2 : 1; });
    if (s.longest === pi) v += 2; if (s.army === pi) v += 2;
    if (showHidden) v += p.vpCards;
    return v;
  }
  function roadLen(s, pi) {
    var best = 0;
    function dfs(v, used) {
      var m = 0;
      s.verts[v].edges.forEach(function (ei) {
        if (used[ei] || s.edges[ei].owner !== pi) return;
        var e = s.edges[ei], w = e.a === v ? e.b : e.a;
        used[ei] = 1;
        var blocked = s.verts[w].owner >= 0 && s.verts[w].owner !== pi;
        m = Math.max(m, 1 + (blocked ? 0 : dfs(w, used)));
        used[ei] = 0;
      });
      return m;
    }
    s.verts.forEach(function (v, i) { if (v.edges.some(function (e) { return s.edges[e].owner === pi; })) best = Math.max(best, dfs(i, {})); });
    return best;
  }
  function updateLongest(s) {
    var lens = s.players.map(function (p, i) { return (p.road = roadLen(s, i)); });
    var max = Math.max.apply(null, lens), old = s.longest;
    if (max < 5) s.longest = -1;
    else {
      var cand = []; lens.forEach(function (l, i) { if (l === max) cand.push(i); });
      if (cand.indexOf(s.longest) < 0) s.longest = cand.length === 1 ? cand[0] : -1;
    }
    return old !== s.longest ? { from: old, to: s.longest } : null;
  }
  function checkWin(s) {
    if (s.phase === 'setup' || s.phase === 'special' || s.winner >= 0) return false;
    if (vp(s, s.turn, true) >= s.goal) { s.winner = s.turn; s.phase = 'over'; log(s, s.players[s.turn].name + ' reaches ' + vp(s, s.turn, true) + ' points and wins!', s.turn); return true; }
    return false;
  }

  // ---------- actions (return event objects for animation) ----------
  function placeTown(s, vi) {
    var pi = actor(s), p = s.players[pi], v = s.verts[vi], ev = { kind: 'town', v: vi, pi: pi, got: [] };
    if (s.phase === 'setup') {
      v.owner = pi; p.towns--; s.setupLast = vi; s.setupNeed = 'road';
      if (s.setupStep >= s.players.length) {
        v.hexes.forEach(function (h) { var t = s.hexes[h].type; if (t !== 'desert' && s.bank[t] > 0) { p.res[t]++; s.bank[t]--; ev.got.push({ h: h, r: t, pi: pi }); } });
      }
    } else { pay(s, p, COST.town); v.owner = pi; p.towns--; }
    log(s, p.name + ' builds a town' + (v.port ? ' on a ' + (v.port === 'any' ? '3:1' : RNAME[v.port] + ' 2:1') + ' harbor' : ''), pi);
    ev.lr = updateLongest(s);
    checkWin(s);
    return ev;
  }
  function placeRoad(s, ei, free) {
    var pi = actor(s), p = s.players[pi];
    if (s.phase !== 'setup' && !free) pay(s, p, COST.road);
    s.edges[ei].owner = pi; p.roads--;
    var ev = { kind: 'road', e: ei, pi: pi };
    if (s.phase === 'setup') {
      s.setupStep++;
      log(s, p.name + ' lays a road', pi);
      if (s.setupStep >= s.setupOrder.length) { s.phase = 'roll'; s.turn = s.first; s.turnNo = 1; log(s, 'Setup done. ' + s.players[s.first].name + ' rolls first.', s.first); }
      else { s.turn = s.setupOrder[s.setupStep]; s.setupNeed = 'town'; }
    } else log(s, p.name + (free ? ' lays a free road' : ' builds a road'), pi);
    ev.lr = updateLongest(s);
    if (ev.lr && ev.lr.to >= 0) log(s, s.players[ev.lr.to].name + ' takes Longest Highway (' + s.players[ev.lr.to].road + ' roads)', ev.lr.to);
    checkWin(s);
    return ev;
  }
  function placeCity(s, vi) {
    var pi = actor(s), p = s.players[pi]; pay(s, p, COST.city);
    s.verts[vi].city = true; p.cities--; p.towns++;
    log(s, p.name + ' raises a city', pi);
    checkWin(s);
    return { kind: 'city', v: vi, pi: pi };
  }
  function buyVenture(s) {
    var pi = actor(s), p = s.players[pi]; pay(s, p, COST.venture);
    var k = s.deck.pop(), card = { k: k, t: s.turnNo, lm: k === 'vp' ? LANDMARKS[s.lmIdx++ % 5] : null };
    p.dev.push(card); if (k === 'vp') p.vpCards++;
    log(s, p.name + ' buys a Venture card', pi);
    checkWin(s);
    return { kind: 'venture', card: card, pi: pi };
  }
  function canBuild(s, pi, what) {
    var p = s.players[pi];
    if (!((s.phase === 'main' && s.turn === pi) || (s.phase === 'special' && s.builder === pi))) return false;
    if (!canPay(p, COST[what])) return false;
    if (what === 'road') return p.roads > 0 && legalRoads(s, pi).length > 0;
    if (what === 'town') return p.towns > 0 && legalTowns(s, pi).length > 0;
    if (what === 'city') return p.cities > 0 && legalCities(s, pi).length > 0;
    if (what === 'venture') return s.deck.length > 0;
  }
  function playable(s, pi, card) {
    if (s.turn !== pi || s.devPlayed || card.k === 'vp' || card.t === s.turnNo) return false;
    if (card.k === 'crew') return s.phase === 'roll' || s.phase === 'main';
    if (s.phase !== 'main') return false;
    if (card.k === 'grant') return s.players[pi].roads > 0;
    return true;
  }
  function useCard(s, pi, k) {
    var p = s.players[pi], i = p.dev.findIndex(function (c) { return c.k === k && c.t !== s.turnNo; });
    p.dev.splice(i, 1); s.devPlayed = true; p.played++;
    log(s, p.name + ' plays ' + DEV[k].name, pi);
  }
  function playCrew(s, pi) {
    useCard(s, pi, 'crew'); var p = s.players[pi]; p.crews++;
    var ev = { from: s.army, to: s.army };
    var holder = s.army >= 0 ? s.players[s.army].crews : 2;
    if (p.crews >= 3 && p.crews > holder && s.army !== pi) { s.army = pi; ev.to = pi; log(s, p.name + ' takes Top Crew (' + p.crews + ' Grid Crews)', pi); }
    s.back = s.phase; s.phase = 'robber';
    return ev;
  }
  function playDrop(s, pi, a, b) { useCard(s, pi, 'drop'); var p = s.players[pi], got = []; [a, b].forEach(function (r) { if (s.bank[r] > 0) { s.bank[r]--; p.res[r]++; got.push(r); } }); return got; }
  function playTakeover(s, pi, r) {
    useCard(s, pi, 'takeover'); var p = s.players[pi], n = 0, from = [];
    s.players.forEach(function (o, i) { if (i !== pi && o.res[r]) { from.push({ pi: i, n: o.res[r] }); n += o.res[r]; p.res[r] += o.res[r]; o.res[r] = 0; } });
    log(s, p.name + ' takes ' + n + ' ' + RNAME[r] + ' from everyone', pi);
    return from;
  }
  function playGrant(s, pi) { useCard(s, pi, 'grant'); s.freeRoads = Math.min(2, s.players[pi].roads); s.phase = 'grant'; }

  // ---------- dice and production ----------
  function roll(s, forced) {
    var a = forced ? forced[0] : d6(s), b = forced ? forced[1] : d6(s);
    s.dice = [a, b]; s.rolled = true;
    var n = a + b, p = s.players[s.turn];
    log(s, p.name + ' rolls ' + n, s.turn);
    if (n === 7) {
      s.discards = {};
      s.players.forEach(function (o, i) { var t = total(o); if (t > 7) s.discards[i] = Math.floor(t / 2); });
      s.phase = Object.keys(s.discards).length ? 'discard' : 'robber'; s.back = 'main';
      return { n: n, gains: [] };
    }
    var owed = {}, gains = [];
    s.hexes.forEach(function (h, hi) {
      if (h.num !== n || hi === s.robber) return;
      h.verts.forEach(function (vi) {
        var v = s.verts[vi]; if (v.owner < 0) return;
        var k = v.city ? 2 : 1;
        gains.push({ h: hi, v: vi, pi: v.owner, r: h.type, n: k });
        owed[h.type] = owed[h.type] || {}; owed[h.type][v.owner] = (owed[h.type][v.owner] || 0) + k;
      });
    });
    var ok = [];
    Object.keys(owed).forEach(function (r) {
      var who = Object.keys(owed[r]), need = who.reduce(function (a, i) { return a + owed[r][i]; }, 0);
      if (need <= s.bank[r]) { who.forEach(function (i) { s.players[i].res[r] += owed[r][i]; s.bank[r] -= owed[r][i]; }); ok.push(r); }
      else if (who.length === 1) { var give = s.bank[r]; s.players[who[0]].res[r] += give; s.bank[r] = 0; ok.push(r); log(s, 'The bank runs low on ' + RNAME[r] + '.', -1); }
      else log(s, 'The bank is short on ' + RNAME[r] + ': nobody gets any.', -1);
    });
    gains = gains.filter(function (g) { return ok.indexOf(g.r) >= 0; });
    s.phase = 'main';
    return { n: n, gains: gains };
  }
  function discard(s, pi, cards) {
    var p = s.players[pi]; for (var r in cards) { p.res[r] -= cards[r]; s.bank[r] += cards[r]; }
    log(s, p.name + ' discards ' + s.discards[pi], pi);
    delete s.discards[pi];
    if (!Object.keys(s.discards).length) s.phase = 'robber';
  }
  function victims(s, hi, pi) {
    var out = [];
    s.hexes[hi].verts.forEach(function (vi) { var o = s.verts[vi].owner; if (o >= 0 && o !== pi && out.indexOf(o) < 0 && total(s.players[o]) > 0) out.push(o); });
    return out;
  }
  function moveRobber(s, hi) { s.robber = hi; log(s, s.players[s.turn].name + ' sends the Blackout to ' + TERR[s.hexes[hi].type] + (s.hexes[hi].num ? ' ' + s.hexes[hi].num : ''), s.turn); }
  function steal(s, from) {
    var thief = s.players[s.turn], o = s.players[from], pool = [];
    RES.forEach(function (r) { for (var i = 0; i < o.res[r]; i++) pool.push(r); });
    var r = pool.length ? pool[Math.floor(s.R() * pool.length)] : null;
    if (r) { o.res[r]--; thief.res[r]++; log(s, thief.name + ' takes a card from ' + o.name, s.turn); }
    return r;
  }
  function afterRobber(s) { s.phase = s.back === 'roll' ? 'roll' : 'main'; checkWin(s); }

  // ---------- trading ----------
  function rate(s, pi, r) {
    var best = 4;
    s.verts.forEach(function (v) { if (v.owner === pi && v.port) { if (v.port === r) best = 2; else if (v.port === 'any') best = Math.min(best, 3); } });
    return best;
  }
  function bankTrade(s, pi, give, get) {
    var p = s.players[pi], k = rate(s, pi, give);
    if (p.res[give] < k || s.bank[get] < 1 || give === get) return false;
    p.res[give] -= k; s.bank[give] += k; p.res[get]++; s.bank[get]--;
    log(s, p.name + ' trades ' + k + ' ' + RNAME[give] + ' for 1 ' + RNAME[get] + (k < 4 ? ' at a harbor' : ' with the bank'), pi);
    return true;
  }
  function swap(s, a, b, give, get) { // a gives `give` to b, b gives `get` to a
    var pa = s.players[a], pb = s.players[b];
    for (var r in give) { pa.res[r] -= give[r]; pb.res[r] += give[r]; }
    for (var q in get) { pb.res[q] -= get[q]; pa.res[q] += get[q]; }
    log(s, pa.name + ' and ' + pb.name + ' make a trade', a);
  }
  function endTurn(s) {
    s.turn = (s.turn + 1) % s.players.length; s.turnNo++; s.phase = 'roll'; s.rolled = false; s.devPlayed = false;
  }
  // 5-6 players: after each turn, every other player in turn order may build (no trades, no Venture plays)
  function specialQueue(s) { var q = []; for (var k = 1; k < s.players.length; k++) q.push((s.turn + k) % s.players.length); return q; }
  function canBuildAny(s, pi) { return ['road', 'town', 'city', 'venture'].some(function (w) { return canBuild(s, pi, w); }); }

  // ---------- bots ----------
  function pipsAt(s, vi, pi) {
    var p = pi != null ? s.players[pi] : null, sc = 0, have = {};
    if (p) s.verts.forEach(function (v) { if (v.owner === pi) v.hexes.forEach(function (h) { have[s.hexes[h].type] = 1; }); });
    s.verts[vi].hexes.forEach(function (h) {
      var x = s.hexes[h]; if (x.type === 'desert') return;
      var w = PIPS[x.num] * (h === s.robber ? 0.4 : 1);
      if (p && !have[x.type]) w *= 1.35;
      if (x.type === 'steel' || x.type === 'food') w *= 1.08;
      sc += w;
    });
    if (s.verts[vi].port) sc += s.verts[vi].port === 'any' ? 1.2 : 0.8;
    return sc;
  }
  function botSetupTown(s) { var L = legalTowns(s, s.turn, true); L.sort(function (a, b) { return pipsAt(s, b, s.turn) - pipsAt(s, a, s.turn); }); return L[0]; }
  function botSetupRoad(s) {
    var L = legalRoads(s, s.turn), v0 = s.setupLast;
    var sc = function (ei) { var e = s.edges[ei], w = e.a === v0 ? e.b : e.a; var best = 0; s.verts[w].adj.forEach(function (x) { if (x !== v0 && distanceOk(s, x)) best = Math.max(best, pipsAt(s, x, s.turn)); }); return best + s.R() * 0.3; };
    L.sort(function (a, b) { return sc(b) - sc(a); }); return L[0];
  }
  function needs(s, pi) {
    var p = s.players[pi];
    var goal = (p.cities > 0 && legalCities(s, pi).length) ? 'city' : (p.towns > 0 && legalTowns(s, pi).length ? 'town' : (p.roads > 0 ? 'road' : 'venture'));
    if (goal === 'city' && p.res.steel + p.res.food < 2 && legalTowns(s, pi).length && p.towns > 0) goal = 'town';
    return { goal: goal, cost: COST[goal] };
  }
  function bestRoadFor(s, pi) {
    var L = legalRoads(s, pi), best = null, bs = -1;
    L.forEach(function (ei) {
      var e = s.edges[ei], sc = 0;
      [e.a, e.b].forEach(function (v) { if (distanceOk(s, v)) sc = Math.max(sc, pipsAt(s, v, pi) + 2); s.verts[v].adj.forEach(function (w) { if (distanceOk(s, w)) sc = Math.max(sc, pipsAt(s, w, pi) * 0.7); }); });
      sc += s.R() * 0.5;
      if (sc > bs) { bs = sc; best = ei; }
    });
    return best;
  }
  function botRobberHex(s, pi) {
    var best = -1, bs = -1, lead = leader(s, pi);
    s.hexes.forEach(function (h, hi) {
      if (hi === s.robber) return;
      var mine = h.verts.some(function (v) { return s.verts[v].owner === pi; }); if (mine) return;
      var sc = 0; h.verts.forEach(function (v) { var o = s.verts[v].owner; if (o >= 0) sc += (s.verts[v].city ? 2 : 1) * (o === lead ? 1.6 : 1) * (s.players[o].bot ? 1 : 1.1); });
      sc *= (PIPS[h.num] || 0.2); sc += s.R() * 0.2;
      if (sc > bs) { bs = sc; best = hi; }
    });
    if (best < 0) best = s.hexes.findIndex(function (h, i) { return i !== s.robber; });
    return best;
  }
  function leader(s, not) { var b = -1, bv = -1; s.players.forEach(function (p, i) { if (i !== not && vp(s, i) > bv) { bv = vp(s, i); b = i; } }); return b; }
  function botDiscard(s, pi) {
    var p = s.players[pi], n = s.discards[pi], out = {}, need = needs(s, pi).cost;
    var copy = {}; RES.forEach(function (r) { copy[r] = p.res[r]; });
    while (n > 0) {
      var pick = RES.slice().sort(function (a, b) { return (copy[b] - (need[b] || 0) * 1.5) - (copy[a] - (need[a] || 0) * 1.5); })[0];
      if (!copy[pick]) pick = RES.find(function (r) { return copy[r] > 0; });
      copy[pick]--; out[pick] = (out[pick] || 0) + 1; n--;
    }
    return out;
  }
  function botBankTrade(s, pi) {
    var p = s.players[pi], need = needs(s, pi).cost, miss = null;
    RES.forEach(function (r) { if ((need[r] || 0) > p.res[r] && !miss) miss = r; });
    if (!miss) return false;
    var give = RES.filter(function (r) { return r !== miss && p.res[r] - (need[r] || 0) >= rate(s, pi, r); })[0];
    if (!give) return false;
    return bankTrade(s, pi, give, miss) ? { give: give, get: miss } : false;
  }
  // a 1-for-1 offer a bot could make to a player: {give, get}
  function botOffer(s, pi) {
    var p = s.players[pi], need = needs(s, pi).cost, miss = null, extra = null;
    RES.forEach(function (r) { if ((need[r] || 0) > p.res[r] && !miss) miss = r; });
    RES.forEach(function (r) { if (r !== miss && p.res[r] - (need[r] || 0) >= 1 && (!extra || p.res[r] > p.res[extra])) extra = r; });
    return miss && extra ? { give: extra, get: miss } : null;
  }
  // would bot `pi` accept getting `get` and giving `give` (counts)?
  function botAccepts(s, pi, giveMap, getMap, from) {
    var p = s.players[pi], need = needs(s, pi).cost;
    for (var r in giveMap) if (p.res[r] < giveMap[r]) return { ok: false, why: 'doesn’t have it' };
    if (vp(s, from, false) >= s.goal - 2) return { ok: false, why: 'won’t help the leader' };
    var value = 0;
    for (var a in getMap) value += getMap[a] * ((need[a] || 0) > p.res[a] ? 1.6 : 0.8);
    for (var b in giveMap) value -= giveMap[b] * ((need[b] || 0) >= p.res[b] ? 1.7 : 0.7);
    return value > 0 ? { ok: true } : { ok: false, why: 'not a good deal for them' };
  }

  return {
    RES: RES, RNAME: RNAME, TERR: TERR, COST: COST, DEV: DEV, PIPS: PIPS, S: S,
    create: create, log: log, actor: actor, specialQueue: specialQueue, canBuildAny: canBuildAny, total: total, canPay: canPay, vp: vp, roadLen: roadLen,
    legalTowns: legalTowns, legalRoads: legalRoads, legalCities: legalCities, distanceOk: distanceOk,
    placeTown: placeTown, placeRoad: placeRoad, placeCity: placeCity, buyVenture: buyVenture, canBuild: canBuild,
    playable: playable, playCrew: playCrew, playDrop: playDrop, playTakeover: playTakeover, playGrant: playGrant,
    roll: roll, discard: discard, victims: victims, moveRobber: moveRobber, steal: steal, afterRobber: afterRobber,
    rate: rate, bankTrade: bankTrade, swap: swap, endTurn: endTurn, checkWin: checkWin,
    pipsAt: pipsAt, botSetupTown: botSetupTown, botSetupRoad: botSetupRoad, needs: needs, bestRoadFor: bestRoadFor,
    botRobberHex: botRobberHex, botDiscard: botDiscard, botBankTrade: botBankTrade, botOffer: botOffer, botAccepts: botAccepts, leader: leader
  };
})();
if (typeof module !== 'undefined') module.exports = NF;
