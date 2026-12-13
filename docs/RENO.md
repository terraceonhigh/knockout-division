# Landmark renovation: contract

Goal: **sense of place**. Every bomb site on every map is a themed landmark that fills one or two rooms, and its
neighbouring rooms are dressed to match, so a player knows which site they are near from colour, silhouette and
material before reading any text. Mid stays neutral on every map. Layout, doors, spawns and links do not change.

The approved overhead plans (read them for intent and rough placement) are the Design canvas
https://claude.ai/artifact/ADzjiJCLRPxPdmdLuEHvES, page "Every map". The generator with every plan's numbers is
`/private/tmp/claude-501/s/601634545044/scratchpad/gen-reno2.mjs` (positions there are rough sketches, not final).

| Map | Site A (landmark rooms) | Site B (landmark rooms) |
|---|---|---|
| Toy Box (`toybox`) | **Block Castle**: `fort` courtyard with an 8 m keep along its back wall, `glue` = Gatehouse (raised portcullis over the courtyard door), `bridge` = Rampart | **Toy Garage**: `pit` with a 7 m multi-storey car park tower filling its back half, `train` = Car Wash (brushes), `paint` = Spray Booth |
| Bunk Room (`bunk`) | **Dollhouse Tea Party**: a giant open-fronted dollhouse spanning `hallA` (hallway) and `dolls` (parlour: tea table, a squat 3 m teapot with giant teacups, plate dressers); `binA` = its kitchen (stove, dresser) | **Space Camp**: `race` = Launch Pad with a 9 m rocket on a hazard-striped launch table, `hallB` = Mission Control (consoles, globe), `bunk` = Launch Gantry (one desk) |
| Backyard (`yard`) | **Dino Dig**: `sand`, a 16 m T-rex skeleton lying across it (ribs to fight between, skull at the east end), `gutter` = Fossil Tent (striped canvas walls) | **Pedal-Car Garage**: `shed` area, the shed grows into a 5 m garage filling about half of it, pedal car out front; `fence` = chalk Race Lane; `compost` = Petrol Pump |
| Playground (`park`) | **Sandcastle**: `sand`, a 6 m sandcastle of towers and crenellated walls; `benchW` = Moat & Buckets | **Pirate Cove**: `pool`, a pirate ship hull filling the paddling pool plus a raised stern castle (`part:'stern'`), main and fore masts with sails, gangplank off the hull; `benchE` = Treasure Cave |

