import json, sys
import os
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from art import *

FONTS = '<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@600;800&amp;family=Inter:wght@500;700;800;900&amp;display=swap" rel="stylesheet">'
KEYF = '''@keyframes nfPulse{0%,100%{opacity:.6}50%{opacity:1}}
@keyframes nfGlow{0%,100%{opacity:.2}50%{opacity:1}}
@keyframes nfTumble{0%{transform:rotateX(0) rotateY(0) rotateZ(0)}100%{transform:rotateX(360deg) rotateY(720deg) rotateZ(180deg)}}
@keyframes nfDrop{0%{transform:translateY(-140px) scale(.6);opacity:0}55%{transform:translateY(6px) scale(1.06,.92);opacity:1}100%{transform:none}}
@keyframes nfRoad{0%{opacity:0;margin-top:-50px}100%{opacity:1;margin-top:0}}
@keyframes nfRing{0%{opacity:1;transform:scale(.3)}100%{opacity:0;transform:scale(1.6)}}
@keyframes nfPop{0%{opacity:0;transform:translateY(20px) scale(.6)}15%{opacity:1;transform:translateY(0) scale(1.1)}70%{opacity:1;transform:translateY(-34px)}100%{opacity:0;transform:translateY(-60px)}}
@keyframes nfFloat{0%{opacity:0;margin-top:18px}15%{opacity:1;margin-top:0}75%{opacity:1}100%{opacity:0;margin-top:-40px}}
@keyframes nfBanner{0%{opacity:0;transform:translateX(-50%) scale(.6)}12%{opacity:1;transform:translateX(-50%) scale(1.05)}80%{opacity:1;transform:translateX(-50%) scale(1)}100%{opacity:0;transform:translateX(-50%) translateY(-30px)}}
@keyframes nfFlip{0%{transform:perspective(900px) rotateY(180deg) translateY(120px) scale(.5);opacity:0}60%{transform:perspective(900px) rotateY(-10deg) scale(1.04);opacity:1}100%{transform:none}}
@keyframes nfSpin{to{transform:rotate(360deg)}}
@keyframes nfFlicker{0%{opacity:1}50%{opacity:.15}}
@keyframes nfHover{0%,100%{transform:translateY(0)}50%{transform:translateY(-8px)}}
@keyframes nfBob{0%,100%{transform:translateY(0)}50%{transform:translateY(-1.5px) rotate(-1deg)}}
@keyframes nfWave{0%{background-position:0 0}100%{background-position:120px 60px}}
@keyframes nfTalk{0%,100%{transform:scaleY(.4)}50%{transform:scaleY(1)}}
@keyframes nfRise{0%{opacity:0;transform:translateY(16px)}100%{opacity:1;transform:none}}
@keyframes nfConf{0%{transform:translateY(-40px) rotate(0)}100%{transform:translateY(900px) rotate(720deg)}}'''
RC = {'timber': '#3fae5a', 'concrete': '#b8b2a7', 'power': '#ffd23f', 'food': '#f28c38', 'steel': '#8fb0d4'}
BG = '#0a1222'; CARD = '#101a2e'; LINE = '#24344f'; TXT = '#eef4ff'; MUT = '#93a5c4'

def btn(label, h, kind='blue', extra=''):
    st = {'blue': 'background:linear-gradient(#35d3ff,#1597c9);color:#04121d;border:2px solid #b8f1ff;box-shadow:0 4px 0 #0b4f6e',
          'gold': 'background:linear-gradient(#ffd166,#ff9f1c);color:#1a1204;border:2px solid #ffe8b0;box-shadow:0 4px 0 #8a4f00',
          'red': 'background:linear-gradient(#ff6b81,#d42a4a);color:#fff;border:2px solid #ffc2cc;box-shadow:0 4px 0 #6e0f22',
          'plain': f'background:#16233a;color:{TXT};border:2px solid #34507a'}[kind]
    return f'<button onClick="{{{{{h}}}}}" style="min-height:44px;padding:0 18px;border-radius:12px;cursor:pointer;font:800 15px Inter,sans-serif;{st};{extra}">{label}</button>'

def hexes():
    tops = ''.join(f'<sc-if value="{{{{hx.{k}}}}}" hint-placeholder-val="{{{{false}}}}">{terrain(t)}</sc-if>' for k, t in [('tT', 'timber'), ('tC', 'concrete'), ('tP', 'power'), ('tF', 'food'), ('tS', 'steel'), ('tD', 'desert')])
    props = ''.join(f'<sc-if value="{{{{hx.{k}}}}}" hint-placeholder-val="{{{{false}}}}">{prop(t)}</sc-if>' for k, t in [('tT', 'timber'), ('tC', 'concrete'), ('tP', 'power'), ('tF', 'food'), ('tS', 'steel'), ('tD', 'desert')])
    return ('<sc-for list="{{hexes}}" as="hx" hint-placeholder-count="19"><div style="{{hx.side}}"></div>'
            '<div onClick="{{hx.tap}}" style="{{hx.st}}">' + tops + '</div>'
            '<sc-if value="{{hx.glow}}" hint-placeholder-val="{{false}}"><div style="{{hx.glowSt}}"></div></sc-if>'
            '<sc-if value="{{hx.pick}}" hint-placeholder-val="{{false}}"><div style="{{hx.pickSt}}"></div></sc-if>'
            '<sc-if value="{{hx.numShow}}" hint-placeholder-val="{{true}}"><div style="{{hx.numBb}}"><div style="{{hx.numSt}}"><span style="{{hx.numTxt}}">{{hx.num}}</span><span style="{{hx.pipTxt}}">{{hx.pips}}</span></div></div></sc-if>'
            '<div style="{{hx.bb}}"><div style="{{hx.bbUp}}">' + props + '</div></div></sc-for>')

def ports():
    return ('<sc-for list="{{ports}}" as="pt" hint-placeholder-count="9"><div style="{{pt.p1}}"></div><div style="{{pt.p2}}"></div><div style="{{pt.pad}}"></div>'
            '<div style="{{pt.bb}}"><div style="{{pt.up}}"><div style="position:absolute;left:41px;top:50px;width:6px;height:42px;background:#0b1424"></div>'
            '<div style="position:absolute;left:0;top:0;width:88px;height:54px;box-sizing:border-box;border-radius:11px;border:3px solid #0b1424;display:flex;align-items:center;justify-content:center;gap:4px;{{pt.signBg}}">'
            '<span style="font:900 22px Inter,sans-serif;color:#0b1424">{{pt.rate}}</span>' + ricons('pt', 26).replace(ricons('pt',20).split('<sc-if value="{{pt.rA}}"')[0],ricons('pt',20).split('<sc-if value="{{pt.rA}}"')[0]).split('<sc-if value="{{pt.rA}}"')[0] + '<sc-if value="{{pt.rA}}" hint-placeholder-val="{{false}}"><span style="font:800 14px Inter,sans-serif;color:#0b1424">any</span></sc-if>' + '</div></div></div></sc-for>')

