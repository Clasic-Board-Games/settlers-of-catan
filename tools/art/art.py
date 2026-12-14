# SVG art for New Frontier (terrain tops, upright props, pieces, icons, faces)
import random, math

INK = '#0b1424'

def _r(seed):
    return random.Random(seed)

# ---------- resource icons (viewBox 24) ----------
ICON = {
 'timber': '<path d="M4 15h16M5 19h14" stroke-width="2.2"></path><circle cx="6" cy="17" r="2.2" fill="#c98f4a"></circle><circle cx="11" cy="17" r="2.2" fill="#c98f4a"></circle><circle cx="16" cy="17" r="2.2" fill="#c98f4a"></circle><path d="M12 3l5 7h-3l3 4H7l3-4H7z" fill="#2f8a47"></path>',
 'concrete': '<path d="M3 20h18M4 20v-5h7v5M13 20v-5h7v5M8 15v-5h8v5" fill="#d8d2c6"></path><path d="M4 15h16" ></path>',
 'power': '<path d="M13 2L5 14h6l-2 8 9-13h-6z" fill="#fff3a6"></path>',
 'food': '<path d="M12 21V8" stroke-width="2.2"></path><path d="M12 8c-3-1-4-4-3-6 3 1 4 3 3 6zM12 8c3-1 4-4 3-6-3 1-4 3-3 6zM12 13c-3-1-5-3-4-6 3 1 4 3 4 6zM12 13c3-1 5-3 4-6-3 1-4 3-4 6zM12 18c-3-1-5-3-4-6 3 1 4 3 4 6zM12 18c3-1 5-3 4-6-3 1-4 3-4 6z" fill="#ffe08a"></path>',
 'steel': '<path d="M4 5h16v3h-6v8h6v3H4v-3h6V8H4z" fill="#dfe8f2"></path>',
 'any': '<path d="M7 8a5 5 0 1 1 7 4.6c-1.3.6-2 1.4-2 2.9V17" stroke-width="2.6"></path><circle cx="12" cy="21" r="1.4" fill="#0b1424"></circle>',
}
def icon(r, size=20):
    return (f'<svg viewBox="0 0 24 24" width="{size}" height="{size}" fill="none" stroke="{INK}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{ICON[r]}</svg>')

def ricons(prefix, size=20):
    """five sc-if branches keyed by rT/rC/rP/rF/rS (and rA for 3:1 'any') on loop var prefix"""
    keys = [('rT', 'timber'), ('rC', 'concrete'), ('rP', 'power'), ('rF', 'food'), ('rS', 'steel'), ('rA', 'any')]
    return ''.join(f'<sc-if value="{{{{{prefix}.{k}}}}}" hint-placeholder-val="{{{{false}}}}">{icon(r, size)}</sc-if>' for k, r in keys)

