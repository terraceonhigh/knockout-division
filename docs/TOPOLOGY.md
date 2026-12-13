# Map topology notes: patterns from competitive tactical shooters

Notes for future maps. This file takes **topology patterns** from the well-known Counter-Strike and Valorant
defusal maps: how many lanes there are, where mid feeds, how rotations are shaped, and which special
connectors they use. It does not copy any real map's layout, proportions or landmarks. The graphs in the
second half are original, written in the same vocabulary as `maps.js`, so any of them can be laid out
later with `A()` and `L()` and checked against `level.test.js`.

## Vocabulary

- **Lane:** a main attacker route to a site. A **connector** joins two lanes or a lane to mid. A
  **choke** is the narrow last doorway into a site.
- **Rotation:** moving between sites. Defenders must rotate faster than attackers can cross. In our
  timing bands that means rotation takes 7–13 s at 6 m/s, while attackers take 8.4–23.4 s to reach a site.
- **Heaven / hell:** a raised spot overlooking a site, and the low ground under it.
- **Lurk route:** a slow, quiet path that comes out behind the defenders' rotation.
- **Retake route:** how defenders come back into a lost site, usually from their spawn side.

## Patterns worth taking

| # | Pattern | Where it shows up (by type, not layout) | What it does for play |
|---|---|---|---|
| P1 | **Three lanes, mid feeds both sites.** A long lane to A, a tunnel lane to B, and a mid whose connectors reach both. | Most classic defusal maps | Mid control decides the round. Splits and fakes have somewhere to go. This is what Toy Box and Bunk Room already are. |
| P2 | **Two lanes, no mid, one-way shortcuts.** Rotation goes through one-way links (teleporters, drop chutes), so the defender's rotation is not the attacker's. | Two-lane maps with teleports | Fast, readable rounds. Fakes are strong because sound gives the rotation away. |
| P3 | **Three sites.** A/B/C with a mid lane into the central site B. | Three-site maps | Defenders are spread thin, so attackers win on information. Needs `siteC` support. |
| P4 | **Stacked sites.** One site directly above the other, linked by a hatch or drop and a vent. | Vertical maps | Defenders rotate vertically in seconds. Attackers fight about sound and timing more than lanes. Our engine already stacks areas. |
| P5 | **H-shape.** Attackers can arrive from both ends of the map; the defender spawn sits in the middle between the sites. | Split-spawn maps | No safe rotation. Defenders watch both directions. Needs a second attacker spawn cluster and the DE spawn grid split in two. |
| P6 | **Closable doors in mid.** A door either side can shut (a toy gate, a drawbridge) that blocks movement but lets sound through. | Maps with mid doors | Mid control becomes a decision rather than a gunfight. Needs a `gate` link that toggles. |
| P7 | **Ropes and ladders to heaven.** One-way or slow vertical links to a raised site position. | Vertical-mid maps | Rewards holding high ground. Our `stairs` link nearly covers this; a ladder link would be faster to climb than to walk. |
| P8 | **Lurk connector into the defender spawn side.** A long route that comes out behind a site, not into it. | Many maps | Punishes over-rotation. Our bots already lurk; they need a route that rewards it. |
| P9 | **Ramp-under-bridge mid.** Mid has a bridge over it and a tunnel under it, two levels that cross. | Classic mid designs | Mid can be fought on two floors. Toy Box's Book Bridge is a light version. |

## What our engine has, and what each pattern needs