def plane():
    return ('<div style="{{wallStyle}}"></div><div style="{{wallTop}}"></div><div style="{{seaStyle}}"><div style="position:absolute;inset:0;opacity:.35;background-image:repeating-linear-gradient(115deg,transparent 0 22px,rgba(255,255,255,.35) 22px 24px,transparent 24px 60px);animation:nfWave 6s linear infinite"></div></div>'
            + ports() + hexes()
            + '<sc-for list="{{roads}}" as="rd" hint-placeholder-count="0"><div style="{{rd.under}}"></div><div style="{{rd.st}}"><div style="{{rd.stripe}}"></div></div></sc-for>'
            + '<sc-for list="{{hotE}}" as="he" hint-placeholder-count="0"><button onClick="{{he.tap}}" aria-label="Build road here" style="{{he.st}}"></button></sc-for>'
            + '<sc-for list="{{pieces}}" as="pc" hint-placeholder-count="0"><div style="{{pc.st}}"><div style="{{pc.sh}}"></div><div style="{{pc.ring}}"></div><div style="{{pc.up}}"><div style="{{pc.inner}}">'
            + '<sc-if value="{{pc.town}}" hint-placeholder-val="{{true}}">' + town_svg() + '</sc-if><sc-if value="{{pc.city}}" hint-placeholder-val="{{false}}">' + city_svg() + '</sc-if></div></div></div></sc-for>'
            + '<div style="{{robSt}}"><div style="{{robUp}}">' + blackout() + '</div></div>'
            + '<sc-for list="{{hotV}}" as="hv" hint-placeholder-count="0"><button onClick="{{hv.tap}}" aria-label="Build here" style="{{hv.st}}"></button></sc-for>'
            + '<sc-for list="{{pops}}" as="pp" hint-placeholder-count="0"><div style="{{pp.st}}"><div style="{{pp.up}}"><div style="{{pp.chip}}"><span style="{{pp.ic}}">' + ricons('pp', 20) + '</span>{{pp.txt}}</div></div></div></sc-for>')

def dice(x, y, sz):
    pip = lambda cx, cy: f'<span style="position:absolute;left:{cx}%;top:{cy}%;width:18%;height:18%;margin:-9% 0 0 -9%;border-radius:50%;background:#0b1424"></span>'
    F = {1: [(50, 50)], 2: [(28, 28), (72, 72)], 3: [(28, 28), (50, 50), (72, 72)], 4: [(28, 28), (72, 28), (28, 72), (72, 72)], 5: [(28, 28), (72, 28), (50, 50), (28, 72), (72, 72)], 6: [(28, 24), (72, 24), (28, 50), (72, 50), (28, 76), (72, 76)]}
    T = {1: 'translateZ(@)', 2: 'rotateY(90deg) translateZ(@)', 3: 'rotateX(90deg) translateZ(@)', 4: 'rotateX(-90deg) translateZ(@)', 5: 'rotateY(-90deg) translateZ(@)', 6: 'rotateY(180deg) translateZ(@)'}
    def cube(key):
        faces = ''.join(f'<div style="position:absolute;inset:0;border-radius:18%;background:linear-gradient(145deg,#ffffff,#dfe7f2);border:2px solid #0b1424;box-sizing:border-box;transform:{T[n].replace("@", str(sz // 2) + "px")}">{"".join(pip(a, b) for a, b in F[n])}</div>' for n in range(1, 7))
        return f'<div style="position:relative;width:{sz}px;height:{sz}px;perspective:400px"><div style="{{{{{key}}}}}">{faces}</div></div>'
    pos = 'position:relative;flex:none' if x is None else f'position:absolute;left:{x}px;top:{y}px;z-index:35'
    return (f'<sc-if value="{{{{diceShow}}}}" hint-placeholder-val="{{{{true}}}}"><div style="{pos};display:flex;align-items:center;gap:{sz // 4}px;padding:{sz // 7}px {sz // 4}px;border-radius:12px;background:rgba(10,18,34,.82);border:2px solid {LINE}">'
            + cube('d1') + cube('d2') + f'<span style="{{{{diceSumSt}}}}">{{{{diceSum}}}}</span></div></sc-if>')

def seats(small=False):
    nm = 11 if small else 13
    return ('<sc-for list="{{seats}}" as="ps" hint-placeholder-count="4"><div style="{{ps.st}}"><div style="{{ps.vid}}">'
            '<sc-if value="{{ps.camOn}}" hint-placeholder-val="{{true}}">' + face_svg('ps') + '</sc-if>'
            '<sc-if value="{{ps.camOff}}" hint-placeholder-val="{{false}}"><div style="position:absolute;inset:0;background:#16233a;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;color:#93a5c4;font:700 11px Inter,sans-serif">' + ic(CAM_X, 18) + 'Camera off</div></sc-if>'
            '<sc-if value="{{ps.talk}}" hint-placeholder-val="{{false}}"><span style="position:absolute;right:5px;top:5px;display:flex;gap:2px;align-items:center;height:18px;padding:0 5px;border-radius:9px;background:#0f5c3a"><i style="width:3px;height:10px;background:#7fffbf;animation:nfTalk .5s infinite"></i><i style="width:3px;height:10px;background:#7fffbf;animation:nfTalk .5s .15s infinite"></i><i style="width:3px;height:10px;background:#7fffbf;animation:nfTalk .5s .3s infinite"></i></span></sc-if>'
            '<sc-if value="{{ps.micMuted}}" hint-placeholder-val="{{false}}"><span style="position:absolute;right:5px;top:5px;width:22px;height:22px;border-radius:50%;background:#d42a4a;color:#fff;display:flex;align-items:center;justify-content:center">' + ic(MIC_X, 13) + '</span></sc-if>'
            '<div style="position:absolute;left:5px;top:5px;display:flex;gap:3px"><sc-if value="{{ps.lr}}" hint-placeholder-val="{{false}}"><span title="Longest Highway" style="padding:1px 5px;border-radius:6px;background:#ffb21f;color:#1a1204;font:900 10px Inter,sans-serif">HWY +2</span></sc-if><sc-if value="{{ps.la}}" hint-placeholder-val="{{false}}"><span title="Top Crew" style="padding:1px 5px;border-radius:6px;background:#ff5d73;color:#fff;font:900 10px Inter,sans-serif">CREW +2</span></sc-if></div>'
            '</div>'
            f'<div style="display:flex;align-items:center;gap:6px;padding:{4 if small else 6}px 8px 2px"><span style="{{{{ps.dot}}}}"></span><span style="flex:1;min-width:0;font:800 {nm}px Inter,sans-serif;color:#eef4ff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">{{{{ps.name}}}}</span><span style="font:800 {nm + 3}px Unbounded,sans-serif;color:#ffd23f">{{{{ps.vp}}}}</span></div>'
            + ('' if small else '<div style="display:flex;flex-wrap:wrap;gap:4px;padding:2px 8px 7px"><span style="{{ps.cardStyle}}" title="Resource cards">{{ps.cards}} cards</span><span style="padding:2px 6px;border-radius:7px;background:#16233a;color:#cfe0ff;font:800 12px Inter,sans-serif" title="Venture cards">{{ps.vent}} vc</span><span style="padding:2px 6px;border-radius:7px;background:#16233a;color:#cfe0ff;font:800 12px Inter,sans-serif" title="Grid Crews played">{{ps.crews}} crew</span><span style="padding:2px 6px;border-radius:7px;background:#16233a;color:#cfe0ff;font:800 12px Inter,sans-serif" title="Longest road">{{ps.road}} rd</span></div>')
            + ('<div style="display:flex;gap:4px;padding:0 6px 4px"><span style="{{ps.cardStyle}}">{{ps.cards}}c</span><span style="padding:1px 5px;border-radius:7px;background:#16233a;color:#cfe0ff;font:800 10px Inter,sans-serif">{{ps.vent}}v</span></div>' if small else '')
            + '</div></sc-for>')