# ---------- terrain tops (viewBox 168 x 196) ----------
def terrain(t):
    R = _r(hash(t) & 0xffff); W, H = 168, 196; out = []
    if t == 'timber':
        out.append(f'<rect width="{W}" height="{H}" fill="#2a7240"></rect>')
        for i in range(46):
            x, y, r = R.uniform(8, W - 8), R.uniform(8, H - 8), R.uniform(8, 14)
            c = R.choice(['#3c9a55', '#338a4b', '#46a862', '#2d7d45'])
            out.append(f'<circle cx="{x:.0f}" cy="{y:.0f}" r="{r:.0f}" fill="{c}" stroke="#1d5530" stroke-width="2"></circle>')
        out.append('<path d="M20 150 L70 120" stroke="#9c7a4a" stroke-width="7" stroke-linecap="round"></path>')
    elif t == 'concrete':
        out.append(f'<rect width="{W}" height="{H}" fill="#b8a98f"></rect>')
        for k, c in enumerate(['#a6977c', '#c4b69c', '#9a8b71', '#cfc2a9', '#8f8167']):
            s = 1 - k * 0.17
            pts = ' '.join(f'{84 + 70 * s * math.cos(math.radians(a * 60 + 30 + k * 7)):.0f},{108 + 70 * s * math.sin(math.radians(a * 60 + 30 + k * 7)):.0f}' for a in range(6))
            out.append(f'<polygon points="{pts}" fill="{c}" stroke="#7a6c54" stroke-width="2"></polygon>')
        for i in range(9):
            x, y = R.uniform(20, 140), R.uniform(20, 70)
            out.append(f'<rect x="{x:.0f}" y="{y:.0f}" width="12" height="9" fill="#e3ded4" stroke="#6b604c" stroke-width="1.5"></rect>')
    elif t == 'power':
        out.append(f'<rect width="{W}" height="{H}" fill="#78aa45"></rect>')
        for row in range(7):
            y = 22 + row * 24
            for col in range(5):
                x = 10 + col * 31 + (row % 2) * 6
                out.append(f'<g transform="translate({x} {y}) skewX(-12)"><rect width="26" height="15" rx="2" fill="#1d4f8c" stroke="#0b1d36" stroke-width="2"></rect><path d="M9 0v15M17 0v15M0 7.5h26" stroke="#7fb4ea" stroke-width="1"></path></g>')
    elif t == 'food':
        cols = ['#e9c957', '#a9c74a', '#d69a3a', '#f0d978', '#8fbf4a']
        for i in range(8):
            out.append(f'<polygon points="{-40 + i * 34},0 {-6 + i * 34},0 {74 + i * 34},{H} {40 + i * 34},{H}" fill="{cols[i % 5]}"></polygon>')
        for i in range(8):
            out.append(f'<path d="M{-40 + i * 34} 0 L{40 + i * 34} {H}" stroke="#8a6a2a" stroke-opacity=".35" stroke-width="2"></path>')
        out.append(f'<path d="M0 120 L{W} 96" stroke="#5b5650" stroke-width="7"></path>')
    elif t == 'steel':
        out.append(f'<rect width="{W}" height="{H}" fill="#57606f"></rect>')
        for i in range(16):
            cx, cy = R.uniform(0, W), R.uniform(0, H)
            pts = ' '.join(f'{cx + R.uniform(14, 30) * math.cos(a):.0f},{cy + R.uniform(14, 30) * math.sin(a):.0f}' for a in [0, 1.3, 2.4, 3.6, 4.9])
            out.append(f'<polygon points="{pts}" fill="{R.choice(["#6c7686", "#4a5260", "#7d8798", "#5f6878"])}" stroke="#363d49" stroke-width="2"></polygon>')
        out.append('<path d="M20 60 Q60 80 90 70 T150 110" fill="none" stroke="#d9823a" stroke-width="4"></path><path d="M30 140 Q80 130 140 160" fill="none" stroke="#d9823a" stroke-width="3"></path>')
    else:
        out.append(f'<rect width="{W}" height="{H}" fill="#d9b985"></rect><ellipse cx="88" cy="120" rx="52" ry="30" fill="#ead6ae" stroke="#c4a06a" stroke-width="2"></ellipse>')
        for i in range(10):
            x, y = R.uniform(10, 150), R.uniform(20, 180)
            out.append(f'<path d="M{x:.0f} {y:.0f} l{R.uniform(-14, 14):.0f} {R.uniform(6, 14):.0f} l{R.uniform(-10, 10):.0f} {R.uniform(6, 14):.0f}" stroke="#b08a52" stroke-width="2" fill="none"></path>')
    return f'<svg viewBox="0 0 {W} {H}" width="100%" height="100%" preserveAspectRatio="none" aria-hidden="true" style="display:block">{"".join(out)}</svg>'

