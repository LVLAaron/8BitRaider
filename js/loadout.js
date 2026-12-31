/* 8-Bit Raider — owned weapons and the loadout screen (what you carry into the next raid) */
(function () {
  'use strict';

  const D = window.GameData;
  const P = D.PAL;
  const VW = D.VIEW_W, VH = D.VIEW_H;
  const F = window.Font;
  const A = window.Art;
  const W = D.WEAPONS;
  const IDS = D.WEAPON_IDS;
  const U = window.RenderUtil;
  const rect = U.rect, frameRect = U.frameRect, clamp = U.clamp, fmt = U.fmt;

  const FREE = D.FREE_WEAPON; // always available, never lost, never stored

  Object.assign(window.Game.prototype, {

    /* ---------------- ownership ---------------- */

    ownsWeapon(id) {
      return id === FREE || (this.save.weapons[id] || 0) > 0;
    },

    /** Drop anything no longer owned from the loadout; never leave the player unarmed. */
    fixLoadout() {
      const lo = this.save.loadout;
      for (let i = 0; i < 2; i++) if (lo[i] && !this.ownsWeapon(lo[i])) lo[i] = null;
      if (!lo[0] && !lo[1]) lo[0] = FREE;
    },

    /** Weapons for a new raid, fully loaded, one entry (or null) per slot. */
    buildRaidWeapons() {
      this.fixLoadout();
      return this.save.loadout.map((id) => (id ? this.raidWeapon(id) : null));
    },

    /**
     * A weapon object for a raid, with the mastery tier for its gun folded in. dmgMul and
     * reloadMul are read by the shooting code; magMax is the upgraded magazine size.
     */
    raidWeapon(id, mag, reserve) {
      const def = W[id], m = D.MASTERY[id], lv = this.masteryLevel(id);
      const magMax = def.mag + (m ? (m.mag || 0) * lv : 0);
      return {
        id,
        magMax,
        mag: mag == null ? magMax : mag,
        reserve: reserve == null ? def.reserve : reserve,
        dmgMul: 1 + (m ? (m.dmg || 0) * lv : 0),
        reloadMul: 1 + (m ? (m.reload || 0) * lv : 0),
      };
    },

    /* ---------------- mastery ---------------- */

    /** Mastery tier bought for a gun, 0 when none. */
    masteryLevel(id) {
      const lv = this.save.mastery ? Math.floor(this.save.mastery[id] || 0) : 0;
      return Number.isFinite(lv) ? clamp(lv, 0, D.MASTERY_MAX) : 0;
    },

    /** Base gun stats with the mastery tier applied, for the loadout screen. */
    weaponStats(id) {
      const def = W[id], m = D.MASTERY[id], lv = this.masteryLevel(id);
      const dmg = def.dmg * (1 + (m ? (m.dmg || 0) * lv : 0));
      const reload = def.reload * (1 + (m ? (m.reload || 0) * lv : 0));
      return {
        level: lv,
        dmg: Math.round(dmg * 10) / 10,
        mag: def.mag + (m ? (m.mag || 0) * lv : 0),
        reload: Math.round(reload * 100) / 100,
      };
    },

    /** Salvage price of the next mastery tier, or null when the gun is maxed or unknown. */
    masteryCost(id) {
      const m = D.MASTERY[id], lv = this.masteryLevel(id);
      return (m && lv < D.MASTERY_MAX) ? m.costs[lv] : null;
    },

    /** Buy the next tier for the selected gun. Only the gun slots have mastery. */
    buyMastery() {
      if (this.gearSlot()) return;
      const id = IDS[this.gunIndex];
      const name = W[id].short;
      if (!this.ownsWeapon(id)) { this.loadoutDeny('EXTRACT WITH THIS WEAPON TO UNLOCK IT'); return; }
      const cost = this.masteryCost(id);
      if (cost == null) {
        this.overlayMsg = { text: name + ' IS ALREADY MASTERED', color: P.faint, t: 1.8 };
        this.audio.sfx('deny');
        return;
      }
      if (this.save.salvage < cost) { this.loadoutDeny('NOT ENOUGH SALVAGE'); return; }
      const lv = this.masteryLevel(id);
      this.save.salvage -= cost;
      this.save.mastery[id] = lv + 1;
      this.writeSave();
      this.audio.sfx('buy');
      this.overlayMsg = { text: name + ' MASTERY LV ' + (lv + 1), color: P.green, t: 2.2 };
    },

    /**
     * Settle weapons when a raid ends. Everything brought in leaves storage, then whatever is
     * still being carried comes back if the player extracted. The caller writes the save.
     * Returns how many weapons were brought home.
     */
    settleWeapons(extracted) {
      const r = this.raid, owned = this.save.weapons;
      for (const id of r.brought) owned[id] = Math.max(0, (owned[id] || 0) - 1);
      let kept = 0;
      if (extracted) {
        for (const w of r.player.weapons) {
          if (!w || w.id === FREE) continue;
          owned[w.id] = (owned[w.id] || 0) + 1;
          kept++;
        }
      }
      this.fixLoadout();
      return kept;
    },

    /** Apply the loss from a raid that never ended (page closed or reloaded). */
    forfeitPending() {
      const lost = this.save.pending;
      if (!lost) return;
      const owned = this.save.weapons;
      for (const id of lost.guns) owned[id] = Math.max(0, (owned[id] || 0) - 1);
      for (const g of lost.gear) this.takeFromStash(g.name, g.count);
      this.save.pending = null;
      this.fixLoadout();
    },

    /* ---------------- gear: throwable and key, taken from the stash ---------------- */

    /** How many of a stash item are packed in the loadout (and so held back from selling). */
    packedCount(name) {
      const have = this.save.stash[name];
      const g = D.GEAR_SLOTS.find((slot) => this.save.gear[slot.id] === name);
      return have && g ? Math.min(g.carry, have.count) : 0;
    },

    /** Gear for a new raid, one { name, color, count } (or null) per slot. */
    buildRaidGear() {
      const out = {};
      for (const g of D.GEAR_SLOTS) {
        const it = g.items.find((x) => x.name === this.save.gear[g.id]);
        const count = it ? this.packedCount(it.name) : 0;
        out[g.id] = count ? { name: it.name, color: it.color, count, packed: count } : null;
      }
      return out;
    },

    /** Take used gear out of the stash, or all of it if the raid was lost. The caller writes the save. */
    settleGear(extracted) {
      for (const g of D.GEAR_SLOTS) {
        const it = this.raid.gear[g.id];
        if (it) this.takeFromStash(it.name, it.packed - (extracted ? it.count : 0));
      }
    },

    /** Is anything brought into this raid still at risk? */
    hasRaidGear() {
      const r = this.raid;
      return r.brought.length > 0 || D.GEAR_SLOTS.some((g) => r.gear[g.id] && r.gear[g.id].count > 0);
    },

    /* ---------------- loadout screen ---------------- */

    /* Slots 0 and 1 are guns; the rest follow D.GEAR_SLOTS. */
    openLoadout() {
      this.overlay = 'loadout';
      this.overlayMsg = null;
      this.fixLoadout();
      this.loadoutSlot = 0;
      this.gunIndex = this.packedIndex();
    },

    gearSlot() { return D.GEAR_SLOTS[this.loadoutSlot - 2] || null; },

    loadoutOptions() {
      const g = this.gearSlot();
      return g ? g.items : IDS;
    },

    /** Row of whatever is in the open slot, or the first row. */
    packedIndex() {
      const g = this.gearSlot(), lo = this.save.loadout;
      const i = g ? g.items.findIndex((it) => it.name === this.save.gear[g.id]) : IDS.indexOf(lo[this.loadoutSlot]);
      return Math.max(0, i);
    },

    isPacked(i) {
      const g = this.gearSlot(), o = this.loadoutOptions()[i];
      if (!o) return false;
      return g ? this.save.gear[g.id] === o.name && this.packedCount(o.name) > 0 : this.save.loadout[this.loadoutSlot] === o;
    },

    loadoutKey(code) {
      const digit = /^(?:Digit|Numpad)([1-4])$/.exec(code);
      if (code === 'Escape' || code === 'KeyL') this.closeOverlay();
      else if (code === 'KeyI' || code === 'Tab') { this.audio.sfx('ui_select'); this.openStash(); }
      else if (digit) this.selectSlot(+digit[1] - 1);
      else if (code === 'ArrowLeft' || code === 'KeyA') this.selectSlot(this.loadoutSlot - 1);
      else if (code === 'ArrowRight' || code === 'KeyD') this.selectSlot(this.loadoutSlot + 1);
      else if (code === 'ArrowUp' || code === 'KeyW') this.selectGun(this.gunIndex - 1);
      else if (code === 'ArrowDown' || code === 'KeyS') this.selectGun(this.gunIndex + 1);
      else if (code === 'KeyE' || code === 'Enter') this.togglePacked();
      else if (code === 'KeyU') this.buyMastery();
    },

    selectSlot(i) {
      if (i === this.loadoutSlot || i < 0 || i >= 2 + D.GEAR_SLOTS.length) return;
      this.loadoutSlot = i;
      this.gunIndex = this.packedIndex();
      this.overlayMsg = null;
      this.audio.sfx('ui_move');
    },

    selectGun(i) {
      if (i === this.gunIndex || i < 0 || i >= this.loadoutOptions().length) return;
      this.gunIndex = i;
      this.audio.sfx('ui_move');
    },

    /** Put the selected row in the open slot, or empty the slot if it is already there. */
    togglePacked() {
      if (!this.loadoutOptions().length) { this.audio.sfx('deny'); return; }
      if (this.gearSlot()) this.equipGear();
      else this.equipWeapon(this.loadoutSlot);
    },

    /** Clicking a row packs it; clicking one that is already packed never empties the slot. */
    clickOption(i) {
      this.selectGun(i);
      if (!this.isPacked(i)) this.togglePacked();
    },

    loadoutDeny(text) {
      this.overlayMsg = { text, color: P.red, t: 1.8 };
      this.audio.sfx('deny');
    },

    equipGear() {
      const g = this.gearSlot(), it = g.items[this.gunIndex], gear = this.save.gear;
      if (!this.save.stash[it.name]) { this.loadoutDeny('NONE IN YOUR STASH'); return; }
      const packed = this.isPacked(this.gunIndex);
      gear[g.id] = packed ? null : it.name;
      this.overlayMsg = packed
        ? { text: g.label + ' SLOT EMPTIED', color: P.dim, t: 1.8 }
        : { text: it.name + ' PACKED', color: P.green, t: 1.8 };
      this.writeSave();
      this.audio.sfx('weapon');
    },

    equipWeapon(slot) {
      const id = IDS[this.gunIndex], lo = this.save.loadout, other = 1 - slot;
      if (!this.ownsWeapon(id)) { this.loadoutDeny('EXTRACT WITH THIS WEAPON TO UNLOCK IT'); return; }
      if (lo[slot] === id) {
        if (!lo[other]) { this.loadoutDeny('YOU NEED AT LEAST ONE WEAPON'); return; }
        lo[slot] = null;
        this.overlayMsg = { text: 'GUN SLOT ' + (slot + 1) + ' EMPTIED', color: P.dim, t: 1.8 };
      } else {
        if (lo[other] === id) lo[other] = lo[slot]; // already in the other slot: swap them
        lo[slot] = id;
        this.overlayMsg = { text: W[id].name + ' IN SLOT ' + (slot + 1), color: P.green, t: 1.8 };
      }
      this.writeSave();
      this.audio.sfx('weapon');
    },

    /* ---------------- drawing ---------------- */

    drawLoadout(ctx) {
      rect(ctx, 0, 0, VW, VH, 'rgba(4,6,13,0.8)');
      A.panel(ctx, 18, 8, 284, 164, { fill: '#101624', edge: P.edge });
      F.draw(ctx, 'LOADOUT', 28, 16, { scale: 2, color: P.gold, shadow: 1, outline: true, outlineColor: '#060912' });
      F.draw(ctx, 'PICK A SLOT [1-4]', 292, 14, { align: 'right', color: P.bone, shadow: 1 });
      F.draw(ctx, 'LOST IF YOU DIE OR ABANDON', 292, 24, { align: 'right', color: P.dim });
      rect(ctx, 28, 34, 264, 1, P.edge);
      rect(ctx, 28, 35, 264, 1, '#070a12');
      for (let i = 0; i < 2 + D.GEAR_SLOTS.length; i++) this.drawLoadoutSlot(ctx, i);

      const opts = this.loadoutOptions();
      for (let i = 0; i < opts.length; i++) this.drawLoadoutRow(ctx, i, opts[i]);
      if (!this.gearSlot()) this.drawMasteryStrip(ctx);

      const m = this.overlayMsg, sel = opts[this.gunIndex];
      const info = !sel ? '' : (this.gearSlot() ? sel.desc : W[sel].desc);
      F.draw(ctx, m ? m.text : info, 160, this.gearSlot() ? 139 : 143, { align: 'center', color: m ? m.color : P.dim, shadow: 1 });

      const have = !!sel && (this.gearSlot() ? !!this.save.stash[sel.name] : this.ownsWeapon(sel));
      this.itemScreenButton(ctx, 'loEquip', 28, 84, this.isPacked(this.gunIndex) ? 'EMPTY [E]' : 'EQUIP [E]', P.gold, () => this.togglePacked(), !have);
      this.itemScreenButton(ctx, 'loStash', 118, 84, 'STASH [I]', P.teal, () => this.loadoutKey('KeyI'));
      this.itemScreenButton(ctx, 'loBack', 208, 84, 'BACK', P.green, () => this.closeOverlay());
    },

    /** One of the four slot tiles across the top. */
    drawLoadoutSlot(ctx, i) {
      const x = 28 + i * 67, y = 39, w = 63, h = 26, sel = i === this.loadoutSlot;
      const g = D.GEAR_SLOTS[i - 2], gun = g ? null : this.save.loadout[i];
      const it = g ? g.items.find((o) => o.name === this.save.gear[g.id] && this.packedCount(o.name)) : null;
      const b = this.addButton('loTile' + i, x, y, w, h, () => this.selectSlot(i));
      rect(ctx, x, y, w, h, sel ? '#2a241d' : (b.hover ? '#1f2b42' : '#151d2e'));
      frameRect(ctx, x, y, w, h, sel ? P.amber : (b.hover ? P.edgeHi : '#2c3a55'));
      F.draw(ctx, (i + 1) + ' ' + (g ? g.label : 'GUN'), x + 4, y + 4, { color: sel ? P.gold : P.dim });
      let name = 'EMPTY', color = P.faint;
      if (gun) {
        name = W[gun].short; color = W[gun].rarityColor;
        A.drawWeaponIcon(ctx, x + 50, y + 8, gun, color);
      } else if (it) {
        name = it.short; color = it.color;
        this.drawSmallItem(ctx, x + 49, y + 3, it);
        if (g.carry > 1) F.draw(ctx, 'X' + this.packedCount(it.name), x + w - 3, y + 15, { align: 'right', color: P.bone });
      }
      F.draw(ctx, name, x + 4, y + 15, { color, shadow: 1 });
    },

    /** Mastery for the selected gun: pips, reload time and the price of the next tier. */
    drawMasteryStrip(ctx) {
      const selId = IDS[this.gunIndex], selDef = W[selId], selHave = this.ownsWeapon(selId);
      const selSt = this.weaponStats(selId), cost = this.masteryCost(selId);
      const maxed = cost == null, afford = !maxed && this.save.salvage >= cost;
      const sy = 126, sb = this.addButton('loMastery', 28, sy, 264, 14, () => this.buyMastery(), !selHave || maxed);
      rect(ctx, 28, sy, 264, 14, sb.hover ? '#1f2b42' : '#151d2e');
      frameRect(ctx, 28, sy, 264, 14, sb.hover ? P.amber : '#2c3a55');
      rect(ctx, 30, sy + 2, 2, 10, selHave ? selDef.rarityColor : P.edge);
      F.draw(ctx, 'MASTERY', 37, sy + 4, { color: P.dim });
      for (let k = 0; k < D.MASTERY_MAX; k++) {
        const px = 85 + k * 7, py = sy + 5;
        rect(ctx, px, py, 5, 5, '#05070d');
        rect(ctx, px + 1, py + 1, 3, 3, k < selSt.level ? (selHave ? selDef.rarityColor : P.faint) : '#222c40');
      }
      F.draw(ctx, 'RLD ' + selSt.reload, 128, sy + 4, { color: selHave ? P.dim : P.faint });
      if (!selHave) F.draw(ctx, 'LOCKED', 288, sy + 4, { align: 'right', color: P.faint });
      else if (maxed) F.draw(ctx, 'MASTERED', 288, sy + 4, { align: 'right', color: P.green, shadow: 1 });
      else F.draw(ctx, 'NEXT ' + fmt(cost) + ' [U]', 288, sy + 4, { align: 'right', color: afford ? P.gold : P.red, shadow: 1 });
    },

    drawLoadoutRow(ctx, i, o) {
      // Gun rows are a little shorter, to leave room for the mastery strip under them.
      const g = this.gearSlot(), h = g ? 15 : 13, y = 69 + i * (h + 1), ty = y + (h >> 1) - 3, sel = i === this.gunIndex, packed = this.isPacked(i);
      const stack = g ? this.save.stash[o.name] : null;
      const have = g ? !!stack : this.ownsWeapon(o);
      const def = g ? o : W[o], color = have ? (g ? o.color : def.rarityColor) : P.faint;
      const b = this.addButton('loRow' + i, 28, y, 264, h, () => this.clickOption(i));
      rect(ctx, 28, y, 264, h, sel ? '#2a241d' : (b.hover ? '#1f2b42' : '#151d2e'));
      frameRect(ctx, 28, y, 264, h, sel ? P.amber : (b.hover ? P.edgeHi : '#2c3a55'));
      rect(ctx, 30, y + 2, 2, h - 4, packed ? P.green : (have ? color : P.edge));
      if (g) this.drawSmallItem(ctx, 40, y + 2, { name: o.name, color: have ? o.color : '#3a465c' });
      else A.drawWeaponIcon(ctx, 45, y + (h >> 1), o, have ? color : '#3a465c');
      F.draw(ctx, def.name, 60, ty, { color, shadow: 1 });
      if (!g) {
        const st = this.weaponStats(o); // mastery included
        F.draw(ctx, 'DMG ' + st.dmg + (def.pellets > 1 ? 'X' + def.pellets : '') + ' MAG ' + st.mag, 146, ty, {
          color: have ? P.dim : P.faint,
        });
      }
      const other = g ? -1 : this.save.loadout.indexOf(o);
      let tag = 'NONE';
      if (packed) tag = 'PACKED';
      else if (other >= 0) tag = 'SLOT ' + (other + 1);
      else if (have) tag = g ? 'X' + stack.count : (o === FREE ? 'FREE' : 'X' + this.save.weapons[o]);
      F.draw(ctx, tag, 288, ty, { align: 'right', color: packed ? P.green : (have ? P.bone : P.faint), shadow: 1 });
    },

    drawSmallItem(ctx, x, y, it) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(0.5, 0.5);
      A.drawItemIcon(ctx, 0, 0, it.name, it.color);
      ctx.restore();
    },
  });
})();