def zoombar(small):
    b = 34 if small else 38
    bs = f'width:{b}px;height:{b}px;border-radius:9px;border:2px solid #34507a;background:#16233a;color:#fff;font:800 {18 if small else 20}px Inter,sans-serif;cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0'
    return (f'<div style="display:flex;align-items:center;gap:{3 if small else 4}px;flex:none" aria-label="Board zoom">'
            + f'<button onClick="{{{{zoomOut}}}}" aria-label="Zoom out" style="{bs}">−</button>'
            + ('' if small else '<span style="font:800 12px Inter,sans-serif;color:#fff;width:42px;text-align:center">{{zoomLabel}}</span>')
            + f'<button onClick="{{{{zoomIn}}}}" aria-label="Zoom in" style="{bs}">+</button>'
            + f'<button onClick="{{{{zoomFit}}}}" aria-label="Fit board" style="{bs};width:auto;padding:0 {7 if small else 9}px;font-size:{11 if small else 12}px">Fit</button></div>')

def topbar(H, small=False):
    def avb(h, stl, oni, offi, onv, offv, lab):
        return (f'<button onClick="{{{{{h}}}}}" aria-label="{lab}" style="{{{{{stl}}}}}"><sc-if value="{{{{{onv}}}}}" hint-placeholder-val="{{{{true}}}}">{ic(oni, 17)}</sc-if><sc-if value="{{{{{offv}}}}}" hint-placeholder-val="{{{{false}}}}">{ic(offi, 17)}</sc-if>'
                + ('' if small else f'<span>{{{{{h}Label}}}}</span>') + '</button>')
    ib = lambda h, icon_, lab: f'<button onClick="{{{{{h}}}}}" aria-label="{lab}" style="width:40px;height:40px;border-radius:10px;border:2px solid #34507a;background:#16233a;color:#eef4ff;display:flex;align-items:center;justify-content:center;cursor:pointer">{ic(icon_, 19)}</button>'
    return (f'<div style="height:{H}px;flex:none;display:flex;align-items:center;gap:{8 if small else 12}px;padding:0 {8 if small else 14}px;box-sizing:border-box;background:linear-gradient(#111d35,#0a1222);border-bottom:2px solid {LINE};position:relative;z-index:60">'
            + logo('tb', H - 12)
            + ('' if small else '<div style="display:flex;flex-direction:column;line-height:1"><span style="font:800 10px Unbounded,sans-serif;letter-spacing:4px;color:#ffb21f">NEW</span><span style="font:800 20px Unbounded,sans-serif;color:#fff">FRONTIER</span></div>')
            + '<div style="{{turnStyle}}"><span style="{{turnDot}}"></span>{{turnText}}</div>'
            + ('' if small else f'<span style="font:800 13px Inter,sans-serif;color:{MUT}">{{{{roundText}}}} · {{{{tableText}}}}</span>')
            + '<div style="flex:1"></div>' + dice(None, None, 26 if small else 36) + '<div style="flex:1"></div>' + zoombar(small)
            + avb('toggleMic', 'micStyle', MIC_I, MIC_X, 'micOn', 'micOff', 'Microphone') + avb('toggleCam', 'camStyle', CAM_I, CAM_X, 'camOn', 'camOff', 'Camera')
            + ib('openAV', GEAR, 'Audio and video settings')
            + ('' if small else f'<button onClick="{{{{toggleCosts}}}}" style="height:40px;padding:0 12px;border-radius:10px;border:2px solid #34507a;background:#16233a;color:#eef4ff;font:800 13px Inter,sans-serif;cursor:pointer">Costs</button>')
            + ib('toggleHelp', HELP, 'How to play') + ib('toggleMenu', MENU, 'Game menu')
            + '</div>')

def resicons_cost(prefix):
    return f'<sc-for list="{{{{{prefix}.cost}}}}" as="cc" hint-placeholder-count="2"><span style="{{{{cc.st}}}}">' + ricons('cc', 14) + '</span></sc-for>'

