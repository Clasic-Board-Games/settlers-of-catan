import json, sys
import os
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from art import *
from gen_game import FONTS, KEYF, btn, face_svg

COVER = '/_blob/15797f6b647a83f91fa93492da2b69d8'
BANNER = '/_blob/6c9fc130a032731e0a45045bb12dbd2b'
ICON = '/_blob/4c1cb78669e3618b684d15767d0ce34a'
LFONTS = '<link href="https://fonts.googleapis.com/css2?family=Fredoka:wght@500;600;700&amp;family=Nunito:wght@600;700;800;900&amp;display=swap" rel="stylesheet">'
RANKS = [('Settler', 'under 1000'), ('Builder', '1000'), ('Developer', '1200'), ('Planner', '1400'), ('Mayor', '1600'), ('Tycoon', '1800+')]

def page(title, body, js, W, H, props=None, fonts=FONTS, bg='#0a1222'):
    props = dict(props or {}); props['$preview'] = {'width': W, 'height': H}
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
{fonts}
<style>
body{{margin:0;background:{bg}}}
a{{color:#0f766e}}a:hover{{color:#115e59}}
button{{font-family:inherit}}
{KEYF}
</style>
</helmet>
{body}
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{json.dumps(props)}'>
{js}
</script>
</body>
</html>'''

STATIC = 'class Component extends DCLogic {\n  renderVals() { return {}; }\n}'

def av(letter, color, size=56, ring=None, dashed=False):
    if dashed:
        return f'<div style="width:{size}px;height:{size}px;border-radius:50%;border:2.5px dashed #c9b89a;display:flex;align-items:center;justify-content:center;color:#8a7a5e;font:800 22px Nunito,sans-serif;box-sizing:border-box">+</div>'
    return f'<div style="width:{size}px;height:{size}px;border-radius:50%;background:{color};display:flex;align-items:center;justify-content:center;color:#fff;font:800 {size * .4:.0f}px Fredoka,sans-serif;flex:none;{("box-shadow:0 0 0 3px #fff,0 0 0 6px " + ring) if ring else ""}">{letter}</div>'

def tag(text, bg, fg):
    return f'<span style="padding:3px 10px;border-radius:999px;background:{bg};color:{fg};font:800 12px Nunito,sans-serif;white-space:nowrap">{text}</span>'

# ---------------- Main: launcher game page with lobby ----------------
def main():
    navy = '#1e2140'; cream = '#fff7ec'; teal = '#0f766e'; ink = '#1e2140'; mut = '#5b6078'
    nav = (f'<div style="height:72px;background:{navy};display:flex;align-items:center;gap:22px;padding:0 64px;box-sizing:border-box">'
           f'<img src="{ICON}" alt="" style="width:40px;height:40px;border-radius:9px"><span style="font:700 22px Fredoka,sans-serif;color:#fff;margin-right:12px">Caldwell Family Games</span>'
           + ''.join(f'<a href="Main.dc.html" style="padding:9px 16px;border-radius:10px;font:700 16px Fredoka,sans-serif;text-decoration:none;{"background:#fff7ec;color:" + navy if t == "Library" else "color:#fff"}">{t}</a>' for t in ['Library', 'Players', 'Rankings', 'Family', 'Admin'])
           + '<div style="flex:1"></div><span style="display:flex;align-items:center;gap:8px;padding:9px 14px;border-radius:12px;background:#2b2f57;color:#fff;font:700 16px Fredoka,sans-serif">Friends <span style="padding:1px 8px;border-radius:999px;background:#1e2140">5</span></span>'
           + f'<span style="display:flex;align-items:center;gap:9px;padding:5px 14px 5px 5px;border-radius:999px;background:#2b2f57;color:#fff;font:700 16px Fredoka,sans-serif">{av("C", "#2563eb", 34)}Cade</span></div>')
    stat = lambda k, v: f'<div style="flex:1;min-width:150px;padding:14px 16px;border-radius:16px;background:#fff;border:1.5px solid #eadfcd;display:flex;flex-direction:column;gap:6px"><span style="font:800 13px Nunito,sans-serif;color:{mut}">{k}</span><span style="font:700 26px Fredoka,sans-serif;color:{ink}">{v}</span></div>'
    # seats
    def seat(letter, color, name, sub, chip=None, invited=False, empty=False, cam=False):
        if empty:
            return f'<div style="width:118px;display:flex;flex-direction:column;align-items:center;gap:6px">{av("", "", 56, dashed=True)}<span style="font:800 14px Nunito,sans-serif;color:#8a7a5e">Open seat</span></div>'
        a = av(letter, color, 56)
        if invited:
            a = f'<div style="position:relative;opacity:.65">{a}<span style="position:absolute;right:-4px;bottom:-4px;width:24px;height:24px;border-radius:50%;background:#f59e0b;border:2px solid #fff;display:flex;align-items:center;justify-content:center"><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8"></circle><path d="M12 8v4l3 2"></path></svg></span></div>'
        elif cam:
            a = f'<div style="position:relative">{a}<span style="position:absolute;right:-4px;bottom:-4px;width:24px;height:24px;border-radius:50%;background:#16a34a;border:2px solid #fff;display:flex;align-items:center;justify-content:center;color:#fff">{ic(CAM_I, 12)}</span></div>'
        return (f'<div style="width:118px;display:flex;flex-direction:column;align-items:center;gap:5px;text-align:center">{a}<span style="font:800 14px Nunito,sans-serif;color:{ink}">{name}</span>'
                f'<span style="font:700 12px Nunito,sans-serif;color:{"#b45309" if invited else mut}">{sub}</span>{chip or ""}</div>')
    t1 = (f'<div style="border:2.5px solid {teal};border-radius:18px;background:#f2faf7;padding:18px 20px;display:flex;flex-direction:column;gap:14px">'
          f'<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap"><span style="font:700 20px Fredoka,sans-serif;color:{ink}">Jenna’s table</span>{tag("Waiting · 1 seat open", "#dcfce7", "#166534")}{tag("Ranked · to 10", "#e0e7ff", "#3730a3")}{tag("4 seats · base island", "#f1f5f9", "#334155")}{tag("Open table", "#fef3c7", "#92400e")}</div>'
          f'<div style="display:flex;gap:6px;flex-wrap:wrap">'
          + seat('J', '#be123c', 'Jenna · host', 'Seated', tag('Cousins', '#fde7c8', '#9a3412'), cam=True)
          + seat('B', '#7c3aed', 'Bella', 'Seated', tag('Your family', '#dbeafe', '#1e40af'), cam=True)
          + seat('T', '#0891b2', 'Theo', 'Invited · 2 min ago', tag('Cousins', '#fde7c8', '#9a3412'), invited=True)
          + seat('', '', '', '', empty=True)
          + f'</div><div style="display:flex;align-items:center;gap:10px"><a href="Lobby.dc.html" style="min-height:46px;padding:0 22px;display:flex;align-items:center;border-radius:12px;background:{teal};color:#fff;font:700 17px Fredoka,sans-serif;text-decoration:none">Join table</a>'
          f'<span style="font:700 13px Nunito,sans-serif;color:{mut}">Theo has a seat held for him until he answers. Jenna’s camera and Bella’s camera are on.</span></div></div>')
    t2 = (f'<div style="border:2px solid #eadfcd;border-radius:18px;background:#fff;padding:18px 20px;display:flex;flex-direction:column;gap:14px">'
          f'<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap"><span style="font:700 20px Fredoka,sans-serif;color:{ink}">Your table</span>{tag("Waiting · invites out", "#fef3c7", "#92400e")}{tag("Casual · to 10", "#f1f5f9", "#334155")}{tag("6 seats · big island", "#ede9fe", "#5b21b6")}{tag("Friends only", "#fee2e2", "#991b1b")}</div>'
          f'<div style="display:flex;gap:6px;flex-wrap:wrap">'
          + seat('C', '#2563eb', 'Cade · host', 'Seated · you', cam=True)
          + seat('J', '#db2777', 'June', 'Seated', tag('Your family', '#dbeafe', '#1e40af'))
          + seat('W', '#65a30d', 'Walt', 'Invited · just now', tag('Friend', '#dcfce7', '#166534'), invited=True)
          + seat('R', '#d97706', 'Rosie', 'Invited · 1 min ago', tag('Cousins', '#fde7c8', '#9a3412'), invited=True)
          + seat('', '', '', '', empty=True) + seat('', '', '', '', empty=True)
          + f'</div><div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap"><a href="Lobby.dc.html" style="min-height:46px;padding:0 22px;display:flex;align-items:center;border-radius:12px;background:{teal};color:#fff;font:700 17px Fredoka,sans-serif;text-decoration:none">Open my lobby</a>'
          f'<button onClick="{{{{invite}}}}" style="min-height:46px;padding:0 20px;border-radius:12px;border:2px solid {ink};background:#fff;color:{ink};font:700 16px Fredoka,sans-serif;cursor:pointer">{{{{inviteLabel}}}}</button>'
          f'<a href="Game.dc.html" style="min-height:46px;padding:0 20px;display:flex;align-items:center;border-radius:12px;border:2px solid #eadfcd;background:#fffaf2;color:{ink};font:700 16px Fredoka,sans-serif;text-decoration:none">Start now, bots fill empty seats</a></div></div>')
    t3 = (f'<div style="border:2px solid #eadfcd;border-radius:18px;background:#fff;padding:14px 20px;display:flex;align-items:center;gap:14px;flex-wrap:wrap">'
          f'<span style="font:700 18px Fredoka,sans-serif;color:{ink}">Grandpa Walt’s table</span>{tag("In progress · round 9", "#e0f2fe", "#075985")}<div style="display:flex">'
          + ''.join(f'<div style="margin-left:-8px;border:3px solid #fff;border-radius:50%">{av(l, c, 36)}</div>' for l, c in [('W', '#65a30d'), ('M', '#9333ea'), ('E', '#0d9488'), ('K', '#e11d48'), ('A', '#ca8a04')])
          + f'</div><span style="font:700 13px Nunito,sans-serif;color:{mut}">5 players · big island</span><div style="flex:1"></div><button style="min-height:42px;padding:0 16px;border-radius:12px;border:2px solid #eadfcd;background:#fffaf2;color:{ink};font:700 15px Fredoka,sans-serif">Ask to join next game</button></div>')
    lobby = (f'<div style="padding:24px 26px;border-radius:22px;background:#fff;border:1.5px solid #eadfcd;display:flex;flex-direction:column;gap:16px">'
             f'<div style="display:flex;align-items:center;gap:12px"><h2 style="margin:0;font:700 26px Fredoka,sans-serif;color:{ink}">Lobby</h2>{tag("6 people here now", "#dcfce7", "#166534")}<div style="flex:1"></div><a href="CreateTable.dc.html" style="font:800 15px Nunito,sans-serif">+ Host a new table</a></div>'
             + t1 + t2 + t3 + f'<span style="font:600 13px Nunito,sans-serif;color:{mut}">Seated players show with their launcher avatar; invited players show faded with a clock until they accept. Hosts choose Open or Friends only.</span></div>')
    lb_rows = [('1', 'Jenna', 'Cousins', 'Mayor', '1,642', '31', '58%'), ('2', 'Cade', 'Caldwell', 'Planner', '1,418', '24', '46%'), ('3', 'Bella', 'Caldwell', 'Developer', '1,236', '19', '37%'), ('4', 'Walt', 'Friend', 'Builder', '1,104', '22', '27%')]
    lb = (f'<div style="flex:1.3;padding:22px 24px;border-radius:22px;background:#fff;border:1.5px solid #eadfcd"><h2 style="margin:0 0 12px;font:700 24px Fredoka,sans-serif;color:{ink}">Leaderboards</h2>'
          f'<div style="display:flex;gap:8px;margin-bottom:12px">' + ''.join(f'<span style="padding:9px 18px;border-radius:999px;font:800 15px Nunito,sans-serif;{"background:#ccfbf1;border:2px solid " + teal + ";color:" + teal if i == 0 else "border:2px solid #eadfcd;color:" + ink}">{t}</span>' for i, t in enumerate(['Everyone', 'Caldwell', 'Families'])) + '</div>'
          + '<div style="display:grid;grid-template-columns:40px 1.4fr 1fr 1fr 60px 60px;gap:8px 10px;font:700 14px Nunito,sans-serif;color:' + ink + '"><span style="color:#8a8fa8">#</span><span style="color:#8a8fa8">Player</span><span style="color:#8a8fa8">Rank</span><span style="color:#8a8fa8">Rating</span><span style="color:#8a8fa8">Played</span><span style="color:#8a8fa8">Wins</span>'
          + ''.join(f'<span>{a}</span><span>{b} <span style="color:#8a8fa8;font-size:12px">{c}</span></span><span>{d}</span><span>{e}</span><span>{f}</span><span>{g}</span>' for a, b, c, d, e, f, g in lb_rows) + '</div>'
          + '<div style="margin-top:14px;display:flex;flex-wrap:wrap;gap:6px">' + ''.join(tag(f'{n} · {v}', '#f1f5f9', '#334155') for n, v in RANKS) + '</div></div>')
    rep = (f'<div style="flex:1;padding:22px 24px;border-radius:22px;background:#fff;border:1.5px solid #eadfcd"><h2 style="margin:0 0 8px;font:700 24px Fredoka,sans-serif;color:{ink}">What this game reports</h2>'
           f'<pre style="margin:0;padding:14px 16px;border-radius:14px;background:{navy};color:#e5e7f5;font:500 13px/1.55 ui-monospace,monospace;white-space:pre-wrap">game: "new-frontier"\nplaysLike: "Catan"\nplayers: 3–6 (5–6 = big island)\nrank: elo · Frontier rating\n  titles: Settler, Builder, Developer,\n          Planner, Mayor, Tycoon\nstats: vp, cities, longestRoad,\n       crews, landmarks, tradesMade\nladders: classic (3–4), big (5–6)</pre></div>')
    card = (f'<div style="width:300px;flex:none;border-radius:18px;overflow:hidden;background:#fff;border:1.5px solid #eadfcd;box-shadow:0 10px 24px rgba(30,33,64,.08)"><img src="{COVER}" alt="New Frontier cover" style="display:block;width:300px;height:169px;object-fit:cover">'
            f'<div style="padding:12px 14px;display:flex;flex-direction:column;gap:7px"><span style="font:700 18px Fredoka,sans-serif;color:{ink}">New Frontier</span><span style="font:700 12px Nunito,sans-serif;color:{mut}">Plays like Catan · 3–6 players</span>'
            f'<div style="display:flex;align-items:center;gap:8px">{tag("2 tables open now", "#dcfce7", "#166534")}</div>'
            f'<div style="display:flex;align-items:center;gap:6px"><span style="font:800 12px Nunito,sans-serif;color:{mut}">In the lobby</span><div style="display:flex">'
            + ''.join(f'<div style="margin-left:-6px;border:2px solid #fff;border-radius:50%">{av(l, c, 28)}</div>' for l, c in [('J', '#be123c'), ('B', '#7c3aed'), ('C', '#2563eb'), ('J', '#db2777')])
            + '<div style="margin-left:-6px;border:2px solid #fff;border-radius:50%;opacity:.55">' + av('T', '#0891b2', 28) + '</div></div></div></div></div>')
    body = (f'<div style="width:1440px;background:{cream};font-family:Nunito,sans-serif;color:{ink}">' + nav
            + f'<div style="max-width:1312px;margin:0 auto;padding:22px 0 40px;display:flex;flex-direction:column;gap:20px">'
            + f'<a href="Main.dc.html" style="font:800 17px Fredoka,sans-serif;text-decoration:none">← Library</a>'
            + f'<div style="position:relative;border-radius:22px;overflow:hidden;height:300px"><img src="{BANNER}" alt="New Frontier banner" style="width:100%;height:100%;object-fit:cover;display:block"></div>'
            + f'<div style="display:flex;gap:24px;align-items:flex-start"><div style="flex:1;display:flex;flex-direction:column;gap:8px"><h1 style="margin:0;font:700 46px Fredoka,sans-serif">New Frontier</h1>'
            + f'<span style="font:700 17px Nunito,sans-serif;color:{mut}">Strategy · 3–6 players · about 60–90 min · ages 10+ · Plays like Catan</span>'
            + f'<p style="margin:4px 0 0;font:600 17px/1.55 Nunito,sans-serif;max-width:760px">Settle a modern island. Roll for Timber, Concrete, Power, Food and Steel, trade with the table and the harbors, and grow towns into glass-tower cities. Dodge the Blackout, race for Longest Highway and Top Crew, and be first to 10 points.</p></div>'
            + f'<div style="display:flex;flex-direction:column;gap:10px;align-items:stretch"><a href="CreateTable.dc.html" style="min-height:54px;padding:0 28px;display:flex;align-items:center;justify-content:center;border-radius:14px;background:{teal};color:#fff;font:700 20px Fredoka,sans-serif;text-decoration:none">Host a table</a>'
            + f'<button onClick="{{{{invite}}}}" style="min-height:54px;padding:0 24px;border-radius:14px;border:2.5px solid {ink};background:#fff;color:{ink};font:700 18px Fredoka,sans-serif;cursor:pointer">Invite someone to play</button></div></div>'
            + '<div style="display:flex;gap:14px;flex-wrap:wrap">' + stat('Your rank', '<span style="font:800 15px Nunito,sans-serif;padding:3px 12px;border-radius:999px;background:#fde7c8;color:#9a3412">Planner</span>') + stat('Frontier rating', '1,418') + stat('Games played', '24') + stat('Wins', '11') + stat('Best score', '13 VP') + stat('Longest highway', '11 roads') + '</div>'
            + f'<div style="display:flex;gap:20px;align-items:flex-start"><div style="flex:1">{lobby}</div><div style="display:flex;flex-direction:column;gap:8px"><span style="font:800 13px Nunito,sans-serif;color:{mut};letter-spacing:1px">IN THE LIBRARY GRID</span>{card}</div></div>'
            + f'<div style="display:flex;gap:20px;align-items:flex-start">{lb}{rep}</div>'
            + '<sc-if value="{{toast}}" hint-placeholder-val="{{false}}"><div style="position:fixed;right:30px;bottom:30px;padding:14px 18px;border-radius:14px;background:#1e2140;color:#fff;font:800 15px Nunito,sans-serif;animation:nfRise .25s">Invite sent to Mila · she’ll see it in her Friends drawer</div></sc-if>'
            + '</div></div>')
    js = '''class Component extends DCLogic {
  renderVals() {
    var self = this, n = this.state.sent || 0;
    return { invite: function () { self.setState({ sent: n + 1, toast: true }); setTimeout(function () { self.setState({ toast: false }); }, 2200); },
      inviteLabel: n ? 'Invite more friends (' + n + ' sent)' : 'Invite friends', toast: !!this.state.toast };
  }
}'''
    return page('New Frontier, game page and lobby', body, js, 1440, 1900, fonts=LFONTS, bg='#fff7ec')

# ---------------- CreateTable ----------------
def create():
    seg = lambda key, opts: ('<div style="display:flex;gap:6px;flex-wrap:wrap">' + ''.join(f'<button onClick="{{{{{key}{i}}}}}" style="{{{{{key}{i}st}}}}">{o}</button>' for i, o in enumerate(opts)) + '</div>')
    row = lambda label, help_, ctl: f'<div style="display:flex;gap:20px;padding:14px 0;border-bottom:1px solid #1f2b40"><div style="width:250px;flex:none"><div style="font:800 16px Inter,sans-serif;color:#fff">{label}</div><div style="font:500 13px/1.4 Inter,sans-serif;color:#93a5c4">{help_}</div></div><div style="flex:1">{ctl}</div></div>'
    opts = {'pl': ['3', '4', '5', '6'], 'mo': ['Ranked', 'Casual'], 'go': ['10 (official)', '8 (quick)', '12 (long)'], 'is': ['Random island', 'Starter island'], 'bo': ['Rookie', 'Builder', 'Tycoon'], 'ac': ['Open table', 'Friends only'], 'av': ['Voice + cameras', 'Voice only', 'Off'], 'fb': ['Off (official)', 'On']}
    left = (row('Players', '3–4 use the 19-tile island. 5–6 use the 30-tile island with a special build after every turn.', seg('pl', opts['pl']))
            + row('Mode', 'Ranked uses the official rules and moves your Frontier rating.', seg('mo', opts['mo']))
            + row('Points to win', 'Ranked is always 10. Casual tables can play shorter or longer.', seg('go', opts['go']))
            + row('Island', 'Random follows the rulebook’s variable set-up (number spiral, no red 6/8 side by side). Starter is the fixed beginner layout.', seg('is', opts['is']))
            + row('Bots fill empty seats', 'Pick how sharp bots trade and build.', seg('bo', opts['bo']))
            + row('Who can join', 'Friends only hides the table from everyone else.', seg('ac', opts['ac']))
            + row('Voice and cameras', 'Uses your launcher Audio &amp; video settings.', seg('av', opts['av']))
            + row('Friendly Blackout', 'Casual house rule: the Blackout can’t be sent to a player with 2 points or fewer.', seg('fb', opts['fb'])))
    body = (f'<div style="width:1440px;height:1000px;box-sizing:border-box;background:radial-gradient(ellipse at 70% 20%,#1b2d52,#0a1222 60%);font-family:Inter,sans-serif;color:#eef4ff;padding:34px 60px;display:flex;flex-direction:column;gap:20px">'
            + f'<div style="display:flex;align-items:center;gap:16px">{logo("ct", 64)}<div style="display:flex;flex-direction:column;line-height:1"><span style="font:800 12px Unbounded,sans-serif;letter-spacing:5px;color:#ffb21f">NEW</span><span style="font:800 28px Unbounded,sans-serif">FRONTIER</span></div><div style="flex:1"></div><a href="Main.dc.html" style="color:#a9e9ff;font:800 15px Inter,sans-serif">Back to game page</a></div>'
            + '<h1 style="margin:0;font:800 34px Unbounded,sans-serif">Host a table</h1>'
            + f'<div style="display:flex;gap:30px;align-items:flex-start"><div style="flex:1;padding:6px 24px;border-radius:18px;background:#101a2e;border:2px solid #24344f">{left}</div>'
            + f'<div style="width:380px;flex:none;display:flex;flex-direction:column;gap:14px"><img src="{COVER}" alt="" style="width:380px;height:214px;object-fit:cover;border-radius:16px;border:2px solid #24344f">'
            + '<div style="padding:16px 18px;border-radius:16px;background:#101a2e;border:2px solid #24344f;display:flex;flex-direction:column;gap:8px"><span style="font:800 12px Inter,sans-serif;letter-spacing:1.5px;color:#93a5c4">YOUR TABLE</span><span style="font:800 18px Inter,sans-serif">{{summary}}</span><span style="font:500 13px/1.45 Inter,sans-serif;color:#b8c7e0">{{summary2}}</span></div>'
            + '<a href="Lobby.dc.html" style="min-height:56px;display:flex;align-items:center;justify-content:center;border-radius:14px;background:linear-gradient(#ffd166,#ff9f1c);border:2px solid #ffe8b0;box-shadow:0 4px 0 #8a4f00;color:#1a1204;font:800 18px Inter,sans-serif;text-decoration:none">Create table &amp; invite</a>'
            + '<a href="Game.dc.html" style="min-height:48px;display:flex;align-items:center;justify-content:center;border-radius:14px;background:#16233a;border:2px solid #34507a;color:#fff;font:800 15px Inter,sans-serif;text-decoration:none">Practice now against bots</a></div></div></div>')
    js = 'class Component extends DCLogic {\n  constructor(p) { super(p); this.state = { pl: 1, mo: 0, go: 0, is: 0, bo: 1, ac: 0, av: 0, fb: 0 }; }\n  renderVals() {\n    var self = this, st = this.state, V = {}, O = ' + json.dumps(opts) + ';\n' + '''    Object.keys(O).forEach(function (k) { O[k].forEach(function (o, i) {
      var on = st[k] === i, lock = st.mo === 0 && ((k === 'go' && i > 0) || (k === 'fb' && i > 0));
      V[k + i] = function () { if (!lock) { var x = {}; x[k] = i; if (k === 'mo' && i === 0) { x.go = 0; x.fb = 0; } self.setState(x); } };
      V[k + i + 'st'] = 'min-height:44px;padding:0 16px;border-radius:11px;cursor:' + (lock ? 'not-allowed' : 'pointer') + ';font:800 14px Inter,sans-serif;' + (on ? 'background:#22c7f0;border:2px solid #b8f1ff;color:#04121d' : lock ? 'background:#0d1525;border:2px solid #1a2538;color:#4a5a75' : 'background:#16233a;border:2px solid #34507a;color:#eef4ff');
    }); });
    var n = 3 + st.pl;
    V.summary = n + ' players · ' + O.mo[st.mo] + ' · to ' + O.go[st.go].split(' ')[0];
    V.summary2 = (n > 4 ? '30-tile island, 11 harbors, 34 Venture cards, special build phase. ' : '19-tile island, 9 harbors, 25 Venture cards. ') + O.is[st.is] + '. ' + O.ac[st.ac] + '. Bots: ' + O.bo[st.bo] + '. ' + O.av[st.av] + '.';
    return V;
  }
}'''
    return page('New Frontier, host a table', body, js, 1440, 1000)

# ---------------- Lobby (phone) ----------------
def lobby():
    faces = [('Cade', '#22c7f0', 'Host · ready', '#f1c9a5', '#3b2a1e', '#2a3550', '#f7d774', True), ('June', '#ff4f9a', 'Ready', '#c98b62', '#151515', '#3d2e48', '#a2e3ff', True), ('Walt', '#9ee03a', 'Joining…', '#e8b48f', '#d9d2c4', '#2f3e35', '#ffcf9a', False)]
    tiles = ''
    for n, c, s, skin, hair, bg, lamp, on in faces:
        f = face_svg('x').replace('{{x.bg}}', bg).replace('{{x.skin}}', skin).replace('{{x.hair}}', hair).replace('{{x.shirt}}', c).replace('{{x.lamp}}', lamp).replace('{{x.bob}}', 'animation:nfBob 3.3s ease-in-out infinite')
        tiles += (f'<div style="border-radius:14px;overflow:hidden;background:#0b1424;border:3px solid {c if on else "#2a3a55"}"><div style="height:96px;position:relative">{f}' + ('' if on else '<div style="position:absolute;inset:0;background:rgba(10,18,34,.6);display:flex;align-items:center;justify-content:center;font:800 12px Inter,sans-serif;color:#fff">Connecting…</div>') + '</div>'
                  f'<div style="display:flex;align-items:center;gap:6px;padding:6px 8px"><span style="width:9px;height:9px;border-radius:50%;background:{c}"></span><span style="flex:1;font:800 13px Inter,sans-serif;color:#fff">{n}</span><span style="font:700 11px Inter,sans-serif;color:{"#7fffbf" if on else "#ffd23f"}">{s}</span></div></div>')
    inv = lambda n, c, s: f'<div style="border-radius:14px;border:2px dashed #34507a;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;height:130px;opacity:.85"><div style="width:44px;height:44px;border-radius:50%;background:{c};display:flex;align-items:center;justify-content:center;font:800 18px Unbounded,sans-serif;color:#0b1424">{n[0]}</div><span style="font:800 13px Inter,sans-serif;color:#fff">{n}</span><span style="font:700 11px Inter,sans-serif;color:#ffd23f">{s}</span></div>'
    body = ('<div style="width:390px;height:844px;box-sizing:border-box;background:radial-gradient(ellipse at 50% 0%,#1b2d52,#0a1222 60%);font-family:Inter,sans-serif;color:#eef4ff;padding:16px;display:flex;flex-direction:column;gap:12px;overflow:hidden">'
            + f'<div style="display:flex;align-items:center;gap:10px">{logo("lb", 44)}<div style="flex:1;line-height:1.1"><div style="font:800 16px Unbounded,sans-serif">Cade’s table</div><div style="font:700 12px Inter,sans-serif;color:#93a5c4">Casual · 6 seats · big island · Friends only</div></div><a href="Main.dc.html" aria-label="Leave" style="font:800 13px Inter,sans-serif;color:#a9e9ff">Leave</a></div>'
            + '<div style="display:flex;gap:8px"><button onClick="{{toggleMic}}" style="{{micSt}}">{{micLabel}}</button><button onClick="{{toggleCam}}" style="{{camSt}}">{{camLabel}}</button></div>'
            + '<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px">' + tiles + inv('Rosie', '#ffb21f', 'Invited · 1 min') + '<sc-if value="{{extra}}" hint-placeholder-val="{{false}}">' + inv('Theo', '#a77bff', 'Invited · just now') + '</sc-if>'
            + '<sc-if value="{{noExtra}}" hint-placeholder-val="{{true}}"><button onClick="{{invite}}" style="border-radius:14px;border:2px dashed #34507a;background:transparent;height:130px;color:#a9e9ff;font:800 14px Inter,sans-serif;cursor:pointer">+ Invite a friend</button></sc-if></div>'
            + '<div style="padding:10px 12px;border-radius:12px;background:#101a2e;border:2px solid #24344f;font:600 12.5px/1.5 Inter,sans-serif;color:#b8c7e0">Invited players keep a held seat until they answer. Empty seats are filled by Builder bots when you start.</div>'
            + '<div style="flex:1;min-height:0;padding:10px 12px;border-radius:12px;background:#101a2e;border:2px solid #24344f;display:flex;flex-direction:column;gap:6px;font:600 13px Inter,sans-serif"><span style="font:800 11px Inter,sans-serif;letter-spacing:1.5px;color:#93a5c4">TABLE CHAT</span><span><b style="color:#ff4f9a">June</b> dibs on the steel</span><span><b style="color:#22c7f0">Cade</b> waiting on Grandpa</span><span><b style="color:#9ee03a">Walt</b> camera’s coming on…</span></div>'
            + '<button onClick="{{ready}}" style="{{readySt}}">{{readyLabel}}</button>'
            + '<a href="Game.dc.html" style="min-height:54px;display:flex;align-items:center;justify-content:center;border-radius:14px;background:linear-gradient(#ffd166,#ff9f1c);border:2px solid #ffe8b0;box-shadow:0 4px 0 #8a4f00;color:#1a1204;font:800 17px Inter,sans-serif;text-decoration:none">Start game</a></div>')
    js = '''class Component extends DCLogic {
  constructor(p) { super(p); this.state = { mic: true, cam: true, rdy: true, extra: false }; }
  renderVals() {
    var s = this.state, self = this, b = function (on) { return 'flex:1;min-height:44px;border-radius:11px;cursor:pointer;font:800 14px Inter,sans-serif;' + (on ? 'background:#0f5c3a;border:2px solid #3fd68a;color:#e8fff2' : 'background:#5c1420;border:2px solid #ff6b7d;color:#ffe6ea'); };
    return { micLabel: s.mic ? 'Mic on' : 'Mic off', camLabel: s.cam ? 'Camera on' : 'Camera off', micSt: b(s.mic), camSt: b(s.cam),
      toggleMic: function () { self.setState({ mic: !s.mic }); }, toggleCam: function () { self.setState({ cam: !s.cam }); },
      extra: s.extra, noExtra: !s.extra, invite: function () { self.setState({ extra: true }); },
      ready: function () { self.setState({ rdy: !s.rdy }); }, readyLabel: s.rdy ? 'You’re ready ✓' : 'Mark me ready',
      readySt: 'min-height:46px;border-radius:12px;cursor:pointer;font:800 15px Inter,sans-serif;' + (s.rdy ? 'background:#16233a;border:2px solid #3fd68a;color:#7fffbf' : 'background:#16233a;border:2px solid #34507a;color:#fff') };
  }
}'''
    return page('New Frontier, table lobby on a phone', body, js, 390, 844)

# ---------------- Results (phone) ----------------
def results():
    rows = [('Cade', '#22c7f0', 10, '2 cities · 3 towns · Longest Highway', '+18'), ('June', '#ff4f9a', 8, '2 cities · 2 towns · 1 Landmark', '+4'), ('Walt', '#9ee03a', 6, '1 city · 2 towns · Top Crew', '−7'), ('Rosie', '#ffb21f', 5, '1 city · 3 towns', '−11')]
    lst = ''.join(f'<div style="display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:12px;background:{"#3a2f0c" if i == 0 else "#101a2e"};border:2px solid {"#ffd23f" if i == 0 else "#24344f"}"><span style="font:900 16px Unbounded,sans-serif;width:20px">{i + 1}</span><span style="width:12px;height:12px;border-radius:50%;background:{c}"></span>'
                  f'<div style="flex:1;min-width:0"><div style="font:800 15px Inter,sans-serif">{n}</div><div style="font:600 11.5px Inter,sans-serif;color:#93a5c4">{d}</div></div><div style="text-align:right"><div style="font:900 20px Unbounded,sans-serif;color:#ffd23f">{v}</div><div style="font:800 11px Inter,sans-serif;color:{"#7fffbf" if r.startswith("+") else "#ff8095"}">{r}</div></div></div>' for i, (n, c, v, d, r) in enumerate(rows))
    conf = ''.join(f'<span style="position:absolute;left:{(i * 37) % 380}px;top:-20px;width:8px;height:14px;background:{["#22c7f0", "#ff4f9a", "#9ee03a", "#ffb21f", "#ffd23f"][i % 5]};animation:nfConf {3 + (i % 5) * .6:.1f}s linear {i * .23:.2f}s infinite"></span>' for i in range(24))
    body = ('<div style="width:390px;height:844px;box-sizing:border-box;position:relative;overflow:hidden;background:radial-gradient(ellipse at 50% 10%,#2a2463,#0a1222 60%);font-family:Inter,sans-serif;color:#eef4ff;padding:18px;display:flex;flex-direction:column;gap:12px">' + conf
            + f'<div style="display:flex;justify-content:center;margin-top:8px">{logo("rs", 120)}</div>'
            + '<h1 style="margin:0;text-align:center;font:800 26px Unbounded,sans-serif">You built the frontier!</h1><p style="margin:0;text-align:center;font:600 14px Inter,sans-serif;color:#b8c7e0">Won on round 14 with a city on the 6 and Longest Highway.</p>'
            + lst
            + '<div style="display:flex;gap:10px"><div style="flex:1;padding:10px;border-radius:12px;background:#101a2e;border:2px solid #24344f;text-align:center"><div style="font:800 11px Inter,sans-serif;color:#93a5c4">RATING</div><div style="font:900 20px Unbounded,sans-serif">1,436</div><div style="font:800 12px Inter,sans-serif;color:#7fffbf">+18</div></div><div style="flex:1;padding:10px;border-radius:12px;background:#101a2e;border:2px solid #24344f;text-align:center"><div style="font:800 11px Inter,sans-serif;color:#93a5c4">RANK</div><div style="font:900 18px Unbounded,sans-serif">Planner</div><div style="font:800 12px Inter,sans-serif;color:#ffd23f">164 to Mayor</div></div></div>'
            + '<div style="padding:10px 12px;border-radius:12px;background:#101a2e;border:2px solid #24344f;font:600 12.5px/1.5 Inter,sans-serif;color:#b8c7e0">Best moves: 7 trades, 2 Blackouts dodged, 11-road highway. Add Rosie as a friend? <a href="Main.dc.html" style="color:#a9e9ff">+ Add friend</a></div>'
            + '<div style="margin-top:auto;display:flex;gap:10px"><a href="Main.dc.html" style="flex:1;min-height:52px;display:flex;align-items:center;justify-content:center;border-radius:14px;background:#16233a;border:2px solid #34507a;color:#fff;font:800 15px Inter,sans-serif;text-decoration:none">Back to lobby</a><a href="Game.dc.html" style="flex:1;min-height:52px;display:flex;align-items:center;justify-content:center;border-radius:14px;background:linear-gradient(#ffd166,#ff9f1c);color:#1a1204;font:800 15px Inter,sans-serif;text-decoration:none;border:2px solid #ffe8b0">Rematch</a></div></div>')
    return page('New Frontier, results on a phone', body, STATIC, 390, 844)

# ---------------- Brand ----------------
def brand():
    RC = {'timber': '#3fae5a', 'concrete': '#b8b2a7', 'power': '#ffd23f', 'food': '#f28c38', 'steel': '#8fb0d4'}
    TERR = [('timber', 'Timberland', 'Timber', 'Forest'), ('concrete', 'Quarry', 'Concrete', 'Hills / brick'), ('power', 'Solar Farm', 'Power', 'Pasture / wool'), ('food', 'Farmland', 'Food', 'Fields / grain'), ('steel', 'Iron Range', 'Steel', 'Mountains / ore'), ('desert', 'Badlands', 'nothing', 'Desert')]
    tiles = ''.join(f'<div style="display:flex;flex-direction:column;align-items:center;gap:6px;width:170px"><div style="position:relative;width:120px;height:140px;clip-path:polygon(50% 0,100% 25%,100% 75%,50% 100%,0 75%,0 25%)">{terrain(t)}<div style="position:absolute;left:14px;top:20px;width:92px;height:92px">{prop(t)}</div></div>'
                    f'<span style="font:800 15px Inter,sans-serif;color:#fff">{a}</span><span style="display:flex;align-items:center;gap:5px;font:700 13px Inter,sans-serif;color:#cfe0ff">' + (f'<span style="width:24px;height:24px;border-radius:6px;display:flex;align-items:center;justify-content:center;background:{RC[t]}">{icon(t, 18)}</span>' if t in RC else '') + f'{b}</span><span style="font:600 11px Inter,sans-serif;color:#6c7d99">plays the role of {c}</span></div>' for t, a, b, c in TERR)
    names = [('Town (1 VP)', 'Settlement'), ('City (2 VP)', 'City'), ('Road', 'Road'), ('The Blackout', 'Robber'), ('Venture card', 'Development card'), ('Grid Crew ×14 (×20 big)', 'Knight'), ('Highway Grant ×2 (×3)', 'Road Building'), ('Supply Drop ×2 (×3)', 'Year of Plenty'), ('Hostile Takeover ×2 (×3)', 'Monopoly'), ('Landmarks ×5', 'Victory point cards'), ('Longest Highway', 'Longest Road'), ('Top Crew', 'Largest Army')]
    nm = ''.join(f'<div style="display:flex;justify-content:space-between;gap:10px;padding:7px 0;border-bottom:1px solid #1f2b40;font:700 14px Inter,sans-serif"><span style="color:#fff">{a}</span><span style="color:#93a5c4">{b}</span></div>' for a, b in names)
    pal = ''.join(f'<div style="display:flex;flex-direction:column;gap:5px;align-items:center"><div style="width:70px;height:70px;border-radius:16px;background:{c};border:2px solid #24344f"></div><span style="font:700 12px Inter,sans-serif;color:#cfe0ff">{n}</span><span style="font:600 11px ui-monospace,monospace;color:#6c7d99">{c}</span></div>' for n, c in [('Night', '#0a1222'), ('Panel', '#101a2e'), ('Sunset', '#ff8a4c'), ('Gold', '#ffb21f'), ('Harbor', '#1a8fb0'), ('Cade', '#22c7f0'), ('June', '#ff4f9a'), ('Walt', '#9ee03a'), ('Rosie', '#ffb21f'), ('Theo', '#a77bff'), ('Mila', '#f2f2f2')])
    pieces = ''.join(f'<div style="display:flex;flex-direction:column;align-items:center;gap:6px"><div style="width:{w}px;height:{h}px">{fn(c)}</div><span style="font:700 12px Inter,sans-serif;color:#cfe0ff">{lab}</span></div>' for fn, c, w, h, lab in [(town_svg, '#22c7f0', 84, 84, 'Town'), (city_svg, '#ff4f9a', 100, 136, 'City'), (town_svg, '#9ee03a', 84, 84, 'Town'), (city_svg, '#ffb21f', 100, 136, 'City')]) + f'<div style="display:flex;flex-direction:column;align-items:center;gap:6px">{blackout()}<span style="font:700 12px Inter,sans-serif;color:#cfe0ff">The Blackout</span></div>'
    H = 'margin:0 0 14px;font:800 15px Inter,sans-serif;letter-spacing:2px;color:#93a5c4'
    body = ('<div style="width:1440px;box-sizing:border-box;background:#0a1222;font-family:Inter,sans-serif;color:#eef4ff;padding:50px 60px;display:flex;flex-direction:column;gap:36px">'
            + f'<div style="display:flex;align-items:center;gap:40px">{logo("br", 280)}<div>{wordmark(96)}</div></div>'
            + f'<div><h2 style="{H}">LIBRARY ART · saved to project files new-frontier/</h2><div style="display:flex;gap:20px;align-items:flex-start"><img src="{COVER}" alt="Library cover" style="width:560px;height:315px;object-fit:cover;border-radius:16px"><div style="display:flex;flex-direction:column;gap:20px"><img src="{BANNER}" alt="Wide banner" style="width:700px;height:204px;object-fit:cover;border-radius:16px"><div style="display:flex;gap:20px;align-items:center"><img src="{ICON}" alt="App icon" style="width:120px;height:120px"><span style="font:600 14px/1.5 Inter,sans-serif;color:#b8c7e0">library-cover.jpg 1600×900 · banner-wide.jpg 2400×700 · icon-512.png · logo-sheet.png<br>Manifest: name "New Frontier", id new-frontier, playsLike "Catan".</span></div></div></div></div>'
            + f'<div><h2 style="{H}">ISLAND TILES AND RESOURCES</h2><div style="display:flex;gap:6px">{tiles}</div></div>'
            + f'<div style="display:flex;gap:40px;align-items:flex-start"><div style="flex:1"><h2 style="{H}">PIECES</h2><div style="display:flex;gap:28px;align-items:flex-end">{pieces}</div></div><div style="width:460px"><h2 style="{H}">OUR NAMES · CLASSIC ROLE</h2>{nm}</div></div>'
            + f'<div><h2 style="{H}">COLOURS</h2><div style="display:flex;gap:16px;flex-wrap:wrap">{pal}</div></div></div>')
    return page('New Frontier, brand sheet', body, STATIC, 1440, 1720)

if __name__ == '__main__':
    o = os.path.join(HERE, 'out', 'project') + '/'
    for name, fn in [('Main', main), ('CreateTable', create), ('Lobby', lobby), ('Results', results), ('Brand', brand)]:
        open(o + name + '.dc.html', 'w').write(fn())
    print('ok')
