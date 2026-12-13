# Knockout Division: rebuild contract

Repo: /Users/terrace/Projects/Toys/knockout-division (plain ES modules, no bundler, no npm deps).
Three.js r179 is vendored: `import * as T from './vendor/three.js'` (full namespace export, includes MeshToonMaterial etc.).
`node build.js` inlines every `./x.js` import into the standalone Knockout.html. Only relative `./*.js` imports are allowed.
`npm test` = `node --test` (tests must be network-free and must not need a browser or WebGL).
Style: match the existing terse code (1-space indent, no semicolons where avoidable, small functions, short comments only where non-obvious).
Never edit files you do not own (see owners below). Other agents edit the same working tree in parallel.
Do not commit, stash, reset or otherwise modify git state.

## Pitch

An arcade CoD/CS shooter where wind-up robot boxers fight in **comic-book toy scenes**:
inside a giant toy box (wooden alphabet blocks, crayons, a book bridge, a train track)
and out in the backyard (sandbox, garden hose, picnic table, shed, treehouse, fence planks).
Comic look: toon shading (MeshToonMaterial + 3-step gradient), black ink outlines (inverted-hull
BackSide meshes or EdgesGeometry), bold flat colors, sky/halftone backdrop, onomatopoeia
bursts (POW!, BOING!, K.O.!) as sprites on hits/KOs.
Maps are ORIGINAL layouts. Do not reproduce any real game's map (no Dust 2 copies, no real callout names), but they
must use vertical stacking: e.g. an upper walkway (book bridge / treehouse deck) that passes directly
over a lower spawn or corridor, with drop-downs, ramps and stairs between levels.

Modes: **DM** (free-for-all, 10 robots, first to 30), **TDM** (5v5, first team to 50),
**DE** (5v5 defusal, real bomb, first to 7 rounds, swap sides after round 6).
Objective modes (rules in modes.js, props in modeprops.js, tests in modes.test.js), 5v5 with TDM spawns: **Fort Flags** (domination, three pillow forts), **Band Hill** (king of the hill on the marching band) and **Steal the Teddy** (capture the flag).
Per-map balance data lives in modes.js (OBJ_SPAWNS, HILL_ROUTES and HILL_START, TEDDY_HOMES); modes.test.js plays each map
from both spawn sides and checks neither side runs away with it.
Killstreaks in DM/TDM and the objective modes (3 paper plane, 5 jack trap, 7 mega glove). Economy + buy menu in DE.
Movement and audio must FEEL good: responsive acceleration, satisfying jumps/landings/slides, punchy weapon audio,
positional sound you can actually play by (footsteps through floors are muffled, above/below is readable).

## Conventions

- Meters, Y up. Entity `y` is FEET height. Eye height 1.55 standing, 1.05 crouched.
- Yaw: forward = (sin yaw, 0, -cos yaw); right = (cos yaw, 0, sin yaw). Camera: `rotation.set(pitch, -yaw, 0, 'YXZ')`.
  Pitch > 0 looks up. Mouse right increases yaw.
- Teams: 0 and 1. In DM every entity has its own team id === 100+id (so `p.team!==q.team` means enemy everywhere).
  TEAM_COLORS = [0x197cff (blue), 0xf23222 (red)]. In DM, the player is red and bots get distinct palette colors.
  **The player's first-person glove and gun accents use the player's own color (team color in TDM/DE).**
- DE: `attack` (0 or 1) is the team carrying the bomb. Player is team 0.

## Entity shape (owned by main.js; other modules read/write the listed fields)

```
p = { id, name, team, bot:boolean, color,
  x,y,z, vx,vy,vz, yaw, pitch, onGround, crouch:0..1, sliding:seconds, height (1.8 standing .. 1.25 crouched),
  hp, armor, alive:boolean, dead:seconds-since-KO, kills, deaths, streak, best, cash, kit:boolean,
  slot:'pistol'|'primary'|'nade', punchT, punchCd (middle-click/T quick punch timers), weapons:{pistol:id, primary:id|null, nades:[kinds]},
  ammo:{[weaponId]:{mag,reserve}}, cd, reload, cycle, recoil:{pitch,yaw}, kick, firedT, hurtT, lastHurtBy,
  hasBomb:boolean, progress (plant/defuse seconds),
  input:{move:{x,z} world-space desired dir (len<=1), sprint, crouch, jump, fire, aim, use, yaw, pitch, slot, reload, throw, punch}
     // bots write input; the player's input comes from keyboard/mouse. The SAME physics/weapons code runs both.
  brain:{...}  // bots.js private
  model:{...}  // robots.js object
}
```
`world` passed to bots each tick: `{level, mode, players, me, now, attack, bomb:{carrier, x,y,z, dropped, planted, site, fuse, defuser},
round, roundTime, buyTime, heard:[{x,y,z,kind,team,t}] (recent sounds), buy(p,id), throwNade(p,kind), say(team,msg)}`.

