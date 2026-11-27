import type { GridCoord, MapDefinition, MapId, TileType } from '../core/types';
import type { Point } from '../recognition/types';

export const GRID_COLS = 9;
export const GRID_ROWS = 15;
export const TILE_SIZE = 48;
export const WORLD_WIDTH = GRID_COLS * TILE_SIZE; // 432
export const WORLD_HEIGHT = GRID_ROWS * TILE_SIZE; // 720

export function tileToWorldCenter(col: number, row: number): Point {
  return {
    x: col * TILE_SIZE + TILE_SIZE * 0.5,
    y: row * TILE_SIZE + TILE_SIZE * 0.5,
  };
}

export function worldToTile(x: number, y: number): GridCoord {
  return {
    col: Math.floor(x / TILE_SIZE),
    row: Math.floor(y / TILE_SIZE),
  };
}

function buildMapFromPath(
  id: MapId,
  name: string,
  subtitle: string,
  pathNodes: GridCoord[],
  wallCoords: GridCoord[],
  decorCoords: GridCoord[],
  onboardingTile: GridCoord,
): MapDefinition {
  const tiles: TileType[][] = Array.from({ length: GRID_ROWS }, () =>
    Array.from({ length: GRID_COLS }, () => 'buildable' as TileType),
  );

  for (const w of wallCoords) {
    if (w.row >= 0 && w.row < GRID_ROWS && w.col >= 0 && w.col < GRID_COLS) {
      tiles[w.row][w.col] = 'wall';
    }
  }

  for (const d of decorCoords) {
    if (d.row >= 0 && d.row < GRID_ROWS && d.col >= 0 && d.col < GRID_COLS) {
      tiles[d.row][d.col] = 'decor';
    }
  }

  // Carve orthogonal road segments between pathNodes
  for (let i = 0; i < pathNodes.length - 1; i++) {
    const a = pathNodes[i];
    const b = pathNodes[i + 1];
    const dc = Math.sign(b.col - a.col);
    const dr = Math.sign(b.row - a.row);
    let c = a.col;
    let r = a.row;
    tiles[r][c] = 'road';
    while (c !== b.col || r !== b.row) {
      if (c !== b.col) c += dc;
      else if (r !== b.row) r += dr;
      tiles[r][c] = 'road';
    }
  }

  const start = pathNodes[0];
  const end = pathNodes[pathNodes.length - 1];
  tiles[start.row][start.col] = 'spawn';
  tiles[end.row][end.col] = 'base';

  const waypoints = pathNodes.map((n) => tileToWorldCenter(n.col, n.row));

  return {
    id,
    name,
    subtitle,
    cols: GRID_COLS,
    rows: GRID_ROWS,
    tileSize: TILE_SIZE,
    worldWidth: WORLD_WIDTH,
    worldHeight: WORLD_HEIGHT,
    tiles,
    waypoints,
    onboardingTile,
  };
}

const KINGDOM_PATH: GridCoord[] = [
  { col: 4, row: 0 },
  { col: 4, row: 2 },
  { col: 2, row: 2 },
  { col: 2, row: 6 },
  { col: 6, row: 6 },
  { col: 6, row: 10 },
  { col: 2, row: 10 },
  { col: 2, row: 13 },
  { col: 4, row: 13 },
  { col: 4, row: 14 },
];

const KINGDOM_DECOR: GridCoord[] = [
  { col: 0, row: 0 },
  { col: 1, row: 0 },
  { col: 7, row: 0 },
  { col: 8, row: 0 },
  { col: 0, row: 4 },
  { col: 8, row: 4 },
  { col: 0, row: 8 },
  { col: 8, row: 8 },
  { col: 0, row: 14 },
  { col: 1, row: 14 },
  { col: 7, row: 14 },
  { col: 8, row: 14 },
];

const MAZE_PATH: GridCoord[] = [
  { col: 1, row: 0 },
  { col: 1, row: 2 },
  { col: 7, row: 2 },
  { col: 7, row: 5 },
  { col: 1, row: 5 },
  { col: 1, row: 8 },
  { col: 7, row: 8 },
  { col: 7, row: 11 },
  { col: 1, row: 11 },
  { col: 1, row: 13 },
  { col: 7, row: 13 },
  { col: 7, row: 14 },
];

function buildMazeWalls(): GridCoord[] {
  const walls: GridCoord[] = [];
  // Outer border stone walls for labyrinth feel
  for (let r = 0; r < GRID_ROWS; r++) {
    walls.push({ col: 0, row: r }, { col: GRID_COLS - 1, row: r });
  }
  // Interior pillars creating high-value choke alcoves
  const pillars: GridCoord[] = [
    { col: 3, row: 0 },
    { col: 5, row: 0 },
    { col: 7, row: 0 },
    { col: 3, row: 3 },
    { col: 5, row: 4 },
    { col: 2, row: 6 },
    { col: 4, row: 7 },
    { col: 6, row: 6 },
    { col: 3, row: 9 },
    { col: 5, row: 10 },
    { col: 4, row: 12 },
  ];
  return [...walls, ...pillars];
}

export const MAPS: Record<MapId, MapDefinition> = {
  kingdom: buildMapFromPath(
    'kingdom',
    'Kingdom',
    'Stone Road & Castle Gate',
    KINGDOM_PATH,
    [],
    KINGDOM_DECOR,
    { col: 4, row: 4 },
  ),
  maze: buildMapFromPath(
    'maze',
    'Maze',
    'Labyrinth Choke Points',
    MAZE_PATH,
    buildMazeWalls(),
    [],
    { col: 4, row: 3 },
  ),
};

export function findNearestBuildableTile(
  map: MapDefinition,
  worldPos: Point,
  occupiedKeys: Set<string>,
  maxSearchRadiusTiles = 2,
): GridCoord | null {
  const origin = worldToTile(worldPos.x, worldPos.y);
  let best: GridCoord | null = null;
  let bestDistSq = Infinity;

  const minC = Math.max(0, origin.col - maxSearchRadiusTiles);
  const maxC = Math.min(map.cols - 1, origin.col + maxSearchRadiusTiles);
  const minR = Math.max(0, origin.row - maxSearchRadiusTiles);
  const maxR = Math.min(map.rows - 1, origin.row + maxSearchRadiusTiles);

  for (let r = minR; r <= maxR; r++) {
    for (let c = minC; c <= maxC; c++) {
      if (map.tiles[r][c] !== 'buildable') continue;
      if (occupiedKeys.has(`${c},${r}`)) continue;
      const center = tileToWorldCenter(c, r);
      const dx = center.x - worldPos.x;
      const dy = center.y - worldPos.y;
      const dSq = dx * dx + dy * dy;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        best = { col: c, row: r };
      }
    }
  }
  return best;
}
