/* 8-Bit Raider — backpack (current raid's haul) and stash (extracted items, sold for salvage) */
(function () {
  'use strict';

  const D = window.GameData;
  const P = D.PAL;
  const VW = D.VIEW_W, VH = D.VIEW_H;
  const F = window.Font;
  const A = window.Art;
  const U = window.RenderUtil;
  const rect = U.rect, frameRect = U.frameRect, fmt = U.fmt;

  // Twelve slots, enough for the eleven distinct item names the game can currently drop.
  const COLS = 6, MIN_ROWS = 2;
  const CELL_W = 39, CELL_H = 40, GAP_X = 6, GAP_Y = 4;
  const GRID_X = 28, GRID_Y = 40;

  Object.assign(window.Game.prototype, {

    /** Group raid loot by item name, most valuable stack first. */
    getHaulStacks() {
      const stacks = new Map();
      for (const it of this.raid.loot) {
        const s = stacks.get(it.name);
        if (s) { s.count++; s.total += it.value; }
        else stacks.set(it.name, { name: it.name, color: it.color, count: 1, total: it.value });
      }
      return [...stacks.values()].sort((a, b) => b.total - a.total);
    },

    /* The raid only simulates in the 'raid' state, so this freezes it like the pause menu does. */
    openInventory() {
      const r = this.raid;
      if (this.state !== 'raid' || !r || r.dead || r.extracted) return;
      this.state = 'inventory';
      this.invIndex = 0;
      this.mouse.down = false;
      this.mouse.pressed = false;
      this.keys = Object.create(null);
      this.audio.sfx('ui_select');
    },

    closeInventory() {
      if (this.state !== 'inventory') return;
      this.state = 'raid';
      // The click that closed the backpack must not also pull the trigger.
      this.mouse.down = false;
      this.mouse.pressed = false;
      this.audio.sfx('ui_back');
    },

    inventoryKey(code) {
      if (code === 'Tab' || code === 'KeyI' || code === 'Escape') { this.closeInventory(); return; }
      this.moveSelection(code, this.getHaulStacks().length);
    },

    moveSelection(code, count) {
      let next = this.invIndex;
      if (code === 'ArrowLeft' || code === 'KeyA') next -= 1;
      else if (code === 'ArrowRight' || code === 'KeyD') next += 1;
      else if (code === 'ArrowUp' || code === 'KeyW') next -= COLS;
      else if (code === 'ArrowDown' || code === 'KeyS') next += COLS;
      this.selectStack(next, count);
    },

    selectStack(i, count) {
      if (i === this.invIndex || i < 0 || i >= count) return;
      this.invIndex = i;
      this.audio.sfx('ui_move');
    },

    /* ---------------- stash ---------------- */

    /** Move everything in the raid haul into the persistent stash. The caller writes the save. */
    stashHaul() {
      const stash = this.save.stash;
      for (const s of this.getHaulStacks()) {
        const have = stash[s.name];
        if (have) { have.count += s.count; have.total += s.total; }
        else stash[s.name] = { color: s.color, count: s.count, total: s.total };
      }
    },

    /** Remove some of a stack and return the value removed (a stack's items share its value evenly). */
    takeFromStash(name, count) {
      const s = this.save.stash[name];
      if (!s || count <= 0) return 0;
      const n = Math.min(count, s.count);
      const value = n === s.count ? s.total : Math.round((s.total * n) / s.count);
      s.count -= n;
      s.total -= value;
      if (!s.count) {
        delete this.save.stash[name];
        // Unpack it too, so the next one found isn't put at risk without being picked.
        for (const g of D.GEAR_SLOTS) if (this.save.gear[g.id] === name) this.save.gear[g.id] = null;
      }
      return value;
    },

    getStashStacks() {
      const stash = this.save.stash;
      return Object.keys(stash).map((name) => ({ name, ...stash[name] })).sort((a, b) => b.total - a.total);
    },

    getStashValue() {
      return this.getStashStacks().reduce((sum, s) => sum + s.total, 0);
    },

    openStash() {
      this.overlay = 'stash';
      this.overlayMsg = null;
      this.invIndex = 0;
    },

    stashKey(code) {
      if (code === 'Escape' || code === 'KeyI' || code === 'Tab') this.closeOverlay();
      else if (code === 'KeyE' || code === 'Enter') this.sellStacks(this.getStashStacks().slice(this.invIndex, this.invIndex + 1));
      else if (code === 'KeyX') this.sellStacks(this.getStashStacks());
      else if (code === 'KeyL') { this.audio.sfx('ui_select'); this.openLoadout(); }
      else this.moveSelection(code, this.getStashStacks().length);
    },

    sellStacks(stacks) {
      if (!stacks.length) { this.audio.sfx('deny'); return; }
      let gained = 0;
      for (const s of stacks) {
        // Whatever is packed in the loadout stays put.
        gained += this.takeFromStash(s.name, s.count - this.packedCount(s.name));
      }
      if (!gained) {
        this.overlayMsg = { text: 'IN YOUR LOADOUT', color: P.red, t: 1.8 };
        this.audio.sfx('deny');
        return;
      }
      this.save.salvage += gained;
      this.writeSave();
      this.invIndex = Math.max(0, Math.min(this.invIndex, this.getStashStacks().length - 1));
      this.overlayMsg = { text: 'SOLD +' + fmt(gained), color: P.green, t: 1.6 };
      this.audio.sfx('buy');
    },

    /* ---------------- drawing ---------------- */

    drawInventory(ctx) {
      const r = this.raid;
      if (!r) return;
      this.drawItemScreen(ctx, 'BACKPACK', this.getHaulStacks(), 'HAUL ' + fmt(r.haul),
        fmt(r.loot.length) + (r.loot.length === 1 ? ' ITEM' : ' ITEMS'), 'EMPTY. OPEN CRATES AND SCRAP MACHINES.');
      // Gear brought from the stash, listed beside the title.
      D.GEAR_SLOTS.forEach((g, i) => {
        const it = r.gear[g.id];
        if (it && it.count) F.draw(ctx, (g.carry > 1 ? it.count + 'X ' : '') + it.name, 132, 14 + i * 10, { color: it.color, shadow: 1 });
      });
      this.itemScreenButton(ctx, 'invClose', 94, 132, 'CLOSE [TAB]', P.green, () => this.closeInventory());
    },

    drawStash(ctx) {
      const stacks = this.getStashStacks();
      this.drawItemScreen(ctx, 'STASH', stacks, 'SALVAGE ' + fmt(this.save.salvage),
        'STASH VALUE ' + fmt(this.getStashValue()), 'EMPTY. EXTRACT FROM A RAID TO FILL IT.');
      const m = this.overlayMsg;
      if (m) F.draw(ctx, m.text, 98, 14, { color: m.color, shadow: 1 });
      const none = !stacks.length;
      this.itemScreenButton(ctx, 'stashSell', 28, 58, 'SELL [E]', P.gold, () => this.stashKey('KeyE'), none);
      this.itemScreenButton(ctx, 'stashSellAll', 90, 84, 'SELL ALL [X]', P.gold, () => this.stashKey('KeyX'), none);
      this.itemScreenButton(ctx, 'stashGuns', 178, 62, 'GEAR [L]', P.teal, () => this.stashKey('KeyL'));
      this.itemScreenButton(ctx, 'stashBack', 244, 48, 'BACK', P.green, () => this.closeOverlay());
    },

    itemScreenButton(ctx, id, x, w, label, accent, cb, disabled) {
      const b = this.addButton(id, x, 153, w, 15, cb, disabled);
      A.button(ctx, x, 153, w, 15, label, disabled ? 'disabled' : (b.hover ? 'hover' : 'normal'), { accent });
    },

    drawItemScreen(ctx, title, stacks, headTop, headSub, emptyText) {
      rect(ctx, 0, 0, VW, VH, 'rgba(4,6,13,0.8)');
      A.panel(ctx, 18, 8, 284, 164, { fill: '#101624', edge: P.edge });
      F.draw(ctx, title, 28, 16, { scale: 2, color: P.gold, shadow: 1, outline: true, outlineColor: '#060912' });
      F.draw(ctx, headTop, 292, 14, { align: 'right', color: P.gold, shadow: 1 });
      F.draw(ctx, headSub, 292, 24, { align: 'right', color: P.dim });
      rect(ctx, 28, 34, 264, 1, P.edge);
      rect(ctx, 28, 35, 264, 1, '#070a12');

      for (let i = 0; i < COLS * MIN_ROWS; i++) {
        const x = GRID_X + (i % COLS) * (CELL_W + GAP_X);
        const y = GRID_Y + Math.floor(i / COLS) * (CELL_H + GAP_Y);
        const s = stacks[i];
        if (!s) {
          rect(ctx, x, y, CELL_W, CELL_H, '#0c111d');
          frameRect(ctx, x, y, CELL_W, CELL_H, '#1d2940');
          continue;
        }
        const b = this.addButton('inv' + i, x, y, CELL_W, CELL_H, () => this.selectStack(i, stacks.length));
        const selected = i === this.invIndex;
        rect(ctx, x, y, CELL_W, CELL_H, selected ? '#2a241d' : (b.hover ? '#1f2b42' : '#151d2e'));
        frameRect(ctx, x, y, CELL_W, CELL_H, selected ? P.amber : (b.hover ? P.edgeHi : '#2c3a55'));
        rect(ctx, x + 2, y + CELL_H - 3, CELL_W - 4, 1, s.color);
        A.drawItemIcon(ctx, x + 10, y + 4, s.name, s.color);
        F.draw(ctx, 'X' + s.count, x + CELL_W - 4, y + 28, { align: 'right', color: P.bone, shadow: 1 });
      }

      /* ---- selected stack ---- */
      const sel = stacks[this.invIndex];
      rect(ctx, 28, 128, 264, 22, '#0c111d');
      frameRect(ctx, 28, 128, 264, 22, '#2c3a55');
      if (sel) {
        rect(ctx, 31, 131, 2, 16, sel.color);
        F.draw(ctx, sel.name, 38, 131, { color: sel.color, shadow: 1 });
        F.draw(ctx, 'QUANTITY ' + fmt(sel.count) + (this.state === 'menu' && this.packedCount(sel.name) ? ' · ' + this.packedCount(sel.name) + ' IN LOADOUT' : ''), 38, 140, { color: P.dim });
        F.draw(ctx, 'STACK VALUE', 287, 131, { align: 'right', color: P.faint });
        F.draw(ctx, fmt(sel.total), 287, 140, { align: 'right', color: P.gold, shadow: 1 });
      } else {
        F.draw(ctx, emptyText, 160, 136, { align: 'center', color: P.faint });
      }
    },
  });
})();