## Modules and APIs

### level.js + maps.js (owner: Level agent; tests: level.test.js)
`compile(graph) -> level`. Graph format:
```
{ name, theme:'toybox'|'yard', wall:3.6,
  areas:[{id, x0,z0,x1,z1, y /*floor top*/, thick:0.35, label /*callout e.g. 'Book Bridge'*/,
          tag?:'spawn0'|'spawn1'|'siteA'|'siteB'|'mid', rail?:true /*open edges get 1.1m rails, not walls*/,
          roof?:number /*optional ceiling height for tunnels*/ }],
  links:[{a,b, kind:'open'|'ramp'|'stairs'|'drop'|'door', x0,z0,x1,z1 /*portal footprint*/ }],
     // open = same height opening on a shared edge; ramp/stairs = sloped footprint joining two heights;
     // drop = one-way edge from higher area a down to lower area b (no wall/rail on that edge segment)
  props:[{kind:'block'|'crayon'|'book'|'cup'|'ball'|'train'|'bucket'|'pot'|'plank'|..., x,z,w,d,h, y?, label?}],
  spawns?:{0:[{x,z}], 1:[...], dm:[...]} }
```
Movers (data-driven; compile() throws a descriptive Error on bad data):
- **Conveyor belt**: area option `belt:{dir:'x+'|'x-'|'z+'|'z-', speed=3.5, x0?,z0?,x1?,z1?}` (or a list of them). No rect =
  the whole floor; a rect must lie inside the area. `0 < speed < WALK` (physics.js, 6.5: you can always walk against it). Grounded robots
  are carried at `speed` (walk 6.5 with the default 3.5 belt = 10 m/s, against it = 3); jumping keeps the push in the air. Dropped bombs
  and settled nades ride it too (`level.carry`). Routing counts belt legs by time at 6 m/s (with it ~0.63x, across
  ~1.2x, against ~2.4x), so a belt lane is a one-way fast route.
