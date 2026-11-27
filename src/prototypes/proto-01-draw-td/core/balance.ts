import type { DefenderKind, EnemyKind } from './types';

export interface DefenderSpec {
  kind: DefenderKind;
  name: string;
  symbol: string;
  role: string;
  cost: number;
  maxHp: number;
  damage: number;
  healAmount?: number;
  range: number; // in logical pixels (1 tile = 48px)
  cooldown: number; // seconds
  fuseDuration?: number;
  accentHex: string;
  accentColor: number;
}

export interface EnemySpec {
  kind: EnemyKind;
  name: string;
  title: string;
  maxHp: number;
  speed: number; // logical px / sec
  armorReduction: number; // 0..1
  inkReward: number;
  baseDamage: number;
  meleeDamage: number;
  dreadRadius: number;
  blinkInterval: number; // 0 if no blink
}

export const INK_CONFIG = {
  maxInk: 100,
  startingInk: 70,
  regenPerSec: 13.5,
};

export const DEFENDER_SPECS: Record<DefenderKind, DefenderSpec> = {
  healer: {
    kind: 'healer',
    name: 'Healer',
    symbol: 'O',
    role: 'AoE Heal',
    cost: 24,
    maxHp: 115,
    damage: 0,
    healAmount: 28,
    range: 120,
    cooldown: 1.75,
    accentHex: '#34d399',
    accentColor: 0x34d399,
  },
  attacker: {
    kind: 'attacker',
    name: 'Attacker',
    symbol: 'Z',
    role: 'Fast Melee',
    cost: 20,
    maxHp: 95,
    damage: 24,
    range: 80,
    cooldown: 0.42,
    accentHex: '#f87171',
    accentColor: 0xf87171,
  },
  archer: {
    kind: 'archer',
    name: 'Archer',
    symbol: '^',
    role: 'Long Range',
    cost: 20,
    maxHp: 75,
    damage: 22,
    range: 205,
    cooldown: 0.78,
    accentHex: '#fbbf24',
    accentColor: 0xfbbf24,
  },
  shielder: {
    kind: 'shielder',
    name: 'Shielder',
    symbol: 'U',
    role: 'Tank + Slow',
    cost: 24,
    maxHp: 260,
    damage: 10,
    range: 76,
    cooldown: 0.85,
    accentHex: '#38bdf8',
    accentColor: 0x38bdf8,
  },
  boomer: {
    kind: 'boomer',
    name: 'Boomer',
    symbol: '△',
    role: 'AoE Burst',
    cost: 28,
    maxHp: 85,
    damage: 145,
    range: 106,
    cooldown: 0.5,
    fuseDuration: 0.7,
    accentHex: '#fb923c',
    accentColor: 0xfb923c,
  },
};

export const DEFENDER_ORDER: DefenderKind[] = [
  'healer',
  'attacker',
  'archer',
  'shielder',
  'boomer',
];

export const ENEMY_SPECS: Record<EnemyKind, EnemySpec> = {
  skitterer: {
    kind: 'skitterer',
    name: 'The Skitterer',
    title: 'Swarm Rusher',
    maxHp: 46,
    speed: 98,
    armorReduction: 0,
    inkReward: 5,
    baseDamage: 1,
    meleeDamage: 9,
    dreadRadius: 0,
    blinkInterval: 0,
  },
  vanguard: {
    kind: 'vanguard',
    name: 'Hollow Vanguard',
    title: 'Ruined Knight',
    maxHp: 210,
    speed: 44,
    armorReduction: 0.35,
    inkReward: 12,
    baseDamage: 2,
    meleeDamage: 20,
    dreadRadius: 0,
    blinkInterval: 0,
  },
  mimic: {
    kind: 'mimic',
    name: 'The Mimic',
    title: 'Phase Stalker',
    maxHp: 92,
    speed: 72,
    armorReduction: 0.05,
    inkReward: 9,
    baseDamage: 2,
    meleeDamage: 14,
    dreadRadius: 0,
    blinkInterval: 3.1,
  },
  whisperer: {
    kind: 'whisperer',
    name: 'The Whisperer',
    title: 'Dread Banshee',
    maxHp: 115,
    speed: 56,
    armorReduction: 0.1,
    inkReward: 11,
    baseDamage: 2,
    meleeDamage: 10,
    dreadRadius: 116,
    blinkInterval: 0,
  },
};

export interface WaveSpawnEntry {
  kind: EnemyKind;
  delay: number; // seconds after previous spawn
}

export function generateWave(waveNumber: number): WaveSpawnEntry[] {
  const entries: WaveSpawnEntry[] = [];
  const totalCount = Math.min(48, 7 + waveNumber * 4);
  const baseInterval = Math.max(0.28, 0.85 - waveNumber * 0.05);

  for (let i = 0; i < totalCount; i++) {
    let kind: EnemyKind = 'skitterer';
    if (waveNumber === 1) {
      kind = i % 4 === 3 ? 'vanguard' : 'skitterer';
    } else if (waveNumber === 2) {
      if (i % 5 === 4) kind = 'mimic';
      else if (i % 4 === 2) kind = 'vanguard';
      else kind = 'skitterer';
    } else {
      const r = (i * 7 + waveNumber * 3) % 10;
      if (r <= 3) kind = 'skitterer';
      else if (r <= 5) kind = 'vanguard';
      else if (r <= 7) kind = 'mimic';
      else kind = 'whisperer';
    }

    const delay =
      i === 0
        ? 0.4
        : kind === 'skitterer'
          ? baseInterval * 0.65
          : baseInterval * 1.15;
    entries.push({ kind, delay });
  }
  return entries;
}