| Feature | Have it? | Needed by |
|---|---|---|
| Stacked areas, `drop`, `ramp`, `stairs`, `rail` | Yes | P4, P7, P9 |
| Two sites, DE spawn grids, TDM clusters | Yes | P1, P2, P4, P6, P8, P9 |
| One-way link (chute or slide, playable down only) | Nearly: `drop` is one-way but only vertical | P2 (a horizontal `chute`, or a "teleport" toy tube that moves you between two areas) |
| Third site `siteC` | No: `world`, `bots.js` geo, HUD and tests assume A/B | P3 |
| Two attacker spawn clusters in DE | No: DE spawns come from `spawn0` | P5 |
| Toggle gate link (blocks movement, not sound or sight) | No | P6 |
| Ladder link | No (stairs are a ramp of steps) | P7 (optional) |
| Conveyor belt (area option `belt:{dir,speed}`, a one-way fast lane) | Yes | P2 (a belt lane works as a horizontal `chute`), P8 |
| Car lift (link kind `lift`, timed platform between floors) | Yes, never the only way up (unclocked walkers can't ride it) | P4, P7 |

Cheapest next maps are those needing nothing new: G1, G4 and G9 below. G2's one-way chutes can now be belt lanes
(fast with the belt, slow against it; bots treat them as one-way). G4's vent and G7's climb can add a car lift beside
the stairs. G3, G5 and G6 need engine work.

## Graphs (original layouts)

Notation is the same as `maps.js`. Tags: `spawn0` attackers, `spawn1` defenders, `siteA`, `siteB`, `mid`.
Links: `open`, `door`, `ramp`, `stairs`, `drop` (one way, down), `lift` (timed platform; see SPEC). Areas may carry a
`belt`. Target times are at 6 m/s, from the walker
test's point of view.

### G1. "Train Set" (P1 + P9): three lanes, mid crosses under a bridge

```mermaid
graph LR
  S0[spawn0 Station Hall] --> L[Long Track]
  S0 --> M[mid Turntable]
  S0 --> T[Tunnel]
  L --> A[siteA Signal Box]
  T --> B[siteB Engine Shed]
  M -- connector --> CA[Footbridge, upper]
  M -- connector --> CB[Coal Yard]
  CA -- drop --> A
  CB --> B
  CA -. over .- M
  S1[spawn1 Ticket Office] --> A
  S1 --> B
  S1 --> R[Platform rotate] --> A
  R --> B
```
- Attackers to A by Long Track ~14 s; to B by Tunnel ~12 s; through mid to either ~16 s.
- Defenders to A ~6 s, to B ~5 s; rotating by Platform ~10 s.
- The footbridge (upper) crosses over the Turntable: two-level mid. The drop from the footbridge into A
  is a one-way entry attackers can use, but defenders can't use it to come back.

### G2. "Marble Run" (P2): two lanes, one-way chutes

```mermaid
graph LR
  S0[spawn0 Start Ramp] --> LA[Left Run] --> A[siteA Bell Tower]
  S0 --> LB[Right Run] --> B[siteB Funnel]
  A -- chute (one way) --> CB[Catch Tray] --> B
  B -- chute (one way) --> CA[Catch Tray 2] --> A
  S1[spawn1 Marble Bag] --> A
  S1 --> B
  S1 --- H[Hookah Gallery] --- A
  H --- B
```
- No mid. Chutes are one-way horizontal slides: fast (~4 s) but loud and visible.
- Defenders rotate by Gallery in ~9 s. Attackers can use a chute after taking one site, to hit the
  other site from inside.
- New: `chute` link kind (one-way, horizontal or sloped, with a speed boost and a sound cue).

### G3. "Building Blocks" (P3): three sites

```mermaid
graph TB
  S0[spawn0 Toy Chest] --> LA[A lane] --> A[siteA Block Tower]
  S0 --> MB[mid Ramp] --> B[siteB Puzzle Mat]
  S0 --> LC[C lane] --> C[siteC Train Yard]
  MB -- connector --> LA
  MB -- connector --> LC
  S1[spawn1 Shelf] --> A
  S1 --> B
  S1 --> C
  A --- G1[A-B link] --- B
  B --- G2[B-C link] --- C
```
- Defender spawn is equally close (~6 s) to all three sites. A to C rotation goes through B (~14 s), so
  the outer sites are lost quickly once attackers commit.
- New: `siteC`, three-site plant, bot geo for three sites, HUD and minimap letters.

### G4. "Bookshelf" (P4): stacked sites

```mermaid
graph TB
  S0[spawn0 Floor Rug] --> LU[Stair Books, up] --> A[siteA Top Shelf, y=UP]
  S0 --> LL[Under Shelf] --> B[siteB Bottom Shelf, y=0]
  S0 --> Y[Yard: open floor] --> B
  Y -- ramp --> A
  A -- hatch drop --> B
  B -- vent stairs --> A
  S1[spawn1 Desk] --> A
  S1 --> B
```
- A sits directly over B. Defenders rotate by the hatch (down, ~3 s) or the vent stairs (up, ~6 s).
- Attackers hear the other floor through it, so the fight is about sound and timing.
- Uses only existing kinds (stacked areas, drop, stairs, ramp). It needs a clearance of ≥2.4 m under A,
  as `level.test.js` checks.

### G5. "Seesaw" (P5): attackers from both ends

```mermaid
graph LR
  S0a[spawn0 Left Box] --> LA[Left Run] --> A[siteA]
  S0a --> LM1[Left Mid] --> M[mid Seesaw]
  S0b[spawn0 Right Box] --> LB[Right Run] --> B[siteB]
  S0b --> LM2[Right Mid] --> M
  S1[spawn1 Pivot, centre] --> A
  S1 --> B
  S1 --> M
  S0a -. long tunnel .- S0b
```
- Attackers split between two spawn clusters and can regroup through a long tunnel (~20 s).
- Defenders sit in the middle and must watch both directions.
- New: two DE attacker spawn clusters, a spawn grid split per round, and bot plans that know which half
  each squad starts in.

### G6. "Drawbridge" (P6): closable gates in mid

```mermaid
graph LR
  S0[spawn0 Gatehouse] --> L[Moat Walk] --> A[siteA Tower]
  S0 --> M[mid Courtyard] -- gate --> A
  M -- gate --> B[siteB Stables]
  S0 --> T[Cellar] --> B
  S1[spawn1 Keep] --> A
  S1 --> B
  S1 --> M
```
- Each courtyard gate is a lever-operated drawbridge or portcullis: closed blocks movement (not sound
  or sight through the bars), open it's a door. Either team can toggle it; it takes ~1.5 s with a loud
  clank.
- New: a `gate` link kind with a state, a use key, a collider toggle, rebuilt routing when it changes,
  and bot logic to open and close it.

### G7. "Climbing Wall" (P7): ladders to heaven

```mermaid
graph LR
  S0[spawn0] --> L1[Lane 1] --> A[siteA]
  S0 --> M[mid Wall] -- ladder --> H[mid Heaven, y=UP]
  H -- drop --> A
  H -- drop --> B
  S0 --> L2[Lane 2] --> B[siteB]
  S1[spawn1] --> A
  S1 --> B
  S1 -- stairs --> H
```
- Whoever holds mid heaven can drop into either site. Attackers get up slowly by ladder; defenders reach
  it by stairs from their side.
- New: optional `ladder` link (climb speed, no shooting while climbing). Stairs work as a stand-in.

### G8. "Laundry Chute" (P8): a lurk route behind B

Add-on for any P1 map: a long, narrow route from the attacker side that comes out **behind** site B,
on the defenders' retake path, taking ~22 s (top of the attacker band).

```mermaid
graph LR
  S0[spawn0] --> LK[Chute lurk, long] --> RB[Defender rotate behind B]
  RB --> B[siteB]
  RB --> S1[spawn1]
```

### G9. "Tree House" (P1 + P9, yard theme)

```mermaid
graph LR
  S0[spawn0 Garden Gate] --> L[Hedge Walk] --> A[siteA Vegetable Patch]
  S0 --> M[mid Lawn]
  M -- ramp --> TH[Tree House deck, y=UP]
  TH -- drop --> A
  TH -- rope bridge --> TB[Shed Roof, y=UP]
  TB -- drop --> B[siteB Pond]
  S0 --> D[Drainpipe Tunnel] --> B
  S1[spawn1 Back Door] --> A
  S1 --> B
  S1 --> TB
```
- Mid has two levels: the lawn and the tree house with its rope bridge. Defenders reach the shed roof from
  spawn, so the high ground over B is theirs by default. Attackers who take the tree house can drop
  into A or cross toward B.
- Uses only existing kinds.

## Checklist when building one of these

1. Lay out the areas with `A()` on a grid of 2 m steps. Keep site areas ≥ 6×6 m with a 3.5 m clear disc
   around the plant spot.
2. Run `node --test level.test.js`: tags, timing bands, reachability, walkers, no spawn-to-spawn sight,
   ramp slopes, doorway-line props.
3. Run `node --test bots.test.js` for the map. Bots must plant, rotate and not get stuck.
4. Run the balance sweep (`$TMPDIR/strat/make.sh` with `balance.mjs`). Aim for an attacker win share
   between .40 and .65 with the contender preset.
5. Dress it per `docs/RENO.md`: two landmark sites, neutral mid, wall materials per zone.
