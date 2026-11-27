import type { DefenderKind, Point } from '../recognition/types';
export type { DefenderKind, Point };

export type MapId = 'kingdom' | 'maze';

export type TileType = 'buildable' | 'road' | 'wall' | 'spawn' | 'base' | 'decor';

export interface GridCoord {
  col: number;
  row: number;
}

export interface MapDefinition {
  id: MapId;
  name: string;
  subtitle: string;
  cols: number;
  rows: number;
  tileSize: number;
  worldWidth: number;
  worldHeight: number;
  tiles: TileType[][];
  waypoints: Point[];
  onboardingTile: GridCoord;
}

export type EnemyKind = 'skitterer' | 'vanguard' | 'mimic' | 'whisperer';

export interface DefenderEntity {
  id: number;
  kind: DefenderKind;
  col: number;
  row: number;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  cooldown: number;
  maxCooldown: number;
  range: number;
  attackFlash: number;
  slowedTimer: number;
  fuseTimer: number; // > 0 when Self-Boomer is armed
  fuseDuration: number;
  spawnAnim: number;
}

export interface EnemyEntity {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  speed: number;
  armorReduction: number;
  waypointIndex: number;
  distanceTraveled: number;
  hitFlash: number;
  slowTimer: number;
  slowFactor: number;
  blinkCooldown: number;
  attackCooldown: number;
  dreadRadius: number;
}

export interface ProjectileEntity {
  id: number;
  x: number;
  y: number;
  targetId: number;
  speed: number;
  damage: number;
  angle: number;
}

export type VfxKind = 'heal_ring' | 'slash' | 'explosion' | 'blink' | 'summon' | 'dread_pulse';

export interface VfxEntity {
  id: number;
  kind: VfxKind;
  x: number;
  y: number;
  radius: number;
  color: number;
  age: number;
  duration: number;
}

export interface FloatingFeedback {
  id: number;
  text: string;
  x: number;
  y: number;
  color: string;
  age: number;
  duration: number;
}

export interface GhostHintState {
  active: boolean;
  tileCenter: Point;
  label: string;
  progress: number; // 0..1 repeating animation phase
}

export interface HudSnapshot {
  mapId: MapId;
  baseHp: number;
  maxBaseHp: number;
  wave: number;
  waveState: 'active' | 'intermission' | 'gameover';
  intermissionTimer: number;
  ink: number;
  maxInk: number;
  kills: number;
  paused: boolean;
  hasSummonedOnce: boolean;
}

export interface RenderSnapshot {
  time: number;
  defenders: readonly DefenderEntity[];
  enemies: readonly EnemyEntity[];
  projectiles: readonly ProjectileEntity[];
  vfx: readonly VfxEntity[];
  feedbacks: readonly FloatingFeedback[];
  snapPreviewTile: GridCoord | null;
  snapPreviewValid: boolean;
}