- **Car lift**: link `{a,b,kind:'lift', x0,z0,x1,z1, wait=3, speed=1.4, phase=0, label?}`. The footprint lies inside the
  lower area (>= 1.6 m each way, >= 1.3 m of lower floor beyond its low side, no slab, low roof or solid prop over it)
  and its high side touches the upper area (as with ramps; `axis/sign` override). The platform is the top of a solid
  column over the whole footprint (nobody can be under it, so nobody is crushed); cycle = wait at bottom, eased rise
  (height/speed s), wait at top, sink. A rail-like gate (shots pass, players and nades don't) shuts the top opening
  unless the platform waits there. Bots route through it with cost = path + (cycle/2 + travel) * 6 m, wait at its stop
  until it arrives and ride it. `pathLength` stays geometric (meters walked + the rise).
- **Clock**: lift height is a pure function of time. `level.setTime(world.now)` (main.js each tick; bots.js think/team)
  drives it and returns `{type:'clunk',x,y,z,end}` when a platform reaches a stop. Before the first setTime (e.g. the
  level.test.js walkers) lifts sit at the bottom, the top opening is an open drop, and routing never goes UP a lift:
  **a lift must never be the only way up**.
Compiled extras: `belts:[{x0,z0,x1,z1,y,dir,speed,vx,vz,area}]`, `lifts:[{x0,z0,x1,z1,y0,y1,axis,sign,wait,travel,cycle,
y,end,box,gate,link,lo,hi}]`, `beltAt(x,y,z)`, `liftPhase(lift,t?) -> {y,end:'bottom'|'top'|null,left}`, `setTime(t)`,
`liftUnder(x,z,y,r)`, `carry(obj,dt,off=0) -> unsupported`. Boxes gain kinds `'lift'` (the column, walkable top) and
`'gate'`. route() tags lift waypoints `w.lift={lift,end,board?,wait?}`; bots.js `liftStep()` turns that into walk or wait.
Rendering: decor-movers.js (belt surface with scrolling chevrons, one mesh per belt; lift column, hazard-rimmed platform,
posts with crank cog, arrow sign and swinging gate arm), animated by `buildLevel(...).userData.update(dt)`. Sound: cue
`clunk` at each stop; `hums.belt` (cues.js, played with `play.loop('belt')`) is a quiet rumble scaled by the watched
robot's distance to the nearest belt.
Compiled level exposes:
- `areas, links, props`, `boxes`: solid AABBs `{x0,y0,z0,x1,y1,z1,kind:'floor'|'wall'|'rail'|'prop'|'roof', area?, prop?}`
  (floor slabs span y-thick..y, so a stacked upper area is a ceiling for what is below it).
- `ramps`: `[{x0,z0,x1,z1,y0,y1,axis:'x'|'z',sign:1|-1,kind:'ramp'|'stairs',link}]` (stairs = ramps for physics, stepped visually).
- `STEP=0.45`; `groundAt(x,z,y,r=0.35)` -> top of the highest walkable surface (floor, ramp, prop top) at or below `y+STEP`
  within radius r, or -Infinity over void.
- `move(p, dx, dz, r=0.35)`: horizontal slide-move with collision for the vertical span [p.y+STEP, p.y+p.height];
  auto step-up onto surfaces <= STEP; never into void (unless across a drop link edge), never outside bounds. Mutates p.x/p.z.
- `ray(a, b)` -> t in [0,1] of first solid hit on segment a->b ({x,y,z}), 1 if clear.
- `clear(p, q)` -> eye-to-eye or eye-to-chest visibility. `canSee(p, point)`.
- `areaAt(x,y,z)` -> area containing (x,z) whose floor is the highest <= y+STEP (or null).
- `route(p, target)` -> next waypoint `{x,y,z}` toward target (graph path over areas via portals; drops one-way). Cached; cheap.
- `pathLength(a, b)` meters along the area graph. `sites`: `[{name:'A',x,y,z,r:2.6,area},{name:'B',...}]`.
  `spawnPoints(team|'dm')`, `randomPoint(rng?)`, `callout(x,y,z)` -> area label, `levels` (distinct floor heights), `bounds`.
- `fromGrid(seed, de)` converts the existing seeded `arena()` (arena.js) into a flat graph so the "Random" map still works.
  Do NOT change arena.js or arena.test.js.
`maps.js`: `export const maps=[{id:'toybox',name:'Toy Box',graph},{id:'yard',name:'Backyard',graph},...]`, >= 2 hand-authored
original maps, both DE-capable: 2 sites, 2 spawns, mid, 3 lanes, at least one area stacked directly over another walkable area
(>= 2.4m clearance), drops and ramps/stairs. Balance: attackers reach each site in ~12–18 s, defenders in ~5–9 s; rotating A<->B
through defender side ~10 s; through mid faster but exposed.

### physics.js + weapons.js (owner: Feel agent; tests: physics.test.js, weapons.test.js)
`step(p, dt, level) -> events[]` applies `p.input`: ground accel + friction, air control, walk 6.5 (no sprint) / crouch 2.6 /
ADS 3.0, jump with coyote 0.1s and buffer 0.12s (v 6.2, gravity 19),
step-up via level, falling onto stacked floors, smooth crouch height. Events `{type:'step'|'land'|'jump'|'slide', x,y,z, hard}`.
Camera feel data on p: `bob`, `landKick`, `sway`. `separate(players, level)` pushes overlapping robots apart.
`WEAPONS` keyed by id {name, slot, price, mag, reserve, rate, dmg, head, pellets, spread, adsSpread, moveSpread, airSpread,
recoil:{up,side,recover}, reload, range, falloff, auto, zoom, sound, killReward}. Toy-themed original names:
'glove' (not a slot: the middle-click/T quick punch via `punch()`, 100 dmg uppercut), 'popper' (pistol, free), 'buzzer' (SMG), 'ratchet' (rifle: semi-auto with a
0.52 s cycle; 'clack' cue at 0.12 s and 'latch' at the end, exposed as `cycleEvents`), 'clapper' (shotgun, 9 pellets in a
circular pattern rotated per shot, falloff with range), 'longspring' (sniper, zoom, one-shot body above some range),
nades: 'firecracker' (frag), 'talc' (smoke), 'flashcap' (flash).
`fire(shooter, level, targets, rng=Math.random) -> {hits:[{target,dmg,head,point,dist}], tracers:[{a,b}], impacts:[{point}]}`:
3D hitscan from the eye along yaw/pitch + spread + recoil. Hitboxes: body box (feet..1.42, half-width .42) and head box
(1.42..2.05, half .36), scaled by crouch. Head hit = head multiplier. Occlusion via level.ray. Bots use the same fire().
`throwNade(p, kind) -> nade`, `stepNade(nade, dt, level) -> events` (bounce, fuse, 'boom'|'smoke'|'flash' with radius).

### robots.js + mesh.js + fx.js (owner: Look agent)
`makeRobot(T, color) -> model` toon wind-up boxer (keep the silhouette of the old main.js `robot()`), outlined, coil-spring neck,
wind-up key on the back that spins while alive. `animateRobot(model, p, t, dt)`: walk cycle from speed, crouch, aim pitch,
muzzle flash on p.kick, **spring-neck KO**: `pop=1.15*(1-exp(-5s)*cos(17s))` head lift with the coils stretching,
wobble `head.rotation.z=sin(13s)*.45*exp(-1.6s)`, body topples after ~0.6 s (s = seconds since KO).
`makeViewModel(T, color) -> {group, setWeapon(id), update(p, dt, aimT)}`: first-person glove + each weapon, tinted with `color`.
`buildLevel(T, level, theme) -> THREE.Group` + `setupScene(T, scene, theme)`: toy box = alphabet-block walls with letters, felt
floor, crayon pillars, book-stack bridge, train track; yard = grass, fence-plank walls, sandbox, hose, flower pots, shed,
treehouse deck on posts, sky with clouds. Stairs as steps, ramps as planks, rails, A/B site decals, spawn decals. Instanced where possible.
`createFx(T, scene) -> {tracer(a,b,color), impact(point,color), burst(point,text,color), ko(point,color), smoke(point,r,t),
boom(point), update(dt), clear()}` with pooled objects and comic onomatopoeia sprites.

### hud.js (owner: HUD agent)
`drawHud(ctx, w, h, view)`; `view` is a plain object built by main.js. Document its exact fields at the top of hud.js and
export `sampleView()` returning a complete example (used by tests and by the integrator). Comic style. Includes: crosshair widening
with spread, sniper scope, hitmarkers (white / red on kill / gold on headshot), directional damage arcs, kill feed with weapon +
HEAD tag + team colors (my rows highlighted), big banner (K.O.!, HEADSHOT!, UPPERCUT!, ROUND WON, BOMB PLANTED...), top bar
(score, timer, round), bomb status (carrier, planted timer, plant/defuse bar), current callout name, health/armor, ammo +
Ratchet cycle bar, killstreaks, minimap (current level bright, other levels faded, sites, teammates, radar dots, dropped bomb
for attackers), Tab scoreboard (K/D/ratio/cash/ping-free), DE buy menu grid with prices/affordability, spectator label,
flash whiteout, low-HP vignette, team-chat style callouts from bots ("Rotating B", "Bomb down Book Bridge").

### audio.js + cues.js + spatial.js + build.js + sounds/ (owner: Audio agent)
Keep the synth system; audio.test.js must keep passing (extend it). Add sample support: `sounds.js` generated by build.js from
`sounds/*.{ogg,mp3,wav}` as `export const samples={name:[base64,...]}` (empty folder -> `{}`); a sample overrides the synth cue
of the same name once decoded (variants `punch-1.ogg`, `punch-2.ogg` -> random pick); `sounds/CREDITS.md` for licences.
`createSound(ctx)` -> `play(name,{gain,pan,cutoff,rate})`, plus `play.loop(name,gain)` -> `{set(gain,ramp), stop()}`.
New cues (synth): bell, boing, cheer, ambience loops per theme (toy box room tone + music box, yard birds/wind), jump, slide,
stepWood/stepGrass/stepPlastic, buzzer, longspring, firecracker, puff, flash, bombPickup, bombDrop, bombBeep, defuseStart,
nadePin, nadeBounce, headshot, killConfirm, roundStart, roundWin, roundLose, buy, deny.
`spatial(listener, source, clear, range)` gains 3D: different floor level (|dy|>1.6) and blocked -> extra lowpass/gain drop;
above/below hint via slight cutoff shift. Keep existing spatial test semantics.

### bots.js (owner: AI agent; tests: bots.test.js)
`createAI({level, mode, skill}) -> {think(p, world, dt), team(teamId, world, dt)}`; skills rookie/contender/champion.
Per bot: vision cone + hearing (world.heard), reaction time, turn-rate-limited aim with error shrinking while tracking, bursts,
strafing, crouch-peeking, last-known-position chase, stuck recovery, retreat when low, reload when safe, DE buying.
Squad coordinator: DE attack (pick site by intel, stage near it, wait for group, execute together with talc/flashcap, carrier
behind entry, plant while others cover, post-plant holds, nearest attacker picks up a dropped bomb); DE defense (2-1-2 setup,
call info, rotate when a site sees >=2 attackers or hears the plant, choose rotate path, retake together, one defuses while
others cover, abort defuse when exposed unless time is short); TDM (pairs/trios, trade kills); DM (hunt sounds).
Bots act ONLY through p.input and world.buy/throwNade/say. No wallhacks: intel only from sight, sound and team callouts.

### main.js + index.html + game.test.js + README.md (owner: Integrator)
State machine, modes, rounds, economy, the bomb entity (carried, dropped where the carrier dies, picked up by attackers
walking over it, plant 3.2 s inside a site radius, 40 s fuse with accelerating beeps, defuse 7 s / 3.5 s with kit, explosion
kills nearby), killstreaks, player input -> p.input, camera (ADS FOV lerp, bob, shake, landing kick, recoil recovery, spring
pop death cam), HTML menu (mode, map, skill, seed for Random), pause, render loop. Rewrite game.test.js for the new code keeping
the old tests' intent. README updated (controls, modes, maps, credits).
