# 8-Bit Raider

A tiny, dependency-free 8-bit extraction shooter you can run straight from `index.html`.
It is a pixel-art homage to ARC Raiders: drop into the Wasteland, loot crates, scrap ARC
machines, call the elevator and get out before you are scrapped yourself.

Everything - rendering, audio, AI, saving - is plain HTML5 canvas and Web Audio.
There is no build step, no package install and no network access required.

![8-Bit Raider main menu](screenshots/menu.png)

| | |
| --- | --- |
| ![Shooting Scrappers on the Wasteland road](screenshots/raid.png) | ![A Volt Grenade chaining lightning between machines in the ARC Foundry](screenshots/volt-grenade.png) |
| ![A Molotov burning machines on Flooded Docks](screenshots/molotov.png) | ![Choosing guns, a throwable and a key on the Loadout screen](screenshots/loadout.png) |

## Run it

Open `index.html` in any modern browser (double-click works; `file://` is fine).
Click or press any key once to wake up the synthesised audio.

- `F` toggles fullscreen.
- The game renders at 640x360. Art is drawn in 320x180 units and refined to the higher
  resolution by `js/hires.js`.
- Progress is saved in `localStorage` under `eight-bit-raider-save-v1`.
- **Test build note:** the player currently has 8x health (800 base HP, +160 per
  Armor Plating level; med-gels heal 360) and 8x ammo (SMG starts 24/960; ammo
  pickups and reserves for all weapons are multiplied by 8). Change `PLAYER_HP_MULT` and
  `START_AMMO_MULT` in `js/data.js` back to `1` for the original balance.

## Attract mode

Leave the hub untouched for 12 seconds and a demo raid starts playing itself: an AI
pilot loots crates, fights ARC machines, calls the elevator and extracts, then loops
into the next operation area (The Wasteland, Flooded Docks, The Substation, and so on). Any key,
click or mouse move drops straight back to the hub.

The demo is a real raid built with `startRaid(true)`, so it looks and plays exactly like
the game - it just never touches the save: no salvage, kills, raids, stash or weapons
change, and the map you had selected comes back when it ends. Change `IDLE_DELAY` in
`js/demo.js` to adjust the wait (and `LOOT_TIME` for how long the pilot scavenges before
heading for the lift).

## Maps

Three operation areas are available from the hub. Switch with `A` / `D`, the left/right
arrow keys, or the `<` `>` buttons above the menu; the last choice is remembered.

- **The Wasteland** (`SCRAP FIELDS // BALANCED`) - the original map. Drop in at the
  southwest Drop Zone and push north-east through Relay Outpost and the Scrapyard to
  ARC Foundry and the elevator pad. 20 crates, 21 ARC machines, five zones.
- **Flooded Docks** (`TOXIC WATER // HIGH RISK`) - a second, fully separate 50x34
  layout. Drop in at the south-east South Quay, fight through the Container Yard or
  wade the Sluice Channel, cross the Toxic Basin bridges, and extract from the pad
  in the north-east Cargo Terminal. 20 crates, 21 ARC machines, six zones
  (Pump Station, Toxic Basin, Cargo Terminal, Container Yard, Sluice Channel,
  South Quay).
- **The Substation** (`LIVE GRID // HIGH RISK`) - a third 50x34 layout in a power yard.
  Drop in at the south-east South Gate, push north past the coolant seep and through
  the Storage Depot or the Switchyard (transformer banks and a shed on the apron),
  then take the Coolant Basin island cache in the north-east or the Control Block in
  the north-west, where the freight lift sits inside the building - the pad is in
  the north-west here, not the north-east. 20 crates, 21 ARC machines, five zones
  (Control Block, Coolant Basin, Switchyard, Storage Depot, South Gate).

## Music themes

The hub's **MUSIC** entry (or `T`) opens the theme picker. A theme is a full score -
its own menu, raid and elevator tracks - so switching swaps everything at once and
plays the new menu track straight away as a preview. The choice is saved as
`musicTheme` in the same `localStorage` save; an unknown value falls back to `default`.

