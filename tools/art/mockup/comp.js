class Component extends DCLogic {
  constructor(p) {
    super(p);
    /*ENGINE*/
    /*FLOW*/
    this.NF = NF; this.makeFlow = makeFlow;
    this.timers = [];
    this.state = { tick: 0, mic: true, cam: true, av: false, help: false, costs: false, trade: false, tab: 'bank', give: null, get: null, tg: {}, tw: {}, disc: {}, dropA: null, dropB: null, pickVent: null, zoom: /*ZOOM0*/, px: 0, py: 0, dragging: false, talk: -1, drawer: false, menu: false };
    this.newGame(this.props.players, this.props.start);
  }
  newGame(np, start) {
    var NF = this.NF, self = this;
    this.timers.forEach(clearTimeout); this.timers = [];
    var n = parseInt(np || '/*NP*/', 10) || 4;
    var names = ['Cade', 'June', 'Walt', 'Rosie', 'Theo', 'Mila'].slice(0, n);
    var mid = (start || '/*START*/') === 'Mid-game';
    this.s = NF.create(names, names.map(function (x, i) { return mid || i > 0; }), { seed: (Date.now() & 0xffff) + 3 });
    var s = this.s;
    if (mid) { // fast-forward: setup plus a few rounds played by bots, then hand seat 0 to the player
      var q = [], f0 = this.makeFlow(s, { render: function () {}, wait: function (ms, fn) { q.push(fn); } }), guard = 0;
      f0.start();
      while (q.length && guard++ < 20000) { q.shift()(); if (s.phase === 'roll' && s.turn === 0 && s.turnNo >= n * 5 && !s.ui.rolling) break; if (s.phase === 'over') break; }
      if (s.phase === 'over') return this.newGame(np, start);
      s.players[0].bot = false;
      s.log.unshift({ t: 'You take over seat 1 in a game already under way.', who: 0 });
    }
    s.speed = 1;
    this.f = this.makeFlow(s, {
      render: function () { self.setState({ tick: (self.state.tick || 0) + 1 }); },
      wait: function (ms, fn) { self.timers.push(setTimeout(fn, ms)); }
    });
    if (mid) { s.ui.mode = 'roll'; } else this.timers.push(setTimeout(function () { self.f.start(); }, 700));
  }
  componentDidMount() {
    var self = this;
    this.talkTimer = setInterval(function () { var r = Math.random(), n = self.s.players.length; self.setState({ talk: r < 0.4 ? -1 : 1 + Math.floor(Math.random() * (n - 1)) }); }, 2400);
  }
  componentWillUnmount() { this.timers.forEach(clearTimeout); clearInterval(this.talkTimer); }
  renderVals() {
    var NF = this.NF, s = this.s, ui = s.ui, st = this.state, self = this, A = this.f;
    var me = s.players[0], cur = s.players[NF.actor(s) == null ? s.turn : NF.actor(s)];
    var PC = /*PCX*/, PCY = /*PCY*/, TILT = /*TILT*/, OX = 700, OY = 650;
    var V = {};
    var set = function (o) { self.setState(o); };
    var RES = NF.RES, RC = { timber: '#3fae5a', concrete: '#b8b2a7', power: '#ffd23f', food: '#f28c38', steel: '#8fb0d4' };
    var rflags = function (r) { return { rT: r === 'timber', rC: r === 'concrete', rP: r === 'power', rF: r === 'food', rS: r === 'steel', rA: r === 'any' }; };
    var mode = ui.mode, myTurn = s.turn === 0 && s.phase !== 'setup', special = s.phase === 'special' && s.builder === 0;
    // ---------------- top bar ----------------
    var round = Math.max(1, Math.ceil(s.turnNo / s.players.length));
    V.roundText = s.phase === 'setup' ? 'Setup · round ' + (s.setupStep < s.players.length ? 1 : 2) : 'Round ' + round;
    V.turnText = s.phase === 'over' ? 'Game over' : s.phase === 'special' ? (s.builder === 0 ? 'Your special build' : s.players[s.builder].name + ' · special build') : (s.turn === 0 ? 'Your turn' : s.players[s.turn].name + '’s turn');
    var tc = s.phase === 'special' ? s.players[s.builder].color : s.players[s.turn].color;
    V.turnStyle = 'display:flex;align-items:center;gap:9px;height:40px;padding:0 16px 0 10px;border-radius:999px;background:#0b1424;border:2px solid ' + tc + ';box-shadow:0 0 18px ' + tc + '55;color:#eef4ff;font:800 15px Inter,sans-serif;white-space:nowrap';
    V.turnDot = 'width:14px;height:14px;border-radius:50%;background:' + tc + ';box-shadow:0 0 10px ' + tc;
    V.tableText = (s.big ? s.players.length + ' players · big island' : s.players.length + ' players') + ' · to ' + s.goal;
    var avBtn = function (on) { return 'display:flex;align-items:center;gap:7px;height:40px;padding:0 13px;border-radius:10px;cursor:pointer;font:800 13px Inter,sans-serif;' + (on ? 'background:#0f5c3a;border:2px solid #3fd68a;color:#e8fff2' : 'background:#5c1420;border:2px solid #ff6b7d;color:#ffe6ea'); };
    V.micStyle = avBtn(st.mic); V.camStyle = avBtn(st.cam);
    V.micOn = st.mic; V.micOff = !st.mic; V.camOn = st.cam; V.camOff = !st.cam;
    V.toggleMicLabel = st.mic ? 'Mic on' : 'Mic off'; V.toggleCamLabel = st.cam ? 'Camera on' : 'Camera off';
    V.toggleMic = function () { set({ mic: !st.mic }); }; V.toggleCam = function () { set({ cam: !st.cam }); };
    V.openAV = function () { set({ av: !st.av }); }; V.avShow = st.av;
    V.toggleHelp = function () { set({ help: !st.help, costs: false }); }; V.helpShow = st.help;
    V.toggleCosts = function () { set({ costs: !st.costs, help: false }); }; V.costsShow = st.costs;
    V.toggleMenu = function () { set({ menu: !st.menu }); }; V.menuShow = st.menu;
    V.newSetup = function () { self.newGame(s.players.length, 'Fresh setup'); set({ menu: false, trade: false }); };
    V.newMid = function () { self.newGame(s.players.length, 'Mid-game'); set({ menu: false, trade: false }); };
    V.toggleDrawer = function () { set({ drawer: !st.drawer }); }; V.drawerShow = st.drawer;
    V.zoomIn = function () { set({ zoom: Math.min(st.zoom + 0.07, /*ZMAX*/) }); };
    V.zoomOut = function () { var z = Math.max(st.zoom - 0.07, /*ZMIN*/); set(z <= /*ZOOM0*/ ? { zoom: z, px: 0, py: 0 } : { zoom: z }); };
    V.zoomLabel = Math.round(st.zoom / /*ZOOM0*/ * 100) + '%';
    // drag the board to look around (pan), a click with no movement still reaches hexes and hotspots
    var PANX = /*PANX*/, PANY = /*PANY*/;
    var clampP = function (v, m) { return Math.max(-m, Math.min(m, v)); };
    V.panDown = function (e) { self.drag = { x: e.clientX, y: e.clientY, px: st.px, py: st.py, moved: false }; };
    V.panMove = function (e) {
      var d = self.drag; if (!d) return;
      var dx = e.clientX - d.x, dy = e.clientY - d.y;
      if (!d.moved && Math.abs(dx) + Math.abs(dy) < 6) return;
      d.moved = true;
      var k = Math.max(1, st.zoom / /*ZOOM0*/);
      set({ px: clampP(d.px + dx, PANX * k), py: clampP(d.py + dy, PANY * k), dragging: true });
    };
    V.panUp = function () { if (self.drag) { self.drag = null; if (st.dragging) set({ dragging: false }); } };
    V.zoomFit = function () { set({ zoom: /*ZOOM0*/, px: 0, py: 0 }); };
    V.stageCursor = st.dragging ? 'grabbing' : 'grab';
    // ---------------- board plane ----------------
    V.planeStyle = 'position:absolute;left:0;top:0;width:1400px;height:1300px;transform-style:preserve-3d;transform-origin:700px 650px;transition:' + (st.dragging ? 'none' : 'transform .6s cubic-bezier(.2,.8,.2,1)') + ';transform:translate(' + (PC - 700 + st.px) + 'px,' + (PCY - 650 + st.py) + 'px) scale(' + (st.zoom * (s.big ? /*BIGK*/ : 1)) + ') rotateX(' + TILT + 'deg)';
    var B = 'transform-origin:50% 100%;transform:rotateX(-' + TILT + 'deg)';
    var seaW = s.big ? 1200 : 1040, seaH = s.big ? 1290 : 1060;
    V.seaStyle = 'position:absolute;left:' + (OX - seaW / 2) + 'px;top:' + (OY - seaH / 2) + 'px;width:' + seaW + 'px;height:' + seaH + 'px;clip-path:polygon(25% 0,75% 0,100% 50%,75% 100%,25% 100%,0 50%);background:radial-gradient(ellipse at 50% 45%,#1a8fb0,#0d5f86 55%,#08385a)';
    V.wallStyle = 'position:absolute;left:' + (OX - seaW / 2 - 22) + 'px;top:' + (OY - seaH / 2 + 16) + 'px;width:' + (seaW + 44) + 'px;height:' + (seaH + 14) + 'px;clip-path:polygon(25% 0,75% 0,100% 50%,75% 100%,25% 100%,0 50%);background:linear-gradient(#3a475c,#1b2433)';
    V.wallTop = 'position:absolute;left:' + (OX - seaW / 2 - 22) + 'px;top:' + (OY - seaH / 2 - 8) + 'px;width:' + (seaW + 44) + 'px;height:' + (seaH + 14) + 'px;clip-path:polygon(25% 0,75% 0,100% 50%,75% 100%,25% 100%,0 50%);background:linear-gradient(135deg,#5d6b82,#3a475c)';
    var hexHint = mode === 'robber';
    V.hexes = s.hexes.map(function (h, hi) {
      var x = OX + h.x, y = OY + h.y, t = h.type, rob = hi === s.robber, glow = ui.glow > 0 && h.num === ui.glow && !rob;
      var red = h.num === 6 || h.num === 8;
      return {
        side: 'position:absolute;left:' + (x - 86) + 'px;top:' + (y - 96) + 'px;width:172px;height:200px;clip-path:polygon(50% 0,100% 25%,100% 75%,50% 100%,0 75%,0 25%);background:#1b2433',
        st: 'position:absolute;left:' + (x - 84) + 'px;top:' + (y - 98) + 'px;width:168px;height:196px;clip-path:polygon(50% 0,100% 25%,100% 75%,50% 100%,0 75%,0 25%);cursor:' + (hexHint && !rob ? 'pointer' : 'default') + ';' + (rob ? 'filter:saturate(.25) brightness(.55)' : ''),
        tap: function () { A.hex(hi); },
        tT: t === 'timber', tC: t === 'concrete', tP: t === 'power', tF: t === 'food', tS: t === 'steel', tD: t === 'desert',
        glow: glow, glowSt: 'position:absolute;left:' + (x - 84) + 'px;top:' + (y - 98) + 'px;width:168px;height:196px;clip-path:polygon(50% 0,100% 25%,100% 75%,50% 100%,0 75%,0 25%);background:radial-gradient(circle,rgba(255,240,170,.0) 35%,rgba(255,230,120,.75));animation:nfGlow .5s ease-in-out 3;pointer-events:none',
        pick: hexHint && !rob, pickSt: 'position:absolute;left:' + (x - 84) + 'px;top:' + (y - 98) + 'px;width:168px;height:196px;clip-path:polygon(50% 0,100% 25%,100% 75%,50% 100%,0 75%,0 25%);background:rgba(255,80,110,.22);animation:nfPulse 1.2s ease-in-out infinite;pointer-events:none',
        numShow: h.num > 0, num: h.num, pips: '•'.repeat(NF.PIPS[h.num] || 0),
        numBb: 'position:absolute;left:' + x + 'px;top:' + (y + 62) + 'px;width:0;height:0;transform-style:preserve-3d;pointer-events:none',
        numSt: 'position:absolute;left:-38px;top:-80px;width:76px;height:76px;box-sizing:border-box;' + B + ';border-radius:50%;background:radial-gradient(circle at 40% 35%,#fffaf0,#e9dfc8);border:3px solid #0b1424;box-shadow:0 5px 0 #0b1424;display:flex;flex-direction:column;align-items:center;justify-content:center;pointer-events:none;' + (glow ? 'outline:4px solid #ffe066;outline-offset:3px' : ''),
        numTxt: 'font:900 34px/1 Inter,sans-serif;color:' + (red ? '#e5243f' : '#0b1424'),
        pipTxt: 'font:900 16px/0.7 Inter,sans-serif;letter-spacing:-1px;color:' + (red ? '#e5243f' : '#0b1424'),
        bb: 'position:absolute;left:' + x + 'px;top:' + (y - 34) + 'px;width:0;height:0;transform-style:preserve-3d;pointer-events:none',
        bbUp: 'position:absolute;left:-46px;top:-84px;width:92px;height:86px;' + B
      };
    });
    // robber (the Blackout)
    var rh = s.hexes[s.robber];
    V.robSt = 'position:absolute;left:' + (OX + rh.x) + 'px;top:' + (OY + rh.y + 30) + 'px;width:0;height:0;transform-style:preserve-3d;transition:left .9s cubic-bezier(.5,0,.3,1),top .9s cubic-bezier(.5,0,.3,1);pointer-events:none;z-index:5';
    V.robUp = 'position:absolute;left:-55px;top:-150px;width:110px;height:150px;' + B;
    // harbors
    V.ports = s.ports.map(function (pt) {
      var e = s.edges[pt.edge], a = s.verts[e.a], b = s.verts[e.b], mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, L = Math.hypot(mx, my), ux = mx / L, uy = my / L;
      var px = OX + mx + ux * 62, py = OY + my + uy * 62;
      var pier = function (v) { var dx = OX + v.x - px, dy = OY + v.y - py, len = Math.hypot(dx, dy), ang = Math.atan2(dy, dx) * 180 / Math.PI; return 'position:absolute;left:' + px + 'px;top:' + (py - 5) + 'px;width:' + len + 'px;height:10px;transform-origin:0 50%;transform:rotate(' + ang + 'deg);background:repeating-linear-gradient(90deg,#c9b48a 0 9px,#8a7550 9px 11px);border:2px solid #3a2e1c'; };
      var f = rflags(pt.type);
      return Object.assign({ p1: pier(a), p2: pier(b), pad: 'position:absolute;left:' + (px - 30) + 'px;top:' + (py - 30) + 'px;width:60px;height:60px;border-radius:14px;background:#3b4a60;border:3px solid #0b1424', bb: 'position:absolute;left:' + px + 'px;top:' + py + 'px;width:0;height:0;transform-style:preserve-3d;pointer-events:none', up: 'position:absolute;left:-44px;top:-92px;width:88px;height:92px;' + B, rate: pt.type === 'any' ? '3:1' : '2:1', lab: pt.type === 'any' ? 'any' : NF.RNAME[pt.type], signBg: 'background:' + (pt.type === 'any' ? '#eef4ff' : RC[pt.type]) }, f);
    });
    // roads
    V.roads = [];
    s.edges.forEach(function (e, ei) {
      if (e.owner < 0) return;
      var a = s.verts[e.a], b = s.verts[e.b], mx = OX + (a.x + b.x) / 2, my = OY + (a.y + b.y) / 2, ang = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI, col = s.players[e.owner].color;
      var dn = ui.drop['e' + ei];
      V.roads.push({ under: 'position:absolute;left:' + (mx - 38) + 'px;top:' + (my - 4) + 'px;width:76px;height:20px;border-radius:5px;background:#0b1424;transform:rotate(' + ang + 'deg)',
        st: 'position:absolute;left:' + (mx - 38) + 'px;top:' + (my - 11) + 'px;width:76px;height:21px;border-radius:5px;box-sizing:border-box;border:3px solid #0b1424;outline:2px solid rgba(255,255,255,.7);background:linear-gradient(' + col + ',' + col + ');box-shadow:inset 0 -4px 0 rgba(0,0,0,.25);transform:rotate(' + ang + 'deg) translateZ(4px);' + (dn ? 'animation:nfRoad .6s cubic-bezier(.2,1.4,.4,1)' : ''),
        stripe: 'position:absolute;left:12px;right:12px;top:6px;height:3px;background:repeating-linear-gradient(90deg,rgba(255,255,255,.85) 0 7px,transparent 7px 13px)' });
    });
    // towns and cities
    V.pieces = [];
    s.verts.forEach(function (v, vi) {
      if (v.owner < 0) return;
      var dn = ui.drop['v' + vi], col = s.players[v.owner].color;
      V.pieces.push({ st: 'position:absolute;left:' + (OX + v.x) + 'px;top:' + (OY + v.y) + 'px;width:0;height:0;transform-style:preserve-3d;pointer-events:none',
        sh: 'position:absolute;left:-36px;top:-16px;width:72px;height:32px;border-radius:50%;background:radial-gradient(' + col + 'aa,rgba(5,10,20,.7) 70%)',
        up: 'position:absolute;left:-' + (v.city ? 50 : 42) + 'px;top:-' + (v.city ? 132 : 80) + 'px;width:' + (v.city ? 100 : 84) + 'px;height:' + (v.city ? 136 : 84) + 'px;filter:drop-shadow(0 0 3px #fff) drop-shadow(0 4px 0 #0b1424);' + B,
        inner: 'width:100%;height:100%;' + (dn ? 'animation:nfDrop .75s cubic-bezier(.3,1.5,.5,1)' : ''),
        ring: dn ? 'position:absolute;left:-60px;top:-26px;width:120px;height:52px;border-radius:50%;border:3px solid ' + col + ';animation:nfRing .8s ease-out forwards' : 'display:none',
        town: !v.city, city: v.city, c: col });
    });
    // hotspots
    var hv = [], he = [];
    if (mode === 'town') hv = NF.legalTowns(s, 0, s.phase === 'setup');
    if (mode === 'city') hv = NF.legalCities(s, 0);
    if (mode === 'road' || mode === 'grant') he = NF.legalRoads(s, 0);
    V.hotV = hv.map(function (vi) { var v = s.verts[vi]; return { st: 'position:absolute;left:' + (OX + v.x - 22) + 'px;top:' + (OY + v.y - 22) + 'px;width:44px;height:44px;border-radius:50%;cursor:pointer;background:rgba(255,255,255,.25);border:4px solid #fff;box-shadow:0 0 18px #22c7f0,inset 0 0 10px #22c7f0;animation:nfPulse 1.1s ease-in-out infinite;transform:translateZ(6px)', tap: function () { A.vertex(vi); } }; });
    V.hotE = he.map(function (ei) { var e = s.edges[ei], a = s.verts[e.a], b = s.verts[e.b], mx = OX + (a.x + b.x) / 2, my = OY + (a.y + b.y) / 2, ang = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI;
      return { st: 'position:absolute;left:' + (mx - 32) + 'px;top:' + (my - 14) + 'px;width:64px;height:28px;border-radius:14px;cursor:pointer;background:rgba(255,255,255,.3);border:4px solid #fff;box-shadow:0 0 16px #22c7f0;animation:nfPulse 1.1s ease-in-out infinite;transform:rotate(' + ang + 'deg) translateZ(6px)', tap: function () { A.edge(ei); } }; });
    // production pops
    V.pops = ui.pops.map(function (pp, k) {
      var h = s.hexes[pp.h], v = pp.v != null ? s.verts[pp.v] : null, x = OX + (v ? (h.x * 0.45 + v.x * 0.55) : h.x), y = OY + (v ? (h.y * 0.45 + v.y * 0.55) : h.y);
      return Object.assign({ st: 'position:absolute;left:' + x + 'px;top:' + y + 'px;width:0;height:0;transform-style:preserve-3d;pointer-events:none', up: 'position:absolute;left:-34px;top:-60px;width:68px;height:60px;' + B,
        chip: 'display:flex;align-items:center;gap:3px;padding:5px 8px 5px 5px;border-radius:12px;background:#0b1424;border:3px solid ' + s.players[pp.pi].color + ';color:#fff;font:900 17px Inter,sans-serif;animation:nfPop 1.5s ease-out forwards;animation-delay:' + (k % 6) * 0.06 + 's;white-space:nowrap',
        txt: '+' + pp.n, ic: 'width:26px;height:26px;border-radius:7px;display:flex;align-items:center;justify-content:center;background:' + RC[pp.r] }, rflags(pp.r));
    });
    // ---------------- dice ----------------
    var faces = { 1: 'rotateX(0deg) rotateY(0deg)', 2: 'rotateY(-90deg)', 3: 'rotateX(-90deg)', 4: 'rotateX(90deg)', 5: 'rotateY(90deg)', 6: 'rotateY(180deg)' };
    V.diceShow = s.phase !== 'setup';
    V.d1 = 'position:absolute;inset:0;transform-style:preserve-3d;' + (ui.rolling ? 'animation:nfTumble .45s linear infinite' : 'transition:transform .5s cubic-bezier(.2,1.6,.4,1);transform:' + faces[s.dice[0]]);
    V.d2 = 'position:absolute;inset:0;transform-style:preserve-3d;' + (ui.rolling ? 'animation:nfTumble .52s linear infinite reverse' : 'transition:transform .6s cubic-bezier(.2,1.6,.4,1);transform:' + faces[s.dice[1]]);
    V.diceSum = ui.rolling ? '…' : (s.rolled || s.turnNo > 1 ? String(s.dice[0] + s.dice[1]) : '–');
    V.diceSumSt = 'font:900 /*DICEPX*/px/1 Unbounded,sans-serif;color:' + (s.dice[0] + s.dice[1] === 7 && !ui.rolling ? '#ff5d73' : '#fff');
    // ---------------- seats / cameras ----------------
    var n = s.players.length, pos = /*SEATPOS*/[n];
    var faceKit = [['#f1c9a5', '#3b2a1e', '#22c7f0', '#2a3550', '#f7d774'], ['#c98b62', '#151515', '#ff4f9a', '#3d2e48', '#a2e3ff'], ['#e8b48f', '#d9d2c4', '#9ee03a', '#2f3e35', '#ffcf9a'], ['#8d5a3b', '#2a1a10', '#ffb21f', '#433026', '#ffe0a3'], ['#f3d2b5', '#b5542b', '#a77bff', '#2b3247', '#c8f0ff'], ['#6e4630', '#0f0f0f', '#f2f2f2', '#36303f', '#ffd0e0']];
    V.seats = s.players.map(function (p, i) {
      var isTurn = (s.phase === 'special' ? s.builder : s.turn) === i && s.phase !== 'over', talk = st.talk === i, fk = faceKit[i];
      var x = pos[i][0], y = pos[i][1], vpv = NF.vp(s, i, i === 0 || s.phase === 'over');
      return { st: 'position:absolute;left:' + x + 'px;top:' + y + 'px;width:/*CAMW*/px;z-index:30;border-radius:14px;overflow:hidden;background:#0b1424;border:3px solid ' + (isTurn ? p.color : '#2a3a55') + ';box-shadow:' + (isTurn ? '0 0 0 3px ' + p.color + '55,0 0 26px ' + p.color + '88' : '0 10px 24px rgba(0,0,0,.5)') + ';transition:box-shadow .3s,border-color .3s',
        vid: 'position:relative;height:/*CAMH*/px;overflow:hidden;' + (talk ? 'box-shadow:inset 0 0 0 3px #3fd68a' : ''),
        name: p.name + (i === 0 ? ' (you)' : ''), dot: 'width:10px;height:10px;border-radius:50%;flex:none;background:' + p.color, vp: vpv,
        cards: NF.total(p), vent: p.dev.length, crews: p.crews, road: p.road, lr: s.longest === i, la: s.army === i, talk: talk && i !== 0,
        you: i === 0, other: i !== 0, camOn: i !== 0 || st.cam, camOff: i === 0 && !st.cam, micMuted: i === 0 && !st.mic, bot: p.bot && i !== 0,
        skin: fk[0], hair: fk[1], shirt: fk[2], bg: fk[3], lamp: fk[4], bob: 'animation:nfBob 3.' + (i + 2) + 's ease-in-out infinite;transform-origin:50px 80px',
        warn: NF.total(p) > 7, cardStyle: 'display:flex;align-items:center;gap:3px;padding:2px 7px;border-radius:7px;font:800 12px Inter,sans-serif;' + (NF.total(p) > 7 ? 'background:#5c1420;color:#ffd5db' : 'background:#16233a;color:#cfe0ff') };
    });
    // ---------------- panel ----------------
    V.hand = RES.map(function (r) { return Object.assign({ name: NF.RNAME[r], n: me.res[r], st: 'position:relative;flex:1;min-width:0;height:/*CARDH*/px;border-radius:10px;border:2px solid #0b1424;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;background:linear-gradient(160deg,' + RC[r] + ',' + RC[r] + 'bb);box-shadow:0 4px 0 #0b1424;' + (me.res[r] ? '' : 'opacity:.4'), ic: 'width:28px;height:28px;display:flex;align-items:center;justify-content:center' }, rflags(r)); });
    V.handTotal = NF.total(me) === 1 ? '1 card' : NF.total(me) + ' cards';
    var canMain = (myTurn && s.phase === 'main' && mode === 'main') || (special && mode === 'special');
    var bl = [['road', 'Road', 'roads', '0 VP · links your spots'], ['town', 'Town', 'towns', '1 VP'], ['city', 'City', 'cities', '2 VP · upgrade a town'], ['venture', 'Venture card', null, 'Draw a card']];
    V.builds = bl.map(function (b) {
      var cost = NF.COST[b[0]], ok = canMain && NF.canBuild(s, 0, b[0]), cl = [];
      for (var r in cost) for (var k = 0; k < cost[r]; k++) cl.push(Object.assign({ st: 'width:20px;height:20px;border-radius:5px;display:flex;align-items:center;justify-content:center;border:1.5px solid #0b1424;background:' + RC[r] }, rflags(r)));
      var on = mode === b[0] && !ui.setup;
      return { label: b[1], left: b[2] ? me[b[2]] + ' left' : s.deck.length + ' in deck', note: b[3], cost: cl, tap: function () { if (on) A.cancel(); else A.build(b[0]); self.setState({ trade: false }); },
        st: 'display:flex;align-items:center;gap:8px;width:100%;min-height:/*BUILDH*/px;padding:4px 8px;box-sizing:border-box;border-radius:10px;text-align:left;cursor:' + (ok || on ? 'pointer' : 'default') + ';font-family:Inter,sans-serif;' + (on ? 'background:#22c7f0;border:2px solid #b8f1ff;color:#04121d' : ok ? 'background:#16304d;border:2px solid #3d6a9a;color:#eef4ff' : 'background:#111a2b;border:2px solid #1f2b40;color:#6c7d99') };
    });
    var ventN = {};
    me.dev.forEach(function (c) { var k = c.k === 'vp' ? 'vp:' + c.lm : c.k; ventN[k] = ventN[k] || { k: c.k, lm: c.lm, n: 0, fresh: 0 }; ventN[k].n++; if (c.t === s.turnNo) ventN[k].fresh++; });
    V.vents = Object.keys(ventN).map(function (k) {
      var c = ventN[k], ok = !special && me.dev.some(function (x) { return x.k === c.k && NF.playable(s, 0, x); }) && (c.k === 'crew' ? (mode === 'roll' || mode === 'main') : mode === 'main');
      var nm = c.k === 'vp' ? c.lm + ' (Landmark)' : NF.DEV[c.k].name;
      return { name: nm + (c.n > 1 ? ' ×' + c.n : ''), text: c.k === 'vp' ? '+1 VP, kept hidden' : NF.DEV[c.k].text, can: ok, cant: !ok, why: c.k === 'vp' ? 'Counts automatically' : (c.fresh === c.n ? 'Bought this turn' : s.devPlayed ? '1 per turn' : special ? 'Not in special build' : 'On your turn'),
        tap: function () { if (c.k === 'drop' || c.k === 'takeover') self.setState({ pickVent: c.k, dropA: null, dropB: null }); else A.play(c.k); },
        bar: 'width:6px;align-self:stretch;border-radius:3px;background:' + (c.k === 'crew' ? '#ff5d73' : c.k === 'vp' ? '#ffd23f' : '#22c7f0') };
    });
    V.noVents = !V.vents.length;
    V.rates = RES.map(function (r) { return Object.assign({ n: NF.rate(s, 0, r) + ':1', st: 'display:flex;align-items:center;gap:3px;padding:2px 6px 2px 3px;border-radius:7px;font:800 12px Inter,sans-serif;color:#eef4ff;background:' + (NF.rate(s, 0, r) < 4 ? '#174a3a' : '#16233a'), ic: 'width:18px;height:18px;border-radius:5px;display:flex;align-items:center;justify-content:center;background:' + RC[r] }, rflags(r)); });
    V.canTrade = myTurn && mode === 'main';
    V.tradeStyle = 'flex:1;min-height:44px;border-radius:10px;font:800 14px Inter,sans-serif;cursor:pointer;' + (V.canTrade ? 'background:#ffb21f;border:2px solid #ffe2a1;color:#1a1204' : 'background:#111a2b;border:2px solid #1f2b40;color:#6c7d99');
    V.openTrade = function () { if (V.canTrade) self.setState({ trade: true, tab: 'bank', give: null, get: null, tg: {}, tw: {} }); };
    // prompt + action
    var prompt = '', big = null;
    if (s.phase === 'over') prompt = s.players[s.winner].name + ' wins the island!';
    else if (mode === 'town' && ui.setup) prompt = 'Tap a glowing corner to place your ' + (s.setupStep < n ? 'first' : 'second') + ' town.' + (s.setupStep >= n ? ' It pays 1 of each tile around it.' : '');
    else if (mode === 'road' && ui.setup) prompt = 'Now tap a glowing edge to lay a road from that town.';
    else if (mode === 'roll') prompt = 'Roll the dice. You can play a Grid Crew first.';
    else if (mode === 'main') prompt = 'Trade, build or play a card. End your turn when done.';
    else if (mode === 'town') prompt = 'Tap a glowing corner to build a town.';
    else if (mode === 'city') prompt = 'Tap one of your towns to raise a city.';
    else if (mode === 'road') prompt = 'Tap a glowing edge to build a road.';
    else if (mode === 'grant') prompt = 'Highway Grant: tap ' + s.freeRoads + ' free road' + (s.freeRoads > 1 ? 's' : '') + '.';
    else if (mode === 'robber') prompt = 'Blackout! Tap a tile to cut its power.';
    else if (mode === 'steal') prompt = 'Pick who to take a card from.';
    else if (mode === 'discard') prompt = 'You hold more than 7. Discard half.';
    else if (mode === 'special') prompt = 'Special build: you may build with what you hold. No trades.';
    else if (mode === 'offer') prompt = s.players[ui.offer.from].name + ' wants to trade.';
    else prompt = s.phase === 'setup' ? s.players[s.turn].name + ' is placing…' : (s.phase === 'special' ? s.players[s.builder].name + ' may build…' : s.players[s.turn].name + ' is playing…');
    V.prompt = prompt;
    V.showRoll = mode === 'roll'; V.showEnd = mode === 'main'; V.showDone = mode === 'special';
    V.showCancel = ['town', 'city', 'road'].indexOf(mode) >= 0 && !ui.setup;
    V.showWait = !V.showRoll && !V.showEnd && !V.showDone && !V.showCancel;
    V.waitText = mode === 'grant' ? 'Place your free roads' : mode === 'robber' ? 'Move the Blackout' : s.phase === 'over' ? 'Game over' : ui.setup ? 'Your placement' : 'Waiting…';
    V.roll = function () { A.roll(); }; V.endTurn = function () { A.end(); }; V.cancel = function () { A.cancel(); };
    V.log = s.log.slice(0, /*LOGN*/).map(function (l) { return { t: l.t, dot: 'width:9px;height:9px;border-radius:50%;flex:none;margin-top:4px;background:' + (l.who >= 0 ? s.players[l.who].color : '#6c7d99') }; });
    // ---------------- modals ----------------
    V.mDiscard = mode === 'discard';
    if (V.mDiscard) {
      var need = s.discards[0], dsum = 0; RES.forEach(function (r) { dsum += st.disc[r] || 0; });
      V.discNeed = 'Discard ' + need + ' cards (' + dsum + ' picked)';
      V.discRows = RES.map(function (r) { var k = st.disc[r] || 0; return Object.assign({ name: NF.RNAME[r], have: me.res[r], k: k, ic: 'width:30px;height:30px;border-radius:8px;display:flex;align-items:center;justify-content:center;background:' + RC[r],
        plus: function () { if (k < me.res[r] && dsum < need) { var d = Object.assign({}, st.disc); d[r] = k + 1; set({ disc: d }); } }, minus: function () { if (k > 0) { var d = Object.assign({}, st.disc); d[r] = k - 1; set({ disc: d }); } } }, rflags(r)); });
      V.discOk = dsum === need; V.discNot = dsum !== need;
      V.discGo = function () { if (dsum === need) { A.discard(st.disc); set({ disc: {} }); } };
    }
    V.mSteal = mode === 'steal';
    if (V.mSteal) V.victims = ui.victims.map(function (o) { var p = s.players[o]; return { name: p.name, cards: NF.total(p) + ' cards', dot: 'width:16px;height:16px;border-radius:50%;background:' + p.color, tap: function () { A.steal(o); } }; });
    V.mPick = !!st.pickVent;
    if (V.mPick) {
      var two = st.pickVent === 'drop';
      V.pickTitle = two ? 'Supply Drop' : 'Hostile Takeover';
      V.pickText = two ? 'Pick 2 resources from the bank (the same one twice is fine).' : 'Name 1 resource. Every other player hands you all of theirs.';
      V.pickRows = RES.map(function (r) { var on = st.dropA === r || st.dropB === r, both = st.dropA === r && st.dropB === r;
        return Object.assign({ name: NF.RNAME[r] + (both ? ' ×2' : ''), st: 'flex:1;min-height:88px;border-radius:12px;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;font:800 13px Inter,sans-serif;color:#04121d;border:3px solid ' + (on ? '#fff' : '#0b1424') + ';background:' + RC[r] + ';' + (on ? 'box-shadow:0 0 0 3px #22c7f0' : 'opacity:.85'),
          tap: function () { if (!two) set({ dropA: r }); else if (!st.dropA) set({ dropA: r }); else if (!st.dropB) set({ dropB: r }); else set({ dropA: r, dropB: null }); } }, rflags(r)); });
      var ready = two ? (st.dropA && st.dropB) : st.dropA;
      V.pickOk = !!ready; V.pickNot = !ready;
      V.pickGo = function () { if (!ready) return; A.play(st.pickVent, st.dropA, st.dropB); set({ pickVent: null }); };
      V.pickClose = function () { set({ pickVent: null }); };
    }
    V.mOffer = mode === 'offer' && !!ui.offer;
    if (V.mOffer) { var o = ui.offer, op = s.players[o.from]; V.offWho = op.name; V.offDot = 'width:14px;height:14px;border-radius:50%;background:' + op.color; V.offGive = NF.RNAME[o.give]; V.offGet = NF.RNAME[o.get]; V.offGiveSt = 'padding:8px 14px;border-radius:10px;font:800 15px Inter,sans-serif;color:#04121d;background:' + RC[o.give]; V.offGetSt = 'padding:8px 14px;border-radius:10px;font:800 15px Inter,sans-serif;color:#04121d;background:' + RC[o.get]; V.offCan = me.res[o.get] > 0; V.offCant = !V.offCan; V.offYes = function () { A.answerOffer(true); }; V.offNo = function () { A.answerOffer(false); }; }
    // trade
    V.mTrade = st.trade && V.canTrade;
    if (V.mTrade) {
      V.tabBank = st.tab === 'bank'; V.tabPlay = st.tab === 'players';
      var tabSt = function (on) { return 'flex:1;min-height:42px;border-radius:10px;cursor:pointer;font:800 14px Inter,sans-serif;' + (on ? 'background:#22c7f0;color:#04121d;border:2px solid #b8f1ff' : 'background:#111a2b;color:#cfe0ff;border:2px solid #2a3a55'); };
      V.tabBankSt = tabSt(V.tabBank); V.tabPlaySt = tabSt(V.tabPlay);
      V.goBank = function () { set({ tab: 'bank' }); }; V.goPlay = function () { set({ tab: 'players' }); s.ui.resp = null; };
      V.closeTrade = function () { s.ui.resp = null; set({ trade: false }); };
      V.giveRow = RES.map(function (r) { var k = NF.rate(s, 0, r), ok = me.res[r] >= k, on = st.give === r;
        return Object.assign({ name: k + ' ' + NF.RNAME[r], have: 'you have ' + me.res[r], st: 'flex:1;min-height:80px;border-radius:12px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;font:800 12px Inter,sans-serif;cursor:' + (ok ? 'pointer' : 'default') + ';color:#04121d;border:3px solid ' + (on ? '#fff' : '#0b1424') + ';background:' + RC[r] + ';' + (on ? 'box-shadow:0 0 0 3px #22c7f0' : ok ? '' : 'opacity:.3'), tap: function () { if (ok) set({ give: r }); } }, rflags(r)); });
      V.getRow = RES.map(function (r) { var on = st.get === r, ok = s.bank[r] > 0 && r !== st.give;
        return Object.assign({ name: '1 ' + NF.RNAME[r], have: s.bank[r] + ' in bank', st: 'flex:1;min-height:80px;border-radius:12px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;font:800 12px Inter,sans-serif;cursor:pointer;color:#04121d;border:3px solid ' + (on ? '#fff' : '#0b1424') + ';background:' + RC[r] + ';' + (on ? 'box-shadow:0 0 0 3px #22c7f0' : ok ? '' : 'opacity:.3'), tap: function () { if (ok) set({ get: r }); } }, rflags(r)); });
      var bOk = st.give && st.get && st.give !== st.get && me.res[st.give] >= NF.rate(s, 0, st.give);
      V.bankOk = !!bOk; V.bankNot = !bOk;
      V.bankLabel = bOk ? 'Trade ' + NF.rate(s, 0, st.give) + ' ' + NF.RNAME[st.give] + ' for 1 ' + NF.RNAME[st.get] : 'Pick what you give and what you get';
      V.bankGo = function () { if (bOk) { A.bank(st.give, st.get); set({ give: null, get: null }); } };
      var step = function (key, r, d) { var o2 = Object.assign({}, st[key]); o2[r] = Math.max(0, (o2[r] || 0) + d); if (key === 'tg' && o2[r] > me.res[r]) return; set(Object.fromEntries([[key, o2]])); s.ui.resp = null; };
      V.pg = RES.map(function (r) { return Object.assign({ n: st.tg[r] || 0, name: NF.RNAME[r], ic: 'width:26px;height:26px;border-radius:7px;display:flex;align-items:center;justify-content:center;background:' + RC[r], plus: function () { step('tg', r, 1); }, minus: function () { step('tg', r, -1); } }, rflags(r)); });
      V.pw = RES.map(function (r) { return Object.assign({ n: st.tw[r] || 0, name: NF.RNAME[r], ic: 'width:26px;height:26px;border-radius:7px;display:flex;align-items:center;justify-content:center;background:' + RC[r], plus: function () { step('tw', r, 1); }, minus: function () { step('tw', r, -1); } }, rflags(r)); });
      var clean = function (m) { var o3 = {}; for (var r in m) if (m[r] > 0) o3[r] = m[r]; return o3; };
      var gN = Object.keys(clean(st.tg)).length, wN = Object.keys(clean(st.tw)).length, same = Object.keys(clean(st.tg)).some(function (r) { return st.tw[r] > 0; });
      V.offerOk = gN > 0 && wN > 0 && !same; V.offerNot = !V.offerOk;
      V.offerHint = same ? 'You can’t swap a resource for the same resource.' : 'Set what you give and what you want, then send.';
      V.sendOffer = function () { if (V.offerOk) A.offer(clean(st.tg), clean(st.tw)); };
      V.respShow = !!ui.resp;
      V.resp = (ui.resp || []).map(function (r) { var p = s.players[r.pi]; return { name: p.name, dot: 'width:12px;height:12px;border-radius:50%;background:' + p.color, ok: r.ok, no: !r.ok, why: r.why, tap: function () { A.accept(r.pi); set({ tg: {}, tw: {} }); } }; });
    }
    // venture reveal
    V.mCard = !!ui.card;
    if (V.mCard) {
      var c = ui.card, cp = s.players[c.pi], hidden = c.k === 'back' || (c.pi !== 0 && c.bought);
      var k2 = hidden ? null : c.k;
      V.cardWho = c.pi === 0 ? (c.bought ? 'You drew' : 'You play') : cp.name + (c.k === 'back' ? ' buys a Venture card' : ' plays');
      V.cardName = hidden ? 'Venture card' : (k2 === 'vp' ? c.lm : NF.DEV[k2].name);
      V.cardText = hidden ? 'Kept face down until it is played.' : (k2 === 'vp' ? 'Landmark: +1 victory point, kept hidden.' : NF.DEV[k2].text + (c.r ? ' (' + NF.RNAME[c.r] + ')' : ''));
      V.cardSt = 'position:relative;width:220px;height:310px;border-radius:18px;border:4px solid #0b1424;box-shadow:0 30px 60px rgba(0,0,0,.6);overflow:hidden;animation:nfFlip .8s cubic-bezier(.2,.9,.3,1.1);background:' + (hidden ? 'linear-gradient(150deg,#16304d,#0b1424)' : k2 === 'crew' ? 'linear-gradient(160deg,#ff5d73,#8e1830)' : k2 === 'vp' ? 'linear-gradient(160deg,#ffd23f,#b8860b)' : 'linear-gradient(160deg,#22c7f0,#0f5c86)');
      V.cBack = hidden; V.cCrew = k2 === 'crew'; V.cGrant = k2 === 'grant'; V.cDrop = k2 === 'drop'; V.cTake = k2 === 'takeover'; V.cVP = k2 === 'vp';
      V.cardMine = c.pi === 0 && c.bought; V.closeCard = function () { A.closeCard(); };
    }
    // award banner + flash
    V.awardShow = !!ui.award;
    if (ui.award) { var ap = s.players[ui.award.pi]; V.awardText = (ui.award.pi === 0 ? 'You take ' : ap.name + ' takes ') + ui.award.what; V.awardSt = 'position:absolute;left:50%;top:30%;z-index:80;transform:translateX(-50%);display:flex;align-items:center;gap:14px;padding:14px 26px;border-radius:16px;background:#0b1424;border:3px solid ' + ap.color + ';box-shadow:0 0 40px ' + ap.color + '99;color:#fff;font:800 24px Unbounded,sans-serif;white-space:nowrap;animation:nfBanner 2.2s ease-out forwards;pointer-events:none'; V.awardLR = ui.award.what === 'Longest Highway'; V.awardLA = !V.awardLR; }
    V.flashShow = !!ui.flash;
    if (ui.flash) { V.flashText = ui.flash.text; V.flashSt = 'position:absolute;left:50%;top:15%;z-index:79;transform:translateX(-50%);padding:8px 22px;border-radius:16px;background:rgba(8,14,28,.88);border:2px solid #34507a;font:800 /*FLASHPX*/px Unbounded,sans-serif;white-space:nowrap;pointer-events:none;animation:nfFloat 1.7s ease-out forwards;color:' + (ui.flash.tone === 'bad' ? '#ff8095' : ui.flash.tone === 'info' ? '#a9e9ff' : '#b8ff8a') + ';text-shadow:0 3px 0 #0b1424,0 0 22px rgba(0,0,0,.9)'; }
    // game over
    V.mOver = s.phase === 'over';
    if (V.mOver) {
      var w = s.players[s.winner];
      V.overTitle = s.winner === 0 ? 'You built the frontier!' : w.name + ' wins';
      V.overRows = s.players.map(function (p, i) { return { i: i, name: p.name, vp: NF.vp(s, i, true), det: p.cities + ' / ' + p.towns, bits: (s.longest === i ? 'Longest Highway · ' : '') + (s.army === i ? 'Top Crew · ' : '') + (p.vpCards ? p.vpCards + ' Landmark' + (p.vpCards > 1 ? 's' : '') : ''), dot: 'width:14px;height:14px;border-radius:50%;background:' + p.color }; }).sort(function (a, b) { return b.vp - a.vp; }).map(function (r, k) { r.place = k + 1; r.rowSt = 'display:flex;align-items:center;gap:10px;padding:9px 12px;border-radius:10px;font:700 15px Inter,sans-serif;color:#eef4ff;background:' + (k === 0 ? '#3a2f0c' : '#111a2b') + ';border:2px solid ' + (k === 0 ? '#ffd23f' : '#1f2b40'); return r; });
      V.again = function () { self.newGame(s.players.length, 'Fresh setup'); self.setState({ tick: st.tick + 1 }); };
    }
    return V;
  }
}
