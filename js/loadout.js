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
  const rect = U.rect, frameRect = U.frameRect;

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
      return this.save.loadout.map((id) => (id ? { id, mag: W[id].mag, reserve: W[id].reserve } : null));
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
        const id = IDS[i], def = W[id], y = 39 + i * 24;
        const have = this.ownsWeapon(id), sel = i === this.gunIndex, slot = lo.indexOf(id);
        const b = this.addButton('gun' + i, 28, y, 264, 22, () => this.selectGun(i));
        rect(ctx, 28, y, 264, 22, sel ? '#2a241d' : (b.hover ? '#1f2b42' : '#151d2e'));
        frameRect(ctx, 28, y, 264, 22, sel ? P.amber : (b.hover ? P.edgeHi : '#2c3a55'));
        rect(ctx, 30, y + 2, 2, 18, have ? def.rarityColor : P.edge);
        A.drawWeaponIcon(ctx, 45, y + 11, id, have ? def.rarityColor : '#3a465c');
        F.draw(ctx, def.name, 60, y + 3, { color: have ? def.rarityColor : P.faint, shadow: 1 });
        F.draw(ctx, def.desc, 60, y + 12, { color: have ? P.dim : P.faint });
        F.draw(ctx, 'DMG ' + def.dmg + (def.pellets > 1 ? 'X' + def.pellets : '') + ' MAG ' + def.mag, 144, y + 3, {
          color: have ? P.dim : P.faint,
        });
        F.draw(ctx, id === FREE ? 'FREE' : (have ? 'OWNED ' + this.save.weapons[id] : 'NONE'), 288, y + 3, {
          align: 'right', color: have ? P.bone : P.faint,
        });
        if (slot >= 0) F.draw(ctx, 'SLOT ' + (slot + 1), 288, y + 12, { align: 'right', color: P.green, shadow: 1 });
      }

      const m = this.overlayMsg;
      F.draw(ctx, m ? m.text : 'GUNS YOU TAKE IN ARE LOST IF YOU DIE', 160, 140, {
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