# ---------- upright props (viewBox 92 x 86) ----------
def prop(t):
    o = []
    S = f'stroke="{INK}" stroke-width="2.2" stroke-linejoin="round"'
    if t == 'timber':
        for x, h, c in [(20, 54, '#2f8a47'), (48, 70, '#278040'), (72, 50, '#36994f')]:
            o.append(f'<rect x="{x - 3}" y="{86 - 12}" width="6" height="12" fill="#7a5530" {S}></rect>')
            for k in range(3):
                w = 20 - k * 5; y0 = 86 - 10 - k * (h / 4)
                o.append(f'<polygon points="{x - w},{y0:.0f} {x + w},{y0:.0f} {x},{y0 - h / 2.4:.0f}" fill="{c}" {S}></polygon>')
    elif t == 'concrete':
        o.append(f'<path d="M8 86 L40 60 L50 66 L18 86z" fill="#e8e3d8" {S}></path>')
        o.append(f'<rect x="54" y="26" width="22" height="58" rx="3" fill="#dcd6ca" {S}></rect><polygon points="54,84 76,84 70,92 60,92" fill="#9a9384" {S}></polygon>')
        o.append(f'<path d="M54 26 L65 12 L76 26z" fill="#c9c2b2" {S}></path><rect x="58" y="40" width="14" height="5" fill="#ffb21f"></rect>')
        o.append(f'<path d="M14 62 L48 30" stroke="{INK}" stroke-width="5"></path><path d="M14 62 L48 30" stroke="#ffb21f" stroke-width="2.5"></path>')
    elif t == 'power':
        o.append(f'<path d="M44 86 L47 34 L50 86z" fill="#f2f6fb" {S}></path>')
        o.append(f'<g style="transform-origin:47px 32px;animation:nfSpin 3.5s linear infinite"><path d="M47 32 L44 4 L50 6z M47 32 L72 44 L68 48z M47 32 L24 48 L22 42z" fill="#ffffff" {S}></path></g>')
        o.append(f'<circle cx="47" cy="32" r="4" fill="#ffd23f" {S}></circle>')
        o.append(f'<g transform="translate(6 66) skewX(-14)"><rect width="30" height="16" rx="2" fill="#1d4f8c" {S}></rect><path d="M10 0v16M20 0v16" stroke="#7fb4ea" stroke-width="1.4"></path></g>')
    elif t == 'food':
        o.append(f'<rect x="56" y="22" width="22" height="62" fill="#d9e2ea" {S}></rect><path d="M56 22 Q67 6 78 22z" fill="#b9c4cf" {S}></path><path d="M56 40h22M56 58h22" stroke="{INK}" stroke-width="1.5"></path>')
        o.append(f'<path d="M6 86 V64 Q28 40 50 64 V86z" fill="#bfe6ff" fill-opacity=".85" {S}></path><path d="M17 86V56M28 86V50M39 86V56" stroke="#5aa0c8" stroke-width="1.6"></path>')
    elif t == 'steel':
        o.append(f'<polygon points="0,86 26,30 52,86" fill="#7d8798" {S}></polygon><polygon points="18,48 26,30 34,48 26,44" fill="#e8eef5"></polygon>')
        o.append(f'<path d="M50 86 L64 20 L78 86 M55 62 H73 M58 46 H70" fill="none" stroke="{INK}" stroke-width="4"></path><path d="M50 86 L64 20 L78 86" fill="none" stroke="#d9823a" stroke-width="2"></path>')
        o.append(f'<g style="transform-origin:64px 20px;animation:nfSpin 2.6s linear infinite"><circle cx="64" cy="20" r="10" fill="none" {S}></circle><path d="M54 20h20M64 10v20" stroke="{INK}" stroke-width="2"></path></g>')
    else:
        o.append(f'<path d="M30 86 L38 30 L46 86 M33 60 H43 M30 40 L52 34" fill="none" stroke="#5b4a35" stroke-width="3.2"></path><path d="M52 34 L58 44" stroke="#5b4a35" stroke-width="2"></path>')
        o.append(f'<path d="M70 86 V56 Q70 50 75 50 Q80 50 80 56 V86z M70 70 H64 V62" fill="#5e9a4a" {S}></path>')
    return f'<svg viewBox="0 0 92 92" width="100%" height="100%" aria-hidden="true" style="display:block;overflow:visible">{"".join(o)}</svg>'

def blackout():
    return ('<svg viewBox="0 0 110 150" width="110" height="150" aria-hidden="true" style="display:block;overflow:visible">'
            '<ellipse cx="55" cy="146" rx="40" ry="8" fill="#000" opacity=".45"></ellipse>'
            '<g style="animation:nfHover 2.4s ease-in-out infinite">'
            '<path d="M40 70 L30 100 L44 100 L36 128 L62 92 L48 92 L58 70z" fill="#ffe14d" stroke="#0b1424" stroke-width="2.5" stroke-linejoin="round" style="animation:nfFlicker 1.3s steps(2) infinite"></path>'
            '<path d="M22 74 l-4 12 M80 74 l-4 12 M66 78 l-4 12" stroke="#7fb4ea" stroke-width="3" stroke-linecap="round"></path>'
            '<g stroke="#0b1424" stroke-width="3" fill="#2b3446"><circle cx="34" cy="48" r="20"></circle><circle cx="58" cy="36" r="24"></circle><circle cx="80" cy="50" r="17"></circle><rect x="20" y="48" width="74" height="22" rx="11"></rect></g>'
            '<path d="M38 36 q20 -14 40 0" fill="none" stroke="#56627a" stroke-width="4" stroke-linecap="round"></path>'
            '<rect x="23" y="4" width="64" height="16" rx="5" fill="#ff3b5c" stroke="#0b1424" stroke-width="2.5"></rect><text x="55" y="16" text-anchor="middle" font-family="Inter,sans-serif" font-weight="900" font-size="10" fill="#fff" letter-spacing="1">BLACKOUT</text>'
            '</g></svg>')

