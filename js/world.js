/* 8-Bit Raider — world: tiles, collision, LOS, flow field, cached tile art */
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

  const DIRT = '#443733';
  const DIRT_D = '#352b2c';
  const DIRT_L = '#58453c';
  const DIRT_HI = '#6d5746';
  const SCRUB_D = '#2f4339';
  const SCRUB_M = '#476141';
  const SCRUB_L = '#718c48';
  const ROAD = '#2d313c';
  const ROAD_D = '#20232d';
  const ROAD_L = '#3a3f4d';
  const LANE = '#cfb14f';

  function paintDirt(c, x, y, col, row, grassy) {
    c.fillStyle = grassy ? '#3e3e36' : DIRT;
    c.fillRect(x, y, 16, 16);
    const n = 7;
    for (let i = 0; i < n; i++) {
      const px = x + Math.floor(hash2(col * 7 + i, row * 13, 1) * 16);
      const py = y + Math.floor(hash2(col * 11 + i, row * 5, 2) * 16);
      const r = hash2(col + i, row + i, 3);
      c.fillStyle = r < 0.34 ? DIRT_D : (r < 0.68 ? DIRT_L : DIRT_HI);
      c.fillRect(px, py, r > 0.86 ? 2 : 1, 1);
    }
    if (grassy) {
      for (let i = 0; i < 4; i++) {
        const gx = x + 1 + Math.floor(hash2(col + i, row, 10 + i) * 13);
        const gy = y + 3 + Math.floor(hash2(col, row + i, 20 + i) * 11);
        c.fillStyle = i % 2 ? SCRUB_D : SCRUB_M;
        c.fillRect(gx, gy, 1, 2);
        c.fillRect(gx + 1, gy - 1, 1, 2);
        if (i === 0) { c.fillStyle = SCRUB_L; c.fillRect(gx, gy - 2, 1, 1); }
      }
    }
    // occasional pebble / bone
    if (hash2(col, row, 33) > 0.86) {
      const px = x + 2 + Math.floor(hash2(col, row, 34) * 10);
      const py = y + 3 + Math.floor(hash2(col, row, 35) * 10);
      c.fillStyle = '#817a70';
      c.fillRect(px, py, 2, 1);
      c.fillStyle = '#2e2828';
      c.fillRect(px, py + 1, 2, 1);
    }
  }

  function paintScrub(c, x, y, col, row) {
    c.fillStyle = '#3d3d35';
    c.fillRect(x, y, 16, 16);
    c.fillStyle = DIRT_D;
    c.fillRect(x + 1, y + 2, 3, 1); c.fillRect(x + 9, y + 11, 4, 1); c.fillRect(x + 5, y + 14, 2, 1);
    c.fillStyle = DIRT_L;
    c.fillRect(x + 11, y + 4, 2, 1); c.fillRect(x + 2, y + 9, 1, 1); c.fillRect(x + 13, y + 13, 1, 1);
    const tufts = [
      [2, 4], [10, 3], [5, 10], [12, 10], [8, 7],
    ];
    for (let i = 0; i < tufts.length; i++) {
      const tx = x + tufts[i][0] + (hash2(col + i, row, 40) > 0.5 ? 1 : 0);
      const ty = y + tufts[i][1] + (hash2(col, row + i, 41) > 0.5 ? 1 : 0);
      c.fillStyle = i % 2 ? SCRUB_D : SCRUB_M;
      c.fillRect(tx, ty, 1, 3);
      c.fillRect(tx - 1, ty + 1, 1, 2);
      c.fillRect(tx + 1, ty, 1, 2);
      c.fillStyle = SCRUB_L;
      c.fillRect(tx, ty - 1, 1, 1);
    }
    if (hash2(col, row, 44) > 0.7) {
      c.fillStyle = (col + row) % 2 ? '#e0b84c' : '#d27b6a';
      c.fillRect(x + 7, y + 12, 1, 1);
    }
  }

  function roadTile(map, col, row) {
    return col >= 0 && row >= 0 && col < map.mapW && row < map.mapH && map.rows[row][col] === ':';
  }

  function paintRoad(c, x, y, col, row, map) {
    c.fillStyle = ROAD;
    c.fillRect(x, y, 16, 16);
    for (let i = 0; i < 5; i++) {
      const px = x + Math.floor(hash2(col * 3 + i, row * 9, 50) * 15);
      const py = y + Math.floor(hash2(col * 5 + i, row * 2, 51) * 15);
      c.fillStyle = hash2(col + i, row, 52) < 0.5 ? ROAD_D : ROAD_L;
      c.fillRect(px, py, hash2(col, row + i, 53) > 0.7 ? 2 : 1, 1);
    }
    // cracks
    if (hash2(col, row, 55) > 0.62) {
      const cx = x + 2 + Math.floor(hash2(col, row, 56) * 8);
      const cy = y + 3 + Math.floor(hash2(col, row, 57) * 8);
      c.fillStyle = ROAD_D;
      c.fillRect(cx, cy, 3, 1); c.fillRect(cx + 3, cy + 1, 2, 1); c.fillRect(cx + 5, cy + 2, 2, 1);
      c.fillRect(cx - 1, cy + 1, 1, 1);
    }
    const L = roadTile(map, col - 1, row), R = roadTile(map, col + 1, row);
    const U = roadTile(map, col, row - 1), Dn = roadTile(map, col, row + 1);
    const horiz = (L || R) && !(U && Dn);
    const vert = (U || Dn) && !(L && R);
    if (horiz) {
      c.fillStyle = ROAD_D;
      c.fillRect(x + 5, y + 7, 7, 2);
      c.fillStyle = LANE;
      c.fillRect(x + 6, y + 7, 5, 2);
      c.fillStyle = '#8b7736';
      c.fillRect(x + 6, y + 8, 5, 1);
      if (!U) { c.fillStyle = ROAD_D; c.fillRect(x, y, 16, 1); c.fillStyle = ROAD_L; c.fillRect(x, y + 1, 16, 1); }
      if (!Dn) { c.fillStyle = ROAD_D; c.fillRect(x, y + 15, 16, 1); c.fillStyle = ROAD_L; c.fillRect(x, y + 14, 16, 1); }
    } else if (vert) {
      c.fillStyle = ROAD_D;
      c.fillRect(x + 7, y + 5, 2, 7);
      c.fillStyle = LANE;
      c.fillRect(x + 7, y + 6, 2, 5);
      c.fillStyle = '#8b7736';
      c.fillRect(x + 8, y + 6, 1, 5);
      if (!L) { c.fillStyle = ROAD_D; c.fillRect(x, y, 1, 16); c.fillStyle = ROAD_L; c.fillRect(x + 1, y, 1, 16); }
      if (!R) { c.fillStyle = ROAD_D; c.fillRect(x + 15, y, 1, 16); c.fillStyle = ROAD_L; c.fillRect(x + 14, y, 1, 16); }
    } else {
      // intersection / corner: scatter lane dots
      c.fillStyle = '#7b6a38';
      c.fillRect(x + 3, y + 3, 2, 1); c.fillRect(x + 11, y + 12, 2, 1);
    }
  }

  function paintConcrete(c, x, y, col, row) {
    c.fillStyle = '#656059';
    c.fillRect(x, y, 16, 16);
    c.fillStyle = '#777268';
    c.fillRect(x, y, 16, 1); c.fillRect(x, y, 1, 16);
    c.fillStyle = '#494540';
    c.fillRect(x, y + 15, 16, 1); c.fillRect(x + 15, y, 1, 16);
    for (let i = 0; i < 4; i++) {
      const px = x + 2 + Math.floor(hash2(col + i, row, 60) * 12);
      const py = y + 2 + Math.floor(hash2(col, row + i, 61) * 12);
      c.fillStyle = hash2(col, row + i, 62) > 0.5 ? '#57524c' : '#726c63';
      c.fillRect(px, py, 1, 1);
    }
    if (hash2(col, row, 63) > 0.72) {
      c.fillStyle = '#494540';
      const cx = x + 3 + Math.floor(hash2(col, row, 64) * 6);
      const cy = y + 4 + Math.floor(hash2(col, row, 65) * 6);
      c.fillRect(cx, cy, 1, 3); c.fillRect(cx + 1, cy + 2, 1, 2); c.fillRect(cx + 2, cy + 3, 2, 1);
    }
  }

  function paintMetal(c, x, y, col, row, pad) {
    c.fillStyle = pad ? '#465260' : '#3c4755';
    c.fillRect(x, y, 16, 16);
    c.fillStyle = pad ? '#5c6b7d' : '#525f72';
    c.fillRect(x, y, 16, 1); c.fillRect(x, y, 1, 16);
    c.fillStyle = '#222a35';
    c.fillRect(x, y + 15, 16, 1); c.fillRect(x + 15, y, 1, 16);
    // rivets
    c.fillStyle = '#8090a3';
    const riv = [[2, 2], [13, 2], [2, 13], [13, 13]];
    for (const [rx, ry] of riv) c.fillRect(x + rx, y + ry, 1, 1);
    c.fillStyle = '#2a3340';
    for (const [rx, ry] of riv) c.fillRect(x + rx + 1, y + ry + 1, 1, 1);
    // inner plate details
    if (pad) {
      c.fillStyle = 'rgba(0,0,0,0.14)';
      c.fillRect(x + 4, y + 4, 8, 8);
      c.fillStyle = 'rgba(255,255,255,0.06)';
      c.fillRect(x + 4, y + 4, 8, 1);
    } else if (hash2(col, row, 70) > 0.5) {
      c.fillStyle = '#2f3946';
      for (let gy = 4; gy <= 10; gy += 2) c.fillRect(x + 4, y + gy, 8, 1);
      c.fillStyle = '#66758a';
      c.fillRect(x + 4, y + 3, 8, 1);
    } else if (hash2(col, row, 71) > 0.72) {
      c.fillStyle = '#7a4e2e';
      c.fillRect(x + 3, y + 10, 2, 1); c.fillRect(x + 11, y + 5, 1, 2);
    }
    // hazard ticks along some edges
    if (!pad && hash2(col, row, 72) > 0.82) {
      c.fillStyle = '#c59a3a';
      c.fillRect(x + 3, y + 3, 2, 1); c.fillRect(x + 5, y + 2, 1, 1);
    }
  }

  function paintWater(c, x, y, col, row, map) {
    c.fillStyle = '#12363f';
    c.fillRect(x, y, 16, 16);
    for (let i = 0; i < 5; i++) {
      const px = x + Math.floor(hash2(col * 2 + i, row, 80) * 13);
      const py = y + Math.floor(hash2(col, row * 2 + i, 81) * 14);
      c.fillStyle = hash2(col + i, row, 82) > 0.5 ? '#0c2932' : '#1b4a52';
      c.fillRect(px, py, 2 + (i % 2), 1);
    }
    // shoreline scum on edges next to land
    const land = (cc, rr) => {
      const t = cc >= 0 && rr >= 0 && cc < map.mapW && rr < map.mapH ? map.rows[rr][cc] : '#';
      return WALKABLE.has(t);
    };
    c.fillStyle = '#3d6b45';
    if (land(col, row - 1)) { c.fillRect(x, y, 16, 2); c.fillRect(x + 3, y + 2, 5, 1); c.fillRect(x + 11, y + 2, 2, 1); }
    if (land(col, row + 1)) { c.fillRect(x, y + 14, 16, 2); c.fillRect(x + 2, y + 13, 4, 1); c.fillRect(x + 10, y + 13, 3, 1); }
    if (land(col - 1, row)) { c.fillRect(x, y, 2, 16); c.fillRect(x + 2, y + 5, 1, 3); }
    if (land(col + 1, row)) { c.fillRect(x + 14, y, 2, 16); c.fillRect(x + 13, y + 9, 1, 3); }
  }

  function paintConcreteWall(c, x, y) {
    c.fillStyle = '#665c54';
    c.fillRect(x, y, 16, 16);
    c.fillStyle = '#a5937f';
    c.fillRect(x, y, 16, 2); c.fillRect(x, y, 2, 16);
    c.fillStyle = '#3b3431';
    c.fillRect(x, y + 14, 16, 2); c.fillRect(x + 14, y, 2, 16);
    c.fillStyle = '#514842';
    c.fillRect(x, y + 7, 16, 1);
    c.fillRect(x + 5, y + 2, 1, 5); c.fillRect(x + 11, y + 2, 1, 5);
    c.fillRect(x + 2, y + 8, 1, 6); c.fillRect(x + 8, y + 8, 1, 6); c.fillRect(x + 13, y + 8, 1, 6);
    c.fillStyle = '#7c6f63';
    c.fillRect(x + 2, y + 3, 3, 1); c.fillRect(x + 7, y + 10, 4, 1); c.fillRect(x + 12, y + 4, 2, 1);
  }

  function paintMetalWall(c, x, y, col, row) {
    c.fillStyle = '#5b3935';
    c.fillRect(x, y, 16, 16);
    c.fillStyle = '#9a5b49';
    c.fillRect(x, y, 16, 2); c.fillRect(x, y, 2, 16);
    c.fillStyle = '#301d1d';
    c.fillRect(x, y + 14, 16, 2); c.fillRect(x + 14, y, 2, 16);
    c.fillStyle = '#44282a';
    for (let px = 5; px < 14; px += 4) c.fillRect(x + px, y + 2, 1, 12);
    c.fillStyle = '#d19664';
    c.fillRect(x + 2, y + 2, 1, 1); c.fillRect(x + 13, y + 2, 1, 1); c.fillRect(x + 2, y + 13, 1, 1); c.fillRect(x + 13, y + 13, 1, 1);
    if (hash2(col, row, 90) > 0.62) {
      c.fillStyle = '#7a3d2a';
      c.fillRect(x + 6, y + 6, 3, 2); c.fillRect(x + 9, y + 8, 2, 1);
    }
    if (hash2(col, row, 91) > 0.8) {
      c.fillStyle = '#d5a33e';
      c.fillRect(x + 4, y + 9, 2, 2); c.fillRect(x + 6, y + 8, 1, 2);
    }
  }

  function paintRock(c, x, y, col, row) {
    c.fillStyle = '#2d282c';
    c.fillRect(x, y, 16, 16);
    c.fillStyle = '#3a3338';
    c.fillRect(x + 1, y + 1, 14, 14);
    const v = hash2(col, row, 100);
    const big = v > 0.35;
    c.fillStyle = '#2a2530';
    c.fillRect(x + 2, y + (big ? 12 : 11), big ? 12 : 10, 3);
    c.fillStyle = '#5d6170';
    if (big) {
      c.fillRect(x + 3, y + 4, 10, 8); c.fillRect(x + 2, y + 6, 12, 5); c.fillRect(x + 5, y + 2, 6, 2);
      c.fillStyle = '#9aa0ad';
      c.fillRect(x + 4, y + 3, 7, 2); c.fillRect(x + 11, y + 5, 2, 3);
      c.fillStyle = '#777d8c';
      c.fillRect(x + 3, y + 6, 2, 4); c.fillRect(x + 10, y + 8, 3, 2);
      c.fillStyle = '#404452';
      c.fillRect(x + 12, y + 7, 2, 4); c.fillRect(x + 5, y + 10, 6, 2);
      c.fillStyle = '#363946';
      c.fillRect(x + 8, y + 5, 1, 3); c.fillRect(x + 6, y + 7, 2, 1);
    } else {
      c.fillRect(x + 4, y + 6, 8, 6); c.fillRect(x + 6, y + 4, 4, 2);
      c.fillStyle = '#959ba9';
      c.fillRect(x + 5, y + 5, 5, 2); c.fillRect(x + 10, y + 7, 2, 2);
      c.fillStyle = '#404452';
      c.fillRect(x + 6, y + 10, 6, 2); c.fillRect(x + 12, y + 8, 1, 3);
    }
  }

  function paintTree(c, x, y, col, row) {
    paintDirt(c, x, y, col, row, false);
    // shadow
    c.fillStyle = 'rgba(8,8,16,0.45)';
    c.fillRect(x + 3, y + 12, 11, 3); c.fillRect(x + 2, y + 10, 12, 3);
    // trunk
    c.fillStyle = '#3b2a21';
    c.fillRect(x + 7, y + 12, 2, 3);
    // canopy clusters
    c.fillStyle = '#1d332d';
    c.fillRect(x + 3, y + 4, 10, 8); c.fillRect(x + 2, y + 6, 12, 5); c.fillRect(x + 5, y + 2, 6, 3);
    c.fillStyle = '#2b4a36';
    c.fillRect(x + 3, y + 4, 8, 3); c.fillRect(x + 2, y + 6, 5, 4); c.fillRect(x + 8, y + 6, 5, 3);
    c.fillStyle = '#456b3c';
    c.fillRect(x + 4, y + 3, 5, 2); c.fillRect(x + 3, y + 5, 3, 3); c.fillRect(x + 9, y + 5, 2, 2);
    c.fillStyle = '#6b9048';
    c.fillRect(x + 5, y + 3, 2, 1); c.fillRect(x + 4, y + 5, 1, 2); c.fillRect(x + 10, y + 6, 1, 1);
    c.fillStyle = '#152723';
    c.fillRect(x + 11, y + 9, 3, 2); c.fillRect(x + 5, y + 10, 4, 2);
  }

  function paintContainer(c, x, y, col, row) {
    const palettes = [
      ['#8c5d26', '#b27c31', '#d5a044', '#4a3119'],
      ['#1f5d60', '#2b7d7c', '#55b7a9', '#13393f'],
      ['#79352b', '#a14736', '#cc6b4e', '#40201d'],
      ['#4a4f5e', '#61697a', '#8f98aa', '#272b35'],
    ];
    const p = palettes[Math.floor(hash2(col, row, 110) * palettes.length)];
    c.fillStyle = 'rgba(8,8,16,0.4)';
    c.fillRect(x + 2, y + 12, 12, 3); c.fillRect(x + 3, y + 14, 11, 1);
    c.fillStyle = '#171a22';
    c.fillRect(x + 1, y + 2, 14, 12);
    c.fillStyle = p[0];
    c.fillRect(x + 2, y + 3, 12, 10);
    c.fillStyle = p[1];
    c.fillRect(x + 2, y + 3, 12, 3);
    c.fillStyle = p[2];
    c.fillRect(x + 2, y + 3, 12, 1); c.fillRect(x + 3, y + 4, 8, 1);
    // corrugation
    c.fillStyle = p[3];
    for (let rx = 4; rx <= 11; rx += 2) c.fillRect(x + rx, y + 6, 1, 6);
    c.fillStyle = p[2];
    for (let rx = 5; rx <= 12; rx += 4) c.fillRect(x + rx, y + 7, 1, 4);
    // corner posts and lock
    c.fillStyle = p[3];
    c.fillRect(x + 2, y + 3, 1, 10); c.fillRect(x + 13, y + 3, 1, 10);
    c.fillStyle = p[2];
    c.fillRect(x + 7, y + 8, 2, 2);
  }

  function pipeLight(col, row) {
    return hash2(col, row, 120) > 0.5 ? '#f6a43a' : '#3fd0c9';
  }

  function paintPipe(c, x, y, col, row) {
    c.fillStyle = 'rgba(8,8,16,0.4)';
    c.fillRect(x + 2, y + 13, 12, 2);
    c.fillStyle = '#161d26';
    c.fillRect(x + 2, y + 3, 13, 11);
    c.fillStyle = '#3f4c5b';
    c.fillRect(x + 3, y + 4, 11, 9);
    c.fillStyle = '#6f8298';
    c.fillRect(x + 3, y + 4, 11, 2); c.fillRect(x + 3, y + 4, 2, 8);
    c.fillStyle = '#2a3440';
    c.fillRect(x + 3, y + 11, 11, 2); c.fillRect(x + 12, y + 6, 2, 7);
    // bands
    c.fillStyle = '#8ea0b5';
    c.fillRect(x + 5, y + 4, 1, 9); c.fillRect(x + 10, y + 4, 1, 9);
    c.fillStyle = '#252e39';
    c.fillRect(x + 6, y + 5, 1, 7); c.fillRect(x + 11, y + 5, 1, 7);
    // warning light
    c.fillStyle = pipeLight(col, row);
    c.fillRect(x + 8, y + 7, 2, 2);
    c.fillRect(x + 8, y + 9, 2, 1);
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
          if (ch === '~') this.waterTiles.push({ x, y });
          if (ch === 'p') this.lamps.push({ x: x * TILE + 9, y: y * TILE + 8, color: pipeLight(x, y) });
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
      const cv = document.createElement('canvas');
      cv.width = this.pxW;
      cv.height = this.pxH;
      const c = cv.getContext('2d');
      c.imageSmoothingEnabled = false;

      // Base pass: ground tiles first so objects (trees, containers) can sit on dirt.
      for (let row = 0; row < this.h; row++) {
        for (let col = 0; col < this.w; col++) {
          const ch = this.rows[row][col];
          const x = col * TILE, y = row * TILE;
          switch (ch) {
            case '.': paintDirt(c, x, y, col, row, false); break;
            case ',': paintScrub(c, x, y, col, row); break;
            case ':': paintRoad(c, x, y, col, row, this.map); break;
            case 'f': paintConcrete(c, x, y, col, row); break;
            case '=': paintMetal(c, x, y, col, row, false); break;
            case 'x': paintMetal(c, x, y, col, row, true); break;
            case '~': paintWater(c, x, y, col, row, this.map); break;
            case '#': paintConcreteWall(c, x, y); break;
            case 'H': paintMetalWall(c, x, y, col, row); break;
            case 'p': paintDirt(c, x, y, col, row, false); paintPipe(c, x, y, col, row); break;
            case 'c': paintDirt(c, x, y, col, row, false); paintContainer(c, x, y, col, row); break;
            case 't': paintTree(c, x, y, col, row); break;
            case 'r': paintRock(c, x, y, col, row); break;
            default: paintDirt(c, x, y, col, row, false);
          }
        }
      }

      this.drawCastShadows(c);

      // Extraction pad markings (spanning the x tiles).
      this.drawPadArt(c);

      // Refine the finished terrain to device pixels, then add fine texture.
      const fine = window.HiRes.refine(cv, Math.log2(window.HiRes.S));
      window.HiRes.grain(fine, 4);
      const fc = fine.getContext('2d');

      // Fade darker at world edges for atmosphere.
      const g = fc.createLinearGradient(0, 0, 0, fine.height);
      g.addColorStop(0, 'rgba(7,9,18,0.16)');
      g.addColorStop(0.2, 'rgba(7,9,18,0)');
      g.addColorStop(0.85, 'rgba(7,9,18,0)');
      g.addColorStop(1, 'rgba(7,9,18,0.2)');
      fc.fillStyle = g;
      fc.fillRect(0, 0, fine.width, fine.height);

      this.cache = fine;
    }

    /** Bake long dusk shadows (down-right) from everything solid onto the ground around it. */
    drawCastShadows(c) {
      const LEN = { '#': 11, H: 11, c: 9, p: 7, t: 9, r: 5 };
      const cv = document.createElement('canvas');
      cv.width = this.pxW;
      cv.height = this.pxH;
      const s = cv.getContext('2d');
      s.fillStyle = '#05070e';
      const each = (fn) => {
        for (let row = 0; row < this.h; row++) {
          for (let col = 0; col < this.w; col++) {
            const len = LEN[this.rows[row][col]];
            if (len) fn(col * TILE, row * TILE, len, this.rows[row][col]);
          }
        }
      };
      each((x, y, len, ch) => {
        const inset = ch === '#' || ch === 'H' ? 0 : 3;
        for (let k = 1; k <= len + inset; k++) s.fillRect(x + inset + k, y + inset + k, TILE - inset * 2, TILE - inset * 2);
      });
      each((x, y) => s.clearRect(x, y, TILE, TILE)); // objects are not shaded by their neighbours
      c.globalAlpha = 0.36;
      c.drawImage(cv, 0, 0);
      c.globalAlpha = 1;
    }

    drawPadArt(c) {
      const pt = this.map.padTile;
      const x0 = pt.x0 * TILE, y0 = pt.y0 * TILE;
      const w = (pt.x1 - pt.x0 + 1) * TILE;
      const h = (pt.y1 - pt.y0 + 1) * TILE;
      // hazard border
      c.save();
      c.beginPath();
      c.rect(x0, y0, w, h);
      c.clip();
      c.fillStyle = '#1b2029';
      c.fillRect(x0, y0, w, h);
      c.fillStyle = '#d9ad3f';
      for (let i = -h; i < w + 8; i += 10) {
        c.beginPath();
        c.moveTo(x0 + i, y0 + h);
        c.lineTo(x0 + i + 5, y0 + h);
        c.lineTo(x0 + i + 5 + h, y0);
        c.lineTo(x0 + i + h, y0);
        c.closePath();
        c.fill();
      }
      // inset deck
      c.fillStyle = '#0e141d';
      c.fillRect(x0 + 4, y0 + 4, w - 8, h - 8);
      c.fillStyle = '#3a4656';
      c.fillRect(x0 + 5, y0 + 5, w - 10, h - 10);
      c.fillStyle = '#4c5a6c';
      c.fillRect(x0 + 5, y0 + 5, w - 10, 2);
      c.fillRect(x0 + 5, y0 + 5, 2, h - 10);
      c.fillStyle = '#28313e';
      c.fillRect(x0 + 5, y0 + h - 8, w - 10, 2);
      c.fillRect(x0 + w - 8, y0 + 5, 2, h - 10);
      // centre arrow (down = ride out)
      const cx = x0 + w / 2, cy = y0 + h / 2;
      c.fillStyle = '#0f151e';
      c.fillRect(cx - 11, cy - 9, 22, 18);
      c.fillStyle = '#f6a43a';
      for (let i = 0; i < 5; i++) {
        c.fillRect(cx - 7 + i, cy - 6 + i, 14 - i * 2, 2);
      }
      c.fillRect(cx - 2, cy - 6, 4, 10);
      c.fillStyle = '#ffe08a';
      c.fillRect(cx - 1, cy - 5, 2, 6);
      // corner bolts
      c.fillStyle = '#96a7bc';
      [[10, 10], [w - 11, 10], [10, h - 11], [w - 11, h - 11]].forEach(([bx, by]) => {
        c.fillRect(x0 + bx, y0 + by, 2, 2);
      });
      // stencil lettering dashes
      c.fillStyle = '#8b9bb0';
      c.fillRect(x0 + 12, y0 + 14, 8, 1); c.fillRect(x0 + 12, y0 + 17, 5, 1);
      c.fillRect(x0 + w - 20, y0 + 14, 8, 1); c.fillRect(x0 + w - 17, y0 + 17, 5, 1);
      c.restore();
    }
  }

  window.World = World;
  window.WorldUtil = { WALKABLE, SOLID, hash2 };
})();
