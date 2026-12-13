# Sounds

Drop recorded samples here to replace synth cues. `node build.js` packs every
`sounds/*.ogg|mp3|wav` into `sounds.js` as base64, so the standalone
`Knockout.html` works from `file://` with no fetch.

## Naming

- The file name (minus extension) is the cue name from `cues.js`, case-sensitive:
  `punch.ogg` replaces the synth `punch`.
- Variants: `punch-1.ogg`, `punch-2.ogg`, ... are picked at random per play.
  Only a trailing `-<number>` marks a variant, so never end a cue name with one.
- Ambience loops use the loop name (`toybox.ogg`, `yard.ogg`). They must already
  loop cleanly; the game plays them with `loop=true`.
- A sample with a name that has no synth cue still plays (`play('crowd')`).
- Keep files short and small (mono, 44.1/48 kHz, Ogg ~96 kbps). Everything is
  inlined into the HTML. Older Safari versions can't decode Ogg, so mp3 is the
  safest choice. If decoding fails, the synth cue plays instead.

## Licences

Only **CC0** or **CC-BY** (3.0/4.0) files. No CC-BY-NC, no CC-BY-SA, no "free for
personal use", no sounds ripped from games or films. Every file needs a row
below before it is committed. CC-BY rows must carry the exact attribution the
author asks for.

| File | Source URL | Author | Licence | Changes |
|------|------------|--------|---------|---------|
| bell | [Dingdingding.wav](https://commons.wikimedia.org/wiki/File:Dingdingding.wav) | IOII-IOIO-IIOI | CC0 | trimmed, mono, normalized, MP3 |
| punch-3 | [Cartoon Punch Slowed.ogg](https://commons.wikimedia.org/wiki/File:Cartoon_Punch_Slowed.ogg) | Unknown author | CC0 | trimmed, mono, normalized, MP3 |
| punch-1 | [Hard Punch Flesh (Gravity Sound).mp3](https://commons.wikimedia.org/wiki/File:Hard_Punch_Flesh_%28Gravity_Sound%29.mp3) | Gravity Sound | CC BY 4.0 | trimmed, mono, normalized, MP3 |
| punch-2 | [Punch Gut (Gravity Sound).mp3](https://commons.wikimedia.org/wiki/File:Punch_Gut_%28Gravity_Sound%29.mp3) | Gravity Sound | CC BY 4.0 | trimmed, mono, normalized, MP3 |
| clang-1 | [Fake Metal Bat.wav](https://commons.wikimedia.org/wiki/File:Fake_Metal_Bat.wav) | Shawn Eary | CC0 | trimmed, mono, normalized, MP3 |
| clang-2 | [Metal Hit (Gravity Sound).mp3](https://commons.wikimedia.org/wiki/File:Metal_Hit_%28Gravity_Sound%29.mp3) | Gravity Sound | CC BY 4.0 | trimmed, mono, normalized, MP3 |
| boing | [Boing raw.ogg](https://commons.wikimedia.org/wiki/File:Boing_raw.ogg) | cfork | CC BY 4.0 | trimmed, mono, normalized, MP3 |
| firecracker-1, firecracker-2 | [Gunshots 8.ogg](https://commons.wikimedia.org/wiki/File:Gunshots_8.ogg) | aradlaw | Public domain | trimmed, mono, normalized, MP3 |

CC BY 4.0 licence text: https://creativecommons.org/licenses/by/4.0/