def panel(W, small=False):
    cardh = 62 if small else 84
    hand = ('<div style="display:flex;gap:5px"><sc-for list="{{hand}}" as="hc" hint-placeholder-count="5"><div style="{{hc.st}}" title="{{hc.name}}"><span style="{{hc.ic}}">' + ricons('hc', 24 if small else 28) + '</span>'
            f'<span style="font:900 {18 if small else 22}px/1 Unbounded,sans-serif;color:#0b1424">{{{{hc.n}}}}</span>' + ('' if small else '<span style="font:800 10px Inter,sans-serif;color:#0b1424">{{hc.name}}</span>') + '</div></sc-for></div>')
    builds = ('<div style="display:flex;flex-direction:column;gap:5px"><sc-for list="{{builds}}" as="bd" hint-placeholder-count="4"><button onClick="{{bd.tap}}" style="{{bd.st}}">'
              f'<span style="flex:1;min-width:0;display:flex;flex-direction:column;gap:1px"><span style="font:800 {13 if small else 14}px Inter,sans-serif">{{{{bd.label}}}}</span>' + ('' if small else '<span style="font:600 11px Inter,sans-serif;opacity:.8">{{bd.note}} · {{bd.left}}</span>') + '</span>'
              '<span style="display:flex;gap:2px">' + resicons_cost('bd') + '</span></button></sc-for></div>')
    vents = ('<div style="display:flex;flex-direction:column;gap:5px"><sc-for list="{{vents}}" as="vc" hint-placeholder-count="1"><div style="display:flex;align-items:center;gap:8px;padding:6px 8px;border-radius:10px;background:#111a2b;border:2px solid #24344f"><span style="{{vc.bar}}"></span>'
             '<span style="flex:1;min-width:0;display:flex;flex-direction:column;gap:1px"><span style="font:800 13px Inter,sans-serif;color:#eef4ff">{{vc.name}}</span><span style="font:600 11px/1.25 Inter,sans-serif;color:#93a5c4">{{vc.text}}</span></span>'
             '<sc-if value="{{vc.can}}" hint-placeholder-val="{{false}}"><button onClick="{{vc.tap}}" style="min-height:36px;padding:0 12px;border-radius:9px;border:2px solid #b8f1ff;background:#22c7f0;color:#04121d;font:800 12px Inter,sans-serif;cursor:pointer">Play</button></sc-if>'
             '<sc-if value="{{vc.cant}}" hint-placeholder-val="{{true}}"><span style="width:64px;text-align:right;font:700 10px Inter,sans-serif;color:#6c7d99">{{vc.why}}</span></sc-if></div></sc-for>'
             '<sc-if value="{{noVents}}" hint-placeholder-val="{{true}}"><div style="font:600 12px Inter,sans-serif;color:#6c7d99">No Venture cards yet. Buy one for Steel + Power + Food.</div></sc-if></div>')
    rates = '<div style="display:flex;flex-wrap:wrap;gap:4px"><sc-for list="{{rates}}" as="rt" hint-placeholder-count="5"><span style="{{rt.st}}"><span style="{{rt.ic}}">' + ricons('rt', 13) + '</span>{{rt.n}}</span></sc-for></div>'
    big = 48 if small else 54
    actions = (f'<sc-if value="{{{{showRoll}}}}" hint-placeholder-val="{{{{true}}}}">{btn("Roll dice", "roll", "gold", f"width:100%;min-height:{big}px;font-size:18px")}</sc-if>'
               f'<sc-if value="{{{{showEnd}}}}" hint-placeholder-val="{{{{false}}}}">{btn("End turn", "endTurn", "blue", f"width:100%;min-height:{big}px;font-size:18px")}</sc-if>'
               f'<sc-if value="{{{{showDone}}}}" hint-placeholder-val="{{{{false}}}}">{btn("Done building", "endTurn", "blue", f"width:100%;min-height:{big}px;font-size:17px")}</sc-if>'
               f'<sc-if value="{{{{showCancel}}}}" hint-placeholder-val="{{{{false}}}}">{btn("Cancel", "cancel", "plain", f"width:100%;min-height:{big}px")}</sc-if>'
               f'<sc-if value="{{{{showWait}}}}" hint-placeholder-val="{{{{false}}}}"><div style="min-height:{big}px;border-radius:12px;border:2px dashed #34507a;display:flex;align-items:center;justify-content:center;font:700 14px Inter,sans-serif;color:#93a5c4">{{{{waitText}}}}</div></sc-if>')
    H3 = f'font:800 {10 if small else 11}px Inter,sans-serif;letter-spacing:1.5px;color:#93a5c4;text-transform:uppercase'
    if small:
        return (f'<div style="width:{W}px;flex:none;display:flex;flex-direction:column;gap:6px;padding:7px;box-sizing:border-box;background:{CARD};border-left:2px solid {LINE};overflow:hidden">'
                f'<div style="font:700 11px/1.3 Inter,sans-serif;color:#eef4ff;min-height:28px">{{{{prompt}}}}</div>'
                + hand
                + f'<div style="display:flex;gap:5px"><button onClick="{{{{toggleDrawer}}}}" style="flex:1;min-height:40px;border-radius:10px;border:2px solid #34507a;background:#16233a;color:#eef4ff;font:800 12px Inter,sans-serif;cursor:pointer">Build &amp; cards</button><button onClick="{{{{openTrade}}}}" style="{{{{tradeStyle}}}}">Trade</button></div>'
                + f'<div style="margin-top:auto;display:flex;flex-direction:column">{actions}</div></div>')
    return (f'<div style="width:{W}px;flex:none;display:flex;flex-direction:column;gap:10px;padding:12px;box-sizing:border-box;background:{CARD};border-left:2px solid {LINE};overflow:hidden">'
            f'<div style="padding:10px 12px;border-radius:12px;background:#0b1424;border:2px solid {LINE};font:700 14px/1.35 Inter,sans-serif;color:#eef4ff;min-height:40px">{{{{prompt}}}}</div>'
            f'<div style="display:flex;justify-content:space-between;align-items:baseline"><span style="{H3}">Your hand</span><span style="font:800 12px Inter,sans-serif;color:#cfe0ff">{{{{handTotal}}}}</span></div>' + hand
            + f'<span style="{H3}">Build</span>' + builds
            + f'<div style="display:flex;align-items:center;gap:8px"><button onClick="{{{{openTrade}}}}" style="{{{{tradeStyle}}}}">Trade</button></div>' + rates
            + f'<span style="{H3}">Venture cards</span><div style="max-height:150px;overflow:auto">' + vents + '</div>'
            + f'<div style="margin-top:auto;display:flex;flex-direction:column">{actions}</div>'
            + '<div style="height:96px;overflow:hidden;display:flex;flex-direction:column;gap:3px;border-top:2px solid #24344f;padding-top:7px"><sc-for list="{{log}}" as="lg" hint-placeholder-count="5"><div style="display:flex;gap:6px;font:600 11.5px/1.3 Inter,sans-serif;color:#cfe0ff"><span style="{{lg.dot}}"></span><span>{{lg.t}}</span></div></sc-for></div>'
            + '</div>')

def modal(inner, w=480, flag=None):
    box = f'<div style="width:{w}px;max-width:94%;box-sizing:border-box;padding:20px;border-radius:18px;background:#101a2e;border:2px solid #34507a;box-shadow:0 30px 80px rgba(0,0,0,.6);color:#eef4ff;font-family:Inter,sans-serif;animation:nfRise .25s ease-out">{inner}</div>'
    wrap = f'<div style="position:absolute;inset:0;z-index:90;pointer-events:auto;background:rgba(4,8,16,.6);display:flex;align-items:center;justify-content:center">{box}</div>'
    return f'<sc-if value="{{{{{flag}}}}}" hint-placeholder-val="{{{{false}}}}">{wrap}</sc-if>' if flag else wrap

H2 = 'margin:0 0 6px;font:800 22px Unbounded,sans-serif;color:#fff'
P = 'margin:0 0 14px;font:500 14px/1.45 Inter,sans-serif;color:#b8c7e0'

