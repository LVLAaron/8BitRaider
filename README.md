# 8-Bit Raider

A tiny, dependency-free 8-bit extraction shooter you can run straight from `index.html`.
It is a pixel-art homage to ARC Raiders: drop into the Wasteland, loot crates, scrap ARC
machines, call the elevator and get out before you are scrapped yourself.

Everything - rendering, audio, AI, saving - is plain HTML5 canvas and Web Audio.
There is no build step, no package install and no network access required.

## Run it

Open `index.html` in any modern browser (double-click works; `file://` is fine).
Click or press any key once to wake up the synthesised audio.

- `F` toggles fullscreen.
- The game renders at 320x180 and is scaled up with crisp pixels.
- Progress is saved in `localStorage` under `eight-bit-raider-save-v1`.
- **Test build note:** the player currently has 4x health (400 base HP, +80 per
  Armor Plating level; med-gels heal 180) and 3x ammo (SMG starts 24/360; ammo
  pickups and reserves for all weapons are tripled). Change `PLAYER_HP_MULT` and
  `START_AMMO_MULT` in `js/data.js` back to `1` for the original balance.

## The raid loop

1. **Deploy** from the hub. You start in the southwest Drop Zone with a Rustler SMG
   (24 in the mag + spare rounds, 360 at the default 3x ammo setting), 2 med-gels
   and an empty second weapon slot.
2. **Scavenge** the map: 20 crates across four zones (Drop Zone, Relay Outpost,
   Scrapyard, ARC Foundry). Better zones mean better loot and meaner machines.
   Weapon cases hand out a Longbolt, Scrap Cannon or Arc Carbine.
3. **Fight or sneak** past 32 ARC machines: Scrappers (melee rushers), Wasps
   (hovering shooters) and Sentinels (triple-shot bruisers).
4. **Call the elevator** on the striped pad in the top-right (ARC Foundry).
   Hold out for the 24 second countdown while reinforcement waves drop in.
5. **Extract**: once the elevator reads READY, stand on the pad to board.
   Your haul is banked as salvage.
6. **If you die**, the haul from that raid is lost - only your kill count stays.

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
| `Q` | Use a med-gel (+180 HP in this 4x health build) |
| `1` / `2` | Switch weapon slot |
| `Shift` | Sprint (uses stamina) |
| `Space` | Dash (brief invulnerability) |
| `Esc` / `P` | Pause (while paused: `X` abandons the raid) |
| `M` | Mute / unmute |
| `F` | Fullscreen |
| `Enter` | Confirm / deploy / redeploy |
| `H` | How to play, from the hub |
| `U` | Workshop, from the hub |

The hub also works with the mouse: hover and click the menu buttons, workshop
upgrades, pause options and results buttons.

## Reading the HUD

- **Top left** - HP, stamina and dash charge, plus med-gel pips.
- **Top centre** - elevator countdown or READY state once called.
- **Top right** - minimap. Orange blocks are the elevator pad, red blips are
  alerted machines, dim dots are idle machines close to you.
- **Bottom left** - weapon slots with magazine / reserve ammo and reload bar.
- **Bottom right** - current haul and kill count.
- An off-screen arrow always points toward the elevator pad with a rough distance.

## Project layout

```
index.html      page shell + script load order
style.css       cabinet, scaling and scanline frame
js/font.js      binned bitmap font (ASCII + a few symbols)
js/audio.js     Web Audio synth: sound effects and three chiptune tracks
js/data.js      palette, weapons, upgrades, loot tables, map, spawns, zones
js/world.js     tile map, collision, line of sight, flow field, cached terrain art
js/art.js       sprite and UI drawing primitives
js/game.js      save data, input, menu state, raid lifecycle, main loop
js/raid.js      player movement, shooting, looting, pickups, elevator
js/combat.js    enemy AI, projectiles, damage, drops, particles, camera
js/render.js    title/help/workshop screens and the raid world renderer
js/hud.js       in-raid HUD, minimap, prompts, pause and results screens
js/main.js      bootstrap
```

All scripts are classic scripts sharing a few globals (`Font`, `Sound`, `GameData`,
`World`, `Art`, `Game`, `RenderUtil`), which is what lets the game run from `file://`
without a server or bundler.
