# New Frontier

An online island-settling board game for family play. Place towns on a fresh island of hex tiles, roll for production,
trade timber, concrete, power, food and steel, build roads, towns and cities, play Venture cards and send the Blackout
after the leader. The first to 10 points on their own turn wins. A tilted 3D animated table in a modern look, with voice
and a camera card at every seat, and bots at three levels so there is always a game to join.

Everything here is original: the name, the skyline-hex logo, the board and piece art, the tile, card and award names,
and all card wording. The rules follow the classic island-settling game's base rules (19-tile island for 3-4 players,
the 30-tile extension with a special build phase for 5-6), so families who know it can play straight away.

## Ways to play

| Goal | What's different |
| --- | --- |
| **10 points** | The official game. The only ranked goal: the Frontier ladder (3-4 players) or the Big Island ladder (5-6). |
| **8 points** | A quicker game. Casual. |
| **12 points** | A longer game. Casual. |

Three to six players. Casual tables can also pick the fixed Starter island (3-4 players) and the Friendly Blackout house
rule (the Blackout can't hit a player with 2 points or fewer). Ranked tables always play the official rules on a random
island. There is no turn timer. Tables have no spectators: only seated players see the board, with voice and cameras.

| Here | Classic name |
| --- | --- |
| Timberland, Quarry, Solar Farm, Farmland, Iron Range, Badlands | forest, hills, pasture, fields, mountains, desert |
| Timber, Concrete, Power, Food, Steel | lumber, brick, wool, grain, ore |
| Road, Town, City | road, settlement, city |
| Venture cards: Grid Crew, Highway Grant, Supply Drop, Hostile Takeover, Landmarks | development cards: knight, road building, year of plenty, monopoly, victory points |
| The Blackout, Longest Highway, Top Crew | robber, longest road, largest army |

## What's in here

| Folder | What it is |
| --- | --- |
| `packages/rules` | The whole game as one pure TypeScript module: island geometry and setup for both sizes, production, the Blackout, building, harbors and bank trades, player trades, Venture cards, awards, the turn director that plays each step with timing for the animations (including the special build phase for 5-6), what each player may see (hands and Venture cards stay hidden), and the three bot levels. |
| `packages/server` | The game server (Node.js + [Colyseus](https://colyseus.io) 0.16): lobby with live table list and chat, tables of three to six with bots, reconnects, autopilot for dropped players, host kick. Sends signed match results to the launcher and hands out LiveKit voice tokens. |
| `packages/client` | The web client (Vite + plain TypeScript, CSS 3D): lobby with quick match, create-table screen, the tilted 3D island (zoom, Fit and drag to pan), trade and harbor panels, Venture cards, camera cards at each seat with Mic and Camera buttons, results, rankings and profile. Landscape on phones. Installs as a web app. The table markup is generated from the design mockup by `tools/art/live.py` into `src/tpl.ts`. |
| `packages/launcher-mock` | A small stand-in for the Game Launcher for local play: sign-in, settings, stats, ladders. |
| `tools/art` | Python generators for the table markup and the launcher art (cover, banner, icon), plus the original JS mockup engine. |
| `deploy/` | Dockerfile (one image: game server + built client) and an optional LiveKit compose file. |

## Run it locally

You need Node.js 20 or newer.

```bash
npm install
npm run dev
```

This starts the dev launcher on :4000, the game server on :2567 and the client on http://localhost:5173. Type a name
to sign in through the dev launcher, then press Find a match. Open a private window with another name to play against
yourself, or press Start to fill the seats with bots.

The game server reads its dev defaults from `packages/server/dev.env` (they match the dev launcher). Copy
`packages/server/.env.example` to `packages/server/.env` to change them. Voice needs a LiveKit server; without one the
game runs fine and the Mic and Camera buttons show as off.

## Test

```bash
npm run build
npm test
```

The rules tests check the island mix, tokens and harbors for both sizes (no 6 next to an 8), setup and road rules,
Longest Highway, discards on a 7, the Friendly Blackout, that hands and Venture cards never leak to other seats, 160
full bot games with the bank balanced, autopilot after a drop, and 30 games played by two people through the action
API. The server tests play a ranked game between three people (signed result reaches the launcher) and a six-seat
casual game against bots.

To regenerate the table markup after changing the generators: `npm run build -w @frontier/rules && python3 tools/art/live.py`.

## Deploy behind the Game Launcher

New Frontier runs as its own container behind the launcher's proxy at `/play/new-frontier/`, the same way as
the other launcher games.

```bash
docker build -f deploy/Dockerfile --build-arg VITE_BASE=/play/new-frontier/ -t new-frontier .
```

The container serves the client and the WebSocket on port 2567 and keeps undelivered results in `/data`. Set
`LAUNCHER_JWKS_URL` (or `LAUNCHER_JWT_SECRET`), `LAUNCHER_API_URL`, `LAUNCHER_RESULT_SECRET` and, for voice,
`LIVEKIT_URL` / `LIVEKIT_API_KEY` / `LIVEKIT_API_SECRET`. See `docs/launcher-sync.md` for the full list.

## Bots

| Level | How it plays |
| --- | --- |
| Rookie | Builds what it can and rarely trades. Good for young players. |
| Builder | Plans its next town or city and trades with the bank and harbors. |
| Tycoon | Trades hard, buys Venture cards and goes after Longest Highway and Top Crew. |

Bots only know what a player at the table would know: never your hand or your Venture cards. Bots may offer you a
trade; you can accept or turn it down.
