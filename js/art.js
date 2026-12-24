/* 8-Bit Raider — pixel art sprites & UI helpers (drawn in 320x180 logical units and refined by HiRes) */
(function () {
  'use strict';

  const F = window.Font;
  const P = window.GameData.PAL;
  const { snap, sprite } = window.HiRes;
  const TAU = Math.PI * 2;

  function R(ctx, x, y, w, h, col) {
    ctx.fillStyle = col;
    ctx.fillRect(x, y, w, h);
  }

  /** Filled box with its corner pixels trimmed. */
  function box(ctx, x, y, w, h, col) {
    ctx.fillStyle = col;
    ctx.fillRect(x + 0.5, y, w - 1, 0.5);
    ctx.fillRect(x, y + 0.5, w, h - 1);
    ctx.fillRect(x + 0.5, y + h - 0.5, w - 1, 0.5);
  }

  function shadow(ctx, sx, sy, rx, ry, alpha) {
    ctx.fillStyle = 'rgba(4,6,12,' + (alpha == null ? 0.4 : alpha) + ')';
    ctx.beginPath();
    ctx.ellipse(sx, sy, rx, ry, 0, 0, TAU);
    ctx.fill();
  }

  /* ---------------- Player ---------------- */

  function drawPlayer(ctx, sx, sy, p, t) {
    const gx = snap(sx), gy = snap(sy);
    shadow(ctx, gx, gy + 4, 6, 3, 0.42);
    const moving = p.moving;
    const stride = moving ? Math.sin(p.walkPhase) * 2 : 0;

    ctx.save();
    ctx.translate(gx, gy);
    ctx.rotate(p.angle || 0);

    // Feet / legs
    for (const side of [-1, 1]) {
      const off = side === -1 ? stride : -stride;
      const yy = side === -1 ? -4 : 1;
      sprite(ctx, 'leg' + side, off, yy, -6, -1, 9, 5, (c) => {
        const in1 = side === -1 ? 0 : 1;
        R(c, -5, 0, 4, 3, '#090c15');
        R(c, -4, in1, 3, 2, '#2d3a4e');
        R(c, -1, in1, 2, 2, '#546780');
      });
    }

    const wid = p.weaponId || 'smg';
    sprite(ctx, 'player' + wid, 0, 0, -9, -8, 28, 16, (ctx) => {
      // Backpack
      R(ctx, -8, -4, 4, 8, '#090c15');
      R(ctx, -7, -3, 2, 6, '#1d6c69');
      R(ctx, -7, -3, 1, 4, '#3fd0c9');
      R(ctx, -6, 2, 1, 1, '#f6a43a');

      // Torso
      R(ctx, -4, -5, 8, 10, '#090c15');
      R(ctx, -3, -4, 6, 8, '#c55f26');
      R(ctx, -3, -4, 4, 2, '#f09a3e');
      R(ctx, -3, 3, 6, 1, '#7b3219');
      R(ctx, -3, 1, 1, 2, '#8f4220');
      R(ctx, -2, -1, 2, 2, '#e8d9c2');

      // Shoulder pads
      R(ctx, -1, -6, 3, 2, '#090c15');
      R(ctx, 0, -5, 2, 1, '#8fa1b6');
      R(ctx, -1, 4, 3, 2, '#090c15');
      R(ctx, 0, 5, 2, 1, '#667890');

      // Arm
      R(ctx, 1, 1, 4, 3, '#090c15');
      R(ctx, 2, 1, 3, 2, '#a94c20');
      R(ctx, 2, 1, 2, 1, '#e88b38');

      // Gun
      if (wid === 'rifle') {
        R(ctx, 3, -1, 14, 3, '#090c15');
        R(ctx, 4, 0, 12, 1, '#7f90a7');
        R(ctx, 4, 0, 8, 1, '#cfdaea');
        R(ctx, 6, -2, 4, 2, '#090c15');
        R(ctx, 7, -2, 2, 1, '#3fd0c9');
        R(ctx, 15, 0, 2, 1, '#f4f1de');
      } else if (wid === 'shotgun') {
        R(ctx, 3, -2, 10, 5, '#090c15');
        R(ctx, 4, -1, 8, 1, '#aab9cb');
        R(ctx, 4, 1, 8, 1, '#75869c');
        R(ctx, 6, 2, 3, 1, '#e8752a');
        R(ctx, 11, -1, 2, 3, '#334054');
      } else if (wid === 'carbine') {
        R(ctx, 3, -1, 11, 3, '#090c15');
        R(ctx, 4, 0, 9, 1, '#8d9db5');
        R(ctx, 5, 0, 2, 1, '#6ee7ff');
        R(ctx, 9, 0, 2, 1, '#c77dff');
        R(ctx, 13, 0, 2, 1, '#f4f1de');
      } else {
        R(ctx, 3, -1, 9, 3, '#090c15');
        R(ctx, 4, 0, 7, 1, '#9aa9be');
        R(ctx, 4, 0, 4, 1, '#dbe5f0');
        R(ctx, 6, 1, 2, 2, '#2a3444');
        R(ctx, 11, 0, 2, 1, '#f4f1de');
      }

      // Helmet
      R(ctx, 0, -4, 6, 8, '#090c15');
      R(ctx, 1, -3, 4, 6, '#e9e4d2');
      R(ctx, 1, -3, 3, 1, '#fffbe9');
      R(ctx, 1, 2, 4, 1, '#b8b09d');
      R(ctx, 0, -2, 1, 4, '#b55522');
      R(ctx, 3, -1, 2, 2, '#237f84');
      R(ctx, 4, -1, 1, 1, '#9df6ee');
      R(ctx, 5, 0, 1, 1, '#3fd0c9');
    });

    ctx.restore();
  }

  /* ---------------- Scrapper ---------------- */

  function drawScrapper(ctx, sx, sy, p, t) {
    const gx = snap(sx), gy = snap(sy);
    shadow(ctx, gx, gy + 3, 7, 3, 0.4);
    ctx.save();
    ctx.translate(gx, gy);
    ctx.rotate(p.angle || 0);
    const hurt = p.hurt > 0;
    const white = hurt && Math.floor(t * 30) % 2 === 0;
    const body = white ? '#fff6e8' : '#556172';
    const hi = white ? '#ffffff' : '#91a2b6';
    const lo = white ? '#e8d7c9' : '#2d3643';
    const stripe = white ? '#ffffff' : '#e8752a';
    const core = white ? '#ffffff' : '#ef4b4b';
    const step = Math.sin(p.walkPhase || 0) * 2;

    // Legs (top and bottom pairs, scuttling)
    for (const side of [-1, 1]) {
      for (let i = 0; i < 2; i++) {
        const lx = i === 0 ? -4 : 1;
        const lift = Math.sin((p.walkPhase || 0) + i * 2.1 + (side > 0 ? 1.4 : 0)) * 1.5;
        const ly = side < 0 ? -8 : 5;
        sprite(ctx, 'scleg' + side, lx + lift, ly, -1, -1, 5, 6, (c) => {
          R(c, 0, 0, 3, 4, '#090c15');
          R(c, 1, side < 0 ? 0 : 1, 1, 2, '#8392a6');
        });
      }
    }

    const biteL = Math.round(Math.sin(t * 4)), biteR = Math.round(Math.sin(t * 4 + 2));
    sprite(ctx, 'scrapper' + white + biteL + biteR, 0, 0, -8, -9, 20, 18, (ctx) => {
      // Body outline
      R(ctx, -7, -4, 12, 8, '#090c15');
      R(ctx, -6, -5, 10, 10, '#090c15');
      R(ctx, -5, -6, 8, 12, '#090c15');
      R(ctx, -6, -4, 10, 8, body);
      R(ctx, -5, -5, 8, 10, body);
      R(ctx, -5, -5, 7, 2, hi);
      R(ctx, -5, -5, 2, 5, hi);
      R(ctx, -4, 3, 8, 2, lo);
      R(ctx, 1, -5, 2, 10, stripe);
      R(ctx, 1, -2, 2, 2, lo);
      R(ctx, -4, -1, 3, 2, lo);

      // Pincers
      for (const side of [-1, 1]) {
        const py = side < 0 ? -7 : 3;
        const bite = side < 0 ? biteL : biteR;
        R(ctx, 3, py + 2, 4, 4, '#090c15');
        R(ctx, 4, py + 3, 5, 2, side < 0 ? hi : body);
        R(ctx, 8, py + 2 + bite, 3, 2, '#090c15');
        R(ctx, 8, py + 3 + bite, 2, 1, side < 0 ? stripe : lo);
        R(ctx, 7, py + (side < 0 ? 5 : 0), 2, 2, '#090c15');
      }

      // Eye
      R(ctx, 2, -2, 4, 4, '#090c15');
      R(ctx, 3, -1, 2, 2, core);
      R(ctx, 3, -1, 1, 1, white ? '#ffffff' : '#ffd166');
    });

    ctx.restore();
  }

  /* ---------------- Wasp ---------------- */

  function drawWaspBody(ctx, sx, sy, p, t, ghost) {
    const gx = snap(sx), gy = snap(sy);
    if (!ghost) shadow(ctx, gx + 2, gy + 7, 6, 2, 0.28);
    ctx.save();
    ctx.translate(gx, gy);
    ctx.rotate(p.angle || 0);
    if (ghost) ctx.globalAlpha = 0.35;
    const hurt = p.hurt > 0;
    const white = hurt && Math.floor(t * 30) % 2 === 0;
    const body = white ? '#fff6e8' : '#4e5b6d';
    const hi = white ? '#ffffff' : '#9db0c6';
    const lo = white ? '#ead9cb' : '#28313e';
    const rotor = 3 + Math.round(Math.sin(t * 46 + (p.seed || 0)) * 2);

    sprite(ctx, 'wasp' + white + rotor, 0, 0, -9, -9, 20, 18, (ctx) => {
      // Rotor blades (perpendicular to facing)
      R(ctx, -rotor - 2, -8, rotor * 2 + 4, 1, 'rgba(160,180,205,0.55)');
      R(ctx, -1, -8, 2, 1, '#0b0e17');
      R(ctx, -rotor - 2, 7, rotor * 2 + 4, 1, 'rgba(160,180,205,0.55)');
      R(ctx, -1, 7, 2, 1, '#0b0e17');
      R(ctx, 0, -7, 1, 2, '#384556');
      R(ctx, 0, 5, 1, 2, '#384556');

      // Body
      R(ctx, -6, -3, 10, 6, '#090c15');
      R(ctx, -5, -4, 8, 8, '#090c15');
      R(ctx, -4, -3, 7, 6, body);
      R(ctx, -3, -4, 5, 8, body);
      R(ctx, -3, -4, 5, 2, hi);
      R(ctx, -4, 2, 6, 1, lo);
      R(ctx, -4, -1, 2, 2, white ? '#fff' : '#e8752a');

      // Stinger / gun
      R(ctx, 3, -1, 5, 2, '#090c15');
      R(ctx, 4, -1, 3, 1, '#93a3b8');
      R(ctx, 8, -1, 2, 1, '#f6a43a');

      // Eye
      R(ctx, 1, -2, 4, 4, '#090c15');
      R(ctx, 2, -1, 2, 2, white ? '#ffffff' : '#ef4b4b');
      R(ctx, 2, -1, 1, 1, '#ffd166');
    });

    ctx.restore();
  }

  /* ---------------- Sentinel ---------------- */

  function drawSentinel(ctx, sx, sy, p, t) {
    const gx = snap(sx), gy = snap(sy);
    shadow(ctx, gx, gy + 5, 11, 5, 0.45);
    const hurt = p.hurt > 0;
    const white = hurt && Math.floor(t * 30) % 2 === 0;
    const hull = white ? '#fff6e8' : '#4a5667';
    const hi = white ? '#ffffff' : '#7e90a5';
    const lo = white ? '#e5d3c5' : '#252e3a';
    const hazard = white ? '#ffffff' : '#d98b35';

    ctx.save();
    ctx.translate(gx, gy);
    ctx.rotate(p.angle || 0);
    const stomp = Math.sin(p.walkPhase || 0);

    // Feet (stomping walker)
    for (const side of [-1, 1]) {
      for (let i = -1; i <= 1; i += 2) {
        const fx = i * 5 + stomp * i * 1.5;
        const fy = side < 0 ? -12 : 8;
        sprite(ctx, 'foot' + side + white, fx, fy, -4, -1, 8, 6, (c) => {
          R(c, -3, 0, 6, 4, '#090c15');
          R(c, -2, side < 0 ? 1 : 0, 4, 2, '#3a4658');
          R(c, -1, side < 0 ? 1 : 0, 2, 1, hi);
        });
      }
    }

    sprite(ctx, 'hull' + white, 0, 0, -11, -11, 22, 22, (ctx) => {
      // Hull outline
      R(ctx, -10, -5, 20, 10, '#090c15');
      R(ctx, -7, -8, 14, 16, '#090c15');
      R(ctx, -5, -10, 10, 20, '#090c15');
      R(ctx, -9, -4, 18, 8, hull);
      R(ctx, -6, -7, 12, 14, hull);
      R(ctx, -4, -9, 8, 18, hull);
      R(ctx, -8, -4, 16, 2, hi);
      R(ctx, -5, -7, 10, 2, hi);
      R(ctx, -5, -8, 2, 8, hi);
      R(ctx, -7, 4, 14, 2, lo);
      R(ctx, -4, 6, 8, 2, lo);
      R(ctx, 4, -4, 2, 7, lo);
      // hazard chevrons on the sides
      R(ctx, -9, -1, 2, 3, hazard);
      R(ctx, -6, 5, 3, 2, hazard);
      R(ctx, 5, -7, 2, 2, hazard);
      // armor rivets
      R(ctx, -7, -3, 1, 1, hi); R(ctx, -7, 2, 1, 1, lo);
      R(ctx, 6, 2, 1, 1, hi);
    });
    // Exposed power core at the back: the weak spot
    const beat = Math.sin(t * 5 + (p.seed || 0)) > 0;
    R(ctx, -12, -3, 4, 6, '#090c15');
    R(ctx, -11.5, -2.5, 3, 5, beat ? '#e6b8ff' : '#c77dff');
    R(ctx, -11, -1, 2, 2, '#ffffff');

    // Turret aims independently
    ctx.save();
    ctx.rotate((p.aimAngle || 0) - (p.angle || 0));
    sprite(ctx, 'turret' + white, 0, 0, -6, -6, 23, 12, (ctx) => {
      R(ctx, -5, -5, 10, 10, '#090c15');
      R(ctx, -4, -4, 8, 8, white ? '#fff6e8' : '#627286');
      R(ctx, -3, -4, 6, 2, hi);
      R(ctx, -4, 2, 7, 2, lo);
      R(ctx, -3, -1, 2, 2, white ? '#ffffff' : '#f6a43a');
      // heavy cannon
      R(ctx, 2, -3, 13, 6, '#090c15');
      R(ctx, 3, -2, 11, 2, white ? '#ffffff' : '#8b9db4');
      R(ctx, 3, 0, 10, 1, lo);
      R(ctx, 4, -2, 6, 1, hi);
      R(ctx, 12, -2, 3, 4, '#2a3342');
      R(ctx, 13, -1, 1, 2, '#0b0e17');
    });
    ctx.restore();

    ctx.restore();
  }

  /* ---------------- Bullets ---------------- */

  function drawPlayerBullet(ctx, x, y, b) {
    ctx.save();
    ctx.fillStyle = b.color || '#ffe08a';
    const len = b.pierce > 0 ? 6 : 4;
    const nx = b.vx / (Math.hypot(b.vx, b.vy) || 1), ny = b.vy / (Math.hypot(b.vx, b.vy) || 1);
    ctx.translate(x, y);
    ctx.rotate(Math.atan2(ny, nx));
    ctx.globalAlpha = 0.35;
    ctx.fillRect(-len - 4, -1.5, len + 4, 3);
    ctx.globalAlpha = 1;
    ctx.fillRect(-len, -1, len, 2);
    ctx.fillStyle = '#fffbe8';
    ctx.fillRect(-1.5, -0.5, 2.5, 1);
    ctx.restore();
  }

  function drawEnemyBullet(ctx, x, y, t, seed) {
    const px = snap(x), py = snap(y);
    const flick = Math.floor(t * 16 + (seed || 0)) % 3;
    const dot = (dx, rad, col) => {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(px + dx, py + dx, rad, 0, TAU);
      ctx.fill();
    };
    dot(0, 3, 'rgba(239,75,75,0.28)');
    dot(0, 1.9, '#ef4b4b');
    dot(-0.4, 1.2, '#ffb347');
    dot(-0.2, 0.6, flick === 0 ? '#fffbe8' : '#ffd166');
  }

  /* ---------------- Crates / pickups ---------------- */

  const CRATE_STYLES = {
    1: { body: '#7e5430', lid: '#a8713c', hi: '#d39a51', band: '#3e2b1f', latch: '#f0c36a', trim: '#a89272' },
    2: { body: '#3b5268', lid: '#4e718d', hi: '#81a8c6', band: '#1c2a3a', latch: '#3fd0c9', trim: '#9cb3c9' },
    3: { body: '#573a69', lid: '#7a4f90', hi: '#b78ccc', band: '#281936', latch: '#ffd166', trim: '#e3c8f5' },
  };

  /* Locked vault: wider than a normal crate, dark steel with gold bands and a keyhole. */
  function drawVault(ctx, sx, sy, crate, t) {
    const gx = snap(sx), gy = snap(sy);
    shadow(ctx, gx, gy + 7, 9, 2, 0.42);
    sprite(ctx, 'vault' + (crate.opened ? 'o' : ''), gx, gy, -11, -10, 22, 19, (ctx, gx, gy) => {
      if (crate.opened) {
        R(ctx, gx - 9, gy - 9, 18, 6, '#090c15');
        R(ctx, gx - 8, gy - 8, 16, 4, '#4a3d6b');
        R(ctx, gx - 8, gy - 8, 16, 1, '#ffd166');
      }
      R(ctx, gx - 10, gy - 7 + (crate.opened ? 4 : 0), 20, crate.opened ? 11 : 15, '#090c15');
      if (crate.opened) {
        R(ctx, gx - 9, gy - 2, 18, 9, '#2b2540');
        R(ctx, gx - 8, gy - 2, 16, 4, '#11101a');
      } else {
        R(ctx, gx - 9, gy - 6, 18, 13, '#3a3157');
        R(ctx, gx - 9, gy - 6, 18, 4, '#54467c');
        R(ctx, gx - 9, gy - 6, 18, 1, '#a48fd8');
        R(ctx, gx - 9, gy - 2, 18, 1, '#141120');
      }
      const top = crate.opened ? gy - 2 : gy - 6, h = crate.opened ? 9 : 13;
      R(ctx, gx - 8, top, 2, h, '#ffd166');
      R(ctx, gx + 6, top, 2, h, '#ffd166');
      R(ctx, gx - 8, gy + 5, 2, 2, '#a8752a');
      R(ctx, gx + 6, gy + 5, 2, 2, '#a8752a');
      if (!crate.opened) {
        R(ctx, gx - 4, gy - 4, 8, 9, '#090c15');
        R(ctx, gx - 3, gy - 3, 6, 7, '#ffd166');
        R(ctx, gx - 1, gy - 2, 2, 2, '#090c15');
        R(ctx, gx - 1, gy, 2, 3, '#090c15');
      }
    });
    const glint = (t * 2) % 9;
    if (!crate.opened && glint < 6) R(ctx, gx - 6 + snap(glint * 2), gy - 6, 1, 1, 'rgba(255,255,255,0.8)');
  }

  function drawCrate(ctx, sx, sy, crate, t) {
    if (crate.kind === 'vault') { drawVault(ctx, sx, sy, crate, t); return; }
    const gx = snap(sx), gy = snap(sy);
    const weapon = crate.kind === 'weapon';
    const st = weapon
      ? { body: '#1d4855', lid: '#2b6e7d', hi: '#6ad6cf', band: '#0e262e', latch: '#ffd166', trim: '#9fe9e2' }
      : CRATE_STYLES[crate.tier] || CRATE_STYLES[1];
    shadow(ctx, gx, gy + 6, 7, 2, 0.38);

    const look = 'crate' + (weapon ? 'w' : crate.tier) + (crate.opened ? 'o' : '');
    sprite(ctx, look, gx, gy, -8, -8, 16, 15, (ctx, gx, gy) => {
      if (crate.opened) {
        // Open crate: lid flipped back, dark interior
        R(ctx, gx - 7, gy - 7, 14, 5, '#090c15');
        R(ctx, gx - 6, gy - 6, 12, 3, '#2c3544');
        R(ctx, gx - 5, gy - 7, 10, 1, st.lid);
        R(ctx, gx - 7, gy - 2, 14, 8, '#090c15');
        R(ctx, gx - 6, gy - 1, 12, 6, st.body);
        R(ctx, gx - 6, gy - 1, 12, 2, '#11161f');
        R(ctx, gx - 6, gy + 4, 12, 1, st.band);
        R(ctx, gx - 7, gy - 2, 2, 8, st.band);
        R(ctx, gx + 5, gy - 2, 2, 8, st.band);
        R(ctx, gx - 2, gy + 2, 4, 2, st.latch);
      } else {
        // Closed crate
        R(ctx, gx - 7, gy - 6, 14, 12, '#090c15');
        R(ctx, gx - 6, gy - 5, 12, 10, st.body);
        R(ctx, gx - 6, gy - 5, 12, 4, st.lid);
        R(ctx, gx - 6, gy - 5, 12, 1, st.hi);
        R(ctx, gx - 5, gy - 4, 4, 1, st.hi);
        R(ctx, gx - 6, gy - 1, 12, 1, '#141a24');
        // corner bands / trim
        R(ctx, gx - 6, gy - 5, 2, 10, st.trim);
        R(ctx, gx + 4, gy - 5, 2, 10, st.trim);
        R(ctx, gx - 7, gy + 3, 2, 3, st.band);
        R(ctx, gx + 5, gy + 3, 2, 3, st.band);
        // latch
        R(ctx, gx - 2, gy - 2, 4, 4, '#090c15');
        R(ctx, gx - 1, gy - 1, 2, 2, st.latch);
        if (weapon) {
          // little gun glyph on the lid
          R(ctx, gx - 3, gy - 4, 7, 2, '#d7f4ef');
          R(ctx, gx + 3, gy - 4, 2, 1, '#ffd166');
          R(ctx, gx - 1, gy - 2, 2, 1, '#9fe9e2');
        } else {
          // tier pips
          for (let i = 0; i < crate.tier; i++) {
            R(ctx, gx - 1 + i * 3 - (crate.tier - 1), gy - 3, 2, 1, st.latch);
          }
        }
      }
    });
    // glint that travels across the lid
    const glint = (t * 2 + (crate.x || 0)) % 7;
    if (!crate.opened && glint < 4) R(ctx, gx - 4 + snap(glint), gy - 5, 1, 1, 'rgba(255,255,255,0.7)');
  }

  function drawWeaponIcon(ctx, cx, cy, wid, color) {
    const dark = '#090c15';
    sprite(ctx, 'gun' + wid + color, snap(cx), snap(cy), -10, -4, 21, 8, (ctx, x, y) => {
      if (wid === 'rifle') {
        R(ctx, x - 9, y - 2, 19, 4, dark);
        R(ctx, x - 8, y - 1, 16, 2, color);
        R(ctx, x - 8, y - 1, 10, 1, '#eef7e9');
        R(ctx, x - 3, y - 3, 5, 2, dark);
        R(ctx, x - 2, y - 3, 3, 1, '#3fd0c9');
        R(ctx, x + 8, y - 1, 2, 1, '#ffffff');
        R(ctx, x - 1, y + 1, 2, 2, dark);
      } else if (wid === 'shotgun') {
        R(ctx, x - 8, y - 3, 16, 6, dark);
        R(ctx, x - 7, y - 2, 13, 2, color);
        R(ctx, x - 7, y + 1, 12, 1, '#71849b');
        R(ctx, x - 7, y - 2, 8, 1, '#e8f7ff');
        R(ctx, x - 4, y + 2, 4, 1, '#ffd166');
        R(ctx, x + 6, y - 2, 2, 4, '#3e4c60');
      } else if (wid === 'carbine') {
        R(ctx, x - 8, y - 2, 17, 4, dark);
        R(ctx, x - 7, y - 1, 14, 2, color);
        R(ctx, x - 6, y - 1, 5, 1, '#f3dcff');
        R(ctx, x + 1, y - 1, 3, 1, '#6ee7ff');
        R(ctx, x + 6, y - 1, 2, 1, '#ffffff');
        R(ctx, x - 1, y + 1, 2, 2, dark);
      } else {
        R(ctx, x - 6, y - 2, 13, 4, dark);
        R(ctx, x - 5, y - 1, 10, 2, color);
        R(ctx, x - 5, y - 1, 6, 1, '#f4f0e4');
        R(ctx, x - 1, y + 1, 2, 2, dark);
        R(ctx, x + 5, y - 1, 2, 1, '#ffffff');
      }
    });
  }

  function drawWeaponPickup(ctx, sx, sy, wid, color, t) {
    const gx = snap(sx), gy = snap(sy);
    const bob = snap(Math.sin(t * 3.5) * 1.5);
    const pulse = 0.3 + 0.2 * (0.5 + 0.5 * Math.sin(t * 5));
    // rarity beam
    ctx.fillStyle = 'rgba(255,255,255,' + (pulse * 0.25) + ')';
    ctx.fillRect(gx - 8, gy - 12, 16, 22);
    ctx.fillStyle = 'rgba(255,255,255,' + (pulse * 0.5) + ')';
    ctx.fillRect(gx - 5, gy - 12, 10, 22);
    shadow(ctx, gx, gy + 6, 7, 2, 0.4);
    // base
    R(ctx, gx - 6, gy + 3, 12, 4, '#090c15');
    R(ctx, gx - 5, gy + 3, 10, 2, '#425168');
    R(ctx, gx - 5, gy + 3, 10, 1, color);
    // orbiting sparkles
    for (let i = 0; i < 3; i++) {
      const a = t * 2 + i * 2.1;
      R(ctx, gx + snap(Math.cos(a) * 8), gy - 2 + snap(Math.sin(a) * 3), 1, 1, color);
    }
    // gun icon
    drawWeaponIcon(ctx, gx, gy - 2 + bob, wid, color);
    // rarity chevron above
    const ax = gx, ay = gy - 11 + bob;
    R(ctx, ax - 2, ay, 5, 1, '#090c15');
    R(ctx, ax - 1, ay + 1, 3, 1, color);
  }

  function drawPickup(ctx, sx, sy, p, t) {
    const gx = snap(sx), gy = snap(sy + Math.sin(t * 6 + (p.seed || 0) * 6) * 1.2);
    shadow(ctx, gx, snap(sy) + 4, 3, 1, 0.3);
    const look = p.type === 'ammo' ? 'ammo' : 'chip' + p.color;
    const paint = (ctx, gx, gy) => {
      if (p.type === 'ammo') {
        R(ctx, gx - 3, gy - 3, 7, 6, '#090c15');
        R(ctx, gx - 2, gy - 2, 5, 4, '#c99536');
        R(ctx, gx - 2, gy - 2, 5, 1, '#ffe08a');
        R(ctx, gx - 1, gy - 1, 1, 2, '#fff6cf');
        R(ctx, gx + 1, gy - 1, 1, 2, '#fff6cf');
        R(ctx, gx - 2, gy + 1, 5, 1, '#7a5720');
      } else if (p.type === 'med') {
        R(ctx, gx - 4, gy - 3, 8, 7, '#090c15');
        R(ctx, gx - 3, gy - 2, 6, 5, '#f4f1de');
        R(ctx, gx - 3, gy - 2, 6, 1, '#ffffff');
        R(ctx, gx - 1, gy - 1, 2, 3, '#ef4b4b');
        R(ctx, gx - 2, gy, 4, 1, '#ef4b4b');
      } else {
        const col = p.color || '#ffd166';
        // colored gem / scrap chip with highlight
        R(ctx, gx - 3, gy - 2, 6, 5, '#090c15');
        R(ctx, gx - 2, gy - 3, 4, 1, '#090c15');
        R(ctx, gx - 2, gy - 2, 4, 3, col);
        R(ctx, gx - 2, gy + 1, 4, 1, '#090c15');
        R(ctx, gx - 1, gy - 2, 2, 1, '#ffffff');
        R(ctx, gx + 1, gy - 1, 1, 1, 'rgba(0,0,0,0.3)');
      }
    };
    if (p.type === 'med') paint(ctx, gx, gy); // refining would round the cross into a dot
    else sprite(ctx, look, gx, gy, -5, -4, 10, 9, paint);
  }

  /* ---------------- Backpack item icons ---------------- */

  // 10x10 maps: # item colour, + highlight, - shade, o dark detail
  const ITEM_ICONS = {
    'SCRAP METAL': ['..........', '...++##...', '..+####...', '.+##o###..', '.####-##+.', '..##--###.', '.+#####o#.', '.###-###-.', '..--.---..', '..........'],
    'WIRE BUNDLE': ['..++++....', '.+####+...', '+#-..-#+..', '##....##..', '##.++.##..', '-#+##+#-..', '.-####-#..', '...--..##.', '........##', '.........+'],
    'RIG GEL': ['...oooo...', '...++++...', '....##....', '..++####..', '.+#####-..', '.+++###--.', '.######--.', '.######--.', '..#####-..', '...----...'],
    'CIRCUIT BOARD': ['.o.o.o.o..', '++++++++++', '+###oo###-', '+#+#oo#+#-', '+###oo###-', '+#+++####-', '+###+#oo#-', '+#o#++oo#-', '----------', '.o.o.o.o..'],
    'SERVO MOTOR': ['...+..+...', '.+######-.', '..##oo##..', '+##o++o##-', '.#o+##+o#.', '.#o+##+o#.', '+##o++o##-', '..##oo##..', '.+######-.', '...-..-...'],
    'ARC ALLOY': ['..........', '....++++++', '...+#####-', '..+#####--', '.++++++---', '.######--.', '.######-..', '.------...', '..........', '..........'],
    'MACHINE CORE': ['...oooo...', '..o####o..', '.o#++###o.', 'o#++####-o', 'o#+##o##-o', 'o####oo#-o', 'o######--o', '.o#####-o.', '..o---oo..', '...oooo...'],
    'FOUNDRY KEY': ['..++++....', '.+#..#+...', '.##..##...', '.-####-...', '...##.....', '...##.....', '...####...', '...##-....', '...####...', '...---....'],
    'VOLT GRENADE': ['...oooo...', '...o++o.+.', '....oo..+.', '..++++##..', '.++#oo##-.', '.+#o++o#-.', '.+#o++o#-.', '.###oo#--.', '..##---...', '..........'],
    'MOLOTOV': ['....+.....', '...+++....', '....+.....', '....oo....', '....##....', '...+##-...', '..+####-..', '..+oooo-..', '..+####-..', '..------..'],
    'WEAPON PARTS': ['..........', '++++++++..', '#########+', '#oo####---', '######....', '-##o#.....', '.##.#.....', '.###......', '.---......', '..........'],
    'ARC PLATING': ['+++++++++.', '+#######-.', '+#o###o#-.', '+#######-.', '+###+###-.', '.+##+##-..', '.+#o##o-..', '..+###-...', '...+#-....', '....-.....'],
  };
  const FALLBACK_ICON = ['..........', '...++++...', '..+####-..', '.+######-.', '.+######-.', '.+######-.', '.+######-.', '..+####-..', '...----...', '..........'];

  /** Draw a 20x20 item icon with a dark outline; unknown items get a generic chip. */
  function drawItemIcon(ctx, x, y, name, color) {
    const map = ITEM_ICONS[name] || FALLBACK_ICON;
    const paint = (outline) => (c) => {
      for (let r = 0; r < map.length; r++) {
        for (let i = 0; i < map[r].length; i++) {
          const k = map[r][i];
          if (k === '.') continue;
          R(c, i, r, 1, 1, outline ? '#05070d' : (k === 'o' ? '#1b2230' : color));
          if (!outline && k === '+') R(c, i, r, 1, 1, 'rgba(255,255,255,0.45)');
          else if (!outline && k === '-') R(c, i, r, 1, 1, 'rgba(5,7,13,0.4)');
        }
      }
    };
    // One pixel per map cell, refined, then drawn at two logical units per cell.
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(2, 2);
    for (let oy = -1; oy <= 1; oy++) {
      for (let ox = -1; ox <= 1; ox++) if (ox || oy) sprite(ctx, 'itemEdge' + name, ox / 2, oy / 2, -1, -1, 12, 12, paint(true), 1);
    }
    sprite(ctx, 'item' + name + color, 0, 0, -1, -1, 12, 12, paint(false), 1);
    ctx.restore();
  }

  /* ---------------- UI primitives ---------------- */

  function panel(ctx, x, y, w, h, opts) {
    opts = opts || {};
    ctx.save();
    if (opts.alpha != null) ctx.globalAlpha = opts.alpha;
    if (opts.shadow !== false) R(ctx, x + 2, y + 2, w, h, 'rgba(0,0,0,0.45)');
    const fill = opts.fill || P.panel;
    const edge = opts.edge || P.edge;
    box(ctx, x, y, w, h, '#060912');
    box(ctx, x + 1, y + 1, w - 2, h - 2, edge);
    R(ctx, x + 2, y + 2, w - 4, h - 4, fill);
    // inner highlight / shade
    R(ctx, x + 2, y + 2, w - 4, 1, opts.hi || P.panelHi);
    R(ctx, x + 2, y + h - 4, w - 4, 2, 'rgba(0,0,0,0.22)');
    if (opts.rivets !== false) {
      R(ctx, x + 3, y + 3, 1, 1, P.edgeHi);
      R(ctx, x + w - 4, y + 3, 1, 1, P.edgeHi);
      R(ctx, x + 3, y + h - 4, 1, 1, P.faint);
      R(ctx, x + w - 4, y + h - 4, 1, 1, P.faint);
    }
    ctx.restore();
  }

  function button(ctx, x, y, w, h, label, state, opts) {
    opts = opts || {};
    const selected = state === 'selected' || state === 'hover';
    const disabled = state === 'disabled';
    const pressed = state === 'pressed';
    const accent = disabled ? P.faint : (opts.accent || P.amber);
    const fill = disabled ? '#121722' : (selected ? '#3b2b22' : '#1a2233');
    const edge = disabled ? '#2a3447' : (selected ? accent : '#4a5c7b');
    box(ctx, x, y, w, h, '#060912');
    box(ctx, x + 1, y + 1, w - 2, h - 2, edge);
    R(ctx, x + 2, y + 2, w - 4, h - 4, fill);
    R(ctx, x + 2, y + 2, w - 4, 1, selected ? '#ffd9a0' : (disabled ? '#1a2231' : '#2a3750'));
    R(ctx, x + 2, y + h - 4, w - 4, 2, 'rgba(0,0,0,0.28)');
    if (selected) {
      R(ctx, x + 4, y + 4, 2, h - 8, accent);
      R(ctx, x + w - 6, y + 4, 2, h - 8, accent);
    }
    const ty = y + Math.round((h - 7) / 2) + (pressed ? 1 : 0);
    F.draw(ctx, label, x + w / 2 + (selected ? 0 : 0), ty, {
      scale: opts.scale || 1, align: 'center',
      color: disabled ? P.faint : (selected ? '#fff3d0' : P.bone),
      shadow: 1, shadowColor: '#060912',
      outline: selected ? accent : null, outlineColor: '#1c130b',
    });
    if (opts.sub) {
      F.draw(ctx, opts.sub, x + w / 2, ty + 11, { scale: 1, align: 'center', color: disabled ? P.faint : P.dim });
    }
  }

  function keycap(ctx, x, y, label, opts) {
    opts = opts || {};
    const s = opts.scale || 1;
    const w = Math.max(11, F.width(label, s) + 6);
    box(ctx, x, y + 1, w, 11 * s, '#05070d');
    box(ctx, x, y, w, 10 * s, P.bone);
    R(ctx, x + 0.5, y + 10 * s - 1, w - 1, 1, '#a9a58f');
    R(ctx, x + 1, y + 1, w - 2, 1, '#ffffff');
    F.draw(ctx, label, x + w / 2, y + Math.round((10 * s - 7 * s) / 2) - (s === 1 ? 1 : 0), { scale: s, align: 'center', color: '#11151f' });
    return w;
  }

  function drawMedgel(ctx, x, y, filled) {
    box(ctx, x, y, 8, 8, '#090c15');
    R(ctx, x + 1, y + 1, 6, 6, filled ? '#f4f1de' : '#2b3344');
    if (filled) {
      R(ctx, x + 3, y + 2, 2, 4, '#ef4b4b');
      R(ctx, x + 2, y + 3, 4, 2, '#ef4b4b');
      R(ctx, x + 1, y + 1, 2, 1, '#ffffff');
    } else {
      R(ctx, x + 1, y + 1, 6, 1, '#3c4860');
      R(ctx, x + 3, y + 3, 2, 2, '#3c4860');
    }
  }

  function drawZoneToast(ctx, text, sub, x, y, alpha) {
    if (alpha <= 0) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    const w = Math.max(F.width(text), F.width(sub, 1)) + 16;
    panel(ctx, x, y, w, 22, { alpha: 0.92, rivets: false });
    R(ctx, x + 4, y + 5, 2, 12, P.amber);
    F.draw(ctx, text, x + 10, y + 5, { color: P.gold, scale: 1, shadow: 1 });
    F.draw(ctx, sub, x + 10, y + 13, { color: P.dim, scale: 1 });
    ctx.restore();
  }

  function drawLogo(ctx, cx, top, t) {
    // 8-BIT badge
    const bw = 76, bh = 18, bx = cx - bw / 2, by = top - 5;
    R(ctx, bx, by, bw, bh, 'rgba(6,9,18,0.82)');
    R(ctx, bx, by, bw, 1, P.edge);
    R(ctx, bx, by + bh - 1, bw, 1, P.edge);
    R(ctx, bx, by, 1, bh, P.edge);
    R(ctx, bx + bw - 1, by, 1, bh, P.edge);
    F.draw(ctx, '8-BIT', cx, by + 2, { scale: 2, align: 'center', color: P.teal, spacing: 2 });
    R(ctx, bx - 22, by + 8, 14, 1, P.amber);
    R(ctx, bx - 26, by + 8, 3, 1, P.amber);
    R(ctx, bx + bw + 8, by + 8, 14, 1, P.amber);
    R(ctx, bx + bw + 23, by + 8, 3, 1, P.amber);

    // RAIDER big title
    const ty = top + 20;
    const scale = 5;
    const w = F.width('RAIDER', scale);
    const tx = cx - w / 2;
    // outer dark block shadow
    for (let i = 3; i >= 1; i--) {
      F.draw(ctx, 'RAIDER', tx + i + 2, ty + i + 2, { scale, color: '#03050b', spacing: 1 });
    }
    // thick outline
    F.draw(ctx, 'RAIDER', tx, ty, { scale, color: '#090c15', outline: true, outlineColor: '#1e0d12', spacing: 1 });
    // gradient fill
    F.draw(ctx, 'RAIDER', tx, ty, {
      scale, spacing: 1, rowColors: ['#fff4b8', '#ffe08a', '#ffd166', '#f8b044', '#f09132', '#df6e2c', '#b8462c'],
    });
    // white top glints on select letters
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    R(ctx, tx + 7, ty + 2, 6, 1, '#fffbe6');
    R(ctx, tx + 13, ty + 3, 2, 1, '#fffbe6');
    R(ctx, tx + 37, ty + 2, 8, 1, '#fffbe6');
    R(ctx, tx + 92, ty + 2, 8, 1, '#fffbe6');
    ctx.restore();
    // rivets in the corners of the R
    R(ctx, tx + 6, ty + 11, 1, 1, '#8a3b22');
    R(ctx, tx + 12, ty + 26, 1, 1, '#8a3b22');
    // sparkles
    const sparks = [[tx - 6, ty + 5, 0], [tx + w + 5, ty + 3, 1.9], [tx + w + 1, ty + 26, 3.4], [tx - 3, ty + 28, 4.8]];
    for (const [sx, sy, ph] of sparks) {
      const a = 0.5 + 0.5 * Math.sin(t * 3 + ph);
      if (a > 0.45) {
        R(ctx, sx - 2, sy, 5, 1, a > 0.8 ? '#fff6c8' : '#c9973f');
        R(ctx, sx, sy - 2, 1, 5, a > 0.8 ? '#fff6c8' : '#c9973f');
        R(ctx, sx, sy, 1, 1, '#ffffff');
      }
    }
  }

  function drawTitleBackdrop(ctx, t) {
    const W = 320, H = 180;
    // sky bands
    const bands = [
      [0, 14, '#070a19'], [14, 12, '#0b0d22'], [26, 12, '#11112b'], [38, 12, '#181533'],
      [50, 12, '#221938'], [62, 10, '#2f1c3b'], [72, 8, '#40243d'], [80, 8, '#5a2e3f'],
    ];
    const sky = ctx.createLinearGradient(0, 0, 0, 88);
    for (const [y, h, c] of bands) sky.addColorStop((y + h / 2) / 88, c);
    R(ctx, 0, 0, W, 100, sky); // down to the ruins, so no strip is left unpainted

    // stars
    for (let i = 0; i < 56; i++) {
      const x = Math.floor(((i * 73.13) % 1) * W);
      const y = Math.floor((((i * 37.77) % 1) * 78));
      const tw = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(t * (1 + (i % 5) * 0.35) + i));
      if (tw > 0.45) {
        ctx.fillStyle = i % 9 === 0 ? 'rgba(110,231,255,' + tw + ')' : 'rgba(244,241,222,' + (tw * 0.8) + ')';
        ctx.fillRect(x, y, i % 7 === 0 ? 2 : 1, 1);
      }
    }

    // striped setting sun
    const sx = 246, sy = 66, sr = 23;
    ctx.save();
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = '#ffcf6b'; ctx.fillRect(sx - sr, sy - sr, sr * 2, sr * 2);
    ctx.fillStyle = '#f6a43a'; ctx.fillRect(sx - sr, sy - 6, sr * 2, 8);
    ctx.fillStyle = '#ef7f36'; ctx.fillRect(sx - sr, sy + 2, sr * 2, 7);
    ctx.fillStyle = '#c9482e'; ctx.fillRect(sx - sr, sy + 9, sr * 2, 6);
    ctx.fillStyle = '#7e2f3d'; ctx.fillRect(sx - sr, sy + 15, sr * 2, 8);
    // horizontal cutout stripes
    ctx.fillStyle = '#2f1c3b';
    ctx.fillRect(sx - sr, sy + 3, sr * 2, 2);
    ctx.fillRect(sx - sr, sy + 9, sr * 2, 3);
    ctx.fillRect(sx - sr, sy + 15, sr * 2, 4);
    ctx.fillStyle = 'rgba(7,10,25,0.35)';
    ctx.fillRect(sx - 28, sy - 16, 22, 60);
    ctx.restore();

    // far mesas silhouette
    const mesa = (x, w, h, col) => {
      R(ctx, x, 100 - h, w, h, col);
      R(ctx, x + 3, 100 - h - 2, w - 6, 2, col);
    };
    mesa(0, 38, 12, '#1a1429'); mesa(30, 34, 7, '#1a1429'); mesa(64, 26, 16, '#1a1429');
    mesa(120, 44, 9, '#1a1429'); mesa(160, 30, 14, '#1a1429'); mesa(196, 50, 8, '#1a1429');
    mesa(262, 58, 13, '#1a1429');
    // tiny lights on distant ruins
    for (let i = 0; i < 12; i++) {
      const x = 10 + i * 26 + (i % 3) * 3, y = 93 + (i % 2) * 2;
      if ((Math.floor(t * 1.5) + i) % 5 !== 0) R(ctx, x, y, 1, 1, i % 4 === 0 ? '#3fd0c9' : '#f6a43a');
    }

    // mid ruins / relay tower silhouettes
    const mid = '#0f0d1e';
    R(ctx, 0, 100, W, 12, mid);
    // broken tower left
    R(ctx, 30, 70, 2, 32, mid); R(ctx, 26, 76, 10, 1, mid); R(ctx, 28, 82, 6, 1, mid); R(ctx, 32, 66, 1, 6, mid);
    const blink = Math.floor(t * 2) % 2 === 0;
    R(ctx, 32, 65, 2, 2, blink ? '#ef4b4b' : '#5d1f2b');
    // relay mast center-right
    R(ctx, 128, 80, 2, 22, mid); R(ctx, 121, 88, 16, 1, mid); R(ctx, 124, 84, 10, 1, mid);
    R(ctx, 129, 76, 1, 6, mid);
    // ruins right
    R(ctx, 270, 84, 18, 18, mid); R(ctx, 274, 80, 9, 4, mid); R(ctx, 290, 90, 22, 12, mid);
    R(ctx, 284, 96, 3, 6, mid); R(ctx, 297, 94, 4, 7, mid);
    // foreground ground
    R(ctx, 0, 108, W, H - 108, '#141222');
    R(ctx, 0, 108, W, 2, '#2a2033');
    R(ctx, 0, 114, W, 1, '#1d192b');
    // ground texture specks
    for (let i = 0; i < 60; i++) {
      const x = (i * 61 + 13) % W;
      const y = 111 + ((i * 29) % 46);
      R(ctx, x, y, (i % 4 === 0) ? 3 : 1, 1, i % 3 === 0 ? '#231d34' : '#0d0c18');
    }
    // road to horizon
    R(ctx, 200, 108, 8, 2, '#262331'); R(ctx, 196, 110, 16, 2, '#221f2d');
    R(ctx, 188, 112, 32, 3, '#1c1a28'); R(ctx, 176, 115, 56, 3, '#191724');
    R(ctx, 160, 118, 88, 4, '#161522'); R(ctx, 140, 122, 128, 5, '#13121f');
    for (let i = 0; i < 5; i++) R(ctx, 203 - i * 2 - (i % 2), 109 + i * 3, 3, 1, '#c9a94a');

    // foreground props: drop pod on left, silhouettes
    // drop pod
    R(ctx, 22, 124, 26, 5, 'rgba(4,5,12,0.5)');
    sprite(ctx, 'pod', 0, 0, 26, 108, 18, 19, (ctx) => {
      R(ctx, 27, 112, 16, 14, '#080b15');
      R(ctx, 29, 109, 12, 4, '#080b15');
      R(ctx, 28, 114, 14, 10, '#3a4759');
      R(ctx, 30, 111, 10, 4, '#4b5c72');
      R(ctx, 31, 111, 5, 2, '#8195ad');
      R(ctx, 31, 116, 8, 2, '#f6a43a');
      R(ctx, 28, 121, 3, 4, '#252e3c'); R(ctx, 39, 121, 3, 4, '#252e3c');
    });
    // open hatch glow
    R(ctx, 44, 118, 2, 8, '#0a0d17');
    R(ctx, 46, 120, 1, 5, '#3fd0c9');
    // scrapper silhouette on right
    const walk = Math.sin(t * 5) * 1.5;
    R(ctx, 288 + walk, 131, 14, 6, '#070a13'); R(ctx, 286 + walk, 133, 20, 4, '#070a13');
    R(ctx, 291 + walk, 127, 8, 4, '#070a13');
    R(ctx, 292 + walk, 128, 2, 1, '#ef4b4b');
    for (let i = 0; i < 3; i++) R(ctx, 288 + i * 6 + walk, 137, 2, 3, '#070a13');
    // drifting dust motes
    for (let i = 0; i < 14; i++) {
      const x = (i * 53 + t * (4 + i % 3)) % W;
      const y = 112 + ((i * 31) % 54) + Math.sin(t + i) * 2;
      R(ctx, snap(x), snap(y), 1, 1, i % 3 === 0 ? 'rgba(246,164,58,0.45)' : 'rgba(120,130,160,0.3)');
    }
    // vignette bottom
    ctx.fillStyle = 'rgba(5,7,16,0.28)';
    ctx.fillRect(0, 138, W, 42);
  }

  function drawCrosshair(ctx, x, y, onEnemy, t) {
    const gap = onEnemy ? 3 : 2;
    const len = onEnemy ? 4 : 3;
    const col = onEnemy ? '#ff6b5e' : '#bff8f1';
    const dark = '#061018';
    const px = snap(x), py = snap(y);
    R(ctx, px - 1, py - 1, 3, 3, dark);
    R(ctx, px, py, 1, 1, col);
    R(ctx, px - gap - len, py, len, 1, dark); R(ctx, px - gap - len + 1, py - 1, len, 3, dark);
    R(ctx, px + gap + 1, py, len, 1, dark); R(ctx, px + gap, py - 1, len + 1, 3, dark);
    R(ctx, px, py - gap - len, 1, len, dark); R(ctx, px - 1, py - gap - len + 1, 3, len, dark);
    R(ctx, px, py + gap + 1, 1, len, dark); R(ctx, px - 1, py + gap, 3, len + 1, dark);
    R(ctx, px - gap - len + 1, py, len, 1, col);
    R(ctx, px + gap, py, len, 1, col);
    R(ctx, px, py - gap - len + 1, 1, len, col);
    R(ctx, px, py + gap, 1, len + 1, col);
    if (onEnemy) {
      const bl = Math.floor(t * 8) % 2 === 0;
      R(ctx, px - 1, py - 1, 3, 1, bl ? col : '#ffd166');
      R(ctx, px - 1, py + 1, 3, 1, bl ? col : '#ffd166');
    }
  }

  function drawMenuCursor(ctx, x, y) {
    const px = snap(x), py = snap(y);
    R(ctx, px, py, 1, 9, '#05070d');
    R(ctx, px + 1, py + 1, 1, 7, '#f4f1de');
    R(ctx, px + 2, py + 2, 1, 5, '#f4f1de');
    R(ctx, px + 3, py + 3, 1, 3, '#f4f1de');
    R(ctx, px + 2, py + 5, 3, 1, '#05070d');
    R(ctx, px + 3, py + 6, 1, 2, '#f4f1de');
    R(ctx, px + 4, py + 5, 2, 1, '#f4f1de');
    R(ctx, px + 4, py + 7, 1, 2, '#f4f1de');
  }

  function drawBar(ctx, x, y, w, h, frac, color, opts) {
    opts = opts || {};
    frac = Math.max(0, Math.min(1, frac));
    R(ctx, x - 1, y - 1, w + 2, h + 2, '#05070d');
    R(ctx, x, y, w, h, opts.back || '#1d2535');
    const fw = snap(w * frac);
    if (fw > 0) {
      R(ctx, x, y, fw, h, color);
      R(ctx, x, y, fw, 1, opts.hi || 'rgba(255,255,255,0.35)');
      R(ctx, x, y + h - 1, fw, 1, 'rgba(0,0,0,0.25)');
    }
    if (opts.marks) {
      ctx.fillStyle = 'rgba(5,7,13,0.45)';
      for (let i = 1; i < opts.marks; i++) {
        ctx.fillRect(x + Math.round((w * i) / opts.marks), y, 1, h);
      }
    }
  }

  window.Art = {
    shadow, drawPlayer, drawScrapper, drawWaspBody, drawSentinel, drawPlayerBullet, drawEnemyBullet,
    drawCrate, drawWeaponIcon, drawWeaponPickup, drawPickup, drawItemIcon, panel, button, keycap, drawMedgel,
    drawZoneToast, drawLogo, drawTitleBackdrop, drawCrosshair, drawMenuCursor, drawBar,
  };
})();