def town_svg(fill='{{pc.c}}'):
    return (f'<svg viewBox="0 0 56 56" width="100%" height="100%" aria-hidden="true" style="display:block;overflow:visible">'
            f'<rect x="3" y="26" width="26" height="28" fill="{fill}" stroke="{INK}" stroke-width="3"></rect><rect x="1" y="21" width="30" height="7" fill="{INK}"></rect>'
            f'<rect x="8" y="33" width="7" height="7" fill="#fff6c4" stroke="{INK}" stroke-width="1.5"></rect><rect x="18" y="33" width="7" height="13" fill="#fff6c4" stroke="{INK}" stroke-width="1.5"></rect>'
            f'<rect x="27" y="12" width="26" height="42" fill="{fill}" stroke="{INK}" stroke-width="3"></rect><path d="M25 12 L40 2 L55 12z" fill="{INK}"></path>'
            f'<rect x="32" y="19" width="16" height="9" fill="#fff6c4" stroke="{INK}" stroke-width="1.5"></rect><rect x="32" y="33" width="16" height="9" fill="#bfe6ff" stroke="{INK}" stroke-width="1.5"></rect><rect x="36" y="45" width="7" height="9" fill="{INK}"></rect>'
            f'<rect x="3" y="26" width="26" height="28" fill="#000" opacity=".12"></rect></svg>')

def city_svg(fill='{{pc.c}}'):
    w = '#fff6c4'
    wins = ''.join(f'<rect x="{x}" y="{y}" width="5" height="4" fill="{w}"></rect>' for x in (27, 35) for y in range(10, 70, 9))
    return (f'<svg viewBox="0 0 66 90" width="100%" height="100%" aria-hidden="true" style="display:block;overflow:visible">'
            f'<rect x="2" y="40" width="20" height="48" fill="{fill}" stroke="{INK}" stroke-width="3"></rect><rect x="2" y="40" width="20" height="48" fill="#000" opacity=".18"></rect>'
            f'<path d="M7 46v38M12 46v38M17 46v38" stroke="{INK}" stroke-opacity=".5" stroke-width="1.4"></path>'
            f'<rect x="22" y="4" width="22" height="84" fill="{fill}" stroke="{INK}" stroke-width="3"></rect><path d="M33 4 V-6" stroke="{INK}" stroke-width="3"></path><circle cx="33" cy="-7" r="2.5" fill="#ff3b5c" style="animation:nfFlicker 1.6s steps(2) infinite"></circle>{wins}'
            f'<rect x="44" y="24" width="20" height="64" fill="{fill}" stroke="{INK}" stroke-width="3"></rect><rect x="44" y="24" width="20" height="64" fill="#fff" opacity=".18"></rect><path d="M44 36h20M44 50h20M44 64h20M44 78h20" stroke="{INK}" stroke-opacity=".55" stroke-width="1.5"></path>'
            f'</svg>')

