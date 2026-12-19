# Knockout Division

Wind-up robot boxers shoot it out in comic-book toy scenes. Open **Knockout.html** directly in a desktop browser with WebGL 2. The standalone build includes Three.js r179 and every sound, so it needs no network connection. Pick a bout, an arena and the bot skill, then click Ring the Bell to capture the mouse.

## Modes

- **Brawl (DM)**: free-for-all against nine bots. First to 30 knockouts, or the leader after eight minutes (a tie at the bell is a draw). You fight in red; every bot has its own colour.
- **Team KO (TDM)**: 5 v 5, blue against red. The first team to 50 knockouts wins, or the leader after ten minutes.
- **Defusal (DE)**: 5 v 5 with a real bomb, first to 7 rounds. Your team attacks for rounds 1–6, then the sides swap. Each round has a 10-second buy phase and 1:45 of play.
  - One attacker carries the bomb. If the carrier is knocked out, the bomb drops where they fell, and any attacker can walk over it to pick it up.
  - Hold E inside site A or B for 3.2 seconds to plant. The fuse runs 40 seconds and beeps faster as it gets close. The explosion knocks out everyone nearby.
  - Defenders hold E at the bomb for 7 seconds to defuse, or 3.5 seconds with a kit. Releasing E resets the progress.
  - Economy: everyone starts with $800. The economy is brutal: a round win pays $2,400 and a loss $800, but anyone still standing on the losing side gets nothing, so saving costs you. A plant adds $300 for the attackers. Each knockout pays half the weapon's listed reward. Cash caps at $9,000 and resets at the side swap.

- **Fort Flags (DOM)**: 5 v 5 over three pillow forts, A on your half, B in mid and C on theirs. Stand inside a fort's ring to take it: four seconds alone, faster with teammates (up to twice as fast with three). An enemy fort has to be neutralised first, so it takes twice as long. While both teams stand in the ring, it stays frozen. Each fort you hold scores a point every 2 seconds. The first team to 100 wins, or the leader after eight minutes. The flag rises in the holder's colour, and the ring on the floor blinks in the colour of whoever is taking it.
- **Band Hill (KOTH)**: the hill is the toy soldiers' marching band. For this mode the band leaves its parade room and marches a loop through mid. The ring around the drum major (5 m) is the hill, so it keeps moving. Stand in it with no enemy inside and your team scores a point a second; if both teams are inside, nobody scores. The band can't be hurt or blocked, and it keeps playing its tunes. The ring on the floor takes the holder's colour and flashes yellow while contested. The first team to 100 wins, or the leader after eight minutes.
- **Steal the Teddy (CTF)**: each team's teddy bear sits on its stand in its spawn room. Touch theirs to grab it, carry it home, and touch your own stand while your teddy is there to score. Grabbing it shields you for 3 seconds, like a fresh respawn, and firing doesn't end it. A carrier runs at 93% speed and can't drop it. While your teddy is away from its stand, your team respawns in its side rooms, not beside the empty stand. Knock out the carrier and the teddy falls where they fell; touch your own dropped teddy to send it home, or it goes home on its own after 20 seconds. First to 3 captures wins, or the leader after ten minutes.

The objective modes use the TDM spawns, respawns and scoreboard (in Band Hill and Steal the Teddy on the Toy Box and Band Hill on the Backyard, the Toy Factory and Playset Town, each team spawns only in its spawn room and one side room, so both run as far to the objective). Kills don't score in them, but killstreaks still work. Markers on screen point to each fort, the band or the teddies, with their distance, and the minimap shows them too. The bots play the objective: they split between guarding and taking forts, gather before pushing into a band the other team holds, and raid for the teddy together while one or two guard the stand. Escorts follow the carrier, and hunters chase whoever has your teddy.

**Killstreaks (DM, TDM and the objective modes)** unlock after consecutive knockouts:
- **3, Paper Plane (Z)**: you throw a folded paper plane, striped in your colour, that circles once high over the middle of the map. Everyone can see it. For the 14 seconds it flies, every enemy shows on your minimap.
- **5, Jack Trap (X)**: a spring trap at your feet that snaps on the first enemy who gets close.
- **7, Mega Glove (V)**: a giant fist that drops on the corridor ahead.

While you are knocked out in any mode but DE, press 1–4 to pick your next primary.

## Maps

