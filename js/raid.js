/* 8-Bit Raider — raid simulation: player, looting, elevator, pickups */
(function () {
  'use strict';

  const D = window.GameData;
  const P = D.PAL;
  const T = D.TILE;
  const WEAPONS = D.WEAPONS;
  const clamp = (v, a, b) => (v < a ? a : (v > b ? b : v));
  const rand = (a, b) => a + Math.random() * (b - a);

  Object.assign(window.Game.prototype, {

    updateRaid(dt) {
      const r = this.raid;
      if (!r) return;
      r.t += dt;
      r.elapsed += dt;
      r.redFlash = Math.max(0, r.redFlash - dt * 2.1);
      r.whiteFlash = Math.max(0, r.whiteFlash - dt * 2.4);
      r.pickupSfxCd = Math.max(0, r.pickupSfxCd - dt);
      r.hitSfxCd = Math.max(0, r.hitSfxCd - dt);
      r.alertSfxCd = Math.max(0, r.alertSfxCd - dt);

      for (const t of r.toasts) t.t += dt;
      while (r.toasts.length && r.toasts[0].t >= r.toasts[0].dur) r.toasts.shift();
      if (r.zoneToast) {
        r.zoneToast.t += dt;
        if (r.zoneToast.t >= r.zoneToast.dur) r.zoneToast = null;
      }

      if (r.dead) {
        r.deathTimer += dt;
        this.updateParticles(dt);
        this.updateFloaters(dt);
        this.updateCamera(dt);
        if (r.deathTimer >= 1.6) this.endRaid(false);
        return;
      }
      if (r.extracted) {
        r.extractedTimer += dt;
        this.updateParticles(dt);
        this.updateFloaters(dt);
        this.updateCamera(dt);
        if (r.extractedTimer >= 1.4) this.endRaid(true);
        return;
      }

      if (r.demo) this.demoPilot(dt); // attract mode: the AI pilot writes keys and aim first
      this.updatePlayer(dt);

      r.flowTimer -= dt;
      if (r.flowTimer <= 0) {
        this.world.computeFlow(r.player.x, r.player.y);
        r.flowTimer = 0.28;
      }

      this.updateElevator(dt);
      if (r.extracted) {
        this.updateParticles(dt);
        this.updateFloaters(dt);
        this.updateCamera(dt);
        this.mouse.pressed = false;
        return;
      }

      this.updateEnemies(dt);
      if (r.dead) {
        this.updateParticles(dt);
        this.updateFloaters(dt);
        this.updateCamera(dt);
        this.mouse.pressed = false;
        return;
      }

      this.updateBullets(dt);
      this.updateEBullets(dt);
      this.updateThrowables(dt);
      this.updatePickups(dt);
      this.updateParticles(dt);
      this.updateFloaters(dt);
      this.updateZones();
      this.updateCamera(dt);
      r.interactable = this.getInteractable();
      this.mouse.pressed = false;
    },

    updatePlayer(dt) {
      const r = this.raid, p = r.player, k = this.keys;
      p.invuln = Math.max(0, p.invuln - dt);
      p.hurtFlash = Math.max(0, p.hurtFlash - dt);
      p.healCooldown = Math.max(0, p.healCooldown - dt);
      p.healFlash = Math.max(0, p.healFlash - dt);
      p.fireCooldown = Math.max(0, p.fireCooldown - dt);
      p.dryCd = Math.max(0, p.dryCd - dt);
      p.muzzleFlash = Math.max(0, p.muzzleFlash - dt);
      p.dashCooldown = Math.max(0, p.dashCooldown - dt);
      p.bloom = Math.max(0, p.bloom - dt * 0.42);

      let ix = 0, iy = 0;
      if (k.KeyA || k.ArrowLeft) ix -= 1;
      if (k.KeyD || k.ArrowRight) ix += 1;
      if (k.KeyW || k.ArrowUp) iy -= 1;
      if (k.KeyS || k.ArrowDown) iy += 1;
      const moving = ix !== 0 || iy !== 0;
      if (moving) {
        const il = Math.hypot(ix, iy) || 1;
        ix /= il; iy /= il;
      }

      let sprinting = false;
      if (p.dashTime > 0) {
        p.dashTime -= dt;
        const res = this.world.moveCircle(p, p.dashDirX * 255 * dt, p.dashDirY * 255 * dt, p.r);
        p.dashTrail -= dt;
        if (p.dashTrail <= 0) {
          p.dashTrail = 0.032;
          r.particles.push({
            ghost: true, x: p.x, y: p.y, angle: p.angle, weaponId: p.weaponId,
            vx: 0, vy: 0, life: 0.2, maxLife: 0.2, size: 1, color: P.teal, drag: 0, gravity: 0,
          });
        }
        if (res.hitX || res.hitY) p.dashTime = 0;
        p.stamina = Math.min(100, p.stamina + 10 * dt);
        p.moving = true;
        p.walkPhase += dt * 26;
      } else {
        const wantSprint = (k.ShiftLeft || k.ShiftRight) && moving && !p.exhausted;
        if (wantSprint && p.stamina > 0) {
          sprinting = true;
          p.stamina = Math.max(0, p.stamina - 27 * dt);
          if (p.stamina <= 0) p.exhausted = true;
        } else if (p.exhausted) {
          p.stamina = Math.min(100, p.stamina + 21 * dt);
          if (p.stamina >= 26) p.exhausted = false;
        } else {
          p.stamina = Math.min(100, p.stamina + (moving ? 15 : 25) * dt);
        }
        const speed = p.speed * (sprinting ? 1.42 : 1);
        if (moving) this.world.moveCircle(p, ix * speed * dt, iy * speed * dt, p.r);
        p.moving = moving;
        if (moving) p.walkPhase += dt * (sprinting ? 17 : 12);
      }
      p.sprinting = sprinting;
      this.separatePlayer(p.dashTime <= 0);

      // Aim at mouse in world space.
      const mwx = this.mouse.x + r.cam.x, mwy = this.mouse.y + r.cam.y;
      p.angle = Math.atan2(mwy - p.y, mwx - p.x);

      // Footsteps.
      if (moving && p.dashTime <= 0) {
        p.footTimer -= dt;
        if (p.footTimer <= 0) {
          p.footTimer = sprinting ? 0.24 : 0.32;
          this.audio.sfx('step');
        }
      } else {
        p.footTimer = Math.min(p.footTimer, 0.08);
      }

      // Reload timer.
      if (p.reloading) {
        p.reloadTimer -= dt;
        if (p.reloadTimer <= 0) {
          const w = p.weapons[p.slot], def = WEAPONS[w.id];
          const need = (w.magMax || def.mag) - w.mag;
          const take = Math.min(need, w.reserve);
          w.mag += take;
          w.reserve -= take;
          p.reloading = false;
          p.reloadTimer = 0;
          if (take > 0) this.audio.sfx('beep');
        }
      }

      const w = p.weapons[p.slot];
      p.weaponId = w.id;
      const def = WEAPONS[w.id];
      const wantFire = def.auto ? this.mouse.down : this.mouse.pressed;
      if (wantFire && p.fireCooldown <= 0 && !p.reloading) {
        if (w.mag <= 0) {
          if (w.reserve > 0) {
            this.startReload();
          } else {
            if (this.mouse.pressed || p.dryCd <= 0) {
              p.dryCd = 0.35;
              this.audio.sfx('dry');
              this.addFloater(p.x, p.y - 11, 'NO AMMO', P.red, 0.6);
            }
            p.fireCooldown = 0.18;
          }
        } else {
          this.fireWeapon();
        }
      }
    },

    fireWeapon() {
      const r = this.raid, p = r.player, w = p.weapons[p.slot], def = WEAPONS[w.id];
      w.mag--;
      p.fireCooldown = def.rate;
      r.stats.shots += def.pellets;
      const base = p.angle;
      const spread = def.spread + p.bloom;
      for (let i = 0; i < def.pellets; i++) {
        const a = base + (Math.random() * 2 - 1) * spread;
        const sp = def.speed * (def.pellets > 1 ? rand(0.86, 1.12) : 1);
        r.bullets.push({
          x: p.x + Math.cos(base) * def.muzzle, y: p.y + Math.sin(base) * def.muzzle,
          vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
          dmg: def.dmg * p.dmgMult * (w.dmgMul || 1), remaining: def.range, maxRange: def.range,
          color: def.bulletColor, pierce: def.pierce, ignorePlate: !!def.ignorePlate, hitIds: [], defId: def.id,
        });
      }
      p.bloom = Math.min(0.19, p.bloom + def.kick * 0.028);
      p.muzzleFlash = 0.055;
      p.muzzleAngle = base;
      r.cam.shake = Math.min(4.5, r.cam.shake + def.kick * 0.32);
      this.audio.sfx(def.sfx);

      const mx = p.x + Math.cos(base) * (def.muzzle + 2), my = p.y + Math.sin(base) * (def.muzzle + 2);
      this.burst(mx, my, def.pellets > 1 ? 6 : 2, [def.bulletColor, '#ffffff', P.gold], {
        speed: [35, 100], life: [0.06, 0.14], size: 1, dir: base, spread: 0.45,
      });
      // Ejected brass / shotgun shell casings that scatter and linger briefly on the ground
      const shells = def.id === 'shotgun' ? 2 : 1;
      for (let s = 0; s < shells; s++) {
        const ej = base + Math.PI / 2 + rand(-0.45, 0.45);
        r.particles.push({
          x: p.x + Math.cos(ej) * 4, y: p.y + Math.sin(ej) * 4,
          vx: Math.cos(ej) * rand(22, 44), vy: Math.sin(ej) * rand(22, 44),
          life: rand(1.1, 1.7), maxLife: 1.7, size: def.id === 'shotgun' ? 1.5 : 1,
          color: def.id === 'shotgun' ? '#d9483b' : (def.id === 'carbine' ? '#7ce8ff' : '#e6be58'),
          drag: 5.5, gravity: 0,
        });
      }
      this.alertEnemiesNear(p.x, p.y, def.id === 'shotgun' ? 190 : 145);
    },

    startReload() {
      const p = this.raid.player;
      if (p.reloading || p.dead) return;
      const w = p.weapons[p.slot], def = WEAPONS[w.id];
      if (w.mag >= (w.magMax || def.mag) || w.reserve <= 0) return;
      p.reloading = true;
      p.reloadTimer = def.reload * (w.reloadMul || 1);
      p.reloadTotal = def.reload * (w.reloadMul || 1);
      this.audio.sfx('reload');
    },

    switchWeapon(slot) {
      const p = this.raid.player;
      if (p.dead || slot === p.slot || !p.weapons[slot]) return;
      p.slot = slot;
      p.reloading = false;
      p.reloadTimer = 0;
      p.bloom = 0;
      p.muzzleFlash = 0;
      p.fireCooldown = Math.max(p.fireCooldown, 0.18);
      p.weaponId = p.weapons[slot].id;
      const def = WEAPONS[p.weaponId];
      this.addFloater(p.x, p.y - 12, def.short, def.rarityColor, 0.8);
      this.audio.sfx('dry');
    },

    useMed() {
      const r = this.raid, p = r.player;
      if (p.dead) return;
      if (p.meds <= 0) {
        this.addFloater(p.x, p.y - 11, 'NO MED-GEL', P.red, 0.65);
        this.audio.sfx('dry');
        return;
      }
      if (p.hp >= p.maxHp) {
        this.addFloater(p.x, p.y - 11, 'HP FULL', P.dim, 0.6);
        return;
      }
      if (p.healCooldown > 0) return;
      const heal = 45 * D.PLAYER_HP_MULT;
      const actual = Math.min(heal, p.maxHp - p.hp);
      p.meds--;
      p.hp += actual;
      p.healCooldown = 0.8;
      p.healFlash = 0.45;
      this.audio.sfx('med');
      this.addFloater(p.x, p.y - 11, '+' + actual, P.green, 0.85);
      this.burst(p.x, p.y, 9, [P.green, '#b8ffb0', '#ffffff'], { speed: [12, 42], life: [0.25, 0.55], size: 1 });
    },

    tryDash() {
      const r = this.raid, p = r.player, k = this.keys;
      if (p.dead || p.dashCooldown > 0 || p.dashTime > 0) return;
      let dx = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0);
      let dy = (k.KeyS || k.ArrowDown ? 1 : 0) - (k.KeyW || k.ArrowUp ? 1 : 0);
      if (!dx && !dy) { dx = Math.cos(p.angle); dy = Math.sin(p.angle); }
      const l = Math.hypot(dx, dy) || 1;
      p.dashDirX = dx / l;
      p.dashDirY = dy / l;
      p.dashTime = 0.16;
      p.dashTrail = 0;
      p.dashCooldown = 1.05;
      p.invuln = Math.max(p.invuln, 0.25);
      this.audio.sfx('dash');
      this.burst(p.x, p.y, 6, [P.teal, '#bff8f1', '#ffffff'], { speed: [15, 55], life: [0.15, 0.32], size: 1 });
    },

    onPad(ent) {
      const col = Math.floor(ent.x / T), row = Math.floor(ent.y / T);
      return this.world.tile(col, row) === 'x';
    },

    /* ---------------- interactions & looting ---------------- */

    getInteractable() {
      const r = this.raid, p = r.player;
      let best = null, bd = Infinity;
      for (const c of r.crates) {
        if (c.opened) continue;
        const d = Math.hypot(c.x - p.x, c.y - p.y);
        if (d <= 22 && d < bd) { bd = d; best = { type: 'crate', crate: c, x: c.x, y: c.y }; }
      }
      for (const wp of r.weaponPickups) {
        const d = Math.hypot(wp.x - p.x, wp.y - p.y);
        if (d <= 21 && d < bd) { bd = d; best = { type: 'weapon', wp, x: wp.x, y: wp.y }; }
      }
      if (!best && this.onPad(p) && r.elevator.state === 'idle') {
        best = { type: 'pad', x: r.map.pad.x * T, y: r.map.pad.y * T };
      }
      return best;
    },

    tryInteract() {
      const r = this.raid;
      if (!r || r.dead || r.extracted) return;
      const it = this.getInteractable();
      if (!it) return;
      if (it.type === 'crate') this.openCrate(it.crate);
      else if (it.type === 'weapon') this.takeWeapon(it.wp);
      else if (it.type === 'pad') this.startElevator();
      r.interactable = this.getInteractable();
    },

    rollItem(tier) {
      const table = D.ITEMS[tier] || D.ITEMS[1];
      let total = 0;
      for (const it of table) total += it.w;
      let roll = Math.random() * total;
      for (const it of table) {
        roll -= it.w;
        if (roll <= 0) return it;
      }
      return table[table.length - 1];
    },

    rollWeapon(tier) {
      const opts = (tier >= 3)
        ? [['carbine', 48], ['shotgun', 27], ['rifle', 25]]
        : [['rifle', 45], ['shotgun', 35], ['carbine', 20]];
      let total = 0;
      for (const o of opts) total += o[1];
      let roll = Math.random() * total;
      for (const o of opts) {
        roll -= o[1];
        if (roll <= 0) return o[0];
      }
      return 'rifle';
    },

    /** Where a gear item would come from: the loadout slot first, then the cheapest one looted this raid. */
    findGear(slotId, name) {
      const r = this.raid, packed = r.gear[slotId];
      if (packed && packed.name === name && packed.count > 0) return { packed };
      let best = null;
      for (const it of r.loot) if (it.name === name && (!best || it.value < best.value)) best = it;
      return best && { looted: best };
    },

    /** Use one up. Returns false if the player has none. */
    spendGear(slotId, name) {
      const r = this.raid, k = this.findGear(slotId, name);
      if (!k) return false;
      if (k.packed) k.packed.count--;
      else {
        r.loot.splice(r.loot.indexOf(k.looted), 1);
        r.haul -= k.looted.value;
      }
      return true;
    },

    /** Is this gun already carried, or lying on the ground waiting to be picked up? */
    hasGun(id) {
      const r = this.raid;
      return r.player.weapons.some((w) => w && w.id === id) || r.weaponPickups.some((w) => w.id === id);
    },

    openVault(crate) {
      const r = this.raid;
      if (!this.spendGear('key', crate.key)) {
        this.addFloater(crate.x, crate.y - 14, 'LOCKED', P.red, 0.9);
        this.audio.sfx('deny');
        return;
      }
      crate.opened = true;
      crate.bump = 0.25;
      this.audio.sfx('open');
      this.audio.sfx('weapon');
      this.camShake(2);
      this.burst(crate.x, crate.y - 2, 18, [P.gold, '#ffffff', '#c77dff'], { speed: [30, 95], life: [0.3, 0.7], size: 1 });
      this.addFlash(crate.x, crate.y, 70, P.gold, 0.5);
      this.addFloater(crate.x, crate.y - 14, 'VAULT OPENED', P.gold, 1.2);

      const V = D.VAULT;
      const free = V.guns.filter((id) => !this.hasGun(id));
      const wid = free.length ? free[Math.floor(Math.random() * free.length)] : V.fallbackGun;
      if (this.hasGun(wid)) this.spawnWeaponParts(crate, 0.3);
      else {
        const def = WEAPONS[wid];
        r.weaponPickups.push({ x: crate.x, y: crate.y, id: wid, def, color: def.rarityColor, spawnT: 0.3 });
      }
      V.loot.forEach((name, i) => {
        this.spawnLootPickup(crate.x, crate.y, D.ITEMS[3].find((it) => it.name === name), 0.28 + i * 0.045);
      });
      V.throwables.forEach((name, i) => this.spawnLootPickup(crate.x, crate.y, D.THROWABLES[name], 0.5 + i * 0.045));
      this.spawnAmmoPickup(crate.x, crate.y, 0.66);
    },

    /** What a gun turns into when you already have that one. */
    spawnWeaponParts(crate, delay) {
      this.spawnLootPickup(crate.x, crate.y, {
        name: 'WEAPON PARTS', min: 65 + (crate.tier - 2) * 35, max: 95 + (crate.tier - 2) * 55, color: P.gold,
      }, delay);
    },

    openCrate(crate) {
      if (crate.opened) return;
      if (crate.kind === 'vault') { this.openVault(crate); return; }
      crate.opened = true;
      crate.bump = 0.25;
      const r = this.raid, p = r.player;
      this.audio.sfx('open');
      r.cam.shake = Math.min(3, r.cam.shake + 0.5);
      this.burst(crate.x, crate.y - 2, 7, [P.gold, '#ffffff', crate.kind === 'weapon' ? P.teal : P.amber], {
        speed: [25, 70], life: [0.22, 0.5], size: 1,
      });
      this.addFlash(crate.x, crate.y, 44, crate.kind === 'weapon' ? P.teal : P.gold, 0.35);
      this.addFloater(crate.x, crate.y - 12, crate.kind === 'weapon' ? 'WEAPON CASE' : 'CRATE OPENED', crate.kind === 'weapon' ? P.teal : P.dim, 0.8);

      if (crate.kind === 'weapon') {
        const wid = this.rollWeapon(crate.tier);
        const def = WEAPONS[wid];
        if (this.hasGun(wid)) {
          this.spawnWeaponParts(crate, 0.3);
        } else {
          r.weaponPickups.push({ x: crate.x, y: crate.y, id: wid, def, color: def.rarityColor, spawnT: 0.3 });
        }
        this.spawnLootPickup(crate.x, crate.y, this.rollItem(crate.tier), 0.34);
        if (Math.random() < 0.65) this.spawnAmmoPickup(crate.x, crate.y, 0.38);
      } else {
        const tier = crate.tier;
        const count = tier === 1 ? (Math.random() < 0.45 ? 2 : 1) : (tier === 2 ? 2 : (Math.random() < 0.45 ? 3 : 2));
        for (let i = 0; i < count; i++) {
          this.spawnLootPickup(crate.x, crate.y, this.rollItem(tier), 0.28 + i * 0.045);
        }
        const ammoChance = tier === 1 ? 0.34 : (tier === 2 ? 0.4 : 0.5);
        if (Math.random() < ammoChance) this.spawnAmmoPickup(crate.x, crate.y, 0.32);
        const medChance = tier === 1 ? 0.22 : (tier === 2 ? 0.25 : 0.32);
        if (p.meds < p.maxMeds && Math.random() < medChance) this.spawnMedPickup(crate.x, crate.y, 0.36);
      }
    },

    takeWeapon(wp) {
      const r = this.raid, p = r.player, def = wp.def;
      let slot = -1;
      for (let i = 0; i < 2; i++) if (!p.weapons[i]) { slot = i; break; }
      let swapped = null;
      if (slot < 0) { slot = p.slot; swapped = p.weapons[slot]; }
      p.weapons[slot] = this.raidWeapon(wp.id, wp.mag, wp.reserve == null
        ? Math.min(def.reserveMax, Math.round(def.reserve * 0.75)) : wp.reserve);
      p.slot = slot;
      p.reloading = false;
      p.reloadTimer = 0;
      p.bloom = 0;
      p.muzzleFlash = 0;
      p.fireCooldown = Math.max(p.fireCooldown, 0.22);
      p.weaponId = wp.id;
      r.weaponPickups = r.weaponPickups.filter((w) => w !== wp);
      if (swapped) {
        // Leave the old weapon where the new one was, with its ammo, so the swap can be undone.
        const old = WEAPONS[swapped.id];
        r.weaponPickups.push({
          x: wp.x, y: wp.y, id: swapped.id, def: old, color: old.rarityColor, mag: swapped.mag, reserve: swapped.reserve,
        });
      }
      this.audio.sfx('weapon');
      this.addToast(swapped ? 'WEAPON SWAPPED' : 'WEAPON ACQUIRED', def.name, def.rarityColor, 2.4);
      this.addFloater(p.x, p.y - 12, def.name, def.rarityColor, 1.1);
      this.burst(p.x, p.y, 10, [def.rarityColor, '#ffffff'], { speed: [20, 70], life: [0.25, 0.55], size: 1 });
    },

    /* ---------------- elevator ---------------- */

    startElevator() {
      const r = this.raid, p = r.player, el = r.elevator;
      if (el.state !== 'idle') return;
      el.state = 'incoming';
      el.timer = D.ELEVATOR_TIME;
      el.ticks = Math.ceil(el.timer);
      el.waveTimer = 0.35;
      el.waveCount = 0;
      el.extractTimer = 0;
      this.audio.sfx('call');
      this.audio.setMusic('elevator');
      this.audio.setIntensity(2);
      r.cam.shake = Math.max(r.cam.shake, 2.2);
      this.addToast('ELEVATOR CALLED', 'HOLD OUT FOR ' + D.ELEVATOR_TIME + 'S', P.amber, 3.4);
      this.burst(r.map.pad.x * T, r.map.pad.y * T, 16, [P.amber, P.gold, '#ffffff'], { speed: [20, 85], life: [0.3, 0.7], size: 1 });
      for (const e of r.enemies) {
        if (e.alive && Math.hypot(e.x - p.x, e.y - p.y) < 290) this.alertEnemy(e);
      }
    },

    spawnWave(initial) {
      const r = this.raid, p = r.player, el = r.elevator;
      const max = D.WAVES.maxAlive;
      let waveActive = 0, sentinels = 0;
      for (const e of r.enemies) {
        if (!e.alive || !e.wave) continue;
        waveActive++;
        if (e.type === 'sentinel') sentinels++;
      }
      if (waveActive >= max) return;
      const count = initial ? D.WAVES.first : 1;
      const pool = r.map.waveSpawns.map((s) => ({ x: s.x * T + T / 2, y: s.y * T + T / 2 }));
      let spawned = 0;
      for (let i = 0; i < count && waveActive + spawned < max; i++) {
        if (!pool.length) break;
        const far = pool.filter((c) => Math.hypot(c.x - p.x, c.y - p.y) > 95);
        const use = far.length ? far : pool;
        const pick = use[(Math.random() * use.length) | 0];
        pool.splice(pool.indexOf(pick), 1);
        const roll = Math.random();
        let type = roll < 0.5 ? 'scrapper' : (roll < 0.83 ? 'wasp' : 'sentinel');
        if (initial && i === 0) type = 'scrapper';
        if (type === 'sentinel' && sentinels >= D.WAVES.maxSentinels) type = 'wasp';
        // Sentinels are too wide for tight tiles: fall back to a scrapper if the slot is cramped.
        if (type === 'sentinel' && this.world.circleSolid(pick.x, pick.y, D.ENEMY_DEFS.sentinel.radius)) type = 'scrapper';
        const e = this.makeEnemy(type, pick.x, pick.y, { homeX: pick.x, homeY: pick.y, alerted: true, wave: true });
        e.spawnT = 0.4;
        e.cd = 0.55 + Math.random() * 0.7;
        r.enemies.push(e);
        if (type === 'sentinel') sentinels++;
        spawned++;
        this.burst(pick.x, pick.y, 8, [P.red, P.amber, '#ffffff'], { speed: [10, 50], life: [0.25, 0.55], size: 1 });
        if (spawned === 1) this.sfxAt('alert', pick.x, pick.y);
      }
      el.waveCount++;
    },

    updateElevator(dt) {
      const r = this.raid, p = r.player, el = r.elevator;
      if (el.state === 'idle') return;
      if (el.state === 'incoming') {
        el.timer -= dt;
        el.waveTimer -= dt;
        if (el.waveTimer <= 0) {
          this.spawnWave(el.waveCount === 0);
          el.waveTimer = D.WAVES.every;
        }
        const sec = Math.max(0, Math.ceil(el.timer));
        if (sec !== el.ticks) {
          el.ticks = sec;
          if (sec > 0 && sec <= 5) this.audio.sfx('countdown');
        }
        if (el.timer <= 0) {
          el.timer = 0;
          el.state = 'ready';
          el.extractTimer = 0;
          this.audio.sfx('arrive');
          this.audio.setIntensity(1);
          this.addToast('ELEVATOR READY', 'GET ON THE PAD', P.green, 3.6);
          r.cam.shake = Math.max(r.cam.shake, 2);
          this.burst(r.map.pad.x * T, r.map.pad.y * T, 22, [P.green, P.gold, '#ffffff', P.teal], { speed: [20, 95], life: [0.35, 0.8], size: 1 });
        }
      } else if (el.state === 'ready') {
        if (this.onPad(p)) {
          el.extractTimer += dt;
          if (el.extractTimer >= 0.85) this.startExtraction();
        } else {
          el.extractTimer = 0;
        }
      }
    },

    startExtraction() {
      const r = this.raid, p = r.player;
      if (r.extracted) return;
      r.extracted = true;
      r.extractedTimer = 0;
      // Made it out: a reload during the ride up only costs what was used or left behind.
      if (!r.demo) {
        this.save.pending = {
          guns: r.brought.filter((id) => !p.weapons.some((w) => w && w.id === id)),
          gear: Object.values(r.gear).filter((g) => g && g.count < g.packed).map((g) => ({ name: g.name, count: g.packed - g.count })),
        };
        this.writeSave();
      }
      r.whiteFlash = 0.9;
      r.cam.shake = 3;
      this.audio.sfx('extract');
      this.audio.setMusic(null);
      this.mouse.down = false;
      this.burst(p.x, p.y, 34, [P.green, P.gold, '#ffffff', P.teal], {
        speed: [20, 140], life: [0.3, 0.95], size: 1, gravity: 20,
      });
    },

    /* ---------------- pickups ---------------- */

    updatePickups(dt) {
      const r = this.raid, p = r.player;
      if (r.dead || r.extracted) return;
      for (let i = r.pickups.length - 1; i >= 0; i--) {
        const pk = r.pickups[i];
        pk.age += dt;
        if (pk.age < pk.delay) {
          const res = this.world.moveCircle(pk, pk.vx * dt, pk.vy * dt, 2.3);
          if (res.hitX) pk.vx *= -0.35;
          if (res.hitY) pk.vy *= -0.35;
          const f = Math.pow(0.05, dt);
          pk.vx *= f; pk.vy *= f;
          continue;
        }
        const canCollect = pk.type === 'med' ? p.meds < p.maxMeds : (pk.type !== 'ammo' || this.needsAmmo());
        if (!canCollect) continue;
        const dx = p.x - pk.x, dy = p.y - pk.y;
        const d = Math.hypot(dx, dy) || 0.001;
        if (d < 46 && this.world.lineOfSight(pk.x, pk.y, p.x, p.y)) {
          if (d < 9) {
            this.collectPickup(pk);
            r.pickups.splice(i, 1);
            continue;
          }
          const ms = 145 + (46 - d) * 4.2;
          pk.x += (dx / d) * ms * dt;
          pk.y += (dy / d) * ms * dt;
        }
      }
    },

    collectPickup(pk) {
      const r = this.raid, p = r.player;
      if (pk.type === 'loot') {
        r.haul += pk.value;
        r.loot.push({ name: pk.name, value: pk.value, color: pk.color });
        this.addFloater(pk.x, pk.y - 7, '+' + pk.value + ' ' + pk.name, pk.color, 1.0);
        this.burst(pk.x, pk.y, 4, [pk.color, '#ffffff'], { speed: [10, 40], life: [0.15, 0.35], size: 1 });
        if (r.pickupSfxCd <= 0) { this.audio.sfx('pickup'); r.pickupSfxCd = 0.07; }
      } else if (pk.type === 'ammo') {
        const added = this.addAmmo();
        this.addFloater(p.x, p.y - 10, '+' + added + ' AMMO', P.gold, 0.85);
        this.burst(pk.x, pk.y, 4, [P.gold, '#ffffff'], { speed: [10, 40], life: [0.15, 0.35], size: 1 });
        if (r.pickupSfxCd <= 0) { this.audio.sfx('pickup'); r.pickupSfxCd = 0.07; }
      } else if (pk.type === 'med') {
        if (p.meds < p.maxMeds) {
          p.meds++;
          this.addFloater(p.x, p.y - 10, '+1 MED-GEL', P.green, 0.9);
          this.burst(pk.x, pk.y, 5, [P.green, '#ffffff', P.red], { speed: [10, 40], life: [0.15, 0.35], size: 1 });
          if (r.pickupSfxCd <= 0) { this.audio.sfx('pickup'); r.pickupSfxCd = 0.07; }
        }
      }
    },

    needsAmmo() {
      return this.raid.player.weapons.some((w) => w && w.reserve < WEAPONS[w.id].reserveMax);
    },

    addAmmo() {
      const p = this.raid.player;
      let added = 0;
      for (let n = 0; n < 2; n++) {
        const w = p.weapons[(p.slot + n) % 2];
        if (!w) continue;
        const def = WEAPONS[w.id];
        const amt = Math.max(8, Math.round(def.mag * 1.5)) * D.START_AMMO_MULT;
        const add = Math.min(amt, def.reserveMax - w.reserve);
        if (add > 0) { w.reserve += add; added += add; }
      }
      return added;
    },

    updateZones() {
      const r = this.raid, p = r.player;
      const z = this.zoneAt(p.x, p.y, r.map);
      const id = z ? z.id : null;
      if (z && id !== r.zoneId) {
        r.zoneToast = { text: z.name, sub: z.sub, t: 0, dur: 3.0 };
        this.audio.sfx('beep');
      }
      r.zoneId = id;
    },
  });
})();
