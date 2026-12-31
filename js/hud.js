/* 8-Bit Raider — in-raid HUD, minimap, pause overlay, results screen */
(function () {
  'use strict';

  const D = window.GameData;
  const P = D.PAL;
  const T = D.TILE;
  const VW = D.VIEW_W, VH = D.VIEW_H;
  const { snap } = window.HiRes;
  const F = window.Font;
  const A = window.Art;
  const W = D.WEAPONS;
  const U = window.RenderUtil;
  const rect = U.rect, frameRect = U.frameRect, fmt = U.fmt, fmtTime = U.fmtTime, clamp = U.clamp;

  /* Transient notices dock in the left HUD column, below the vitals panel and
     above the weapon slots, so the central aiming area stays clear. */
  function drawNotice(ctx, x, y, maxW, maxY, text, sub, color, alpha) {
    const innerW = maxW - 14;
    const titleLines = F.wrap(text, innerW, 1).split('\n');
    const subLines = sub ? F.wrap(sub, innerW, 1).split('\n') : [];
    let w = 0;
    for (const line of titleLines) w = Math.max(w, F.width(line));
    for (const line of subLines) w = Math.max(w, F.width(line));
    w = Math.min(maxW, w + 14);
    const h = subLines.length ? 13 + (titleLines.length + subLines.length - 1) * 9 : 5 + titleLines.length * 9;
    if (y + h > maxY) return 0;
    if (alpha <= 0) return h;
    ctx.save();
    ctx.globalAlpha = clamp(alpha, 0, 1);
    A.panel(ctx, x, y, w, h, { fill: '#0e1524', rivets: false, shadow: false });
    rect(ctx, x + 3, y + 3, 1, h - 6, color);
    for (let i = 0; i < titleLines.length; i++) {
      F.draw(ctx, titleLines[i], x + 7, y + 3 + i * 9, { color, shadow: 1 });
    }
    const subY = y + 3 + titleLines.length * 9;
    for (let i = 0; i < subLines.length; i++) {
      F.draw(ctx, subLines[i], x + 7, subY + i * 9, { color: P.dim });
    }
    ctx.restore();
    return h;
  }

  Object.assign(window.Game.prototype, {

    drawHUD(ctx, r, cx, cy) {
      const p = r.player, t = r.t, el = r.elevator;
      this.drawMinimap(ctx, r);

      /* ---- vitals panel (top-left): HP with trailing damage drain, stamina, dash pip and med-gels ---- */
      A.panel(ctx, 6, 5, 94, 23, { alpha: 0.88, rivets: false, shadow: false });
      F.draw(ctx, 'HP', 10, 8, { color: P.dim });
      const hpFrac = clamp(p.hp / p.maxHp, 0, 1);
      if (p.hpTrail == null || p.hpTrail < p.hp) p.hpTrail = p.hp;
      else if (p.hpTrail > p.hp) p.hpTrail = Math.max(p.hp, p.hpTrail - p.maxHp * 0.72 * this.dt);
      const trailFrac = clamp(p.hpTrail / p.maxHp, 0, 1);
      const hpCol = p.hurtFlash > 0.2 ? '#fff3d6' : (hpFrac > 0.5 ? P.green : (hpFrac > 0.25 ? P.amber : P.red));
      A.drawBar(ctx, 31, 9, 40, 5, trailFrac, '#f4f1de');
      if (hpFrac > 0) {
        // Same height as the trail, so the trail only shows past the end of the current HP.
        const fw = Math.max(1, snap(40 * hpFrac));
        rect(ctx, 31, 9, fw, 5, hpCol);
        rect(ctx, 31, 9, fw, 1, 'rgba(255,255,255,0.4)');
        rect(ctx, 31, 13, fw, 1, 'rgba(0,0,0,0.25)');
      }
      F.draw(ctx, String(Math.max(0, Math.ceil(p.hp))), 97, 8, { align: 'right', color: hpFrac > 0.25 ? P.bone : P.red, shadow: 1 });

      F.draw(ctx, 'STA', 10, 17, { color: P.dim });
      const staCol = p.exhausted ? P.red : (p.sprinting ? P.cyan : P.teal);
      A.drawBar(ctx, 31, 19, 31, 3, clamp(p.stamina / 100, 0, 1), staCol);
      // Dash charge pip.
      const dashFrac = p.dashCooldown <= 0 ? 1 : clamp(1 - p.dashCooldown / 1.05, 0, 1);
      rect(ctx, 66, 17, 5, 7, '#05070d');
      rect(ctx, 67, 18, 3, 5, dashFrac >= 1 ? P.cyan : '#33435f');
      if (dashFrac < 1) rect(ctx, 67, 23 - snap(5 * dashFrac), 3, snap(5 * dashFrac), P.edgeHi);
      for (let i = 0; i < p.maxMeds; i++) A.drawMedgel(ctx, 78 + i * 10, 17, i < p.meds);

      /* ---- elevator status (top-center) ---- */
      if (el.state !== 'idle') {
        A.panel(ctx, 111, 5, 98, 23, { alpha: 0.9, rivets: false, shadow: false, edge: el.state === 'ready' ? P.green : P.edge });
        if (el.state === 'incoming') {
          const low = el.timer <= 5;
          F.draw(ctx, 'ELEVATOR', 115, 8, { color: P.amber, shadow: 1 });
          const sec = Math.max(0, Math.ceil(el.timer));
          const secCol = low ? (Math.floor(t * 6) % 2 === 0 ? P.red : P.gold) : P.gold;
          F.draw(ctx, sec + 'S', 205, 8, { align: 'right', color: secCol, shadow: 1 });
          A.drawBar(ctx, 116, 19, 88, 3, clamp(el.timer / D.ELEVATOR_TIME, 0, 1), low ? P.red : P.amber);
        } else {
          const blink = Math.floor(t * 4) % 2 === 0;
          F.draw(ctx, 'ELEVATOR READY', 160, 8, { align: 'center', color: blink ? P.green : P.gold, shadow: 1 });
          F.draw(ctx, this.onPad(p) ? 'BOARDING...' : 'GET ON THE PAD', 160, 17, { align: 'center', color: this.onPad(p) ? P.green : P.dim });
        }
      }

      /* ---- haul / kills panel (bottom-right) ---- */
      const haulText = 'HAUL ' + fmt(r.haul), killText = 'KILLS ' + fmt(r.kills);
      const hpw = Math.max(F.width(haulText), F.width(killText)) + 43;
      const hpx = 318 - hpw;
      A.panel(ctx, hpx, 154, hpw, 23, { alpha: 0.88, rivets: false, shadow: false });
      F.draw(ctx, '[TAB]', hpx + 4, 157, { color: P.faint });
      F.draw(ctx, haulText, 314, 157, { align: 'right', color: P.gold, shadow: 1 });
      F.draw(ctx, killText, 314, 166, { align: 'right', color: P.dim });

      /* ---- weapon slots (bottom-left): key, icon, ammo; the name floats up on switching ---- */
      A.panel(ctx, 6, 148, 94, 29, { alpha: 0.88, rivets: false, shadow: false });
      for (let i = 0; i < 2; i++) {
        const w = p.weapons[i];
        const active = p.slot === i;
        const ry = 150 + i * 13;
        rect(ctx, 8, ry, 90, 12, active ? '#2a241d' : '#101827');
        if (active) frameRect(ctx, 8, ry, 90, 12, P.amber);
        F.draw(ctx, String(i + 1), 12, ry + 3, { color: active ? P.gold : P.faint });
        if (w) {
          A.drawWeaponIcon(ctx, 32, ry + 6, w.id, active ? W[w.id].rarityColor : '#65738a');
          const ammo = w.mag + '/' + w.reserve;
          const acol = w.mag === 0 ? (w.reserve === 0 ? P.red : P.amber) : (active ? P.bone : P.dim);
          F.draw(ctx, ammo, 95, ry + 3, { align: 'right', color: acol, shadow: active ? 1 : null });
          if (active && p.reloading) {
            const k = clamp(1 - p.reloadTimer / Math.max(0.01, p.reloadTotal), 0, 1);
            rect(ctx, 9, ry + 10, 88, 1, '#05070d');
            rect(ctx, 9, ry + 10, snap(88 * k), 1, P.cyan);
          }
        } else {
          F.draw(ctx, 'EMPTY', 95, ry + 3, { align: 'right', color: P.faint });
        }
      }

      this.drawThrowableHud(ctx);

      /* ---- prompts, indicators, notifications ---- */
      const splash = r.dead || r.extracted;
      if (!splash) this.drawPadArrow(ctx, r, cx, cy);

      if (!splash) {
        let ny = 30;
        if (r.zoneToast) {
          const zt = r.zoneToast;
          let a = 1;
          if (zt.t < 0.25) a = zt.t / 0.25;
          else if (zt.t > zt.dur - 0.5) a = (zt.dur - zt.t) / 0.5;
          const h = drawNotice(ctx, 6, ny, 124, 146, zt.text, '', P.gold, a);
          if (h) ny += h + 1;
        }
        // Only the newest message, so the column never stacks up.
        const ts = r.toasts[r.toasts.length - 1];
        if (ts) {
          let a = 1;
          if (ts.t < 0.18) a = ts.t / 0.18;
          else if (ts.t > ts.dur - 0.45) a = Math.max(0, (ts.dur - ts.t) / 0.45);
          drawNotice(ctx, 6, ny, 124, 146, ts.text, ts.sub, ts.color, a);
        }
      }

      if (!splash) this.drawPrompt(ctx, r, t);

      /* ---- death / extraction splash ---- */
      if (r.dead) {
        const a = clamp(r.deathTimer / 0.7, 0, 1);
        rect(ctx, 0, 0, VW, VH, 'rgba(5,6,12,' + (0.66 * a).toFixed(3) + ')');
        ctx.save();
        ctx.globalAlpha = a;
        F.draw(ctx, 'SIGNAL LOST', 160, 58, {
          align: 'center', scale: 3, color: P.red, outline: true, outlineColor: '#1a060b', shadow: 1, shadowColor: '#05070d',
        });
        rect(ctx, 78, 82, 164, 1, P.edge);
        F.draw(ctx, 'KILLED BY ' + r.deathCause, 160, 88, { align: 'center', color: P.bone, shadow: 1 });
        F.draw(ctx, 'HAUL LOST  -' + fmt(r.haul), 160, 99, { align: 'center', color: P.red, shadow: 1 });
        ctx.restore();
      } else if (r.extracted) {
        const a = clamp(r.extractedTimer / 0.4, 0, 1);
        rect(ctx, 0, 0, VW, VH, 'rgba(200,255,210,' + (0.25 * a).toFixed(3) + ')');
        ctx.save();
        ctx.globalAlpha = clamp(r.extractedTimer / 0.25, 0, 1);
        const haulText = 'HAUL SECURED  +' + fmt(r.haul);
        const hs = F.width(haulText, 2) > 244 ? 1 : 2;
        A.panel(ctx, 28, 56, 264, 62, { fill: '#0b1320', edge: P.green });
        F.draw(ctx, 'EXTRACTION COMPLETE', 160, 64, { align: 'center', color: P.green, outline: true, outlineColor: '#05070d' });
        F.draw(ctx, haulText, 160, hs === 2 ? 79 : 84, {
          align: 'center', scale: hs, color: P.gold, shadow: 1, outline: true, outlineColor: '#05070d',
        });
        F.draw(ctx, 'RIDING THE ELEVATOR UP...', 160, 104, { align: 'center', color: P.dim });
        ctx.restore();
      }
    },

    drawMinimap(ctx, r) {
      const mx = 262, my = 6;
      const map = r.map;
      A.panel(ctx, mx - 2, my - 2, 54, 38, { rivets: false, shadow: false });
      ctx.drawImage(U.getMini(map), mx, my, map.mapW, map.mapH);
      const p = r.player, t = r.t, el = r.elevator;
      for (const e of r.enemies) {
        if (!e.alive) continue;
        const c = Math.floor(e.x / T), rr = Math.floor(e.y / T);
        if (c < 0 || rr < 0 || c >= map.mapW || rr >= map.mapH) continue;
        if (e.state === 'alert') {
          rect(ctx, mx + c, my + rr, 2, 2, Math.floor(t * 6 + e.seed) % 2 === 0 ? P.red : '#ff9a6b');
        } else if (Math.hypot(e.x - p.x, e.y - p.y) < 150) {
          rect(ctx, mx + c, my + rr, 1, 1, '#8a5a44');
        }
      }
      // Elevator marker (pulses faster as the lift gets closer).
      const padCol = el.state === 'idle' ? P.amber : (el.state === 'incoming' ? P.red : P.green);
      const blink = Math.floor(t * (el.state === 'idle' ? 2 : 5)) % 2 === 0;
      const pc = Math.floor(map.pad.x), pr = Math.floor(map.pad.y);
      frameRect(ctx, mx + pc - 2, my + pr - 2, 5, 5, blink ? padCol : '#05070d');
      if (r.weaponPickups.length) {
        for (const wp of r.weaponPickups) {
          const c = Math.floor(wp.x / T), rr = Math.floor(wp.y / T);
          if (c >= 0 && rr >= 0 && c < map.mapW && rr < map.mapH) rect(ctx, mx + c, my + rr, 1, 1, P.teal);
        }
      }
      // Player blip.
      const pcol = Math.floor(p.x / T), prow = Math.floor(p.y / T);
      rect(ctx, mx + pcol - 1, my + prow - 1, 4, 4, '#05070d');
      rect(ctx, mx + pcol, my + prow, 2, 2, r.dead ? P.red : P.cyan);
    },

    drawPrompt(ctx, r, t) {
      const p = r.player, el = r.elevator;
      if (el.state === 'ready' && this.onPad(p)) {
        const k = clamp(el.extractTimer / 0.85, 0, 1);
        const w = 128, x = 312 - w, y = 132;
        A.panel(ctx, x, y, w, 20, { fill: '#0e1524', edge: P.green, rivets: false });
        F.draw(ctx, 'EXTRACTING', x + w / 2, y + 3, { align: 'center', color: P.green, shadow: 1 });
        A.drawBar(ctx, x + 8, y + 13, w - 16, 4, k, P.green);
        return;
      }
      const it = r.interactable;
      if (!it) return;
      let text = '';
      if (it.type === 'crate') {
        if (it.crate.kind === 'vault') {
          text = this.findGear('key', it.crate.key) ? 'UNLOCK VAULT [1 KEY]' : 'VAULT: NEEDS ' + it.crate.key;
        } else text = it.crate.kind === 'weapon' ? 'OPEN WEAPON CASE' : 'OPEN CRATE [T' + it.crate.tier + ']';
      } else if (it.type === 'weapon') {
        text = 'TAKE ' + it.wp.def.name;
      } else if (it.type === 'pad') {
        text = 'CALL ELEVATOR';
      }
      if (!text) return;
      const tw = F.width(text);
      const w = 8 + 11 + 5 + tw + 8;
      const x = 312 - w, y = 133;
      A.panel(ctx, x, y, w, 18, { fill: '#0e1524', edge: P.amber, rivets: false });
      A.keycap(ctx, x + 8, y + 4, 'E');
      F.draw(ctx, text, x + 8 + 11 + 5, y + 6, { color: P.bone, shadow: 1 });
    },

    drawPadArrow(ctx, r, cx, cy) {
      const p = r.player, el = r.elevator;
      const padWx = r.map.pad.x * T, padWy = r.map.pad.y * T;
      const sx = padWx - cx, sy = padWy - cy;
      if (sx >= 6 && sx <= VW - 6 && sy >= 6 && sy <= VH - 6) return;
      let dx = sx - 160, dy = sy - 90;
      const len = Math.hypot(dx, dy) || 1;
      dx /= len; dy /= len;
      const bx0 = 20, bx1 = 300, by0 = 44, by1 = 132;
      let tt = Infinity;
      if (Math.abs(dx) > 0.0001) tt = Math.min(tt, ((dx > 0 ? bx1 : bx0) - 160) / dx);
      if (Math.abs(dy) > 0.0001) tt = Math.min(tt, ((dy > 0 ? by1 : by0) - 90) / dy);
      const ax = snap(160 + dx * tt), ay = snap(90 + dy * tt);
      const col = this.padColor(r);
      const blink = el.state === 'idle' || (Math.floor(r.t * 6) % 2 === 0);
      const c = blink ? col : '#7f8aa0';
      const ang = Math.atan2(dy, dx);
      ctx.save();
      ctx.translate(ax, ay);
      ctx.rotate(ang);
      const head = (tip, back, half, col) => {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(tip, 0);
        ctx.lineTo(back, -half);
        ctx.lineTo(back + 2.5, 0);
        ctx.lineTo(back, half);
        ctx.closePath();
        ctx.fill();
      };
      head(9, -8, 8.5, '#05070d');
      head(6.5, -6, 6, c);
      ctx.restore();
      const tag = Math.round(Math.hypot(padWx - p.x, padWy - p.y) / T) + 'M';
      const label = (el.state === 'ready' ? 'LIFT ' : '') + tag;
      const lw = F.width(label) + 8;
      const lx = snap(clamp(ax - dx * 22 - lw / 2, 2, VW - lw - 2));
      const ly = snap(clamp(ay - dy * 22 - 6, 2, VH - 14));
      rect(ctx, lx, ly, lw, 11, 'rgba(5,7,14,0.82)');
      frameRect(ctx, lx, ly, lw, 11, blink ? c : '#27344c');
      F.draw(ctx, label, lx + lw / 2, ly + 2, { align: 'center', color: blink ? c : P.dim });
    },

    drawPause(ctx) {
      const r = this.raid;
      if (!r) return;
      rect(ctx, 0, 0, VW, VH, 'rgba(4,6,13,0.74)');
      A.panel(ctx, 58, 40, 204, 102, { fill: '#101624' });
      F.draw(ctx, 'PAUSED', 160, 48, { align: 'center', scale: 2, color: P.gold, outline: true, outlineColor: '#05070d', shadow: 1 });
      rect(ctx, 70, 66, 180, 1, P.edge);
      F.draw(ctx, 'HAUL ' + fmt(r.haul) + ' · KILLS ' + r.kills + ' · ' + fmtTime(r.elapsed), 160, 71, {
        align: 'center', color: P.dim,
      });

      const b1 = this.addButton('pauseResume', 94, 86, 132, 17, () => this.resume());
      const hov1 = this.hoverId === b1.id;
      const b2 = this.addButton('pauseAbandon', 94, 107, 132, 17, () => this.abandonRaid());
      const hov2 = this.hoverId === b2.id;
      A.button(ctx, 94, 86, 132, 17, 'RESUME [ESC]', hov1 ? 'hover' : (hov2 ? 'normal' : 'selected'), { accent: P.green });
      A.button(ctx, 94, 107, 132, 17, 'ABANDON RAID [X]', hov2 ? 'hover' : 'normal', { accent: P.red });
      F.draw(ctx, this.hasRaidGear() ? 'FORFEITS HAUL AND GEAR' : 'FORFEITS CURRENT HAUL', 160, 130, { align: 'center', color: P.faint });
    },

    drawResults(ctx) {
      const res = this.results;
      if (!res) return;
      const t = this.time, ok = res.extracted;
      const main = ok ? P.green : P.red;
      A.drawTitleBackdrop(ctx, t);
      rect(ctx, 0, 0, VW, VH, 'rgba(4,6,14,0.62)');

      const title = ok ? 'EXTRACTED' : 'SIGNAL LOST';
      F.draw(ctx, title, 160, 8, {
        align: 'center', scale: 3, color: main, outline: true, outlineColor: '#05070d', shadow: 1, shadowColor: '#03050b',
      });
      const sub = ok
        ? (res.guns ? 'HAUL AND GUNS SENT TO YOUR STASH.' : 'HAUL SENT TO YOUR STASH. SELL IT AT THE HUB.')
        : 'KILLED BY ' + res.cause + (res.gearLost ? '. HAUL AND GEAR LOST.' : '. YOUR HAUL WAS LOST.');
      F.draw(ctx, sub, 160, 33, { align: 'center', color: ok ? P.bone : P.dim, shadow: 1 });
      // Corner accents around the heading.
      rect(ctx, 40, 12, 2, 20, main);
      rect(ctx, 40, 12, 10, 2, main);
      rect(ctx, 278, 12, 2, 20, main);
      rect(ctx, 270, 30, 10, 2, main);

      A.panel(ctx, 34, 44, 252, 96, { fill: '#0d1422', alpha: 0.97 });
      // Left column: haul + stats.
      F.draw(ctx, ok ? 'HAUL STASHED' : 'HAUL LOST', 46, 51, { color: P.dim });
      const amount = (ok ? '+' : '-') + fmt(ok ? res.haul : res.lost);
      F.draw(ctx, amount, 46, 60, { scale: 2, color: main, shadow: 1, outline: true, outlineColor: '#05070d' });
      if (res.newBest) {
        F.draw(ctx, '★ NEW BEST HAUL', 46, 77, { color: P.gold, shadow: 1 });
      }
      rect(ctx, 46, 87, 106, 1, '#23314a');
      const acc = res.shots > 0 ? Math.min(100, Math.round((100 * res.hits) / res.shots)) : 0;
      const zoneName = res.zoneName || 'WASTELAND';
      const rows = [
        ['KILLS', fmt(res.kills)],
        ['TIME', fmtTime(res.time)],
        ['ACCURACY', acc + '%'],
        ['ZONE', zoneName],
      ];
      if (res.mapName) rows.push(['MAP', res.mapName]);
      for (let i = 0; i < rows.length; i++) {
        const y = 90 + i * 9;
        F.draw(ctx, rows[i][0], 46, y, { color: P.faint });
        F.draw(ctx, rows[i][1], 159, y, { align: 'right', color: P.bone });
      }

      rect(ctx, 164, 51, 1, 83, '#23314a');

      // Right column: top salvage.
      F.draw(ctx, 'TOP SALVAGE', 168, 51, { color: P.dim });
      if (!res.items.length) {
        F.draw(ctx, 'NOTHING LOOTED', 168, 64, { color: P.faint });
      } else {
        for (let i = 0; i < res.items.length && i < 5; i++) {
          const it = res.items[i];
          const y = 64 + i * 10;
          F.draw(ctx, it.name, 168, y, { color: it.color });
          F.draw(ctx, fmt(it.value), 276, y, { align: 'right', color: P.gold });
        }
        if (res.itemCount > 5) F.draw(ctx, '+ ' + (res.itemCount - 5) + ' MORE ITEMS', 168, 64 + 50, { color: P.faint });
      }
      F.draw(ctx, 'ITEMS ' + fmt(res.itemCount), 168, 128, { color: P.faint });
      if (res.guns) F.draw(ctx, 'GUNS +' + res.guns, 276, 128, { align: 'right', color: P.teal });

      F.draw(ctx, 'SALVAGE ' + fmt(res.salvage) + ' · STASH ' + fmt(res.stash) + ' · BEST HAUL ' + fmt(res.best), 160, 144, {
        align: 'center', color: P.dim, shadow: 1,
      });

      const b1 = this.addButton('resRedeploy', 46, 152, 104, 16, () => this.redeploy());
      const hov1 = this.hoverId === b1.id;
      const b2 = this.addButton('resHub', 158, 152, 116, 16, () => this.returnToMenu());
      const hov2 = this.hoverId === b2.id;
      A.button(ctx, 46, 152, 104, 16, 'REDEPLOY [R]', hov1 ? 'hover' : (hov2 ? 'normal' : 'selected'), { accent: P.amber });
      A.button(ctx, 158, 152, 116, 16, 'RETURN TO HUB', hov2 ? 'hover' : 'normal', { accent: P.teal });
      F.draw(ctx, '[ENTER] REDEPLOY AGAIN  ·  [ESC] RETURN TO HUB', 160, 171, { align: 'center', color: P.faint });
    },
  });
})();
