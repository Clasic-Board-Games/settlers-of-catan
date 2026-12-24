import type { Room } from 'colyseus.js';
import {
  BOT_LEVELS, COST, DEV, GOALS, PIPS, RCOLOR, RES, RNAME, geometry, rulesSummary,
  type BotLevel, type Build, type Cards, type DevKind, type GameView, type Geometry, type Res,
} from '@frontier/rules';
import { Template } from './dc.js';
import { GEOM, DESKTOP, PHONE, KEYF } from './tpl.js';
import { forget, net, remember, type ChatLine, type TableInfo } from './net.js';
import { $, $$, ask, closeModal, esc, initials, toast } from './ui.js';
import { voice } from './voice.js';
import { bridge } from './launcher-bridge.js';
import { av } from './launcher-av.js';
import { turnAlerts } from './launcher-turn.js';
import { dice, gameLook, onLooksChange, shade, styleTag, tableTheme, wantLooks } from './cosmetics.js';
import { rankDelta, rankTag } from './rank-badge.js';

// ---- Locker looks: each settler's New Frontier town set (roofs and window light), the roller's dice, the host's table theme.
const seatId = (i: number) => { const s = TI?.seats[i]; return s && !s.bot ? s.id : null; };
function townLook(i: number): { roof: string; win: string } {
  const g = gameLook(seatId(i));
  return g && g.a.length >= 3 ? { roof: String(g.a[1]), win: String(g.a[2]) } : { roof: '#0b1424', win: '#fff6c4' };
}
function lookCss(roller: number) {
  wantLooks(TI?.seats.filter(s => !s.bot).map(s => s.id) ?? []);
  tableTheme(TI?.seats.find(s => s.host && !s.bot)?.id, (t, felt) => `div[style*="#1b2d52,#0d1730 60%"] { background: radial-gradient(ellipse at 50% 40%, ${shade(felt, 0.1)}, ${shade(felt, -0.4)} 60%, ${shade(t.room, -0.6)}) !important; }`);
  const d = dice(seatId(roller));
  styleTag('nfDice', d ? `div[style*="#ffffff,#dfe7f2"] { background: linear-gradient(145deg, ${shade(d.face, 0.25)}, ${d.face}) !important; border-color: ${d.edge} !important; }
div[style*="#ffffff,#dfe7f2"] > span { background: ${d.pip} !important; }` : null);
}
onLooksChange(() => { if (TI?.view) render(); });

let room: Room | null = null;
let TI: TableInfo | null = null;
let chat: ChatLine[] = [];
let ratings: any = null;
let result: any = null;
let voiceTried = '';

type Lay = 'desktop' | 'phone';
let lay: Lay = 'desktop';
let tpl: Template | null = null;
let tplLay: Lay | null = null;

/** Things only this screen cares about (pickers, zoom, which popups are open). */
const ui = {
  zoom: 0, zoomLay: '' as string, px: 0, py: 0, dragging: false,
  help: false, costs: false, menu: false, drawer: false, overHidden: '',
  trade: false, tab: 'bank' as 'bank' | 'players', give: null as Res | null, get: null as Res | null, tg: {} as Cards, tw: {} as Cards,
  disc: {} as Cards, pickVent: null as DevKind | null, dropA: null as Res | null, dropB: null as Res | null,
  cardSeen: 0,
};