- **ARC STANDARD** - the original three tracks (92 / 136 / 158 BPM).
- **NEON DISTRICT** - bright synthwave: saw bass, triangle arpeggios (104 / 144 / 168 BPM).
- **DUST & STATIC** - sparser and slower, lead with breathing room (84 / 124 / 152 BPM).

To add a theme, copy a block in `THEMES` inside `js/audio.js` and give it three tracks
(`menu`, `raid`, `elevator`). Each track is four 16-step bars (`length: 64`) with:

- `bpm` - `stepDur` is derived from it (`60 / bpm / 4`), don't store it
- `roots` - four bass roots as MIDI notes, one per bar
- `bass` - `[step, semitoneOffset, lengthInSteps]`, steps 0-15
- `lead` - four bars of `[step, midiNote, lengthInSteps]`
- `drums` - `{ kick: [...], snare: [...], hat: [...] }` step lists

Optional `voice: { bass, lead, leadVol, bassVol }` overrides the per-session waveform
and lead volume (defaults: triangle on menu, square elsewhere). Malformed tracks are
reported in the console at load and by `Sound.validateThemes()`, which runs from Node:

```
node -e "global.window={};require('./js/audio.js');console.log(window.Sound.validateThemes())"
```

## The raid loop

1. **Pick a map and Deploy** from the hub. You start with the weapons in your
   loadout (a Rustler SMG until you find more) and 2 med-gels, in the Drop Zone
   on the Wasteland, the South Quay on Flooded Docks or the South Gate on The Substation.
2. **Scavenge** the map: 20 crates per map. Better zones mean better loot and meaner
   machines. Weapon cases hand out a Longbolt, Scrap Cannon or Arc Carbine.
   With both slots full, the weapon you are holding is left on the ground in its place.
3. **Fight or sneak** past ARC machines: Scrappers (melee rushers), Wasps (hovering
   shooters) and Sentinels (triple-shot bruisers). There are few of them, but each one is
   tough. Watch for the glow before an attack and step out of the way. A Sentinel's plating
   halves bullet damage, so circle behind it and shoot the glowing core on its back, or
   use a Longbolt, which ignores plating. Fire and lightning ignore it too.
4. **Call the elevator** on the striped pad marked on your minimap (top-right ARC
   Foundry on the Wasteland, top-right Cargo Terminal on Flooded Docks, top-left Control Block on The Substation). Hold out
   for the 24 second countdown while reinforcements drop in, up to three at a time.
5. **Extract**: once the elevator reads READY, stand on the pad to board.
   Your haul moves to your stash, along with the guns and gear you are carrying.
6. **If you die**, the haul from that raid and the guns and gear you carried are lost - only your
   kill count stays.
   Abandoning a raid works the same way. Closing or reloading the page mid-raid also costs you
   the guns and gear you took in.

Extracted items stay in the **Stash** on the hub, which has no size limit, until you
sell them for salvage, one stack at a time or all at once.

Choose what to start with on the **Loadout** screen. It has four slots:

- **Two guns** you own. The Rustler SMG is free and can't be lost. Extra copies of other
  guns are spares.
- **One type of throwable**, up to three from your stash. Molotovs and Volt
  Grenades come from vault crates.
- **One key** from your stash. A Foundry Key opens a vault crate (see below).
  A packed key isn't sold by the stash screen, and it comes back with you if you extract.

Each map has one locked **vault crate** (purple with gold bands). Opening it uses up a
Foundry Key, either the one in your loadout or one looted in that raid, and gives you an
Arc Carbine or Scrap Cannon (a Longbolt if you carry both), two Machine Cores, two Arc
Alloys, three Molotovs, three Volt Grenades and ammo. The vaults are in the ARC
Foundry on the Wasteland, the Cargo Terminal on Flooded Docks and the Control Block on
The Substation (`vault` in `js/data.js`).

A **Molotov** hits every ARC machine within its blast hard, then leaves a fire that keeps
burning them for five seconds. Fire doesn't hurt you, and walls block it.

A **Volt Grenade** lands as a burst of blue lightning. It stuns the machines it hits for two
seconds, jumps to up to four more nearby, and leaves the ground electrified for a moment.

Throwables you loot can be used right away; any left over go to your stash when you extract.

