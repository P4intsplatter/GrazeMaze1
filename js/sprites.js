/* grazemaze/js/sprites.js
   All art is defined in code as palette-indexed pixel arrays at native 16x16
   and scaled by a whole number (CONFIG.SCALE) with smoothing off.
   Ramps run warm highlight -> cool, purple-leaning shadow. No pure black. */
const SPRITES = (function () {
  const N = CONFIG.NATIVE;

  /* ---------- palettes ---------- */
  const PAL = {
    rabbitDefault: {
      L: '#EEEDF3', l: '#D6D4DE', m: '#B7B5C4', s: '#9391A4',
      o: '#6A6678', d: '#4A4560', n: '#1F1830', p: '#F4A0AE', q: '#E27A92'
    },
    rabbitOmni: {
      L: '#FBEFE8', l: '#EBD3CB', m: '#D4A8A8', s: '#AC7F8C',
      o: '#7A5260', d: '#5A3A4E', n: '#E0533A', p: '#F4A0AE', q: '#E27A92'
    },
    plant: { a: '#C4E27A', b: '#85C255', c: '#3F9457', d: '#2B4A5A' },
    bee:    { L: '#EEEDF3', Y: '#FFF0A0', y: '#F5C742', D: '#4A3560', n: '#1F1830' },
    egg:    { C: '#F6F0FA', c: '#D6D4DE', s: '#B49CCB', S: '#9391A4' },
    carrion:{ r: '#C9485B', R: '#E8707F', m: '#8A2E4A', B: '#F6F0FA', b: '#D6D4DE' },
    ghost: {
      snake:  { H: '#B5D86A', M: '#6BB04A', S: '#3F8450', D: '#2B4A5A', a: '#F5D87A', n: '#1F1830', t: '#E0533A' },
      fox:    { H: '#FFA23A', M: '#F26B1D', S: '#C03A2B', D: '#7A1F3D', a: '#E9DDF2', k: '#2B2040', n: '#1F1830' },
      weasel: { H: '#E0A868', M: '#B87745', S: '#8B5238', D: '#5B3040', a: '#F2E3C6', k: '#3A2438', n: '#1F1830' },
      hawk:   { H: '#8E7CB8', M: '#6A5A9A', S: '#473B78', D: '#2B2250', a: '#E8DDF0', b: '#F2C14E', n: '#FFF0A0' },
      scared: { H: '#DDE9FF', M: '#A9C0F0', S: '#7F98D6', D: '#5B6FB0', a: '#EAF2FF', k: '#5B6FB0', b: '#EAF2FF', t: '#EAF2FF', n: '#2B2A5A' }
    },
    outline: { plant: '#2B4A5A', item: '#3A2438', ghost: '#3A2438' },
    hedge: ['#B8DB6E', '#86C257', '#4F9D52', '#2F7656', '#2A5260', '#241B3B'],
    floor: {
      sunny:   { a: '#E6DFB6', b: '#DED6A9', hi: '#F2ECCC', lo: '#CBC995' },
      partial: { a: '#CFD4B4', b: '#C4CBA9', hi: '#DCE1C6', lo: '#AEB993' },
      deep:    { a: '#9FB3A2', b: '#92A79A', hi: '#B0C3B2', lo: '#7C9488' },
      den:     { a: '#BFAE96', b: '#B6A58D', hi: '#CFC0AB', lo: '#9F8F7A' }
    },
    wood: ['#E0B87A', '#B88A52', '#8B5E3C', '#5B3A2E']
  };

  /* ---------- helpers ---------- */
  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }

  function makeSprite(rows, palette, size) {
    size = size || N;
    const c = makeCanvas(size, size);
    const g = c.getContext('2d');
    for (let y = 0; y < rows.length; y++) {
      if (rows[y].length !== size) {
        throw new Error('Sprite row ' + y + ' has length ' + rows[y].length + ', expected ' + size + ': "' + rows[y] + '"');
      }
      for (let x = 0; x < size; x++) {
        const ch = rows[y][x];
        if (ch === '.') continue;
        if (!palette[ch]) throw new Error('Unknown palette key "' + ch + '" in sprite row ' + y);
        g.fillStyle = palette[ch];
        g.fillRect(x, y, 1, 1);
      }
    }
    return c;
  }

  function hexToRgb(h) {
    return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  }

  /* Adds a 1 px outline around every opaque pixel. pad=1 grows the canvas by 1 px per side;
     pad=0 draws the outline inside the existing canvas (sprite needs a transparent margin). */
  function addOutline(src, color, pad) {
    const w = src.width + pad * 2, h = src.height + pad * 2;
    const out = makeCanvas(w, h);
    const g = out.getContext('2d');
    g.drawImage(src, pad, pad);
    const img = g.getImageData(0, 0, w, h);
    const d = img.data;
    const alpha = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) alpha[i] = d[i * 4 + 3];
    const rgb = hexToRgb(color);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (alpha[y * w + x]) continue;
        const near = (x > 0 && alpha[y * w + x - 1]) || (x < w - 1 && alpha[y * w + x + 1]) ||
                     (y > 0 && alpha[(y - 1) * w + x]) || (y < h - 1 && alpha[(y + 1) * w + x]);
        if (near) {
          const i = (y * w + x) * 4;
          d[i] = rgb[0]; d[i + 1] = rgb[1]; d[i + 2] = rgb[2]; d[i + 3] = 255;
        }
      }
    }
    g.putImageData(img, 0, 0);
    return out;
  }

  function flipH(src) {
    const out = makeCanvas(src.width, src.height);
    const g = out.getContext('2d');
    g.translate(src.width, 0); g.scale(-1, 1);
    g.drawImage(src, 0, 0);
    return out;
  }

  function checkMargin(rows, label) {
    for (let y = 0; y < rows.length; y++) {
      for (let x = 0; x < rows[y].length; x++) {
        if (rows[y][x] !== '.' && (x === 0 || y === 0 || x === rows[y].length - 1 || y === rows.length - 1)) {
          throw new Error(label + ': opaque pixel on sprite border at col ' + x + ', row ' + y);
        }
      }
    }
  }

  const BLANK = '................';

  /* ---------- plant pellets (8x8, three variants) ---------- */
  const PELLET_ROWS = [
    [ // grass tuft
      '...a..a.',
      '..ab.ab.',
      '.abbabb.',
      '.abbbbc.',
      '..bbbcc.',
      '...bcc..',
      '....cd..',
      '........'
    ],
    [ // clover
      '..aa.aa.',
      '.abbabbc',
      '.bbbbbbc',
      '..cbbbc.',
      '...bb...',
      '...cb...',
      '...cd...',
      '........'
    ],
    [ // seedling
      '........',
      '.aab.ba.',
      'abbbcbba',
      '.cbbcbc.',
      '...bc...',
      '...bc...',
      '...cd...',
      '..cddc..'
    ]
  ];
  const pellets = PELLET_ROWS.map(rows => addOutline(makeSprite(rows, PAL.plant, 8), PAL.outline.plant, 1));

  /* ---------- protein sources (8x8, outlined to 10x10) ---------- */
  const BEE_ROWS = [
    '..LLLL..',
    '.LLLLLL.',
    '.YyyDyy.',
    'nyyDyyD.',
    '.yyDyyD.',
    '..yDyD..',
    '...DD...',
    '........'
  ];
  const EGG_ROWS = [
    '...CC...',
    '..CCCC..',
    '.CCCsCC.',
    '.CCCCCc.',
    '.CsCCCc.',
    '.CCCCcc.',
    '..cccc..',
    '........'
  ];
  const CARRION_ROWS = [
    '..mrrm..',
    '.mrRRrm.',
    'mrRRRRrm',
    'mrRRbRrm',
    '.mrRRrmB',
    '..mmmmBb',
    '........',
    '........'
  ];
  const protein = {
    insects: addOutline(makeSprite(BEE_ROWS, PAL.bee, 8), PAL.outline.item, 1),
    eggs:    addOutline(makeSprite(EGG_ROWS, PAL.egg, 8), PAL.outline.item, 1),
    carrion: addOutline(makeSprite(CARRION_ROWS, PAL.carrion, 8), PAL.outline.item, 1)
  };

  /* ---------- ghosts (16x16, right-facing, 2-frame walk cycle) ---------- */
  const GHOST_ART = {
    snake: [[
      BLANK, BLANK,
      '........MHHHHM..',
      '........HHHnHHt.',
      '........MHHHHM..',
      '.........MHHM...',
      '.........MHM....',
      '..MMM....MHM....',
      '.MHHHMM..MHM....',
      '.MHHHHHMMMHM....',
      '..MSHHaHHHHM....',
      '...MSSaaSSM.....',
      '....MSSSSM......',
      BLANK, BLANK, BLANK
    ], [
      BLANK, BLANK,
      '........MHHHHM..',
      '........HHHnHH..',
      '........MHHHHM..',
      '.........MHHM...',
      '.........MHM....',
      '.MM......MHM....',
      '.MHHMMM..MHM....',
      '.MHHHHHMMMHM....',
      '..MSHHaHHHHM....',
      '...MSSaaSSM.....',
      '...MSSSSSM......',
      BLANK, BLANK, BLANK
    ]],
    fox: [[
      BLANK,
      '........M..M....',
      '.aaH....HM.HM...',
      '.MaHH...HHHHHM..',
      '..MH....HHHnHHk.',
      '.MHHM..MaaaaaM..',
      '.MHHSMMMMaaaMM..',
      '..MHSSMMMMMMMM..',
      '..MHSSMMMMMMaM..',
      '...MSSMMMMMMaM..',
      '...DSSMMMMMSaM..',
      '....MM......MM..',
      '....MM......MM..',
      '....kk......kk..',
      BLANK, BLANK
    ], [
      BLANK,
      '........M..M....',
      '.aaH....HM.HM...',
      '.MaHH...HHHHHM..',
      '..MH....HHHnHHk.',
      '.MHHM..MaaaaaM..',
      '.MHHSMMMMaaaMM..',
      '..MHSSMMMMMMMM..',
      '..MHSSMMMMMMaM..',
      '...MSSMMMMMMaM..',
      '...DSSMMMMMSaM..',
      '...MM.......MM..',
      '...MM........MM.',
      '...kk........kk.',
      BLANK, BLANK
    ]],
    weasel: [[
      BLANK, BLANK, BLANK, BLANK,
      '..........MM.M..',
      '.MM......MHHHHM.',
      '.MMMMMMMHHHnHHk.',
      '.MHHMMMMMaaaaM..',
      '.MSMMMMMMMaaaSM.',
      '.MSSSMMMMMMaaSM.',
      '..DSSSMMMMMSSD..',
      '..MM......MM....',
      '..kk......kk....',
      BLANK, BLANK, BLANK
    ], [
      BLANK, BLANK, BLANK, BLANK,
      '..........MM.M..',
      '.MM......MHHHHM.',
      '.MMMMMMMHHHnHHk.',
      '.MHHMMMMMaaaaM..',
      '.MSMMMMMMMaaaSM.',
      '.MSSSMMMMMMaaSM.',
      '..DSSSMMMMMSSD..',
      '...MM......MM...',
      '...kk......kk...',
      BLANK, BLANK, BLANK
    ]],
    hawk: [[
      BLANK,
      '.........HHHH...',
      '........HHHHHH..',
      '........HHnHHbb.',
      '........MHHHMb..',
      '.......MMaaaMM..',
      '......MMMaaaaM..',
      '.....SMMMaaaaM..',
      '...SSSMMMaaaaM..',
      '..DSSSMMMMaaM...',
      '..DDSSSMMMMM....',
      '...DDSSSMMS.....',
      '....DDSSSD......',
      '........b.b.....',
      BLANK, BLANK
    ], [
      BLANK, BLANK,
      '.....S..HHHHHH..',
      '.....S..HHnHHbb.',
      '....SS..MHHHMb..',
      '....SSMMMaaaMM..',
      '.....SMMMaaaaM..',
      '....DSMMMaaaaM..',
      '...SSSMMMaaaaM..',
      '..DSSSMMMMaaM...',
      '..DDSSSMMMMM....',
      '...DDSSSMMS.....',
      '....DDSSSD......',
      '........b..b....',
      BLANK, BLANK
    ]]
  };
  // Hawk frame B must keep its head row: row 1 is blank because the wing is raised.
  GHOST_ART.hawk[1][1] = '.........HHHH...';

  const ghostSprites = {};
  Object.keys(GHOST_ART).forEach(id => {
    ghostSprites[id] = { normal: { right: [], left: [] }, scared: { right: [], left: [] } };
    GHOST_ART[id].forEach((rows, f) => {
      if (rows.length !== N) throw new Error(id + ' frame ' + f + ' has ' + rows.length + ' rows');
      checkMargin(rows, id + ' frame ' + f);
      ['normal', 'scared'].forEach(kind => {
        const pal = kind === 'normal' ? PAL.ghost[id] : Object.assign({}, PAL.ghost[id], PAL.ghost.scared);
        const right = addOutline(makeSprite(rows, pal), PAL.outline.ghost, 0);
        ghostSprites[id][kind].right.push(right);
        ghostSprites[id][kind].left.push(flipH(right));
      });
    });
  });

  /* ---------- rabbit (player) ---------- */
  const RABBIT_BODY = {
    side: [
      '......oo...oo...',
      '.....olpo..olpo.',
      '.....olpo..olpo.',
      '.....olqo..olqo.',
      '......olqo.olqo.',
      '.......ooooooo..',
      '......olLLLLLLo.',
      '......olLLLnLLo.',
      '......olLLLLLpo.',
      '...ooommmmlLLLo.',
      '..oommmmmmmmsso.',
      '.oLLommmmmmmsso.',
      '.oLLosmmmmmmmso.',
      '..oosmmmmmmmsso.'
    ],
    front: [
      '...ooo....ooo...',
      '..olmpo..opmlo..',
      '..olppo..opplo..',
      '..olppo..opplo..',
      '...olpo..oplo...',
      '...olqo..oqlo...',
      '....oooooooo....',
      '...olLLLLLLlo...',
      '...olnLLLLnlo...',
      '...olLLppLLlo...',
      '...oslLLLLlso...',
      '..oosmmmmmmsoo..',
      '..osmmllllmmso..',
      '..osmmllllmmso..'
    ],
    back: [
      '...ooo....ooo...',
      '..olmmo..ommlo..',
      '..olmmo..ommlo..',
      '..olmmo..ommlo..',
      '...olmo..omlo...',
      '...olmo..omlo...',
      '....oooooooo....',
      '...ollmmmmllo...',
      '...olmmmmmmlo...',
      '...olmmmmmmlo...',
      '...osmmmmmmso...',
      '..oosmmmmmmsoo..',
      '..osmmmLLmmmso..',
      '..osmmLLLLmmso..'
    ]
  };

  /* Folded-ear replacements for the starving frame (rows replaced from index 0). */
  const RABBIT_DROOP = {
    side: [BLANK, BLANK, '......ooo.......', '.....olpoooo....', '.....olqolpoo...', '.......ooooooo..'],
    front: [BLANK, BLANK, BLANK, BLANK, '..oooo....oooo..', '.opmlo....olmpo.']
  };
  RABBIT_DROOP.back = RABBIT_DROOP.front;

  const LEGS_SIDE = [
    ['...olmo...olmo..', '...oooo...oooo..'],
    ['..olmo.....olmo.', '..oooo.....oooo.'],
    ['...olmo...olmo..', '...oooo...oooo..'],
    ['....olmo..olmo..', '....oooo..oooo..']
  ];
  const LEGS_FRONT = [
    ['...olmo..omlo...', '...oooo..oooo...'],
    ['...oooo..omlo...', '........oooo....'],
    ['...olmo..omlo...', '...oooo..oooo...'],
    ['...olmo..oooo...', '...oooo.........']
  ];

  function put(dest, src, yOff) {
    for (let i = 0; i < src.length; i++) {
      const y = i + yOff;
      if (y < 0 || y >= N) continue;
      const out = dest[y].split('');
      for (let x = 0; x < N; x++) {
        const ch = src[i][x];
        if (ch !== '.') out[x] = ch;
      }
      dest[y] = out.join('');
    }
  }

  function composeRabbit(view, frame, starving) {
    const rows = Array(N).fill(BLANK);
    const body = RABBIT_BODY[view].slice();
    if (starving) {
      const droop = RABBIT_DROOP[view];
      for (let i = 0; i < droop.length; i++) body[i] = droop[i];
    }
    put(rows, body, starving ? 1 : 0);
    put(rows, (view === 'side' ? LEGS_SIDE : LEGS_FRONT)[frame], 14);
    return rows;
  }

  function mirror(rows) {
    return rows.map(r => r.split('').reverse().join(''));
  }

  function buildPlayerSprites(palette) {
    const out = { normal: {}, starving: {} };
    ['normal', 'starving'].forEach(kind => {
      const starving = kind === 'starving';
      ['right', 'left', 'up', 'down'].forEach(facing => {
        out[kind][facing] = [];
        for (let f = 0; f < 4; f++) {
          let rows;
          if (facing === 'right') rows = composeRabbit('side', f, starving);
          else if (facing === 'left') rows = mirror(composeRabbit('side', f, starving));
          else if (facing === 'up') rows = composeRabbit('back', f, starving);
          else rows = composeRabbit('front', f, starving);
          out[kind][facing].push(makeSprite(rows, palette));
        }
      });
    });
    return out;
  }

  let playerSprites = buildPlayerSprites(PAL.rabbitDefault);
  const omniSprites = buildPlayerSprites(PAL.rabbitOmni);

  /* ---------- static map layer (floor + hedges), native resolution ---------- */
  function buildMapLayer(map) {
    const w = map.cols * N, h = map.rows * N;
    const canvas = makeCanvas(w, h);
    const g = canvas.getContext('2d');
    const img = g.createImageData(w, h);
    const data = img.data;

    function isWall(c, r) {
      if (c < 0 || r < 0 || c >= map.cols || r >= map.rows) return true;
      return map.walls[r][c];
    }
    function hex(s) {
      return [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
    }
    function floorColor(x, y, light) {
      const f = PAL.floor[light];
      const n = tileHash(x, y, 1);
      if (n > 0.965) return f.hi;
      if (n < 0.04) return f.lo;
      return tileHash(Math.floor(x / 4), Math.floor(y / 4), 3) < 0.5 ? f.a : f.b;
    }
    function hedgeColor(x, y, c, r, px, py) {
      const up = !isWall(c, r - 1), down = !isWall(c, r + 1);
      const left = !isWall(c - 1, r), right = !isWall(c + 1, r);
      const n = tileHash(Math.floor(x / 2), Math.floor(y / 2), 11);
      let idx = n < 0.25 ? 1 : (n < 0.7 ? 2 : 3);
      if (py < 5) idx -= 1;
      if (py > 10) idx += 1;
      if (up && py < 2) idx = tileHash(x, y, 13) < 0.5 ? 0 : 1;
      if (down && py >= 14) idx = py === 15 ? 5 : 4;
      if (left && px < 2) idx = Math.min(idx, 1);
      if (right && px >= 14) idx = Math.max(idx, 4);
      if (tileHash(x, y, 5) > 0.94 && idx > 0 && idx < 4) idx = 0;
      return PAL.hedge[Math.max(0, Math.min(5, idx))];
    }
    function gateColor(x, y, px, py) {
      const wood = PAL.wood;
      if (py === 3 || py === 11) return wood[2];
      if (py === 4 || py === 12) return wood[1];
      const m = px % 4;
      if (m === 1) return wood[0];
      if (m === 2) return wood[1];
      if (m === 3) return wood[2];
      return floorColor(x, y, 'den');
    }
    function isRoundedCorner(c, r, px, py) {
      const up = !isWall(c, r - 1), down = !isWall(c, r + 1);
      const left = !isWall(c - 1, r), right = !isWall(c + 1, r);
      if (up && left && px + py <= 1) return true;
      if (up && right && (15 - px) + py <= 1) return true;
      if (down && left && px + (15 - py) <= 1) return true;
      if (down && right && (15 - px) + (15 - py) <= 1) return true;
      return false;
    }

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const c = Math.floor(x / N), r = Math.floor(y / N);
        const px = x % N, py = y % N;
        let color;
        if (map.door[r][c]) {
          color = gateColor(x, y, px, py);
        } else if (map.jail[r][c]) {
          color = floorColor(x, y, 'den');
        } else if (map.walls[r][c] && !isRoundedCorner(c, r, px, py)) {
          color = hedgeColor(x, y, c, r, px, py);
        } else {
          color = floorColor(x, y, map.light[r][c]);
        }
        const rgb = hex(color);
        const i = (y * w + x) * 4;
        data[i] = rgb[0]; data[i + 1] = rgb[1]; data[i + 2] = rgb[2]; data[i + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    return canvas;
  }

  return {
    PAL,
    pellets,
    buildMapLayer,
    setPlayerPalette(p) { playerSprites = buildPlayerSprites(p); },
    protein,
    ghost(id, frame, scared, facing) {
      return ghostSprites[id][scared ? 'scared' : 'normal'][facing === 'left' ? 'left' : 'right'][frame % 2];
    },
    player(facing, frame, starving, omnivore) {
      const set = omnivore ? omniSprites : playerSprites;
      return set[starving ? 'starving' : 'normal'][facing][frame % 4];
    }
  };
})();
