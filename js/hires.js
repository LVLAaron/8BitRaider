/* 8-Bit Raider — 640x360 output: the game still thinks in 320x180 units, but art is refined to device pixels */
(function () {
  'use strict';

  const S = window.GameData.RES; // device pixels per logical unit
  const SPRITE_PASSES = Math.log2(S); // sprites are refined to exactly one texel per device pixel

  /** Snap a logical coordinate to the nearest device pixel. */
  const snap = (v) => Math.round(v * S) / S;

  function canvas(w, h, readback) {
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const c = cv.getContext('2d', readback ? { willReadFrequently: true } : undefined);
    c.imageSmoothingEnabled = false;
    return { cv, c };
  }

  /**
   * Scale2x: double a pixel grid, rounding stair-steps and corners without inventing colours.
   * With keepSolid, filled pixels are never trimmed, so only inner steps are smoothed (keeps D and O distinct).
   */
  function scale2x(src, w, h, keepSolid) {
    const out = new src.constructor(w * h * 4);
    const W2 = w * 2;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x, e = src[i];
        const up = y > 0 ? src[i - w] : e, dn = y < h - 1 ? src[i + w] : e;
        const lf = x > 0 ? src[i - 1] : e, rt = x < w - 1 ? src[i + 1] : e;
        const o = y * 2 * W2 + x * 2;
        const mix = up !== dn && lf !== rt && !(keepSolid && e);
        out[o] = mix && lf === up ? lf : e;
        out[o + 1] = mix && up === rt ? rt : e;
        out[o + W2] = mix && lf === dn ? lf : e;
        out[o + W2 + 1] = mix && dn === rt ? rt : e;
      }
    }
    return out;
  }

  /** Return a copy of a canvas refined by the given number of doublings. */
  function refine(cv, passes, keepSolid) {
    let w = cv.width, h = cv.height;
    let px = new Uint32Array(cv.getContext('2d').getImageData(0, 0, w, h).data.buffer);
    for (let i = 0; i < passes; i++) { px = scale2x(px, w, h, keepSolid); w *= 2; h *= 2; }
    const out = canvas(w, h);
    const img = out.c.createImageData(w, h);
    new Uint32Array(img.data.buffer).set(px);
    out.c.putImageData(img, 0, 0);
    return out.cv;
  }

  const sprites = new Map();

  /**
   * Draw cached pixel art at (ox, oy). paint(c, 0, 0) draws it once on whole logical pixels inside the
   * box x0, y0, w, h; every distinct look needs its own key.
   * extra adds doublings for art drawn larger than one logical unit per pixel.
   */
  function sprite(ctx, key, ox, oy, x0, y0, w, h, paint, extra) {
    let cv = sprites.get(key);
    if (!cv) {
      const raw = canvas(w, h, true);
      raw.c.translate(-x0, -y0);
      paint(raw.c, 0, 0);
      cv = refine(raw.cv, SPRITE_PASSES + (extra || 0));
      if (sprites.size > 600) sprites.clear();
      sprites.set(key, cv);
    }
    ctx.drawImage(cv, ox + x0, oy + y0, w, h);
  }

  /**
   * Draw cached native-resolution pixel art at (ox, oy). paint(c) draws directly in device pixels
   * inside a (w*S) x (h*S) canvas with origin shifted by (-x0*S, -y0*S) — no Scale2x rounding.
   */
  function sprite2x(ctx, key, ox, oy, x0, y0, w, h, paint) {
    let cv = sprites.get(key);
    if (!cv) {
      const raw = canvas(w * S, h * S);
      raw.c.translate(-x0 * S, -y0 * S);
      paint(raw.c);
      if (sprites.size > 700) sprites.clear();
      sprites.set(key, raw.cv);
      cv = raw.cv;
    }
    ctx.drawImage(cv, ox + x0, oy + y0, w, h);
  }

  /** Faint per-pixel grain so large flat areas gain texture at the new resolution. */
  function grain(cv, amount) {
    const c = cv.getContext('2d');
    const img = c.getImageData(0, 0, cv.width, cv.height), d = img.data;
    let seed = 1234567;
    for (let i = 0; i < d.length; i += 4) {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      const n = ((seed >> 16) % (amount * 2 + 1)) - amount;
      d[i] += n; d[i + 1] += n; d[i + 2] += n;
    }
    c.putImageData(img, 0, 0);
  }

  window.HiRes = { S, snap, canvas, scale2x, refine, sprite, sprite2x, grain };
})();