Toy Box walls (the user's ask: swap letter blocks for dominoes in places, partial paint jobs for uniqueness):
castle side keeps letter blocks with their lower ~55% dipped brick red; Domino Row, Marble Lane, Ink Well, Spinning
Top Hall and the whole garage side become giant standing dominoes; the garage dominoes are grey-washed with
yellow-and-black hazard stripes on part of the run, the car wash's are splashed soap blue, the spray booth's sprayed
pink; Crayon Plaza keeps letter blocks with a green crayon scribble across part of one wall. Use the same tools on
Bunk Room (toybox theme): the dollhouse rooms get wallpaper, the space side gets navy-painted panels/dominoes.

## Data: `maps.js` (owner: maps agent)

### Area dressing: optional `deco` on an area
```js
deco:{
 floor:0xRRGGBB,            // floor top colour (otherwise the theme's floor palette)
 wall:'letters'|'domino'|'wallpaper'|'panel'|'fence'|'canvas',  // wall material; default: letters (toybox), fence (yard);
                            // 'canvas' = striped tent walls with poles (Fossil Tent)
 paint:{color:0xRRGGBB, frac:.55, from:0, to:1},       // partial paint: lower `frac` of the wall height,
                                                     // over the fraction from..to of each wall run's length
 stripes:0xRRGGBB,           // optional hazard stripes (diagonal bands with black) over the painted part
 accent:0xRRGGBB,            // optional second colour the material may use (wallpaper pattern, panel trim)
 roof:'gable'|'canvas'|null  // how to draw this area's `roof` box if the area has `roof:<height>` (existing level feature)
}
```
Extra `paint` keys (added during the build): `side:'n'|'s'|'w'|'e'` limits the paint to the walls on that side of the
area (`n` = -z, `s` = +z, `w` = -x, `e` = +x, the same as the HUD compass); `style:'scribble'` draws a crayon zigzag
instead of a dipped band. `from..to` applies to each wall box separately, so a wall split by a doorway starts again.

Extra optional prop fields read by decor-yard: `door:'x+'|'x-'|'z+'|'z-'` (garage), `flip` (reverse ship bow, pedal car,
pump, chest, lone skull), `lean:'x+'|'x-'|'z+'|'z-'` (rib curve), `variant:'bones'` (fossil bone pile), `sail`/`flag`
(colours). Without them, ribs lean toward the nearest spine, the skull points away from it, the sail spans the nearest
ship and the garage door faces the nearest pedal car.
Also: `flip` on `console` (screens face -z), `stove` and `dresser` (front faces -v); `flip` on `pennant` (flag flies toward -x);
`door` on `castletower` (default `z+`); `variant:'finish'` on `chalk` (a chequer band); `part:'stern'` on `ship` (a separate,
taller stern-castle piece that turns its back on the nearest hull). `color` is honoured by `cup`, `bucket` and `pot` too.
A raised floor (book bridge) in an area with `deco.floor` uses that colour and a darker shade for its books (rampart, gantry).
`roof:<metres>` on an area is an EXISTING level.js feature (a solid slab at that height over the area). Use it for an
indoor landmark room (dollhouse, fossil tent) only where it helps, at >= 5 m so it never blocks jumps or grenades
badly; then set `deco.roof` so it is drawn in theme.

Area `label`s may be renamed to the themed names (they are the callouts in chat and the HUD). Keep every area `id`.

### Landmark pieces: props with new `kind`s
A prop is `P(kind,x,z,w,d,h,{y,color,label})`: an axis-aligned collision box centred on x,z, `w` along x, `d` along z,
from `y` (default the floor) up `h`. **The collision box is the truth**: the visual must fill it and stay inside it,
except purely decorative parts above `y0+2.6` (flags, sails, roof eaves, rocket fins) which may overhang by up to
1.5 m. Nothing decorative may stick out below 2.6 m, so the player never snags on something they can't see.
Landmarks are made of several pieces so there is room to fight around and between them.

`color` (optional) is the main colour; each builder has a sensible default. Long pieces orient along their long axis.

| kind | file | what it is | typical size (w×d×h m) |
|---|---|---|---|
| `keep` | decor-toy | castle keep: block tower with battlements, arrow slits, a flag on top | 6×8×8 |
| `tower` | decor-toy | small castle tower, round-looking, cone roof | 2×2×4.5 |
| `battlement` | decor-toy | low crenellated castle wall (cover) | 4×.8×1.3 |
| `portcullis` | decor-toy | raised gate grille; placed ABOVE a doorway with `y` >= 2.4, spanning it | 4×.3×1.2 |
| `pennant` | decor-toy | flag pole with a triangular pennant | .2×.2×4 |
| `carpark` | decor-toy | multi-storey toy car park: shuttered ground storey, open upper decks with cars, roof P sign | 4×19.6×7 |
| `car` | decor-toy | toy car (cover) | 1.3×2.4×1 |
| `cone` | decor-toy | traffic cone | .6×.6×.9 |
| `brush` | decor-toy | car-wash brush: tall fluffy cylinder on a frame | 1.4×1.4×3 |
| `paintcan` | decor-toy | paint can with drips (cover) | 1.2×1.2×1.2 |
| `domino` | decor-toy | free-standing giant domino (cover) | .6×2×3.6 |
| `teapot` | decor-toy | giant squat teapot (landmark); proportions are clamped, not stretched: long axis = spout to handle | 3.3×5.6×3.3 |
| `teacup` | decor-toy | giant teacup on a saucer; a long box makes a row of cups | 1.4×1.4×1 |
| `dresser` | decor-toy | plate dresser (takes `flip`; front faces +v) | 3×.9×2.6 |
| `teatable` | decor-toy | low round-ish tea table with cloth | 5×3×1 |
| `stove` | decor-toy | toy kitchen stove with a mini teapot kettle and a pan (takes `flip`) | 2×1.2×1.6 |
| `washlane` | decor-toy | flat wet car-wash lane with hazard edges (walkable) | 13×2.4×.04 |
| `rocket` | decor-toy | rocket on its pad: body, nose cone, fins (fins may overhang above 2.6 m) | 4×4×9 |
| `console` | decor-toy | mission control desk with screens and buttons (cover) | 4×1.2×1.2 |
| `planet` | decor-toy | planet/moon ball on a short stand | 2×2×2 |
| `trex-rib` | decor-yard | one side of a rib: a tall bone curving inward at the top | .5×.5×5 |
| `trex-spine` | decor-yard | horizontal backbone with vertebra bumps, placed high (`y` >= 4) | 14.6×1.4×1.2 |
| `trex-skull` | decor-yard | the skull, jaws and teeth (cover); draws a neck up to a nearby spine | 3.1×2.2×2.6 |
| `fossil` | decor-yard | slab with a fossil imprint, or a bone pile | 2×3×1 |
| `egg` | decor-yard | dinosaur egg | 1×1×1.2 |
| `garage` | decor-yard | the shed-turned-garage: walls, roll-up door, sign | 9×14×5 |
| `pedalcar` | decor-yard | red pedal car | 1.6×2.6×1.1 |
| `pump` | decor-yard | toy petrol pump | 1.4×1×2 |
| `chalk` | decor-yard | flat chalk race marking on the ground (h .02, walkable) | 40×.4×.02 |
| `castletower` | decor-yard | sandcastle tower: bucket-shaped, ridged, flag | 3×3×6 |
| `castlewall` | decor-yard | sandcastle wall with crenels | 6×1.2×2 |
| `moat` | decor-yard | flat blue water strip (h .05, walkable) | 8×2.4×.05 |
| `spade` | decor-yard | toy spade stuck in the sand | .6×.4×1.6 |
| `ship` | decor-yard | pirate ship hull, deck rim, portholes, cannons (cover, too tall to climb); `part:'stern'` = stern castle (5×4.5×2.9) | 5×12.5×1.8 |
| `mast` | decor-yard | mast with crow's nest and a sail turned 40° to the hull; the sail may overhang above 2.6 m | .8×.8×7 |
| `gangplank` | decor-yard | walkable plank (h <= .2) | 6×1×.15 |
| `chest` | decor-yard | treasure chest with gold spilling out | 2.4×1.6×1.2 |
| `barrel` | decor-yard | barrel | 1.2×1.2×1.4 |
| `firetruck` | decor-town | ladder fire truck: red body, cab, lockers, ladder rack, six wheels (cover); `flip` | 2.4×3.7×2.4 |
| `hosetower` | decor-town | brick hose-drying tower with a bell cupola and a red roof | 2×2×8 |
| `firepole` | decor-town | brass fire pole on a red landing mat | .3×.3×5.6 |
| `hydrant` | decor-town | fire hydrant | .6×.6×.9 |
| `tollbooth` | decor-town | toll booth with a raised red-and-white barrier arm | 1.4×3.6×2.8 |
| `abutment` | decor-town | concrete pier/parapet with a hazard band (keeps walkers on a ramp's upper half) | .5×4×4.4 |
| `trafficlight` | decor-town | traffic light on a pole | .5×.5×4 |
| `lamppost` | decor-town | street lamp | .5×.5×4.2 |
| `island` | decor-town | low roundabout island: kerb ring, grass, flowers (walkable) | 5×5×.4 |
| `dashes` | decor-town | flat dashed lane line (h .02, walkable); the road colour is the area's `deco.floor` | .25×20×.02 |
| `zebra` | decor-town | flat zebra crossing (h .02, walkable) | 5×1.4×.02 |
| `bays` | decor-town | flat parking-bay lines with a P per bay (h .02, walkable) | 5.2×1.2×.02 |
| `bus` | decor-town | toy city bus (cover); `flip` | 2.2×5.6×2.4 |
| `busshelter` | decor-town | bus shelter: glass back, roof, bench | 3.4×1.2×2.6 |
| `signpost` | decor-town | square street sign with the prop's `label` letter (default P) | .5×.5×2.8 |
| `mountain` | decor-town | play mountain with peaks, snow caps, firs and tunnel-mouth arches; a ghost on a tunnel roof | 8×28×9 |

decor-town also exports `looks`, drawn instead of the default: a ramp link with `look:'ladder'` (fire-truck ladder), an area
with `deco.roof:'tunnel'` (rock ceiling with lamps) and a raised area with `deco.slab:'slab'` (concrete deck, road-grey
top, `deco.accent` fascia). `deco.track:false` on the mid area turns off the toy box's train track across it.
Playset Town also uses `deco.wall:'brick'` (the yard shed's red board courses) on the toybox theme for its fire-station zone.

The existing kinds stay (block, crayon, book, cup, bucket, pot, ball, train, track (no map uses it now; mesh.js draws it as a crate), plank, table, bench, sandbox,
hose, post, shed, basket, bottle). A builder may add other kinds if the maps agent asks for them; record them here.

## Rendering (owners: look agents)
- `mesh.js` calls `DECOR[kind](ctx,b,prop)` for these kinds. `b` is the collision box `{x0,y0,z0,x1,y1,z1}`; `prop` is
  the maps.js prop (with `color`, `label`). `ctx` = `{T,B,D,box,slices,book,letterBlock,crayon,hash,pick,ABC,S,yard,
  ground,level,BLANK,INK,NAVY,WOOD,CREAM,GOLD,STEEL}`: `B.add(color,x,y,z,w,h,d,shape,rot,{line,cells,fill})` bakes a
  primitive with ink outline (shapes: box tube cone ball taper hex wedge disc tri ring star, see `geo()` in mesh.js), `box(c,b,o)`
  fills a box, `D` is the decal baker (no outline). Everything is merged into one mesh: no per-piece materials, no
  textures beyond the atlas, no lights, no animation.
- Comic toon look: chunky readable shapes, 2-3 flat colours per piece plus ink outlines (`line` .02-.04), slightly
  exaggerated proportions. Silhouettes must read from 30 m away and from above.
- `decor-toy.js`: plus `mesh.js` itself for the area `deco` (floor colour, wall materials letters/domino/wallpaper/panel,
  partial paint, hazard stripes, themed roofs) on BOTH themes (yard fences take `paint` too).
- `decor-yard.js`: only its own kinds.
- Keep the triangle count sane: a whole map should stay within ~2x today's level mesh.
- No z-fighting. Two parts of different colour (an outline counts as a part, in ink) must never share a face plane
  where they overlap, nor sit within a few mm of it: at 60 m the depth buffer can't tell faces 5 mm apart. Flat detail
  (bands, trims, tiles, lids, decals) stands at least `STANDOFF` (1 cm, exported by `mesh.js`) off what it lies on,
  measured from the outermost of fill and outline on each side: a band on a body is 1 cm proud of it, a piece whose
  outline is .035 thick stands .045 off a neighbour's face. Ends follow the same rule: inner parts stop short of their
  frame's ends rather than ending flush with them, and a part never ends exactly where another starts on the same face.
  A face may lie flat on another only where it is buried (inside a solid box, cylinder or wedge, or under the
  ground). mesh.js keeps a landmark's sides and the steps' and ramps' sides off any wall or rail beside them, and
  out from under a deck (`offWalls`), and trims walls that share space (`wallFaces`); builders only need to keep their
  own parts apart. `node tools/zfight.js [map]` lists any fights with the source line of each part, and look.test.js
  fails on any on every map and a few generated arenas.

## Rules for everyone
- File ownership is exclusive (see your brief). Do not edit others' files; ask in your result instead.
- Tests must stay green: `node build.js && npm test`. Tests are network-free.
- Bomb sites: keep a clear disc of radius >= 3.5 m around each site centre (plant spot) and keep every doorway line
  clear (level.test.js checks props against doorway-to-doorway lines).
- Original designs only (no recreation of real products or games).
