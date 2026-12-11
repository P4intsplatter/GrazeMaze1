/* grazemaze/js/maps.js
   Legend:  #  wall        .  plant pellet      (space)  empty floor
            P  player start        n  ghost nest floor (no pellets)
            i  insects (5 s)       e  eggs (8 s)        c  carrion (10 s)
   Each map is 19 columns x 15 rows. */
const MAP_DEFS = [
  {
    id: 'meadow',
    name: 'Meadow',
    light: 'sunny',   // sunny | partial | deep (used from Milestone 3)
    rows: [
      '###################',
      '#i.......#.......i#',
      '#.##.###.#.###.##.#',
      '#.................#',
      '#.##.#.#####.#.##.#',
      '#....#...#...#....#',
      '####.###.#.###.####',
      '####.#..nnn..#.####',
      '####.###.#.###.####',
      '#....#...#...#....#',
      '#.##.#.#####.#.##.#',
      '#........P........#',
      '#.##.###.#.###.##.#',
      '#i.......#.......i#',
      '###################'
    ]
  }
];

function tileHash(col, row, salt) {
  let h = (col * 374761393 + row * 668265263 + (salt || 0) * 2147483647) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967295;
}

function parseMap(def) {
  const rows = def.rows.length;
  const cols = def.rows[0].length;
  const walls = [];
  const pellets = [];   // pellets[row][col] = variant index (0-2) or -1
  const light = [];
  const protein = [];   // protein[row][col] = 'insects' | 'eggs' | 'carrion' | null
  const nest = [];      // nest tiles, row-major
  const PROTEIN_KEYS = { i: 'insects', e: 'eggs', c: 'carrion' };
  let start = null;
  let pelletCount = 0;

  for (let r = 0; r < rows; r++) {
    if (def.rows[r].length !== cols) {
      throw new Error('Map "' + def.id + '" row ' + r + ' has length ' + def.rows[r].length + ', expected ' + cols);
    }
    walls.push([]); pellets.push([]); light.push([]); protein.push([]);
    for (let c = 0; c < cols; c++) {
      const ch = def.rows[r][c];
      walls[r].push(ch === '#');
      light[r].push(def.light);
      let pellet = -1;
      if (ch === '.') {
        pellet = Math.floor(tileHash(c, r, 7) * 3);
        pelletCount++;
      }
      if (ch === 'P') start = { col: c, row: r };
      if (ch === 'n') nest.push({ col: c, row: r });
      protein[r].push(PROTEIN_KEYS[ch] || null);
      pellets[r].push(pellet);
    }
  }
  if (!start) throw new Error('Map "' + def.id + '" has no player start (P)');
  return { id: def.id, name: def.name, cols, rows, walls, pellets, light, protein, nest, start, pelletCount };
}
