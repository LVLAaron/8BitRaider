/* 8-Bit Raider — core: save data, input, menus, state transitions, main loop */
(function () {
  'use strict';

  const D = window.GameData;
  const P = D.PAL;
  const T = D.TILE;
  const VW = D.VIEW_W, VH = D.VIEW_H;
  const SAVE_KEY = 'eight-bit-raider-save-v1';
  const MENU_COUNT = 6;
  const REDEPLOY_DELAY = 1; // seconds the results screen stays up before it can be skipped into a raid
  const clamp = (v, a, b) => (v < a ? a : (v > b ? b : v));

  function defaultSave() {
    return {
      salvage: 0, bestHaul: 0, raids: 0, extracts: 0, kills: 0, muted: false, mapId: 'wasteland',
      musicTheme: 'default',
      upgrades: { plating: 0, tuning: 0, scavenger: 0 },
      stash: {}, // item name -> { color, count, total }
      weapons: {}, // weapon id -> how many are owned (the free weapon is never stored)
      mastery: {}, // weapon id -> mastery tier bought for it (0 is left out)
      loadout: [D.FREE_WEAPON, null],
      gear: { throwable: null, key: null }, // stash item name picked for each gear slot
      pending: null, // what the raid in progress stands to lose: { guns: [id], gear: [{ name, count }] }
    };
  }

  class Game {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.save = this.loadSave();
      this.forfeitPending(); // the page closed mid-raid last time
      const savedMap = D.MAPS.findIndex((m) => m.id === this.save.mapId);
      this.mapIndex = savedMap >= 0 ? savedMap : 0;
      this.currentMap = D.MAPS[this.mapIndex];
      this.world = new window.World(this.currentMap);
      this.audio = new window.Sound.AudioSys(this.save.muted, this.save.musicTheme);

      this.state = 'menu';
      this.overlay = null;
      this.overlayMsg = null;
      this.menuIndex = 0;
      this.raid = null;
      this.invIndex = 0;
      this.loadoutSlot = 0;
      this.gunIndex = 0;
      this.results = null;
      this.musicDelay = 0;
      this.nextId = 1;

      this.time = 0;
      this.dt = 0;
      this.last = 0;
      this.keys = Object.create(null);
      this.mouse = { x: VW / 2, y: VH / 2, down: false, pressed: false, inside: false };
      this.buttons = [];
      this.hoverId = null;
      this.cursor = 'default';

      // Attract mode: a demo raid starts after a spell of no input on the hub (see js/demo.js).
      this.demo = { active: false, idle: 0, fade: 0, restartIn: 0, runs: 0, mapIndex: 0 };

      this.frame = this.frame.bind(this);
      this.bindEvents();
      this.audio.setMusic('menu');
    }

    /* ---------------- save ---------------- */

    loadSave() {
      const s = defaultSave();
      try {
        const raw = localStorage.getItem(SAVE_KEY);
        if (raw) {
          const o = JSON.parse(raw);
          for (const k of ['salvage', 'bestHaul', 'raids', 'extracts', 'kills']) {
            if (Number.isFinite(o[k])) s[k] = Math.max(0, Math.floor(o[k]));
          }
          s.muted = !!o.muted;
          if (o.musicTheme && window.Sound && window.Sound.THEMES[o.musicTheme]) s.musicTheme = o.musicTheme;
          if (typeof o.mapId === 'string' && D.MAPS.some((m) => m.id === o.mapId)) s.mapId = o.mapId;
          if (o.stash && typeof o.stash === 'object') {
            for (const name of Object.keys(o.stash)) {
              const it = o.stash[name];
              if (!it || !(it.count >= 1) || !(it.total >= 0) || !Number.isFinite(it.count) || !Number.isFinite(it.total)) continue;
              s.stash[name] = {
                color: /^#[0-9a-f]{6}$/i.test(it.color) ? it.color : P.gold,
                count: Math.floor(it.count), total: Math.floor(it.total),
              };
            }
          }
          for (const id of D.WEAPON_IDS) {
            const n = o.weapons ? Math.floor(o.weapons[id]) : 0;
            if (id !== D.FREE_WEAPON && Number.isFinite(n) && n > 0) s.weapons[id] = n;
          }
          for (const id of D.WEAPON_IDS) {
            const lv = o.mastery ? Math.floor(o.mastery[id]) : 0;
            if (Number.isFinite(lv) && lv > 0) s.mastery[id] = clamp(lv, 0, D.MASTERY_MAX);
          }
          if (Array.isArray(o.loadout)) {
            // Ownership is checked by fixLoadout() when a raid is built.
            const lo = [0, 1].map((i) => (D.WEAPON_IDS.includes(o.loadout[i]) ? o.loadout[i] : null));
            if (lo[0] === lo[1]) lo[1] = null;
            if (lo[0] || lo[1]) s.loadout = lo;
          }
          for (const g of D.GEAR_SLOTS) {
            const name = o.gear ? o.gear[g.id] : null;
            if (g.items.some((it) => it.name === name)) s.gear[g.id] = name;
          }
          if (o.pending && typeof o.pending === 'object') {
            const guns = Array.isArray(o.pending.guns) ? o.pending.guns : [];
            const gear = Array.isArray(o.pending.gear) ? o.pending.gear : [];
            s.pending = {
              guns: guns.filter((id) => D.WEAPON_IDS.includes(id) && id !== D.FREE_WEAPON),
              gear: gear.filter((g) => g && typeof g.name === 'string' && g.count >= 1),
            };
          }
          if (o.upgrades) {
            for (const id of Object.keys(s.upgrades)) {
              const v = Math.floor(o.upgrades[id]);
              if (Number.isFinite(v)) s.upgrades[id] = clamp(v, 0, 3);
            }
          }
        }
      } catch (e) { /* storage unavailable: play without persistence */ }
      return s;
    }

    writeSave() {
      try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.save)); } catch (e) { /* ignore */ }
    }

    /* ---------------- input ---------------- */

    bindEvents() {
      window.addEventListener('keydown', (e) => this.onKeyDown(e));
      window.addEventListener('keyup', (e) => { this.keys[e.code] = false; });
      window.addEventListener('mouseup', (e) => { if (e.button === 0) { this.mouse.down = false; } });
      window.addEventListener('blur', () => {
        this.keys = Object.create(null);
        this.mouse.down = false;
        this.mouse.pressed = false;
        if (this.state === 'raid' && this.raid && !this.raid.dead && !this.raid.extracted && !this.demo.active) this.pause();
      });
      this.canvas.addEventListener('mousemove', (e) => this.updateMouse(e));
      this.canvas.addEventListener('mouseleave', () => { this.mouse.inside = false; });
      this.canvas.addEventListener('mousedown', (e) => this.onMouseDown(e));
      this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    }

    updateMouse(e) {
      if (this.demo.active) this.exitDemo(); // moving the mouse calls the demo off
      this.demo.idle = 0;
      const r = this.canvas.getBoundingClientRect();
      if (!r.width || !r.height) return;
      this.mouse.x = clamp(((e.clientX - r.left) / r.width) * VW, 0, VW - 1);
      this.mouse.y = clamp(((e.clientY - r.top) / r.height) * VH, 0, VH - 1);
      this.mouse.inside = true;
    }

    onMouseDown(e) {
      if (e.button !== 0) return;
      if (this.demo.active) { this.exitDemo(); return; }
      this.demo.idle = 0;
      this.updateMouse(e);
      this.audio.unlock();
      this.mouse.down = true;
      this.mouse.pressed = true;
      if (this.state !== 'raid') {
        e.preventDefault();
        this.handleClick();
      } else {
        try { this.canvas.focus({ preventScroll: true }); } catch (err) { /* ignore */ }
      }
    }

    onKeyDown(e) {
      const code = e.code;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(code)) e.preventDefault();
      if (e.repeat) {
        if (this.state === 'raid' && (code.startsWith('Key') || code.startsWith('Arrow') || code === 'ShiftLeft' || code === 'ShiftRight')) {
          this.keys[code] = true;
        }
        return;
      }
      this.audio.unlock();
      this.keys[code] = true;
      this.demo.idle = 0; // any input restarts the attract-mode wait
      if (code === 'KeyM') { this.toggleMute(); return; }
      if (code === 'KeyF') { this.toggleFullscreen(); return; }
      if (this.demo.active) { this.exitDemo(); return; } // any key calls the demo off

      if (this.state === 'menu') this.menuKey(code);
      else if (this.state === 'raid') this.raidKey(code);
      else if (this.state === 'paused') this.pauseKey(code);
      else if (this.state === 'inventory') this.inventoryKey(code);
      else if (this.state === 'results') this.resultsKey(code);
    }

    addButton(id, x, y, w, h, cb, disabled) {
      const m = this.mouse;
      const hover = !disabled && m.x >= x && m.x <= x + w && m.y >= y && m.y <= y + h;
      const btn = { id, x, y, w, h, cb, disabled: !!disabled, hover };
      this.buttons.push(btn);
      if (hover && !this.hoverId) this.hoverId = id;
      return btn;
    }

    handleClick() {
      const m = this.mouse;
      for (let i = this.buttons.length - 1; i >= 0; i--) {
        const b = this.buttons[i];
        if (b.disabled) continue;
        if (m.x >= b.x && m.x <= b.x + b.w && m.y >= b.y && m.y <= b.y + b.h) {
          b.cb();
          return;
        }
      }
    }

    /* ---------------- settings & menus ---------------- */

    toggleMute() {
      this.audio.unlock();
      const muted = this.audio.toggleMute();
      this.save.muted = muted;
      this.writeSave();
      if (this.state === 'raid' && this.raid) {
        this.addToast(muted ? 'SOUND OFF' : 'SOUND ON', '', P.dim, 1.2);
      }
    }

    toggleFullscreen() {
      try {
        if (!document.fullscreenElement) {
          const el = document.documentElement;
          if (el.requestFullscreen) el.requestFullscreen();
        } else if (document.exitFullscreen) {
          document.exitFullscreen();
        }
      } catch (e) { /* ignore */ }
    }

    getMap() {
      return D.MAPS[this.mapIndex] || D.MAPS[0];
    }

    setMusicTheme(id) {
      const Theme = window.Sound.THEMES[id];
      if (!Theme || this.save.musicTheme === id) return;
      this.save.musicTheme = id;
      this.writeSave();
      this.audio.setTheme(id);
      this.audio.sfx('ui_select');
      this.overlayMsg = { text: 'THEME: ' + Theme.name, color: P.gold, t: 1.8 };
    }

    stepMusicTheme(dir) {
      const order = window.Sound.THEME_ORDER;
      const n = order.length;
      const cur = order.indexOf(this.save.musicTheme);
      this.setMusicTheme(order[((cur < 0 ? 0 : cur) + dir + n) % n]);
    }

    cycleMap(dir) {
      const n = D.MAPS.length;
      this.mapIndex = ((this.mapIndex + dir) % n + n) % n;
      this.currentMap = this.getMap();
      this.save.mapId = this.currentMap.id;
      this.writeSave();
      this.audio.sfx('ui_move');
    }

    menuKey(code) {
      if (this.overlay === 'music') {
        if (code === 'Escape' || code === 'KeyT') this.closeOverlay();
        else if (code === 'ArrowUp' || code === 'KeyW') this.stepMusicTheme(-1);
        else if (code === 'ArrowDown' || code === 'KeyS') this.stepMusicTheme(1);
        return;
      }
      if (this.overlay === 'workshop') {
        if (code === 'Escape' || code === 'KeyU') this.closeOverlay();
        else if (code === 'Digit1' || code === 'Numpad1') this.buyUpgrade(0);
        else if (code === 'Digit2' || code === 'Numpad2') this.buyUpgrade(1);
        else if (code === 'Digit3' || code === 'Numpad3') this.buyUpgrade(2);
        return;
      }
      if (this.overlay === 'loadout') { this.loadoutKey(code); return; }
      if (this.overlay === 'stash') { this.stashKey(code); return; }
      if (this.overlay === 'help') {
        if (['Escape', 'KeyH', 'Enter', 'Space'].includes(code)) this.closeOverlay();
        return;
      }
      if (code === 'ArrowUp' || code === 'KeyW') {
        this.menuIndex = (this.menuIndex + MENU_COUNT - 1) % MENU_COUNT;
        this.audio.sfx('ui_move');
      } else if (code === 'ArrowDown' || code === 'KeyS') {
        this.menuIndex = (this.menuIndex + 1) % MENU_COUNT;
        this.audio.sfx('ui_move');
      } else if (code === 'ArrowLeft' || code === 'KeyA') {
        this.cycleMap(-1);
      } else if (code === 'ArrowRight' || code === 'KeyD') {
        this.cycleMap(1);
      } else if (code === 'Enter' || code === 'Space') {
        this.activateMenu(this.menuIndex);
      } else if (code === 'Digit1') this.activateMenu(0);
      else if (code === 'KeyI' || code === 'Tab' || code === 'Digit2') this.activateMenu(2);
      else if (code === 'KeyU' || code === 'Digit3') this.activateMenu(3);
      else if (code === 'KeyT' || code === 'Digit4') this.activateMenu(4);
      else if (code === 'KeyH' || code === 'Digit5') this.activateMenu(5);
      else if (code === 'KeyL' || code === 'Digit6') this.activateMenu(1);
    }

    activateMenu(i) {
      this.menuIndex = i;
      if (i === 0) { this.audio.sfx('ui_select'); this.startRaid(); }
      else if (i === 1) { this.audio.sfx('ui_select'); this.openLoadout(); }
      else if (i === 2) { this.audio.sfx('ui_select'); this.openStash(); }
      else if (i === 3) { this.audio.sfx('ui_select'); this.overlay = 'workshop'; this.overlayMsg = null; }
      else if (i === 4) { this.audio.sfx('ui_select'); this.overlay = 'music'; this.overlayMsg = null; }
      else { this.audio.sfx('ui_select'); this.overlay = 'help'; }
    }

    closeOverlay() {
      this.overlay = null;
      this.overlayMsg = null;
      this.menuIndex = 0;
      this.audio.sfx('ui_back');
    }

    buyUpgrade(i) {
      const up = D.UPGRADES[i];
      if (!up) return;
      const lvl = this.save.upgrades[up.id] || 0;
      if (lvl >= up.max) {
        this.overlayMsg = { text: 'ALREADY AT MAX LEVEL', color: P.faint, t: 1.6 };
        this.audio.sfx('deny');
        return;
      }
      const cost = up.costs[lvl];
      if (this.save.salvage < cost) {
        this.overlayMsg = { text: 'NOT ENOUGH SALVAGE', color: P.red, t: 1.6 };
        this.audio.sfx('deny');
        return;
      }
      this.save.salvage -= cost;
      this.save.upgrades[up.id] = lvl + 1;
      this.writeSave();
      this.audio.sfx('buy');
      this.overlayMsg = { text: up.name + ' UPGRADED TO LV ' + (lvl + 1), color: P.green, t: 2.2 };
    }

    pause() {
      if (this.demo.active) return; // attract mode is never paused
      if (this.state !== 'raid' || !this.raid || this.raid.dead || this.raid.extracted) return;
      this.state = 'paused';
      this.mouse.down = false;
      this.mouse.pressed = false;
      this.keys = Object.create(null);
      this.audio.setMusic(null);
      this.audio.sfx('ui_back');
    }

    resume() {
      if (this.state !== 'paused' || !this.raid) return;
      this.state = 'raid';
      // The click that closed the pause menu must not also pull the trigger.
      this.mouse.down = false;
      this.mouse.pressed = false;
      const el = this.raid.elevator;
      this.audio.setMusic(el.state === 'idle' ? 'raid' : 'elevator');
      this.audio.setIntensity(el.state === 'incoming' ? 2 : 1);
      this.audio.sfx('ui_select');
    }

    abandonRaid() {
      if (this.raid) {
        this.save.kills = (this.save.kills || 0) + this.raid.kills;
        this.settleWeapons(false);
        this.settleGear(false);
        this.save.pending = null;
        this.writeSave();
      }
      this.state = 'menu';
      this.overlay = null;
      this.raid = null;
      this.results = null;
      this.mouse.down = false;
      this.mouse.pressed = false;
      this.keys = Object.create(null);
      this.menuIndex = 0;
      this.audio.setMusic('menu');
      this.audio.setIntensity(1);
      this.audio.sfx('ui_back');
    }

    returnToMenu() {
      this.state = 'menu';
      this.overlay = null;
      this.raid = null;
      this.results = null;
      this.musicDelay = 0;
      this.mouse.down = false;
      this.mouse.pressed = false;
      this.menuIndex = 0;
      this.audio.setMusic('menu');
      this.audio.setIntensity(1);
      this.audio.sfx('ui_back');
    }

    pauseKey(code) {
      if (code === 'Escape' || code === 'KeyP' || code === 'Enter') this.resume();
      else if (code === 'KeyX') this.abandonRaid();
    }

    resultsKey(code) {
      if (code === 'Enter' || code === 'Space' || code === 'KeyR') this.redeploy();
      else if (code === 'Escape') this.returnToMenu();
    }

    redeploy() {
      // Dash and reload also redeploy, so ignore presses still coming in from the raid.
      if (!this.results || this.time - this.results.shownAt < REDEPLOY_DELAY) return;
      this.startRaid();
    }

    raidKey(code) {
      const r = this.raid;
      if (!r) return;
      if (code === 'Escape' || code === 'KeyP') { this.pause(); return; }
      if (r.dead || r.extracted) return;
      if (code === 'Tab' || code === 'KeyI') { this.openInventory(); return; }
      if (code === 'KeyR') this.startReload();
      else if (code === 'KeyQ') this.useMed();
      else if (code === 'KeyE') this.tryInteract();
      else if (code === 'KeyG') this.throwItem();
      else if (code === 'Digit3' || code === 'Numpad3') this.switchThrowable();
      else if (code === 'Space') this.tryDash();
      else if (code === 'Digit1' || code === 'Numpad1') this.switchWeapon(0);
      else if (code === 'Digit2' || code === 'Numpad2') this.switchWeapon(1);
    }

    /* ---------------- raid lifecycle ---------------- */

    zoneAt(x, y, map) {
      const c = Math.floor(x / T), rr = Math.floor(y / T);
      const m = map || this.currentMap || D.MAPS[0];
      for (const z of m.zones) {
        if (c >= z.x0 && c <= z.x1 && rr >= z.y0 && rr <= z.y1) return z;
      }
      return null;
    }

    /** demo = true builds a throwaway raid for attract mode: nothing in the save is touched. */
    startRaid(demo) {
      demo = !!demo;
      if (!demo) {
        this.audio.unlock();
        this.audio.sfx('ui_select');
      }
      this.overlay = null;
      this.overlayMsg = null;
      this.results = null;
      this.musicDelay = 0;
      this.nextId = 1;

      const map = this.getMap();
      this.currentMap = map;
      if (!demo) this.save.mapId = map.id;
      this.world = new window.World(map);

      const up = this.save.upgrades;
      const maxHp = (100 + 20 * (up.plating || 0)) * D.PLAYER_HP_MULT;
      const dmgMult = 1 + 0.12 * (up.tuning || 0);
      const lootMult = 1 + 0.12 * (up.scavenger || 0);

      if (!demo) this.save.raids = (this.save.raids || 0) + 1;

      const weapons = this.buildRaidWeapons();
      const brought = weapons.filter((w) => w && w.id !== D.FREE_WEAPON).map((w) => w.id);
      const gear = this.buildRaidGear();
      // Saved up front, so closing the page mid-raid loses these the same way dying does.
      // A demo raid risks nothing, so it must not record anything here.
      if (!demo) {
        this.save.pending = {
          guns: brought,
          gear: Object.values(gear).filter(Boolean).map((g) => ({ name: g.name, count: g.packed })),
        };
        this.writeSave();
      }

      const slot = weapons[0] ? 0 : 1;
      const player = {
        x: map.spawn.x * T, y: map.spawn.y * T, angle: 0, r: 4.5, speed: D.PLAYER_SPEED,
        hp: maxHp, maxHp, stamina: 100, exhausted: false, sprinting: false,
        weapons, slot,
        meds: 2, maxMeds: 2, dmgMult, lootMult,
        fireCooldown: 0, dryCd: 0, reloading: false, reloadTimer: 0, reloadTotal: 0, bloom: 0,
        dashCooldown: 0, dashTime: 0, dashDirX: 1, dashDirY: 0, dashTrail: 0,
        invuln: 0, hurtFlash: 0, healCooldown: 0, healFlash: 0,
        walkPhase: 0, moving: false, footTimer: 0, muzzleFlash: 0, muzzleAngle: 0,
        weaponId: weapons[slot].id, dead: false,
      };

      const crates = map.crates.map((c, i) => ({
        x: c.x * T + T / 2, y: c.y * T + T / 2, col: c.x, row: c.y,
        tier: c.tier, kind: c.kind, opened: false, seed: i * 1.37, bump: 0,
      }));
      if (map.vault) {
        const v = map.vault;
        crates.push({
          x: v.x * T + T / 2, y: v.y * T + T / 2, col: v.x, row: v.y,
          tier: 3, kind: 'vault', key: v.key, opened: false, seed: 0.5, bump: 0,
        });
      }

      const enemies = map.enemySpawns.map((s, i) => this.makeEnemy(s.type, s.x * T + T / 2, s.y * T + T / 2, { seed: i * 0.77 }));

      const cam = {
        x: clamp(player.x - VW / 2, 0, this.world.pxW - VW),
        y: clamp(player.y - VH / 2, 0, this.world.pxH - VH),
        shake: 0,
      };

      const r = {
        map, t: 0, elapsed: 0, kills: 0, haul: 0, loot: [],
        brought,
        gear,
        player, enemies, crates, weaponPickups: [],
        bullets: [], eBullets: [], thrown: [], fires: [], bolts: [], throwCd: 0, throwPick: null, pickups: [], particles: [], floaters: [],
        flashes: [], rings: [], scorches: [],
        cam, elevator: { state: 'idle', timer: D.ELEVATOR_TIME, ticks: 99, waveTimer: 0, extractTimer: 0, waveCount: 0 },
        stats: { shots: 0, hits: 0 },
        toasts: [], zoneToast: null, zoneId: (this.zoneAt(player.x, player.y, map) || {}).id || null,
        flowTimer: 0, interactable: null,
        dead: false, deathTimer: 0, deathCause: '',
        extracted: false, extractedTimer: 0,
        redFlash: 0, whiteFlash: 0,
        pickupSfxCd: 0, hitSfxCd: 0, alertSfxCd: 0,
        demo, bot: null,
      };
      this.raid = r;
      this.state = 'raid';
      this.mouse.down = false;
      this.mouse.pressed = false;
      this.keys = Object.create(null);

      this.world.computeFlow(player.x, player.y);
      this.audio.setMusic('raid');
      this.audio.setIntensity(1);
      if (!demo) this.addToast('RAID STARTED', 'LOOT, THEN EXTRACT', P.gold, 4.2);
    }

    endRaid(extracted) {
      if (this.state !== 'raid' || !this.raid || this.results) return;
      if (this.raid.demo) { this.endDemoRaid(); return; }
      const r = this.raid;
      const haul = Math.max(0, Math.floor(r.haul));
      const prevBest = this.save.bestHaul || 0;
      // Gear leaves the stash first, so the haul's own items can't be mistaken for it.
      this.settleGear(extracted);
      if (extracted) {
        this.save.extracts = (this.save.extracts || 0) + 1;
        this.stashHaul();
        this.save.bestHaul = Math.max(this.save.bestHaul || 0, haul);
      }
      this.save.kills = (this.save.kills || 0) + r.kills;
      const guns = this.settleWeapons(extracted);
      this.save.pending = null;
      this.writeSave();

      const items = r.loot.slice().sort((a, b) => b.value - a.value);
      let zoneName = 'WASTELAND';
      const map = r.map || this.getMap();
      for (const z of map.zones) if (z.id === r.zoneId) zoneName = z.name;
      this.results = {
        shownAt: this.time,
        extracted, guns, gearLost: !extracted && this.hasRaidGear(), haul: extracted ? haul : 0, lost: extracted ? 0 : haul,
        newBest: extracted && haul > 0 && haul > prevBest,
        salvage: this.save.salvage, stash: this.getStashValue(), best: this.save.bestHaul, kills: r.kills, time: r.elapsed,
        items: items.slice(0, 6), itemCount: items.length, cause: r.deathCause,
        shots: r.stats.shots, hits: r.stats.hits, zone: r.zoneId, zoneName,
        mapName: map.name,
      };
      this.state = 'results';
      this.mouse.down = false;
      this.mouse.pressed = false;
      this.keys = Object.create(null);
      this.audio.setMusic(null);
      this.musicDelay = 1.5;
    }

    /* ---------------- loop ---------------- */

    update(dt) {
      this.time += dt;
      if (this.overlayMsg) {
        this.overlayMsg.t -= dt;
        if (this.overlayMsg.t <= 0) this.overlayMsg = null;
      }
      this.updateDemo(dt);
      if (this.state === 'raid') {
        this.updateRaid(dt);
      } else if (this.state === 'results' && this.musicDelay > 0) {
        this.musicDelay -= dt;
        if (this.musicDelay <= 0) this.audio.setMusic('menu');
      }
    }

    frame(now) {
      if (!this.last) this.last = now;
      let dt = (now - this.last) / 1000;
      this.last = now;
      if (dt < 0) dt = 0;
      if (dt > 0.05) dt = 0.05;
      this.dt = dt;
      this.update(dt);
      this.draw();
      requestAnimationFrame(this.frame);
    }

    start() {
      requestAnimationFrame(this.frame);
    }
  }

  window.Game = Game;
})();
