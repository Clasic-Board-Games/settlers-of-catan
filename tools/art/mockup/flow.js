// Turn director for New Frontier: runs bots, sequences animations, exposes s.ui for the view.
// hooks: { render(), wait(ms, fn) }. Seat 0 is the human.
function makeFlow(s, hooks) {
  var E = NF, HUMAN = 0;
  s.ui = { mode: null, rolling: false, pops: [], glow: -1, flash: null, drop: {}, offer: null, resp: null, card: null, pick: [], sel: null, award: null, popId: 0, special: false };
  function R() { hooks.render(); }
  function W(ms, fn) { hooks.wait(Math.round(ms * (s.speed || 1)), fn); }
  function P(i) { return s.players[i == null ? s.turn : i]; }
  function bot(i) { return P(i).bot; }
  function flash(text, tone) { var id = Math.random(); s.ui.flash = { text: text, tone: tone || 'good', id: id }; W(1700, function () { if (s.ui.flash && s.ui.flash.id === id) { s.ui.flash = null; R(); } }); }
  function pop(list) { // resource chips rising off tiles
    list.forEach(function (g) { s.ui.pops.push({ id: ++s.ui.popId, h: g.h, v: g.v, r: g.r, n: g.n || 1, pi: g.pi }); });
    var ids = list.length; W(1500, function () { s.ui.pops.splice(0, ids); R(); });
  }
  function dropAnim(key) { s.ui.drop[key] = 1; W(900, function () { delete s.ui.drop[key]; R(); }); }
  function award(ev, what) { if (ev && ev.to >= 0 && ev.to !== ev.from) { s.ui.award = { what: what, pi: ev.to, id: Math.random() }; W(2200, function () { s.ui.award = null; R(); }); } }
  function over() { if (s.phase === 'over') { s.ui.mode = 'over'; R(); return true; } return false; }

  // ---------- setup ----------
  function start() {
    E.log(s, P(s.first).name + ' rolled highest and places first.', s.first);
    flash(P(s.first).name + ' goes first');
    R(); W(900, setupNext);
  }
  function setupNext() {
    if (s.phase !== 'setup') { flash('Setup done · ' + P().name + ' rolls first'); return W(1300, startTurn); }
    if (bot()) {
      s.ui.mode = null; R();
      W(800, function () {
        var v = E.botSetupTown(s), ev = E.placeTown(s, v); dropAnim('v' + v); if (ev.got.length) pop(ev.got); R();
        W(700, function () { var e = E.botSetupRoad(s); E.placeRoad(s, e); dropAnim('e' + e); R(); W(500, setupNext); });
      });
    } else { s.ui.mode = s.setupNeed === 'town' ? 'town' : 'road'; s.ui.setup = true; R(); }
  }

  // ---------- turns ----------
  function startTurn() {
    s.ui.mode = null; s.ui.setup = false; s.ui.glow = -1;
    if (E.checkWin(s)) return over();
    R();
    if (!bot()) { s.ui.mode = 'roll'; R(); return; }
    W(700, function () {
      var p = P(), crew = p.dev.find(function (c) { return c.k === 'crew' && E.playable(s, s.turn, c); });
      var hurt = s.hexes[s.robber].verts.some(function (v) { return s.verts[v].owner === s.turn; });
      if (crew && (hurt || p.crews >= 2 && s.R() < 0.4)) { playCrewFlow(s.turn, roll); return; }
      roll();
    });
  }
  function roll(forced) {
    s.ui.mode = null; s.ui.rolling = true; R();
    W(1000, function () {
      var res = E.roll(s, forced);
      s.ui.rolling = false;
      if (res.n === 7) { flash('7 · Blackout!', 'bad'); R(); W(900, discards); return; }
      s.ui.glow = res.n;
      if (res.gains.length) pop(res.gains); else flash('No production');
      R();
      W(1300, function () { s.ui.glow = -1; mainPhase(); });
    });
  }
  function discards() {
    Object.keys(s.discards).forEach(function (k) { var i = +k; if (bot(i)) { E.discard(s, i, E.botDiscard(s, i)); } });
    if (s.discards[HUMAN]) { s.ui.mode = 'discard'; s.ui.pick = {}; R(); return; }
    R(); robberStep();
  }
  function robberStep() {
    if (bot()) {
      W(700, function () {
        var hx = E.botRobberHex(s, s.turn); E.moveRobber(s, hx); R();
        W(900, function () { var vs = E.victims(s, hx, s.turn); if (vs.length) { vs.sort(function (a, b) { return E.vp(s, b) - E.vp(s, a); }); stealFrom(vs[0]); } else afterRobber(); });
      });
    } else { s.ui.mode = 'robber'; R(); }
  }
  function stealFrom(o) {
    var r = E.steal(s, o);
    if (r && (s.turn === HUMAN || o === HUMAN)) flash(s.turn === HUMAN ? 'You took 1 ' + E.RNAME[r] : P().name + ' took your ' + E.RNAME[r], s.turn === HUMAN ? 'good' : 'bad');
    R(); W(800, afterRobber);
  }
  function afterRobber() { E.afterRobber(s); if (over()) return; if (s.phase === 'roll') { if (bot()) roll(); else { s.ui.mode = 'roll'; R(); } } else mainPhase(); }
  function playCrewFlow(pi, then) {
    var ev = E.playCrew(s, pi); s.ui.card = { k: 'crew', pi: pi, id: Math.random() }; award(ev, 'Top Crew'); R();
    W(1500, function () { s.ui.card = null; robberStep(); });
  }
  function mainPhase() {
    if (over()) return;
    if (!bot()) { s.ui.mode = 'main'; R(); return; }
    s.botOffered = false; s.botSteps = 0; W(700, botMain);
  }
  function botMain() {
    if (over()) return;
    var pi = s.turn, p = P(), steps = ++s.botSteps;
    if (steps > 14) return finishTurn();
    // progress cards
    var card = p.dev.find(function (c) { return c.k !== 'crew' && c.k !== 'vp' && E.playable(s, pi, c); });
    if (card) {
      if (card.k === 'grant' && E.legalRoads(s, pi).length) { E.playGrant(s, pi); s.ui.card = { k: 'grant', pi: pi, id: Math.random() }; R(); return W(1300, function () { s.ui.card = null; botGrant(); }); }
      if (card.k === 'drop') { var need = E.needs(s, pi).cost, want = E.RES.filter(function (r) { return (need[r] || 0) > p.res[r]; }); var a = want[0] || 'steel', b = want[1] || want[0] || 'food'; var got = E.playDrop(s, pi, a, b); s.ui.card = { k: 'drop', pi: pi, id: Math.random() }; R(); return W(1400, function () { s.ui.card = null; R(); W(300, botMain); }); }
      if (card.k === 'takeover') {
        var best = null, bn = 2; E.RES.forEach(function (r) { var n = 0; s.players.forEach(function (o, i) { if (i !== pi) n += o.res[r]; }); if (n > bn) { bn = n; best = r; } });
        if (best) { var from = E.playTakeover(s, pi, best); s.ui.card = { k: 'takeover', pi: pi, r: best, id: Math.random() }; if (from.some(function (f) { return f.pi === HUMAN; })) flash(P().name + ' took all your ' + E.RNAME[best], 'bad'); R(); return W(1500, function () { s.ui.card = null; R(); W(300, botMain); }); }
      }
    }
    var crew = p.dev.find(function (c) { return c.k === 'crew' && E.playable(s, pi, c); });
    if (crew && s.R() < 0.35) return playCrewFlow(pi);
    if (botBuildOnce(pi)) { R(); return W(850, botMain); }
    var t = E.botBankTrade(s, pi);
    if (t) { flash(P().name + ' trades at the ' + (E.rate(s, pi, t.give) < 4 ? 'harbor' : 'bank'), 'info'); R(); return W(800, botMain); }
    if (!s.botOffered && s.R() < 0.45) {
      s.botOffered = true;
      var o = E.botOffer(s, pi);
      if (o && !bot(HUMAN) && E.total(P(HUMAN)) > 0) { s.ui.offer = { from: pi, give: o.give, get: o.get }; s.ui.mode = 'offer'; R(); return; }
    }
    finishTurn();
  }
  function botBuildOnce(pi, special) {
    var p = P(pi), n = E.needs(s, pi);
    var tryOne = function (w) {
      if (!E.canBuild(s, pi, w)) return false;
      if (w === 'city') { var L = E.legalCities(s, pi); L.sort(function (a, b) { return E.pipsAt(s, b) - E.pipsAt(s, a); }); E.placeCity(s, L[0]); dropAnim('v' + L[0]); return true; }
      if (w === 'town') { var T = E.legalTowns(s, pi); T.sort(function (a, b) { return E.pipsAt(s, b, pi) - E.pipsAt(s, a, pi); }); var ev = E.placeTown(s, T[0]); dropAnim('v' + T[0]); award(ev.lr, 'Longest Highway'); return true; }
      if (w === 'road') { var e = E.bestRoadFor(s, pi); if (e == null) return false; var ev2 = E.placeRoad(s, e); dropAnim('e' + e); award(ev2.lr, 'Longest Highway'); return true; }
      if (w === 'venture') { E.buyVenture(s); s.ui.card = { k: 'back', pi: pi, id: Math.random() }; W(1000, function () { s.ui.card = null; R(); }); return true; }
    };
    if (tryOne('city') || tryOne('town')) return true;
    var townSpots = E.legalTowns(s, pi).length;
    if ((!townSpots || p.res.timber + p.res.concrete >= 4 || s.R() < 0.3) && p.roads > 0 && tryOne('road')) return true;
    if ((n.goal !== 'city' || p.res.steel >= 4) && tryOne('venture')) return true;
    return false;
  }
  function botGrant() {
    if (over()) return;
    if (s.freeRoads > 0 && E.legalRoads(s, s.turn).length) { var e = E.bestRoadFor(s, s.turn); var ev = E.placeRoad(s, e, true); dropAnim('e' + e); award(ev.lr, 'Longest Highway'); s.freeRoads--; R(); return W(700, botGrant); }
    s.freeRoads = 0; s.phase = 'main'; R(); W(400, botMain);
  }
  function finishTurn() {
    if (over()) return;
    s.ui.mode = null; R();
    if (!s.big) return W(500, function () { E.endTurn(s); startTurn(); });
    s.sbq = E.specialQueue(s); W(400, specialNext);
  }
  // 5-6 players: special building phase
  function specialNext() {
    var i = s.sbq.shift();
    if (i == null) { s.phase = 'main'; s.builder = null; s.ui.special = false; E.endTurn(s); return startTurn(); }
    s.phase = 'special'; s.builder = i; s.ui.special = true;
    if (!E.canBuildAny(s, i)) return specialNext();
    if (bot(i)) { flash(P(i).name + ' · special build', 'info'); R(); return W(700, function () { var k = 0; while (k++ < 3 && botBuildOnce(i, true)); R(); W(800, specialNext); }); }
    s.ui.mode = 'special'; R();
  }

  // ---------- human actions ----------
  var A = {};
  A.roll = function (forced) { if (s.ui.mode === 'roll' && s.turn === HUMAN) roll(forced); };
  A.vertex = function (vi) {
    var m = s.ui.mode;
    if (m === 'town') {
      var ev = E.placeTown(s, vi); dropAnim('v' + vi); if (ev.got && ev.got.length) pop(ev.got); award(ev.lr, 'Longest Highway');
      if (s.phase === 'setup') { s.ui.mode = 'road'; R(); return; }
      s.ui.mode = s.phase === 'special' ? 'special' : 'main'; R(); over();
    } else if (m === 'city') { E.placeCity(s, vi); dropAnim('v' + vi); s.ui.mode = s.phase === 'special' ? 'special' : 'main'; R(); over(); }
  };
  A.edge = function (ei) {
    var m = s.ui.mode;
    if (m === 'road' && s.phase === 'setup') { E.placeRoad(s, ei); dropAnim('e' + ei); s.ui.mode = null; R(); W(500, setupNext); return; }
    if (m === 'road') { var ev = E.placeRoad(s, ei); dropAnim('e' + ei); award(ev.lr, 'Longest Highway'); s.ui.mode = s.phase === 'special' ? 'special' : 'main'; R(); over(); return; }
    if (m === 'grant') { var ev2 = E.placeRoad(s, ei, true); dropAnim('e' + ei); award(ev2.lr, 'Longest Highway'); s.freeRoads--; if (s.phase === 'over') { over(); return; }
      if (s.freeRoads <= 0 || !E.legalRoads(s, HUMAN).length) { s.freeRoads = 0; s.phase = 'main'; s.ui.mode = 'main'; } R(); over(); }
  };
  A.build = function (w) {
    if (!E.canBuild(s, HUMAN, w)) return;
    if (w === 'venture') { var ev = E.buyVenture(s); s.ui.card = { k: ev.card.k, lm: ev.card.lm, pi: HUMAN, id: Math.random(), bought: true }; R(); over(); return; }
    s.ui.back = s.ui.mode; s.ui.mode = w; R();
  };
  A.cancel = function () { if (['road', 'town', 'city'].indexOf(s.ui.mode) >= 0 && !s.ui.setup) { s.ui.mode = s.phase === 'special' ? 'special' : 'main'; R(); } };
  A.closeCard = function () { s.ui.card = null; R(); };
  A.hex = function (hi) {
    if (s.ui.mode !== 'robber' || hi === s.robber) return;
    E.moveRobber(s, hi); var vs = E.victims(s, hi, HUMAN); R();
    if (vs.length > 1) { s.ui.mode = 'steal'; s.ui.victims = vs; R(); }
    else if (vs.length === 1) { s.ui.mode = null; W(500, function () { stealFrom(vs[0]); }); }
    else { s.ui.mode = null; W(400, afterRobber); }
  };
  A.steal = function (o) { if (s.ui.mode === 'steal') { s.ui.mode = null; stealFrom(o); } };
  A.discard = function (cards) { E.discard(s, HUMAN, cards); s.ui.mode = null; R(); W(400, robberStep); };
  A.play = function (k, a, b) {
    var p = P(HUMAN), c = p.dev.find(function (x) { return x.k === k && E.playable(s, HUMAN, x); }); if (!c) return;
    if (k === 'crew') { s.ui.mode = null; var back = s.phase; playCrewFlow(HUMAN); return; }
    if (k === 'grant') { E.playGrant(s, HUMAN); s.ui.mode = 'grant'; flash('Place 2 free roads', 'info'); R(); return; }
    if (k === 'drop') { var got = E.playDrop(s, HUMAN, a, b); flash('+' + got.map(function (r) { return E.RNAME[r]; }).join(' +'), 'good'); s.ui.mode = 'main'; R(); return; }
    if (k === 'takeover') { var from = E.playTakeover(s, HUMAN, a); var n = from.reduce(function (t, f) { return t + f.n; }, 0); flash('+' + n + ' ' + E.RNAME[a], n ? 'good' : 'info'); s.ui.mode = 'main'; R(); }
  };
  A.bank = function (give, get) { if (s.turn === HUMAN && s.phase === 'main' && E.bankTrade(s, HUMAN, give, get)) { flash('+1 ' + E.RNAME[get], 'good'); R(); return true; } return false; };
  A.offer = function (give, get) { // human asks bots; returns responses
    s.ui.resp = s.players.map(function (p, i) { if (i === HUMAN) return null; var a = E.botAccepts(s, i, get, give, HUMAN); return { pi: i, ok: a.ok, why: a.why }; }).filter(Boolean);
    s.ui.respGive = give; s.ui.respGet = get; R();
  };
  A.accept = function (pi) { E.swap(s, HUMAN, pi, s.ui.respGive, s.ui.respGet); s.ui.resp = null; flash('Trade done with ' + P(pi).name, 'good'); R(); };
  A.answerOffer = function (yes) {
    var o = s.ui.offer; if (!o) return;
    var g = {}; g[o.give] = 1; var w = {}; w[o.get] = 1;
    if (yes && P(HUMAN).res[o.get] > 0) { E.swap(s, o.from, HUMAN, g, w); flash('Trade done', 'good'); }
    else E.log(s, 'You turn down ' + P(o.from).name + '’s offer', HUMAN);
    s.ui.offer = null; s.ui.mode = null; R(); W(600, botMain);
  };
  A.end = function () {
    if (s.ui.mode === 'special') { s.ui.mode = null; R(); return W(300, specialNext); }
    if (s.turn !== HUMAN || s.phase !== 'main') return; finishTurn();
  };
  A.start = start;
  return A;
}
if (typeof module !== 'undefined') module.exports = makeFlow;
