/* 8-Bit Raider — lighting: dusk lightmap, coloured glow, cast shadows, dust, scorch marks, shockwaves */
(function () {
  'use strict';

  const D = window.GameData;
  const P = D.PAL;
  const T = D.TILE;
  const VW = D.VIEW_W, VH = D.VIEW_H;
  const TAU = Math.PI * 2;
  const U = window.RenderUtil;
  const rect = U.rect, clamp = U.clamp;
  const { S, snap } = window.HiRes;

  // Brightness of unlit ground per map. Kept fairly high so idle machines stay readable.
  const AMBIENT = { wasteland: '#aaa3bd', docks: '#9aacbf' };
  const AMBIENT_DEFAULT = '#a2a8be';
  const LAMP = '#ffeccb';
  const STEPS = 20;
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

  const sprites = Object.create(null);
  let lightCv = null, lightCtx = null;

  /** Dithered, banded light disc: fine steps, dithered per device pixel so there is no visible banding. */
  function lightSprite(color, radius) {
    const key = color + radius;
    if (sprites[key]) return sprites[key];
    const size = radius * 2 * S, mid = radius * S;
    const cv = document.createElement('canvas');
    cv.width = cv.height = size;
    const c = cv.getContext('2d');
    const img = c.createImageData(size, size);
    const n = parseInt(color.slice(1), 16);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const d = Math.hypot(x + 0.5 - mid, y + 0.5 - mid) / mid;
        if (d >= 1) continue;
        const v = (1 - d) * (1 - d * 0.45);
        const level = Math.floor(v * STEPS + (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16) / STEPS;
        const i = (y * size + x) * 4;
        img.data[i] = n >> 16; img.data[i + 1] = (n >> 8) & 255; img.data[i + 2] = n & 255;
        img.data[i + 3] = Math.round(255 * Math.min(1, level));
      }
    }
    c.putImageData(img, 0, 0);
    sprites[key] = cv;
    return cv;
  }

  /** Dithered directional flashlight cone pointing +X from (0, mid). */
  function coneSprite(color, length, halfAngle) {
    const key = 'cone' + color + length + halfAngle;
    if (sprites[key]) return sprites[key];
    const w = length * S;
    const h = Math.ceil(length * Math.sin(halfAngle) * 2) * S + 8;
    const midY = h / 2;
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const c = cv.getContext('2d');
    const img = c.createImageData(w, h);
    const n = parseInt(color.slice(1), 16);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const dx = x + 0.5, dy = y + 0.5 - midY;
        const dist = Math.hypot(dx, dy) / w;
        if (dist >= 1 || dist < 0.02) continue;
        const ang = Math.abs(Math.atan2(dy, dx));
        if (ang >= halfAngle) continue;
        const radial = (1 - dist) * (1 - dist * 0.35);
        const edge = 1 - Math.pow(ang / halfAngle, 2.2);
        const v = radial * edge;
        const level = Math.floor(v * STEPS + (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16) / STEPS;
        if (level <= 0) continue;
        const i = (y * w + x) * 4;
        img.data[i] = n >> 16; img.data[i + 1] = (n >> 8) & 255; img.data[i + 2] = n & 255;
        img.data[i + 3] = Math.round(255 * Math.min(1, level));
      }
    }
    c.putImageData(img, 0, 0);
    sprites[key] = cv;
    return cv;
  }

  /** Scorched ARC machine wreckage debris left on the ground after a kill. */
  function wreckSprite(type) {
    const key = 'wreck_' + type;
    if (sprites[key]) return sprites[key];
    const big = type === 'sentinel';
    const sz = big ? 28 : 18;
    const { cv, c } = window.HiRes.canvas(sz, sz);
    const m = sz / 2;
    // Charred hull fragments
    c.fillStyle = '#0c0e16';
    c.fillRect(m - (big ? 9 : 6), m - (big ? 6 : 4), big ? 18 : 12, big ? 12 : 8);
    c.fillStyle = '#2d3542';
    c.fillRect(m - (big ? 8 : 5), m - (big ? 5 : 3), big ? 11 : 7, big ? 8 : 5);
    c.fillStyle = '#485466';
    c.fillRect(m - (big ? 7 : 4), m - (big ? 4 : 3), big ? 6 : 4, 2);
    // Detached plate & hazard stripe scrap
    c.fillStyle = '#141822';
    c.fillRect(m + 2, m + 1, big ? 7 : 4, big ? 5 : 3);
    c.fillStyle = big ? '#a66b28' : '#8f4c22';
    c.fillRect(m + 3, m + 2, big ? 4 : 2, 2);
    // Stray wires
    c.fillStyle = '#1d222c';
    c.fillRect(m - 2, m + (big ? 5 : 3), 5, 1);
    c.fillRect(m - 5, m - (big ? 7 : 5), 3, 1);
    return (sprites[key] = cv);
  }

  /** Burnt ground: dense in the middle, breaking up into speckles at the rim. */
  function scorchSprite(radius) {
    const key = 'scorch' + radius;
    if (sprites[key]) return sprites[key];
    const n = radius * S;
    const { cv, c } = window.HiRes.canvas(n * 2, n * 2);
    c.fillStyle = 'rgba(8,8,14,0.42)';
    for (let y = -n; y < n; y++) {
      for (let x = -n; x < n; x++) {
        const d = Math.hypot(x, y * 1.4) / n;
        if (d < 1 && d * 16 < 18 - BAYER[(y & 3) * 4 + (x & 3)]) c.fillRect(x + n, y + n, 1, 1);
      }
    }
    return (sprites[key] = cv);
  }

  Object.assign(window.Game.prototype, {

    /* ---------------- effects spawned by gameplay ---------------- */

    addFlash(x, y, radius, color, life) {
      const r = this.raid;
      if (!r) return;
      r.flashes.push({ x, y, radius, color, life, maxLife: life });
      if (r.flashes.length > 24) r.flashes.shift();
    },

    /** Burn mark on the ground; water doesn't take one. */
    addScorch(x, y, radius) {
      const r = this.raid;
      if (this.world.solidPixel(x, y)) return;
      r.scorches.push({ x: snap(x), y: snap(y), radius });
      if (r.scorches.length > 40) r.scorches.shift();
    },

    /** Persistent scorched machine debris left on walkable ground. */
    addWreck(x, y, type, angle) {
      const r = this.raid;
      if (!r || this.world.solidPixel(x, y)) return;
      if (!r.wrecks) r.wrecks = [];
      r.wrecks.push({ x: snap(x), y: snap(y), type, angle: angle || 0 });
      if (r.wrecks.length > 26) r.wrecks.shift();
    },

    explode(x, y, big, color) {
      const r = this.raid;
      if (!r) return;
      this.addFlash(x, y, big ? 88 : 56, P.gold, big ? 0.42 : 0.26);
      r.rings.push({ x, y, max: big ? 30 : 17, color, life: big ? 0.36 : 0.26, maxLife: big ? 0.36 : 0.26 });
      this.addScorch(x, y, big ? 11 : 6);
      // Rising smoke, then slow embers.
      this.burst(x, y - 2, big ? 14 : 6, ['#2b303b', '#3b414e', '#4b5160'], {
        speed: [4, big ? 26 : 16], life: [0.6, big ? 1.5 : 1.0], size: big ? 4 : 3, gravity: -16, drag: 1.4,
      });
      this.burst(x, y, big ? 14 : 6, [P.gold, P.orange, '#fff3b8'], {
        speed: [12, big ? 80 : 50], life: [0.5, big ? 1.2 : 0.8], size: 1, gravity: -10, drag: 2.8,
      });
    },

    updateEffects(dt) {
      const r = this.raid;
      for (const list of [r.flashes, r.rings, r.bolts]) {
        for (let i = list.length - 1; i >= 0; i--) {
          list[i].life -= dt;
          if (list[i].life <= 0) list.splice(i, 1);
        }
      }
    },

    /* ---------------- world-space layers (camera transform active) ---------------- */

    drawScorches(ctx, r) {
      for (const s of r.scorches) {
        const d = s.radius * 2;
        ctx.drawImage(scorchSprite(s.radius), s.x - s.radius, s.y - s.radius, d, d);
      }
      if (r.wrecks) {
        for (const w of r.wrecks) {
          const sp = wreckSprite(w.type);
          const hw = sp.width / (2 * S), hh = sp.height / (2 * S);
          ctx.save();
          ctx.translate(w.x, w.y);
          ctx.rotate(w.angle);
          ctx.globalAlpha = 0.85;
          ctx.drawImage(sp, -hw, -hh, hw * 2, hh * 2);
          ctx.restore();
        }
        ctx.globalAlpha = 1;
      }
    },

    /** Long dusk shadows falling down-right, matching the ones baked into the terrain. */
    drawCastShadows(ctx, r, cx, cy) {
      ctx.fillStyle = 'rgba(5,7,14,0.3)';
      const cast = (o, half, len) => {
        const x = snap(o.x), y = snap(o.y) + 3;
        if (x - cx < -20 || y - cy < -20 || x - cx > VW + 20 || y - cy > VH + 20) return;
        for (let i = 0; i < len; i += 1 / S) ctx.fillRect(x - half + i, y + i, half * 2, 1 / S);
      };
      for (const c of r.crates) cast(c, 6, 8);
      for (const e of r.enemies) {
        if (e.alive && e.spawnT <= 0 && e.type !== 'wasp') cast(e, e.type === 'sentinel' ? 8 : 4, e.type === 'sentinel' ? 13 : 8);
      }
      if (!r.dead) cast(r.player, 4, 9);
    },

    drawRings(ctx, r) {
      for (const g of r.rings) {
        const k = 1 - g.life / g.maxLife;
        const rad = 3 + (g.max - 3) * (1 - (1 - k) * (1 - k));
        ctx.globalAlpha = 1 - k;
        ctx.strokeStyle = k < 0.35 ? '#fff3b8' : g.color;
        ctx.lineWidth = 2 - k * 1.5;
        ctx.beginPath();
        ctx.ellipse(g.x, g.y, rad, rad * 0.8, 0, 0, TAU);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    },

    /* ---------------- screen-space layers ---------------- */

    drawDust(ctx, r, cx, cy) {
      const docks = r.map.id !== 'wasteland';
      const span = VW + 20, spanY = VH + 20;
      for (let i = 0; i < 30; i++) {
        const depth = 0.7 + (i % 4) * 0.2; // nearer motes slide past faster
        const wx = i * 83.7 + r.t * (docks ? 4 : 11) * depth - cx * depth;
        const wy = i * 47.3 + Math.sin(r.t * 0.7 + i) * 6 + r.t * (docks ? -5 : 2) - cy * depth;
        const x = snap(((wx % span) + span) % span) - 10;
        const y = snap(((wy % spanY) + spanY) % spanY) - 10;
        const a = 0.12 + 0.16 * (0.5 + 0.5 * Math.sin(r.t * 1.3 + i * 2.1));
        rect(ctx, x, y, i % 5 === 0 ? 2 : 1, 1, (docks ? 'rgba(150,230,215,' : 'rgba(255,214,160,') + a.toFixed(3) + ')');
      }
    },

    /** Lights as [x, y, radius, colour, strength, glow]; glow is how much colour is added on top. */
    collectLights(r, cx, cy) {
      const t = r.t, p = r.player, out = [];
      const add = (x, y, radius, color, strength, glow) => {
        const sx = snap(x - cx), sy = snap(y - cy);
        if (sx < -radius || sy < -radius || sx > VW + radius || sy > VH + radius) return;
        out.push([sx, sy, radius, color, clamp(strength, 0, 1), glow || 0]);
      };

      if (!r.dead) {
        add(p.x, p.y, 76, LAMP, 0.42);
        if (p.muzzleFlash > 0) {
          const m = 16;
          add(p.x + Math.cos(p.muzzleAngle) * m, p.y + Math.sin(p.muzzleAngle) * m, 56, muzzleColor(p), 0.55, 0.25);
        }
        if (p.dashTime > 0) add(p.x, p.y, 36, P.cyan, 0.5, 0.25);
        if (p.healFlash > 0) add(p.x, p.y, 40, P.green, p.healFlash, 0.35);
      }

      for (const w of this.world.waterTiles) {
        add(w.x * T + 8, w.y * T + 8, 24, '#4fd6a8', 0.2 + 0.07 * Math.sin(t * 1.5 + w.x * 1.7 + w.y), 0.28);
      }
      for (const l of this.world.lamps) {
        const on = Math.sin(t * 2 + l.x) > -0.75;
        if (on) add(l.x, l.y, 24, l.color, 0.5, 0.3);
      }

      const pad = r.map.pad, el = r.elevator;
      const pulse = el.state === 'idle' ? 0.35 + 0.08 * Math.sin(t * 2) : 0.6 + 0.2 * Math.sin(t * (el.state === 'ready' ? 5 : 8));
      add(pad.x * T, pad.y * T, 72, this.padColor(r), pulse, 0.32);

      for (const c of r.crates) {
        if (!c.opened) {
          if (c.kind === 'vault') add(c.x, c.y, 34, P.gold, 0.6 + 0.12 * Math.sin(t * 2.5), 0.28);
          else add(c.x, c.y, 20, c.kind === 'weapon' ? P.teal : P.amber, 0.4, 0.16);
        }
      }
      for (const wp of r.weaponPickups) add(wp.x, wp.y, 28, wp.color, 0.55, 0.3);
      for (const pk of r.pickups) add(pk.x, pk.y, 12, pk.color, 0.55, 0.3);
      for (const e of r.enemies) {
        if (e.alive && e.spawnT <= 0) add(e.x, e.y, e.type === 'sentinel' ? 28 : 20, e.state === 'alert' ? P.red : e.def.color, 0.45, 0.16);
      }
      for (const b of r.bullets) add(b.x, b.y, 12, b.color, 0.5, 0.35);
      for (const b of r.eBullets) add(b.x, b.y, 16, P.red, 0.7, 0.45);
      for (const f of r.fires) add(f.x, f.y, 72, f.def.kind === 'shock' ? f.def.color : P.orange, 0.85 * Math.min(1, f.life) + 0.08 * Math.sin(t * 17 + f.seed), 0.3);
      for (const m of r.thrown) add(m.x, m.y - m.z, 24, m.def.kind === 'shock' ? m.def.color : P.gold, 0.6, 0.35);
      for (const e of r.enemies) if (e.alive && e.stun > 0) add(e.x, e.y, 28, '#5cc8ff', 0.5 + 0.25 * Math.sin(t * 31 + e.seed), 0.35);
      for (const f of r.flashes) add(f.x, f.y, f.radius, f.color, f.life / f.maxLife, 0.4);
      return out;
    },

    drawLighting(ctx, r, cx, cy) {
      if (!lightCv) {
        lightCv = document.createElement('canvas');
        lightCv.width = VW * S; lightCv.height = VH * S;
        lightCtx = lightCv.getContext('2d');
        lightCtx.scale(S, S);
      }
      const lights = this.collectLights(r, cx, cy);
      const lc = lightCtx;
      lc.globalCompositeOperation = 'source-over';
      lc.globalAlpha = 1;
      rect(lc, 0, 0, VW, VH, AMBIENT[r.map.id] || AMBIENT_DEFAULT);
      lc.globalCompositeOperation = 'lighter';
      for (const l of lights) {
        lc.globalAlpha = l[4];
        lc.drawImage(lightSprite(l[3], l[2]), l[0] - l[2], l[1] - l[2], l[2] * 2, l[2] * 2);
      }
      // Pixel-dithered directional flashlight cone from the Raider
      if (!r.dead) {
        const p = r.player;
        const cone = coneSprite(LAMP, 112, 0.44);
        const cw = cone.width / S, ch = cone.height / S;
        lc.save();
        lc.translate(snap(p.x - cx), snap(p.y - cy));
        lc.rotate(p.angle || 0);
        lc.globalAlpha = 0.48;
        lc.drawImage(cone, 2, -ch / 2, cw, ch);
        lc.restore();
      }

      ctx.save();
      ctx.setTransform(S, 0, 0, S, 0, 0);
      this.drawDust(ctx, r, cx, cy);
      ctx.globalCompositeOperation = 'multiply';
      ctx.drawImage(lightCv, 0, 0, VW, VH);
      ctx.globalCompositeOperation = 'lighter';
      for (const l of lights) {
        if (!l[5]) continue;
        ctx.globalAlpha = l[4] * l[5];
        ctx.drawImage(lightSprite(l[3], l[2]), l[0] - l[2], l[1] - l[2], l[2] * 2, l[2] * 2);
      }
      ctx.restore();
    },
  });

  function muzzleColor(p) {
    return D.WEAPONS[p.weaponId].bulletColor;
  }
})();