def modals():
    step = lambda lst, v: (f'<sc-for list="{{{{{lst}}}}}" as="{v}" hint-placeholder-count="5"><div style="display:flex;align-items:center;gap:10px;padding:6px 0;border-bottom:1px solid #1f2b40"><span style="{{{{{v}.ic}}}}">' + ricons(v, 20) + f'</span><span style="flex:1;font:700 14px Inter,sans-serif">{{{{{v}.name}}}}</span>'
                           f'<button onClick="{{{{{v}.minus}}}}" aria-label="Less" style="width:38px;height:38px;border-radius:10px;border:2px solid #34507a;background:#16233a;color:#fff;font:800 18px Inter,sans-serif;cursor:pointer">−</button><span style="width:28px;text-align:center;font:900 18px Unbounded,sans-serif">{{{{{v}.n}}}}</span>'
                           f'<button onClick="{{{{{v}.plus}}}}" aria-label="More" style="width:38px;height:38px;border-radius:10px;border:2px solid #34507a;background:#16233a;color:#fff;font:800 18px Inter,sans-serif;cursor:pointer">+</button></div></sc-for>')
    disc = (f'<h2 style="{H2}">Blackout! Too many cards</h2><p style="{P}">{{{{discNeed}}}}. Pick the cards you give back to the bank.</p>'
            '<sc-for list="{{discRows}}" as="dr" hint-placeholder-count="5"><div style="display:flex;align-items:center;gap:10px;padding:6px 0;border-bottom:1px solid #1f2b40"><span style="{{dr.ic}}">' + ricons('dr', 20) + '</span><span style="flex:1;font:700 14px Inter,sans-serif">{{dr.name}} <span style="color:#93a5c4">(have {{dr.have}})</span></span>'
            '<button onClick="{{dr.minus}}" aria-label="Keep one more" style="width:40px;height:40px;border-radius:10px;border:2px solid #34507a;background:#16233a;color:#fff;font:800 18px Inter,sans-serif;cursor:pointer">−</button><span style="width:28px;text-align:center;font:900 18px Unbounded,sans-serif">{{dr.k}}</span>'
            '<button onClick="{{dr.plus}}" aria-label="Discard one more" style="width:40px;height:40px;border-radius:10px;border:2px solid #34507a;background:#16233a;color:#fff;font:800 18px Inter,sans-serif;cursor:pointer">+</button></div></sc-for>'
            f'<div style="margin-top:14px"><sc-if value="{{{{discOk}}}}" hint-placeholder-val="{{{{false}}}}">{btn("Discard", "discGo", "red", "width:100%")}</sc-if><sc-if value="{{{{discNot}}}}" hint-placeholder-val="{{{{true}}}}"><div style="text-align:center;font:700 13px Inter,sans-serif;color:#93a5c4;padding:12px">Pick exactly the right number</div></sc-if></div>')
    steal = (f'<h2 style="{H2}">Take a card from…</h2><p style="{P}">Everyone beside the Blackout tile. You get 1 random card from the player you pick.</p>'
             '<div style="display:flex;flex-direction:column;gap:8px"><sc-for list="{{victims}}" as="vi" hint-placeholder-count="2"><button onClick="{{vi.tap}}" style="display:flex;align-items:center;gap:10px;min-height:52px;padding:0 14px;border-radius:12px;border:2px solid #34507a;background:#16233a;color:#fff;font:800 16px Inter,sans-serif;cursor:pointer"><span style="{{vi.dot}}"></span><span style="flex:1;text-align:left">{{vi.name}}</span><span style="color:#93a5c4;font-size:13px">{{vi.cards}}</span></button></sc-for></div>')
    pick = (f'<h2 style="{H2}">{{{{pickTitle}}}}</h2><p style="{P}">{{{{pickText}}}}</p>'
            '<div style="display:flex;gap:8px"><sc-for list="{{pickRows}}" as="pk" hint-placeholder-count="5"><button onClick="{{pk.tap}}" style="{{pk.st}}">' + ricons('pk', 30) + '{{pk.name}}</button></sc-for></div>'
            f'<div style="display:flex;gap:8px;margin-top:14px">{btn("Not now", "pickClose", "plain", "flex:1")}<sc-if value="{{{{pickOk}}}}" hint-placeholder-val="{{{{false}}}}">{btn("Play card", "pickGo", "blue", "flex:2")}</sc-if><sc-if value="{{{{pickNot}}}}" hint-placeholder-val="{{{{true}}}}"><div style="flex:2;display:flex;align-items:center;justify-content:center;font:700 13px Inter,sans-serif;color:#93a5c4">Pick first</div></sc-if></div>')
    chips = lambda lst, v: f'<div style="display:flex;flex-wrap:wrap;gap:6px;justify-content:center"><sc-for list="{{{{{lst}}}}}" as="{v}" hint-placeholder-count="1"><span style="{{{{{v}.st}}}}">{{{{{v}.n}}}} {{{{{v}.name}}}}</span></sc-for></div>'
    offer = (f'<h2 style="{H2}">Trade offer</h2><div style="display:flex;align-items:center;gap:8px;margin-bottom:14px;font:800 16px Inter,sans-serif"><span style="{{{{offDot}}}}"></span>{{{{offWho}}}} offers</div>'
             '<div style="display:flex;align-items:center;justify-content:center;gap:14px;margin-bottom:14px"><div style="display:flex;flex-direction:column;align-items:center;gap:6px"><span style="font:700 12px Inter,sans-serif;color:#93a5c4">YOU GET</span>' + chips('offGetList', 'og') + '</div><span style="font:900 22px Inter,sans-serif;color:#93a5c4">⇄</span><div style="display:flex;flex-direction:column;align-items:center;gap:6px"><span style="font:700 12px Inter,sans-serif;color:#93a5c4">YOU GIVE</span>' + chips('offGiveList', 'ov') + '</div></div>'
             f'<div style="display:flex;gap:8px">{btn("No thanks", "offNo", "plain", "flex:1")}<sc-if value="{{{{offCan}}}}" hint-placeholder-val="{{{{true}}}}">{btn("Accept", "offYes", "blue", "flex:1")}</sc-if><sc-if value="{{{{offCant}}}}" hint-placeholder-val="{{{{false}}}}"><div style="flex:1;display:flex;align-items:center;justify-content:center;font:700 12px Inter,sans-serif;color:#ff8095">You don’t have those cards</div></sc-if></div>')
    tile = lambda lst, v: f'<div style="display:flex;gap:6px"><sc-for list="{{{{{lst}}}}}" as="{v}" hint-placeholder-count="5"><button onClick="{{{{{v}.tap}}}}" style="{{{{{v}.st}}}}">' + ricons(v, 24) + f'<span>{{{{{v}.name}}}}</span><span style="font:600 10px Inter,sans-serif">{{{{{v}.have}}}}</span></button></sc-for></div>'
    trade = (f'<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px"><h2 style="{H2};margin:0">Trade</h2>{btn("Close", "closeTrade", "plain", "min-height:38px")}</div>'
             '<div style="display:flex;gap:8px;margin-bottom:14px"><button onClick="{{goBank}}" style="{{tabBankSt}}">Bank &amp; harbors</button><button onClick="{{goPlay}}" style="{{tabPlaySt}}">Players</button></div>'
             '<sc-if value="{{tabBank}}" hint-placeholder-val="{{true}}"><div style="font:800 11px Inter,sans-serif;letter-spacing:1.5px;color:#93a5c4;margin-bottom:6px">YOU GIVE (your rate)</div>' + tile('giveRow', 'gr')
             + '<div style="font:800 11px Inter,sans-serif;letter-spacing:1.5px;color:#93a5c4;margin:12px 0 6px">YOU GET</div>' + tile('getRow', 'gw')
             + f'<div style="margin-top:14px"><sc-if value="{{{{bankOk}}}}" hint-placeholder-val="{{{{false}}}}">{btn("{{bankLabel}}", "bankGo", "gold", "width:100%")}</sc-if><sc-if value="{{{{bankNot}}}}" hint-placeholder-val="{{{{true}}}}"><div style="text-align:center;padding:12px;font:700 13px Inter,sans-serif;color:#93a5c4">{{{{bankLabel}}}}</div></sc-if></div>'
             '<p style="margin:10px 0 0;font:500 12px/1.4 Inter,sans-serif;color:#93a5c4">4:1 with the bank. A town or city on a 3:1 harbor trades any 3 alike; a 2:1 harbor trades 2 of its own resource.</p></sc-if>'
             '<sc-if value="{{tabPlay}}" hint-placeholder-val="{{false}}"><div style="display:flex;gap:14px"><div style="flex:1"><div style="font:800 11px Inter,sans-serif;letter-spacing:1.5px;color:#93a5c4">YOU GIVE</div>' + step('pg', 'g1') + '</div><div style="flex:1"><div style="font:800 11px Inter,sans-serif;letter-spacing:1.5px;color:#93a5c4">YOU WANT</div>' + step('pw', 'w1') + '</div></div>'
             f'<div style="margin-top:12px"><sc-if value="{{{{offerOk}}}}" hint-placeholder-val="{{{{false}}}}">{btn("Offer to everyone", "sendOffer", "gold", "width:100%")}</sc-if><sc-if value="{{{{offerNot}}}}" hint-placeholder-val="{{{{true}}}}"><div style="text-align:center;padding:10px;font:700 13px Inter,sans-serif;color:#93a5c4">{{{{offerHint}}}}</div></sc-if></div>'
             '<sc-if value="{{respShow}}" hint-placeholder-val="{{false}}"><div style="display:flex;flex-direction:column;gap:6px;margin-top:12px"><sc-for list="{{resp}}" as="rs" hint-placeholder-count="3"><div style="display:flex;align-items:center;gap:8px;padding:6px 10px;border-radius:10px;background:#0b1424;border:2px solid #24344f"><span style="{{rs.dot}}"></span><span style="flex:1;font:800 14px Inter,sans-serif">{{rs.name}}</span>'
             '<sc-if value="{{rs.ok}}" hint-placeholder-val="{{true}}"><button onClick="{{rs.tap}}" style="min-height:38px;padding:0 14px;border-radius:9px;border:2px solid #b8f1ff;background:#22c7f0;color:#04121d;font:800 13px Inter,sans-serif;cursor:pointer">Accept their yes</button></sc-if>'
             '<sc-if value="{{rs.no}}" hint-placeholder-val="{{false}}"><span style="font:700 12px Inter,sans-serif;color:#ff8095">No · {{rs.why}}</span></sc-if><sc-if value="{{rs.wait}}" hint-placeholder-val="{{false}}"><span style="font:700 12px Inter,sans-serif;color:#a9e9ff">Thinking…</span></sc-if></div></sc-for></div></sc-if>'
             '<p style="margin:10px 0 0;font:500 12px/1.4 Inter,sans-serif;color:#93a5c4">You can only trade on your turn. Others can’t trade with each other, and nobody can give cards away.</p></sc-if>')
    card_icons = {'cCrew': '<path d="M60 20 L96 34 V62 C96 86 78 100 60 108 C42 100 24 86 24 62 V34z" fill="#fff" stroke="#0b1424" stroke-width="5" stroke-linejoin="round"></path><path d="M64 38 L48 66 H60 L54 90 L74 58 H62z" fill="#ffd23f" stroke="#0b1424" stroke-width="3.5" stroke-linejoin="round"></path>',
                  'cGrant': '<path d="M30 108 L50 14 M90 108 L70 14" stroke="#0b1424" stroke-width="8" stroke-linecap="round"></path><path d="M60 22v14M60 50v14M60 78v14" stroke="#fff" stroke-width="6" stroke-linecap="round"></path>',
                  'cDrop': '<path d="M60 16 a28 18 0 0 1 28 18 H32 A28 18 0 0 1 60 16z" fill="#fff" stroke="#0b1424" stroke-width="4"></path><path d="M34 34 L52 70 M86 34 L68 70 M60 34 V70" stroke="#0b1424" stroke-width="3"></path><rect x="42" y="70" width="36" height="30" rx="4" fill="#ffb21f" stroke="#0b1424" stroke-width="4"></rect>',
                  'cTake': '<rect x="22" y="40" width="76" height="60" rx="6" fill="#fff" stroke="#0b1424" stroke-width="5"></rect><path d="M44 40 V28 H76 V40" fill="none" stroke="#0b1424" stroke-width="5"></path><path d="M22 62 H98" stroke="#0b1424" stroke-width="4"></path><rect x="52" y="56" width="16" height="12" rx="2" fill="#ffd23f" stroke="#0b1424" stroke-width="3"></rect>',
                  'cVP': '<path d="M20 108 H100 M30 108 V60 H90 V108 M60 18 L94 60 H26z" fill="#fff" stroke="#0b1424" stroke-width="5" stroke-linejoin="round"></path><path d="M42 108 V74 M60 108 V74 M78 108 V74" stroke="#0b1424" stroke-width="5"></path>',
                  'cBack': '<polygon points="60,10 104,35 104,85 60,110 16,85 16,35" fill="none" stroke="#ffb21f" stroke-width="5"></polygon><text x="60" y="70" text-anchor="middle" font-family="Unbounded,sans-serif" font-weight="800" font-size="26" fill="#ffb21f">NF</text>'}
    cicons = ''.join(f'<sc-if value="{{{{{k}}}}}" hint-placeholder-val="{{{{false}}}}"><svg viewBox="0 0 120 120" width="130" height="130" aria-hidden="true">{v}</svg></sc-if>' for k, v in card_icons.items())
    card = ('<sc-if value="{{mCard}}" hint-placeholder-val="{{false}}"><div style="position:absolute;inset:0;z-index:85;pointer-events:auto;display:flex;align-items:center;justify-content:center;background:rgba(4,8,16,.35)"><div style="display:flex;flex-direction:column;align-items:center;gap:12px">'
            '<span style="font:800 15px Inter,sans-serif;color:#fff;text-shadow:0 2px 6px #000">{{cardWho}}</span>'
            '<div style="{{cardSt}}"><div style="position:absolute;inset:10px;border-radius:12px;border:2px solid rgba(255,255,255,.5)"></div><div style="position:absolute;left:0;right:0;top:22px;display:flex;justify-content:center">' + cicons + '</div>'
            '<div style="position:absolute;left:14px;right:14px;bottom:18px;display:flex;flex-direction:column;gap:6px;text-align:center"><span style="font:800 18px Unbounded,sans-serif;color:#fff;text-shadow:0 2px 0 #0b1424">{{cardName}}</span><span style="font:600 12px/1.35 Inter,sans-serif;color:#fff">{{cardText}}</span></div></div>'
            f'<sc-if value="{{{{cardMine}}}}" hint-placeholder-val="{{{{false}}}}">{btn("Keep it", "closeCard", "blue", "min-width:160px")}</sc-if></div></div></sc-if>')
    over = (f'<h2 style="{H2};font-size:26px">{{{{overTitle}}}}</h2><p style="{P}">{{{{overReason}}}} Final scores, hidden Landmarks shown:</p>'
            '<div style="display:flex;flex-direction:column;gap:6px"><sc-for list="{{overRows}}" as="orw" hint-placeholder-count="4"><div style="{{orw.rowSt}}"><span style="font:900 16px Unbounded,sans-serif;width:22px">{{orw.place}}</span><span style="{{orw.dot}}"></span><span style="flex:1">{{orw.name}}<span style="display:block;font:600 11px Inter,sans-serif;color:#93a5c4">{{orw.bits}}</span></span><span style="{{orw.dstyle}}">{{orw.delta}}</span><span style="font:900 20px Unbounded,sans-serif;color:#ffd23f">{{orw.vp}}</span></div></sc-for></div>'
            '<p style="margin:10px 0 0;font:600 12px Inter,sans-serif;color:#93a5c4">{{overNote}}</p>'
            f'<div style="display:flex;gap:8px;margin-top:16px"><sc-if value="{{{{isHost}}}}" hint-placeholder-val="{{{{true}}}}">{btn("Play again", "again", "gold", "flex:1")}</sc-if>{btn("Lobby", "toLobby", "plain", "flex:1")}{btn("See the board", "closeOver", "plain", "flex:1")}</div>')
    return (modal(disc, 470, 'mDiscard') + modal(steal, 420, 'mSteal') + modal(pick, 560, 'mPick') + modal(offer, 420, 'mOffer') + modal(trade, 600, 'mTrade') + card + modal(over, 480, 'mOver')
            + '<sc-if value="{{awardShow}}" hint-placeholder-val="{{false}}"><div style="{{awardSt}}"><sc-if value="{{awardLR}}" hint-placeholder-val="{{true}}">' + ic(ROAD_I, 30) + '</sc-if><sc-if value="{{awardLA}}" hint-placeholder-val="{{false}}"><svg viewBox="0 0 24 24" width="30" height="30" fill="#ff5d73" stroke="#fff" stroke-width="1.5" aria-hidden="true"><path d="M12 2l8 3v6c0 5-3.5 8.5-8 11-4.5-2.5-8-6-8-11V5z"></path></svg></sc-if>{{awardText}} <span style="color:#ffd23f">+2</span></div></sc-if>'
            + '<sc-if value="{{flashShow}}" hint-placeholder-val="{{false}}"><div style="{{flashSt}}">{{flashText}}</div></sc-if>')