def face_svg(p='ps'):
    return (f'<svg viewBox="0 0 100 60" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" aria-hidden="true" style="display:block">'
            f'<rect width="100" height="60" fill="{{{{{p}.bg}}}}"></rect>'
            f'<circle cx="84" cy="12" r="16" fill="{{{{{p}.lamp}}}}" opacity=".35"></circle><path d="M80 30 l4 -16 l4 16z" fill="{{{{{p}.lamp}}}}" opacity=".9"></path><rect x="83" y="30" width="2" height="30" fill="#111"></rect>'
            f'<rect x="4" y="10" width="22" height="3" fill="#000" opacity=".3"></rect><rect x="6" y="3" width="4" height="7" fill="#e07a5f" opacity=".8"></rect><rect x="12" y="5" width="3" height="5" fill="#81b29a" opacity=".8"></rect><rect x="17" y="2" width="5" height="8" fill="#f2cc8f" opacity=".8"></rect>'
            f'<g style="{{{{{p}.bob}}}}"><path d="M20 60 Q22 44 50 42 Q78 44 80 60z" fill="{{{{{p}.shirt}}}}"></path>'
            f'<ellipse cx="50" cy="28" rx="12.5" ry="15" fill="{{{{{p}.skin}}}}"></ellipse>'
            f'<path d="M37 26 Q37 10 50 10 Q63 10 63 26 Q58 17 50 17 Q42 17 37 26z" fill="{{{{{p}.hair}}}}"></path>'
            f'<circle cx="45.5" cy="29" r="1.6" fill="#1a1a1a"></circle><circle cx="54.5" cy="29" r="1.6" fill="#1a1a1a"></circle><path d="M46 36 Q50 39 54 36" fill="none" stroke="#1a1a1a" stroke-width="1.6" stroke-linecap="round"></path></g>'
            f'</svg>')

MIC_I = '<svg viewBox="0 0 24 24" width="{s}" height="{s}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5 11a7 7 0 0 0 14 0M12 18v3"></path></svg>'
MIC_X = '<svg viewBox="0 0 24 24" width="{s}" height="{s}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 9v3a3 3 0 0 0 5.1 2.1M15 9.3V6a3 3 0 0 0-5.7-1.3M5 11a7 7 0 0 0 11.3 5.5M19 11a7 7 0 0 1-.6 2.8M12 18v3M3 3l18 18"></path></svg>'
CAM_I = '<svg viewBox="0 0 24 24" width="{s}" height="{s}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7h12v10H3zM15 10l6-3v10l-6-3"></path></svg>'
CAM_X = '<svg viewBox="0 0 24 24" width="{s}" height="{s}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7h3M10 7h5v5M15 15v2H3V7M15 10l6-3v10l-6-3M3 3l18 18"></path></svg>'
GEAR = '<svg viewBox="0 0 24 24" width="{s}" height="{s}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"></circle><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"></path></svg>'
HELP = '<svg viewBox="0 0 24 24" width="{s}" height="{s}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M9.5 9a2.6 2.6 0 0 1 5 1c0 2-2.5 2-2.5 4M12 17.5v.5"></path></svg>'
MENU = '<svg viewBox="0 0 24 24" width="{s}" height="{s}" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"></path></svg>'
ROAD_I = '<svg viewBox="0 0 24 24" width="{s}" height="{s}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 21L10 3M18 21L14 3M12 6v2M12 11v2M12 16v2"></path></svg>'
def ic(t, s): return t.replace('{s}', str(s))

