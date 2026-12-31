/* 8-Bit Raider — attract mode: an AI pilot plays a demo raid from the hub after an idle wait */
(function () {
  'use strict';

  const D = window.GameData;
  const P = D.PAL;
  const T = D.TILE;
  const W = D.WEAPONS;
  const VW = D.VIEW_W, VH = D.VIEW_H;
  const F = window.Font;
  const A = window.Art;

  const IDLE_DELAY = 12;    // seconds of no input on the hub before the demo starts
  const LOOT_TIME = 30;     // seconds of scavenging before the pilot heads for the lift
  const RESTART_DELAY = 1.2; // beat between demo raids after a death or an extraction

  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

  /** BFS distance field over walkable tiles, seeded at a world-space point. */
  function fillField(world, field, tx, ty) {
    const w = world.w, h = world.h, solid = world.solid;
    field.fill(-1);
    let sc = Math.floor(tx / T), sr = Math.floor(ty / T);
    if (sc < 0 || sr < 0 || sc >= w || sr >= h) return false;
    if (solid[sr * w + sc]) {
      let ok = false;
      for (const [dx, dy] of DIRS) {
        const nx = sc + dx, ny = sr + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h || solid[ny * w + nx]) continue;
        sc = nx; sr = ny; ok = true; break;
      }
      if (!ok) return false;
    }
    const q = new Int32Array(w * h);
    let head = 0, tail = 0;
    const start = sr * w + sc;
    field[start] = 0;
    q[tail++] = start;
    while (head < tail) {
      const idx = q[head++];
      const x = idx % w, y = (idx / w) | 0;
      const nd = field[idx] + 1;
      if (x > 0 && field[idx - 1] < 0 && !solid[idx - 1]) { field[idx - 1] = nd; q[tail++] = idx - 1; }
      if (x < w - 1 && field[idx + 1] < 0 && !solid[idx + 1]) { field[idx + 1] = nd; q[tail++] = idx + 1; }
      if (y > 0 && field[idx - w] < 0 && !solid[idx - w]) { field[idx - w] = nd; q[tail++] = idx - w; }
      if (y < h - 1 && field[idx + w] < 0 && !solid[idx + w]) { field[idx + w] = nd; q[tail++] = idx + w; }
    }
    return true;
  }

  /** Centre of the next tile downhill on the field, or null when already standing on the goal tile. */
  function stepTile(world, field, px, py) {
    const w = world.w, h = world.h;
    const cx = Math.floor(px / T), cy = Math.floor(py / T);
    if (cx < 0 || cy < 0 || cx >= w || cy >= h) return null;
    let best = field[cy * w + cx];
    if (best <= 0) return null;
    let bx = -1, by = -1;
    for (const [dx, dy] of DIRS) {
      const nx = cx + dx, ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      // Only cut a corner when both orthogonal cells are open.
      if (dx && dy && (world.solidTile(cx + dx, cy) || world.solidTile(cx, cy + dy))) continue;
      const v = field[ny * w + nx];
      if (v >= 0 && v < best) { best = v; bx = nx; by = ny; }
    }
    if (bx < 0) return null;
    return { x: bx * T + T / 2, y: by * T + T / 2 };
  }

  function newBot() {
    return {
      field: null, rank: null, fieldFor: null, goal: null,
      scan: 0, pause: 0, strafeT: 0, strafeDir: 1, dashCd: 0, dashNow: false,
      nudgeT: 0, nudgeX: 0, nudgeY: 0, lastX: 0, lastY: 0, stuckT: 0,
    };
  }

  Object.assign(window.Game.prototype, {

    /* ---------------- attract-mode controller ---------------- */

    /** Runs every frame from update(): idle countdown, the restart beat, the fade veil. */
    updateDemo(dt) {
      const dm = this.demo;
      if (dm.fade > 0) dm.fade = Math.max(0, dm.fade - dt * 2.2);
      if (dm.active) {
        // The demo loops: after a death or an extraction, a fresh raid starts.
        if (this.state === 'demo' && dm.restartIn > 0) {
          dm.restartIn -= dt;
          if (dm.restartIn <= 0) this.startDemoRaid();
        }
        return;
      }
      if (this.state === 'menu' && !this.overlay) {
        dm.idle += dt;
        if (dm.idle >= IDLE_DELAY) this.startDemo();
      } else {
        dm.idle = 0;
      }
    },

    startDemo() {
      const dm = this.demo;
      dm.active = true;
      dm.idle = 0;
      dm.fade = 1;
      dm.runs = 0;
      dm.mapIndex = this.mapIndex; // the player's own map choice comes back on exit
      this.overlay = null;
      this.overlayMsg = null;
      this.results = null;
      this.menuIndex = 0;
      this.startDemoRaid();
    },

    startDemoRaid() {
      const dm = this.demo;
      dm.restartIn = 0;
      dm.runs++;
      // Cycle the operation area each loop so the demo shows every map.
      this.mapIndex = (dm.mapIndex + dm.runs - 1) % D.MAPS.length;
      this.currentMap = this.getMap();
      this.startRaid(true);
      this.raid.bot = newBot();
    },

    exitDemo() {
      const dm = this.demo;
      dm.active = false;
      dm.idle = 0;
      dm.restartIn = 0;
      dm.fade = 0;
      dm.runs = 0;
      this.mapIndex = dm.mapIndex;
      this.currentMap = this.getMap();
      this.raid = null;
      this.results = null;
      this.overlay = null;
      this.overlayMsg = null;
      this.menuIndex = 0;
      this.state = 'menu';
      this.mouse.down = false;
      this.mouse.pressed = false;
      this.keys = Object.create(null);
      this.audio.setMusic('menu');
      this.audio.setIntensity(1);
    },

    /** Frame a demo raid ends: loop instead of opening the results screen. */
    endDemoRaid() {
      this.state = 'demo';
      this.demo.restartIn = RESTART_DELAY;
      this.mouse.down = false;
      this.mouse.pressed = false;
      this.keys = Object.create(null);
    },

    drawDemoOverlay(ctx) {
      const dm = this.demo;
      const r = this.raid;
      // Free space at the top: between the vitals panel (ends x=100) and the minimap (starts
      // x=260) the strip is clear, and the elevator countdown takes x 111-209 while it runs, so
      // the badge drops below it then (clear of the left notice column, which ends at x=130).
      const busy = !!r && !r.dead && !r.extracted && r.elevator.state !== 'idle';
      const w = 100;
      const x = busy ? 150 : 130, y = busy ? 30 : 5;
      const blink = Math.floor(this.time * 2.4) % 2 === 0;
      A.panel(ctx, x, y, w, 25, { fill: '#101624', edge: blink ? P.amber : P.edge, rivets: false, shadow: false });
      F.draw(ctx, 'DEMO', x + w / 2, y + 4, { align: 'center', color: blink ? P.gold : P.amber, shadow: 1 });
      F.draw(ctx, 'PRESS ANY KEY', x + w / 2, y + 13, { align: 'center', color: P.bone });
      if (dm.fade > 0) {
        ctx.fillStyle = 'rgba(5,7,14,' + dm.fade.toFixed(3) + ')';
        ctx.fillRect(0, 0, VW, VH);
      }
    },

    /* ---------------- demo pilot ---------------- */

    /** Picks the next thing to do: the closest reachable crate, or the lift once it is time to go. */
    demoPlan(bot) {
      const r = this.raid, p = r.player, world = this.world, el = r.elevator;
      if (!bot.field) bot.field = new Int16Array(world.w * world.h);
      if (!bot.rank) bot.rank = new Int16Array(world.w * world.h);

      const crates = r.crates.filter((c) => !c.opened && c.kind !== 'vault'); // vaults need a key
      const leave = el.state !== 'idle' || r.elapsed > LOOT_TIME || !crates.length;
      let goal;
      if (leave) {
        goal = { kind: 'pad', x: r.map.pad.x * T, y: r.map.pad.y * T };
      } else if (bot.goal && bot.goal.kind === 'crate' && !bot.goal.crate.opened) {
        goal = bot.goal; // keep walking to the crate we already chose
      } else {
        fillField(world, bot.rank, p.x, p.y);
        let best = null, bestD = Infinity;
        for (const c of crates) {
          const d = bot.rank[c.row * world.w + c.col];
          if (d < 0) continue; // walled off
          if (d < bestD) { bestD = d; best = c; }
        }
        goal = best ? { kind: 'crate', x: best.x, y: best.y, crate: best } : null;
        if (!goal) goal = { kind: 'pad', x: r.map.pad.x * T, y: r.map.pad.y * T };
      }
      bot.goal = goal;
      const key = goal.x + ',' + goal.y;
      if (bot.fieldFor !== key) {
        fillField(world, bot.field, goal.x, goal.y);
        bot.fieldFor = key;
      }
    },

    /** Synthetic input for a demo raid: the pilot writes keys/mouse so the normal player code runs. */
    demoPilot(dt) {
      const r = this.raid, p = r.player, world = this.world, bot = r.bot;
      if (!bot) return;
      const keys = Object.create(null);
      this.keys = keys;
      if (r.dead || r.extracted) { this.mouse.down = false; this.mouse.pressed = false; return; }

      const el = r.elevator;
      bot.pause = Math.max(0, bot.pause - dt);
      bot.scan -= dt;
      bot.strafeT -= dt;
      bot.dashCd = Math.max(0, bot.dashCd - dt);
      if (bot.strafeT <= 0) {
        bot.strafeT = 0.45 + Math.random() * 0.8;
        bot.strafeDir = Math.random() < 0.5 ? -1 : 1;
      }
      if (bot.scan <= 0) {
        bot.scan = 0.5;
        this.demoPlan(bot);
      }

      // Nearest machine with a clear line to us.
      let threat = null, threatD = 1e9;
      for (const e of r.enemies) {
        if (!e.alive || e.spawnT > 0) continue;
        const d = Math.hypot(e.x - p.x, e.y - p.y);
        if (d > 150 || d >= threatD) continue;
        if (!world.lineOfSight(p.x, p.y, e.x, e.y)) continue;
        threat = e; threatD = d;
      }
      const holdPad = el.state === 'ready'; // the lift is here: stand on the pad and take the shots

      // Follow the plan...
      let vx = 0, vy = 0, sprint = false;
      if (bot.pause <= 0 && bot.goal) {
        const goal = bot.goal;
        const dGoal = Math.hypot(goal.x - p.x, goal.y - p.y);
        if (dGoal > 3) {
          const wp = stepTile(world, bot.field, p.x, p.y) || { x: goal.x, y: goal.y };
          const dx = wp.x - p.x, dy = wp.y - p.y, dl = Math.hypot(dx, dy) || 1;
          vx = dx / dl; vy = dy / dl;
          sprint = !threat && dGoal > 64;
        }
      }
      // ...but keep moving in a fight, unless we are standing on a lift that has arrived.
      if (threat && !holdPad) {
        const ux = (threat.x - p.x) / threatD, uy = (threat.y - p.y) / threatD;
        if (threatD < 46) { vx = vx * 0.25 - ux; vy = vy * 0.25 - uy; } // give ground from melee
        else { vx = vx * 0.25 - uy * bot.strafeDir; vy = vy * 0.25 + ux * bot.strafeDir; }
        sprint = false;
      }
      // A short random walk breaks any corner the plan cannot solve.
      if (bot.nudgeT > 0) { bot.nudgeT -= dt; vx = bot.nudgeX; vy = bot.nudgeY; sprint = false; }

      // Aim at the threat, or where we are walking.
      let aimX = p.x + vx * 46, aimY = p.y + vy * 46;
      if (threat) { aimX = threat.x; aimY = threat.y; }
      else if (!vx && !vy) { aimX = p.x + Math.cos(p.angle) * 40; aimY = p.y + Math.sin(p.angle) * 40; }
      this.mouse.x = aimX - r.cam.x;
      this.mouse.y = aimY - r.cam.y;

      const w = p.weapons[p.slot], def = W[w.id];
      if (threat) {
        if (def.auto) this.mouse.down = true;
        else if (p.fireCooldown <= 0) this.mouse.pressed = true;
      } else {
        this.mouse.down = false;
      }
      if (p.hp < p.maxHp * 0.55 && p.meds > 0) this.useMed();
      if (!p.reloading && w.reserve > 0 && (!threat || w.mag === 0) && w.mag <= Math.max(1, Math.floor(def.mag * 0.3))) {
        this.startReload();
      }
      // A machine in melee range gets a dash away instead of a trade.
      if (threat && threatD < 30 && p.dashCooldown <= 0 && bot.dashCd <= 0) {
        bot.dashCd = 1.1;
        bot.dashNow = true;
      }

      // Whatever is within reach: crates, dropped guns, the lift pad.
      const it = r.interactable;
      if (it) {
        if (it.type === 'crate' && it.crate.kind !== 'vault' && bot.pause <= 0) {
          this.tryInteract();
          bot.pause = 1.4; // linger while the loot flies in
          bot.scan = 0;
          bot.goal = null;
        } else if (it.type === 'weapon') {
          const cur = p.weapons[p.slot];
          const better = !p.weapons[1 - p.slot] || D.WEAPON_IDS.indexOf(it.wp.id) > D.WEAPON_IDS.indexOf(cur.id);
          if (better) this.tryInteract(); // only trade up, so the swap cannot ping-pong
        } else if (it.type === 'pad' && el.state === 'idle' && !threat) {
          this.tryInteract();
        }
      }

      if (vx || vy) {
        const l = Math.hypot(vx, vy) || 1;
        const nx = vx / l, ny = vy / l;
        // Keys are 8-way, so anything not almost straight along an axis gets both: that also
        // slides the body along walls instead of grinding into them.
        if (nx > 0.18) keys.KeyD = true; else if (nx < -0.18) keys.KeyA = true;
        if (ny > 0.18) keys.KeyS = true; else if (ny < -0.18) keys.KeyW = true;
        if (sprint) keys.ShiftLeft = true;
      }
      if (bot.dashNow) { bot.dashNow = false; this.tryDash(); }

      // Shoved into a corner (or reading a stale plan): break the plan, dash and walk off sideways.
      if (vx || vy) {
        bot.stuckT += dt;
        if (bot.stuckT >= 0.7) {
          if (Math.hypot(p.x - bot.lastX, p.y - bot.lastY) < 3) {
            bot.goal = null; bot.fieldFor = null; bot.scan = 0;
            bot.nudgeT = 0.45;
            const a = Math.random() * Math.PI * 2;
            bot.nudgeX = Math.cos(a); bot.nudgeY = Math.sin(a);
            if (p.dashCooldown <= 0) bot.dashNow = true;
          }
          bot.lastX = p.x; bot.lastY = p.y; bot.stuckT = 0;
        }
      } else {
        bot.stuckT = 0; bot.lastX = p.x; bot.lastY = p.y;
      }
    },
  });

  window.Demo = { IDLE_DELAY, LOOT_TIME };
})();
