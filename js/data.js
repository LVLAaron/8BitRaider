/* 8-Bit Raider — static game data */
(function () {
  'use strict';

  const VIEW_W = 320;
  const VIEW_H = 180;
  const RES = 2; // canvas pixels per logical unit: 640x360 output, matching the canvas size in index.html
  const TILE = 16;

  // Difficulty tuning: player health multiplier. 4 = 4x health test build; set to 1 for the original balance.
  const PLAYER_HP_MULT = 8;
  // Difficulty tuning: starting ammo multiplier (spare reserve and its cap; magazine sizes are unchanged).
  const START_AMMO_MULT = 8;

  const PAL = {
    void: '#070912',
    ink: '#0b0d1a',
    panel: '#111726',
    panelHi: '#1c263b',
    edge: '#33435f',
    edgeHi: '#5b7194',
    bone: '#f4f1de',
    dim: '#93a1bd',
    faint: '#5d6c88',
    amber: '#f6a43a',
    gold: '#ffd166',
    orange: '#e8752a',
    rust: '#b8462c',
    red: '#ef4b4b',
    teal: '#3fd0c9',
    cyan: '#6ee7ff',
    green: '#7bd66b',
    acid: '#c4f04e',
    purple: '#c77dff',
    pink: '#ff7ab8',
  };

  const WEAPONS = {
    smg: {
      id: 'smg', name: 'RUSTLER SMG', short: 'RUSTLER', rarity: 'COMMON', rarityColor: '#d8d2c2',
      mag: 24, reserve: 120, reserveMax: 168, dmg: 15, rate: 0.085, spread: 0.085, pellets: 1,
      speed: 370, range: 195, reload: 1.1, auto: true, pierce: 0, kick: 0.5, muzzle: 12,
      sfx: 'shoot_smg', bulletColor: '#ffe08a', desc: 'FAST / FORGIVING',
    },
    rifle: {
      id: 'rifle', name: 'LONGBOLT', short: 'LONGBOLT', rarity: 'UNCOMMON', rarityColor: '#7bd66b',
      mag: 6, reserve: 30, reserveMax: 48, dmg: 44, rate: 0.42, spread: 0.012, pellets: 1,
      speed: 620, range: 360, reload: 1.45, auto: false, pierce: 2, ignorePlate: true, kick: 2.2, muzzle: 17,
      sfx: 'shoot_rifle', bulletColor: '#b6ff8a', desc: 'HIGH DAMAGE / BEATS ARMOR',
    },
    shotgun: {
      id: 'shotgun', name: 'SCRAP CANNON', short: 'CANNON', rarity: 'RARE', rarityColor: '#4cc9f0',
      mag: 5, reserve: 20, reserveMax: 35, dmg: 10, rate: 0.68, spread: 0.27, pellets: 6,
      speed: 330, range: 130, reload: 1.75, auto: false, pierce: 0, kick: 3, muzzle: 15,
      sfx: 'shoot_shotgun', bulletColor: '#9be7ff', desc: '6 PELLETS / CLOSE RANGE',
    },
    carbine: {
      id: 'carbine', name: 'ARC CARBINE', short: 'CARBINE', rarity: 'EPIC', rarityColor: '#c77dff',
      mag: 18, reserve: 72, reserveMax: 108, dmg: 14, rate: 0.1, spread: 0.045, pellets: 1,
      speed: 470, range: 250, reload: 1.25, auto: true, pierce: 1, kick: 0.8, muzzle: 14,
      sfx: 'shoot_carbine', bulletColor: '#e3a8ff', desc: 'RAPID / PIERCING ROUNDS',
    },
  };

  const WEAPON_IDS = ['smg', 'rifle', 'shotgun', 'carbine'];
  // Damage: `impact` when it lands, then `burn` per second to every machine in the fire.
  // Shock throwables also stun what they hit, and the blast jumps to nearby machines (`chains` hops
  // of up to `chainRange`, doing `chain` damage each).
  const THROWABLES = {
    'VOLT GRENADE': {
      name: 'VOLT GRENADE', kind: 'shock', color: '#5cc8ff', min: 30, max: 45,
      range: 150, cooldown: 0.6, radius: 38, impact: 140, burn: 40, tick: 0.25, duration: 2.5,
      stun: 2, chains: 4, chainRange: 80, chain: 90,
    },
    MOLOTOV: {
      name: 'MOLOTOV', kind: 'fire', color: '#ff7a2f', min: 30, max: 45, // loot value
      range: 150, cooldown: 0.6, radius: 34, impact: 240, burn: 50, tick: 0.25, duration: 5,
    },
  };

  // Every vault holds one of these guns (the first one you aren't carrying, tried in random order,
  // with the last entry as a fallback) plus this loot and these throwables.
  const VAULT = {
    guns: ['carbine', 'shotgun'], fallbackGun: 'rifle',
    loot: ['MACHINE CORE', 'MACHINE CORE', 'ARC ALLOY', 'ARC ALLOY'],
    throwables: ['MOLOTOV', 'MOLOTOV', 'MOLOTOV', 'VOLT GRENADE', 'VOLT GRENADE', 'VOLT GRENADE'],
  };

  const FREE_WEAPON = 'smg'; // always in the loadout screen, never lost

  /*
   * Loadout slots filled from the stash (guns have their own two slots). `items` lists the stash
   * item names each slot accepts and `carry` is how many go into a raid.
   */
  const GEAR_SLOTS = [
    { id: 'throwable', label: 'THROW', carry: 3, items: [
      { name: 'MOLOTOV', short: 'MOLOTOV', color: '#ff7a2f', desc: 'BURNS ARC MACHINES. THROW WITH [G].' },
      { name: 'VOLT GRENADE', short: 'VOLT', color: '#5cc8ff', desc: 'LIGHTNING THAT STUNS. THROW WITH [G].' },
    ] },
    { id: 'key', label: 'KEY', carry: 1, items: [
      { name: 'FOUNDRY KEY', short: 'FOUNDRY', color: '#ffd166', desc: 'OPENS ONE VAULT CRATE. FOUND ON EVERY MAP.' },
    ] },
  ];

  // Weapon mastery: tiers bought with salvage for a gun you own. Each level adds
  // dmg (share of the base damage), mag (extra rounds) and reload (share of the reload time,
  // negative is faster). Costs are per level, cheapest first.
  const MASTERY_MAX = 5;
  const MASTERY = {
    smg: { costs: [220, 460, 820, 1400, 2300], dmg: 0.06, mag: 2, reload: -0.05 },
    rifle: { costs: [260, 540, 960, 1600, 2600], dmg: 0.08, mag: 0, reload: -0.07 },
    shotgun: { costs: [280, 580, 1020, 1700, 2700], dmg: 0.05, mag: 0, reload: -0.06 },
    carbine: { costs: [320, 660, 1150, 1900, 3000], dmg: 0.07, mag: 2, reload: -0.06 },
  };

  // Scale spare ammo for every weapon (starting SMG, weapon cases and ammo pickup limits).
  for (const id of WEAPON_IDS) {
    WEAPONS[id].reserve *= START_AMMO_MULT;
    WEAPONS[id].reserveMax *= START_AMMO_MULT;
  }

  const UPGRADES = [
    {
      id: 'plating', name: 'ARMOR PLATING', desc: '+' + (20 * PLAYER_HP_MULT) + ' MAX HP', costs: [150, 320, 560], max: 3, color: PAL.red,
    },
    {
      id: 'tuning', name: 'WEAPON TUNING', desc: '+12% DAMAGE', costs: [180, 380, 650], max: 3, color: PAL.amber,
    },
    {
      id: 'scavenger', name: 'SCAVENGER RIG', desc: '+12% ITEM VALUE', costs: [120, 260, 460], max: 3, color: PAL.teal,
    },
  ];

  const ITEMS = {
    1: [
      { name: 'SCRAP METAL', min: 6, max: 12, w: 46, color: '#b8c0cc' },
      { name: 'WIRE BUNDLE', min: 12, max: 20, w: 28, color: '#3fd0c9' },
      { name: 'RIG GEL', min: 15, max: 24, w: 16, color: '#f6a43a' },
      { name: 'CIRCUIT BOARD', min: 28, max: 40, w: 10, color: '#7bd66b' },
    ],
    2: [
      { name: 'WIRE BUNDLE', min: 14, max: 22, w: 22, color: '#3fd0c9' },
      { name: 'CIRCUIT BOARD', min: 24, max: 38, w: 32, color: '#7bd66b' },
      { name: 'SERVO MOTOR', min: 36, max: 52, w: 24, color: '#f6a43a' },
      { name: 'ARC ALLOY', min: 55, max: 76, w: 16, color: '#c77dff' },
      { name: 'MACHINE CORE', min: 88, max: 118, w: 6, color: '#ef4b4b' },
    ],
    3: [
      { name: 'CIRCUIT BOARD', min: 28, max: 42, w: 18, color: '#7bd66b' },
      { name: 'SERVO MOTOR', min: 42, max: 58, w: 22, color: '#f6a43a' },
      { name: 'ARC ALLOY', min: 62, max: 88, w: 30, color: '#c77dff' },
      { name: 'MACHINE CORE', min: 96, max: 132, w: 22, color: '#ef4b4b' },
      { name: 'FOUNDRY KEY', min: 150, max: 210, w: 8, color: '#ffd166' },
    ],
  };

  const PLAYER_SPEED = 76;

  /*
   * Machines are few but tough. Every attack has a `windup`: the machine nearly stops and glows
   * before it strikes, and melee only lands if the player is still within `reach`.
   * Sentinels turn slowly (`turn`, radians per second) and are plated: bullets do `plate` x damage
   * from the front or sides and `core` x from behind (within `coreArc` radians of straight behind).
   */
  // bodyGap: closest an enemy's centre can get to the player's. touchRange must stay at or above it.
  const ENEMY_DEFS = {
    scrapper: {
      id: 'scrapper', name: 'SCRAPPER', hp: 140, speed: 48, radius: 5, dmg: 14, detect: 102,
      bodyGap: 16, touchRange: 16, reach: 25, windup: 0.4, cooldown: 1.3, hover: false, score: 8, color: '#e8752a',
    },
    wasp: {
      id: 'wasp', name: 'WASP', hp: 120, speed: 40, radius: 5, dmg: 12, detect: 122,
      bodyGap: 16, keepMin: 46, keepMax: 88, range: 168, windup: 0.45, cooldown: 2.2, bulletSpeed: 118,
      hover: true, score: 12, color: '#ef4b4b',
    },
    sentinel: {
      id: 'sentinel', name: 'SENTINEL', hp: 480, speed: 27, radius: 9, dmg: 12, detect: 138,
      turn: 0.9, plate: 0.5, core: 1.6, coreArc: 1.2,
      range: 152, windup: 0.6, cooldown: 2.6, bulletSpeed: 132, pellets: 3, spread: 0.2,
      bodyGap: 21, touchRange: 21, reach: 32, meleeDmg: 26, hover: false, score: 28, color: '#c77dff',
    },
  };

  /*
   * Map legend
   *  .  dirt            ,  scrub grass      :  cracked road
   *  f  concrete floor  =  metal deck       x  elevator pad
   *  ~  toxic pool      #  concrete wall    H  metal wall
   *  r  rock            t  dead tree        c  scrap container
   *  p  pipe / machine
   */
  const MAPS = [
    {
      id: 'wasteland',
      name: 'THE WASTELAND',
      sub: 'SCRAP FIELDS // BALANCED',
      mapW: 50,
      mapH: 34,
      rows: [
        'rrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrr', // 0
        'rr..tt..rr..,...r.....rr....t.rr..rr..rr..tt...rrr', // 1
        '.r..t...,...,...r......,....t.HHHHHHHHHHHHHHHHHHHr', // 2
        '..,...t.......r...t..,......,.H=============xxxxHr', // 3
        'rr..t...r.......tt...t...,....H==pp=========xxxxHr', // 4
        '..tt........,...rr........,...H=====p=======xxxxHr', // 5
        'r..t...r################.,..t.H=============HHHHHr', // 6
        'r.,..t..#fffffff#ffffff#..,...====p=============Hr', // 7
        'r..t...r#fffffff#ffffff#...t..===p==============Hr', // 8
        '.,..t..r#ffffffffffffff#.,..t.H===pp============Hr', // 9
        'rr....t.#fffffffffffffff::..t.H=================Hr', // 10
        'r..,....#fffffff#fffffff::.,..H=================Hr', // 11
        'r..t....#fffffff#ffffff#::,...H==p==p===========Hr', // 12
        'r......r#ffffffffffffff#::..,.H=================Hr', // 13
        '..,...r.#fffffff#ffffff#::t..,HHHH==HHHHHH==HHHHHr', // 14
        'r..,..t.######ff########::.,..::::::::::::::::..,.', // 15
        'r....t..,...,....t....r.::::::::::::::::::::::..t.', // 16
        'r.,..t.....t...r..,....t::.,....,.::..t...::..r...', // 17
        '..t...r...,....t..,...,r::....t...::.,...,::...t..', // 18
        'r...t.......,...t.r..,..::..t...,.::..,...::..,,..', // 19
        'r.,....t......r...t....r::.,....,.::t...r,::..,r..', // 20
        'r...t..,....,.t..cc.c...::c..,.c..::..c...::~~~~..', // 21
        'r..,....t...t..,.c....c.::..cc.c..::...c..::~~~~..', // 22
        'r.....t....,..t..c...c..::c.....c.::..,...::~~~..r', // 23
        'r..t....,....c..t..,c..c::.c...cc.::..c...====~~..', // 24
        'r....,......t...c....c..::c.c.c...::.c...,..==~~..', // 25
        'r..,...t.......c......cc::.c...c..::c...~~~~==...r', // 26
        'r.....t.....,....c..c..c::..c....c::c...~~~~==.,..', // 27
        'r.,.::::::::::::::::::::::::::::::::::::~~~...~~~r', // 28
        'r...::::::::::::::::::::::::::::::::::::~~~...~~~r', // 29
        'r..,...t....t...c......c....t.c..cc...t......,~~~r', // 30
        'rr....t......t...c....,...r.....t.....,...,...t...', // 31
        'rrrttrrttrrrttrrrttrrttrrttrrrrrrttrrrttrttrrrttrr', // 32
        'rrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrr', // 33
      ],
      spawn: { x: 5.5, y: 29.5 },
      // Locked vault crate: ARC Foundry, between the two Sentinels.
      vault: { x: 41, y: 8, key: 'FOUNDRY KEY' },
      crates: [
        // Drop zone
        { x: 2, y: 30, tier: 1, kind: 'supply' },
        { x: 4, y: 31, tier: 1, kind: 'supply' },
        // Relay Outpost
        { x: 10, y: 8, tier: 2, kind: 'supply' },
        { x: 20, y: 8, tier: 2, kind: 'supply' },
        { x: 14, y: 13, tier: 2, kind: 'weapon' },
        { x: 21, y: 14, tier: 3, kind: 'supply' },
        // Scrapyard
        { x: 27, y: 22, tier: 2, kind: 'supply' },
        { x: 33, y: 24, tier: 2, kind: 'supply' },
        { x: 29, y: 25, tier: 2, kind: 'supply' },
        { x: 21, y: 26, tier: 1, kind: 'supply' },
        { x: 37, y: 24, tier: 2, kind: 'weapon' },
        { x: 22, y: 24, tier: 2, kind: 'supply' },
        // Toxic Marsh
        { x: 48, y: 22, tier: 3, kind: 'supply' },
        { x: 45, y: 29, tier: 3, kind: 'supply' },
        { x: 41, y: 30, tier: 2, kind: 'supply' },
        // ARC Foundry
        { x: 33, y: 3, tier: 3, kind: 'supply' },
        { x: 32, y: 5, tier: 3, kind: 'supply' },
        { x: 39, y: 10, tier: 3, kind: 'supply' },
        { x: 41, y: 12, tier: 2, kind: 'supply' },
        { x: 46, y: 11, tier: 3, kind: 'weapon' },
      ],
      enemySpawns: [
        // Approach / roads
        { type: 'scrapper', x: 16, y: 28 },
        { type: 'wasp', x: 14, y: 25 },
        // Scrapyard
        { type: 'scrapper', x: 22, y: 23 },
        { type: 'scrapper', x: 28, y: 24 },
        { type: 'scrapper', x: 32, y: 26 },
        { type: 'wasp', x: 36, y: 25 },
        // Relay Outpost
        { type: 'scrapper', x: 12, y: 9 },
        { type: 'scrapper', x: 21, y: 12 },
        { type: 'wasp', x: 19, y: 10 },
        { type: 'sentinel', x: 20, y: 9 },
        // Toxic Marsh
        { type: 'wasp', x: 48, y: 23 },
        { type: 'wasp', x: 44, y: 25 },
        { type: 'scrapper', x: 43, y: 28 },
        // ARC Foundry
        { type: 'sentinel', x: 37, y: 9 },
        { type: 'sentinel', x: 44, y: 9 },
        { type: 'wasp', x: 42, y: 7 },
        { type: 'scrapper', x: 40, y: 8 },
        { type: 'scrapper', x: 32, y: 12 },
        // Outside Foundry
        { type: 'scrapper', x: 30, y: 16 },
        { type: 'wasp', x: 39, y: 17 },
        { type: 'scrapper', x: 12, y: 18 },
      ],
      // Reinforcements that arrive once the elevator is called.
      waveSpawns: [
        { x: 32, y: 8 }, { x: 35, y: 13 }, { x: 44, y: 12 }, { x: 46, y: 8 },
        { x: 37, y: 17 }, { x: 40, y: 18 }, { x: 41, y: 16 }, { x: 33, y: 18 },
        { x: 31, y: 12 }, { x: 43, y: 13 }, { x: 40, y: 10 }, { x: 44, y: 17 },
      ],
      zones: [
        { id: 'foundry', name: 'ARC FOUNDRY', x0: 29, y0: 1, x1: 48, y1: 13, sub: 'HIGH VALUE // HIGH RISK' },
        { id: 'outpost', name: 'RELAY OUTPOST', x0: 8, y0: 6, x1: 23, y1: 15, sub: 'ABANDONED COMMS RELAY' },
        { id: 'marsh', name: 'TOXIC MARSH', x0: 40, y0: 21, x1: 49, y1: 31, sub: 'DO NOT DRINK THE WATER' },
        { id: 'scrapyard', name: 'SCRAPYARD', x0: 15, y0: 21, x1: 39, y1: 31, sub: 'SALVAGE RICH // SCRAPPER NESTS' },
        { id: 'drop', name: 'DROP ZONE', x0: 0, y0: 25, x1: 14, y1: 33, sub: "DON'T LOOK BACK" },
      ],
      pad: { x: 46, y: 4.5 },
      padTile: { x0: 44, y0: 3, x1: 47, y1: 5 },
    },
    {
      id: 'docks',
      name: 'FLOODED DOCKS',
      sub: 'TOXIC WATER // HIGH RISK',
      mapW: 50,
      mapH: 34,
      rows: [
        'rrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrr', // 0
        'r############rrrrrrrrrrrrrrrrrrrrrrHHHHHHHHHHHHHHr', // 1
        'r#=======fff#.~~~~~~~~~~~~~~~~~~~~.HffffffffffffHr', // 2
        'r#=======fff#.~~~~~~~~~~~~~~~~~~~~.HffffffffxxxxHr', // 3
        'r#=======fff#.~~~~~~~~~~~~~~~r~~~~.HffccffffxxxxHr', // 4
        'r#=======fff#.~~~~~~~p=====p~~~~~~.HffffffffxxxxHr', // 5
        'r#fffffffff==.~~~~~~~=======~~~~~~.HffffffffffffHr', // 6
        'r#ffccfffff=====================================Hr', // 7
        'r#ffffffpff=====================================Hr', // 8
        'r#ffffffpfff#.~~~~~~~=======~~~~~~.HffffffffffffHr', // 9
        'r#fccfffffff#.~~~~~~~p=====p~~~~~~.HffffffffccffHr', // 10
        'r#ffffffppff#.~~~~~~~~~~~~~~~~~~~~.HfccfffffccffHr', // 11
        'r#ffffffffff#.~~~~~r~~~~~~~~~~~~~~.HfccfffffffffHr', // 12
        'r########fff#.~~~c~~~~~~~~~~~~~~~~.HffffpppfffffHr', // 13
        'r,..,....ffff..........===.........HffffffffffppHr', // 14
        'r~~~~==~~~............:===.........HccffffffffffHr', // 15
        'r~r~~==~~~.t.......,..::........,t.HffffffffffffHr', // 16
        'r~~~~==r~~.,ccc.ccc,..::,ccc.c..,..H============Hr', // 17
        'r~~~~==~~~..c....,c...::.c...cc::......====......r', // 18
        'r~ff===~~~.,c.....c.,.::,c...cc::,..============.r', // 19
        'r~fpf==~r~..,.,.......::.,.,...::...ffffffffffffrr', // 20
        'r~ff===~~~,......,..p.::......,::...fffffffccfff.r', // 21
        'r~~~~==~~~.....,......::..p.,..::...ffcccfffffff.r', // 22
        'r~========:::::::::::::::::::::::::::fcfffffffffrr', // 23
        'r~========:::::::::::::::::::::::::::fffffffffff.r', // 24
        'r~~~~==~~~....,,......::...,,..::...ffffffffccff.r', // 25
        'r~~~~==~~~..ccc..ccc.,::.ccc.ccc:.,.ffffffffffffrr', // 26
        'r~ff===~~~,..,c..c....::.c,..c.::...fffccfffffff.r', // 27
        'r~fpf==~~~....c..c....::.c...c.::...ffffffffffff.r', // 28
        'r~ff===r~~..:::::::::::::::::::::::::fffffffffffrr', // 29
        'r~~~~==~~~.,:::::::::::::::::::::::::fffffppffff.r', // 30
        'r~~~~==~r~...t.c.,c...::..c..c,,.t..============.r', // 31
        'r~~~~==~~~.,........,.::,........,..rffrffrffrff.r', // 32
        'rrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrr', // 33
      ],
      spawn: { x: 45.5, y: 29.5 },
      // Locked vault crate: middle of the Cargo Terminal.
      vault: { x: 41, y: 9, key: 'FOUNDRY KEY' },
      crates: [
        // South Quay
        { x: 42, y: 27, tier: 1, kind: 'supply' },
        { x: 46, y: 26, tier: 1, kind: 'supply' },
        // Sluice Channel
        { x: 2, y: 20, tier: 3, kind: 'supply' },
        { x: 2, y: 28, tier: 3, kind: 'supply' },
        { x: 6, y: 17, tier: 2, kind: 'supply' },
        // Container Yard
        { x: 11, y: 25, tier: 1, kind: 'supply' },
        { x: 15, y: 21, tier: 2, kind: 'supply' },
        { x: 20, y: 18, tier: 2, kind: 'supply' },
        { x: 27, y: 21, tier: 2, kind: 'supply' },
        { x: 33, y: 21, tier: 2, kind: 'weapon' },
        { x: 20, y: 30, tier: 2, kind: 'supply' },
        { x: 28, y: 28, tier: 2, kind: 'supply' },
        // Toxic Basin
        { x: 22, y: 6, tier: 3, kind: 'weapon' },
        { x: 26, y: 9, tier: 3, kind: 'supply' },
        { x: 16, y: 8, tier: 2, kind: 'supply' },
        // Cargo Terminal
        { x: 36, y: 3, tier: 3, kind: 'supply' },
        { x: 41, y: 3, tier: 3, kind: 'supply' },
        { x: 43, y: 14, tier: 2, kind: 'supply' },
        { x: 46, y: 8, tier: 3, kind: 'weapon' },
        { x: 37, y: 14, tier: 3, kind: 'supply' },
      ],
      enemySpawns: [
        // South Quay
        { type: 'scrapper', x: 37, y: 26 },
        { type: 'wasp', x: 40, y: 21 },
        // Sluice Channel
        { type: 'wasp', x: 5, y: 18 },
        { type: 'wasp', x: 5, y: 28 },
        { type: 'scrapper', x: 5, y: 20 },
        // Container Yard
        { type: 'scrapper', x: 20, y: 17 },
        { type: 'scrapper', x: 27, y: 20 },
        { type: 'scrapper', x: 19, y: 25 },
        { type: 'wasp', x: 29, y: 25 },
        // Toxic Basin
        { type: 'wasp', x: 17, y: 6 },
        { type: 'wasp', x: 31, y: 6 },
        { type: 'sentinel', x: 25, y: 6 },
        // Cargo Terminal
        { type: 'sentinel', x: 40, y: 5 },
        { type: 'sentinel', x: 45, y: 13 },
        { type: 'wasp', x: 37, y: 8 },
        { type: 'wasp', x: 42, y: 9 },
        { type: 'scrapper', x: 36, y: 10 },
        { type: 'scrapper', x: 41, y: 12 },
        // Pump Station
        { type: 'sentinel', x: 6, y: 10 },
        { type: 'wasp', x: 7, y: 3 },
        { type: 'scrapper', x: 10, y: 8 },
      ],
      waveSpawns: [
        { x: 5, y: 14 }, { x: 7, y: 14 }, { x: 9, y: 14 }, { x: 11, y: 14 },
        { x: 13, y: 4 }, { x: 13, y: 10 }, { x: 13, y: 12 }, { x: 14, y: 7 },
        { x: 16, y: 8 }, { x: 30, y: 7 }, { x: 39, y: 17 }, { x: 42, y: 6 },
      ],
      zones: [
        { id: 'pump', name: 'PUMP STATION', x0: 1, y0: 1, x1: 12, y1: 14, sub: 'FLOOD CONTROL // CRATE CACHE' },
        { id: 'basin', name: 'TOXIC BASIN', x0: 13, y0: 1, x1: 34, y1: 14, sub: 'DO NOT DRINK THE WATER' },
        { id: 'terminal', name: 'CARGO TERMINAL', x0: 35, y0: 1, x1: 48, y1: 17, sub: 'HIGH VALUE // EXTRACTION PAD' },
        { id: 'yard', name: 'CONTAINER YARD', x0: 10, y0: 15, x1: 34, y1: 32, sub: 'SCRAPPER NESTS // GOOD LOOT' },
        { id: 'sluice', name: 'SLUICE CHANNEL', x0: 1, y0: 15, x1: 9, y1: 32, sub: 'TOXIC RUNOFF // WASPS' },
        { id: 'quay', name: 'SOUTH QUAY', x0: 35, y0: 18, x1: 48, y1: 32, sub: "DROP ZONE // DON'T LOOK BACK" },
      ],
      pad: { x: 46, y: 4.5 },
      padTile: { x0: 44, y0: 3, x1: 47, y1: 5 },
    },
    {
      id: 'substation',
      name: 'THE SUBSTATION',
      sub: 'LIVE GRID // HIGH RISK',
      mapW: 50,
      mapH: 34,
      rows: [
        'rrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrr', // 0
        'r..,.,,.......,......,.....,..,.,.......,..,.....r', // 1
        'r..HHHHHHHHHHHHHH,,........,..~~~~~~~==~~~~~~~~.,r', // 2
        'r..H=======H====H...........t.~~~~~~~==~~~~~~~~..r', // 3
        'r..H=xxxx==H=p==H...,r.....,,.~~~~~~~==~~~~~~~~,.r', // 4
        'r..H=xxxx==H====H.,...........~~~~~~pfff~~~~~~~,.r', // 5
        'r..H=xxxx========....,...,....~~~~~~ffff~~~~~~~..r', // 6
        'r..H=============.......,t..tt~~~~~~fffp~~~~~~~..r', // 7
        'r..H============H.............~~~~~~~==~~~~~~~~..r', // 8
        'r..H=========p==H.............~~~~~~~==~~~~~~~~..r', // 9
        'r..H============H.,........,..~~~~~~~==~~~~~~~~..r', // 10
        'r,.HHHHHH==HHHHHH.............~~~~~~~==~~~~~~~~..r', // 11
        'r.::::::::::::::::::::::::::::::::::::::::::::::.r', // 12
        'r.::::::::::::::::::::::::::::::::::::::::::::::.r', // 13
        'r......rfffffffffffffffffffffffffffffffffff...,.rr', // 14
        'r...,t,.fffffffffffffffffffffffffffffffffff......r', // 15
        'r....,..ffffpfffffffpfffffffpHHH=HHHpffffff..,t..r', // 16
        'r,......fffffffffffffffffffffHp====Hfffffff....,,r', // 17
        'r.....,.ffffpfffffffpfffffffpH====pHpffffff......r', // 18
        'r..,....fffffffffffffffffffffHHH=HHHffffffft...,,r', // 19
        'r..,..,,ffffpfffffffpfffffffpfffffffpffffff...,,.r', // 20
        'rr....t,fffffffffffffffffffffffffffffffffff,,..,.r', // 21
        'r..................,H...r.,.r...Hr.,..::...,.r,..r', // 22
        'r..,.,,.t.r..,,.............,......,..::.......,.r', // 23
        'r.......,...,..t.,.......,.,.....t....::.,....,,.r', // 24
        'r.rccc...ccc...cc.....,.......r..fffff::fffffff..r', // 25
        'r,..r......t.,..,.....~~~=~~~,,,.fffffffffffffft.r', // 26
        'r..,.,..........,.....~~~=~~~....cfffffffffffff..r', // 27
        'r.r,cccc...ccc.,cct,..~~~=~~~..,,cfffffffffffff..r', // 28
        'r,......,,,,,.,....,,.~~~=~~~....ffffffffffffff,.r', // 29
        'r......,.........,,...~~~=~~~....ffffffffffffff..r', // 30
        'r..ccccc.,..cccc.....,.,.....t...ffffffffffffff..r', // 31
        'r...,....,...........,..t...t........,...........r', // 32
        'rrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrr', // 33
      ],
      spawn: { x: 40.5, y: 29.5 },
      crates: [
        // South Gate
        { x: 42, y: 30, tier: 1, kind: 'supply' },
        { x: 45, y: 28, tier: 1, kind: 'supply' },
        // Storage Depot
        { x: 5, y: 26, tier: 2, kind: 'supply' },
        { x: 13, y: 26, tier: 2, kind: 'supply' },
        { x: 6, y: 29, tier: 2, kind: 'supply' },
        { x: 14, y: 29, tier: 2, kind: 'supply' },
        { x: 9, y: 32, tier: 1, kind: 'supply' },
        { x: 18, y: 24, tier: 1, kind: 'supply' },
        // Switchyard
        { x: 10, y: 15, tier: 2, kind: 'supply' },
        { x: 17, y: 17, tier: 2, kind: 'supply' },
        { x: 24, y: 15, tier: 2, kind: 'supply' },
        { x: 38, y: 19, tier: 2, kind: 'supply' },
        { x: 26, y: 21, tier: 2, kind: 'weapon' },
        { x: 33, y: 17, tier: 2, kind: 'weapon' },
        // North road
        { x: 24, y: 10, tier: 2, kind: 'supply' },
        // Coolant Basin
        { x: 47, y: 7, tier: 3, kind: 'supply' },
        { x: 37, y: 5, tier: 3, kind: 'supply' },
        { x: 38, y: 6, tier: 3, kind: 'weapon' },
        // Control Block
        { x: 12, y: 5, tier: 3, kind: 'supply' },
        { x: 14, y: 9, tier: 3, kind: 'weapon' },
      ],
      enemySpawns: [
        // South Gate
        { type: 'scrapper', x: 36, y: 30 },
        { type: 'scrapper', x: 34, y: 29 },
        { type: 'wasp', x: 38, y: 26 },
        // Storage Depot
        { type: 'scrapper', x: 4, y: 24 },
        { type: 'scrapper', x: 8, y: 27 },
        { type: 'scrapper', x: 12, y: 30 },
        { type: 'wasp', x: 10, y: 24 },
        { type: 'scrapper', x: 16, y: 26 },
        { type: 'wasp', x: 7, y: 32 },
        // Switchyard
        { type: 'scrapper', x: 12, y: 17 },
        { type: 'scrapper', x: 21, y: 17 },
        { type: 'scrapper', x: 28, y: 19 },
        { type: 'scrapper', x: 37, y: 20 },
        { type: 'wasp', x: 24, y: 19 },
        { type: 'wasp', x: 32, y: 15 },
        { type: 'sentinel', x: 18, y: 20 },
        { type: 'sentinel', x: 37, y: 17 },
        { type: 'wasp', x: 40, y: 15 },
        // North road and basin
        { type: 'wasp', x: 33, y: 12 },
        { type: 'wasp', x: 42, y: 12 },
        { type: 'scrapper', x: 26, y: 12 },
        { type: 'wasp', x: 41, y: 7 },
        { type: 'wasp', x: 34, y: 6 },
        // Control Block
        { type: 'sentinel', x: 11, y: 8 },
        { type: 'sentinel', x: 14, y: 7 },
        { type: 'scrapper', x: 12, y: 7 },
        { type: 'scrapper', x: 20, y: 12 },
        { type: 'wasp', x: 27, y: 7 },
        // Outside the block
        { type: 'scrapper', x: 44, y: 12 },
        { type: 'wasp', x: 21, y: 14 },
        { type: 'scrapper', x: 6, y: 19 },
        { type: 'wasp', x: 14, y: 22 },
      ],
      // Reinforcements that arrive once the lift is called in the control block.
      waveSpawns: [
        { x: 4, y: 12 }, { x: 9, y: 13 }, { x: 14, y: 12 }, { x: 20, y: 12 },
        { x: 24, y: 13 }, { x: 13, y: 3 }, { x: 14, y: 8 }, { x: 11, y: 9 },
        { x: 4, y: 9 }, { x: 15, y: 3 }, { x: 17, y: 7 }, { x: 16, y: 13 },
      ],
      zones: [
        { id: 'control', name: 'CONTROL BLOCK', x0: 1, y0: 1, x1: 20, y1: 11, sub: 'FREIGHT LIFT // EXTRACT' },
        { id: 'coolant', name: 'COOLANT BASIN', x0: 21, y0: 1, x1: 48, y1: 11, sub: 'ISLAND CACHE // WASPS' },
        { id: 'switch', name: 'SWITCHYARD', x0: 5, y0: 12, x1: 45, y1: 21, sub: 'HIGH RISK // SCRAPPER NESTS' },
        { id: 'depot', name: 'STORAGE DEPOT', x0: 1, y0: 22, x1: 19, y1: 32, sub: 'GOOD LOOT // TIGHT LANES' },
        { id: 'gate', name: 'SOUTH GATE', x0: 20, y0: 22, x1: 48, y1: 32, sub: "DROP ZONE // DON'T LOOK BACK" },
      ],
      pad: { x: 6.5, y: 5 },
      padTile: { x0: 5, y0: 4, x1: 8, y1: 6 },
    },
  ];

  const ELEVATOR_TIME = 24;
  // Reinforcements while the elevator is coming: `first` arrive at once, then one every `every` seconds.
  const WAVES = { first: 2, every: 6.5, maxAlive: 3, maxSentinels: 1 };

  window.GameData = {
    VIEW_W, VIEW_H, RES, TILE, PLAYER_HP_MULT, START_AMMO_MULT, PAL, WEAPONS, WEAPON_IDS, FREE_WEAPON, MASTERY_MAX, MASTERY, GEAR_SLOTS, THROWABLES, VAULT, UPGRADES, ITEMS, ENEMY_DEFS,
    MAPS, ELEVATOR_TIME, WAVES, PLAYER_SPEED,
  };
})();