# ---------- the logo (skyline on a horizon hex) ----------
def logo(uid='lg', size=200, ring=True):
    u = uid
    hexp = '100,4 188,52 188,148 100,196 12,148 12,52'
    inner = '100,20 174,61 174,139 100,180 26,139 26,61'
    bldg = ''
    xs = [(30, 100, 16), (46, 86, 15), (61, 70, 17), (86, 36, 28), (114, 62, 16), (130, 80, 15), (145, 94, 14), (159, 104, 14)]
    for x, top, w in xs:
        bldg += f'<rect x="{x}" y="{top}" width="{w}" height="{120 - top}" fill="url(#{u}b)" stroke="#0b1424" stroke-width="2.5"></rect>'
        for yy in range(top + 6, 116, 8):
            bldg += f'<rect x="{x + 3}" y="{yy}" width="{w - 6}" height="2.6" fill="#ffd98a" opacity=".8"></rect>'
    spire = '<path d="M100 36 V14" stroke="#0b1424" stroke-width="4"></path><path d="M100 36 V14" stroke="#ffd23f" stroke-width="1.6"></path><circle cx="100" cy="12" r="3.4" fill="#ff3b5c" stroke="#0b1424" stroke-width="1.5"></circle><path d="M86 36 L100 24 L114 36z" fill="#2e4b7a" stroke="#0b1424" stroke-width="2.5"></path>'
    crane = ('<path d="M160 104 V44 M160 48 H182 M160 48 L136 56 M160 48 L178 60 M178 48 V68" stroke="#0b1424" stroke-width="5" fill="none" stroke-linecap="round"></path>'
             '<path d="M160 104 V44 M160 48 H182 M160 48 L136 56" stroke="#ffb21f" stroke-width="2.4" fill="none" stroke-linecap="round"></path><rect x="173" y="66" width="10" height="8" fill="#ffb21f" stroke="#0b1424" stroke-width="2"></rect>')
    rays = ''.join(f'<path d="M100 92 L{100 + 120 * math.cos(math.radians(a)):.0f} {92 + 120 * math.sin(math.radians(a)):.0f}" stroke="#ffe7a3" stroke-width="5" opacity=".18"></path>' for a in range(190, 360, 14))
    road = ('<path d="M84 200 L97 120 H103 L116 200z" fill="#1b2433" stroke="#0b1424" stroke-width="2"></path>'
            '<path d="M100 196 V182 M100 172 V160 M100 151 V142 M100 136 V130 M100 126 V122" stroke="#ffd23f" stroke-width="2.6"></path>')
    return (f'<svg viewBox="0 0 200 200" width="{size}" height="{size}" role="img" aria-label="New Frontier logo" style="display:block;overflow:visible">'
            f'<defs><linearGradient id="{u}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1a1d5e"></stop><stop offset=".45" stop-color="#b8456a"></stop><stop offset=".62" stop-color="#ff8a4c"></stop><stop offset=".72" stop-color="#ffd166"></stop></linearGradient>'
            f'<linearGradient id="{u}b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#34558a"></stop><stop offset="1" stop-color="#0f1a33"></stop></linearGradient>'
            f'<linearGradient id="{u}w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1a8fb0"></stop><stop offset="1" stop-color="#062033"></stop></linearGradient>'
            f'<linearGradient id="{u}r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe9a8"></stop><stop offset=".45" stop-color="#ffb21f"></stop><stop offset="1" stop-color="#b85a06"></stop></linearGradient>'
            f'<clipPath id="{u}c"><polygon points="{inner}"></polygon></clipPath></defs>'
            + (f'<polygon points="{hexp}" fill="url(#{u}r)" stroke="#0b1424" stroke-width="7" stroke-linejoin="round"></polygon><polygon points="100,12 181,56 181,144 100,188 19,144 19,56" fill="none" stroke="#fff3c4" stroke-width="1.5" opacity=".7"></polygon>' if ring else '')
            + f'<g clip-path="url(#{u}c)"><rect width="200" height="200" fill="url(#{u}s)"></rect>{rays}<circle cx="100" cy="94" r="40" fill="#ffe08a"></circle><circle cx="100" cy="94" r="40" fill="none" stroke="#fff3c4" stroke-width="3" opacity=".6"></circle>'
            f'{bldg}{spire}{crane}'
            f'<path d="M0 120 H200 V200 H0z" fill="url(#{u}w)"></path><path d="M0 120 H200" stroke="#0b1424" stroke-width="3"></path>'
            f'<path d="M76 128 h48 M82 136 h36 M88 144 h24" stroke="#ffe08a" stroke-width="3" stroke-linecap="round" opacity=".75"></path>'
            f'<path d="M20 134 h30 M150 132 h30 M30 156 h26 M146 154 h28" stroke="#7fd4f0" stroke-width="2.5" stroke-linecap="round" opacity=".7"></path>{road}</g>'
            f'<polygon points="{inner}" fill="none" stroke="#0b1424" stroke-width="5" stroke-linejoin="round"></polygon>'
            f'</svg>')

def wordmark(size=60, color='#ffffff', sub=True):
    return (f'<div style="display:flex;flex-direction:column;line-height:.9">'
            f'<span style="font:800 {size * 0.42:.0f}px/1 Unbounded,sans-serif;letter-spacing:{size * 0.16:.0f}px;color:#ffb21f;text-shadow:0 2px 0 #0b1424">NEW</span>'
            f'<span style="font:800 {size}px/1 Unbounded,sans-serif;letter-spacing:{size * 0.02:.1f}px;color:{color};text-shadow:0 {size * 0.06:.0f}px 0 #0b1424,0 0 {size * 0.4:.0f}px rgba(255,120,60,.45)">FRONTIER</span>'
            + (f'<span style="margin-top:{size * 0.14:.0f}px;font:700 {size * 0.2:.0f}px Inter,sans-serif;letter-spacing:{size * 0.08:.0f}px;color:#a9e9ff;text-transform:uppercase">Settle · Build · Trade · Rise</span>' if sub else '')
            + '</div>')
