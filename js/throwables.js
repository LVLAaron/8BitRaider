/* 8-Bit Raider — throwables: lobbing them, the fire or lightning they leave behind, and drawing it all */
(function () {
  'use strict';

  const D = window.GameData;
  const P = D.PAL;
  const A = window.Art;
  const F = window.Font;
  const rect = window.RenderUtil.rect;
  const snap = window.HiRes.snap;
  const TAU = Math.PI * 2;
  const SPARKS = ['#5cc8ff', '#b8ecff', '#ffffff'];
  const FLAMES = ['#fff3b8', '#ffd166', '#f6a43a', '#e8542a'];

  Object.assign(window.Game.prototype, {

    /** Every kind of throwable on hand (packed plus looted), the packed kind first. */
    heldThrowables() {
      const r = this.raid, packed = r.gear.throwable, held = new Map();
      if (packed && packed.count > 0) held.set(packed.name, packed.count);
      for (const l of r.loot) if (D.THROWABLES[l.name]) held.set(l.name, (held.get(l.name) || 0) + 1);
      return [...held].map(([name, count]) => ({ name, count, def: D.THROWABLES[name] }));
    },

    /** The throwable [G] would use: the one picked with [3] while it lasts, else the first held. */
    readyThrowable() {
      const held = this.heldThrowables();
      return held.find((h) => h.name === this.raid.throwPick) || held[0] || null;
    },

    switchThrowable() {
      const held = this.heldThrowables(), now = this.readyThrowable();
      if (held.length < 2) return;
      const next = held[(held.findIndex((h) => h.name === now.name) + 1) % held.length];
      const p = this.raid.player;
      this.raid.throwPick = next.name;
      this.addFloater(p.x, p.y - 12, next.name, next.def.color, 0.8);
      this.audio.sfx('ui_move');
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
      r.throwPick = it.name; // stay on this kind until it runs out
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
        if (k >= 1) { r.thrown.splice(i, 1); this.landThrown(m.x, m.y, m.def); }
      }
      for (let i = r.fires.length - 1; i >= 0; i--) {
        const f = r.fires[i];
        f.life -= dt;
        f.tick -= dt;
        if (f.tick <= 0) { f.tick += f.def.tick; this.burnEnemies(f, f.def.burn * f.def.tick); }
        if (f.def.kind === 'shock') this.crackle(f, dt);
        else if (Math.random() < dt * 22) {
          const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * f.def.radius * 0.9;
          this.burst(f.x + Math.cos(a) * d, f.y + Math.sin(a) * d, 1, [P.gold, P.orange, '#3b414e'], {
            speed: [2, 10], life: [0.4, 0.9], size: 1, gravity: -34, drag: 1,
          });
        }
        if (f.life <= 0) r.fires.splice(i, 1);
      }
      // Stunned machines keep sparking.
      for (const e of r.enemies) {
        if (!e.alive || !(e.stun > 0) || Math.random() > dt * 14) continue;
        const a = Math.random() * TAU, d = e.r + 3;
        this.addBolt(e.x + Math.cos(a) * d, e.y + Math.sin(a) * d, e.x - Math.cos(a + 0.6) * d, e.y - Math.sin(a + 0.6) * d, 0.09, 1);
      }
    },

    landThrown(x, y, def) {
      const r = this.raid;
      const f = { x, y, def, life: def.duration, tick: def.tick, seed: Math.random() * 100 };
      r.fires.push(f);
      if (def.kind === 'shock') { this.shockBlast(f); return; }
      this.explode(x, y, true, P.orange);
      this.camShake(2.5);
      this.sfxAt('molotov', x, y);
      this.burst(x, y, 10, ['#bfe8d0', '#ffffff'], { speed: [40, 110], life: [0.15, 0.35], size: 1 });
      this.burnEnemies(f, def.impact);
    },

    /* ---------------- lightning ---------------- */

    /** A jagged bolt between two points; `size` 1 is a spark, 2 an arc, 3 the main strike. */
    addBolt(x0, y0, x1, y1, life, size) {
      const r = this.raid;
      let pts = [[x0, y0], [x1, y1]];
      let sway = Math.hypot(x1 - x0, y1 - y0) * 0.2;
      while (sway > 1) {
        const next = [pts[0]];
        for (let i = 1; i < pts.length; i++) {
          const a = pts[i - 1], b = pts[i], len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
          const o = (Math.random() * 2 - 1) * sway;
          next.push([(a[0] + b[0]) / 2 - ((b[1] - a[1]) / len) * o, (a[1] + b[1]) / 2 + ((b[0] - a[0]) / len) * o], b);
        }
        pts = next;
        sway /= 2;
      }
      r.bolts.push({ pts, size, life, maxLife: life });
      if (r.bolts.length > 60) r.bolts.shift();
    },

    /** Landing: a strike from the sky, arcs in every direction, then jumps between machines. */
    shockBlast(f) {
      const r = this.raid, def = f.def, x = f.x, y = f.y;
      this.addFlash(x, y, 120, '#8fdcff', 0.45);
      r.rings.push({ x, y, max: def.radius + 6, color: def.color, life: 0.38, maxLife: 0.38 });
      r.rings.push({ x, y, max: def.radius * 0.6, color: '#b8ecff', life: 0.24, maxLife: 0.24 });
      r.scorches.push({ x: snap(x), y: snap(y), radius: 11 });
      if (r.scorches.length > 40) r.scorches.shift();
      this.camShake(3.2);
      this.sfxAt('shock', x, y);
      this.burst(x, y, 34, SPARKS, { speed: [40, 170], life: [0.2, 0.6], size: 1, drag: 3 });
      this.addBolt(x + 14, y - 110, x, y, 0.28, 3);
      this.addBolt(x - 20, y - 90, x, y, 0.18, 2);
      const spin = Math.random() * TAU;
      for (let i = 0; i < 10; i++) {
        const a = spin + (i / 10) * TAU, d = def.radius * (0.8 + Math.random() * 0.4);
        this.addBolt(x, y, x + Math.cos(a) * d, y + Math.sin(a) * d, 0.2 + Math.random() * 0.2, 2);
      }

      const hit = this.burnEnemies(f, def.impact);
      let from = f;
      for (let n = 0; n < def.chains; n++) {
        let next = null, best = def.chainRange;
        for (const e of r.enemies) {
          if (!e.alive || e.spawnT > 0 || hit.includes(e)) continue;
          const d = Math.hypot(e.x - from.x, e.y - from.y);
          if (d < best && this.world.lineOfSight(from.x, from.y, e.x, e.y)) { best = d; next = e; }
        }
        if (!next) break;
        this.addBolt(from.x, from.y, next.x, next.y, 0.4, 3);
        hit.push(next);
        this.hurtByGear(next, def, def.chain);
        from = next;
      }
    },

    /** Loose arcs crawling over the electrified ground. */
    crackle(f, dt) {
      const R = f.def.radius;
      if (Math.random() > dt * 26 * Math.min(1, f.life)) return;
      const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * R, b = a + 0.5 + Math.random();
      const e = Math.min(R, d + 8);
      this.addBolt(f.x + Math.cos(a) * d, f.y + Math.sin(a) * d, f.x + Math.cos(b) * e, f.y + Math.sin(b) * e, 0.13, Math.random() < 0.3 ? 2 : 1);
      if (Math.random() < 0.2) this.sfxAt('zap', f.x, f.y);
    },

    /** Damage from a throwable: stuns if it is a shock type, and doesn't count towards accuracy. */
    hurtByGear(e, def, dmg) {
      const stats = this.raid.stats, hits = stats.hits;
      this.damageEnemy(e, dmg, e.x, e.y, { color: def.color });
      stats.hits = hits;
      if (def.stun && e.alive) e.stun = Math.max(e.stun, def.stun);
    },

    /** Damage every machine standing in a fire. Walls block it, and it never hurts the player.
     *  Returns the machines hit. */
    burnEnemies(f, dmg) {
      const r = this.raid, hit = [];
      for (const e of r.enemies) {
        if (!e.alive || e.spawnT > 0) continue;
        if (Math.hypot(e.x - f.x, e.y - f.y) > f.def.radius + e.r) continue;
        if (!this.world.lineOfSight(f.x, f.y, e.x, e.y)) continue;
        this.hurtByGear(e, f.def, dmg);
        hit.push(e);
      }
      return hit;
    },

    /* ---------------- drawing (camera transform active) ---------------- */

    drawFires(ctx, r) {
      for (const f of r.fires) {
        if (f.def.kind === 'shock') { this.drawShockField(ctx, r, f); continue; }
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

    /** Electrified ground: faint blue specks that blink in and out. */
    drawShockField(ctx, r, f) {
      const R = f.def.radius, fade = Math.min(1, f.life / 0.8);
      for (let i = 0; i < 70; i++) {
        const d = Math.sqrt((i + 0.5) / 70) * R, a = i * 2.39996 + f.seed;
        const on = Math.sin(r.t * (11 + (i % 6) * 3) + i * 2.7);
        const x = snap(f.x + Math.cos(a) * d), y = snap(f.y + Math.sin(a) * d);
        rect(ctx, x - 3, y - 1, 6, 3, 'rgba(48,120,220,' + (0.22 * fade).toFixed(3) + ')');
        if (on > 0.35) rect(ctx, x, y, 1.5, 1, on > 0.8 ? '#b8ecff' : 'rgba(92,200,255,' + (0.8 * fade).toFixed(3) + ')');
      }
    },

    drawBolts(ctx, r) {
      for (const b of r.bolts) {
        const k = b.life / b.maxLife;
        if (k < 0.7 && Math.floor(b.life * 45) % 3 === 0) continue; // flicker as it dies
        const layers = [[b.size + 2, 'rgba(38,110,255,0.35)'], [b.size + 0.5, '#5cc8ff'], [Math.max(0.5, b.size - 1), '#ffffff']];
        ctx.globalAlpha = Math.min(1, 0.35 + k);
        for (const [w, color] of layers) {
          ctx.fillStyle = color;
          for (let i = 1; i < b.pts.length; i++) {
            const p = b.pts[i - 1], q = b.pts[i];
            const n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1])));
            for (let j = 0; j < n; j++) {
              ctx.fillRect(snap(p[0] + ((q[0] - p[0]) * j) / n - w / 2), snap(p[1] + ((q[1] - p[1]) * j) / n - w / 2), w, w);
            }
          }
        }
      }
      ctx.globalAlpha = 1;
    },

    drawThrown(ctx, r) {
      for (const m of r.thrown) {
        rect(ctx, snap(m.x) - 2, snap(m.y), 4, 1.5, 'rgba(5,7,14,0.4)');
        ctx.save();
        ctx.translate(snap(m.x), snap(m.y - m.z));
        ctx.rotate(Math.round(m.t * 14 / (Math.PI / 4)) * (Math.PI / 4)); // chunky eighth turns
        if (m.def.kind === 'shock') {
          rect(ctx, -3, -3, 6, 6, '#05070d');
          rect(ctx, -2.5, -2.5, 5, 5, '#6f8097');
          rect(ctx, -2.5, -2.5, 5, 1, '#c3d0de');
          rect(ctx, -1.5, -1, 3, 2, Math.floor(m.t * 16) % 2 ? '#ffffff' : m.def.color); // blinking core
          rect(ctx, -1, -4, 2, 1.5, '#3d4856');
          ctx.restore();
          continue;
        }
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
      const other = this.heldThrowables().find((h) => h.name !== it.name);
      const text = 'X' + it.count, main = 26 + F.width(text), w = main + (other ? 24 : 0);
      A.panel(ctx, 103, 163, w, 14, { alpha: 0.88, rivets: false, shadow: false });
      F.draw(ctx, 'G', 107, 167, { color: P.gold });
      this.drawSmallItem(ctx, 113, 165, { name: it.name, color: it.def.color });
      F.draw(ctx, text, 103 + main - 3, 167, { align: 'right', color: P.bone, shadow: 1 });
      if (other) {
        F.draw(ctx, '3', 103 + main + 3, 167, { color: P.faint });
        this.drawSmallItem(ctx, 103 + main + 10, 165, { name: other.name, color: other.def.color });
      }
    },
  });
})();
