/* 8-Bit Raider — rendering: frame dispatch, menus, overlays, raid world */
(function () {
  'use strict';

  const D = window.GameData;
  const P = D.PAL;
  const T = D.TILE;
  const VW = D.VIEW_W, VH = D.VIEW_H;
  const F = window.Font;
  const A = window.Art;
  const W = D.WEAPONS;
  const { S, snap } = window.HiRes;
  const clamp = (v, a, b) => (v < a ? a : (v > b ? b : v));
  const fmt = (n) => String(Math.max(0, Math.floor(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const fmtTime = (s) => {
    s = Math.max(0, Math.floor(s));
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  };

  const miniCache = Object.create(null);
  let vig = null, vigRed = null;

  function rect(ctx, x, y, w, h, col) {
    ctx.fillStyle = col;
    ctx.fillRect(x, y, w, h);
  }

  function frameRect(ctx, x, y, w, h, col) {
    rect(ctx, x, y, w, 1, col);
    rect(ctx, x, y + h - 1, w, 1, col);
    rect(ctx, x, y, 1, h, col);
    rect(ctx, x + w - 1, y, 1, h, col);
  }

  function ensureVig(ctx) {
    if (vig) return;
    vig = ctx.createRadialGradient(160, 90, 68, 160, 90, 196);
    vig.addColorStop(0, 'rgba(4,6,14,0)');
    vig.addColorStop(0.72, 'rgba(4,6,14,0.12)');
    vig.addColorStop(1, 'rgba(4,6,14,0.6)');
    vigRed = ctx.createRadialGradient(160, 90, 52, 160, 90, 182);
    vigRed.addColorStop(0, 'rgba(239,75,75,0)');
    vigRed.addColorStop(0.6, 'rgba(239,75,75,0.05)');
    vigRed.addColorStop(1, 'rgba(239,75,75,0.92)');
  }

  function getMini(map) {
    const m = map || D.MAPS[0];
    const key = m.id || 'map';
    if (miniCache[key]) return miniCache[key];
    const cv = document.createElement('canvas');
    cv.width = m.mapW; cv.height = m.mapH;
    const c = cv.getContext('2d');
    const COL = {
      '#': '#67758c', 'H': '#8da1bb', '=': '#3c4e65', 'x': '#f6a43a', 'f': '#343d50',
      ':': '#2c3044', '~': '#1f6e78', 'r': '#191b26', 't': '#24382d', 'c': '#5a4637',
      'p': '#5a4637', '.': '#222637', ',': '#26332d',
    };
    for (let y = 0; y < m.mapH; y++) {
      const row = m.rows[y];
      for (let x = 0; x < m.mapW; x++) {
        c.fillStyle = COL[row[x]] || '#262a38';
        c.fillRect(x, y, 1, 1);
      }
    }
    return (miniCache[key] = window.HiRes.refine(cv, Math.log2(S)));
  }

  function drawHelpOverlay(ctx) {
    rect(ctx, 0, 0, VW, VH, 'rgba(4,6,13,0.8)');
    A.panel(ctx, 18, 8, 284, 164, { fill: '#101624', edge: P.edge });
    F.draw(ctx, 'FIELD MANUAL', 28, 15, { scale: 2, color: P.gold, shadow: 1, outline: true, outlineColor: '#060912' });
    F.draw(ctx, 'HOW TO PLAY', 292, 21, { align: 'right', color: P.dim });
    rect(ctx, 28, 32, 264, 1, P.edge);
    rect(ctx, 28, 33, 264, 1, '#070a12');

    const left = [
      ['WASD', 'MOVE'], ['MOUSE', 'AIM + FIRE'], ['E', 'LOOT / INTERACT'],
      ['R', 'RELOAD'], ['Q', 'USE MED-GEL'], ['1 2', 'SWAP WEAPON'], ['G', 'THROW'],
    ];
    const right = [
      ['SHIFT', 'SPRINT'], ['SPACE', 'DASH'], ['M', 'MUTE SOUND'],
      ['F', 'FULLSCREEN'], ['ESC', 'PAUSE'], ['TAB', 'BACKPACK'], ['3', 'SWAP THROWABLE'],
    ];
    const keyRow = (x, y, key, label) => {
      const kw = A.keycap(ctx, x, y, key);
      F.draw(ctx, label, x + kw + 5, y + 2, { color: P.bone, shadow: 1 });
    };
    for (let i = 0; i < left.length; i++) {
      keyRow(28, 36 + i * 11.5, left[i][0], left[i][1]);
      if (right[i]) keyRow(166, 36 + i * 11.5, right[i][0], right[i][1]);
    }
    rect(ctx, 158, 39, 1, 73, '#1d2940');
    rect(ctx, 28, 117, 264, 1, P.edge);
    rect(ctx, 28, 118, 264, 1, '#070a12');

    const brief = "LOOT CRATES AND SCRAP ARC MACHINES. CALL THE ELEVATOR FROM THE PAD MARKED ON YOUR MINIMAP. HOLD OUT, THEN STAND ON THE PAD TO EXTRACT. DIE AND YOU LOSE HAUL AND GEAR.";
    const lines = F.wrap(brief, 264, 1).split('\n');
    for (let i = 0; i < lines.length; i++) {
      F.draw(ctx, lines[i], 28, 122 + i * 9, { color: i === lines.length - 1 ? P.amber : P.dim });
    }
    F.draw(ctx, 'CLICK OR PRESS [ESC] TO CLOSE', 160, 162, { align: 'center', color: P.faint });
    this.addButton('helpClose', 0, 0, VW, VH, () => this.closeOverlay());
  }

  function drawWorkshop(ctx) {
    rect(ctx, 0, 0, VW, VH, 'rgba(4,6,13,0.8)');
    A.panel(ctx, 18, 8, 284, 164, { fill: '#101624', edge: P.edge });
    F.draw(ctx, 'WORKSHOP', 28, 16, { scale: 2, color: P.gold, shadow: 1, outline: true, outlineColor: '#060912' });
    F.draw(ctx, 'SALVAGE ' + fmt(this.save.salvage), 292, 21, { align: 'right', color: P.teal, shadow: 1 });
    rect(ctx, 28, 34, 264, 1, P.edge);
    rect(ctx, 28, 35, 264, 1, '#070a12');

    for (let i = 0; i < D.UPGRADES.length; i++) {
      const up = D.UPGRADES[i];
      const lvl = this.save.upgrades[up.id] || 0;
      const maxed = lvl >= up.max;
      const cost = maxed ? 0 : up.costs[lvl];
      const afford = !maxed && this.save.salvage >= cost;
      const y = 40 + i * 30;
      const id = 'up' + i;
      this.addButton(id, 28, y, 264, 27, () => this.buyUpgrade(i));
      const hover = this.hoverId === id;
      rect(ctx, 28, y, 264, 27, hover ? '#1f2b42' : '#151d2e');
      frameRect(ctx, 28, y, 264, 27, hover ? P.amber : '#2c3a55');
      rect(ctx, 30, y + 2, 2, 23, maxed ? P.faint : up.color);
      A.keycap(ctx, 37, y + 8, String(i + 1));
      F.draw(ctx, up.name, 54, y + 5, { color: P.bone, shadow: 1 });
      F.draw(ctx, up.desc, 54, y + 15, { color: P.dim });

      for (let k = 0; k < up.max; k++) {
        const px = 158 + k * 9, py = y + 7;
        rect(ctx, px, py, 8, 8, '#05070d');
        rect(ctx, px + 1, py + 1, 6, 6, k < lvl ? up.color : '#222c40');
        if (k < lvl) rect(ctx, px + 1, py + 1, 6, 1, 'rgba(255,255,255,0.4)');
      }
      F.draw(ctx, 'LV ' + lvl + '/' + up.max, 158, y + 17, { color: P.faint });

      if (maxed) {
        F.draw(ctx, 'MAXED', 288, y + 5, { align: 'right', color: P.green, shadow: 1 });
        F.draw(ctx, 'FULLY UPGRADED', 288, y + 15, { align: 'right', color: P.faint });
      } else {
        F.draw(ctx, 'UPGRADE ' + fmt(cost), 288, y + 5, { align: 'right', color: afford ? P.gold : P.faint, shadow: 1 });
        F.draw(ctx, afford ? 'CLICK OR [' + (i + 1) + ']' : 'NEED ' + fmt(cost - this.save.salvage), 288, y + 15, {
          align: 'right', color: afford ? P.dim : P.red,
        });
      }
    }

    const m = this.overlayMsg;
    F.draw(ctx, m ? m.text : 'UPGRADES ARE PERMANENT FOR ALL FUTURE RAIDS', 160, 134, {
      align: 'center', color: m ? m.color : P.dim, shadow: 1,
    });
    F.draw(ctx, '[1] [2] [3] BUY · [ESC] BACK · [M] SOUND', 160, 147, { align: 'center', color: P.faint });
    F.draw(ctx, 'EARN SALVAGE BY SELLING ITEMS IN YOUR STASH', 160, 158, { align: 'center', color: '#55637f' });
  }

  function drawMusicOverlay(ctx) {
    const Snd = window.Sound;
    rect(ctx, 0, 0, VW, VH, 'rgba(4,6,13,0.8)');
    A.panel(ctx, 18, 8, 284, 164, { fill: '#101624', edge: P.edge });
    F.draw(ctx, 'MUSIC THEME', 28, 16, { scale: 2, color: P.gold, shadow: 1, outline: true, outlineColor: '#060912' });
    const cur = Snd.THEMES[this.save.musicTheme] || Snd.THEMES.default;
    F.draw(ctx, 'NOW: ' + cur.name, 292, 21, { align: 'right', color: P.teal, shadow: 1 });
    rect(ctx, 28, 34, 264, 1, P.edge);
    rect(ctx, 28, 35, 264, 1, '#070a12');

    for (let i = 0; i < Snd.THEME_ORDER.length && i < 4; i++) {
      const id = Snd.THEME_ORDER[i];
      const th = Snd.THEMES[id];
      const active = id === this.save.musicTheme;
      const y = 40 + i * 28;
      const bid = 'theme' + i;
      this.addButton(bid, 28, y, 264, 25, () => this.setMusicTheme(id));
      const hover = this.hoverId === bid;
      rect(ctx, 28, y, 264, 25, active ? '#2a241d' : (hover ? '#1f2b42' : '#151d2e'));
      frameRect(ctx, 28, y, 264, 25, active ? P.gold : (hover ? P.amber : '#2c3a55'));
      rect(ctx, 30, y + 2, 2, 21, active ? P.gold : P.edge);
      F.draw(ctx, th.name, 40, y + 4, { color: active ? P.gold : P.bone, shadow: 1 });
      F.draw(ctx, th.blurb || '', 40, y + 14, { color: active ? P.bone : P.dim });
      const tr = th.tracks || {};
      const bpm = ['menu', 'raid', 'elevator'].map((k) => (tr[k] ? tr[k].bpm : '--')).join('/');
      F.draw(ctx, 'BPM ' + bpm, 288, y + 4, { align: 'right', color: P.faint });
      F.draw(ctx, active ? 'PLAYING' : (hover ? 'CLICK TO PLAY' : 'CLICK'), 288, y + 14, {
        align: 'right', color: active ? P.green : P.faint,
      });
    }

    const m = this.overlayMsg;
    F.draw(ctx, m ? m.text : 'MENU, RAID AND ELEVATOR ALL FOLLOW THE THEME', 160, 152, {
      align: 'center', color: m ? m.color : P.dim, shadow: 1,
    });
    F.draw(ctx, '[W/S] OR CLICK TO SWITCH · [ESC] BACK', 160, 161, { align: 'center', color: P.faint });
  }

  Object.assign(window.Game.prototype, {

    draw() {
      const ctx = this.ctx;
      ctx.setTransform(S, 0, 0, S, 0, 0);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      ctx.imageSmoothingEnabled = false; // hard pixel edges, even on rotated sprites
      this.buttons = [];
      this.hoverId = null;

      if (this.state === 'menu') this.drawMenu(ctx);
      else if (this.state === 'results') this.drawResults(ctx);
      else if (this.state === 'paused') { this.drawRaid(ctx); this.drawPause(ctx); }
      else if (this.state === 'inventory') { this.drawRaid(ctx); this.drawInventory(ctx); }
      else this.drawRaid(ctx);

      let cur = 'default';
      if (this.demo.active) cur = 'none';
      else if (this.state === 'raid' && this.raid && !this.raid.dead && !this.raid.extracted) cur = 'none';
      else if (this.hoverId) cur = 'pointer';
      if (this.canvas.style.cursor !== cur) this.canvas.style.cursor = cur;
      this.cursor = cur;

      if (this.demo.active) this.drawDemoOverlay(ctx);
    },

    drawMenu(ctx) {
      const t = this.time;
      A.drawTitleBackdrop(ctx, t);
      A.drawLogo(ctx, 160, 8, t);
      F.draw(ctx, 'SCAVENGE. SURVIVE. EXTRACT.', 160, 68, {
        align: 'center', color: P.bone, shadow: 1, outline: true, outlineColor: '#070912',
      });

      const open = !!this.overlay;
      const map = this.getMap();
      // Operation-area selector strip.
      A.panel(ctx, 62, 77, 196, 24, { alpha: 0.95, rivets: false });
      if (!open) {
        this.addButton('mapPrev', 66, 82, 16, 15, () => this.cycleMap(-1));
        this.addButton('mapNext', 238, 82, 16, 15, () => this.cycleMap(1));
      }
      const prevHover = !open && this.hoverId === 'mapPrev';
      const nextHover = !open && this.hoverId === 'mapNext';
      A.button(ctx, 66, 82, 16, 15, '<', prevHover ? 'hover' : 'normal', { accent: P.teal });
      A.button(ctx, 238, 82, 16, 15, '>', nextHover ? 'hover' : 'normal', { accent: P.teal });
      F.draw(ctx, map.name, 160, 81, { align: 'center', color: P.gold, shadow: 1 });
      F.draw(ctx, map.sub, 160, 90, { align: 'center', color: P.dim });

      const labels = ['DEPLOY', 'LOADOUT', 'STASH', 'WORKSHOP', 'MUSIC', 'HOW TO PLAY'];
      const accents = [P.amber, P.green, P.gold, P.teal, P.purple, P.edgeHi];
      // DEPLOY and LOADOUT share the top row; the rest sit in a two-column grid below.
      A.panel(ctx, 62, 102, 196, 56, { alpha: 0.95, rivets: false });
      for (let i = 0; i < labels.length; i++) {
        const top = i < 2;
        const x = top ? [68, 188][i] : [68, 162][i % 2];
        const y = top ? 105 : 106 + Math.floor(i / 2) * 17;
        const w = top ? [116, 64][i] : 90, h = top ? 16 : 15;
        let st = this.menuIndex === i ? 'selected' : 'normal';
        if (!open) {
          const id = 'menu' + i;
          this.addButton(id, x, y, w, h, () => { this.menuIndex = i; this.activateMenu(i); });
          if (this.hoverId === id) st = 'hover';
        } else if (i === this.menuIndex) {
          st = 'selected';
        }
        A.button(ctx, x, y, w, h, labels[i], st, { accent: accents[i] });
      }

      rect(ctx, 0, 159, VW, 21, 'rgba(5,7,15,0.9)');
      rect(ctx, 0, 159, VW, 1, P.edge);
      const s = this.save;
      F.draw(ctx, 'SALVAGE ' + fmt(s.salvage) + '  ·  BEST HAUL ' + fmt(s.bestHaul) + '  ·  EXTRACTS ' + fmt(s.extracts),
        160, 162, { align: 'center', color: P.dim });
      F.draw(ctx, 'SOUND ' + (this.audio.muted ? 'OFF' : 'ON') + ' [M]', 8, 171, { color: P.faint });
      F.draw(ctx, 'A/D MAP · ENTER GO', 160, 171, { align: 'center', color: P.faint });
      F.draw(ctx, '[F] FULLSCREEN', 312, 171, { align: 'right', color: P.faint });

      if (this.overlay === 'help') drawHelpOverlay.call(this, ctx);
      else if (this.overlay === 'workshop') drawWorkshop.call(this, ctx);
      else if (this.overlay === 'stash') this.drawStash(ctx);
      else if (this.overlay === 'loadout') this.drawLoadout(ctx);
      else if (this.overlay === 'music') drawMusicOverlay.call(this, ctx);
    },

    /* ---------------- raid world ---------------- */

    padColor(r) {
      const st = r.elevator.state;
      return st === 'idle' ? P.amber : (st === 'incoming' ? P.gold : P.green);
    },

    drawPadGround(ctx, t, el, map) {
      const pt = (map || this.currentMap || D.MAPS[0]).padTile;
      const x0 = pt.x0 * T, y0 = pt.y0 * T;
      const w = (pt.x1 - pt.x0 + 1) * T, h = (pt.y1 - pt.y0 + 1) * T;
      const cx = x0 + w / 2, cy = y0 + h / 2;
      if (el.state === 'idle') {
        const sy = y0 + 7 + ((t * 11) % (h - 14));
        rect(ctx, x0 + 7, snap(sy), w - 14, 1, 'rgba(255,209,102,0.16)');
      } else if (el.state === 'incoming') {
        const pulse = 0.5 + 0.5 * Math.sin(t * 6);
        rect(ctx, x0 + 5, y0 + 5, w - 10, h - 10, 'rgba(246,164,58,' + (0.06 + 0.1 * pulse).toFixed(3) + ')');
        const rr = 8 + ((t * 24) % 28);
        frameRect(ctx, snap(cx - rr), snap(cy - rr * 0.75), snap(rr * 2), snap(rr * 1.5),
          'rgba(255,209,102,' + (0.55 * (1 - rr / 40)).toFixed(3) + ')');
        const sy = y0 + 7 + ((t * 26) % (h - 14));
        rect(ctx, x0 + 7, snap(sy), w - 14, 1, 'rgba(255,243,184,0.4)');
      } else {
        const pulse = 0.5 + 0.5 * Math.sin(t * 5);
        rect(ctx, x0 + 5, y0 + 5, w - 10, h - 10, 'rgba(123,214,107,' + (0.14 + 0.1 * pulse).toFixed(3) + ')');
        if (el.extractTimer > 0) {
          const k = clamp(el.extractTimer / 0.85, 0, 1);
          rect(ctx, x0 + 5 + Math.round((w - 10) * (1 - k)), y0 + 5, Math.round((w - 10) * k), h - 10, 'rgba(123,214,107,0.3)');
        }
        const rr = 30 - ((t * 18) % 22);
        frameRect(ctx, snap(cx - rr), snap(cy - rr * 0.75), snap(rr * 2), snap(rr * 1.5),
          'rgba(123,214,107,0.5)');
      }
    },

    drawPadBeams(ctx, t, el, map) {
      const pt = (map || this.currentMap || D.MAPS[0]).padTile;
      const x0 = pt.x0 * T, y0 = pt.y0 * T;
      const w = (pt.x1 - pt.x0 + 1) * T, h = (pt.y1 - pt.y0 + 1) * T;
      const st = el.state;
      const corners = [[x0 + 8, y0 + 8], [x0 + w - 10, y0 + 8], [x0 + 8, y0 + h - 10], [x0 + w - 10, y0 + h - 10]];
      for (let i = 0; i < corners.length; i++) {
        const bx = corners[i][0], by = corners[i][1];
        const on = st === 'idle' ? true : (Math.floor(t * (st === 'ready' ? 10 : 6) + i) % 2 === 0);
        const col = this.padColor(this.raid);
        rect(ctx, bx, by, 2, 2, on ? col : '#3a3226');
        if (on && st !== 'idle') {
          const len = st === 'ready' ? 38 : 24;
          rect(ctx, bx, by - len, 2, len, st === 'ready' ? 'rgba(123,214,107,0.16)' : 'rgba(255,209,102,0.14)');
          rect(ctx, bx, by - len, 1, len, st === 'ready' ? 'rgba(190,255,180,0.28)' : 'rgba(255,243,184,0.26)');
        }
      }
      if (st === 'incoming') {
        const blink = Math.floor(t * 4) % 2 === 0;
        if (blink) {
          const cx = x0 + w / 2, y0b = y0 - 34;
          rect(ctx, cx - 1, y0b, 2, 26, 'rgba(255,209,102,0.35)');
          rect(ctx, cx - 3, y0b + 5, 6, 2, 'rgba(255,209,102,0.5)');
        }
      } else if (st === 'ready') {
        for (let i = 0; i < 4; i++) {
          const u = (t * 0.55 + i * 0.25) % 1;
          const px = x0 + 8 + ((i * 17 + 5) % (w - 16));
          rect(ctx, px, snap(y0 + 6 - u * 24), 1, 3, 'rgba(160,255,150,' + (0.65 * (1 - u)).toFixed(3) + ')');
        }
      }
    },

    drawRaid(ctx) {
      const r = this.raid;
      if (!r) return;
      const t = r.t, p = r.player, world = this.world, cam = r.cam;
      const sh = cam.shake;
      let ox = 0, oy = 0;
      if (sh > 0.1) {
        ox = (Math.sin(t * 97) + Math.sin(t * 53 + 1.3)) * 0.5 * sh;
        oy = (Math.sin(t * 83 + 0.7) + Math.sin(t * 61)) * 0.5 * sh;
      }
      const cx = clamp(snap(cam.x + ox), 0, world.pxW - VW);
      const cy = clamp(snap(cam.y + oy), 0, world.pxH - VH);
      rect(ctx, 0, 0, VW, VH, P.void);

      ctx.save();
      ctx.translate(-cx, -cy);

      if (world.cache) ctx.drawImage(world.cache, 0, 0, world.pxW, world.pxH);
      this.drawScorches(ctx, r);

      // Animated toxic water: wave glints, shoreline foam, and occasional bubbles.
      for (const wt of world.waterTiles) {
        const wx = wt.x * T, wy = wt.y * T;
        const sx = wx - cx, sy = wy - cy;
        if (sx < -16 || sy < -16 || sx > VW || sy > VH) continue;
        const sd = (wt.x * 7 + wt.y * 13) % 11;
        const wave = Math.sin(t * 1.7 + sd + wt.x * 0.6);
        const px = wx + 2 + ((sd * 5) % 8) + snap(wave * 1.0);
        const py = wy + 4 + ((sd * 3) % 9);
        const a = 0.14 + 0.22 * (0.5 + 0.5 * Math.sin(t * 2.0 + sd * 1.7));
        rect(ctx, px, py, 4.5 - (sd % 2), 0.5, 'rgba(140,235,215,' + a.toFixed(3) + ')');
        if (sd % 2 === 0) {
          rect(ctx, wx + 8 - (sd % 4) - snap(wave * 0.7), wy + 10 - (sd % 3), 3, 0.5, 'rgba(95,210,185,' + (a * 0.75).toFixed(3) + ')');
        }
        // Subtle shoreline foam shimmer
        const fa = 0.16 + 0.16 * (0.5 + 0.5 * Math.sin(t * 2.4 + wt.x * 1.3 + wt.y));
        const foamCol = 'rgba(155,240,210,' + fa.toFixed(3) + ')';
        if (wt.n) rect(ctx, wx + 2 + (sd % 4), wy + 3.5 + snap(wave * 0.4), 5, 0.5, foamCol);
        if (wt.s) rect(ctx, wx + 3 + (sd % 5), wy + 14 - snap(wave * 0.4), 5, 0.5, foamCol);
        if (wt.w) rect(ctx, wx + 2 + snap(wave * 0.3), wy + 4 + (sd % 4), 0.5, 4, foamCol);
        if (wt.e) rect(ctx, wx + 13.5 - snap(wave * 0.3), wy + 5 + (sd % 4), 0.5, 4, foamCol);
        // Occasional popping toxic bubble
        if (sd % 4 === 0) {
          const bt = (t * 0.45 + sd * 0.37) % 1;
          if (bt < 0.35) {
            const bx = wx + 5 + (sd % 6), by = wy + 6 + ((sd * 3) % 6);
            const ba = 0.38 * (1 - bt / 0.35);
            rect(ctx, bx, by, 1.5, 1.5, 'rgba(180,255,220,' + ba.toFixed(3) + ')');
          }
        }
      }

      // Blinking pipe/conduit beacons (synced with lighting.js).
      for (const l of world.lamps) {
        const sx = l.x - cx, sy = l.y - cy;
        if (sx < -8 || sy < -8 || sx > VW + 8 || sy > VH + 8) continue;
        const on = Math.sin(t * 2 + l.x) > -0.75;
        rect(ctx, l.x - 1.5, l.y - 1, 2, 1.5, on ? l.color : '#1b222c');
        if (on) rect(ctx, l.x - 1.5, l.y - 1, 1, 0.5, '#fff8e0');
      }

      this.drawPadGround(ctx, t, r.elevator, r.map);
      this.drawCastShadows(ctx, r, cx, cy);

      // Dash afterimages.
      for (const q of r.particles) {
        if (!q.ghost) continue;
        ctx.globalAlpha = clamp(q.life / q.maxLife, 0, 1) * 0.45;
        A.drawPlayer(ctx, q.x, q.y, q, t);
      }
      ctx.globalAlpha = 1;

      this.drawFires(ctx, r);

      // Ground pickups.
      for (const pk of r.pickups) {
        if (pk.x - cx < -20 || pk.y - cy < -20 || pk.x - cx > VW + 20 || pk.y - cy > VH + 20) continue;
        A.drawPickup(ctx, pk.x, pk.y, pk, t);
      }

      // Depth-sorted entities.
      const list = [];
      for (const c of r.crates) list.push({ y: c.y, kind: 'crate', o: c });
      for (const wp of r.weaponPickups) list.push({ y: wp.y, kind: 'weapon', o: wp });
      for (const e of r.enemies) {
        if (e.spawnT > 0) continue;
        if (!e.alive && e.deadTime > 0.4) continue;
        list.push({ y: e.y, kind: 'enemy', o: e });
      }
      list.push({ y: p.y, kind: 'player', o: p });
      list.sort((a, b) => a.y - b.y);

      for (const item of list) {
        const o = item.o;
        if (o.x - cx < -40 || o.y - cy < -48 || o.x - cx > VW + 40 || o.y - cy > VH + 44) continue;
        if (item.kind === 'crate') {
          A.drawCrate(ctx, o.x, o.y, o, t);
        } else if (item.kind === 'weapon') {
          A.drawWeaponPickup(ctx, o.x, o.y, o.id, o.color, t);
        } else if (item.kind === 'enemy') {
          if (!o.alive) {
            ctx.save();
            ctx.globalAlpha = clamp(1 - o.deadTime / 0.4, 0, 1);
            this.drawEnemySprite(ctx, o, t);
            ctx.restore();
          } else {
            this.drawEnemySprite(ctx, o, t);
          }
        } else {
          if (r.dead) ctx.globalAlpha = clamp(1 - r.deathTimer * 0.45, 0.25, 0.75);
          else if (p.healFlash > 0.2) ctx.globalAlpha = 0.85 + 0.15 * Math.sin(t * 40);
          A.drawPlayer(ctx, p.x, p.y, p, t);
          ctx.globalAlpha = 1;
          if (!r.dead && p.muzzleFlash > 0) this.drawMuzzle(ctx, p, t);
          if (!r.dead && p.dashTime > 0) {
            const a = clamp(p.dashTime / 0.16, 0, 1);
            frameRect(ctx, snap(p.x - 8), snap(p.y - 8), 16, 16, 'rgba(110,231,255,' + (0.55 * a).toFixed(3) + ')');
          }
        }
      }

      // Projectiles.
      for (const b of r.bullets) A.drawPlayerBullet(ctx, b.x, b.y, b);
      for (const b of r.eBullets) A.drawEnemyBullet(ctx, b.x, b.y, t, b.seed);
      this.drawThrown(ctx, r);

      // Particles.
      for (const q of r.particles) {
        if (q.ghost) continue;
        const a = clamp(q.life / q.maxLife, 0, 1);
        ctx.globalAlpha = a;
        const s = q.size || 1;
        const px = snap(q.x - s / 2), py = snap(q.y - s / 2);
        if (q.x - cx < -8 || q.y - cy < -8 || q.x - cx > VW + 8 || q.y - cy > VH + 8) continue;
        rect(ctx, px, py, s, s, q.color);
      }
      ctx.globalAlpha = 1;

      this.drawRings(ctx, r);
      this.drawPadBeams(ctx, t, r.elevator, r.map);
      this.drawLighting(ctx, r, cx, cy);
      this.drawBolts(ctx, r); // over the lighting, so lightning stays at full brightness

      // Health bars and alert marks stay at full brightness.
      for (const e of r.enemies) if (e.spawnT <= 0) this.drawEnemyMarks(ctx, e, t);

      // Floating text.
      for (const f of r.floaters) {
        if (f.x - cx < -70 || f.x - cx > VW + 70 || f.y - cy < -16 || f.y - cy > VH + 20) continue;
        const a = clamp(f.life / (f.maxLife * 0.5), 0, 1);
        F.draw(ctx, f.text, f.x, f.y, {
          align: 'center', color: f.color, alpha: a, outline: true, outlineColor: '#05070d',
        });
      }

      ctx.restore();

      // Screen-space post effects.
      ensureVig(ctx);
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, VW, VH);
      let redA = r.redFlash * 0.55;
      if (!r.dead) {
        const hf = p.hp / p.maxHp;
        if (hf < 0.35) redA += (0.22 + 0.18 * Math.sin(t * 7)) * (1 - hf / 0.35);
      }
      if (redA > 0.01) {
        ctx.globalAlpha = clamp(redA, 0, 1);
        ctx.fillStyle = vigRed;
        ctx.fillRect(0, 0, VW, VH);
        ctx.globalAlpha = 1;
      }
      if (r.whiteFlash > 0.01) rect(ctx, 0, 0, VW, VH, 'rgba(255,255,255,' + Math.min(0.85, r.whiteFlash * 0.8).toFixed(3) + ')');

      this.drawHUD(ctx, r, cx, cy);

      if (this.state === 'raid' && !r.dead && !r.extracted) {
        const mwx = this.mouse.x + cam.x, mwy = this.mouse.y + cam.y;
        let on = false;
        for (const e of r.enemies) {
          if (!e.alive || e.spawnT > 0) continue;
          if (Math.hypot(e.x - mwx, e.y - mwy) <= e.r + 5) { on = true; break; }
        }
        A.drawCrosshair(ctx, this.mouse.x, this.mouse.y, on, t);
      }
    },

    drawEnemySprite(ctx, e, t) {
      if (e.type === 'scrapper') A.drawScrapper(ctx, e.x, e.y, e, t);
      else if (e.type === 'wasp') A.drawWaspBody(ctx, e.x, e.y + Math.sin(t * 3.1 + e.seed) * 2, e, t, false);
      else A.drawSentinel(ctx, e.x, e.y, e, t);
    },

    drawEnemyMarks(ctx, e, t) {
      if (!e.alive) return;
      if (e.windKind) {
        // Winding up an attack: a slam marks its reach on the ground, ranged shots project a pixel laser telegraph.
        const k = clamp(1 - e.wind / e.def.windup, 0, 1);
        if (e.type === 'sentinel' && e.windKind === 'melee') {
          for (let i = 0; i < 40; i++) {
            const a = (i / 40) * Math.PI * 2;
            rect(ctx, snap(e.x + Math.cos(a) * e.def.reach * k), snap(e.y + Math.sin(a) * e.def.reach * k), 1.5, 1.5, P.red);
          }
        } else {
          const aim = e.type === 'sentinel' ? (e.aimAngle || e.angle) : e.angle;
          const d = e.type === 'sentinel' ? 17 : 10, s = 1.5 + k * (e.type === 'sentinel' ? 4 : 3);
          const mx = snap(e.x + Math.cos(aim) * d), my = snap(e.y + Math.sin(aim) * d);
          // Pixel-dithered targeting laser sightline for ranged telegraphs
          if (e.type === 'wasp' || (e.type === 'sentinel' && e.windKind !== 'melee')) {
            const beamLen = e.type === 'sentinel' ? 96 : 68;
            const step = 4;
            const alpha = (0.18 + 0.55 * k).toFixed(3);
            const col = k > 0.72 ? 'rgba(255,235,170,' + alpha + ')' : 'rgba(239,75,75,' + alpha + ')';
            for (let dist = 4; dist < beamLen; dist += step) {
              const bx = e.x + Math.cos(aim) * (d + dist);
              const by = e.y + Math.sin(aim) * (d + dist);
              if (this.world.tallPixel(bx, by)) break;
              rect(ctx, snap(bx), snap(by), 1.5, 1.5, col);
            }
          }
          const x = snap(mx - s / 2), y = snap(my - s / 2);
          rect(ctx, x - 0.5, y - 0.5, s + 1, s + 1, P.red);
          rect(ctx, x + 0.5, y + 0.5, Math.max(1, s - 1), Math.max(1, s - 1), k > 0.6 ? '#ffffff' : P.gold);
        }
      }
      const top = e.y - (e.type === 'sentinel' ? 15 : (e.type === 'wasp' ? 13 : 10));
      if (e.hp < e.maxHp) {
        const w = e.type === 'sentinel' ? 20 : 12;
        const x = snap(e.x - w / 2), y = snap(top - 4);
        rect(ctx, x - 1, y - 1, w + 2, 4, '#05070d');
        rect(ctx, x, y, w, 2, '#3a2028');
        rect(ctx, x, y, Math.max(1, snap(w * (e.hp / e.maxHp))), 2, e.type === 'sentinel' ? P.purple : P.red);
      }
      if (e.state === 'alert' && e.alertTimer > 0) {
        const by = snap(top - 16 + Math.sin(t * 12 + e.seed) * 1.5), ex = snap(e.x);
        rect(ctx, ex - 3, by - 1, 7, 11, '#05070d');
        rect(ctx, ex - 2, by, 5, 9, '#3b0f18');
        F.draw(ctx, '!', ex + 0.5, by + 1, { align: 'center', color: P.gold });
      }
    },

    drawMuzzle(ctx, p, t) {
      const def = W[p.weaponId];
      const dist = (def ? def.muzzle : 12) + 3;
      const mx = snap(p.x + Math.cos(p.muzzleAngle) * dist);
      const my = snap(p.y + Math.sin(p.muzzleAngle) * dist);
      const f = clamp(p.muzzleFlash / 0.055, 0, 1);
      const wide = def && def.id === 'shotgun';
      const col = def && def.id === 'carbine' ? '#7ce8ff' : '#ffd166';
      ctx.save();
      ctx.translate(mx, my);
      ctx.rotate(p.muzzleAngle);
      // Multi-prong 8-bit star/cone muzzle flash
      const len = (wide ? 9 : 7) * f + 3;
      rect(ctx, -1, -1.5, len, 3, col);
      rect(ctx, 1, -0.5, len + 3, 1, '#fffbe8');
      // Vertical side prongs
      const prong = (wide ? 5 : 3.5) * f + 1.5;
      rect(ctx, 0, -prong, 2, prong * 2, col);
      rect(ctx, 0.5, -prong * 0.6, 1.5, prong * 1.2, '#fffbe8');
      // Diagonal flare sparks
      rect(ctx, 2, -prong * 0.85, 2, 1, col);
      rect(ctx, 2, prong * 0.85 - 1, 2, 1, col);
      ctx.restore();
      ctx.fillStyle = (def && def.id === 'carbine' ? 'rgba(110,231,255,' : 'rgba(255,220,140,') + (0.14 * f).toFixed(3) + ')';
      ctx.beginPath();
      ctx.arc(mx, my, wide ? 18 : 14, 0, Math.PI * 2);
      ctx.fill();
    },
  });

  window.RenderUtil = { rect, frameRect, fmt, fmtTime, getMini, clamp };
})();