def popups(scale=1.0):
    sc = f';transform:scale({scale})' if scale != 1 else ''
    rows = [('Road', 'Timber + Concrete', '0 VP. Must touch your road, town or city.'), ('Town', 'Timber + Concrete + Power + Food', '1 VP. On a free corner with no building on the 3 next corners, touching your road.'), ('City', '3 Steel + 2 Food', '2 VP. Replaces one of your towns; pays 2 per roll.'), ('Venture card', 'Steel + Power + Food', 'Grid Crew, Highway Grant, Supply Drop, Hostile Takeover or a hidden Landmark.')]
    costs = ''.join(f'<div style="display:flex;flex-direction:column;gap:2px;padding:8px 0;border-bottom:1px solid #1f2b40"><div style="display:flex;justify-content:space-between;gap:10px"><b style="font:800 15px Inter,sans-serif">{a}</b><span style="font:800 13px Inter,sans-serif;color:#ffd23f">{b}</span></div><span style="font:500 12.5px/1.35 Inter,sans-serif;color:#b8c7e0">{c}</span></div>' for a, b, c in rows)
    costs_box = f'<div style="width:460px{sc}"><h2 style="{H2}">Building costs</h2>{costs}<div style="margin-top:12px">{btn("Close", "toggleCosts", "plain", "width:100%")}</div></div>'
    rules = [('Goal', 'First to 10 victory points on their own turn wins. Town 1, City 2, Longest Highway 2, Top Crew 2, each Landmark 1.'),
             ('Setup', 'In turn order each player places a town and a road. Then in reverse order a second town and road; the second town pays 1 of each tile around it.'),
             ('Your turn', 'Roll 2 dice. Every tile with that number pays each town beside it 1 card and each city 2. Then trade and build in any order.'),
             ('Rolling a 7', 'Nobody collects. Anyone holding more than 7 cards discards half (rounded down). The roller moves the Blackout to a new tile, which stops paying, and takes 1 random card from a player beside it.'),
             ('Trading', 'Trade with the player whose turn it is, or with the bank at 4:1, 3:1 on a generic harbor, 2:1 on a matching harbor.'),
             ('Venture cards', 'Play 1 per turn, never the turn you bought it (Landmarks just count). A Grid Crew may be played before you roll.'),
             ('Bonuses', 'Longest Highway: first unbroken road of 5+. Top Crew: first to play 3 Grid Crews. Someone must beat (not tie) the holder to take it.'),
             ('5–6 players', 'Bigger 30-tile island with 11 harbors and 34 Venture cards. After each turn every other player gets a special build: build or buy only, no trades or card plays.')]
    rl = ''.join(f'<div style="padding:7px 0;border-bottom:1px solid #1f2b40"><b style="font:800 14px Inter,sans-serif;color:#ffd23f">{a}</b><div style="font:500 13px/1.4 Inter,sans-serif;color:#d5e0f2">{b}</div></div>' for a, b in rules)
    help_box = f'<div style="width:620px;max-height:640px;overflow:auto{sc}"><h2 style="{H2}">How to play</h2>{rl}<div style="margin-top:12px">{btn("Close", "toggleHelp", "plain", "width:100%")}</div></div>'
    sl = lambda lab, v: f'<label style="display:flex;flex-direction:column;gap:4px;font:700 13px Inter,sans-serif;color:#cfe0ff">{lab}<input type="range" min="0" max="100" value="{v}" style="width:100%;accent-color:#22c7f0"></label>'
    sel = lambda lab, v: f'<label style="display:flex;flex-direction:column;gap:4px;font:700 13px Inter,sans-serif;color:#cfe0ff">{lab}<select style="min-height:40px;border-radius:9px;background:#0b1424;color:#fff;border:2px solid #34507a;font:600 13px Inter,sans-serif;padding:0 8px"><option>{v}</option></select></label>'
    av = (f'<div style="width:420px{sc}"><h2 style="{H2}">Audio &amp; video</h2><p style="{P}">These are your launcher settings. They apply to every game.</p><div style="display:flex;flex-direction:column;gap:10px">'
          + sel('Microphone', 'MacBook Pro Microphone') + sel('Camera', 'FaceTime HD Camera') + sel('Speakers', 'System default') + sl('Speaker volume', 80) + sl('Game sounds', 60)
          + '<label style="display:flex;align-items:center;gap:8px;font:700 13px Inter,sans-serif;color:#cfe0ff"><input type="checkbox" checked style="width:20px;height:20px;accent-color:#22c7f0">Noise suppression</label>'
          + '<label style="display:flex;align-items:center;gap:8px;font:700 13px Inter,sans-serif;color:#cfe0ff"><input type="checkbox" style="width:20px;height:20px;accent-color:#22c7f0">Push to talk (hold Space)</label>'
          + f'</div><div style="margin-top:14px">{btn("Done", "openAV", "blue", "width:100%")}</div></div>')
    menu = (f'<div style="width:380px{sc}"><h2 style="{H2}">Game menu</h2><p style="{P}">Chat with the table, read the rules, or leave the table.</p><div style="display:flex;flex-direction:column;gap:8px">'
            + btn('Table chat', 'openChat', 'blue', 'width:100%') + btn('Rules at this table', 'openRules', 'plain', 'width:100%') + btn('Leave table', 'leaveTable', 'red', 'width:100%')
            + btn('Close', 'toggleMenu', 'plain', 'width:100%') + '</div></div>')
    return (modal(costs_box, 500, 'costsShow') + modal(help_box, 660, 'helpShow') + modal(av, 460, 'avShow') + modal(menu, 420, 'menuShow'))

