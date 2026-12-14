/* grazemaze/js/maps.js
   Legend:  #  wall (hedge)        .  plant pellet       (space)  empty floor
            P  player start        n  jail floor (ghosts only, no pellets)
            D  jail door (ghosts only; a ghost leaving the jail passes through it)
            i  insects (5 s)       e  eggs (8 s)         c  carrion (10 s)
   Meadow is 39 columns x 30 rows. Corridors are 1 tile wide, walls are 2 tiles thick. */
const MAP_DEFS = [
  {
    id: 'meadow',
    name: 'Meadow',
    light: 'sunny',   // sunny | partial | deep (used from Milestone 3)
    rows: [
      '#######################################',
      '#i...##....##......i......##....##...i#',
      '#.##.##.##.##.##.##.##.##.##.##.##.##.#',
      '#.##.##.##.##.##.##.##.##.##.##.##.##.#',
      '#.##....##....##.......##....##....##.#',
      '#.##.##.########.##.##.########.##.##.#',
      '#.##.##.########.##.##.########.##.##.#',
      '#.##.##..........##.##..........##.##.#',
      '#.##.##.###########.###########.##.##.#',
      '#.##.##.###########.###########.##.##.#',
      '#.##.##.........................##.##.#',
      '#.##.########.#####D#####.########.##.#',
      '#.##.########.#####D#####.########.##.#',
      '#i......##....##nnnnnnn##....##......i#',
      '#######.##.#####nnnnnnn#####.##.#######',
      '#######.##.#####nnnnnnn#####.##.#######',
      '#.......##....##nnnnnnn##....##.......#',
      '#.##.########.###########.########.##.#',
      '#.##.########.###########.########.##.#',
      '#.##.##............P............##.##.#',
      '#.##.##.###########.###########.##.##.#',
      '#.##.##.###########.###########.##.##.#',
      '#.##.##..........##.##..........##.##.#',
      '#.##.##.########.##.##.########.##.##.#',
      '#.##.##.########.##.##.########.##.##.#',
      '#.##....##....##.......##....##....##.#',
      '#.##.##.##.##.##.##.##.##.##.##.##.##.#',
      '#.##.##.##.##.##.##.##.##.##.##.##.##.#',
      '#i...##....##......i......##....##...i#',
      '#######################################'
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
  const jail = [];      // jail[row][col] = true for jail floor and door tiles
  const door = [];      // door[row][col] = true for door tiles
  const pellets = [];   // pellets[row][col] = variant index (0-2) or -1
  const light = [];
  const protein = [];   // protein[row][col] = 'insects' | 'eggs' | 'carrion' | null
  const nest = [];      // jail floor tiles, row-major (ghost spawn points)
  const doors = [];
  const PROTEIN_KEYS = { i: 'insects', e: 'eggs', c: 'carrion' };
  let start = null;
  let pelletCount = 0;

  for (let r = 0; r < rows; r++) {
    if (def.rows[r].length !== cols) {
      throw new Error('Map "' + def.id + '" row ' + r + ' has length ' + def.rows[r].length + ', expected ' + cols);
    }
    walls.push([]); jail.push([]); door.push([]); pellets.push([]); light.push([]); protein.push([]);
    for (let c = 0; c < cols; c++) {
      const ch = def.rows[r][c];
      walls[r].push(ch === '#');
      jail[r].push(ch === 'n' || ch === 'D');
      door[r].push(ch === 'D');
      light[r].push(def.light);
      let pellet = -1;
      if (ch === '.') {
        pellet = Math.floor(tileHash(c, r, 7) * 3);
        pelletCount++;
      }
      if (ch === 'P') start = { col: c, row: r };
      if (ch === 'n') nest.push({ col: c, row: r });
      if (ch === 'D') doors.push({ col: c, row: r });
      protein[r].push(PROTEIN_KEYS[ch] || null);
      pellets[r].push(pellet);
    }
  }
  if (!start) throw new Error('Map "' + def.id + '" has no player start (P)');
  if (!doors.length) throw new Error('Map "' + def.id + '" has no jail door (D)');
  const top = doors.reduce((a, b) => (b.row < a.row ? b : a));
  const exit = { col: top.col, row: top.row - 1 };   // tile just outside the door
  return { id: def.id, name: def.name, cols, rows, walls, jail, door, pellets, light, protein, nest, exit, start, pelletCount };
}
