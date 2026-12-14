import os, subprocess, sys, math, random
import os
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from art import terrain, prop, town_svg, city_svg, logo, wordmark
from PIL import Image

CSS = open(os.path.join(HERE, 'fonts', 'fonts.css')).read()
S, SQ3 = 100, math.sqrt(3)
TILT = 50

def island(seed=4):
    R = random.Random(seed)
    types = ['timber'] * 4 + ['concrete'] * 3 + ['power'] * 4 + ['food'] * 4 + ['steel'] * 3 + ['desert']
    R.shuffle(types)
    rows = [3, 4, 5, 4, 3]; hexes = []
    for ri, n in enumerate(rows):
        for c in range(n):
            hexes.append(((c - (n - 1) / 2) * S * SQ3, (ri - 2) * 1.5 * S))
    nums = [5, 2, 6, 3, 8, 10, 9, 12, 11, 4, 8, 10, 9, 4, 5, 6, 3, 11]
    out = []; k = 0
    B = f'transform-origin:50% 100%;transform:rotateX(-{TILT}deg)'
    ox, oy = 700, 650
    out.append(f'<div style="position:absolute;left:{ox - 540}px;top:{oy - 545}px;width:1080px;height:1090px;clip-path:polygon(25% 0,75% 0,100% 50%,75% 100%,25% 100%,0 50%);background:radial-gradient(ellipse at 50% 45%,#1a8fb0,#0d5f86 55%,#08385a)"></div>')
    for (x, y), t in zip(hexes, types):
        X, Y = ox + x, oy + y
        out.append(f'<div style="position:absolute;left:{X - 86}px;top:{Y - 96}px;width:172px;height:200px;clip-path:polygon(50% 0,100% 25%,100% 75%,50% 100%,0 75%,0 25%);background:#1b2433"></div>')
        out.append(f'<div style="position:absolute;left:{X - 84}px;top:{Y - 98}px;width:168px;height:196px;clip-path:polygon(50% 0,100% 25%,100% 75%,50% 100%,0 75%,0 25%)">{terrain(t)}</div>')
        if t != 'desert':
            n = nums[k]; k += 1
            col = '#e5243f' if n in (6, 8) else '#0b1424'
            out.append(f'<div style="position:absolute;left:{X - 30}px;top:{Y - 2}px;width:60px;height:60px;border-radius:50%;background:#f6efdf;border:3px solid #0b1424;box-shadow:0 5px 0 #0b1424;display:flex;align-items:center;justify-content:center;font:900 26px Inter;color:{col}">{n}</div>')
        out.append(f'<div style="position:absolute;left:{X}px;top:{Y - 34}px;width:0;height:0;transform-style:preserve-3d"><div style="position:absolute;left:-46px;top:-84px;width:92px;height:86px;{B}">{prop(t)}</div></div>')
    # a few pieces
    cols = ['#22c7f0', '#ff4f9a', '#9ee03a', '#ffb21f']
    spots = [(-86.6, -200, 0, 'city'), (86.6, -50, 1, 'town'), (0, 100, 2, 'city'), (-173, 50, 3, 'town'), (173, 200, 0, 'town'), (260, -100, 2, 'town'), (-260, -100, 1, 'city')]
    for x, y, pi, kind in spots:
        X, Y = ox + x, oy + y; c = cols[pi]
        svg = (city_svg(c) if kind == 'city' else town_svg(c))
        w, h = (100, 136) if kind == 'city' else (84, 84)
        out.append(f'<div style="position:absolute;left:{X}px;top:{Y}px;width:0;height:0;transform-style:preserve-3d"><div style="position:absolute;left:-{w // 2}px;top:-{h - 4}px;width:{w}px;height:{h}px;filter:drop-shadow(0 0 3px #fff);{B}">{svg}</div></div>')
    return ''.join(out)