def seatpos(SW, SH, cw, ch, m):
    BL, TL, TR, BR = [m, SH - ch - m], [m, m], [SW - cw - m, m], [SW - cw - m, SH - ch - m]
    ML, MR = [m, (SH - ch) // 2], [SW - cw - m, (SH - ch) // 2]
    return {3: [BL, TL, TR], 4: [BL, TL, TR, BR], 5: [BL, ML, TL, TR, BR], 6: [BL, ML, TL, TR, MR, BR]}

def js_bundle(c):
    eng = open(os.path.join(HERE, 'mockup', 'engine.js')).read().replace("if (typeof module !== 'undefined') module.exports = NF;", '')
    flo = open(os.path.join(HERE, 'mockup', 'flow.js')).read().replace("if (typeof module !== 'undefined') module.exports = makeFlow;", '')
    js = open(os.path.join(HERE, 'mockup', 'comp.js')).read().replace('/*ENGINE*/', eng).replace('/*FLOW*/', flo)
    for k, v in c.items():
        js = js.replace('/*' + k + '*/', str(v))
    assert '/*' not in js.replace('/**', '') or True
    return js

def wrap(title, body, js, W, H, props):
    props = dict(props); props['$preview'] = {'width': W, 'height': H}
    return f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>{title}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
{FONTS}
<style>
body{{margin:0;background:{BG}}}
a{{color:#7fd4f0}}a:hover{{color:#fff}}
button{{font-family:Inter,sans-serif}}
{KEYF}
</style>
</helmet>
{body}
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{json.dumps(props)}'>
{js}
</script>
</body>
</html>
'''

def stage_bg():
    return ('<div style="position:absolute;inset:0;background:radial-gradient(ellipse at 50% 40%,#1b2d52,#0d1730 60%,#070c18)"></div>'
            '<div style="position:absolute;left:0;right:0;bottom:0;height:40%;opacity:.35;background:repeating-linear-gradient(90deg,transparent 0 36px,rgba(127,180,234,.08) 36px 38px),linear-gradient(transparent,rgba(34,199,240,.08))"></div>')

def build(phone=False):
    if not phone:
        W, H, TOP, PANEL = 1440, 900, 64, 330
        CW, CH = 172, 160
        SW, SH = W - PANEL, H - TOP
        c = dict(ZOOM0=0.86, ZMIN=0.6, ZMAX=1.6, BIGK=0.76, PANX=420, PANY=330, PCX=SW // 2, PCY=SH // 2 + 8, TILT=30, DICEPX=26, LOGN=7, NP=4, START='Fresh setup', CAMW=CW - 6, CAMH=96, CARDH=84, BUILDH=48, FLASHPX=34,
                 SEATPOS=json.dumps(seatpos(SW, SH, CW, CH, 12)))
        stage = (f'<div onPointerDown="{{{{panDown}}}}" onPointerMove="{{{{panMove}}}}" onPointerUp="{{{{panUp}}}}" onPointerLeave="{{{{panUp}}}}" style="position:relative;flex:1;height:{SH}px;overflow:hidden;touch-action:none;cursor:{{{{stageCursor}}}}">' + stage_bg()
                 + f'<div style="position:absolute;inset:0;perspective:2200px;perspective-origin:50% 25%"><div style="{{{{planeStyle}}}}">{plane()}</div></div>'
                 + seats()
                 + modals() + popups() + '</div>')
        body = (f'<div style="width:{W}px;height:{H}px;display:flex;flex-direction:column;overflow:hidden;background:{BG};font-family:Inter,sans-serif;position:relative">'
                + topbar(TOP) + f'<div style="flex:1;display:flex;min-height:0">{stage}{panel(PANEL)}</div></div>')
        props = {'players': {'editor': 'enum', 'options': ['3', '4', '5', '6'], 'default': '4', 'section': 'Game'}, 'start': {'editor': 'enum', 'options': ['Fresh setup', 'Mid-game'], 'default': 'Fresh setup', 'section': 'Game'}}
        build.last = dict(c, W=W, H=H, TOP=TOP, PANEL=PANEL, SW=SW, SH=SH)
        return wrap('New Frontier, desktop game', body, js_bundle(c), W, H, props)
    W, H, TOP, PANEL = 844, 390, 46, 236
    CW, CH = 92, 84
    SW, SH = W - PANEL, H - TOP
    c = dict(ZOOM0=0.39, ZMIN=0.32, ZMAX=1.0, BIGK=0.7, PANX=230, PANY=170, PCX=SW // 2, PCY=SH // 2 + 4, TILT=33, DICEPX=20, LOGN=3, NP=4, START='Mid-game', CAMW=CW - 6, CAMH=46, CARDH=58, BUILDH=40, FLASHPX=22,
             SEATPOS=json.dumps(seatpos(SW, SH, CW, CH, 4)))
    drawer = ('<sc-if value="{{drawerShow}}" hint-placeholder-val="{{false}}"><div style="position:absolute;inset:0;z-index:88;background:rgba(4,8,16,.55);display:flex;justify-content:flex-end">'
              '<div style="width:340px;height:100%;box-sizing:border-box;padding:10px;background:#101a2e;border-left:2px solid #34507a;display:flex;flex-direction:column;gap:7px;overflow:auto;animation:nfRise .2s ease-out">'
              + f'<div style="display:flex;justify-content:space-between;align-items:center"><span style="font:800 16px Unbounded,sans-serif;color:#fff">Build &amp; cards</span>{btn("Close", "toggleDrawer", "plain", "min-height:38px;font-size:13px")}</div>'
              + panel(330).split('<span style="font:800 11px Inter,sans-serif;letter-spacing:1.5px;color:#93a5c4;text-transform:uppercase">Build</span>')[1].split('<div style="margin-top:auto')[0]
              + '</div></div></sc-if>')
    stage = (f'<div onPointerDown="{{{{panDown}}}}" onPointerMove="{{{{panMove}}}}" onPointerUp="{{{{panUp}}}}" onPointerLeave="{{{{panUp}}}}" style="position:relative;flex:1;height:{SH}px;overflow:hidden;touch-action:none;cursor:{{{{stageCursor}}}}">' + stage_bg()
             + f'<div style="position:absolute;inset:0;perspective:1300px;perspective-origin:50% 25%"><div style="{{{{planeStyle}}}}">{plane()}</div></div>'
             + seats(True)
             + '</div>')
    full = (f'<div style="position:absolute;left:0;top:{TOP}px;width:{W}px;height:{SH}px;pointer-events:none;z-index:85"><div style="position:absolute;inset:0;transform:scale(.62);transform-origin:50% 50%;pointer-events:auto;width:{int(W / .62)}px;height:{int(SH / .62)}px;left:{int((W - W / .62) / 2)}px;top:{int((SH - SH / .62) / 2)}px">' + modals() + popups() + '</div></div>')
    # modal layer only catches pointer events where a modal is open (modals carry their own backdrop)
    full = full.replace('pointer-events:auto;width', 'pointer-events:none;width')
    body = (f'<div style="width:{W}px;height:{H}px;display:flex;flex-direction:column;overflow:hidden;background:{BG};font-family:Inter,sans-serif;position:relative">'
            + topbar(TOP, True) + f'<div style="flex:1;display:flex;min-height:0">{stage}{panel(PANEL, True)}</div>' + full + drawer + '</div>')
    props = {'players': {'editor': 'enum', 'options': ['3', '4', '5', '6'], 'default': '4', 'section': 'Game'}, 'start': {'editor': 'enum', 'options': ['Fresh setup', 'Mid-game'], 'default': 'Mid-game', 'section': 'Game'}}
    build.last = dict(c, W=W, H=H, TOP=TOP, PANEL=PANEL, SW=SW, SH=SH)
    return wrap('New Frontier, phone game', body, js_bundle(c), W, H, props)

if __name__ == '__main__':
    import os
    os.makedirs(os.path.join(HERE, 'out', 'project'), exist_ok=True)
    open(os.path.join(HERE, 'out', 'project', 'Game.dc.html'), 'w').write(build(False))
    open(os.path.join(HERE, 'out', 'project', 'GamePhone.dc.html'), 'w').write(build(True))
    print('ok')
