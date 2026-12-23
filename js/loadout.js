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

    buyMastery() {
      const id = IDS[this.gunIndex];
      const name = W[id].short;
      const deny = (text) => {
        this.overlayMsg = { text, color: P.red, t: 1.8 };
        this.audio.sfx('deny');
      };
      if (!this.ownsWeapon(id)) { deny('EXTRACT WITH THIS WEAPON TO UNLOCK IT'); return; }
      const cost = this.masteryCost(id);
      if (cost == null) {
        this.overlayMsg = { text: name + ' IS ALREADY MASTERED', color: P.faint, t: 1.8 };
        this.audio.sfx('deny');
        return;
      }
      if (this.save.salvage < cost) { deny('NOT ENOUGH SALVAGE'); return; }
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

    /* ---------------- loadout screen ---------------- */

    openLoadout() {
      this.overlay = 'loadout';
      this.overlayMsg = null;
      this.gunIndex = 0;
    },

    loadoutKey(code) {
      if (code === 'Escape' || code === 'KeyL') this.closeOverlay();
      else if (code === 'KeyI' || code === 'Tab') { this.audio.sfx('ui_select'); this.openStash(); }
      else if (code === 'KeyU') this.buyMastery();
      else if (code === 'Digit1' || code === 'Numpad1') this.equipWeapon(0);
      else if (code === 'Digit2' || code === 'Numpad2') this.equipWeapon(1);
      else if (code === 'ArrowUp' || code === 'KeyW') this.selectGun(this.gunIndex - 1);
      else if (code === 'ArrowDown' || code === 'KeyS') this.selectGun(this.gunIndex + 1);
    },

    selectGun(i) {
      if (i === this.gunIndex || i < 0 || i >= IDS.length) return;
      this.gunIndex = i;
      this.audio.sfx('ui_move');
    },

    /** Put the selected weapon in a slot. Picking the slot it is already in empties that slot. */
    equipWeapon(slot) {
      const id = IDS[this.gunIndex], lo = this.save.loadout, other = 1 - slot;
      const deny = (text) => {
        this.overlayMsg = { text, color: P.red, t: 1.8 };
        this.audio.sfx('deny');
      };
      if (!this.ownsWeapon(id)) { deny('EXTRACT WITH THIS WEAPON TO UNLOCK IT'); return; }
      if (lo[slot] === id) {
        if (!lo[other]) { deny('YOU NEED AT LEAST ONE WEAPON'); return; }
        lo[slot] = null;
        this.overlayMsg = { text: 'SLOT ' + (slot + 1) + ' EMPTIED', color: P.dim, t: 1.8 };
      } else {
        if (lo[other] === id) lo[other] = lo[slot]; // already in the other slot: swap them
        lo[slot] = id;
        this.overlayMsg = { text: W[id].name + ' IN SLOT ' + (slot + 1), color: P.green, t: 1.8 };
      }
      this.writeSave();
      this.audio.sfx('weapon');
    },

    drawLoadout(ctx) {
      rect(ctx, 0, 0, VW, VH, 'rgba(4,6,13,0.8)');
      A.panel(ctx, 18, 8, 284, 164, { fill: '#101624', edge: P.edge });
      F.draw(ctx, 'LOADOUT', 28, 16, { scale: 2, color: P.gold, shadow: 1, outline: true, outlineColor: '#060912' });
      const lo = this.save.loadout;
      for (let i = 0; i < 2; i++) {
        F.draw(ctx, 'SLOT ' + (i + 1) + ': ' + (lo[i] ? W[lo[i]].short : 'EMPTY'), 196, 14 + i * 10, {
          color: lo[i] ? P.teal : P.faint, shadow: 1,
        });
      }
      rect(ctx, 28, 34, 264, 1, P.edge);
      rect(ctx, 28, 35, 264, 1, '#070a12');

      for (let i = 0; i < IDS.length; i++) {
        const id = IDS[i], def = W[id], y = 37 + i * 22, st = this.weaponStats(id);
        const have = this.ownsWeapon(id), sel = i === this.gunIndex, slot = lo.indexOf(id);
        const b = this.addButton('gun' + i, 28, y, 264, 21, () => this.selectGun(i));
        rect(ctx, 28, y, 264, 21, sel ? '#2a241d' : (b.hover ? '#1f2b42' : '#151d2e'));
        frameRect(ctx, 28, y, 264, 21, sel ? P.amber : (b.hover ? P.edgeHi : '#2c3a55'));
        rect(ctx, 30, y + 2, 2, 17, have ? def.rarityColor : P.edge);
        A.drawWeaponIcon(ctx, 45, y + 10, id, have ? def.rarityColor : '#3a465c');
        F.draw(ctx, def.name, 60, y + 3, { color: have ? def.rarityColor : P.faint, shadow: 1 });
        F.draw(ctx, def.desc, 60, y + 11, { color: have ? P.dim : P.faint });
        // Gun stats with the mastery tier already folded in.
        F.draw(ctx, 'DMG ' + st.dmg + (def.pellets > 1 ? 'X' + def.pellets : '') + ' MAG ' + st.mag, 144, y + 3, {
          color: have ? P.dim : P.faint,
        });
        F.draw(ctx, id === FREE ? 'FREE' : (have ? 'OWNED ' + this.save.weapons[id] : 'NONE'), 288, y + 3, {
          align: 'right', color: have ? P.bone : P.faint,
        });
        if (slot >= 0) F.draw(ctx, 'SLOT ' + (slot + 1), 288, y + 11, { align: 'right', color: P.green, shadow: 1 });
      }

      // Mastery strip for the gun under the cursor: pips, tier, current stats, price of the next tier.
      const selId = IDS[this.gunIndex], selDef = W[selId], selHave = this.ownsWeapon(selId);
      const selSt = this.weaponStats(selId), cost = this.masteryCost(selId);
      const maxed = cost == null, afford = !maxed && this.save.salvage >= cost;
      const sy = 127, sb = this.addButton('loMastery', 28, sy, 264, 15, () => this.buyMastery(), !selHave || maxed);
      rect(ctx, 28, sy, 264, 15, sb.hover ? '#1f2b42' : '#151d2e');
      frameRect(ctx, 28, sy, 264, 15, sb.hover ? P.amber : '#2c3a55');
      rect(ctx, 30, sy + 2, 2, 11, selHave ? selDef.rarityColor : P.edge);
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

      const m = this.overlayMsg;
      F.draw(ctx, m ? m.text : 'GUNS YOU TAKE IN ARE LOST IF YOU DIE', 160, 145, {
        align: 'center', color: m ? m.color : P.dim, shadow: 1,
      });

      const none = !this.ownsWeapon(IDS[this.gunIndex]);
      this.itemScreenButton(ctx, 'loSlot1', 28, 66, 'SLOT [1]', P.gold, () => this.equipWeapon(0), none);
      this.itemScreenButton(ctx, 'loSlot2', 98, 66, 'SLOT [2]', P.gold, () => this.equipWeapon(1), none);
      this.itemScreenButton(ctx, 'loStash', 168, 66, 'ITEMS [I]', P.teal, () => this.loadoutKey('KeyI'));
      this.itemScreenButton(ctx, 'loBack', 238, 54, 'BACK', P.green, () => this.closeOverlay());
    },
  });
})();
