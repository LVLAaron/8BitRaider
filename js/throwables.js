/* 8-Bit Raider — throwables: lobbing them, the fire they leave behind, and drawing both */
(function () {
  'use strict';

  const D = window.GameData;
  const P = D.PAL;
  const A = window.Art;
  const F = window.Font;
  const rect = window.RenderUtil.rect;
  const snap = window.HiRes.snap;
  const TAU = Math.PI * 2;
  const FLAMES = ['#fff3b8', '#ffd166', '#f6a43a', '#e8542a'];

  Object.assign(window.Game.prototype, {

    /** The throwable that would be used next, and how many are left (packed plus looted). */
    readyThrowable() {
      const r = this.raid, slot = D.GEAR_SLOTS.find((g) => g.id === 'throwable');
      const packed = r.gear.throwable;
      let name = packed && packed.count > 0 ? packed.name : null;
      if (!name) {
        const it = r.loot.find((l) => slot.items.some((o) => o.name === l.name));
        if (!it) return null;
        name = it.name;
      }
      let count = packed && packed.name === name ? packed.count : 0;
      for (const l of r.loot) if (l.name === name) count++;
      return { name, count, def: D.THROWABLES[name] };
    },

    throwItem() {
      const r = this.raid, p = r.player;
      if (r.throwCd > 0) return;
      const it = this.readyThrowable();
      if (!it) {
        this.addFloater(p.x, p.y - 12, 'NOTHING TO THROW', P.red, 0.7);
        this.audio.sfx('deny');
        return;
      }
      this.spendGear('throwable', it.name);
      r.throwCd = it.def.cooldown;

      // Land at the crosshair, or as far as the throw gets before range or a wall stops it.
      const dx = this.mouse.x + r.cam.x - p.x, dy = this.mouse.y + r.cam.y - p.y;
      const want = Math.min(it.def.range, Math.hypot(dx, dy)), a = Math.atan2(dy, dx);
      let dist = 0;
      while (dist < want) {
        const next = Math.min(want, dist + 3);
        if (this.world.circleSolid(p.x + Math.cos(a) * next, p.y + Math.sin(a) * next, 2)) break;
        dist = next;
      }
      r.thrown.push({
        name: it.name, def: it.def, x0: p.x, y0: p.y, x: p.x, y: p.y, z: 0,
        x1: p.x + Math.cos(a) * dist, y1: p.y + Math.sin(a) * dist,
        t: 0, dur: 0.18 + dist / 330,
      });
      this.audio.sfx('dash');
    },

    updateThrowables(dt) {
      const r = this.raid;
      r.throwCd = Math.max(0, r.throwCd - dt);
      for (let i = r.thrown.length - 1; i >= 0; i--) {
        const m = r.thrown[i];
        m.t += dt;
        const k = Math.min(1, m.t / m.dur);
        m.x = m.x0 + (m.x1 - m.x0) * k;
        m.y = m.y0 + (m.y1 - m.y0) * k;
        m.z = Math.sin(k * Math.PI) * (6 + m.dur * 26);
        if (k >= 1) { r.thrown.splice(i, 1); this.igniteFire(m.x, m.y, m.def); }
      }
      for (let i = r.fires.length - 1; i >= 0; i--) {
        const f = r.fires[i];
        f.life -= dt;
        f.tick -= dt;
        if (f.tick <= 0) { f.tick += f.def.tick; this.burnEnemies(f, f.def.burn * f.def.tick); }
        if (Math.random() < dt * 22) {
          const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * f.def.radius * 0.9;
          this.burst(f.x + Math.cos(a) * d, f.y + Math.sin(a) * d, 1, [P.gold, P.orange, '#3b414e'], {
            speed: [2, 10], life: [0.4, 0.9], size: 1, gravity: -34, drag: 1,
          });
        }
        if (f.life <= 0) r.fires.splice(i, 1);
      }
    },

    igniteFire(x, y, def) {
      const r = this.raid;
      const f = { x, y, def, life: def.duration, tick: def.tick, seed: Math.random() * 100 };
      r.fires.push(f);
      this.explode(x, y, true, P.orange);
      this.camShake(2.5);
      this.sfxAt('molotov', x, y);
      this.burst(x, y, 10, ['#bfe8d0', '#ffffff'], { speed: [40, 110], life: [0.15, 0.35], size: 1 });
      this.burnEnemies(f, def.impact);
    },

    /** Damage every machine standing in a fire. Walls block it, and it never hurts the player. */
    burnEnemies(f, dmg) {
      const r = this.raid;
      for (const e of r.enemies) {
        if (!e.alive || e.spawnT > 0) continue;
        if (Math.hypot(e.x - f.x, e.y - f.y) > f.def.radius + e.r) continue;
        if (!this.world.lineOfSight(f.x, f.y, e.x, e.y)) continue;
        const hits = r.stats.hits;
        this.damageEnemy(e, dmg, e.x, e.y, { color: P.orange });
        r.stats.hits = hits; // accuracy only counts bullets
      }
    },

    /* ---------------- drawing (camera transform active) ---------------- */

    drawFires(ctx, r) {
      for (const f of r.fires) {
        const R = f.def.radius, fade = Math.min(1, f.life / 0.9, (f.def.duration - f.life) / 0.15 + 0.3);
        // Evenly spread points (golden angle): burning ground first, then flames back to front.
        const pts = [];
        for (let i = 0; i < 80; i++) {
          const d = Math.sqrt((i + 0.5) / 80) * R, a = i * 2.39996 + f.seed;
          pts.push({ i, x: f.x + Math.cos(a) * d, y: f.y + Math.sin(a) * d, k: 1 - d / R });
        }
        ctx.fillStyle = 'rgba(214,64,24,' + (0.3 * fade).toFixed(3) + ')';
        for (const q of pts) ctx.fillRect(snap(q.x) - 4, snap(q.y) - 1.5, 8, 4);
        pts.sort((m, n) => m.y - n.y);
        for (const q of pts) {
          // Each flame rises and dies on its own beat, leaning as it goes.
          const beat = (r.t * (1.6 + (q.i % 7) * 0.22) + q.i * 0.618) % 1;
          const h = (4 + 8 * q.k + (q.i % 4)) * Math.sin(beat * Math.PI) * fade;
          if (h < 1.5) continue;
          const x = snap(q.x), y = snap(q.y), lean = snap(Math.sin(r.t * 7 + q.i * 1.3) * 1.2);
          rect(ctx, x - 2, y - snap(h * 0.45), 4, snap(h * 0.45) + 1, FLAMES[3]);
          rect(ctx, x - 1.5 + lean * 0.5, y - snap(h * 0.75), 3, snap(h * 0.6), FLAMES[2]);
          rect(ctx, x - 0.5 + lean, y - snap(h), 1.5, snap(h * 0.6), FLAMES[1]);
          if (q.k > 0.25) rect(ctx, x - 1, y - snap(h * 0.3), 2, snap(h * 0.3), FLAMES[0]);
        }
      }
    },

    drawThrown(ctx, r) {
      for (const m of r.thrown) {
        rect(ctx, snap(m.x) - 2, snap(m.y), 4, 1.5, 'rgba(5,7,14,0.4)');
        ctx.save();
        ctx.translate(snap(m.x), snap(m.y - m.z));
        ctx.rotate(Math.round(m.t * 14 / (Math.PI / 4)) * (Math.PI / 4)); // chunky eighth turns
        rect(ctx, -2.5, -2.5, 5, 6, '#05070d');
        rect(ctx, -1.5, -4, 3, 2, '#05070d');
        rect(ctx, -2, -2, 4, 5, '#5fae6a');
        rect(ctx, -2, 0, 4, 3, m.def.color);
        rect(ctx, -1, -4, 2, 2, '#fff3b8');
        ctx.restore();
      }
    },

    /** Small counter beside the weapon panel, only while there is something to throw. */
    drawThrowableHud(ctx) {
      const it = this.readyThrowable();
      if (!it) return;
      const text = 'X' + it.count, w = 26 + F.width(text);
      A.panel(ctx, 103, 163, w, 14, { alpha: 0.88, rivets: false, shadow: false });
      F.draw(ctx, 'G', 107, 167, { color: P.gold });
      this.drawSmallItem(ctx, 113, 165, { name: it.name, color: it.def.color });
      F.draw(ctx, text, 103 + w - 3, 167, { align: 'right', color: P.bone, shadow: 1 });
    },
  });
})();
