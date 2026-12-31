/* 8-Bit Raider — combat: enemies, projectiles, damage, drops, particles, camera */
(function () {
  'use strict';

  const D = window.GameData;
  const P = D.PAL;
  const VW = D.VIEW_W, VH = D.VIEW_H;
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : (v > b ? b : v));
  const rand = (a, b) => a + Math.random() * (b - a);

  /** Shortest signed turn from a to b. */
  function angleDiff(a, b) {
    let d = b - a;
    while (d > Math.PI) d -= TAU;
    while (d < -Math.PI) d += TAU;
    return d;
  }

  function angleLerp(a, b, t) {
    return a + angleDiff(a, b) * t;
  }

  /** Turn from a towards b by at most `max` radians. */
  function turnTowards(a, b, max) {
    return a + clamp(angleDiff(a, b), -max, max);
  }

  Object.assign(window.Game.prototype, {

    /* ---------------- helpers ---------------- */

    addToast(text, sub, color, dur) {
      const r = this.raid;
      if (!r) return;
      r.toasts.push({ text, sub: sub || '', color: color || P.bone, t: 0, dur: dur || 2.8 });
      if (r.toasts.length > 2) r.toasts.shift();
    },

    addFloater(x, y, text, color, life) {
      const r = this.raid;
      if (!r) return;
      let stack = 0;
      for (const f of r.floaters) {
        if (f.life > 0.2 && Math.abs(f.x - x) < 16 && Math.abs(f.y - y) < 22) stack++;
      }
      r.floaters.push({ x, y: y - Math.min(3, stack) * 7, text: String(text), color: color || P.bone, life: life || 0.8, maxLife: life || 0.8 });
      if (r.floaters.length > 70) r.floaters.shift();
    },

    burst(x, y, count, colors, o) {
      const r = this.raid;
      if (!r) return;
      o = o || {};
      const sp = o.speed || [20, 70];
      const lf = o.life || [0.2, 0.5];
      const baseSize = o.size || 1;
      for (let i = 0; i < count; i++) {
        let a = Math.random() * TAU;
        if (o.dir != null) a = o.dir + (Math.random() * 2 - 1) * (o.spread == null ? 0.5 : o.spread);
        const s = rand(sp[0], sp[1]);
        const life = rand(lf[0], lf[1]);
        r.particles.push({
          x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
          life, maxLife: life,
          size: baseSize > 1 && Math.random() < 0.4 ? baseSize - 1 : baseSize,
          color: colors[(Math.random() * colors.length) | 0],
          drag: o.drag == null ? 2.4 : o.drag, gravity: o.gravity || 0,
        });
      }
      if (r.particles.length > 650) r.particles.splice(0, r.particles.length - 650);
    },

    camShake(n) {
      if (!this.raid) return;
      this.raid.cam.shake = Math.min(6.5, Math.max(this.raid.cam.shake, n));
    },

    sfxAt(name, x, y) {
      const r = this.raid;
      if (!r) return;
      const cx = r.cam.x + VW / 2, cy = r.cam.y + VH / 2;
      if (Math.abs(x - cx) < 200 && Math.abs(y - cy) < 130) this.audio.sfx(name);
    },

    /* ---------------- pickups spawned on the ground ---------------- */

    spawnLootPickup(x, y, item, delay) {
      const r = this.raid;
      if (!r) return null;
      const p = r.player;
      const val = Math.max(1, Math.round(rand(item.min, item.max) * (p.lootMult || 1)));
      const a = Math.random() * TAU, s = rand(26, 56);
      const pk = {
        type: 'loot', name: item.name, color: item.color || P.gold, value: val,
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, age: 0,
        delay: delay == null ? 0.28 : delay, seed: Math.random() * 10,
      };
      r.pickups.push(pk);
      return pk;
    },

    spawnAmmoPickup(x, y, delay) {
      const r = this.raid;
      if (!r) return null;
      const a = Math.random() * TAU, s = rand(25, 52);
      const pk = {
        type: 'ammo', name: 'AMMO', color: P.gold, value: 0,
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, age: 0,
        delay: delay == null ? 0.3 : delay, seed: Math.random() * 10,
      };
      r.pickups.push(pk);
      return pk;
    },

    spawnMedPickup(x, y, delay) {
      const r = this.raid;
      if (!r) return null;
      const a = Math.random() * TAU, s = rand(22, 46);
      const pk = {
        type: 'med', name: 'MED-GEL', color: P.green, value: 0,
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, age: 0,
        delay: delay == null ? 0.34 : delay, seed: Math.random() * 10,
      };
      r.pickups.push(pk);
      return pk;
    },

    /* ---------------- enemies ---------------- */

    makeEnemy(type, x, y, opts) {
      opts = opts || {};
      const def = D.ENEMY_DEFS[type];
      const alerted = !!opts.alerted;
      const e = {
        id: this.nextId++, type, def, x, y,
        homeX: opts.homeX == null ? x : opts.homeX, homeY: opts.homeY == null ? y : opts.homeY,
        hp: def.hp, maxHp: def.hp, r: def.radius,
        angle: type === 'sentinel' ? Math.random() * TAU : Math.random() * TAU,
        aimAngle: 0, state: alerted ? 'alert' : 'idle', alertTimer: 0,
        cd: 0.35 + Math.random() * (def.cooldown || 0.8), hurt: 0, lunge: 0,
        wind: 0, windKind: null, // attack being wound up, and seconds left
        spawnT: 0, deadTime: 0, stun: 0, alive: true, wave: !!opts.wave,
        walkPhase: Math.random() * TAU, seed: opts.seed == null ? Math.random() * 10 : opts.seed,
        orbitDir: Math.random() < 0.5 ? -1 : 1, orbitTimer: 1 + Math.random() * 2,
        wanderTimer: 0.6 + Math.random() * 2.6, wx: x, wy: y,
      };
      return e;
    },

    alertEnemy(e) {
      const r = this.raid;
      if (!r || !e.alive || e.state === 'alert') return;
      e.state = 'alert';
      e.alertTimer = 1.3;
      e.cd = Math.min(e.cd, 0.28 + Math.random() * 0.32);
      e.orbitDir = Math.random() < 0.5 ? -1 : 1;
      e.orbitTimer = 1 + Math.random() * 2;
      if (r.alertSfxCd <= 0) {
        this.sfxAt('alert', e.x, e.y);
        r.alertSfxCd = 0.45;
      }
    },

    alertEnemiesNear(x, y, radius) {
      const r = this.raid;
      if (!r) return;
      for (const e of r.enemies) {
        if (!e.alive || e.state === 'alert') continue;
        if (Math.hypot(e.x - x, e.y - y) < radius) this.alertEnemy(e);
      }
    },

    startWindup(e, kind) {
      e.wind = e.def.windup;
      e.windKind = kind;
    },

    /** Count down a wound-up attack; returns its kind on the frame it strikes, otherwise null. */
    stepWindup(e, dt) {
      if (!e.windKind) return null;
      e.wind -= dt;
      if (e.wind > 0) return null;
      const kind = e.windKind;
      e.wind = 0;
      e.windKind = null;
      return kind;
    },

    moveEnemy(e, mvx, mvy, dt) {
      if (mvx === 0 && mvy === 0) return;
      this.world.moveCircle(e, mvx * dt, mvy * dt, e.r, e.def.hover ? this.world.tall : this.world.solid);
    },

    nudgeEnemy(e, dx, dy) {
      const w = this.world;
      w.moveCircle(e, dx, dy, e.r, e.def.hover ? w.tall : w.solid);
    },

    /**
     * Keep every enemy at least bodyGap away from the player. Enemies give way; if one is pinned
     * against a wall the player is moved instead. With sentinelsBlock, sentinels hold their ground,
     * so walking into one stops the player while dashing still shoves it aside.
     */
    separatePlayer(sentinelsBlock) {
      const r = this.raid, p = r.player;
      for (let pass = 0; pass < 6; pass++) {
        let clear = true;
        for (const e of r.enemies) {
          if (!e.alive || e.spawnT > 0) continue;
          const gap = e.def.bodyGap;
          const overlap = () => gap - Math.hypot(e.x - p.x, e.y - p.y);
          if (overlap() <= 0.01) continue;
          clear = false;
          let dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy);
          if (d < 0.001) { dx = Math.cos(p.angle); dy = Math.sin(p.angle); d = 1; }
          const ux = dx / d, uy = dy / d;
          const movePlayer = () => {
            const o = overlap();
            if (o > 0.01) this.world.moveCircle(p, -ux * o, -uy * o, p.r);
          };
          const moveFoe = () => {
            const o = overlap();
            if (o > 0.01) this.nudgeEnemy(e, ux * o, uy * o);
          };
          if (sentinelsBlock && e.type === 'sentinel') { movePlayer(); moveFoe(); }
          else { moveFoe(); movePlayer(); }
        }
        if (clear) break;
      }
    },

    updateEnemies(dt) {
      const r = this.raid, p = r.player, world = this.world;
      const list = r.enemies;

      for (let i = list.length - 1; i >= 0; i--) {
        const e = list[i];
        if (!e.alive) {
          e.deadTime += dt;
          if (e.deadTime > 0.9) list.splice(i, 1);
        }
      }

      for (const e of list) {
        if (!e.alive) continue;
        if (e.spawnT > 0) { e.spawnT -= dt; continue; }
        e.hurt = Math.max(0, e.hurt - dt);
        e.cd = Math.max(0, e.cd - dt);
        if (e.alertTimer > 0) e.alertTimer -= dt;
        if (e.lunge > 0) e.lunge -= dt;
        // Damaged machines below 50% HP emit dark smoke wisps and occasional electric sparks
        if (e.hp < e.maxHp * 0.5) {
          e.smokeCd = (e.smokeCd || 0) - dt;
          if (e.smokeCd <= 0) {
            e.smokeCd = rand(0.16, 0.36);
            const spark = Math.random() < 0.28;
            r.particles.push({
              x: e.x + rand(-4, 4), y: e.y + rand(-3, 2),
              vx: rand(-8, 8) * (spark ? 2.8 : 0.6), vy: spark ? rand(-24, -8) : rand(-14, -6),
              life: spark ? 0.22 : 0.55, maxLife: spark ? 0.22 : 0.55,
              size: spark ? 1 : 2, color: spark ? (Math.random() < 0.5 ? '#ffe08a' : '#6ee7ff') : '#2a303c',
              drag: spark ? 2 : 1.2, gravity: spark ? 60 : -6,
            });
          }
        }
        if (e.stun > 0) { e.stun -= dt; e.wind = 0; e.windKind = null; continue; } // shocked: can't move or attack

        const def = e.def;
        const dx = p.x - e.x, dy = p.y - e.y;
        const dist = Math.hypot(dx, dy) || 0.001;
        const nx = dx / dist, ny = dy / dist;
        const los = world.lineOfSight(e.x, e.y, p.x, p.y);
        const walk = los && world.clearPath(e.x, e.y, p.x, p.y);
        let mvx = 0, mvy = 0, face = null;

        if (e.state === 'idle') {
          if (!r.dead && !r.extracted && dist < def.detect && los) {
            this.alertEnemy(e);
          } else {
            e.wanderTimer -= dt;
            let wdx = e.wx - e.x, wdy = e.wy - e.y, wl = Math.hypot(wdx, wdy);
            if (e.wanderTimer <= 0 || wl < 3) {
              e.wanderTimer = 1.6 + Math.random() * 3.2;
              for (let k = 0; k < 12; k++) {
                const tx = clamp(e.homeX + rand(-42, 42), 14, world.pxW - 14);
                const ty = clamp(e.homeY + rand(-42, 42), 14, world.pxH - 14);
                if (!world.circleSolid(tx, ty, def.radius + 1)) {
                  e.wx = tx; e.wy = ty;
                  wdx = tx - e.x; wdy = ty - e.y; wl = Math.hypot(wdx, wdy);
                  break;
                }
              }
            }
            if (wl > 2) {
              const sp = def.speed * 0.32;
              mvx = (wdx / wl) * sp; mvy = (wdy / wl) * sp;
              face = Math.atan2(wdy, wdx);
            }
            if (face != null) e.angle = angleLerp(e.angle, face, Math.min(1, dt * 3.5));
            e.aimAngle = e.angle;
            this.moveEnemy(e, mvx, mvy, dt);
            e.walkPhase += dt * (Math.hypot(mvx, mvy) > 1 ? 4 : 1.2);
            continue;
          }
        }

        if (r.dead || r.extracted) continue;

        if (!los && dist > 330) {
          e.wind = 0; e.windKind = null;
          e.state = 'idle'; e.homeX = e.x; e.homeY = e.y; e.wx = e.x; e.wy = e.y; e.wanderTimer = 1.2;
          continue;
        }

        const strike = this.stepWindup(e, dt);
        if (e.type === 'scrapper') {
          if (walk) { mvx = nx * def.speed; mvy = ny * def.speed; }
          else {
            const f = world.flowStep(e.x, e.y);
            if (f) { mvx = f.x * def.speed; mvy = f.y * def.speed; }
            else { mvx = nx * def.speed * 0.45; mvy = ny * def.speed * 0.45; }
          }
          const wob = Math.sin(r.t * 2.2 + e.seed * 3) * 8;
          mvx += -ny * wob; mvy += nx * wob;
          face = Math.atan2(dy, dx);
          if (strike) {
            e.cd = def.cooldown;
            e.lunge = 0.16;
            this.sfxAt('melee', e.x, e.y);
            if (dist < def.reach && walk) {
              this.damagePlayer(def.dmg, e.x, e.y, 'SCRAPPER');
              this.burst(p.x, p.y, 4, [P.orange, P.gold], { speed: [20, 60], life: [0.1, 0.25], size: 1 });
              if (r.dead) return;
            }
          } else if (!e.windKind && dist < def.touchRange + 2 && e.cd <= 0) {
            this.startWindup(e, 'melee');
          }
        } else if (e.type === 'wasp') {
          e.orbitTimer -= dt;
          if (e.orbitTimer <= 0) {
            e.orbitTimer = 1.2 + Math.random() * 2;
            if (Math.random() < 0.45) e.orbitDir *= -1;
          }
          if (!los) {
            const f = world.flowStep(e.x, e.y);
            if (f) { mvx = f.x * def.speed; mvy = f.y * def.speed; }
            else { mvx = nx * def.speed * 0.6; mvy = ny * def.speed * 0.6; }
          } else if (dist > def.keepMax) {
            mvx = nx * def.speed; mvy = ny * def.speed;
          } else if (dist < def.keepMin) {
            mvx = -nx * def.speed; mvy = -ny * def.speed;
          } else {
            const rad = dist < (def.keepMin + def.keepMax) / 2 ? -10 : 10;
            mvx = -ny * e.orbitDir * def.speed * 0.85 + nx * rad;
            mvy = nx * e.orbitDir * def.speed * 0.85 + ny * rad;
          }
          face = Math.atan2(dy, dx);
          e.aimAngle = face;
          if (!e.windKind && !strike && los && dist < def.range && e.cd <= 0) {
            this.startWindup(e, 'shot');
          } else if (strike) {
            e.cd = def.cooldown + Math.random() * 0.45;
            e.lunge = 0.12;
            this.fireEnemyBullet(e, Math.atan2(dy, dx) + rand(-0.055, 0.055), def.bulletSpeed, def.dmg);
          }
        } else if (e.type === 'sentinel') {
          if (!walk) {
            const f = world.flowStep(e.x, e.y);
            if (f) { mvx = f.x * def.speed; mvy = f.y * def.speed; }
            else { mvx = nx * def.speed * 0.4; mvy = ny * def.speed * 0.4; }
          } else if (dist > 74) {
            mvx = nx * def.speed; mvy = ny * def.speed;
          } else if (dist < 34) {
            mvx = -nx * def.speed * 0.4; mvy = -ny * def.speed * 0.4;
          }
          face = Math.atan2(dy, dx);
          if (strike === 'melee') {
            e.cd = 1.6;
            e.lunge = 0.18;
            this.sfxAt('slam', e.x, e.y);
            r.cam.shake = Math.min(6.5, r.cam.shake + 2);
            r.rings.push({ x: e.x, y: e.y, max: def.reach, color: def.color, life: 0.25, maxLife: 0.25 });
            if (dist < def.reach && walk) {
              this.damagePlayer(def.meleeDmg, e.x, e.y, 'SENTINEL SLAM');
              if (r.dead) return;
            }
          } else if (!e.windKind && !strike && e.cd <= 0) {
            // The cannon is fixed forward, so it has to turn to face the player before firing.
            if (dist < def.reach) this.startWindup(e, 'melee');
            else if (los && dist < def.range && Math.abs(angleDiff(e.angle, face)) < 0.35) this.startWindup(e, 'shot');
          }
          if (strike === 'shot') {
            e.cd = def.cooldown + Math.random() * 0.35;
            e.lunge = 0.16;
            const base = e.angle;
            for (let bi = 0; bi < def.pellets; bi++) {
              const a = base + (bi - (def.pellets - 1) / 2) * def.spread + rand(-0.04, 0.04);
              this.fireEnemyBullet(e, a, def.bulletSpeed, def.dmg);
            }
          }
        }

        if (e.windKind) { mvx *= 0.15; mvy *= 0.15; }
        this.moveEnemy(e, mvx, mvy, dt);
        if (def.turn) {
          e.angle = turnTowards(e.angle, face, def.turn * (e.windKind ? 0.4 : 1) * dt);
          e.aimAngle = e.angle;
        } else if (face != null) {
          e.angle = angleLerp(e.angle, face, Math.min(1, dt * 8));
        }
        e.walkPhase += dt * (e.type === 'sentinel' ? 5 : (Math.hypot(mvx, mvy) > 2 ? 9 : 2));
      }

      // Soft separation so packs do not stack on the same pixel.
      for (let i = 0; i < list.length; i++) {
        const a = list[i];
        if (!a.alive || a.spawnT > 0) continue;
        for (let j = i + 1; j < list.length; j++) {
          const b = list[j];
          if (!b.alive || b.spawnT > 0) continue;
          let dx = b.x - a.x, dy = b.y - a.y;
          const min = a.r + b.r + 2;
          const d = Math.hypot(dx, dy);
          if (d >= min) continue;
          if (d < 0.001) { dx = 1; dy = 0; }
          const ux = dx / (d || 1), uy = dy / (d || 1);
          const push = (min - (d || 0)) * 0.5;
          this.nudgeEnemy(a, -ux * push, -uy * push);
          this.nudgeEnemy(b, ux * push, uy * push);
        }
      }

      // Last, so nothing above can push an enemy back onto the player.
      this.separatePlayer(false);
    },

    fireEnemyBullet(e, angle, speed, dmg) {
      const r = this.raid;
      const off = e.type === 'sentinel' ? 13 : 8;
      const mx = e.x + Math.cos(angle) * off, my = e.y + Math.sin(angle) * off;
      r.eBullets.push({
        x: mx, y: my, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        dmg, life: 2.8, seed: Math.random() * 10, src: e.type,
      });
      if (!r._esfx || r.t - r._esfx > 0.07) {
        r._esfx = r.t;
        this.sfxAt('enemy_shot', e.x, e.y);
      }
      this.burst(mx, my, 2, [P.red, P.gold], { speed: [10, 35], life: [0.08, 0.18], size: 1, dir: angle, spread: 0.4 });
    },

    damageEnemy(e, dmg, hx, hy, b) {
      if (!e.alive) return;
      const r = this.raid;
      // Plating only matters for bullets: fire and lightning go straight through.
      let plated = false, core = false;
      if (e.def.plate && b && b.vx != null) {
        core = Math.abs(angleDiff(e.angle, Math.atan2(b.vy, b.vx))) < e.def.coreArc;
        plated = !core && !b.ignorePlate;
        dmg *= core ? e.def.core : (plated ? e.def.plate : 1);
        if (plated && !r.plateHint) {
          r.plateHint = true;
          this.addToast('ARMOR PLATING', 'SHOOT ITS BACK', P.purple, 4);
        }
      }
      const val = Math.max(1, Math.round(dmg));
      e.hp -= dmg;
      e.hurt = plated ? 0 : 0.13; // only hits that bite make it flash
      if (e.state === 'idle') this.alertEnemy(e);
      // Each round counts once, however many it pierces. Fire and lightning aren't rounds.
      if (b && b.vx != null && !b.counted) {
        b.counted = true;
        r.stats.hits++;
      }
      this.addFloater(e.x + rand(-3, 3), e.y - e.r - 5, String(val), plated ? P.dim : (core || val >= 25 ? P.gold : '#fff3d0'), 0.55);
      this.burst(hx, hy, 3, [(b && b.color) || P.gold, '#ffffff', e.def.color], { speed: [18, 65], life: [0.1, 0.24], size: 1 });
      if (e.hp <= 0) {
        this.killEnemy(e);
      } else if (r.hitSfxCd <= 0) {
        this.sfxAt(plated ? 'bullet_hit' : 'hit', hx, hy);
        r.hitSfxCd = 0.045;
      }
    },

    killEnemy(e) {
      if (!e.alive) return;
      e.alive = false;
      e.hp = 0;
      e.deadTime = 0;
      const r = this.raid, p = r.player;
      const big = e.type === 'sentinel';
      r.kills++;
      this.sfxAt('kill', e.x, e.y);
      r.cam.shake = Math.min(6.5, r.cam.shake + (big ? 2.2 : 0.8));
      this.burst(e.x, e.y, big ? 26 : 13, [e.def.color, P.orange, P.gold, '#3d4856', '#ffffff'], {
        speed: big ? [30, 150] : [20, 95], life: [0.25, big ? 0.8 : 0.55], size: big ? 2 : 1, gravity: 40,
      });
      this.burst(e.x, e.y, big ? 8 : 4, ['#1b2230', '#4a5667', '#9db0c6'], { speed: [20, 70], life: [0.3, 0.6], size: 2 });

      this.explode(e.x, e.y, big, e.def.color);
      this.addWreck(e.x, e.y, e.type, e.angle);

      const base = e.type === 'scrapper' ? [10, 20] : (e.type === 'wasp' ? [14, 26] : [40, 64]);
      if (Math.random() < 0.88 || big) {
        this.spawnLootPickup(e.x, e.y, {
          name: big ? 'ARC PLATING' : 'SCRAP METAL', min: base[0], max: base[1], color: big ? P.amber : '#b8c0cc',
        }, 0.25);
      }
      if (big) {
        this.spawnLootPickup(e.x, e.y, this.rollItem(2), 0.34);
        this.spawnAmmoPickup(e.x, e.y, 0.4);
      } else {
        if (Math.random() < 0.45) this.spawnAmmoPickup(e.x, e.y, 0.32);
        if (p.meds < p.maxMeds && Math.random() < 0.15) this.spawnMedPickup(e.x, e.y, 0.36);
      }
    },

    damagePlayer(dmg, sx, sy, source) {
      const r = this.raid, p = r.player;
      if (!r || r.dead || r.extracted || p.invuln > 0) return;
      const amt = Math.max(1, Math.round(dmg));
      p.hp = Math.max(0, p.hp - amt);
      p.invuln = 0.45;
      p.hurtFlash = 0.4;
      r.redFlash = Math.min(1, r.redFlash + 0.55);
      r.cam.shake = Math.min(6.5, r.cam.shake + 2.1 + amt * 0.05);
      this.audio.sfx('hurt');
      this.addFloater(p.x, p.y - 11, '-' + amt, P.red, 0.75);
      this.burst(p.x, p.y, 6, [P.red, '#ff8a7a', '#ffffff'], { speed: [25, 85], life: [0.15, 0.35], size: 1 });
      if (p.hp <= 0) this.killPlayer(source);
    },

    killPlayer(source) {
      const r = this.raid, p = r.player;
      if (r.dead) return;
      r.dead = true;
      p.dead = true;
      p.hp = 0;
      r.deathTimer = 0;
      r.deathCause = source || 'THE WASTELAND';
      this.audio.sfx('death');
      this.audio.setMusic(null);
      this.mouse.down = false;
      this.mouse.pressed = false;
      r.cam.shake = 5.5;
      this.burst(p.x, p.y, 26, [P.orange, P.red, P.bone, P.gold], { speed: [25, 145], life: [0.4, 1.0], size: 1, gravity: 60 });
      this.burst(p.x, p.y, 8, ['#1b2230', P.teal, '#8fa1b6'], { speed: [20, 90], life: [0.4, 0.9], size: 2, gravity: 80 });
    },

    /* ---------------- projectiles ---------------- */

    updateBullets(dt) {
      const r = this.raid, world = this.world;
      for (let i = r.bullets.length - 1; i >= 0; i--) {
        const b = r.bullets[i];
        const sp = Math.hypot(b.vx, b.vy);
        const stepLen = sp * dt;
        b.remaining -= stepLen;
        if (b.remaining <= 0) { r.bullets.splice(i, 1); continue; }
        const steps = Math.max(1, Math.ceil(stepLen / 5));
        let dead = false;
        for (let s = 0; s < steps && !dead; s++) {
          b.x += (b.vx * dt) / steps;
          b.y += (b.vy * dt) / steps;
          if (b.x < 0 || b.y < 0 || b.x >= world.pxW || b.y >= world.pxH || world.tallPixel(b.x, b.y)) {
            this.burst(b.x, b.y, 3, [b.color, '#ffffff', P.faint], { speed: [15, 55], life: [0.08, 0.2], size: 1 });
            if (r.hitSfxCd <= 0) {
              this.sfxAt('bullet_hit', b.x, b.y);
              r.hitSfxCd = 0.03;
            }
            dead = true;
            break;
          }
          for (const e of r.enemies) {
            if (!e.alive || e.spawnT > 0) continue;
            const rr = e.r + 2.2;
            const dx = b.x - e.x, dy = b.y - e.y;
            if (dx * dx + dy * dy > rr * rr) continue;
            if (b.hitIds.indexOf(e.id) >= 0) continue;
            b.hitIds.push(e.id);
            this.damageEnemy(e, b.dmg, b.x, b.y, b);
            if (b.pierce > 0) {
              b.pierce--;
            } else {
              dead = true;
              break;
            }
          }
        }
        if (dead) r.bullets.splice(i, 1);
      }
    },

    updateEBullets(dt) {
      const r = this.raid, p = r.player, world = this.world;
      for (let i = r.eBullets.length - 1; i >= 0; i--) {
        const b = r.eBullets[i];
        b.life -= dt;
        if (b.life <= 0) { r.eBullets.splice(i, 1); continue; }
        const sp = Math.hypot(b.vx, b.vy);
        const stepLen = sp * dt;
        const steps = Math.max(1, Math.ceil(stepLen / 4));
        let dead = false;
        for (let s = 0; s < steps && !dead; s++) {
          b.x += (b.vx * dt) / steps;
          b.y += (b.vy * dt) / steps;
          if (b.x < 0 || b.y < 0 || b.x >= world.pxW || b.y >= world.pxH || world.tallPixel(b.x, b.y)) {
            this.burst(b.x, b.y, 3, [P.red, P.gold, '#ffffff'], { speed: [12, 45], life: [0.08, 0.2], size: 1 });
            dead = true;
            break;
          }
          const dx = p.x - b.x, dy = p.y - b.y;
          if (dx * dx + dy * dy < 6.6 * 6.6) {
            if (!r.dead && p.invuln <= 0) {
              this.damagePlayer(b.dmg, b.x, b.y, b.src === 'sentinel' ? 'SENTINEL' : 'WASP');
            }
            dead = true; // rounds are absorbed or dodged on contact
            break;
          }
        }
        if (dead) r.eBullets.splice(i, 1);
      }
    },

    /* ---------------- particles, floaters, camera ---------------- */

    updateParticles(dt) {
      const r = this.raid;
      if (!r) return;
      this.updateEffects(dt);
      for (let i = r.particles.length - 1; i >= 0; i--) {
        const q = r.particles[i];
        q.life -= dt;
        if (q.life <= 0) { r.particles.splice(i, 1); continue; }
        if (q.ghost) continue;
        q.x += q.vx * dt;
        q.y += q.vy * dt;
        if (q.gravity) q.vy += q.gravity * dt;
        if (q.drag) {
          const f = Math.max(0, 1 - q.drag * dt);
          q.vx *= f; q.vy *= f;
        }
      }
    },

    updateFloaters(dt) {
      const r = this.raid;
      if (!r) return;
      for (let i = r.floaters.length - 1; i >= 0; i--) {
        const f = r.floaters[i];
        f.life -= dt;
        f.y -= dt * 16;
        if (f.life <= 0) r.floaters.splice(i, 1);
      }
    },

    updateCamera(dt) {
      const r = this.raid;
      if (!r) return;
      const p = r.player, world = this.world, cam = r.cam;
      cam.shake = Math.max(0, cam.shake - dt * 8.5);
      const tx = clamp(p.x + Math.cos(p.angle) * 16 - VW / 2, 0, world.pxW - VW);
      const ty = clamp(p.y + Math.sin(p.angle) * 10 - VH / 2, 0, world.pxH - VH);
      const k = 1 - Math.exp(-dt * 7.5);
      cam.x += (tx - cam.x) * k;
      cam.y += (ty - cam.y) * k;
    },
  });
})();
