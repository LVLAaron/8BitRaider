/* 8-Bit Raider — pixel art sprites & UI helpers (drawn in 320x180 logical units and refined by HiRes) */
(function () {
  'use strict';

  const F = window.Font;
  const P = window.GameData.PAL;
  const { snap, sprite, sprite2x } = window.HiRes;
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
    shadow(ctx, gx, gy + 4, 6.5, 3, 0.44);
    const moving = p.moving;
    const stride = moving ? Math.sin(p.walkPhase) * 2.2 : 0;
    const kick = p.muzzleFlash > 0 ? -(p.muzzleFlash / 0.055) * 1.8 : 0;

    ctx.save();
    ctx.translate(gx, gy);
    ctx.rotate(p.angle || 0);

    // Boots / legs (2x native pixel art)
    for (const side of [-1, 1]) {
      const off = side === -1 ? stride : -stride;
      const yy = side === -1 ? -4 : 1;
      sprite2x(ctx, 'leg2x' + side, off, yy, -6, -1, 10, 5, (c) => {
        const y0 = side === -1 ? 1 : 2;
        R(c, -10, y0 - 1, 10, 7, '#090c15');
        R(c, -9, y0, 6, 5, '#2b384c');
        R(c, -8, y0, 4, 2, '#41536e');
        R(c, -3, y0, 3, 5, '#5b708a');
        R(c, -2, y0, 2, 2, '#8fa3bc');
      });
    }

    const wid = p.weaponId || 'smg';

    // Gun + firing arm (drawn with recoil kickback)
    sprite2x(ctx, 'gunarm2x' + wid, kick, 0, 0, -6, 22, 12, (c) => {
      // Tactical forearm
      R(c, 2, 2, 10, 7, '#090c15');
      R(c, 3, 3, 8, 5, '#a84a1e');
      R(c, 3, 3, 7, 2, '#e88b38');
      R(c, 8, 4, 3, 3, '#3c495e'); // glove
      // Weapon models (distinct crisp silhouettes)
      if (wid === 'rifle') {
        // Longbolt sniper rifle
        R(c, 6, -3, 30, 7, '#090c15');
        R(c, 7, -1, 27, 3, '#7b8da4');
        R(c, 7, -1, 18, 1, '#dce6f2');
        R(c, 7, 1, 14, 1, '#48566a');
        // Cyan optic scope
        R(c, 12, -5, 9, 4, '#090c15');
        R(c, 13, -4, 7, 2, '#227a82');
        R(c, 14, -4, 5, 1, '#6ee7ff');
        // Muzzle brake
        R(c, 32, -2, 4, 5, '#2b3545');
        R(c, 34, -1, 2, 3, '#f4f1de');
      } else if (wid === 'shotgun') {
        // Heavy Scrap Cannon
        R(c, 6, -5, 22, 11, '#090c15');
        R(c, 7, -3, 18, 3, '#b5c4d6');
        R(c, 7, -3, 12, 1, '#eef5fc');
        R(c, 7, 1, 18, 3, '#6e8097');
        R(c, 7, 3, 16, 1, '#3b4759');
        // Orange pump foregrip
        R(c, 12, 3, 7, 3, '#d96b27');
        R(c, 13, 3, 5, 1, '#ffa858');
        // Wide choke muzzle
        R(c, 23, -4, 4, 9, '#2e3a4d');
        R(c, 25, -2, 2, 5, '#596b82');
      } else if (wid === 'carbine') {
        // ARC Energy Carbine
        R(c, 6, -3, 24, 7, '#090c15');
        R(c, 7, -2, 21, 5, '#7c8ca6');
        R(c, 7, -2, 16, 1, '#cfd9ea');
        // Glowing plasma coils
        R(c, 10, -1, 4, 3, '#3fd0c9');
        R(c, 11, -1, 2, 1, '#b8fbff');
        R(c, 17, -1, 5, 3, '#c77dff');
        R(c, 18, -1, 3, 1, '#f3dcff');
        R(c, 26, -1, 3, 3, '#f4f1de');
      } else {
        // Rustler SMG
        R(c, 6, -3, 20, 7, '#090c15');
        R(c, 7, -2, 17, 4, '#8d9eb5');
        R(c, 7, -2, 11, 1, '#e1eaf5');
        R(c, 7, 1, 14, 1, '#4c5a6e');
        // Extended mag & muzzle
        R(c, 12, 2, 4, 5, '#252f3e');
        R(c, 13, 2, 2, 4, '#43536a');
        R(c, 23, -1, 3, 2, '#f4f1de');
      }
    });

    // Raider torso, backpack, shoulder armor & helmet (2x native pixel art)
    sprite2x(ctx, 'raiderBody2x', 0, 0, -10, -8, 18, 16, (c) => {
      // Tactical backpack
      R(c, -17, -9, 9, 18, '#090c15');
      R(c, -16, -7, 6, 14, '#1b6664');
      R(c, -15, -7, 3, 11, '#36bdb7');
      R(c, -15, -6, 1, 8, '#8af4ec');
      R(c, -13, 4, 3, 3, '#f6a43a'); // amber pack indicator
      R(c, -16, -1, 6, 2, '#134747'); // strap

      // Armored jacket torso
      R(c, -9, -11, 17, 22, '#090c15');
      R(c, -8, -9, 14, 18, '#c55e25');
      R(c, -8, -9, 10, 5, '#f09a3e');
      R(c, -7, -9, 7, 2, '#ffc370');
      R(c, -8, 5, 14, 4, '#7d3319');
      // Chest harness & belt buckle
      R(c, -5, -8, 3, 16, '#333f52');
      R(c, -5, -2, 4, 4, '#e8d9c2');
      R(c, -4, -1, 2, 2, '#9c8f7a');

      // Steel shoulder pauldrons
      R(c, -3, -13, 8, 5, '#090c15');
      R(c, -2, -12, 6, 3, '#8fa2b8');
      R(c, -1, -12, 4, 1, '#dce6f2');
      R(c, -3, 8, 8, 5, '#090c15');
      R(c, -2, 9, 6, 3, '#5d7088');
      R(c, -1, 9, 4, 1, '#8498b0');

      // Raider helmet & cyan visor
      R(c, -1, -9, 13, 18, '#090c15');
      R(c, 0, -7, 10, 14, '#e6e0cc');
      R(c, 1, -7, 7, 3, '#fffdf0');
      R(c, 0, 4, 10, 3, '#b0a792');
      // Orange helmet stripe
      R(c, 0, -4, 3, 8, '#c45b23');
      R(c, 1, -4, 1, 6, '#f09a3e');
      // Recessed glowing visor
      R(c, 6, -4, 5, 8, '#0c1622');
      R(c, 7, -3, 4, 6, '#1f7b82');
      R(c, 8, -3, 3, 4, '#4ee0d8');
      R(c, 9, -2, 2, 2, '#c4fff9');
    });

    ctx.restore();
  }

  /* ---------------- Scrapper ---------------- */

  function drawScrapper(ctx, sx, sy, p, t) {
    const gx = snap(sx), gy = snap(sy);
    shadow(ctx, gx, gy + 3.5, 7, 3, 0.42);
    ctx.save();
    ctx.translate(gx, gy);
    ctx.rotate(p.angle || 0);
    const hurt = p.hurt > 0;
    const white = hurt && Math.floor(t * 30) % 2 === 0;
    const body = white ? '#fff6e8' : '#525f70';
    const hi = white ? '#ffffff' : '#96a8bc';
    const lo = white ? '#e8d7c9' : '#2a3340';
    const stripe = white ? '#ffffff' : '#e8752a';
    const core = white ? '#ffffff' : '#ef4b4b';

    // Articulated scuttling legs (2x native pixel art)
    for (const side of [-1, 1]) {
      for (let i = 0; i < 2; i++) {
        const lx = i === 0 ? -4 : 1;
        const lift = Math.sin((p.walkPhase || 0) + i * 2.1 + (side > 0 ? 1.4 : 0)) * 1.6;
        const ly = side < 0 ? -8 : 5;
        sprite2x(ctx, 'scleg2x' + side, lx + lift, ly, -2, -1, 5, 6, (c) => {
          R(c, -1, 0, 7, 9, '#090c15');
          R(c, 0, 1, 5, 7, '#3c4859');
          R(c, 1, side < 0 ? 1 : 3, 3, 4, '#8fa0b5');
          R(c, 1, side < 0 ? 1 : 5, 2, 1, '#c8d5e5');
        });
      }
    }

    const biteL = Math.round(Math.sin(t * 4.5)), biteR = Math.round(Math.sin(t * 4.5 + 2));
    sprite2x(ctx, 'scrapper2x' + white + biteL + biteR, 0, 0, -9, -9, 22, 18, (c) => {
      // Armored octagonal carapace
      R(c, -15, -9, 25, 18, '#090c15');
      R(c, -13, -11, 21, 22, '#090c15');
      R(c, -11, -13, 17, 26, '#090c15');
      R(c, -13, -8, 21, 16, body);
      R(c, -11, -10, 17, 20, body);
      // Beveled top-left steel sheen
      R(c, -11, -10, 15, 4, hi);
      R(c, -11, -10, 4, 10, hi);
      R(c, -9, -10, 10, 1, white ? '#ffffff' : '#c6d3e3');
      // Lower shadow bevel
      R(c, -9, 6, 17, 4, lo);
      // Industrial hazard stripe & vents
      R(c, 1, -10, 4, 20, stripe);
      R(c, 2, -10, 1, 16, white ? '#ffffff' : '#ffb86b');
      R(c, 1, -4, 4, 4, lo);
      R(c, -9, -3, 6, 6, lo);
      R(c, -8, -2, 4, 1, '#1a202a');
      R(c, -8, 1, 4, 1, '#1a202a');

      // Hydraulic pincers
      for (const side of [-1, 1]) {
        const py = side < 0 ? -14 : 6;
        const bite = (side < 0 ? biteL : biteR) * 2;
        R(c, 6, py + 4, 9, 8, '#090c15');
        R(c, 8, py + 5, 10, 5, side < 0 ? hi : body);
        R(c, 16, py + 4 + bite, 7, 5, '#090c15');
        R(c, 17, py + 5 + bite, 5, 3, side < 0 ? stripe : lo);
        R(c, 14, py + (side < 0 ? 10 : 0), 4, 4, '#090c15');
      }

      // Glowing red optical sensor
      R(c, 4, -5, 9, 10, '#090c15');
      R(c, 5, -4, 7, 8, '#23131b');
      R(c, 6, -3, 5, 6, core);
      R(c, 7, -2, 2, 2, white ? '#ffffff' : '#ffe08a');
    });

    ctx.restore();
  }

  /* ---------------- Wasp ---------------- */

  function drawWaspBody(ctx, sx, sy, p, t, ghost) {
    const gx = snap(sx), gy = snap(sy);
    if (!ghost) shadow(ctx, gx + 2, gy + 7, 6.5, 2.2, 0.28);
    ctx.save();
    ctx.translate(gx, gy);
    ctx.rotate(p.angle || 0);
    if (ghost) ctx.globalAlpha = 0.35;
    const hurt = p.hurt > 0;
    const white = hurt && Math.floor(t * 30) % 2 === 0;
    const body = white ? '#fff6e8' : '#4a586b';
    const hi = white ? '#ffffff' : '#9fb3c9';
    const lo = white ? '#ead9cb' : '#252e3b';
    const rotor = 3 + Math.round(Math.sin(t * 46 + (p.seed || 0)) * 2);

    sprite2x(ctx, 'wasp2x' + white + rotor, 0, 0, -10, -10, 22, 20, (c) => {
      // Twin rotor struts & blurred spinning blades
      R(c, -2, -15, 4, 6, '#2e3a4a');
      R(c, -2, 9, 4, 6, '#2e3a4a');
      R(c, -(rotor * 2 + 5), -17, (rotor * 2 + 5) * 2, 3, 'rgba(175,198,225,0.45)');
      R(c, -(rotor * 2 + 2), -16, (rotor * 2 + 2) * 2, 1, 'rgba(235,245,255,0.7)');
      R(c, -2, -17, 4, 3, '#0b0e17');
      R(c, -(rotor * 2 + 5), 14, (rotor * 2 + 5) * 2, 3, 'rgba(175,198,225,0.45)');
      R(c, -(rotor * 2 + 2), 15, (rotor * 2 + 2) * 2, 1, 'rgba(235,245,255,0.7)');
      R(c, -2, 14, 4, 3, '#0b0e17');

      // Sleek drone hull
      R(c, -13, -7, 22, 14, '#090c15');
      R(c, -10, -9, 17, 18, '#090c15');
      R(c, -11, -6, 18, 12, body);
      R(c, -8, -8, 13, 16, body);
      R(c, -8, -8, 12, 4, hi);
      R(c, -6, -8, 8, 1, white ? '#ffffff' : '#d2dfee');
      R(c, -10, 4, 15, 3, lo);
      // Tail thruster vent & orange stripe
      R(c, -11, -3, 5, 6, white ? '#ffffff' : '#e8752a');
      R(c, -11, -2, 2, 4, '#ffd166');

      // Underslung plasma blaster
      R(c, 6, -3, 11, 6, '#090c15');
      R(c, 7, -2, 8, 3, '#91a2b8');
      R(c, 7, -2, 6, 1, '#dce6f2');
      R(c, 15, -2, 4, 4, '#f6a43a');
      R(c, 17, -1, 2, 2, '#fff3b8');

      // Glowing scanner eye
      R(c, 2, -5, 8, 10, '#090c15');
      R(c, 3, -3, 6, 6, white ? '#ffffff' : '#ef4b4b');
      R(c, 4, -2, 3, 2, '#ffd166');
      R(c, 4, -2, 1, 1, '#ffffff');
    });

    ctx.restore();
  }

  /* ---------------- Sentinel ---------------- */

  function drawSentinel(ctx, sx, sy, p, t) {
    const gx = snap(sx), gy = snap(sy);
    shadow(ctx, gx, gy + 5.5, 11.5, 5, 0.46);
    const hurt = p.hurt > 0;
    const white = hurt && Math.floor(t * 30) % 2 === 0;
    const hull = white ? '#fff6e8' : '#475466';
    const hi = white ? '#ffffff' : '#8598ae';
    const lo = white ? '#e5d3c5' : '#232c38';
    const hazard = white ? '#ffffff' : '#e08e36';

    ctx.save();
    ctx.translate(gx, gy);
    ctx.rotate(p.angle || 0);
    const stomp = Math.sin(p.walkPhase || 0);

    // Heavy armored walker feet (2x native pixel art)
    for (const side of [-1, 1]) {
      for (let i = -1; i <= 1; i += 2) {
        const fx = i * 5 + stomp * i * 1.5;
        const fy = side < 0 ? -12 : 8;
        sprite2x(ctx, 'foot2x' + side + white, fx, fy, -4, -1, 8, 6, (c) => {
          R(c, -6, 0, 12, 9, '#090c15');
          R(c, -5, side < 0 ? 2 : 1, 10, 6, '#354152');
          R(c, -4, side < 0 ? 2 : 1, 8, 2, hi);
          R(c, -2, side < 0 ? 5 : 4, 4, 2, lo);
        });
      }
    }

    // Heavy plated chassis (2x native pixel art)
    sprite2x(ctx, 'hull2x' + white, 0, 0, -12, -11, 24, 22, (c) => {
      R(c, -21, -11, 42, 22, '#090c15');
      R(c, -15, -17, 30, 34, '#090c15');
      R(c, -11, -21, 22, 42, '#090c15');
      R(c, -19, -9, 38, 18, hull);
      R(c, -13, -15, 26, 30, hull);
      R(c, -9, -19, 18, 38, hull);
      // Armored top bevels & glacis sheen
      R(c, -17, -9, 34, 4, hi);
      R(c, -11, -15, 22, 4, hi);
      R(c, -11, -17, 4, 16, hi);
      R(c, -9, -18, 16, 2, white ? '#ffffff' : '#bac9db');
      // Lower shadow plating & recessed panel seams
      R(c, -15, 8, 30, 5, lo);
      R(c, -9, 13, 18, 4, lo);
      R(c, 8, -9, 4, 18, lo);
      R(c, 12, -7, 4, 14, white ? '#ffffff' : '#65778c'); // front glacis shield
      // Hazard chevrons
      R(c, -18, -3, 5, 6, hazard);
      R(c, -12, 11, 7, 4, hazard);
      R(c, 10, -14, 5, 5, hazard);
      // Crisp steel rivets
      for (const [rx, ry] of [[-14, -6], [-14, 5], [12, -6], [12, 5], [-6, -13], [6, -13]]) {
        R(c, rx + 1, ry + 1, 2, 2, lo);
        R(c, rx, ry, 2, 2, hi);
      }
    });

    // Exposed pulsing weak-point power core at the back
    const pulse = 0.5 + 0.5 * Math.sin(t * 7 + (p.seed || 0));
    R(ctx, -12.5, -3.5, 4.5, 7, '#090c15');
    R(ctx, -12, -3, 3.5, 6, pulse > 0.5 ? '#e6b8ff' : '#c77dff');
    R(ctx, -11.5, -1.5, 2.5, 3, '#ffffff');

    // Independently rotating heavy dual-rail turret
    ctx.save();
    ctx.rotate((p.aimAngle || 0) - (p.angle || 0));
    sprite2x(ctx, 'turret2x' + white, 0, 0, -6, -7, 24, 14, (c) => {
      R(c, -11, -11, 22, 22, '#090c15');
      R(c, -9, -9, 18, 18, white ? '#fff6e8' : '#5e6f84');
      R(c, -8, -9, 15, 4, hi);
      R(c, -9, 5, 16, 4, lo);
      // Turret optical viewport
      R(c, -6, -3, 5, 6, '#141a24');
      R(c, -5, -2, 3, 4, white ? '#ffffff' : '#f6a43a');
      // Heavy twin-shroud cannon
      R(c, 4, -6, 27, 12, '#090c15');
      R(c, 6, -4, 22, 4, white ? '#ffffff' : '#94a6bd');
      R(c, 6, -4, 15, 1, white ? '#ffffff' : '#d6e2f0');
      R(c, 6, 1, 22, 3, lo);
      R(c, 10, 0, 12, 1, '#1b222e'); // cooling channel
      // Heavy muzzle brake
      R(c, 24, -5, 6, 10, '#27303e');
      R(c, 26, -3, 3, 6, '#4c5c70');
      R(c, 28, -2, 2, 4, '#0b0e17');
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

  /* Locked vault: wider than a normal crate, dark steel with gold bands and a keyhole (2x pixel art). */
  function drawVault(ctx, sx, sy, crate, t) {
    const gx = snap(sx), gy = snap(sy);
    shadow(ctx, gx, gy + 7, 9.5, 2.5, 0.44);
    sprite2x(ctx, 'vault2x' + (crate.opened ? 'o' : ''), gx, gy, -11, -10, 22, 19, (c) => {
      if (crate.opened) {
        R(c, -18, -18, 36, 12, '#090c15');
        R(c, -16, -16, 32, 8, '#4a3d6b');
        R(c, -16, -16, 32, 2, '#ffd166');
        R(c, -16, -12, 32, 2, '#2d2545');
      }
      const yTop = crate.opened ? -6 : -14;
      const hBox = crate.opened ? 22 : 30;
      R(c, -20, yTop, 40, hBox, '#090c15');
      if (crate.opened) {
        R(c, -18, -4, 36, 18, '#2b2540');
        R(c, -16, -4, 32, 8, '#100f1a');
      } else {
        R(c, -18, -12, 36, 26, '#393057');
        R(c, -18, -12, 36, 9, '#574982');
        R(c, -18, -12, 36, 2, '#b09be6');
        R(c, -18, -3, 36, 2, '#141120');
        R(c, -18, 11, 36, 3, '#231d38');
      }
      // Gold reinforcement bands with bevel highlights
      const bTop = crate.opened ? -4 : -12, bH = crate.opened ? 18 : 26;
      for (const bx of [-16, 12]) {
        R(c, bx, bTop, 4, bH, '#d9a438');
        R(c, bx, bTop, 2, bH - 4, '#ffe082');
        R(c, bx, 10, 4, 4, '#9a6b24');
      }
      if (!crate.opened) {
        // Ornate lock plate & keyhole
        R(c, -8, -8, 16, 18, '#090c15');
        R(c, -6, -6, 12, 14, '#f0b840');
        R(c, -6, -6, 12, 2, '#fff0a8');
        R(c, -6, 6, 12, 2, '#a37122');
        R(c, -2, -3, 4, 4, '#090c15');
        R(c, -2, 1, 4, 5, '#090c15');
      }
    });
    const glint = (t * 2) % 9;
    if (!crate.opened && glint < 6) R(ctx, gx - 6 + snap(glint * 2), gy - 6, 1, 1, 'rgba(255,255,255,0.85)');
  }

  function drawCrate(ctx, sx, sy, crate, t) {
    if (crate.kind === 'vault') { drawVault(ctx, sx, sy, crate, t); return; }
    const gx = snap(sx), gy = snap(sy);
    const weapon = crate.kind === 'weapon';
    const st = weapon
      ? { body: '#1d4855', lid: '#2b6e7d', hi: '#6ad6cf', band: '#0e262e', latch: '#ffd166', trim: '#9fe9e2' }
      : CRATE_STYLES[crate.tier] || CRATE_STYLES[1];
    shadow(ctx, gx, gy + 6, 7.5, 2.2, 0.4);

    const look = 'crate2x' + (weapon ? 'w' : crate.tier) + (crate.opened ? 'o' : '');
    sprite2x(ctx, look, gx, gy, -8, -8, 16, 15, (c) => {
      if (crate.opened) {
        R(c, -14, -14, 28, 10, '#090c15');
        R(c, -12, -12, 24, 6, '#2a3342');
        R(c, -11, -13, 22, 2, st.lid);
        R(c, -14, -4, 28, 16, '#090c15');
        R(c, -12, -2, 24, 12, st.body);
        R(c, -12, -2, 24, 4, '#10151e');
        R(c, -12, 8, 24, 2, st.band);
        R(c, -14, -4, 4, 16, st.band);
        R(c, 10, -4, 4, 16, st.band);
        R(c, -4, 4, 8, 4, st.latch);
      } else {
        // 2.5D Closed crate
        R(c, -14, -12, 28, 24, '#090c15');
        R(c, -12, -10, 24, 20, st.body);
        // Sunlit top lid
        R(c, -12, -10, 24, 9, st.lid);
        R(c, -12, -10, 24, 2, st.hi);
        R(c, -10, -8, 10, 1, 'rgba(255,255,255,0.35)');
        // Lid seam
        R(c, -12, -1, 24, 2, '#131922');
        // Corner metal straps & bottom shadow
        R(c, -12, -10, 4, 20, st.trim);
        R(c, 8, -10, 4, 20, st.trim);
        R(c, -10, -10, 1, 20, 'rgba(0,0,0,0.22)');
        R(c, 8, -10, 1, 20, 'rgba(0,0,0,0.22)');
        R(c, -14, 6, 4, 6, st.band);
        R(c, 10, 6, 4, 6, st.band);
        R(c, -12, 8, 24, 2, 'rgba(0,0,0,0.28)');
        // Center clasp
        R(c, -4, -3, 8, 7, '#090c15');
        R(c, -3, -2, 6, 5, st.latch);
        R(c, -2, -2, 4, 1, '#fff6d0');
        if (weapon) {
          // Crisp miniature weapon glyph on lid
          R(c, -6, -7, 13, 3, '#d7f4ef');
          R(c, 6, -7, 3, 2, '#ffd166');
          R(c, -2, -4, 3, 2, '#9fe9e2');
        } else {
          for (let i = 0; i < crate.tier; i++) {
            R(c, -2 + i * 6 - (crate.tier - 1) * 3, -6, 4, 2, st.latch);
          }
        }
      }
    });
    const glint = (t * 2 + (crate.x || 0)) % 7;
    if (!crate.opened && glint < 4) R(ctx, gx - 4 + snap(glint), gy - 5, 1, 1, 'rgba(255,255,255,0.75)');
  }

  function drawWeaponIcon(ctx, cx, cy, wid, color) {
    const dark = '#090c15';
    sprite2x(ctx, 'gun2x' + wid + color, snap(cx), snap(cy), -11, -5, 23, 10, (c) => {
      if (wid === 'rifle') {
        R(c, -19, -4, 39, 8, dark);
        R(c, -17, -2, 33, 4, color);
        R(c, -17, -2, 22, 1, '#eef7e9');
        R(c, -17, 1, 16, 1, 'rgba(0,0,0,0.35)');
        // Scope
        R(c, -6, -7, 11, 4, dark);
        R(c, -5, -6, 9, 2, '#3fd0c9');
        R(c, -4, -6, 5, 1, '#b8fbff');
        // Muzzle & grip
        R(c, 16, -2, 4, 3, '#ffffff');
        R(c, -3, 2, 4, 5, dark);
        R(c, -2, 2, 2, 4, '#38465a');
      } else if (wid === 'shotgun') {
        R(c, -17, -6, 34, 12, dark);
        R(c, -15, -4, 27, 4, color);
        R(c, -15, -4, 18, 1, '#e8f7ff');
        R(c, -15, 1, 25, 3, '#71849b');
        R(c, -9, 3, 9, 3, '#ffd166');
        R(c, -8, 3, 6, 1, '#fff3b8');
        R(c, 12, -4, 5, 8, '#3e4c60');
        R(c, 14, -2, 2, 4, '#6d7f96');
      } else if (wid === 'carbine') {
        R(c, -17, -5, 35, 9, dark);
        R(c, -15, -3, 29, 5, color);
        R(c, -13, -3, 12, 1, '#f3dcff');
        R(c, 1, -2, 7, 3, '#6ee7ff');
        R(c, 2, -2, 4, 1, '#d8fbff');
        R(c, 13, -2, 4, 3, '#ffffff');
        R(c, -3, 2, 4, 4, dark);
      } else {
        R(c, -13, -4, 27, 8, dark);
        R(c, -11, -2, 21, 4, color);
        R(c, -11, -2, 14, 1, '#f4f0e4');
        R(c, -11, 1, 14, 1, 'rgba(0,0,0,0.3)');
        R(c, -3, 2, 4, 5, dark);
        R(c, -2, 2, 2, 4, '#43536a');
        R(c, 10, -2, 4, 3, '#ffffff');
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

    // soft dusk horizon glow behind the sun
    const sx = 246, sy = 66, sr = 23;
    const sunPulse = 0.09 + 0.03 * Math.sin(t * 1.4);
    ctx.fillStyle = 'rgba(246,164,58,' + sunPulse.toFixed(3) + ')';
    ctx.beginPath(); ctx.arc(sx, sy, sr + 14, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,207,107,' + (sunPulse * 0.9).toFixed(3) + ')';
    ctx.beginPath(); ctx.arc(sx, sy, sr + 6, 0, TAU); ctx.fill();

    // striped setting sun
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

    // slow-drifting parallax twilight clouds
    const clouds = [[22, 24, 38, 1.8], [136, 16, 46, 1.2], [238, 34, 42, 2.2], [84, 52, 32, 1.5], [278, 56, 36, 1.0]];
    for (let i = 0; i < clouds.length; i++) {
      const [bx, by, cw, spd] = clouds[i];
      const cx = ((bx + t * spd) % (W + cw + 20)) - cw;
      R(ctx, snap(cx), by, cw, 3, 'rgba(42,27,58,0.65)');
      R(ctx, snap(cx + 5), by - 2, cw - 12, 2, 'rgba(58,34,68,0.55)');
      R(ctx, snap(cx + 3), by + 3, cw - 8, 1, 'rgba(246,164,58,0.16)');
    }

    // distant patrolling ARC drone silhouette with red scanner cone
    const dx = ((t * 14) % (W + 60)) - 30;
    const dy = 74 + Math.sin(t * 2.3) * 2.5;
    ctx.save();
    ctx.fillStyle = 'rgba(239,75,75,0.12)';
    ctx.beginPath();
    ctx.moveTo(dx + 3, dy + 2);
    ctx.lineTo(dx + 16, dy + 24);
    ctx.lineTo(dx - 2, dy + 24);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    R(ctx, snap(dx - 3), snap(dy), 7, 3, '#0b0a18');
    R(ctx, snap(dx - 5), snap(dy - 1), 11, 1, 'rgba(130,150,180,0.45)');
    R(ctx, snap(dx + 2), snap(dy + 1), 2, 1, '#ef4b4b');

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