Every gun you own can also be leveled up on the **Loadout** screen (`U`, or click the
mastery strip). Five tiers per gun, bought with salvage; each tier adds damage, magazine
size and reload speed for that gun only, and the stats on the screen already include the
tier you own. Mastery belongs to the gun, not the copy, so it applies to one you pick up
mid-raid too.

Spend salvage in the **Workshop** on permanent upgrades to Armor Plating,
Weapon Tuning and Scavenger Rig, each with three levels.

## Controls

| Input | Action |
| --- | --- |
| `W A S D` / arrow keys | Move |
| Mouse | Aim |
| Left mouse button | Fire (hold for automatic weapons) |
| `E` | Open crate / take weapon / call elevator |
| `R` | Reload |
| `G` | Throw a Molotov or Volt Grenade at the crosshair |
| `3` | Switch throwable, when you have both |
| `Q` | Use a med-gel (+360 HP in this 8x health build) |
| `1` / `2` | Switch weapon slot |
| `Tab` / `I` | Open / close the backpack (freezes the raid; `W A S D`, arrows or mouse to select) |
| `Shift` | Sprint (uses stamina) |
| `Space` | Dash (brief invulnerability) |
| `Esc` / `P` | Pause (while paused: `X` abandons the raid) |
| `M` | Mute / unmute |
| `F` | Fullscreen |
| `Enter` | Confirm / deploy / redeploy |
| `A` / `D` or `←` / `→` (hub) | Switch map |
| `H` | How to play, from the hub |
| `U` | Workshop, from the hub |
| `T` | Music theme, from the hub (`W` / `S` or click a row to switch) |
| `I` / `Tab` (hub) | Stash (`E` sells the selected stack, `X` sells everything not in your loadout, `L` opens the loadout) |
| `L` | Loadout, from the hub (`1`-`4` or `A` / `D` pick a slot, `W` / `S` select, `E` equips or empties) |
| any input (demo) | Leave the idle demo and go back to the hub |

The hub also works with the mouse: hover and click the map arrows, menu buttons,
workshop upgrades, music themes, pause options and results buttons.

## Reading the HUD

- **Top left** - HP, stamina and dash charge, plus med-gel pips.
- **Top centre** - elevator countdown or READY state once called.
- **Top right** - minimap. Orange blocks are the elevator pad, red blips are
  alerted machines, dim dots are idle machines close to you.
- **Bottom left** - weapon slots with magazine / reserve ammo and reload bar.
- **Bottom right** - current haul and kill count. Press `Tab` to open the backpack and
  see the haul as item stacks, sorted by value.
- An off-screen arrow always points toward the elevator pad with a rough distance.

## Project layout

```
index.html      page shell + script load order
style.css       cabinet, scaling and scanline frame
js/hires.js     640x360 output: sprite, terrain and text refinement
js/font.js      binned bitmap font (ASCII + a few symbols)
js/audio.js     Web Audio synth: sound effects and a themed chiptune score
js/data.js      palette, weapons, upgrades, loot tables, maps, spawns, zones
js/world.js     tile map, collision, line of sight, flow field, cached terrain art
js/art.js       sprite and UI drawing primitives
js/game.js      save data, input, menu state, raid lifecycle, main loop
js/raid.js      player movement, shooting, looting, pickups, elevator
js/combat.js    enemy AI, projectiles, damage, drops, particles, camera
js/render.js    title/help/workshop screens and the raid world renderer
js/lighting.js  lightmap, glow, cast shadows, dust, scorch marks, shockwaves
js/hud.js       in-raid HUD, minimap, prompts, pause and results screens
js/inventory.js backpack and stash screens: item stacks, selection, selling
js/loadout.js   owned weapons, raid gear and the loadout screen
js/throwables.js throwing, fire, lightning and their drawing
js/demo.js      attract mode: the idle timer, demo overlay and the AI pilot
js/main.js      bootstrap
```

All scripts are classic scripts sharing a few globals (`Font`, `Sound`, `GameData`,
`World`, `Art`, `Game`, `RenderUtil`), which is what lets the game run from `file://`
without a server or bundler.
