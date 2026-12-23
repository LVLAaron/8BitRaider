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
    const cw = (5 + spacing) * scale;

    ctx.save();
    ctx.globalAlpha *= alpha;

    for (let li = 0; li < lines.length; li++) {
      const line = lines[li];
      const w = lineWidth(line, scale, spacing);
      let sx = x;
      if (align === 'center') sx = Math.round(x - w / 2);
      else if (align === 'right') sx = Math.round(x - w);
      else sx = Math.round(x);
      const sy = Math.round(y + li * lh);

      const paint = (px, py, pal, isRowPal) => {
        for (let i = 0; i < line.length; i++) {
          const g = GLYPHS[line[i]];
          if (!g) continue;
          const gx = px + i * cw;
          for (let r = 0; r < 7; r++) {
            const row = g[r];
            const col = isRowPal ? (pal[r] || pal[pal.length - 1]) : pal;
            for (let c = 0; c < 5; c++) {
              if (row[c] === '#') ctx.fillRect(gx + c * scale, py + r * scale, scale, scale);
            }
          }
        }
      };

      if (shadow) {
        ctx.fillStyle = opts.shadowColor || '#05060c';
        paint(sx + (shadow === true ? scale : shadow) * scale, sy + (shadow === true ? scale : shadow) * scale, ctx.fillStyle, false);
      }
      if (outline) {
        ctx.fillStyle = opts.outlineColor || '#05060c';
        paint(sx - scale, sy, ctx.fillStyle, false);
        paint(sx + scale, sy, ctx.fillStyle, false);
        paint(sx, sy - scale, ctx.fillStyle, false);
        paint(sx, sy + scale, ctx.fillStyle, false);
        paint(sx - scale, sy - scale, ctx.fillStyle, false);
        paint(sx + scale, sy - scale, ctx.fillStyle, false);
        paint(sx - scale, sy + scale, ctx.fillStyle, false);
        paint(sx + scale, sy + scale, ctx.fillStyle, false);
      }
      if (opts.rowColors) {
        paint(sx, sy, opts.rowColors, true);
      } else {
        ctx.fillStyle = color;
        paint(sx, sy, color, false);
      }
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