def scene(w, h, cx, cy, zoom):
    stars = ''.join(f'<circle cx="{random.Random(i).uniform(0, w):.0f}" cy="{random.Random(i + 99).uniform(0, h * .45):.0f}" r="{random.Random(i + 7).uniform(.6, 1.8):.1f}" fill="#fff" opacity="{random.Random(i + 3).uniform(.3, .9):.2f}"></circle>' for i in range(120))
    R = random.Random(9); sky = ''
    x = 0
    while x < w:
        bw = R.uniform(w * .02, w * .045); bh = R.uniform(h * .06, h * .26)
        sky += f'<rect x="{x:.0f}" y="{h * .62 - bh:.0f}" width="{bw:.0f}" height="{bh + 4:.0f}" fill="#141f3d"></rect>'
        for yy in range(int(h * .62 - bh) + 8, int(h * .62) - 4, 14):
            if R.random() < .5: sky += f'<rect x="{x + 4:.0f}" y="{yy}" width="{bw - 8:.0f}" height="3" fill="#ffcf73" opacity=".35"></rect>'
        x += bw + R.uniform(2, w * .01)
    return (f'<div style="position:absolute;inset:0;background:linear-gradient(#0c1433 0%,#2a2463 34%,#b8456a 52%,#ff8a4c 60%,#ffcf73 64%,#0b3552 64.5%,#062033 100%)"></div>'
            f'<svg width="{w}" height="{h}" style="position:absolute;inset:0">{stars}<circle cx="{w * .62:.0f}" cy="{h * .58:.0f}" r="{h * .12:.0f}" fill="#ffe08a" opacity=".9"></circle>{sky}</svg>'
            f'<div style="position:absolute;inset:0;perspective:{w * 1.4:.0f}px;perspective-origin:{cx * 100:.0f}% 10%"><div style="position:absolute;left:{w * cx - 700:.0f}px;top:{h * cy - 650:.0f}px;width:1400px;height:1300px;transform-style:preserve-3d;transform:scale({zoom}) rotateX({TILT}deg)">{island()}</div></div>'
            f'<div style="position:absolute;inset:0;background:radial-gradient(ellipse at 50% 120%,rgba(6,12,28,.0),rgba(6,12,28,.0) 50%,rgba(6,12,28,.55))"></div>')

def page(w, h, body):
    return f'<!DOCTYPE html><html><head><meta charset="utf-8"><style>{CSS}html,body{{margin:0;width:{w}px;height:{h}px;overflow:hidden;background:#0a1222}}</style></head><body><div style="position:relative;width:{w}px;height:{h}px;overflow:hidden">{body}</div></body></html>'

def cover(w, h):
    return page(w, h, scene(w, h, .7, .6, h / 1250) + f'<div style="position:absolute;inset:0;background:linear-gradient(90deg,rgba(8,12,30,.85),rgba(8,12,30,.3) 45%,transparent 60%)"></div>'
                + f'<div style="position:absolute;left:{w * .05:.0f}px;top:0;height:{h}px;display:flex;flex-direction:column;justify-content:center;gap:{h * .03:.0f}px">{logo("cv", int(h * .36))}{wordmark(int(h * .11))}</div>')

def banner(w, h):
    return page(w, h, scene(w, h, .76, .78, h / 950) + f'<div style="position:absolute;inset:0;background:linear-gradient(90deg,rgba(8,12,30,.9),rgba(8,12,30,.45) 45%,transparent 65%)"></div>'
                + f'<div style="position:absolute;left:{w * .035:.0f}px;top:0;height:{h}px;display:flex;align-items:center;gap:{w * .022:.0f}px">{logo("bn", int(h * .74))}{wordmark(int(h * .2))}</div>')

def icon(s):
    return page(s, s, f'<div style="position:absolute;inset:0;border-radius:{s * .2:.0f}px;overflow:hidden;background:radial-gradient(circle at 50% 30%,#2a2463,#0b1424 70%)"><div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center">{logo("ic", int(s * .86))}</div></div>')

def brandsheet():
    return page(1200, 500, '<div style="position:absolute;inset:0;background:#0a1222;display:flex;align-items:center;gap:40px;padding:40px">' + logo('b1', 300) + wordmark(80) + '</div>')

if __name__ == '__main__':
    out = '/mnt/project-files/new-frontier/'
    os.makedirs(out, exist_ok=True)
    jobs = {'library-cover': (cover(1600, 900), 1600, 900), 'banner-wide': (banner(2400, 700), 2400, 700), 'icon-512': (icon(512), 512, 512), 'logo-sheet': (brandsheet(), 1200, 500)}
    only = sys.argv[1:] or list(jobs)
    for name in only:
        html, w, h = jobs[name]
        p = f'/tmp/nf-{name}.html'; open(p, 'w').write(html)
        png = f'/tmp/nf-{name}.png'
        subprocess.run(['node', os.path.join(HERE, 'shot.js'), p, str(w), str(h + 400), png], check=True)
        Image.open(png).crop((0, 0, w, h)).save(png)
        if name in ('icon-512', 'logo-sheet'):
            Image.open(png).save(out + name + '.png')
        else:
            Image.open(png).convert('RGB').save(out + name + '.jpg', quality=90)
        print(name)