const you = () => (TI?.you ?? null) as number | null;
const motionOk = () => !(typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
const geoCache: Record<string, Geometry> = {};
const geo = (big: boolean) => (geoCache[String(big)] ??= geometry(big));

export const currentRoom = () => room;
export const inTable = () => !!room;

/* ------------------------------------------------------------------ joining */

export async function enter(r: Room) {
  if (room && room !== r) await leave(false);
  room = r; TI = null; chat = []; ratings = null; result = null; voiceTried = ''; ui.overHidden = ''; ui.drawer = false; ui.trade = false;
  remember(r);
  r.onMessage('table', (t: TableInfo) => { TI = t; render(); });
  r.onMessage('chat', (l: ChatLine) => { chat.push(l); chat = chat.slice(-200); renderChat(); });
  r.onMessage('chatHistory', (ls: ChatLine[]) => { chat = ls; renderChat(); });
  r.onMessage('error', (m: string) => { if (!/not your turn|Not time|Finish what|Nothing to/.test(m)) toast(m); });
  r.onMessage('notice', (m: string) => toast(m));
  r.onMessage('result', (res: any) => { result = res; render(); });
  r.onMessage('ratings', (rr: any) => { ratings = rr; render(); });
  r.onMessage('pong', () => {});
  r.onLeave(code => {
    if (room !== r) return;
    room = null; TI = null; forget(); bridge.setTable(null); void voice.leave();
    if (code === 4001) toast('The host removed you from the table.');
    else if (code > 1000) toast('Disconnected from the table.');
    renderEmpty();
  });
  location.hash = 'play';
}

export async function leave(goLobby = true) {
  turnAlerts.report(null);
  const r = room;
  room = null; TI = null; forget(); bridge.setTable(null);
  await voice.leave();
  closeModal();
  if (r) await r.leave(true).catch(() => {});
  renderEmpty();
  if (goLobby) location.hash = 'lobby';
}

export async function tryResume() {
  const r = await net.resume();
  if (r) await enter(r);
  return !!r;
}

function renderEmpty() {
  turnAlerts.report(null);
  $('#empty').hidden = false; $('#waiting').hidden = true; $('#table').hidden = true;
  $('#game').classList.add('idle'); document.body.classList.remove('talk', 'ingame');
}

/* ------------------------------------------------------------------ voice and cameras */

let voiceErr = '';
let voiceBusy = false;

async function joinVoice(manual: boolean) {
  if (!TI || TI.you === null || voiceBusy) return;
  const key = `table:${TI.roomId}`;
  voiceBusy = true; render();
  try { await voice.join(key, { mic: true, cam: av.get().joinCamera !== false }); voiceErr = ''; }
  catch (e: any) {
    voiceErr = e?.message ?? 'Voice is unavailable';
    if (manual || !voiceErr.includes('Permission')) toast(`Voice and cameras couldn't connect: ${voiceErr}. Tap Mic or Camera to try again.`);
  }
  voiceBusy = false; render();
}

async function syncVoice() {
  if (!TI || TI.you === null) { if (voice.key.startsWith('table:')) await voice.leave(); return; }
  const key = `table:${TI.roomId}`;
  if (TI.status === 'playing' && voice.key !== key && voiceTried !== key) {
    voiceTried = key; // one automatic try per table; the Mic and Camera buttons try again
    await joinVoice(false);
  }
}
const voiceLive = () => !!TI && !!voice.room && voice.key === `table:${TI.roomId}`;

/** Move each player's camera <video> into the camera card at their seat. */
function placeVideos() {
  if (!TI) return;
  TI.seats.forEach((s, i) => {
    const box = document.querySelector<HTMLElement>(`#tpl [data-cam="${i}"]`);
    const el = i === you() ? (voice.camOn ? voice.localVideo : null) : voice.videos.get(s.id) ?? null;
    if (!box) { if (el && el.closest('#tpl')) el.remove(); return; }
    const cur = box.querySelector('video');
    if (cur && cur !== el) cur.remove();
    el?.classList.toggle('me', i === you());
    if (el && el.parentElement !== box) { box.appendChild(el); void el.play().catch(() => {}); }
  });
}

async function avClick(cam: boolean) {
  if (!voiceLive()) { await joinVoice(true); return; }
  if (cam) { const want = !voice.camOn; await voice.setCamera(want); if (want && !voice.camOn) toast('Camera is off. If it should be on, allow camera access for this site in your browser.'); }
  else await voice.setMic(!voice.micOn);
  render();
}

/* ------------------------------------------------------------------ layout */

function pickLayout(): Lay {
  return innerWidth < 1000 && innerHeight < 600 ? 'phone' : 'desktop';
}

/** Scale the fixed-size table to fit the screen. */
function fit() {
  const g = GEOM[lay], el = $('#table');
  const sc = Math.min(innerWidth / g.W, innerHeight / g.H);
  el.style.width = `${g.W}px`; el.style.height = `${g.H}px`;
  el.style.transform = `translate(-50%, -50%) scale(${sc})`;
  document.body.classList.toggle('lay-phonegame', lay === 'phone');
}

function ensureTpl() {
  const want = pickLayout();
  if (tpl && tplLay === want) return;
  lay = want; tplLay = want;
  const host = $('#tpl');
  host.innerHTML = '';
  tpl = new Template(want === 'phone' ? PHONE : DESKTOP, host);
  if (ui.zoomLay !== want) { ui.zoom = GEOM[want].ZOOM0; ui.zoomLay = want; ui.px = 0; ui.py = 0; }
  fit();
}

/* ------------------------------------------------------------------ render */

let renderQueued = false;
function render() {
  if (!TI) return;
  $('#empty').hidden = true;
  renderWaiting();
  void syncVoice();
  const v = TI.view;
  $('#table').hidden = !v;
  $('#game').classList.toggle('idle', !v); document.body.classList.toggle('ingame', !!v);
  if (!v) { turnAlerts.report(null); return; }
  ensureTpl();
  tpl!.render(vals(v));
  // Turn alerts: setup placements, normal turns and special builds each count as a turn.
  const seat = v.phase === 'special' ? v.builder : v.turn, cur = seat >= 0 ? v.players[seat] : null, me = you();
  turnAlerts.report(TI.status === 'playing' && !v.over && cur ? { key: `${v.phase}:${v.turnNo}:${v.setupStep}:${seat}`, isMe: me !== null && seat === me, name: cur.name } : null);
  placeVideos();
  reportTable();
}
/** Coalesce bursts of updates into one frame. */
function soon() { if (renderQueued) return; renderQueued = true; requestAnimationFrame(() => { renderQueued = false; render(); }); }

const act = (a: object) => room?.send('act', a);
const rflags = (r: Res | 'any') => ({ rT: r === 'timber', rC: r === 'concrete', rP: r === 'power', rF: r === 'food', rS: r === 'steel', rA: r === 'any' });
const FACE_BG = ['#1d5f7a', '#7a1d4b', '#3e6a1a', '#7a5a10', '#4b2f7a', '#4a4f5a'];

function vals(v: GameView): Record<string, any> {
  const g = GEOM[lay] as any, me = you() ?? 0, Y = v.you, n = v.players.length, G = geo(v.big);
  const uiv = v.ui, acting = (v.phase === 'special' ? v.builder : v.turn) === me && !!Y;
  let mode: string | null = acting ? uiv.mode : null;
  if (mode === 'wait') mode = null;
  const asked = uiv.trade && uiv.trade.from !== me ? uiv.trade.asks.find(a => a.pi === me && a.state === 'wait') : null;
  if (Y?.discard) mode = 'discard';
  else if (uiv.offer?.to === me || asked) mode = 'offer';
  const myRes = Y?.res ?? { timber: 0, concrete: 0, power: 0, food: 0, steel: 0 };
  const myTotal = RES.reduce((a, r) => a + myRes[r], 0);
  const V: Record<string, any> = {};
  lookCss(v.turn);
  const set = (o: Partial<typeof ui>) => { Object.assign(ui, o); render(); };

  // ---- top bar
  const round = Math.max(1, Math.ceil(v.turnNo / n));
  V.roundText = v.phase === 'setup' ? `Setup · round ${v.setupStep < n ? 1 : 2}` : `Round ${round}`;
  const tseat = v.phase === 'special' ? v.builder : v.turn;
  V.turnText = v.over ? 'Game over' : v.phase === 'special' ? (v.builder === me ? 'Your special build' : `${v.players[v.builder].name} · special build`) : v.turn === me ? 'Your turn' : `${v.players[v.turn].name}’s turn`;
  const tc = v.players[Math.max(0, tseat)].color;
  V.turnStyle = `display:flex;align-items:center;gap:9px;height:40px;padding:0 16px 0 10px;border-radius:999px;background:#0b1424;border:2px solid ${tc};box-shadow:0 0 18px ${tc}55;color:#eef4ff;font:800 15px Inter,sans-serif;white-space:nowrap`;
  V.turnDot = `width:14px;height:14px;border-radius:50%;background:${tc};box-shadow:0 0 10px ${tc}`;
  V.tableText = `${v.big ? `${n} players · big island` : `${n} players`} · to ${v.goal}`;
  const live = voiceLive(), micOn = live && voice.micOn, camOn = live && voice.camOn;
  const avBtn = (on: boolean) => `display:flex;align-items:center;gap:7px;height:40px;padding:0 13px;border-radius:10px;cursor:pointer;font:800 13px Inter,sans-serif;${on ? 'background:#0f5c3a;border:2px solid #3fd68a;color:#e8fff2' : `background:#5c1420;border:2px ${live ? 'solid' : 'dashed'} #ff6b7d;color:#ffe6ea`}`;
  V.micStyle = avBtn(micOn); V.camStyle = avBtn(camOn);
  V.micOn = micOn; V.micOff = !micOn; V.camOn = camOn; V.camOff = !camOn;
  V.toggleMicLabel = voiceBusy ? 'Connecting…' : micOn ? 'Mic on' : 'Mic off';
  V.toggleCamLabel = voiceBusy ? 'Connecting…' : camOn ? 'Camera on' : 'Camera off';
  V.toggleMic = () => void avClick(false); V.toggleCam = () => void avClick(true);
  V.openAV = () => av.open(); V.avShow = false;
  V.toggleHelp = () => set({ help: !ui.help, costs: false }); V.helpShow = ui.help;
  V.toggleCosts = () => set({ costs: !ui.costs, help: false }); V.costsShow = ui.costs;
  V.toggleMenu = () => set({ menu: !ui.menu }); V.menuShow = ui.menu;
  V.openChat = () => { ui.menu = false; document.body.classList.add('talk'); render(); };
  V.openRules = () => { ui.menu = false; render(); showRules(); };
  V.leaveTable = () => { ui.menu = false; render(); void confirmLeave(); };
  V.toggleDrawer = () => set({ drawer: !ui.drawer }); V.drawerShow = ui.drawer;
  V.zoomIn = () => set({ zoom: Math.min(ui.zoom + 0.07, g.ZMAX) });
  V.zoomOut = () => { const z = Math.max(ui.zoom - 0.07, g.ZMIN); set(z <= g.ZOOM0 ? { zoom: z, px: 0, py: 0 } : { zoom: z }); };
  V.zoomFit = () => set({ zoom: g.ZOOM0, px: 0, py: 0 });
  V.zoomLabel = `${Math.round(ui.zoom / g.ZOOM0 * 100)}%`;
  V.stageCursor = ui.dragging ? 'grabbing' : 'grab';

  // ---- board plane
  const TILT = g.TILT, OX = 700, OY = 650;
  V.planeStyle = `position:absolute;left:0;top:0;width:1400px;height:1300px;transform-style:preserve-3d;transform-origin:700px 650px;transition:${ui.dragging ? 'none' : 'transform .6s cubic-bezier(.2,.8,.2,1)'};transform:translate(${g.PCX - 700 + ui.px}px,${g.PCY - 650 + ui.py}px) scale(${ui.zoom * (v.big ? g.BIGK : 1)}) rotateX(${TILT}deg)`;
  const B = `transform-origin:50% 100%;transform:rotateX(-${TILT}deg)`;
  const seaW = v.big ? 1200 : 1040, seaH = v.big ? 1290 : 1060;
  const hexClip = 'clip-path:polygon(25% 0,75% 0,100% 50%,75% 100%,25% 100%,0 50%)';
  V.seaStyle = `position:absolute;left:${OX - seaW / 2}px;top:${OY - seaH / 2}px;width:${seaW}px;height:${seaH}px;${hexClip};background:radial-gradient(ellipse at 50% 45%,#1a8fb0,#0d5f86 55%,#08385a)`;
  V.wallStyle = `position:absolute;left:${OX - seaW / 2 - 22}px;top:${OY - seaH / 2 + 16}px;width:${seaW + 44}px;height:${seaH + 14}px;${hexClip};background:linear-gradient(#3a475c,#1b2433)`;
  V.wallTop = `position:absolute;left:${OX - seaW / 2 - 22}px;top:${OY - seaH / 2 - 8}px;width:${seaW + 44}px;height:${seaH + 14}px;${hexClip};background:linear-gradient(135deg,#5d6b82,#3a475c)`;
  const hotH = new Set(mode === 'robber' ? Y?.hotH ?? [] : []);
  const hclip = 'clip-path:polygon(50% 0,100% 25%,100% 75%,50% 100%,0 75%,0 25%)';
  V.hexes = G.hexes.map((h, hi) => {
    const hv = v.hexes[hi], x = OX + h.x, y = OY + h.y, t = hv.type, rob = hi === v.robber, glow = uiv.glow > 0 && hv.num === uiv.glow && !rob;
    const red = hv.num === 6 || hv.num === 8, pick = hotH.has(hi);
    return {
      side: `position:absolute;left:${x - 86}px;top:${y - 96}px;width:172px;height:200px;${hclip};background:#1b2433`,
      st: `position:absolute;left:${x - 84}px;top:${y - 98}px;width:168px;height:196px;${hclip};cursor:${pick ? 'pointer' : 'inherit'};${rob ? 'filter:saturate(.25) brightness(.55)' : ''}`,
      tap: () => { if (pick) act({ t: 'hex', h: hi }); },
      tT: t === 'timber', tC: t === 'concrete', tP: t === 'power', tF: t === 'food', tS: t === 'steel', tD: t === 'desert',
      glow, glowSt: `position:absolute;left:${x - 84}px;top:${y - 98}px;width:168px;height:196px;${hclip};background:radial-gradient(circle,rgba(255,240,170,.0) 35%,rgba(255,230,120,.75));${motionOk() ? 'animation:nfGlow .5s ease-in-out 3;' : ''}pointer-events:none`,
      pick, pickSt: `position:absolute;left:${x - 84}px;top:${y - 98}px;width:168px;height:196px;${hclip};background:rgba(255,80,110,.32);box-shadow:inset 0 0 30px rgba(255,80,110,.9);animation:nfPulse 1.2s ease-in-out infinite;pointer-events:none`,
      numShow: hv.num > 0, num: hv.num, pips: '•'.repeat(PIPS[hv.num] || 0),
      numBb: `position:absolute;left:${x}px;top:${y + 62}px;width:0;height:0;transform-style:preserve-3d;pointer-events:none`,
      numSt: `position:absolute;left:-38px;top:-80px;width:76px;height:76px;box-sizing:border-box;${B};border-radius:50%;background:radial-gradient(circle at 40% 35%,#fffaf0,#e9dfc8);border:3px solid #0b1424;box-shadow:0 5px 0 #0b1424;display:flex;flex-direction:column;align-items:center;justify-content:center;pointer-events:none;${glow ? 'outline:4px solid #ffe066;outline-offset:3px' : ''}`,
      numTxt: `font:900 34px/1 Inter,sans-serif;color:${red ? '#e5243f' : '#0b1424'}`,
      pipTxt: `font:900 16px/0.7 Inter,sans-serif;letter-spacing:-1px;color:${red ? '#e5243f' : '#0b1424'}`,
      bb: `position:absolute;left:${x}px;top:${y - 34}px;width:0;height:0;transform-style:preserve-3d;pointer-events:none`,
      bbUp: `position:absolute;left:-46px;top:-84px;width:92px;height:86px;${B}`,
    };
  });
  const rh = G.hexes[v.robber];
  V.robSt = `position:absolute;left:${OX + rh.x}px;top:${OY + rh.y + 30}px;width:0;height:0;transform-style:preserve-3d;transition:left .9s cubic-bezier(.5,0,.3,1),top .9s cubic-bezier(.5,0,.3,1);pointer-events:none;z-index:5`;
  V.robUp = `position:absolute;left:-55px;top:-150px;width:110px;height:150px;${B}`;
  V.ports = v.ports.map(pt => {
    const e = G.edges[pt.edge], a = G.verts[e.a], b = G.verts[e.b], mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, L = Math.hypot(mx, my), ux = mx / L, uy = my / L;
    const px = OX + mx + ux * 62, py = OY + my + uy * 62;
    const pier = (q: { x: number; y: number }) => { const dx = OX + q.x - px, dy = OY + q.y - py, len = Math.hypot(dx, dy), ang = Math.atan2(dy, dx) * 180 / Math.PI; return `position:absolute;left:${px}px;top:${py - 5}px;width:${len}px;height:10px;transform-origin:0 50%;transform:rotate(${ang}deg);background:repeating-linear-gradient(90deg,#c9b48a 0 9px,#8a7550 9px 11px);border:2px solid #3a2e1c`; };
    return {
      p1: pier(a), p2: pier(b), pad: `position:absolute;left:${px - 30}px;top:${py - 30}px;width:60px;height:60px;border-radius:14px;background:#3b4a60;border:3px solid #0b1424`,
      bb: `position:absolute;left:${px}px;top:${py}px;width:0;height:0;transform-style:preserve-3d;pointer-events:none`,
      up: `position:absolute;left:-44px;top:-92px;width:88px;height:92px;${B}`,
      rate: pt.type === 'any' ? '3:1' : '2:1', signBg: `background:${pt.type === 'any' ? '#eef4ff' : RCOLOR[pt.type]}`, ...rflags(pt.type),
    };
  });
  V.roads = [];
  v.edges.forEach((owner, ei) => {
    if (owner < 0) return;
    const e = G.edges[ei], a = G.verts[e.a], b = G.verts[e.b], mx = OX + (a.x + b.x) / 2, my = OY + (a.y + b.y) / 2, ang = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI, col = v.players[owner].color;
    const dn = uiv.drop[`e${ei}`] && motionOk();
    V.roads.push({
      under: `position:absolute;left:${mx - 38}px;top:${my - 4}px;width:76px;height:20px;border-radius:5px;background:#0b1424;transform:rotate(${ang}deg)`,
      st: `position:absolute;left:${mx - 38}px;top:${my - 11}px;width:76px;height:21px;border-radius:5px;box-sizing:border-box;border:3px solid #0b1424;outline:2px solid rgba(255,255,255,.7);background:${col};box-shadow:inset 0 -4px 0 rgba(0,0,0,.25);transform:rotate(${ang}deg) translateZ(4px);${dn ? 'animation:nfRoad .6s cubic-bezier(.2,1.4,.4,1)' : ''}`,
      stripe: 'position:absolute;left:12px;right:12px;top:6px;height:3px;background:repeating-linear-gradient(90deg,rgba(255,255,255,.85) 0 7px,transparent 7px 13px)',
    });
  });
  V.pieces = [];
  v.verts.forEach((vv, vi) => {
    if (vv.owner < 0) return;
    const q = G.verts[vi], dn = uiv.drop[`v${vi}`] && motionOk(), col = v.players[vv.owner].color;
    V.pieces.push({
      st: `position:absolute;left:${OX + q.x}px;top:${OY + q.y}px;width:0;height:0;transform-style:preserve-3d;pointer-events:none`,
      sh: `position:absolute;left:-36px;top:-16px;width:72px;height:32px;border-radius:50%;background:radial-gradient(${col}aa,rgba(5,10,20,.7) 70%)`,
      up: `position:absolute;left:-${vv.city ? 50 : 42}px;top:-${vv.city ? 132 : 80}px;width:${vv.city ? 100 : 84}px;height:${vv.city ? 136 : 84}px;filter:drop-shadow(0 0 3px #fff) drop-shadow(0 4px 0 #0b1424);${B}`,
      inner: `width:100%;height:100%;${dn ? 'animation:nfDrop .75s cubic-bezier(.3,1.5,.5,1)' : ''}`,
      ring: dn ? `position:absolute;left:-60px;top:-26px;width:120px;height:52px;border-radius:50%;border:3px solid ${col};animation:nfRing .8s ease-out forwards` : 'display:none',
      town: !vv.city, city: vv.city, c: col, ...townLook(vv.owner),
    });
  });
  const hv = mode === 'town' || mode === 'city' ? Y?.hotV ?? [] : [];
  const he = mode === 'road' || mode === 'grant' ? Y?.hotE ?? [] : [];
  V.hotV = hv.map(vi => { const q = G.verts[vi]; return { st: `position:absolute;left:${OX + q.x - 22}px;top:${OY + q.y - 22}px;width:44px;height:44px;border-radius:50%;cursor:pointer;background:rgba(255,255,255,.25);border:4px solid #fff;box-shadow:0 0 18px #22c7f0,inset 0 0 10px #22c7f0;animation:nfPulse 1.1s ease-in-out infinite;transform:translateZ(6px)`, tap: () => act({ t: 'vertex', v: vi }) }; });
  V.hotE = he.map(ei => {
    const e = G.edges[ei], a = G.verts[e.a], b = G.verts[e.b], mx = OX + (a.x + b.x) / 2, my = OY + (a.y + b.y) / 2, ang = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI;
    return { st: `position:absolute;left:${mx - 32}px;top:${my - 14}px;width:64px;height:28px;border-radius:14px;cursor:pointer;background:rgba(255,255,255,.3);border:4px solid #fff;box-shadow:0 0 16px #22c7f0;animation:nfPulse 1.1s ease-in-out infinite;transform:rotate(${ang}deg) translateZ(6px)`, tap: () => act({ t: 'edge', e: ei }) };
  });
  V.pops = motionOk() ? uiv.pops.map((pp, k) => {
    const h = G.hexes[pp.h], q = pp.v != null ? G.verts[pp.v] : null, x = OX + (q ? h.x * 0.45 + q.x * 0.55 : h.x), y = OY + (q ? h.y * 0.45 + q.y * 0.55 : h.y);
    return {
      st: `position:absolute;left:${x}px;top:${y}px;width:0;height:0;transform-style:preserve-3d;pointer-events:none`, up: `position:absolute;left:-34px;top:-60px;width:68px;height:60px;${B}`,
      chip: `display:flex;align-items:center;gap:3px;padding:5px 8px 5px 5px;border-radius:12px;background:#0b1424;border:3px solid ${v.players[pp.pi].color};color:#fff;font:900 17px Inter,sans-serif;animation:nfPop 1.5s ease-out forwards;animation-delay:${(k % 6) * 0.06}s;white-space:nowrap`,
      txt: `+${pp.n}`, ic: `width:26px;height:26px;border-radius:7px;display:flex;align-items:center;justify-content:center;background:${RCOLOR[pp.r]}`, ...rflags(pp.r),
    };
  }) : [];

  // ---- dice
  const faces: Record<number, string> = { 1: 'rotateX(0deg) rotateY(0deg)', 2: 'rotateY(-90deg)', 3: 'rotateX(-90deg)', 4: 'rotateX(90deg)', 5: 'rotateY(90deg)', 6: 'rotateY(180deg)' };
  const rolling = uiv.rolling && motionOk();
  V.diceShow = v.phase !== 'setup';
  V.d1 = `position:absolute;inset:0;transform-style:preserve-3d;${rolling ? 'animation:nfTumble .45s linear infinite' : `transition:transform .5s cubic-bezier(.2,1.6,.4,1);transform:${faces[v.dice[0]]}`}`;
  V.d2 = `position:absolute;inset:0;transform-style:preserve-3d;${rolling ? 'animation:nfTumble .52s linear infinite reverse' : `transition:transform .6s cubic-bezier(.2,1.6,.4,1);transform:${faces[v.dice[1]]}`}`;
  V.diceSum = uiv.rolling ? '…' : v.rolled || v.turnNo > 1 ? String(v.dice[0] + v.dice[1]) : '–';
  V.diceSumSt = `font:900 ${g.DICEPX}px/1 Unbounded,sans-serif;color:${v.dice[0] + v.dice[1] === 7 && !uiv.rolling ? '#ff5d73' : '#fff'}`;

  // ---- seats and cameras: you at the bottom left, then clockwise in turn order
  const pos = (g.SEATPOS as any)[n] as [number, number][];
  V.seats = Array.from({ length: n }, (_, k) => {
    const i = (me + k) % n, p = v.players[i], s = TI!.seats[i], mine = i === me;
    const isTurn = tseat === i && !v.over;
    const talking = !!s && !s.bot && live ? voice.isTalking(s.id, mine) : false;
    const [x, y] = pos[k];
    const tag = s?.bot ? `${s.level ?? 'Bot'} bot` : s?.autopilot ? 'autopilot' : s && !s.connected ? 'away' : '';
    return {
      st: `position:absolute;left:${x}px;top:${y}px;width:${g.CAMW}px;z-index:30;border-radius:14px;overflow:hidden;background:#0b1424;border:3px solid ${isTurn ? p.color : '#2a3a55'};box-shadow:${isTurn ? `0 0 0 3px ${p.color}55,0 0 26px ${p.color}88` : '0 10px 24px rgba(0,0,0,.5)'};transition:box-shadow .3s,border-color .3s`,
      vid: `position:relative;height:${g.CAMH}px;overflow:hidden;${talking ? 'box-shadow:inset 0 0 0 3px #3fd68a' : ''}`,
      seat: String(i), pid: seatId(i) ?? '', init: initials(p.name), bgc: FACE_BG[i % FACE_BG.length],
      name: p.name + (mine ? ' (you)' : tag ? ` · ${tag}` : ''), dot: `width:10px;height:10px;border-radius:50%;flex:none;background:${p.color}`,
      vp: mine && Y ? Y.vp : p.vp, cards: p.cards, vent: p.ventures, crews: p.crews, road: p.road, lr: v.longest === i, la: v.army === i,
      talk: talking && !(mine && !voice.micOn), you: mine, other: !mine,
      camOn: true, camOff: mine && !camOn, micMuted: mine && !micOn, bot: !!s?.bot,
      cardStyle: `display:flex;align-items:center;gap:3px;padding:2px 7px;border-radius:7px;font:800 12px Inter,sans-serif;${p.cards > 7 ? 'background:#5c1420;color:#ffd5db' : 'background:#16233a;color:#cfe0ff'}`,
    };
  });

  // ---- panel
  V.hand = RES.map(r => ({ name: RNAME[r], n: myRes[r], st: `position:relative;flex:1;min-width:0;height:${g.CARDH}px;border-radius:10px;border:2px solid #0b1424;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;background:linear-gradient(160deg,${RCOLOR[r]},${RCOLOR[r]}bb);box-shadow:0 4px 0 #0b1424;${myRes[r] ? '' : 'opacity:.4'}`, ic: 'width:28px;height:28px;display:flex;align-items:center;justify-content:center', ...rflags(r) }));
  V.handTotal = myTotal === 1 ? '1 card' : `${myTotal} cards`;
  const special = v.phase === 'special' && v.builder === me;
  const canMain = mode === 'main' || mode === 'special';
  const bl: [Build, string, 'roads' | 'towns' | 'cities' | null, string][] = [['road', 'Road', 'roads', '0 VP · links your spots'], ['town', 'Town', 'towns', '1 VP'], ['city', 'City', 'cities', '2 VP · upgrade a town'], ['venture', 'Venture card', null, 'Draw a card']];
  V.builds = bl.map(([w, label, key, note]) => {
    const cost = COST[w], ok = canMain && !!Y?.canBuild[w], on = mode === w && !uiv.setup, cl: any[] = [];
    (Object.keys(cost) as Res[]).forEach(r => { for (let k = 0; k < cost[r]!; k++) cl.push({ st: `width:20px;height:20px;border-radius:5px;display:flex;align-items:center;justify-content:center;border:1.5px solid #0b1424;background:${RCOLOR[r]}`, ...rflags(r) }); });
    return {
      label, note, cost: cl, left: key ? `${v.players[me][key]} left` : `${v.deck} in deck`,
      tap: () => { ui.trade = false; ui.drawer = false; if (on) act({ t: 'cancel' }); else if (ok) act({ t: 'build', w }); render(); },
      st: `display:flex;align-items:center;gap:8px;width:100%;min-height:${g.BUILDH}px;padding:4px 8px;box-sizing:border-box;border-radius:10px;text-align:left;cursor:${ok || on ? 'pointer' : 'default'};font-family:Inter,sans-serif;${on ? 'background:#22c7f0;border:2px solid #b8f1ff;color:#04121d' : ok ? 'background:#16304d;border:2px solid #3d6a9a;color:#eef4ff' : 'background:#111a2b;border:2px solid #1f2b40;color:#6c7d99'}`,
    };
  });
  const ventN: Record<string, { k: DevKind; lm: string | null; n: number; fresh: number; ok: boolean }> = {};
  (Y?.dev ?? []).forEach(c => { const key = c.k === 'vp' ? `vp:${c.lm}` : c.k; const o = (ventN[key] ??= { k: c.k, lm: c.lm, n: 0, fresh: 0, ok: false }); o.n++; if (c.fresh) o.fresh++; if (c.ok) o.ok = true; });
  V.vents = Object.values(ventN).map(c => {
    const ok = !special && c.ok && (c.k === 'crew' ? mode === 'roll' || mode === 'main' : mode === 'main');
    const nm = c.k === 'vp' ? `${c.lm} (Landmark)` : DEV[c.k].name;
    return {
      name: nm + (c.n > 1 ? ` ×${c.n}` : ''), text: c.k === 'vp' ? '+1 VP, kept hidden' : DEV[c.k].text, can: ok, cant: !ok,
      why: c.k === 'vp' ? 'Counts automatically' : c.fresh === c.n ? 'Bought this turn' : v.devPlayed ? '1 per turn' : special ? 'Not in special build' : 'On your turn',
      tap: () => { if (!ok) return; ui.drawer = false; if (c.k === 'drop' || c.k === 'takeover') set({ pickVent: c.k, dropA: null, dropB: null }); else act({ t: 'play', k: c.k }); },
      bar: `width:6px;align-self:stretch;border-radius:3px;background:${c.k === 'crew' ? '#ff5d73' : c.k === 'vp' ? '#ffd23f' : '#22c7f0'}`,
    };
  });
  V.noVents = !V.vents.length;
  const rateOf = (r: Res) => Y?.rates[r] ?? 4;
  V.rates = RES.map(r => ({ n: `${rateOf(r)}:1`, st: `display:flex;align-items:center;gap:3px;padding:2px 6px 2px 3px;border-radius:7px;font:800 12px Inter,sans-serif;color:#eef4ff;background:${rateOf(r) < 4 ? '#174a3a' : '#16233a'}`, ic: `width:18px;height:18px;border-radius:5px;display:flex;align-items:center;justify-content:center;background:${RCOLOR[r]}`, ...rflags(r) }));
  V.canTrade = mode === 'main' && v.phase === 'main';
  V.tradeStyle = `flex:1;min-height:44px;border-radius:10px;font:800 14px Inter,sans-serif;cursor:pointer;${V.canTrade ? 'background:#ffb21f;border:2px solid #ffe2a1;color:#1a1204' : 'background:#111a2b;border:2px solid #1f2b40;color:#6c7d99'}`;
  V.openTrade = () => { if (V.canTrade) set({ trade: true, drawer: false, tab: uiv.trade?.from === me ? 'players' : 'bank', give: null, get: null }); };

  let prompt = '';
  const nm = (i: number) => (i === me ? 'You' : v.players[i]?.name ?? '');
  if (v.over) prompt = `${nm(v.winner)} ${v.winner === me ? 'win' : 'wins'} the island!`;
  else if (mode === 'town' && uiv.setup) prompt = `Tap a glowing corner to place your ${v.setupStep < n ? 'first' : 'second'} town.${v.setupStep >= n ? ' It pays 1 of each tile around it.' : ''}`;
  else if (mode === 'road' && uiv.setup) prompt = 'Now tap a glowing edge to lay a road from that town.';
  else if (mode === 'roll') prompt = 'Roll the dice. You can play a Grid Crew first.';
  else if (mode === 'main') prompt = 'Trade, build or play a card. End your turn when done.';
  else if (mode === 'town') prompt = 'Tap a glowing corner to build a town.';
  else if (mode === 'city') prompt = 'Tap one of your towns to raise a city.';
  else if (mode === 'road') prompt = 'Tap a glowing edge to build a road.';
  else if (mode === 'grant') prompt = `Highway Grant: tap ${v.freeRoads} free road${v.freeRoads > 1 ? 's' : ''}.`;
  else if (mode === 'robber') prompt = 'Blackout! Tap a tile to cut its power.';
  else if (mode === 'steal') prompt = 'Pick who to take a card from.';
  else if (mode === 'discard') prompt = 'You hold more than 7. Discard half.';
  else if (mode === 'special') prompt = 'Special build: you may build with what you hold. No trades.';
  else if (mode === 'offer') prompt = 'You have a trade offer.';
  else if (v.phase === 'discard') prompt = 'Waiting for players to discard…';
  else prompt = v.phase === 'setup' ? `${v.players[v.turn].name} is placing…` : v.phase === 'special' ? `${v.players[v.builder].name} may build…` : `${v.players[v.turn].name} is playing…`;
  V.prompt = prompt;
  V.showRoll = mode === 'roll'; V.showEnd = mode === 'main'; V.showDone = mode === 'special';
  V.showCancel = (mode === 'town' || mode === 'city' || mode === 'road') && !uiv.setup;
  V.showWait = !V.showRoll && !V.showEnd && !V.showDone && !V.showCancel;
  V.waitText = mode === 'grant' ? 'Place your free roads' : mode === 'robber' ? 'Move the Blackout' : mode === 'discard' ? 'Pick cards to discard' : v.over ? 'Game over' : uiv.setup && acting ? 'Your placement' : 'Waiting…';
  V.roll = () => act({ t: 'roll' }); V.endTurn = () => { ui.trade = false; act({ t: 'end' }); }; V.cancel = () => act({ t: 'cancel' });
  V.log = v.log.slice(-g.LOGN).reverse().map(l => ({ t: l.text, dot: `width:9px;height:9px;border-radius:50%;flex:none;margin-top:4px;background:${l.seat >= 0 ? v.players[l.seat]?.color ?? '#6c7d99' : '#6c7d99'}` }));

  // ---- discard
  V.mDiscard = mode === 'discard';
  if (V.mDiscard) {
    const need = Y!.discard; let dsum = 0;
    RES.forEach(r => { dsum += ui.disc[r] ?? 0; });
    V.discNeed = `Discard ${need} cards (${dsum} picked)`;
    V.discRows = RES.map(r => {
      const k = ui.disc[r] ?? 0;
      return { name: RNAME[r], have: myRes[r], k, ic: `width:30px;height:30px;border-radius:8px;display:flex;align-items:center;justify-content:center;background:${RCOLOR[r]}`, ...rflags(r),
        plus: () => { if (k < myRes[r] && dsum < need) set({ disc: { ...ui.disc, [r]: k + 1 } }); },
        minus: () => { if (k > 0) set({ disc: { ...ui.disc, [r]: k - 1 } }); } };
    });
    V.discOk = dsum === need; V.discNot = dsum !== need;
    V.discGo = () => { if (dsum === need) { act({ t: 'discard', cards: ui.disc }); ui.disc = {}; } };
  } else if (Object.keys(ui.disc).length && !Y?.discard) ui.disc = {};
  // ---- steal
  V.mSteal = mode === 'steal';
  if (V.mSteal) V.victims = uiv.victims.map(o => { const p = v.players[o]; return { name: p.name, cards: `${p.cards} cards`, dot: `width:16px;height:16px;border-radius:50%;background:${p.color}`, tap: () => act({ t: 'steal', o }) }; });
  // ---- Supply Drop / Hostile Takeover picker
  V.mPick = !!ui.pickVent && mode === 'main';
  if (V.mPick) {
    const two = ui.pickVent === 'drop';
    V.pickTitle = two ? 'Supply Drop' : 'Hostile Takeover';
    V.pickText = two ? 'Pick 2 resources from the bank (the same one twice is fine).' : 'Name 1 resource. Every other player hands you all of theirs.';
    V.pickRows = RES.map(r => {
      const on = ui.dropA === r || ui.dropB === r, both = ui.dropA === r && ui.dropB === r;
      return { name: RNAME[r] + (both ? ' ×2' : ''), ...rflags(r),
        st: `flex:1;min-height:88px;border-radius:12px;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;font:800 13px Inter,sans-serif;color:#04121d;border:3px solid ${on ? '#fff' : '#0b1424'};background:${RCOLOR[r]};${on ? 'box-shadow:0 0 0 3px #22c7f0' : 'opacity:.85'}`,
        tap: () => { if (!two) set({ dropA: r }); else if (!ui.dropA) set({ dropA: r }); else if (!ui.dropB) set({ dropB: r }); else set({ dropA: r, dropB: null }); } };
    });
    const ready = two ? !!(ui.dropA && ui.dropB) : !!ui.dropA;
    V.pickOk = ready; V.pickNot = !ready;
    V.pickGo = () => { if (!ready) return; act({ t: 'play', k: ui.pickVent, a: ui.dropA, b: ui.dropB }); set({ pickVent: null }); };
    V.pickClose = () => set({ pickVent: null });
  }
  // ---- an offer to you: from a bot (1 for 1) or a player's trade
  V.mOffer = mode === 'offer';
  const chip = (r: Res, k: number) => ({ n: k, name: RNAME[r], st: `padding:8px 14px;border-radius:10px;font:800 15px Inter,sans-serif;color:#04121d;background:${RCOLOR[r]}` });
  const chips = (c: Cards) => (Object.keys(c) as Res[]).filter(r => c[r]).map(r => chip(r, c[r]!));
  const has = (c: Cards) => (Object.keys(c) as Res[]).every(r => myRes[r] >= (c[r] ?? 0));
  if (V.mOffer) {
    const bo = uiv.offer?.to === me ? uiv.offer : null;
    const from = bo ? bo.from : uiv.trade!.from, op = v.players[from];
    const getC: Cards = bo ? { [bo.give]: 1 } : uiv.trade!.give, giveC: Cards = bo ? { [bo.get]: 1 } : uiv.trade!.get;
    V.offWho = op.name; V.offDot = `width:14px;height:14px;border-radius:50%;background:${op.color}`;
    V.offGetList = chips(getC); V.offGiveList = chips(giveC);
    V.offCan = has(giveC); V.offCant = !V.offCan;
    V.offYes = () => act(bo ? { t: 'answer', yes: true } : { t: 'reply', yes: true });
    V.offNo = () => act(bo ? { t: 'answer', yes: false } : { t: 'reply', yes: false });
  }
  // ---- your trade window
  V.mTrade = ui.trade && V.canTrade;
  if (V.mTrade) {
    V.tabBank = ui.tab === 'bank'; V.tabPlay = ui.tab === 'players';
    const tabSt = (on: boolean) => `flex:1;min-height:42px;border-radius:10px;cursor:pointer;font:800 14px Inter,sans-serif;${on ? 'background:#22c7f0;color:#04121d;border:2px solid #b8f1ff' : 'background:#111a2b;color:#cfe0ff;border:2px solid #2a3a55'}`;
    V.tabBankSt = tabSt(V.tabBank); V.tabPlaySt = tabSt(V.tabPlay);
    V.goBank = () => set({ tab: 'bank' }); V.goPlay = () => set({ tab: 'players' });
    V.closeTrade = () => { if (uiv.trade?.from === me) act({ t: 'withdraw' }); set({ trade: false }); };
    V.giveRow = RES.map(r => {
      const k = rateOf(r), ok = myRes[r] >= k, on = ui.give === r;
      return { name: `${k} ${RNAME[r]}`, have: `you have ${myRes[r]}`, ...rflags(r), tap: () => { if (ok) set({ give: r }); },
        st: `flex:1;min-height:80px;border-radius:12px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;font:800 12px Inter,sans-serif;cursor:${ok ? 'pointer' : 'default'};color:#04121d;border:3px solid ${on ? '#fff' : '#0b1424'};background:${RCOLOR[r]};${on ? 'box-shadow:0 0 0 3px #22c7f0' : ok ? '' : 'opacity:.3'}` };
    });
    V.getRow = RES.map(r => {
      const on = ui.get === r, ok = v.bank[r] > 0 && r !== ui.give;
      return { name: `1 ${RNAME[r]}`, have: `${v.bank[r]} in bank`, ...rflags(r), tap: () => { if (ok) set({ get: r }); },
        st: `flex:1;min-height:80px;border-radius:12px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;font:800 12px Inter,sans-serif;cursor:pointer;color:#04121d;border:3px solid ${on ? '#fff' : '#0b1424'};background:${RCOLOR[r]};${on ? 'box-shadow:0 0 0 3px #22c7f0' : ok ? '' : 'opacity:.3'}` };
    });
    const bOk = !!(ui.give && ui.get && ui.give !== ui.get && myRes[ui.give] >= rateOf(ui.give));
    V.bankOk = bOk; V.bankNot = !bOk;
    V.bankLabel = bOk ? `Trade ${rateOf(ui.give!)} ${RNAME[ui.give!]} for 1 ${RNAME[ui.get!]}` : 'Pick what you give and what you get';
    V.bankGo = () => { if (bOk) { act({ t: 'bank', give: ui.give, get: ui.get }); set({ give: null, get: null }); } };
    const step = (key: 'tg' | 'tw', r: Res, d: number) => {
      const o = { ...ui[key] }; o[r] = Math.max(0, (o[r] ?? 0) + d);
      if (key === 'tg' && o[r]! > myRes[r]) return;
      set({ [key]: o } as any);
    };
    const stepRow = (key: 'tg' | 'tw') => RES.map(r => ({ n: ui[key][r] ?? 0, name: RNAME[r], ...rflags(r), ic: `width:26px;height:26px;border-radius:7px;display:flex;align-items:center;justify-content:center;background:${RCOLOR[r]}`, plus: () => step(key, r, 1), minus: () => step(key, r, -1) }));
    V.pg = stepRow('tg'); V.pw = stepRow('tw');
    const clean = (m: Cards) => { const o: Cards = {}; (Object.keys(m) as Res[]).forEach(r => { if (m[r]! > 0) o[r] = m[r]; }); return o; };
    const tg = clean(ui.tg), tw = clean(ui.tw), same = (Object.keys(tg) as Res[]).some(r => tw[r]);
    V.offerOk = Object.keys(tg).length > 0 && Object.keys(tw).length > 0 && !same; V.offerNot = !V.offerOk;
    V.offerHint = same ? 'You can’t swap a resource for the same resource.' : 'Set what you give and what you want, then send.';
    V.sendOffer = () => { if (V.offerOk) act({ t: 'offer', give: tg, get: tw }); };
    const t = uiv.trade && uiv.trade.from === me ? uiv.trade : null;
    V.respShow = !!t;
    V.resp = (t?.asks ?? []).map(q => { const p = v.players[q.pi]; return { name: p.name, dot: `width:12px;height:12px;border-radius:50%;background:${p.color}`, ok: q.state === 'yes', no: q.state === 'no', wait: q.state === 'wait', why: q.why, tap: () => { act({ t: 'accept', pi: q.pi }); set({ tg: {}, tw: {} }); } }; });
  }
  // ---- Venture card shown to the table
  const c = uiv.card;
  V.mCard = !!c && ui.cardSeen !== c.id;
  if (c && V.mCard) {
    const cp = v.players[c.pi], hidden = c.k === 'back', k2 = hidden ? null : c.k;
    V.cardWho = c.pi === me ? (c.bought ? 'You drew' : 'You play') : `${cp.name}${c.bought ? ' buys a Venture card' : ' plays'}`;
    V.cardName = hidden ? 'Venture card' : k2 === 'vp' ? c.lm : DEV[k2 as Exclude<typeof k2, 'back' | null>].name;
    V.cardText = hidden ? 'Kept face down until it is played.' : k2 === 'vp' ? 'Landmark: +1 victory point, kept hidden.' : DEV[k2 as Exclude<typeof k2, 'back' | null>].text + (c.r ? ` (${RNAME[c.r]})` : '');
    V.cardSt = `position:relative;width:220px;height:310px;border-radius:18px;border:4px solid #0b1424;box-shadow:0 30px 60px rgba(0,0,0,.6);overflow:hidden;${motionOk() ? 'animation:nfFlip .8s cubic-bezier(.2,.9,.3,1.1);' : ''}background:${hidden ? 'linear-gradient(150deg,#16304d,#0b1424)' : k2 === 'crew' ? 'linear-gradient(160deg,#ff5d73,#8e1830)' : k2 === 'vp' ? 'linear-gradient(160deg,#ffd23f,#b8860b)' : 'linear-gradient(160deg,#22c7f0,#0f5c86)'}`;
    V.cBack = hidden; V.cCrew = k2 === 'crew'; V.cGrant = k2 === 'grant'; V.cDrop = k2 === 'drop'; V.cTake = k2 === 'takeover'; V.cVP = k2 === 'vp';
    V.cardMine = c.pi === me && c.bought;
    V.closeCard = () => set({ cardSeen: c.id });
  }
  // ---- award banner and flash
  V.awardShow = !!uiv.award;
  if (uiv.award) {
    const ap = v.players[uiv.award.pi];
    V.awardText = `${uiv.award.pi === me ? 'You take ' : `${ap.name} takes `}${uiv.award.what}`;
    V.awardSt = `position:absolute;left:50%;top:30%;z-index:80;transform:translateX(-50%);display:flex;align-items:center;gap:14px;padding:14px 26px;border-radius:16px;background:#0b1424;border:3px solid ${ap.color};box-shadow:0 0 40px ${ap.color}99;color:#fff;font:800 24px Unbounded,sans-serif;white-space:nowrap;animation:nfBanner 2.2s ease-out forwards;pointer-events:none`;
    V.awardLR = uiv.award.what === 'Longest Highway'; V.awardLA = !V.awardLR;
  }
  const f = uiv.flash, ftext = f ? f.for[me] ?? f.text : '';
  V.flashShow = !!ftext;
  if (f && ftext) {
    V.flashText = ftext;
    V.flashSt = `position:absolute;left:50%;top:15%;z-index:79;transform:translateX(-50%);padding:8px 22px;border-radius:16px;background:rgba(8,14,28,.88);border:2px solid #34507a;font:800 ${g.FLASHPX}px Unbounded,sans-serif;white-space:nowrap;pointer-events:none;animation:nfFloat 1.7s ease-out forwards;color:${f.tone === 'bad' ? '#ff8095' : f.tone === 'info' ? '#a9e9ff' : '#b8ff8a'};text-shadow:0 3px 0 #0b1424,0 0 22px rgba(0,0,0,.9)`;
  }

  // ---- game over
  const mid = TI!.matchId;
  V.mOver = v.over && ui.overHidden !== mid;
  if (v.over && v.final) {
    V.overTitle = v.winner === me ? 'You built the frontier!' : `${v.players[v.winner].name} wins`;
    V.overReason = v.endReason;
    const delta = (seat: number) => { const pid = result?.seats?.find((s: any) => s.seat === seat)?.playerId; const r = ratings?.ratings?.find((x: any) => x.playerId === pid); return rankDelta(r); };
    V.overRows = v.final.map(fs => {
      const p = v.players[fs.seat], d = delta(fs.seat), lm = v.landmarks?.[fs.seat] ?? 0;
      const bits = [v.longest === fs.seat ? 'Longest Highway' : '', v.army === fs.seat ? 'Top Crew' : '', lm ? `${lm} Landmark${lm > 1 ? 's' : ''}` : ''].filter(Boolean).join(' · ');
      return {
        place: fs.place, pid: seatId(fs.seat) ?? '', name: fs.seat === me ? 'You' : p.name, vp: fs.vp, bits, dot: `width:14px;height:14px;border-radius:50%;background:${p.color}`,
        delta: d === null ? '' : `${d >= 0 ? '+' : ''}${d}`, dstyle: `width:44px;text-align:right;font:800 13px Inter,sans-serif;color:${d === null ? '#93a5c4' : d >= 0 ? '#3fd68a' : '#ff8095'}`,
        rowSt: `display:flex;align-items:center;gap:10px;padding:9px 12px;border-radius:10px;font:700 15px Inter,sans-serif;color:#eef4ff;background:${fs.place === 1 ? '#3a2f0c' : '#111a2b'};border:2px solid ${fs.place === 1 ? '#ffd23f' : '#1f2b40'}`,
      };
    });
    const humans = TI!.seats.filter(s => !s.bot).length;
    V.overNote = !result ? '' : result.ranked ? (!ratings ? 'Sending the result to your launcher…' : ratings.ratings?.length ? 'Ranks updated by your launcher.' : humans < 2 ? 'Saved as a win or loss. Ranks only move when two or more people play.' : 'Saved by your launcher.') : 'Casual game: wins and losses count, ranks do not change.';
  }
  V.isHost = !!TI!.seats[me]?.host;
  V.again = () => room?.send('rematch');
  V.toLobby = () => void leave();
  V.closeOver = () => set({ overHidden: mid });
  return V;
}

/* ------------------------------------------------------------------ dragging the board */

function initPan() {
  const host = $('#tpl');
  let d: { x: number; y: number; px: number; py: number; moved: boolean; id: number } | null = null;
  host.addEventListener('pointerdown', e => {
    if (!(e.target as Element).closest('[data-stage]') || (e.target as Element).closest('button')) return;
    d = { x: e.clientX, y: e.clientY, px: ui.px, py: ui.py, moved: false, id: e.pointerId };
  });
  addEventListener('pointermove', e => {
    if (!d || e.pointerId !== d.id) return;
    const sc = $('#table').getBoundingClientRect().width / GEOM[lay].W || 1;
    const dx = (e.clientX - d.x) / sc, dy = (e.clientY - d.y) / sc;
    if (!d.moved && Math.abs(dx) + Math.abs(dy) < 6) return;
    d.moved = true;
    const g = GEOM[lay] as any, k = Math.max(1, ui.zoom / g.ZOOM0), clamp = (x: number, m: number) => Math.max(-m, Math.min(m, x));
    ui.px = clamp(d.px + dx, g.PANX * k); ui.py = clamp(d.py + dy, g.PANY * k); ui.dragging = true;
    soon();
  });
  const up = () => {
    if (!d) return;
    if (d.moved) {
      // swallow the click that ends a drag, so a tile under the pointer isn't tapped
      const stop = (ev: Event) => { ev.stopPropagation(); ev.preventDefault(); };
      host.addEventListener('click', stop, { capture: true, once: true });
      setTimeout(() => host.removeEventListener('click', stop, { capture: true }), 50);
    }
    d = null;
    if (ui.dragging) { ui.dragging = false; render(); }
  };
  addEventListener('pointerup', up);
  addEventListener('pointercancel', up);
}

/* ------------------------------------------------------------------ chat, rules, waiting room */

function renderChat() {
  const f = $('#gchat');
  f.innerHTML = chat.map(m => m.sys ? `<div class="sys">${esc(m.text)}</div>` : voice.blocked.has(m.id) ? '<div class="sys">Message from a blocked player hidden.</div>' : `<div><b>${esc(m.name)}</b> ${esc(m.text)}</div>`).join('');
  f.scrollTop = f.scrollHeight;
}

function showRules() {
  const r = TI?.view?.rules ?? TI?.settings;
  if (r) void ask('Rules at this table', `<ul>${rulesSummary(r, TI?.seats.length ?? 4).map(x => `<li>${esc(x)}</li>`).join('')}</ul><div class="row"><button class="pri" data-v="x">Close</button></div>`);
}

async function confirmLeave() {
  if (TI?.status === 'playing' && (await ask('Leave the table?', '<p>A Rookie bot plays your seat. In a ranked game this counts as your result.</p><div class="row"><button class="pri" data-v="go">Leave</button><button data-v="x">Stay</button></div>')) !== 'go') return;
  void leave();
}

function reportTable() {
  const t = TI;
  if (!t || t.you === null) { bridge.setTable(null); return; }
  const people = t.seats.filter(s => !s.bot).length;
  bridge.setTable({ id: t.roomId, name: t.settings.name, status: t.status === 'waiting' ? 'waiting' : 'playing', openSeats: t.status === 'waiting' ? Math.max(0, t.settings.players - people) : 0 });
}

function put(sel: string, html: string) { const el = $(sel); if (el.dataset.html !== html) { el.innerHTML = html; el.dataset.html = html; } }

function renderWaiting() {
  const t = TI!;
  reportTable();
  const w = $('#waiting');
  w.hidden = t.status !== 'waiting';
  if (w.hidden) return;
  const invited = bridge.invited(t.roomId, t.seats.map(s => s.id)).filter(i => i.status !== 'declined').length;
  const host = t.seats[t.you ?? -1]?.host;
  $('#wTitle').textContent = `${t.settings.name}: waiting for players`;
  put('#wSeats', t.seats.map((s, i) => `<div class="seatrow"><span class="lb-who"><span class="dot ${s.connected ? '' : 'off'}"></span>${s.bot ? '' : bridge.avatarImg(s.id, s.name) + rankTag(s.id)}${esc(s.name)}${s.bot ? ` <span class="note">${s.level} bot</span>` : ''}${s.host ? ' <span class="tag">host</span>' : ''}</span>${host && s.bot ? `<button class="pm" data-rm="${i}">Remove</button>` : ''}</div>`).join('') +
    bridge.invitedHtml(t.roomId, t.seats.map(s => s.id)) +
    Array.from({ length: Math.max(0, t.settings.players - t.seats.length - invited) }, () => '<div class="seatrow note">Open seat: a bot takes it if you start now</div>').join(''));
  $('#wRules').innerHTML = t.summary.slice(0, 5).map(x => `<li>${esc(x)}</li>`).join('');
  $('#wHost').hidden = !host;
  put('#wInvite', bridge.inviteButtonHtml('Invite family'));
  $('#wNote').textContent = host ? 'Family members can join from the lobby. Start now to fill empty seats with bots.' : 'Waiting for the host to start.';
  $('#wRank').textContent = t.ladder ? `Ranked on the ${t.ladder === 'big' ? 'Big Island' : 'Frontier'} ladder. Ranks move only when two or more people play.` : `${GOALS[t.settings.goal].label}: casual, ranks do not change.`;
}

/* ------------------------------------------------------------------ setup */

export function initTable() {
  const kf = document.createElement('style'); kf.textContent = KEYF; document.head.appendChild(kf);
  bridge.onChange(() => { if (TI && TI.status === 'waiting') renderWaiting(); });
  addEventListener('resize', () => { if (!TI?.view) return; const want = pickLayout(); if (want !== tplLay) { tpl = null; render(); } else fit(); });
  $('#chatBtn').addEventListener('click', () => document.body.classList.toggle('talk'));
  $('#talkClose').addEventListener('click', () => document.body.classList.remove('talk'));
  $('#rulesBtn').addEventListener('click', showRules);
  $('#gsay').addEventListener('submit', e => { e.preventDefault(); const i = $<HTMLInputElement>('#gmsg'); if (i.value.trim()) room?.send('chat', { text: i.value }); i.value = ''; });
  $('#gemo').addEventListener('click', e => { const b = e.target as HTMLElement; if (b.tagName === 'BUTTON') room?.send('chat', { text: b.textContent }); });
  $('#leaveBtn').addEventListener('click', () => void confirmLeave());
  $<HTMLSelectElement>('#wLvl').innerHTML = ([1, 2, 3] as BotLevel[]).map(l => `<option value="${l}" ${l === 2 ? 'selected' : ''}>${BOT_LEVELS[l]}</option>`).join('');
  $('#wLeave').addEventListener('click', () => void leave());
  $('#wStart').addEventListener('click', () => room?.send('start'));
  $('#wBot').addEventListener('click', () => room?.send('addBot', { level: +$<HTMLSelectElement>('#wLvl').value }));
  $('#wSeats').addEventListener('click', e => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-rm]'); if (b) room?.send('removeSeat', { seat: +b.dataset.rm! }); });
  initPan();
  document.addEventListener('keydown', e => {
    if (!$('#play').classList.contains('on') || (e.target as HTMLElement).tagName === 'INPUT') return;
    if (e.key === 'Escape') { document.body.classList.remove('talk'); Object.assign(ui, { help: false, costs: false, menu: false, drawer: false, trade: false, pickVent: null }); render(); }
    const g = GEOM[lay];
    if (e.key === '+' || e.key === '=') { ui.zoom = Math.min(ui.zoom + 0.07, g.ZMAX); render(); }
    if (e.key === '-') { ui.zoom = Math.max(ui.zoom - 0.07, g.ZMIN); render(); }
    const v = TI?.view;
    if (v && v.you && !v.over && (e.key === ' ' || e.key === 'Enter') && !(e.target as HTMLElement).closest('button')) {
      const acting = (v.phase === 'special' ? v.builder : v.turn) === v.you.seat;
      if (acting && v.ui.mode === 'roll') { e.preventDefault(); act({ t: 'roll' }); }
    }
  });
  voice.onChange(() => render());
  void $$;
  renderEmpty();
}