- **Toy Box**: inside a giant toy chest, with crayon pillars in Crayon Plaza. A is the Block Castle: a red-brick keep and towers in the Castle Courtyard, a portcullis over the Gatehouse door, and the Rampart walkway above the attackers' way in, with drops into the courtyard and onto Domino Row. B is the Toy Garage: a multi-storey car park tower, with the Car Wash and the Spray Booth leading in. Letter-block walls on the castle side, giant dominoes along the rest.
- **Backyard**: fence-plank lanes and a picnic lawn in mid. A is the Dino Dig, a T-rex skeleton lying in the sandbox with ribs to fight between and the Fossil Tent leading in. B is the Pedal-Car Garage, the shed grown into a garage with a pedal car out front, the chalk Race Lane and the Petrol Pump. The Treehouse Deck stands on posts over the patio, with stairs up and a drop toward the lawn.
- **Bunk Room**: a bedroom floor. A is the Dollhouse Tea Party: a wallpapered Dollhouse Hall, the Parlour with a tea table and a giant teapot, and the Kitchen behind. B is Space Camp: a rocket on the Launch Pad and consoles in Mission Control. The Launch Gantry, on the top bunk, spans the defenders' cross hall, with the Pillow Ramp up from mid and drops into both site halls; underneath is the low, dark rotate.
- **Playground**: the swings in mid. A is the Sandcastle, towers and walls in the sandpit with the Moat behind. B is Pirate Cove, a pirate ship with a tall mast in the paddling pool, a gangplank toward the climbing-frame drop and the Treasure Cave behind. The Climbing Frame runs between the sites over the defenders' path, with a ladder up from the back step, a slide down to the swings and drops into both sites.
- **Toy Factory**: a corrugated shed where toy robots are made. Mid is the Assembly Hall, where a giant moulding press thumps on a beat, and a yellow Catwalk crosses overhead. You get up by the Loading Ramp from the Shrink-Wrap Tunnel or the Service Stairs from the defenders' corridor, and you can drop into the Paint Shop, the Primer Hall or the hall. A is the Paint Shop: spray arms around a half-painted giant robot, racks of robots drying, and paint dripping down the walls. B is the Packing Room: a wall of stacked toy totes, a giant tape gun and cardboard walls. The lanes are the Parts Warehouse with its shelves of loose parts, the QC Lane with its REJECT stamp, and the Conveyor Line, a belt that runs toward B.
- **Playset Town**: a fold-out die-cast car town on a road-map play mat. Mid is the Roundabout, a flower island and a street lamp, with the Overpass running over its north side from the On-Ramp at the Bus Stop to the fire station roof. A is the Fire Station: a red-brick apron with a hose tower, the ladder truck's ladder up to the Hose Loft, a brass pole back down into the Engine Bay, and drops off the Overpass. B is the Car Park: a concrete court with a straight ramp and a car lift up to the roof deck, a drop back down and the Ground Floor underneath. The lanes are the Highway with its toll gate, the Mountain Tunnel under a snow-capped play mountain, and Main Street.
- **Random blocks**: a seeded grid of alphabet blocks. Set the seed or roll one with the die.

## Controls

| Action | Keys |
|---|---|
| Move, jump | WASD, Space |
| Crouch | Shift (or C) |
| Fire, aim down sights | Left click, right click |
| Reload | R |
| Primary, pistol, last weapon | 1, 2, Q, or the mouse wheel |
| Punch (glove uppercut, from any weapon) | Middle click or T |
| Throw your nade (you carry one at a time) | G |
| Interact: plant or defuse the bomb | E |
| Buy menu (DE buy phase) | B to toggle, then 1–9 |
| Scores, sound, pause | Tab, M, Esc |
| Touch (phones, tablets) | Left stick moves, drag the game view to look, buttons for the rest; tap a shop item to buy |

Ctrl is deliberately unbound, so Ctrl+W can't close the tab mid-match. The arrow keys also turn the camera. If the browser denies mouse capture, drag to look and press F to fire. When you are knocked out in DE, click to cycle through living teammates.

## Weapons

The Glove is no longer a weapon you switch to: middle click (or T) throws a 100-damage uppercut from whatever you hold, then the gun comes back. The weapons are:
- the Popper pistol
- the Buzzer SMG
- the Ratchet rifle: semi-auto with a 0.52 s bolt cycle. Listen for the clack and latch, and watch the cycle bar under the ammo count.
- the Clapper: a nine-pellet ring that widens with range
- the Long Spring: a scoped rifle that knocks out with one body shot at range

The nades are the Firecracker (frag), Talc (smoke) and the Flashcap (flash).

## Sound

Headphones help. Footsteps change with the surface underfoot: wood and plastic in the toy box (the felt floor gives a soft, grassy step), grass and planks in the yard. Steps on another floor come through muffled. Sounds from above are slightly brighter than sounds from below. Teammates' steps are softer. Each theme has its own ambience loop.

## Development

- `node build.js` regenerates `sounds.js` from `sounds/` and the standalone `Knockout.html`.
- `npm test` runs the simulation, level, physics, weapon, bot, objective-mode, HUD, look and audio tests. They need no network. `modes.test.js` plays headless 5 v 5 bot matches of each objective mode on every map.
- `npm start` serves the source at http://127.0.0.1:4190.

`docs/SPEC.md` has the module contracts. Sound sample credits and licences are in `sounds/CREDITS.md`. Third-party runtime licences (Three.js) are in `vendor/LICENSE`.
