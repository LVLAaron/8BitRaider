/* 8-Bit Raider — 5x7 bitmap font and text helpers */
(function () {
  'use strict';

  const RAW = {
    A: '.###./#...#/#...#/#####/#...#/#...#/#...#',
    B: '####./#...#/#...#/####./#...#/#...#/####.',
    C: '.###./#...#/#..../#..../#..../#...#/.###.',
    D: '####./#...#/#...#/#...#/#...#/#...#/####.',
    E: '#####/#..../#..../####./#..../#..../#####',
    F: '#####/#..../#..../####./#..../#..../#....',
    G: '.###./#...#/#..../#.###/#...#/#...#/.###.',
    H: '#...#/#...#/#...#/#####/#...#/#...#/#...#',
    I: '#####/..#../..#../..#../..#../..#../#####',
    J: '..###/...#./...#./...#./...#./#..#./.##..',
    K: '#...#/#..#./#.#../##.../#.#../#..#./#...#',
    L: '#..../#..../#..../#..../#..../#..../#####',
    M: '#...#/##.##/#.#.#/#.#.#/#...#/#...#/#...#',
    N: '#...#/##..#/#.#.#/#..##/#...#/#...#/#...#',
    O: '.###./#...#/#...#/#...#/#...#/#...#/.###.',
    P: '####./#...#/#...#/####./#..../#..../#....',
    Q: '.###./#...#/#...#/#...#/#.#.#/#..#./.##.#',
    R: '####./#...#/#...#/####./#.#../#..#./#...#',
    S: '.####/#..../#..../.###./....#/....#/####.',
    T: '#####/..#../..#../..#../..#../..#../..#..',
    U: '#...#/#...#/#...#/#...#/#...#/#...#/.###.',
    V: '#...#/#...#/#...#/#...#/#...#/.#.#./..#..',
    W: '#...#/#...#/#...#/#.#.#/#.#.#/##.##/#...#',
    X: '#...#/#...#/.#.#./..#../.#.#./#...#/#...#',
    Y: '#...#/#...#/.#.#./..#../..#../..#../..#..',
    Z: '#####/....#/...#./..#../.#.../#..../#####',
    0: '.###./#...#/#..##/#.#.#/##..#/#...#/.###.',
    1: '..#../.##../..#../..#../..#../..#../.###.',
    2: '.###./#...#/....#/...#./..#../.#.../#####',
    3: '####./....#/....#/.###./....#/....#/####.',
    4: '...#./..##./.#.#./#..#./#####/...#./...#.',
    5: '#####/#..../####./....#/....#/#...#/.###.',
    6: '.###./#..../#..../####./#...#/#...#/.###.',
    7: '#####/....#/...#./..#../.#.../.#.../.#...',
    8: '.###./#...#/#...#/.###./#...#/#...#/.###.',
    9: '.###./#...#/#...#/.####/....#/....#/.###.',
    '.': '...../...../...../...../...../.##../.##..',
    ',': '...../...../...../...../..##./..#../.#...',
    ':': '...../.##../.##../...../.##../.##../.....',
    ';': '...../.##../.##../...../.##../..#../.#...',
    '!': '..#../..#../..#../..#../..#../...../..#..',
    '?': '.###./#...#/....#/...#./..#../...../..#..',
    "'": '..#../..#../.#.../...../...../...../.....',
    '"': '.#.#./.#.#./...../...../...../...../.....',
    '-': '...../...../...../#####/...../...../.....',
    '+': '...../..#../..#../#####/..#../..#../.....',
    '/': '....#/....#/...#./..#../.#.../#..../#....',
    '\\': '#..../#..../.#.../..#../...#./....#/....#',
    '(': '...#./..#../.#.../.#.../.#.../..#../...#.',
    ')': '.#.../..#../...#./...#./...#./..#../.#...',
    '[': '.###./.#.../.#.../.#.../.#.../.#.../.###.',
    ']': '.###./...#./...#./...#./...#./...#./.###.',
    '<': '...#./..#../.#.../#..../.#.../..#../...#.',
    '>': '.#.../..#../...#./....#/...#./..#../.#...',
    '=': '...../...../#####/...../#####/...../.....',
    '_': '...../...../...../...../...../...../#####',
    '%': '##..#/##..#/...#./..#../.#.../#..##/#..##',
    '#': '.#.#./.#.#./#####/.#.#./#####/.#.#./.#.#.',
    '&': '.##../#..#./#.#../.#.../#.#.#/#..#./.##.#',
    '*': '...../#.#.#/.###./#####/.###./#.#.#/.....',
    '|': '..#../..#../..#../..#../..#../..#../..#..',
    '^': '..#../.#.#./#...#/...../...../...../.....',
    '~': '...../...../.##.#/#.##./...../...../.....',
    '@': '.###./#...#/#.###/#.#.#/#.###/#..../.###.',
    '$': '..#../.####/#.#../.###./..#.#/####./..#..',
    ' ': '...../...../...../...../...../...../.....',
    '▶': '#..../##.../###../####./###../##.../#....',
    '◀': '....#/...##/..###/.####/..###/...##/....#',
    '●': '...../.###./#####/#####/#####/.###./.....',
    '○': '...../.###./#...#/#...#/#...#/.###./.....',
    '■': '...../#####/#####/#####/#####/#####/.....',
    '·': '...../...../...../..#../...../...../.....',
  };

  const GLYPHS = {};
  for (const ch in RAW) GLYPHS[ch] = RAW[ch].split('/');
  GLYPHS['★'] = ['..#..', '#####', '.###.', '#####', '.#.#.', '#...#', '.....'];

  const HR = window.HiRes;
  const masks = Object.create(null);
  const lineCache = new Map();

  /** White glyph image, refined until it has at least as many pixels as it will be drawn with. */
  function glyphMask(ch, scale) {
    const passes = Math.ceil(Math.log2(scale * HR.S));
    const key = ch + passes;
    if (masks[key]) return masks[key];
    // One blank cell all round, so strokes at the glyph edge get rounded too.
    const raw = HR.canvas(7, 9, true);
    raw.c.fillStyle = '#fff';
    GLYPHS[ch].forEach((row, r) => {
      for (let c = 0; c < 5; c++) if (row[c] === '#') raw.c.fillRect(c + 1, r + 1, 1, 1);
    });
    return (masks[key] = HR.refine(raw.cv, passes, true));
  }

  /** One line of text in one colour (or a top-to-bottom gradient), cached at device resolution. */
  function lineImage(line, scale, spacing, color) {
    const key = scale + '|' + spacing + '|' + color + '|' + line;
    let cv = lineCache.get(key);
    if (cv) return cv;
    const u = scale * HR.S;
    const m = HR.canvas((lineWidth(line, scale, spacing) + scale * 2) * HR.S, 9 * u);
    for (let i = 0; i < line.length; i++) {
      if (line[i] !== ' ') m.c.drawImage(glyphMask(line[i], scale), i * (5 + spacing) * u, 0, 7 * u, 9 * u);
    }
    m.c.globalCompositeOperation = 'source-in';
    if (Array.isArray(color)) {
      const g = m.c.createLinearGradient(0, u, 0, 8 * u);
      color.forEach((col, i) => g.addColorStop((i + 0.5) / color.length, col));
      m.c.fillStyle = g;
    } else m.c.fillStyle = color;
    m.c.fillRect(0, 0, m.cv.width, m.cv.height);
    if (lineCache.size > 500) lineCache.clear();
    lineCache.set(key, m.cv);
    return m.cv;
  }

  function norm(text) {
    let out = '';
    const s = String(text ?? '');
    for (const raw of s) {
      const ch = raw.toUpperCase();
      out += GLYPHS[ch] ? ch : (raw === '\n' ? '\n' : '?');
    }
    return out;
  }

  function lineWidth(line, scale, spacing) {
    if (!line.length) return 0;
    return line.length * (5 + spacing) * scale - spacing * scale;
  }

  /**
   * Draw pixel text. Options:
   *  color, scale, spacing, align ('left'|'center'|'right'), shadow, shadowColor,
   *  outline, outlineColor, alpha, rowColors, lineHeight
   */
  function draw(ctx, text, x, y, opts) {
    opts = opts || {};
    const scale = opts.scale || 1;
    const spacing = opts.spacing == null ? 1 : opts.spacing;
    const color = opts.color || '#f4f1de';
    const alpha = opts.alpha == null ? 1 : opts.alpha;
    const lines = norm(text).split('\n');
    const lh = opts.lineHeight || 7 * scale + 2 * scale;
    const outline = opts.outline || null;
    const shadow = opts.shadow || null;
    const align = opts.align || 'left';

    ctx.save();
    ctx.globalAlpha *= alpha;

    for (let li = 0; li < lines.length; li++) {
      const line = lines[li];
      const w = lineWidth(line, scale, spacing);
      let sx = x;
      if (align === 'center') sx = HR.snap(x - w / 2);
      else if (align === 'right') sx = HR.snap(x - w);
      else sx = HR.snap(x);
      const sy = HR.snap(y + li * lh);

      if (!line.length) continue;
      const paint = (px, py, col) => {
        const cv = lineImage(line, scale, spacing, col);
        ctx.drawImage(cv, px - scale, py - scale, cv.width / HR.S, cv.height / HR.S);
      };

      if (shadow) {
        const off = (shadow === true ? scale : shadow) * scale;
        paint(sx + off, sy + off, opts.shadowColor || '#05060c');
      }
      if (outline) {
        for (let oy = -1; oy <= 1; oy++) {
          for (let ox = -1; ox <= 1; ox++) if (ox || oy) paint(sx + ox * scale, sy + oy * scale, opts.outlineColor || '#05060c');
        }
      }
      paint(sx, sy, opts.rowColors || color);
    }
    ctx.restore();
  }

  function width(text, scale, spacing) {
    scale = scale || 1;
    spacing = spacing == null ? 1 : spacing;
    const lines = norm(text).split('\n');
    let max = 0;
    for (const l of lines) max = Math.max(max, lineWidth(l, scale, spacing));
    return max;
  }

  function height(text, scale, lineHeight) {
    scale = scale || 1;
    const lines = norm(text).split('\n');
    const lh = lineHeight || 9 * scale;
    return lines.length * lh - 2 * scale;
  }

  /** Greedy word wrap to a max pixel width. Returns wrapped text with \n. */
  function wrap(text, maxWidth, scale, spacing) {
    scale = scale || 1;
    spacing = spacing == null ? 1 : spacing;
    const paragraphs = String(text).split('\n');
    const out = [];
    for (const para of paragraphs) {
      const words = para.split(' ');
      let line = '';
      for (const word of words) {
        const test = line ? line + ' ' + word : word;
        if (width(test, scale, spacing) > maxWidth && line) {
          out.push(line);
          line = word;
        } else {
          line = test;
        }
      }
      out.push(line);
    }
    return out.join('\n');
  }

  window.Font = { glyphs: GLYPHS, draw, width, height, wrap, norm };
})();
