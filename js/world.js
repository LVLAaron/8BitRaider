/* 8-Bit Raider — world: tiles, collision, LOS, flow field, cached 32x32 pixel-art terrain */
(function () {
  'use strict';

  const D = window.GameData;
  const TILE = D.TILE;

  const WALKABLE = new Set(['.', ',', ':', '=', 'f', 'x']);
  const SOLID = new Set(['#', 'H', '~', 'r', 't', 'c', 'p']);

  function hash2(x, y, salt) {
    let n = (x | 0) * 374761393 + (y | 0) * 668265263 + (salt | 0) * 2246822519;
    n = (n ^ (n >>> 13)) * 1274126177;
    n = n ^ (n >>> 16);
    return ((n >>> 0) % 100000) / 100000;
  }

  /* ---------------- Biome Palettes ---------------- */

  function biome(map) {
    const docks = map && map.id === 'docks';
    if (docks) {
      return {
        docks: true,
        dirt: '#383b3e', dirtD: '#2a2d32', dirtDD: '#202329', dirtL: '#474c51', dirtHi: '#5a6066',
        scrubBg: '#313a38', scrubD: '#1d3633', scrubM: '#2f5645', scrubL: '#4f7f55', scrubHi: '#7aa66a',
        road: '#242a35', roadD: '#191e28', roadDD: '#131720', roadL: '#313948', curb: '#5e6672', curbHi: '#818b98', curbD: '#2b313c',
        lane: '#cfb14f', laneD: '#8a7432',
        conc: '#595f65', concHi: '#727980', concD: '#3f454c', concDD: '#2e333a',
        metal: '#374452', metalHi: '#526376', metalD: '#232c37', metalDD: '#181f28',
        waterDeep: '#0d2b34', waterMid: '#133b45', waterL: '#1d525b', waterFoam: '#58b896', algae: '#346848', algaeL: '#4f8c56',
        rockBase: '#272a33', rockD: '#363b47', rockM: '#505766', rockL: '#727b8c', rockHi: '#959fb0',
      };
    }
    return {
      docks: false,
      dirt: '#453833', dirtD: '#362c2b', dirtDD: '#292123', dirtL: '#59463d', dirtHi: '#6f5848',
      scrubBg: '#3d3c34', scrubD: '#273d34', scrubM: '#415d3e', scrubL: '#668445', scrubHi: '#8ca858',
      road: '#2b303b', roadD: '#1f232c', roadDD: '#161922', roadL: '#393f4e', curb: '#6b655e', curbHi: '#8d857b', curbD: '#363331',
      lane: '#d4b550', laneD: '#8d7632',
      conc: '#645e56', concHi: '#7d766b', concD: '#494540', concDD: '#34312f',
      metal: '#3b4654', metalHi: '#566579', metalD: '#252e3a', metalDD: '#192029',
      waterDeep: '#0e2d36', waterMid: '#143c44', waterL: '#1e535a', waterFoam: '#52b38c', algae: '#396b44', algaeL: '#548e54',
      rockBase: '#2d282c', rockD: '#3e3b45', rockM: '#5b5e6d', rockL: '#7d8191', rockHi: '#a2a6b5',
    };
  }

  function tileAt(map, col, row) {
    if (col < 0 || row < 0 || col >= map.mapW || row >= map.mapH) return 'r';
    return map.rows[row][col];
  }

  function isWall(ch) {
    return ch === '#' || ch === 'H';
  }

  function pipeLight(col, row) {
    return hash2(col, row, 120) > 0.5 ? '#f6a43a' : '#3fd0c9';
  }

  /* ---------------- 32x32 Pixel-Art Tile Painters ---------------- */

  function paintDirt(c, x, y, col, row, B, grassy) {
    c.fillStyle = grassy ? B.scrubBg : B.dirt;
    c.fillRect(x, y, 32, 32);

    // Soft organic soil patches (2x2 and 4x2 pixel clusters)
    for (let i = 0; i < 6; i++) {
      const px = x + Math.floor(hash2(col * 7 + i, row * 13, 1) * 26);
      const py = y + Math.floor(hash2(col * 11 + i, row * 5, 2) * 26);
      const r = hash2(col + i, row + i, 3);
      const w = 3 + Math.floor(hash2(col + i, row, 4) * 4);
      const h = 2 + Math.floor(hash2(col, row + i, 5) * 3);
      c.fillStyle = r < 0.45 ? B.dirtD : B.dirtL;
      c.fillRect(px, py, w, h);
      if (r > 0.72) {
        c.fillStyle = B.dirtHi;
        c.fillRect(px + 1, py, Math.max(1, w - 2), 1);
      }
    }

    // Crisp 1px grit speckles
    for (let i = 0; i < 12; i++) {
      const px = x + Math.floor(hash2(col * 17 + i, row * 19, 6) * 31);
      const py = y + Math.floor(hash2(col * 23 + i, row * 7, 7) * 31);
      const r = hash2(col + i, row * 3, 8);
      c.fillStyle = r < 0.35 ? B.dirtDD : (r < 0.72 ? B.dirtL : B.dirtHi);
      c.fillRect(px, py, r > 0.85 ? 2 : 1, 1);
    }

    // Occasional pebbles with highlight + shadow
    if (hash2(col, row, 33) > 0.72) {
      const px = x + 4 + Math.floor(hash2(col, row, 34) * 22);
      const py = y + 4 + Math.floor(hash2(col, row, 35) * 22);
      c.fillStyle = B.dirtDD;
      c.fillRect(px, py + 2, 4, 1);
      c.fillStyle = '#756f67';
      c.fillRect(px, py, 3, 2);
      c.fillStyle = '#9c9589';
      c.fillRect(px, py, 2, 1);
    }
    if (hash2(col, row, 36) > 0.84) {
      const px = x + 6 + Math.floor(hash2(col, row, 37) * 18);
      const py = y + 6 + Math.floor(hash2(col, row, 38) * 18);
      c.fillStyle = B.dirtDD;
      c.fillRect(px + 1, py + 2, 2, 1);
      c.fillStyle = '#8b8378';
      c.fillRect(px, py, 2, 2);
    }

    // Rare small dry crack or scrap sliver
    if (hash2(col, row, 39) > 0.88) {
      const cx = x + 6 + Math.floor(hash2(col, row, 40) * 16);
      const cy = y + 6 + Math.floor(hash2(col, row, 41) * 16);
      c.fillStyle = B.dirtDD;
      c.fillRect(cx, cy, 4, 1);
      c.fillRect(cx + 3, cy + 1, 3, 1);
      c.fillRect(cx + 5, cy + 2, 2, 1);
    }
  }

  function paintGrassTuft(c, tx, ty, B, tall) {
    // Ground root shadow
    c.fillStyle = B.dirtDD;
    c.fillRect(tx - 2, ty + 3, 6, 1);
    // Dark base blades
    c.fillStyle = B.scrubD;
    c.fillRect(tx - 1, ty + 1, 4, 2);
    // Mid blades
    c.fillStyle = B.scrubM;
    c.fillRect(tx - 2, ty, 1, 2);
    c.fillRect(tx, ty - 1, 2, 3);
    c.fillRect(tx + 2, ty, 1, 2);
    // Lit tips
    c.fillStyle = B.scrubL;
    c.fillRect(tx - 2, ty - 1, 1, 1);
    c.fillRect(tx, ty - (tall ? 3 : 2), 1, tall ? 2 : 1);
    c.fillRect(tx + 2, ty - 1, 1, 1);
    if (tall) {
      c.fillStyle = B.scrubHi;
      c.fillRect(tx, ty - 3, 1, 1);
    }
  }

  function paintScrub(c, x, y, col, row, B) {
    paintDirt(c, x, y, col, row, B, true);
    // Dithered mossy ground patches
    for (let i = 0; i < 4; i++) {
      const mx = x + 2 + Math.floor(hash2(col + i, row * 3, 42) * 22);
      const my = y + 2 + Math.floor(hash2(col * 5, row + i, 43) * 22);
      c.fillStyle = B.scrubD;
      c.fillRect(mx, my, 6, 3);
      c.fillRect(mx + 1, my - 1, 4, 5);
      c.fillStyle = B.scrubM;
      c.fillRect(mx + 1, my, 3, 2);
    }
    const tufts = [[6, 8], [20, 7], [11, 20], [24, 21], [16, 14], [5, 25]];
    for (let i = 0; i < tufts.length; i++) {
      const tx = x + tufts[i][0] + Math.floor(hash2(col + i, row, 40) * 3) - 1;
      const ty = y + tufts[i][1] + Math.floor(hash2(col, row + i, 41) * 3) - 1;
      paintGrassTuft(c, tx, ty, B, i % 2 === 0);
    }
    // Occasional tiny wildflower or dry bud
    if (hash2(col, row, 44) > 0.66) {
      const fx = x + 8 + Math.floor(hash2(col, row, 45) * 16);
      const fy = y + 8 + Math.floor(hash2(col, row, 46) * 16);
      c.fillStyle = (col + row) % 2 ? '#e8c456' : '#d67f68';
      c.fillRect(fx, fy, 2, 1);
      c.fillStyle = '#fff0b3';
      c.fillRect(fx, fy, 1, 1);
    }
  }

  function paintRoad(c, x, y, col, row, map, B) {
    c.fillStyle = B.road;
    c.fillRect(x, y, 32, 32);

    const L = tileAt(map, col - 1, row) === ':';
    const R = tileAt(map, col + 1, row) === ':';
    const U = tileAt(map, col, row - 1) === ':';
    const Dn = tileAt(map, col, row + 1) === ':';
    const horiz = (L || R) && !(U && Dn);
    const vert = (U || Dn) && !(L && R);

    // Subtle worn tire-track bands
    c.fillStyle = B.roadD;
    if (horiz) {
      c.fillRect(x, y + 7, 32, 4);
      c.fillRect(x, y + 21, 32, 4);
    } else if (vert) {
      c.fillRect(x + 7, y, 4, 32);
      c.fillRect(x + 21, y, 4, 32);
    }

    // Asphalt aggregate speckles
    for (let i = 0; i < 16; i++) {
      const px = x + Math.floor(hash2(col * 3 + i, row * 9, 50) * 31);
      const py = y + Math.floor(hash2(col * 5 + i, row * 2, 51) * 31);
      c.fillStyle = hash2(col + i, row, 52) < 0.5 ? B.roadD : B.roadL;
      c.fillRect(px, py, hash2(col, row + i, 53) > 0.78 ? 2 : 1, 1);
    }

    // Branching tar cracks
    if (hash2(col, row, 55) > 0.58) {
      const cx = x + 5 + Math.floor(hash2(col, row, 56) * 14);
      const cy = y + 5 + Math.floor(hash2(col, row, 57) * 14);
      c.fillStyle = B.roadDD;
      c.fillRect(cx, cy, 5, 1);
      c.fillRect(cx + 4, cy + 1, 4, 1);
      c.fillRect(cx + 7, cy + 2, 4, 1);
      c.fillRect(cx + 2, cy + 1, 1, 3);
      c.fillRect(cx + 1, cy + 3, 1, 2);
    }

    // Occasional faint oil stain
    if (hash2(col, row, 58) > 0.86) {
      const ox = x + 8 + Math.floor(hash2(col, row, 59) * 12);
      const oy = y + 8 + Math.floor(hash2(col, row, 60) * 12);
      c.fillStyle = 'rgba(12,16,24,0.35)';
      c.fillRect(ox, oy, 7, 4);
      c.fillRect(ox + 1, oy - 1, 5, 6);
      c.fillStyle = 'rgba(65,120,130,0.16)';
      c.fillRect(ox + 2, oy, 3, 2);
    }

    // Lane markings
    if (horiz) {
      c.fillStyle = B.roadDD;
      c.fillRect(x + 9, y + 14, 14, 4);
      c.fillStyle = B.lane;
      c.fillRect(x + 10, y + 14, 12, 3);
      c.fillStyle = B.laneD;
      c.fillRect(x + 10, y + 16, 12, 1);
      // Chipped paint wear
      if (hash2(col, row, 61) > 0.5) {
        c.fillStyle = B.road;
        c.fillRect(x + 13 + Math.floor(hash2(col, row, 62) * 5), y + 14, 2, 1);
      }
    } else if (vert) {
      c.fillStyle = B.roadDD;
      c.fillRect(x + 14, y + 9, 4, 14);
      c.fillStyle = B.lane;
      c.fillRect(x + 14, y + 10, 3, 12);
      c.fillStyle = B.laneD;
      c.fillRect(x + 16, y + 10, 1, 12);
      if (hash2(col, row, 61) > 0.5) {
        c.fillStyle = B.road;
        c.fillRect(x + 14, y + 13 + Math.floor(hash2(col, row, 62) * 5), 1, 2);
      }
    } else {
      // Intersection / corner: faded stop-bar / crosswalk ticks
      c.fillStyle = '#6c6343';
      if (U) { c.fillRect(x + 6, y + 2, 5, 2); c.fillRect(x + 14, y + 2, 5, 2); c.fillRect(x + 22, y + 2, 4, 2); }
      if (Dn) { c.fillRect(x + 6, y + 28, 5, 2); c.fillRect(x + 14, y + 28, 5, 2); c.fillRect(x + 22, y + 28, 4, 2); }
      if (L) { c.fillRect(x + 2, y + 6, 2, 5); c.fillRect(x + 2, y + 14, 2, 5); c.fillRect(x + 2, y + 22, 2, 4); }
      if (R) { c.fillRect(x + 28, y + 6, 2, 5); c.fillRect(x + 28, y + 14, 2, 5); c.fillRect(x + 28, y + 22, 2, 4); }
    }

    // Auto-tiled concrete curbs along edges bordering non-road tiles
    if (!U) {
      c.fillStyle = B.curbD; c.fillRect(x, y, 32, 4);
      c.fillStyle = B.curb; c.fillRect(x, y + 1, 32, 2);
      c.fillStyle = B.curbHi; c.fillRect(x, y + 1, 32, 1);
      c.fillStyle = B.roadDD; c.fillRect(x, y + 4, 32, 1);
      for (let gx = 8; gx < 32; gx += 16) { c.fillStyle = B.curbD; c.fillRect(x + gx, y, 1, 4); }
    }
    if (!Dn) {
      c.fillStyle = B.roadDD; c.fillRect(x, y + 27, 32, 1);
      c.fillStyle = B.curbD; c.fillRect(x, y + 28, 32, 4);
      c.fillStyle = B.curb; c.fillRect(x, y + 29, 32, 2);
      c.fillStyle = B.curbHi; c.fillRect(x, y + 28, 32, 1);
      for (let gx = 8; gx < 32; gx += 16) { c.fillStyle = B.curbD; c.fillRect(x + gx, y + 28, 1, 4); }
    }
    if (!L) {
      c.fillStyle = B.curbD; c.fillRect(x, y, 4, 32);
      c.fillStyle = B.curb; c.fillRect(x + 1, y, 2, 32);
      c.fillStyle = B.curbHi; c.fillRect(x + 1, y, 1, 32);
      c.fillStyle = B.roadDD; c.fillRect(x + 4, y, 1, 32);
      for (let gy = 8; gy < 32; gy += 16) { c.fillStyle = B.curbD; c.fillRect(x, y + gy, 4, 1); }
    }
    if (!R) {
      c.fillStyle = B.roadDD; c.fillRect(x + 27, y, 1, 32);
      c.fillStyle = B.curbD; c.fillRect(x + 28, y, 4, 32);
      c.fillStyle = B.curb; c.fillRect(x + 29, y, 2, 32);
      c.fillStyle = B.curbHi; c.fillRect(x + 28, y, 1, 32);
      for (let gy = 8; gy < 32; gy += 16) { c.fillStyle = B.curbD; c.fillRect(x + 28, y + gy, 4, 1); }
    }
  }

  function paintConcrete(c, x, y, col, row, B) {
    c.fillStyle = B.conc;
    c.fillRect(x, y, 32, 32);
    // Subtle poured-slab bevels (soft enough that large plazas don't look overly gridded)
    c.fillStyle = B.concHi;
    c.fillRect(x, y, 32, 1); c.fillRect(x, y, 1, 32);
    c.fillStyle = B.concD;
    c.fillRect(x, y + 31, 32, 1); c.fillRect(x + 31, y, 1, 32);

    // Subtle tonal variation between adjacent concrete pours
    if ((col * 3 + row * 7) % 5 === 0) {
      c.fillStyle = 'rgba(255,255,255,0.03)';
      c.fillRect(x + 1, y + 1, 30, 30);
    } else if ((col * 5 + row * 2) % 7 === 0) {
      c.fillStyle = 'rgba(0,0,0,0.05)';
      c.fillRect(x + 1, y + 1, 30, 30);
    }

    // Surface pitting & aggregate
    for (let i = 0; i < 10; i++) {
      const px = x + 3 + Math.floor(hash2(col + i, row * 3, 60) * 25);
      const py = y + 3 + Math.floor(hash2(col * 5, row + i, 61) * 25);
      c.fillStyle = hash2(col, row + i, 62) > 0.5 ? B.concD : B.concHi;
      c.fillRect(px, py, 1, 1);
    }

    // Cracks
    if (hash2(col, row, 63) > 0.68) {
      c.fillStyle = B.concDD;
      const cx = x + 5 + Math.floor(hash2(col, row, 64) * 14);
      const cy = y + 5 + Math.floor(hash2(col, row, 65) * 14);
      c.fillRect(cx, cy, 1, 5);
      c.fillRect(cx + 1, cy + 4, 3, 1);
      c.fillRect(cx + 3, cy + 5, 1, 4);
      c.fillRect(cx + 4, cy + 7, 3, 1);
    } else if (hash2(col, row, 66) > 0.88) {
      // Recessed floor drain grate
      c.fillStyle = B.concDD;
      c.fillRect(x + 11, y + 11, 10, 10);
      c.fillStyle = '#252930';
      c.fillRect(x + 12, y + 12, 8, 8);
      c.fillStyle = B.concD;
      for (let gy = 13; gy <= 18; gy += 2) c.fillRect(x + 13, y + gy, 6, 1);
      c.fillStyle = B.concHi;
      c.fillRect(x + 11, y + 21, 10, 1);
    }
  }

  function paintMetal(c, x, y, col, row, map, B, pad) {
    c.fillStyle = pad ? '#43505f' : B.metal;
    c.fillRect(x, y, 32, 32);
    // Bevel rim
    c.fillStyle = pad ? '#5e6f84' : B.metalHi;
    c.fillRect(x, y, 32, 2); c.fillRect(x, y, 2, 32);
    c.fillStyle = B.metalD;
    c.fillRect(x, y + 30, 32, 2); c.fillRect(x + 30, y, 2, 32);
    c.fillStyle = B.metalDD;
    c.fillRect(x, y + 31, 32, 1); c.fillRect(x + 31, y, 1, 32);

    // Corner rivets (2px with highlight & drop shadow)
    const riv = [[4, 4], [26, 4], [4, 26], [26, 26]];
    for (const [rx, ry] of riv) {
      c.fillStyle = B.metalDD; c.fillRect(x + rx + 1, y + ry + 1, 2, 2);
      c.fillStyle = '#8b9cb0'; c.fillRect(x + rx, y + ry, 2, 2);
      c.fillStyle = '#bac8d8'; c.fillRect(x + rx, y + ry, 1, 1);
    }

    // Inner decking details
    if (pad) {
      c.fillStyle = 'rgba(0,0,0,0.16)';
      c.fillRect(x + 8, y + 8, 16, 16);
      c.fillStyle = 'rgba(255,255,255,0.08)';
      c.fillRect(x + 8, y + 8, 16, 1);
    } else if (hash2(col, row, 70) > 0.45) {
      // Slotted industrial floor grate
      c.fillStyle = B.metalDD;
      c.fillRect(x + 7, y + 7, 18, 18);
      c.fillStyle = B.metalD;
      c.fillRect(x + 8, y + 8, 16, 16);
      for (let gy = 9; gy <= 21; gy += 3) {
        c.fillStyle = '#151b24'; c.fillRect(x + 9, y + gy, 14, 1);
        c.fillStyle = B.metalHi; c.fillRect(x + 9, y + gy + 1, 14, 1);
      }
    } else {
      // Diamond-plate tread ticks
      c.fillStyle = B.metalHi;
      for (let gy = 8; gy <= 22; gy += 6) {
        for (let gx = 8; gx <= 22; gx += 6) {
          c.fillRect(x + gx, y + gy, 2, 1);
          c.fillRect(x + gx + 1, y + gy + 1, 2, 1);
        }
      }
      if (hash2(col, row, 71) > 0.65) {
        // Rust patch
        c.fillStyle = '#6e4229';
        c.fillRect(x + 6, y + 19, 6, 3);
        c.fillStyle = '#8b5431';
        c.fillRect(x + 7, y + 20, 4, 1);
      }
    }

    // Auto-tiled yellow/black safety trim on catwalk edges bordering water
    if (!pad) {
      const paintHazardH = (hy) => {
        for (let hx = 0; hx < 32; hx += 8) {
          c.fillStyle = '#1b2029'; c.fillRect(x + hx, hy, 4, 3);
          c.fillStyle = '#cfa23a'; c.fillRect(x + hx + 4, hy, 4, 3);
        }
      };
      const paintHazardV = (hx) => {
        for (let hy = 0; hy < 32; hy += 8) {
          c.fillStyle = '#1b2029'; c.fillRect(hx, y + hy, 3, 4);
          c.fillStyle = '#cfa23a'; c.fillRect(hx, y + hy + 4, 3, 4);
        }
      };
      if (tileAt(map, col, row - 1) === '~') paintHazardH(y);
      if (tileAt(map, col, row + 1) === '~') paintHazardH(y + 29);
      if (tileAt(map, col - 1, row) === '~') paintHazardV(x);
      if (tileAt(map, col + 1, row) === '~') paintHazardV(x + 29);
    }
  }

  function paintWater(c, x, y, col, row, map, B) {
    c.fillStyle = B.waterMid;
    c.fillRect(x, y, 32, 32);

    // Subtle deep currents & wave bands
    for (let i = 0; i < 8; i++) {
      const px = x + Math.floor(hash2(col * 3 + i, row * 5, 80) * 24);
      const py = y + Math.floor(hash2(col * 7, row * 2 + i, 81) * 28);
      const w = 4 + (i % 4) * 2;
      c.fillStyle = hash2(col + i, row, 82) > 0.48 ? B.waterDeep : B.waterL;
      c.fillRect(px, py, w, 2);
    }

    // Occasional submerged pipe / grating shadow in deep water
    const land = (cc, rr) => WALKABLE.has(tileAt(map, cc, rr)) || isWall(tileAt(map, cc, rr));
    const nL = land(col, row - 1), sL = land(col, row + 1), wL = land(col - 1, row), eL = land(col + 1, row);
    if (!nL && !sL && !wL && !eL && hash2(col, row, 83) > 0.78) {
      c.fillStyle = B.waterDeep;
      c.fillRect(x + 6, y + 12, 20, 6);
      c.fillStyle = '#092028';
      c.fillRect(x + 8, y + 14, 16, 2);
    }

    // 2.5D recessed concrete/stone bulkhead shoreline & mossy scum
    if (nL) {
      // North embankment vertical drop wall (shows water sits lower than the dock/ground!)
      c.fillStyle = '#222831'; c.fillRect(x, y, 32, 6);
      c.fillStyle = '#3b444f'; c.fillRect(x, y, 32, 2);
      c.fillStyle = '#2c343e'; c.fillRect(x, y + 2, 32, 3);
      for (let bx = 4; bx < 32; bx += 8) { c.fillStyle = '#1b2028'; c.fillRect(x + bx, y, 1, 5); }
      // Water shadow + toxic algae/foam line
      c.fillStyle = 'rgba(4,10,16,0.45)'; c.fillRect(x, y + 6, 32, 3);
      c.fillStyle = B.algae; c.fillRect(x, y + 5, 32, 2);
      c.fillStyle = B.algaeL;
      c.fillRect(x + 4, y + 6, 8, 1); c.fillRect(x + 19, y + 6, 7, 1);
      c.fillStyle = B.waterFoam;
      c.fillRect(x + 6, y + 7, 4, 1); c.fillRect(x + 21, y + 7, 3, 1);
    }
    if (sL) {
      c.fillStyle = B.algae; c.fillRect(x, y + 29, 32, 3);
      c.fillStyle = B.algaeL; c.fillRect(x + 3, y + 28, 7, 1); c.fillRect(x + 18, y + 28, 9, 1);
      c.fillStyle = '#1e252e'; c.fillRect(x, y + 31, 32, 1);
    }
    if (wL) {
      c.fillStyle = '#2a323c'; c.fillRect(x, y, 3, 32);
      c.fillStyle = 'rgba(4,10,16,0.35)'; c.fillRect(x + 3, y, 3, 32);
      c.fillStyle = B.algae; c.fillRect(x + 2, y, 2, 32);
      c.fillStyle = B.algaeL; c.fillRect(x + 3, y + 8, 1, 7); c.fillRect(x + 3, y + 20, 1, 5);
    }
    if (eL) {
      c.fillStyle = '#2a323c'; c.fillRect(x + 29, y, 3, 32);
      c.fillStyle = B.algae; c.fillRect(x + 28, y, 2, 32);
      c.fillStyle = B.algaeL; c.fillRect(x + 28, y + 6, 1, 6); c.fillRect(x + 28, y + 18, 1, 7);
    }
  }

  function paintConcreteWall(c, x, y, col, row, map) {
    const N = isWall(tileAt(map, col, row - 1));
    const S = isWall(tileAt(map, col, row + 1));
    const W = isWall(tileAt(map, col - 1, row));
    const E = isWall(tileAt(map, col + 1, row));
    const roofH = S ? 32 : 20;

    // 1. Roof cap (top face)
    c.fillStyle = '#73685e';
    c.fillRect(x, y, 32, roofH);

    // Subtle roof slab texture
    c.fillStyle = '#685e55';
    c.fillRect(x + 2, y + 2, 28, Math.max(2, roofH - 4));
    for (let i = 0; i < 6; i++) {
      const px = x + 3 + Math.floor(hash2(col + i, row, 90) * 24);
      const py = y + 3 + Math.floor(hash2(col, row + i, 91) * Math.max(2, roofH - 6));
      c.fillStyle = i % 2 ? '#5d534b' : '#7f7368';
      c.fillRect(px, py, 2, 1);
    }

    // Auto-tiled roof bevel edges
    if (!N) {
      c.fillStyle = '#2a2422'; c.fillRect(x, y, 32, 1);
      c.fillStyle = '#b4a38f'; c.fillRect(x, y + 1, 32, 2);
      c.fillStyle = '#928374'; c.fillRect(x, y + 3, 32, 1);
    }
    if (!W) {
      c.fillStyle = '#2a2422'; c.fillRect(x, y, 1, roofH);
      c.fillStyle = '#a99986'; c.fillRect(x + 1, y + (N ? 0 : 1), 2, roofH - (N ? 0 : 1));
    }
    if (!E) {
      c.fillStyle = '#47403b'; c.fillRect(x + 29, y, 2, roofH);
      c.fillStyle = '#2a2422'; c.fillRect(x + 31, y, 1, roofH);
    }
    if (!S) {
      // Crisp lip between roof cap and front vertical wall
      c.fillStyle = '#9a8b7a'; c.fillRect(x + (W ? 0 : 1), y + roofH - 2, 32 - (W ? 0 : 1) - (E ? 0 : 1), 1);
      c.fillStyle = '#332c29'; c.fillRect(x, y + roofH - 1, 32, 1);
    }

    // Occasional rooftop vent or seam
    if (hash2(col, row, 92) > 0.78 && roofH >= 20) {
      c.fillStyle = '#47403b'; c.fillRect(x + 9, y + 6, 14, 9);
      c.fillStyle = '#322d2a'; c.fillRect(x + 10, y + 7, 12, 7);
      c.fillStyle = '#8d8072';
      for (let vy = 8; vy <= 12; vy += 2) c.fillRect(x + 11, y + vy, 10, 1);
    }

    // 2. Front vertical facade (2.5D depth when open to the south)
    if (!S) {
      const fy = y + roofH;
      const fh = 32 - roofH; // 12px
      c.fillStyle = '#4f4640';
      c.fillRect(x, fy, 32, fh);
      // Brick/block courses
      c.fillStyle = '#3c3531';
      c.fillRect(x, fy + 5, 32, 1);
      c.fillRect(x + 10, fy, 1, 5); c.fillRect(x + 22, fy, 1, 5);
      c.fillRect(x + 5, fy + 6, 1, 5); c.fillRect(x + 16, fy + 6, 1, 5); c.fillRect(x + 27, fy + 6, 1, 5);
      // Subtle top block highlights
      c.fillStyle = '#625850';
      c.fillRect(x + 2, fy + 1, 7, 1); c.fillRect(x + 12, fy + 1, 9, 1); c.fillRect(x + 24, fy + 1, 6, 1);
      c.fillRect(x + 7, fy + 7, 8, 1); c.fillRect(x + 18, fy + 7, 8, 1);
      // Vertical weather stain
      if (hash2(col, row, 93) > 0.55) {
        const sx = x + 6 + Math.floor(hash2(col, row, 94) * 18);
        c.fillStyle = 'rgba(28,23,22,0.45)';
        c.fillRect(sx, fy, 2, fh - 2);
      }
      // Side edges & dark grounded base plinth
      if (!W) { c.fillStyle = '#25201e'; c.fillRect(x, fy, 1, fh); }
      if (!E) { c.fillStyle = '#25201e'; c.fillRect(x + 31, fy, 1, fh); }
      c.fillStyle = '#2d2725'; c.fillRect(x, y + 30, 32, 1);
      c.fillStyle = '#1b1718'; c.fillRect(x, y + 31, 32, 1);
    }
  }

  function paintMetalWall(c, x, y, col, row, map) {
    const N = isWall(tileAt(map, col, row - 1));
    const S = isWall(tileAt(map, col, row + 1));
    const W = isWall(tileAt(map, col - 1, row));
    const E = isWall(tileAt(map, col + 1, row));
    const roofH = S ? 32 : 20;

    // 1. Armored steel roof plating
    c.fillStyle = '#5c3b36';
    c.fillRect(x, y, 32, roofH);
    c.fillStyle = '#4e312e';
    c.fillRect(x + 2, y + 2, 28, Math.max(2, roofH - 4));

    // Corrugated roof seams
    c.fillStyle = '#3c2424';
    for (let px = 8; px < 30; px += 8) c.fillRect(x + px, y + (N ? 0 : 3), 1, roofH - (N ? 0 : 3) - (S ? 0 : 2));
    c.fillStyle = '#754b42';
    for (let px = 9; px < 30; px += 8) c.fillRect(x + px, y + (N ? 0 : 3), 1, roofH - (N ? 0 : 3) - (S ? 0 : 2));

    // Auto-tiled roof bevels
    if (!N) {
      c.fillStyle = '#1f1416'; c.fillRect(x, y, 32, 1);
      c.fillStyle = '#a86953'; c.fillRect(x, y + 1, 32, 2);
    }
    if (!W) {
      c.fillStyle = '#1f1416'; c.fillRect(x, y, 1, roofH);
      c.fillStyle = '#965c49'; c.fillRect(x + 1, y + (N ? 0 : 1), 2, roofH - (N ? 0 : 1));
    }
    if (!E) {
      c.fillStyle = '#362020'; c.fillRect(x + 29, y, 2, roofH);
      c.fillStyle = '#1f1416'; c.fillRect(x + 31, y, 1, roofH);
    }
    if (!S) {
      c.fillStyle = '#9c624d'; c.fillRect(x + (W ? 0 : 1), y + roofH - 2, 32 - (W ? 0 : 1) - (E ? 0 : 1), 1);
      c.fillStyle = '#241618'; c.fillRect(x, y + roofH - 1, 32, 1);
    }

    // Rivets & rust accents on roof
    c.fillStyle = '#d19664';
    c.fillRect(x + 4, y + 4, 1, 1); c.fillRect(x + 27, y + 4, 1, 1);
    if (roofH >= 20) { c.fillRect(x + 4, y + 16, 1, 1); c.fillRect(x + 27, y + 16, 1, 1); }
    if (hash2(col, row, 95) > 0.65) {
      c.fillStyle = '#7e3e28';
      c.fillRect(x + 12, y + 8, 6, 4);
      c.fillStyle = '#9e5233';
      c.fillRect(x + 13, y + 9, 3, 2);
    }

    // 2. Front armored bulkhead facade (2.5D)
    if (!S) {
      const fy = y + roofH;
      const fh = 32 - roofH;
      c.fillStyle = '#3c2424';
      c.fillRect(x, fy, 32, fh);
      // Heavy vertical bulkhead ribs
      for (let rx = 4; rx < 30; rx += 6) {
        c.fillStyle = '#291719'; c.fillRect(x + rx, fy + 1, 2, fh - 3);
        c.fillStyle = '#5c3935'; c.fillRect(x + rx + 2, fy + 1, 1, fh - 3);
      }
      // Occasional hazard stripe or dim ARC status slit on facade
      if (hash2(col, row, 96) > 0.72) {
        c.fillStyle = '#d5a33e';
        c.fillRect(x + 7, fy + 6, 3, 2); c.fillRect(x + 12, fy + 6, 3, 2);
      } else if (hash2(col, row, 97) > 0.8) {
        c.fillStyle = '#191418'; c.fillRect(x + 12, fy + 4, 8, 3);
        c.fillStyle = '#3fd0c9'; c.fillRect(x + 13, fy + 5, 6, 1);
      }
      if (!W) { c.fillStyle = '#1a1114'; c.fillRect(x, fy, 1, fh); }
      if (!E) { c.fillStyle = '#1a1114'; c.fillRect(x + 31, fy, 1, fh); }
      c.fillStyle = '#241618'; c.fillRect(x, y + 30, 32, 1);
      c.fillStyle = '#140d10'; c.fillRect(x, y + 31, 32, 1);
    }
  }

  function paintRock(c, x, y, col, row, map, B) {
    const N = tileAt(map, col, row - 1) === 'r';
    const S = tileAt(map, col, row + 1) === 'r';
    const W = tileAt(map, col - 1, row) === 'r';
    const E = tileAt(map, col + 1, row) === 'r';
    const cliff = (N ? 1 : 0) + (S ? 1 : 0) + (W ? 1 : 0) + (E ? 1 : 0) >= 2;

    if (cliff) {
      // Connected canyon/cliff rock mass with craggy natural edges
      paintDirt(c, x, y, col, row, B, false);
      const padN = N ? 0 : 3, padS = S ? 0 : 3, padW = W ? 0 : 3, padE = E ? 0 : 3;
      c.fillStyle = '#1b181f';
      c.fillRect(x + padW, y + padN, 32 - padW - padE, 32 - padN - padS);
      c.fillStyle = B.rockM;
      c.fillRect(x + padW + (W ? 0 : 1), y + padN + (N ? 0 : 1), 32 - padW - padE - (W ? 0 : 1) - (E ? 0 : 1), 32 - padN - padS - (N ? 0 : 1) - (S ? 0 : 1));

      // Jagged craggy edge protrusions so cliffs never look like flat boxes
      if (!N) {
        for (let sx = 0; sx < 32; sx += 4) {
          const j = Math.floor(hash2(col * 8 + sx, row, 104) * 3);
          c.fillStyle = '#1b181f'; c.fillRect(x + sx, y + j, 4, 2);
          c.fillStyle = B.rockHi; c.fillRect(x + sx, y + j + 2, 4, 2);
          c.fillStyle = B.rockL; c.fillRect(x + sx, y + j + 4, 4, 2);
        }
      }
      if (!S) {
        for (let sx = 0; sx < 32; sx += 4) {
          const j = Math.floor(hash2(col * 8 + sx, row, 105) * 3);
          c.fillStyle = B.rockD; c.fillRect(x + sx, y + 21, 4, 8 - j);
          c.fillStyle = B.rockBase; c.fillRect(x + sx, y + 28 - j, 4, 2);
          c.fillStyle = '#1b181f'; c.fillRect(x + sx, y + 30 - j, 4, 1);
        }
        c.fillStyle = B.rockL; c.fillRect(x + 3, y + 20, 10, 1); c.fillRect(x + 17, y + 20, 11, 1);
        for (let cx = 6; cx < 30; cx += 9) { c.fillStyle = B.rockBase; c.fillRect(x + cx, y + 21, 2, 7); }
      }
      if (!W) {
        for (let sy = 0; sy < 32; sy += 4) {
          const j = Math.floor(hash2(col, row * 8 + sy, 106) * 3);
          c.fillStyle = '#1b181f'; c.fillRect(x + j, y + sy, 2, 4);
          c.fillStyle = B.rockL; c.fillRect(x + j + 2, y + sy, 2, 4);
        }
      }
      if (!E) {
        for (let sy = 0; sy < 32; sy += 4) {
          const j = Math.floor(hash2(col, row * 8 + sy, 107) * 3);
          c.fillStyle = B.rockD; c.fillRect(x + 28 - j, y + sy, 2, 4);
          c.fillStyle = '#1b181f'; c.fillRect(x + 30 - j, y + sy, 1, 4);
        }
      }

      // Faceted rocky ridges on top
      for (let i = 0; i < 4; i++) {
        const rx = x + 4 + Math.floor(hash2(col + i, row, 101) * 16);
        const ry = y + 5 + Math.floor(hash2(col, row + i, 102) * 12);
        const rw = 6 + Math.floor(hash2(col + i, row + i, 103) * 6);
        c.fillStyle = B.rockL; c.fillRect(rx, ry, rw, 3);
        c.fillStyle = B.rockHi; c.fillRect(rx + 1, ry, Math.max(2, rw - 3), 1);
        c.fillStyle = B.rockBase; c.fillRect(rx + 1, ry + 3, rw - 1, 2);
      }
      return;
    }

    // Standalone sculpted boulder sitting on dirt
    paintDirt(c, x, y, col, row, B, false);
    const big = hash2(col, row, 100) > 0.35;
    // Ground contact shadow
    c.fillStyle = 'rgba(7,8,15,0.48)';
    c.fillRect(x + 4, y + 24, 24, 5);
    c.fillRect(x + 7, y + 28, 18, 2);

    if (big) {
      // Dark outline
      c.fillStyle = '#1b1922';
      c.fillRect(x + 6, y + 5, 20, 20);
      c.fillRect(x + 4, y + 9, 24, 15);
      c.fillRect(x + 9, y + 3, 14, 4);
      // Mid stone body
      c.fillStyle = B.rockM;
      c.fillRect(x + 7, y + 6, 18, 17);
      c.fillRect(x + 5, y + 10, 22, 12);
      c.fillRect(x + 10, y + 4, 12, 4);
      // Sunlit top-left facets
      c.fillStyle = B.rockL;
      c.fillRect(x + 8, y + 6, 14, 6);
      c.fillRect(x + 6, y + 10, 9, 7);
      c.fillStyle = B.rockHi;
      c.fillRect(x + 10, y + 5, 10, 2);
      c.fillRect(x + 7, y + 9, 5, 2);
      // Shaded lower-right facets & crevice
      c.fillStyle = B.rockD;
      c.fillRect(x + 20, y + 11, 6, 10);
      c.fillRect(x + 8, y + 20, 16, 4);
      c.fillStyle = B.rockBase;
      c.fillRect(x + 15, y + 11, 2, 6);
      c.fillRect(x + 13, y + 15, 4, 2);
    } else {
      c.fillStyle = '#1b1922';
      c.fillRect(x + 7, y + 10, 18, 14);
      c.fillRect(x + 10, y + 7, 12, 5);
      c.fillStyle = B.rockM;
      c.fillRect(x + 8, y + 11, 16, 12);
      c.fillRect(x + 11, y + 8, 10, 4);
      c.fillStyle = B.rockL;
      c.fillRect(x + 9, y + 10, 10, 5);
      c.fillStyle = B.rockHi;
      c.fillRect(x + 11, y + 9, 7, 2);
      c.fillStyle = B.rockD;
      c.fillRect(x + 18, y + 14, 6, 8);
      c.fillRect(x + 10, y + 20, 12, 3);
    }
  }

  function paintTree(c, x, y, col, row, B) {
    paintDirt(c, x, y, col, row, B, true);
    // Soft multi-step canopy ground shadow
    c.fillStyle = 'rgba(6,8,15,0.48)';
    c.fillRect(x + 5, y + 23, 22, 6);
    c.fillRect(x + 8, y + 28, 16, 2);
    // Trunk with root flare & bark shading
    c.fillStyle = '#1d1412';
    c.fillRect(x + 13, y + 21, 6, 8);
    c.fillStyle = '#473226';
    c.fillRect(x + 14, y + 22, 4, 6);
    c.fillStyle = '#634734';
    c.fillRect(x + 14, y + 22, 2, 5);
    c.fillStyle = '#2d1e19';
    c.fillRect(x + 12, y + 27, 2, 2); c.fillRect(x + 18, y + 27, 2, 2);

    // Canopy outer dark outline
    c.fillStyle = '#0f1d1d';
    c.fillRect(x + 5, y + 7, 22, 16);
    c.fillRect(x + 3, y + 11, 26, 10);
    c.fillRect(x + 9, y + 3, 14, 6);
    c.fillRect(x + 8, y + 21, 16, 3);

    // Deep canopy shadow layer
    c.fillStyle = '#19302c';
    c.fillRect(x + 6, y + 8, 20, 14);
    c.fillRect(x + 4, y + 12, 24, 8);
    c.fillRect(x + 10, y + 4, 12, 6);

    // Mid-tone foliage lobes (clustered pixel-art silhouette)
    c.fillStyle = '#294937';
    c.fillRect(x + 6, y + 8, 14, 9);
    c.fillRect(x + 5, y + 12, 10, 7);
    c.fillRect(x + 15, y + 9, 10, 8);
    c.fillRect(x + 10, y + 5, 10, 5);

    // Sunlit upper-left leaf clusters
    c.fillStyle = '#446b3e';
    c.fillRect(x + 8, y + 6, 9, 5);
    c.fillRect(x + 6, y + 11, 7, 5);
    c.fillRect(x + 16, y + 10, 7, 4);
    c.fillRect(x + 11, y + 13, 6, 4);

    // Brightest leaf highlights (crisp 1-2px clusters)
    c.fillStyle = '#6d944a';
    c.fillRect(x + 10, y + 6, 4, 2);
    c.fillRect(x + 7, y + 11, 3, 2);
    c.fillRect(x + 17, y + 10, 3, 2);
    c.fillStyle = '#92b660';
    c.fillRect(x + 11, y + 6, 2, 1);
    c.fillRect(x + 8, y + 11, 1, 1);

    // Deep underside shadow pockets
    c.fillStyle = '#122422';
    c.fillRect(x + 19, y + 18, 7, 3);
    c.fillRect(x + 10, y + 20, 8, 2);
  }

  function paintContainer(c, x, y, col, row, B) {
    const palettes = [
      ['#8d5c26', '#b57d32', '#daa547', '#4a2f18', '#68421d'], // ochre
      ['#1e5d60', '#2b7f7e', '#58baa9', '#12383e', '#17484c'], // teal
      ['#7c352b', '#a54837', '#d16d4f', '#3f1e1c', '#5c2822'], // crimson
      ['#4a5060', '#636c7e', '#929cb0', '#252934', '#383d4b'], // slate
    ];
    const p = palettes[Math.floor(hash2(col, row, 110) * palettes.length)];

    // Ground contact shadow
    c.fillStyle = 'rgba(6,8,15,0.48)';
    c.fillRect(x + 3, y + 27, 27, 4);

    // Outer crisp dark outline
    c.fillStyle = '#13161e';
    c.fillRect(x + 2, y + 3, 28, 26);

    // --- 2.5D Roof face (y+4 .. y+18, 15px) ---
    c.fillStyle = p[1];
    c.fillRect(x + 3, y + 4, 26, 15);
    // Sunlit top-left rim
    c.fillStyle = p[2];
    c.fillRect(x + 3, y + 4, 26, 2);
    c.fillRect(x + 3, y + 4, 2, 15);
    // Roof corrugation ridges
    for (let rx = 7; rx <= 24; rx += 3) {
      c.fillStyle = p[0]; c.fillRect(x + rx, y + 6, 1, 11);
      c.fillStyle = p[2]; c.fillRect(x + rx + 1, y + 6, 1, 10);
    }
    // Roof corner casting blocks
    c.fillStyle = p[3];
    c.fillRect(x + 3, y + 4, 3, 3); c.fillRect(x + 26, y + 4, 3, 3);
    c.fillRect(x + 3, y + 16, 3, 3); c.fillRect(x + 26, y + 16, 3, 3);
    c.fillStyle = p[2];
    c.fillRect(x + 4, y + 5, 1, 1); c.fillRect(x + 27, y + 5, 1, 1);

    // Roof lip shadow
    c.fillStyle = p[3];
    c.fillRect(x + 3, y + 19, 26, 1);

    // --- 2.5D Front vertical wall (y+20 .. y+27, 8px) ---
    c.fillStyle = p[4];
    c.fillRect(x + 3, y + 20, 26, 8);
    // Vertical corrugated ribs on front face
    for (let rx = 6; rx <= 25; rx += 3) {
      c.fillStyle = p[3]; c.fillRect(x + rx, y + 20, 1, 7);
      c.fillStyle = p[0]; c.fillRect(x + rx + 1, y + 20, 1, 7);
    }
    // Corner posts + center locking bar
    c.fillStyle = p[3];
    c.fillRect(x + 3, y + 20, 2, 8); c.fillRect(x + 27, y + 20, 2, 8);
    c.fillStyle = '#c5ceda';
    c.fillRect(x + 15, y + 20, 2, 7);
    c.fillStyle = p[3];
    c.fillRect(x + 14, y + 23, 4, 2);
    // Stencil serial dash on left side
    c.fillStyle = 'rgba(244,241,222,0.55)';
    c.fillRect(x + 7, y + 22, 4, 1); c.fillRect(x + 7, y + 24, 3, 1);
    // Occasional rust patch
    if (hash2(col, row, 111) > 0.6) {
      c.fillStyle = '#6c3820';
      c.fillRect(x + 19, y + 11, 5, 3);
    }
    // Grounded base line
    c.fillStyle = '#13161e';
    c.fillRect(x + 3, y + 27, 26, 1);
  }

  function paintPipe(c, x, y, col, row) {
    // Concrete plinth base
    c.fillStyle = 'rgba(6,8,15,0.45)';
    c.fillRect(x + 3, y + 26, 26, 4);
    c.fillStyle = '#1b2028';
    c.fillRect(x + 4, y + 23, 24, 6);
    c.fillStyle = '#4f545c';
    c.fillRect(x + 5, y + 24, 22, 4);

    // Side copper/steel pipe manifolds
    c.fillStyle = '#141a22';
    c.fillRect(x + 2, y + 11, 5, 9); c.fillRect(x + 25, y + 11, 5, 9);
    c.fillStyle = '#7c5338';
    c.fillRect(x + 3, y + 12, 3, 7); c.fillRect(x + 26, y + 12, 3, 7);
    c.fillStyle = '#b87d52';
    c.fillRect(x + 3, y + 12, 3, 2); c.fillRect(x + 26, y + 12, 3, 2);

    // Main 2.5D transformer housing
    c.fillStyle = '#131922';
    c.fillRect(x + 5, y + 4, 22, 21);

    // Top housing cap (y+5 .. y+16)
    c.fillStyle = '#485668';
    c.fillRect(x + 6, y + 5, 20, 12);
    c.fillStyle = '#73879e';
    c.fillRect(x + 6, y + 5, 20, 2); c.fillRect(x + 6, y + 5, 2, 12);
    // Steel strapping bands
    c.fillStyle = '#92a5ba';
    c.fillRect(x + 10, y + 5, 2, 12); c.fillRect(x + 20, y + 5, 2, 12);
    c.fillStyle = '#26303c';
    c.fillRect(x + 12, y + 6, 1, 11); c.fillRect(x + 22, y + 6, 1, 11);

    // Front vertical panel (y+17 .. y+24)
    c.fillStyle = '#2f3a47';
    c.fillRect(x + 6, y + 17, 20, 7);
    c.fillStyle = '#1c242e';
    c.fillRect(x + 6, y + 17, 20, 1);
    // Cooling louvers
    for (let lx = 8; lx <= 22; lx += 4) {
      c.fillStyle = '#192029'; c.fillRect(x + lx, y + 19, 2, 4);
    }

    // Recessed glowing status beacon (matches this.lamps at logical x+9, y+8 -> device x+18, y+16)
    const lightCol = pipeLight(col, row);
    c.fillStyle = '#11161e';
    c.fillRect(x + 14, y + 11, 6, 5);
    c.fillStyle = lightCol;
    c.fillRect(x + 15, y + 12, 4, 3);
    c.fillStyle = '#fff8e0';
    c.fillRect(x + 15, y + 12, 2, 1);
  }

  /* ---------------- Ground Transitions & Environmental Props ---------------- */

  function paintTransitionsAndProps(c, map, B) {
    const W = map.mapW, H = map.mapH;
    for (let row = 0; row < H; row++) {
      for (let col = 0; col < W; col++) {
        const ch = map.rows[row][col];
        const x = col * 32, y = row * 32;

        // 1. Contact ambient occlusion on walkable tiles next to tall solids
        if (WALKABLE.has(ch)) {
          const nSolid = SOLID.has(tileAt(map, col, row - 1)) && tileAt(map, col, row - 1) !== '~';
          const wSolid = SOLID.has(tileAt(map, col - 1, row)) && tileAt(map, col - 1, row) !== '~';
          if (nSolid) {
            c.fillStyle = 'rgba(5,7,14,0.34)'; c.fillRect(x, y, 32, 3);
            c.fillStyle = 'rgba(5,7,14,0.16)'; c.fillRect(x, y + 3, 32, 2);
          }
          if (wSolid) {
            c.fillStyle = 'rgba(5,7,14,0.24)'; c.fillRect(x, y, 3, 32);
          }
        }

        // 2. Soft dirt/grass encroachment onto concrete & metal edges
        if (ch === 'f' || ch === '=') {
          const dust = (cc, rr) => { const t = tileAt(map, cc, rr); return t === '.' || t === ','; };
          c.fillStyle = B.dirt;
          if (dust(col, row - 1)) {
            for (let i = 0; i < 32; i += 4) if (hash2(col + i, row, 130) > 0.38) c.fillRect(x + i, y, 3, 2);
          }
          if (dust(col, row + 1)) {
            for (let i = 0; i < 32; i += 4) if (hash2(col + i, row, 131) > 0.38) c.fillRect(x + i, y + 30, 3, 2);
          }
          if (dust(col - 1, row)) {
            for (let i = 0; i < 32; i += 4) if (hash2(col, row + i, 132) > 0.38) c.fillRect(x, y + i, 2, 3);
          }
          if (dust(col + 1, row)) {
            for (let i = 0; i < 32; i += 4) if (hash2(col, row + i, 133) > 0.38) c.fillRect(x + 30, y + i, 2, 3);
          }
        }

        // 3. Environmental storytelling micro-props on open ground
        if (ch === '.' || ch === 'f') {
          // Power cable snaking south from ARC metal walls or pipes
          const above = tileAt(map, col, row - 1);
          if ((above === 'H' || above === 'p') && hash2(col, row, 140) > 0.62) {
            c.fillStyle = '#151922';
            c.fillRect(x + 14, y, 3, 10);
            c.fillRect(x + 15, y + 9, 4, 3);
            c.fillRect(x + 18, y + 11, 3, 7);
            c.fillStyle = '#384354';
            c.fillRect(x + 15, y, 1, 9);
            c.fillRect(x + 19, y + 11, 1, 6);
          }
          // Scattered rusted metal scrap plate on dirt
          if (ch === '.' && hash2(col, row, 141) > 0.92) {
            const sx = x + 6 + Math.floor(hash2(col, row, 142) * 14);
            const sy = y + 6 + Math.floor(hash2(col, row, 143) * 14);
            c.fillStyle = 'rgba(5,7,14,0.38)'; c.fillRect(sx + 1, sy + 1, 7, 5);
            c.fillStyle = '#58443b'; c.fillRect(sx, sy, 7, 5);
            c.fillStyle = '#7e5c48'; c.fillRect(sx, sy, 6, 1);
            c.fillStyle = '#2d2424'; c.fillRect(sx + 2, sy + 2, 1, 1); c.fillRect(sx + 5, sy + 2, 1, 1);
          }
        }
      }
    }
  }

  class World {
    constructor(map) {
      this.map = map || D.MAPS[0];
      this.w = this.map.mapW;
      this.h = this.map.mapH;
      this.rows = this.map.rows;
      if (this.rows.length !== this.h) throw new Error('Map height mismatch');
      this.grid = [];
      this.solid = new Uint8Array(this.w * this.h);
      this.tall = new Uint8Array(this.w * this.h); // blocks sight, shots and fliers: solid, except water
      this.waterTiles = [];
      this.lamps = []; // glowing warning lights on pipes
      this.flow = null;
      this.cache = null;
      for (let y = 0; y < this.h; y++) {
        const row = this.rows[y];
        if (row.length !== this.w) throw new Error('Map width mismatch at row ' + y + ': ' + row.length);
        for (let x = 0; x < this.w; x++) {
          const ch = row[x];
          this.grid.push(ch);
          if (SOLID.has(ch)) this.solid[y * this.w + x] = 1;
          if (SOLID.has(ch) && ch !== '~') this.tall[y * this.w + x] = 1;
          if (ch === '~') {
            const land = (cc, rr) => WALKABLE.has(tileAt(this.map, cc, rr));
            this.waterTiles.push({
              x, y,
              n: land(x, y - 1), s: land(x, y + 1), w: land(x - 1, y), e: land(x + 1, y),
            });
          }
          if (ch === 'p') this.lamps.push({ x: x * TILE + 9, y: y * TILE + 7, color: pipeLight(x, y) });
        }
      }
      this.pxW = this.w * TILE;
      this.pxH = this.h * TILE;
      this.buildCache();
    }

    tile(col, row) {
      if (col < 0 || row < 0 || col >= this.w || row >= this.h) return 'r';
      return this.grid[row * this.w + col];
    }

    solidTile(col, row, grid = this.solid) {
      if (col < 0 || row < 0 || col >= this.w || row >= this.h) return true;
      return grid[row * this.w + col] === 1;
    }

    solidPixel(px, py, grid) {
      return this.solidTile(Math.floor(px / TILE), Math.floor(py / TILE), grid);
    }

    /** Is this point inside something that stops sight and shots? Water does not. */
    tallPixel(px, py) {
      return this.solidPixel(px, py, this.tall);
    }

    isPadTile(col, row) {
      return this.tile(col, row) === 'x';
    }

    circleSolid(cx, cy, r, grid = this.solid) {
      const c0 = Math.floor((cx - r) / TILE), c1 = Math.floor((cx + r) / TILE);
      const r0 = Math.floor((cy - r) / TILE), r1 = Math.floor((cy + r) / TILE);
      for (let ry = r0; ry <= r1; ry++) {
        for (let rx = c0; rx <= c1; rx++) {
          if (!this.solidTile(rx, ry, grid)) continue;
          const nx = Math.max(rx * TILE, Math.min(cx, rx * TILE + TILE));
          const ny = Math.max(ry * TILE, Math.min(cy, ry * TILE + TILE));
          const dx = cx - nx, dy = cy - ny;
          if (dx * dx + dy * dy < r * r) return true;
        }
      }
      return false;
    }

    /** Moves a circle with axis-separated collision. Mutates entity x/y. Returns {hitX, hitY}. */
    moveCircle(ent, dx, dy, r, grid) {
      let hitX = false, hitY = false;
      if (dx !== 0) {
        const nx = ent.x + dx;
        if (!this.circleSolid(nx, ent.y, r, grid)) ent.x = nx;
        else hitX = true;
      }
      if (dy !== 0) {
        const ny = ent.y + dy;
        if (!this.circleSolid(ent.x, ny, r, grid)) ent.y = ny;
        else hitY = true;
      }
      return { hitX, hitY };
    }

    /** Can something at one point see or shoot the other? */
    lineOfSight(x1, y1, x2, y2) {
      return this.lineClear(x1, y1, x2, y2, this.tall);
    }

    /** Can something walk straight from one point to the other? Water is in the way here. */
    clearPath(x1, y1, x2, y2) {
      return this.lineClear(x1, y1, x2, y2, this.solid);
    }

    lineClear(x1, y1, x2, y2, grid) {
      const dx = x2 - x1, dy = y2 - y1;
      const dist = Math.hypot(dx, dy);
      if (dist < 1) return true;
      const steps = Math.ceil(dist / 5);
      for (let i = 1; i < steps; i++) {
        const t = i / steps;
        const px = x1 + dx * t, py = y1 + dy * t;
        if (this.solidPixel(px, py, grid)) return false;
      }
      return true;
    }

    computeFlow(px, py) {
      const sc = Math.floor(px / TILE), sr = Math.floor(py / TILE);
      if (sc < 0 || sr < 0 || sc >= this.w || sr >= this.h) return;
      const flow = this.flow || new Int16Array(this.w * this.h);
      flow.fill(-1);
      const q = new Int32Array(this.w * this.h);
      let head = 0, tail = 0;
      const start = sr * this.w + sc;
      if (this.solid[start]) return;
      flow[start] = 0;
      q[tail++] = start;
      while (head < tail) {
        const idx = q[head++];
        const x = idx % this.w, y = (idx / this.w) | 0;
        const nd = flow[idx] + 1;
        if (x > 0) { const n = idx - 1; if (flow[n] < 0 && !this.solid[n]) { flow[n] = nd; q[tail++] = n; } }
        if (x < this.w - 1) { const n = idx + 1; if (flow[n] < 0 && !this.solid[n]) { flow[n] = nd; q[tail++] = n; } }
        if (y > 0) { const n = idx - this.w; if (flow[n] < 0 && !this.solid[n]) { flow[n] = nd; q[tail++] = n; } }
        if (y < this.h - 1) { const n = idx + this.w; if (flow[n] < 0 && !this.solid[n]) { flow[n] = nd; q[tail++] = n; } }
      }
      this.flow = flow;
    }

    /** Returns unit-ish vector toward the player following the flow field, or null. */
    flowStep(px, py) {
      const flow = this.flow;
      if (!flow) return null;
      const cx = Math.floor(px / TILE), cy = Math.floor(py / TILE);
      if (cx < 0 || cy < 0 || cx >= this.w || cy >= this.h) return null;
      const idx = cy * this.w + cx;
      let best = flow[idx];
      if (best < 0) return null;
      let bx = -1, by = -1;
      const tryN = (nx, ny) => {
        if (nx < 0 || ny < 0 || nx >= this.w || ny >= this.h) return;
        const v = flow[ny * this.w + nx];
        if (v >= 0 && v < best) { best = v; bx = nx; by = ny; }
      };
      // Prefer diagonals first for more natural movement.
      const dirs = [[1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]];
      for (const [dx, dy] of dirs) {
        const nx = cx + dx, ny = cy + dy;
        if (dx !== 0 && dy !== 0) {
          // Only cut corners when both adjacent orthogonal cells are open.
          if (this.solidTile(cx + dx, cy) || this.solidTile(cx, cy + dy)) continue;
        }
        tryN(nx, ny);
      }
      if (bx < 0) return null;
      const tx = bx * TILE + TILE / 2, ty = by * TILE + TILE / 2;
      let vx = tx - px, vy = ty - py;
      const len = Math.hypot(vx, vy) || 1;
      return { x: vx / len, y: vy / len };
    }

    buildCache() {
      if (typeof document === 'undefined') return;
      const S = window.HiRes.S; // 2 device pixels per logical unit -> 32x32 px per tile
      const TS = TILE * S;
      const cv = document.createElement('canvas');
      cv.width = this.pxW * S;
      cv.height = this.pxH * S;
      const c = cv.getContext('2d');
      c.imageSmoothingEnabled = false;

      const B = biome(this.map);

      // Pass 1: native 32x32 pixel-art tiles
      for (let row = 0; row < this.h; row++) {
        for (let col = 0; col < this.w; col++) {
          const ch = this.rows[row][col];
          const x = col * TS, y = row * TS;
          switch (ch) {
            case '.': paintDirt(c, x, y, col, row, B, false); break;
            case ',': paintScrub(c, x, y, col, row, B); break;
            case ':': paintRoad(c, x, y, col, row, this.map, B); break;
            case 'f': paintConcrete(c, x, y, col, row, B); break;
            case '=': paintMetal(c, x, y, col, row, this.map, B, false); break;
            case 'x': paintMetal(c, x, y, col, row, this.map, B, true); break;
            case '~': paintWater(c, x, y, col, row, this.map, B); break;
            case '#': paintConcreteWall(c, x, y, col, row, this.map); break;
            case 'H': paintMetalWall(c, x, y, col, row, this.map); break;
            case 'p': paintDirt(c, x, y, col, row, B, false); paintPipe(c, x, y, col, row); break;
            case 'c': paintDirt(c, x, y, col, row, B, false); paintContainer(c, x, y, col, row, B); break;
            case 't': paintTree(c, x, y, col, row, B); break;
            case 'r': paintRock(c, x, y, col, row, this.map, B); break;
            default: paintDirt(c, x, y, col, row, B, false);
          }
        }
      }

      // Pass 2: soft transitions, contact AO, and micro storytelling props
      paintTransitionsAndProps(c, this.map, B);

      // Pass 3: long dusk cast shadows (native device pixels)
      this.drawCastShadows(c, S, TS);

      // Pass 4: crisp 32x32-scale extraction pad markings
      this.drawPadArt(c, S, TS);

      // Subtle tactile pixel grain
      window.HiRes.grain(cv, 3);

      // Fade darker at world edges for atmosphere
      const g = c.createLinearGradient(0, 0, 0, cv.height);
      g.addColorStop(0, 'rgba(7,9,18,0.16)');
      g.addColorStop(0.2, 'rgba(7,9,18,0)');
      g.addColorStop(0.85, 'rgba(7,9,18,0)');
      g.addColorStop(1, 'rgba(7,9,18,0.2)');
      c.fillStyle = g;
      c.fillRect(0, 0, cv.width, cv.height);

      this.cache = cv;
    }

    /** Bake long dusk shadows (down-right) from everything solid onto the ground around it. */
    drawCastShadows(c, S, TS) {
      const LEN = { '#': 20, H: 20, c: 16, p: 13, t: 16, r: 9 };
      const cv = document.createElement('canvas');
      cv.width = this.pxW * S;
      cv.height = this.pxH * S;
      const s = cv.getContext('2d');
      s.fillStyle = '#05070e';
      const each = (fn) => {
        for (let row = 0; row < this.h; row++) {
          for (let col = 0; col < this.w; col++) {
            const len = LEN[this.rows[row][col]];
            if (len) fn(col * TS, row * TS, len, this.rows[row][col]);
          }
        }
      };
      each((x, y, len, ch) => {
        const inset = ch === '#' || ch === 'H' ? 0 : 4;
        for (let k = 2; k <= len + inset; k += 2) {
          s.fillRect(x + inset + k, y + inset + k, TS - inset * 2, TS - inset * 2);
        }
      });
      each((x, y) => s.clearRect(x, y, TS, TS)); // objects are not shaded by their neighbours
      c.globalAlpha = 0.34;
      c.drawImage(cv, 0, 0);
      c.globalAlpha = 1;
    }

    drawPadArt(c, S, TS) {
      const pt = this.map.padTile;
      const x0 = pt.x0 * TS, y0 = pt.y0 * TS;
      const w = (pt.x1 - pt.x0 + 1) * TS;
      const h = (pt.y1 - pt.y0 + 1) * TS;

      c.save();
      c.beginPath();
      c.rect(x0, y0, w, h);
      c.clip();

      // Hazard stripe border
      c.fillStyle = '#181d26';
      c.fillRect(x0, y0, w, h);
      c.fillStyle = '#d9ad3f';
      for (let i = -h; i < w + 16; i += 18) {
        c.beginPath();
        c.moveTo(x0 + i, y0 + h);
        c.lineTo(x0 + i + 9, y0 + h);
        c.lineTo(x0 + i + 9 + h, y0);
        c.lineTo(x0 + i + h, y0);
        c.closePath();
        c.fill();
      }

      // Recessed armored deck
      c.fillStyle = '#0d131c';
      c.fillRect(x0 + 8, y0 + 8, w - 16, h - 16);
      c.fillStyle = '#384454';
      c.fillRect(x0 + 10, y0 + 10, w - 20, h - 20);
      // Deck bevels
      c.fillStyle = '#526278';
      c.fillRect(x0 + 10, y0 + 10, w - 20, 3);
      c.fillRect(x0 + 10, y0 + 10, 3, h - 20);
      c.fillStyle = '#242d39';
      c.fillRect(x0 + 10, y0 + h - 13, w - 20, 3);
      c.fillRect(x0 + w - 13, y0 + 10, 3, h - 20);

      // Blast-door seam crosshairs
      const cx = x0 + w / 2, cy = y0 + h / 2;
      c.fillStyle = '#222a36';
      c.fillRect(cx - 1, y0 + 13, 2, h - 26);
      c.fillRect(x0 + 13, cy - 1, w - 26, 2);
      c.fillStyle = '#4c5b6f';
      c.fillRect(cx + 1, y0 + 13, 1, h - 26);
      c.fillRect(x0 + 13, cy + 1, w - 26, 1);

      // Centre descent chevron housing
      c.fillStyle = '#0f151e';
      c.fillRect(cx - 22, cy - 18, 44, 36);
      c.fillStyle = '#25303f';
      c.fillRect(cx - 20, cy - 16, 40, 32);
      c.fillStyle = '#121924';
      c.fillRect(cx - 18, cy - 14, 36, 28);
      // Crisp descent arrow
      c.fillStyle = '#f6a43a';
      for (let i = 0; i < 10; i++) {
        c.fillRect(cx - 14 + i, cy - 10 + i, 28 - i * 2, 3);
      }
      c.fillRect(cx - 4, cy - 12, 8, 18);
      c.fillStyle = '#ffe28e';
      c.fillRect(cx - 2, cy - 10, 4, 12);

      // Corner beacon sockets & bolts (aligned with drawPadBeams)
      [[16, 16], [w - 20, 16], [16, h - 20], [w - 20, h - 20]].forEach(([bx, by]) => {
        c.fillStyle = '#121822'; c.fillRect(x0 + bx - 2, y0 + by - 2, 8, 8);
        c.fillStyle = '#6c7d92'; c.fillRect(x0 + bx - 1, y0 + by - 1, 6, 6);
        c.fillStyle = '#222b38'; c.fillRect(x0 + bx, y0 + by, 4, 4);
      });

      // Stencil markings
      c.fillStyle = '#8b9bb0';
      c.fillRect(x0 + 24, y0 + 26, 14, 2); c.fillRect(x0 + 24, y0 + 30, 9, 2);
      c.fillRect(x0 + w - 38, y0 + 26, 14, 2); c.fillRect(x0 + w - 33, y0 + 30, 9, 2);
      c.restore();
    }
  }

  window.World = World;
  window.WorldUtil = { WALKABLE, SOLID, hash2 };
})();
