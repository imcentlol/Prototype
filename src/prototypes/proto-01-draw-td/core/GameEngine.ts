import { DEFENDER_SPECS, ENEMY_SPECS, INK_CONFIG, generateWave } from './balance';
import type {
  DefenderEntity,
  EnemyEntity,
  EnemyKind,
  FloatingFeedback,
  GhostHintState,
  GridCoord,
  HudSnapshot,
  MapDefinition,
  MapId,
  ProjectileEntity,
  RenderSnapshot,
  VfxEntity,
  VfxKind,
} from './types';
import { MAPS, findNearestBuildableTile, tileToWorldCenter } from '../maps/MapData';
import type { DefenderKind, Point } from '../recognition/types';

export class GameEngine {
  private map: MapDefinition;
  private nextEntityId = 1;

  private defenders: DefenderEntity[] = [];
  private enemies: EnemyEntity[] = [];
  private projectiles: ProjectileEntity[] = [];
  private vfx: VfxEntity[] = [];
  private feedbacks: FloatingFeedback[] = [];

  private baseHp = 20;
  private readonly maxBaseHp = 20;
  private ink = INK_CONFIG.startingInk;
  private wave = 1;
  private waveState: 'active' | 'intermission' | 'gameover' = 'active';
  private intermissionTimer = 0;
  private kills = 0;
  private paused = false;
  private hasSummonedOnce = false;
  private elapsedTime = 0;

  private spawnQueue: { kind: EnemyKind; delay: number }[] = [];
  private spawnTimer = 0;

  private snapPreviewTile: GridCoord | null = null;
  private snapPreviewValid = false;

  constructor(initialMap: MapId = 'kingdom') {
    this.map = MAPS[initialMap];
    this.startWave(1);
  }

  public getMap(): MapDefinition {
    return this.map;
  }

  public switchMap(mapId: MapId): MapDefinition {
    this.map = MAPS[mapId];
    this.reset();
    return this.map;
  }

  public reset(): void {
    this.defenders = [];
    this.enemies = [];
    this.projectiles = [];
    this.vfx = [];
    this.feedbacks = [];
    this.baseHp = this.maxBaseHp;
    this.ink = INK_CONFIG.startingInk;
    this.wave = 1;
    this.waveState = 'active';
    this.intermissionTimer = 0;
    this.kills = 0;
    this.paused = false;
    this.hasSummonedOnce = false;
    this.elapsedTime = 0;
    this.snapPreviewTile = null;
    this.snapPreviewValid = false;
    this.startWave(1);
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
  }

  public togglePause(): boolean {
    this.paused = !this.paused;
    return this.paused;
  }

  public updateSnapPreview(worldPos: Point | null): void {
    if (!worldPos) {
      this.snapPreviewTile = null;
      this.snapPreviewValid = false;
      return;
    }
    const occupied = this.getOccupiedTileSet();
    const tile = findNearestBuildableTile(this.map, worldPos, occupied, 2);
    this.snapPreviewTile = tile;
    this.snapPreviewValid = tile !== null;
  }

  public trySummon(kind: DefenderKind, centroidPos: Point): boolean {
    if (this.waveState === 'gameover') return false;

    const spec = DEFENDER_SPECS[kind];
    if (this.ink < spec.cost) {
      this.addFeedback(`Low Ink (${spec.cost})`, centroidPos.x, centroidPos.y - 12, '#f87171');
      return false;
    }

    const occupied = this.getOccupiedTileSet();
    const tile = findNearestBuildableTile(this.map, centroidPos, occupied, 2);
    if (!tile) {
      this.addFeedback('No Build Space', centroidPos.x, centroidPos.y - 12, '#fbbf24');
      return false;
    }

    this.ink = Math.max(0, this.ink - spec.cost);
    const pos = tileToWorldCenter(tile.col, tile.row);

    const defender: DefenderEntity = {
      id: this.nextEntityId++,
      kind,
      col: tile.col,
      row: tile.row,
      x: pos.x,
      y: pos.y,
      hp: spec.maxHp,
      maxHp: spec.maxHp,
      cooldown: 0.15,
      maxCooldown: spec.cooldown,
      range: spec.range,
      attackFlash: 0,
      slowedTimer: 0,
      fuseTimer: 0,
      fuseDuration: spec.fuseDuration ?? 0,
      spawnAnim: 1,
    };

    this.defenders.push(defender);
    this.hasSummonedOnce = true;

    this.addVfx('summon', pos.x, pos.y, 34, spec.accentColor, 0.35);
    this.addFeedback(`${spec.symbol} ${spec.name}!`, pos.x, pos.y - 24, spec.accentHex);
    return true;
  }

  public reportInvalidStroke(reason: string, pos: Point): void {
    const label =
      reason === 'too_short' || reason === 'too_small'
        ? 'Draw Larger'
        : reason === 'straight_line'
          ? 'Unknown Shape'
          : 'Unknown Shape';
    this.addFeedback(label, pos.x, pos.y - 12, '#cbd5e1');
  }

  public step(rawDt: number): void {
    const dt = Math.min(rawDt, 0.05);
    if (this.paused || this.waveState === 'gameover') return;

    this.elapsedTime += dt;

    // Fast-regenerating Ink bar
    this.ink = Math.min(INK_CONFIG.maxInk, this.ink + INK_CONFIG.regenPerSec * dt);

    // Wave spawning & progression
    if (this.waveState === 'active') {
      if (this.spawnQueue.length > 0) {
        this.spawnTimer -= dt;
        while (this.spawnQueue.length > 0 && this.spawnTimer <= 0) {
          const next = this.spawnQueue.shift()!;
          this.spawnEnemy(next.kind);
          this.spawnTimer += this.spawnQueue[0]?.delay ?? 0;
        }
      } else if (this.enemies.length === 0) {
        this.waveState = 'intermission';
        this.intermissionTimer = 3.2;
        this.addFeedback(
          `Wave ${this.wave} Cleared!`,
          this.map.worldWidth * 0.5,
          this.map.worldHeight * 0.38,
          '#34d399',
        );
      }
    } else if (this.waveState === 'intermission') {
      this.intermissionTimer -= dt;
      if (this.intermissionTimer <= 0) {
        this.startWave(this.wave + 1);
      }
    }

    this.updateEnemies(dt);
    this.updateDefenders(dt);
    this.updateProjectiles(dt);
    this.updateVfxAndFeedbacks(dt);
  }

  public getHudSnapshot(): HudSnapshot {
    return {
      mapId: this.map.id,
      baseHp: this.baseHp,
      maxBaseHp: this.maxBaseHp,
      wave: this.wave,
      waveState: this.waveState,
      intermissionTimer: this.intermissionTimer,
      ink: this.ink,
      maxInk: INK_CONFIG.maxInk,
      kills: this.kills,
      paused: this.paused,
      hasSummonedOnce: this.hasSummonedOnce,
    };
  }

  public getRenderSnapshot(): RenderSnapshot {
    return {
      time: this.elapsedTime,
      defenders: this.defenders,
      enemies: this.enemies,
      projectiles: this.projectiles,
      vfx: this.vfx,
      feedbacks: this.feedbacks,
      snapPreviewTile: this.snapPreviewTile,
      snapPreviewValid: this.snapPreviewValid,
    };
  }

  public getGhostHint(): GhostHintState | null {
    if (this.hasSummonedOnce || this.wave > 1 || this.waveState === 'gameover') {
      return null;
    }
    return {
      active: true,
      tileCenter: tileToWorldCenter(this.map.onboardingTile.col, this.map.onboardingTile.row),
      label: 'Draw ^ to summon an Archer',
      progress: (this.elapsedTime * 0.65) % 1,
    };
  }

  private getOccupiedTileSet(): Set<string> {
    const set = new Set<string>();
    for (const d of this.defenders) {
      set.add(`${d.col},${d.row}`);
    }
    return set;
  }

  private startWave(waveNumber: number): void {
    this.wave = waveNumber;
    this.waveState = 'active';
    this.spawnQueue = generateWave(waveNumber);
    this.spawnTimer = this.spawnQueue[0]?.delay ?? 0.5;
  }

  private spawnEnemy(kind: EnemyKind): void {
    const spec = ENEMY_SPECS[kind];
    const start = this.map.waypoints[0];
    // Mild HP scaling per wave so waves stay exciting
    const waveScale = 1 + (this.wave - 1) * 0.14;
    const maxHp = Math.round(spec.maxHp * waveScale);

    this.enemies.push({
      id: this.nextEntityId++,
      kind,
      x: start.x,
      y: start.y,
      hp: maxHp,
      maxHp,
      speed: spec.speed,
      armorReduction: spec.armorReduction,
      waypointIndex: 1,
      distanceTraveled: 0,
      hitFlash: 0,
      slowTimer: 0,
      slowFactor: 1,
      blinkCooldown: spec.blinkInterval,
      attackCooldown: 0.4,
      dreadRadius: spec.dreadRadius,
    });
  }

  private updateEnemies(dt: number): void {
    const waypoints = this.map.waypoints;

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      const spec = ENEMY_SPECS[e.kind];

      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt * 4);
      if (e.slowTimer > 0) {
        e.slowTimer -= dt;
        if (e.slowTimer <= 0) e.slowFactor = 1;
      }

      // The Whisperer (Banshee): dread aura slows nearby defenders' attack speed
      if (e.dreadRadius > 0) {
        for (const d of this.defenders) {
          const dist = Math.hypot(d.x - e.x, d.y - e.y);
          if (dist <= e.dreadRadius) {
            d.slowedTimer = 0.35;
          }
        }
      }

      // Check if engaged/blocked by a nearby Shielder or adjacent melee defender
      let blocker: DefenderEntity | null = null;
      let bestBlockDist = Infinity;
      for (const d of this.defenders) {
        const engageRadius = d.kind === 'shielder' ? 56 : 36;
        const dist = Math.hypot(d.x - e.x, d.y - e.y);
        if (dist <= engageRadius && dist < bestBlockDist) {
          bestBlockDist = dist;
          blocker = d;
        }
      }

      // The Mimic (Stalker): periodically blinks forward along the path, bypassing frontlines
      if (spec.blinkInterval > 0) {
        e.blinkCooldown -= dt;
        if (e.blinkCooldown <= 0) {
          e.blinkCooldown = spec.blinkInterval;
          this.addVfx('blink', e.x, e.y, 26, 0xc084fc, 0.35);
          this.advanceEnemyAlongPath(e, 68);
          this.addVfx('blink', e.x, e.y, 26, 0xe879f9, 0.35);
          blocker = null;
        }
      }

      if (blocker) {
        // Shielder slows enemies heavily while engaged
        if (blocker.kind === 'shielder') {
          e.slowTimer = Math.max(e.slowTimer, 0.4);
          e.slowFactor = Math.min(e.slowFactor, 0.32);
        }
        e.attackCooldown -= dt;
        if (e.attackCooldown <= 0) {
          e.attackCooldown = 0.85;
          blocker.hp -= spec.meleeDamage;
          if (blocker.hp <= 0) {
            this.removeDefender(blocker.id);
          }
        }
        // Still allow slow creeping if not blocked by Shielder
        if (blocker.kind !== 'shielder') {
          this.advanceEnemyAlongPath(e, e.speed * e.slowFactor * 0.45 * dt);
        }
      } else {
        this.advanceEnemyAlongPath(e, e.speed * e.slowFactor * dt);
      }

      // Reached Castle Gate / Base
      if (e.waypointIndex >= waypoints.length) {
        this.baseHp = Math.max(0, this.baseHp - spec.baseDamage);
        const gate = waypoints[waypoints.length - 1];
        this.addFeedback(`-${spec.baseDamage} HP`, gate.x, gate.y - 24, '#ef4444');
        this.enemies.splice(i, 1);
        if (this.baseHp <= 0) {
          this.waveState = 'gameover';
          return;
        }
      }
    }
  }

  private advanceEnemyAlongPath(enemy: EnemyEntity, distanceToMove: number): void {
    let remaining = distanceToMove;
    const waypoints = this.map.waypoints;

    while (remaining > 0 && enemy.waypointIndex < waypoints.length) {
      const target = waypoints[enemy.waypointIndex];
      const dx = target.x - enemy.x;
      const dy = target.y - enemy.y;
      const dist = Math.hypot(dx, dy);

      if (dist <= remaining) {
        enemy.x = target.x;
        enemy.y = target.y;
        enemy.distanceTraveled += dist;
        enemy.waypointIndex++;
        remaining -= dist;
      } else {
        enemy.x += (dx / dist) * remaining;
        enemy.y += (dy / dist) * remaining;
        enemy.distanceTraveled += remaining;
        remaining = 0;
      }
    }
  }

  private updateDefenders(dt: number): void {
    for (let i = this.defenders.length - 1; i >= 0; i--) {
      const d = this.defenders[i];
      const spec = DEFENDER_SPECS[d.kind];

      if (d.spawnAnim > 0) d.spawnAnim = Math.max(0, d.spawnAnim - dt * 3.5);
      if (d.attackFlash > 0) d.attackFlash = Math.max(0, d.attackFlash - dt * 4);

      const haste = d.slowedTimer > 0 ? 0.58 : 1.0;
      if (d.slowedTimer > 0) d.slowedTimer = Math.max(0, d.slowedTimer - dt);

      // Self-Boomer logic: arms when enemies enter trigger radius, then detonates for heavy AoE
      if (d.kind === 'boomer') {
        if (d.fuseTimer > 0) {
          d.fuseTimer -= dt;
          if (d.fuseTimer <= 0) {
            this.detonateBoomer(d, spec.damage, spec.range);
            this.defenders.splice(i, 1);
          }
        } else {
          const triggerDist = 74;
          const enemyNear = this.enemies.some(
            (e) => Math.hypot(e.x - d.x, e.y - d.y) <= triggerDist,
          );
          if (enemyNear) {
            d.fuseTimer = d.fuseDuration;
          }
        }
        continue;
      }

      d.cooldown -= dt * haste;
      if (d.cooldown > 0) continue;

      if (d.kind === 'healer') {
        const wounded = this.defenders.filter(
          (ally) =>
            ally.hp < ally.maxHp && Math.hypot(ally.x - d.x, ally.y - d.y) <= d.range,
        );
        if (wounded.length > 0) {
          for (const ally of wounded) {
            ally.hp = Math.min(ally.maxHp, ally.hp + (spec.healAmount ?? 25));
          }
          d.cooldown = d.maxCooldown;
          d.attackFlash = 1;
          this.addVfx('heal_ring', d.x, d.y, d.range * 0.85, 0x34d399, 0.45);
        }
        continue;
      }

      // Find furthest-along enemy in range
      const target = this.findTargetInRange(d.x, d.y, d.range);
      if (!target) continue;

      d.cooldown = d.maxCooldown;
      d.attackFlash = 1;

      if (d.kind === 'archer') {
        this.projectiles.push({
          id: this.nextEntityId++,
          x: d.x,
          y: d.y - 6,
          targetId: target.id,
          speed: 370,
          damage: spec.damage,
          angle: Math.atan2(target.y - d.y, target.x - d.x),
        });
      } else if (d.kind === 'attacker') {
        this.damageEnemy(target, spec.damage, false);
        this.addVfx('slash', target.x, target.y, 22, 0xf87171, 0.22);
      } else if (d.kind === 'shielder') {
        // Shielder slams & slows all enemies in melee radius
        for (let ei = this.enemies.length - 1; ei >= 0; ei--) {
          const enemy = this.enemies[ei];
          if (Math.hypot(enemy.x - d.x, enemy.y - d.y) <= d.range) {
            enemy.slowTimer = Math.max(enemy.slowTimer, 1.1);
            enemy.slowFactor = Math.min(enemy.slowFactor, 0.45);
            this.damageEnemy(enemy, spec.damage, false);
          }
        }
        this.addVfx('heal_ring', d.x, d.y, d.range * 0.8, 0x38bdf8, 0.3);
      }
    }
  }

  private detonateBoomer(boomer: DefenderEntity, damage: number, radius: number): void {
    this.addVfx('explosion', boomer.x, boomer.y, radius, 0xf97316, 0.42);
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (Math.hypot(e.x - boomer.x, e.y - boomer.y) <= radius) {
        // Burst explosion bypasses armor!
        this.damageEnemy(e, damage, true);
      }
    }
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      const target = this.enemies.find((e) => e.id === p.targetId);
      if (!target) {
        this.projectiles.splice(i, 1);
        continue;
      }

      const dx = target.x - p.x;
      const dy = target.y - p.y;
      const dist = Math.hypot(dx, dy);
      p.angle = Math.atan2(dy, dx);

      if (dist <= p.speed * dt + 8) {
        this.damageEnemy(target, p.damage, false);
        this.projectiles.splice(i, 1);
      } else {
        p.x += (dx / dist) * p.speed * dt;
        p.y += (dy / dist) * p.speed * dt;
      }
    }
  }

  private damageEnemy(enemy: EnemyEntity, rawDamage: number, ignoreArmor: boolean): void {
    const mult = ignoreArmor ? 1 : 1 - enemy.armorReduction;
    const finalDmg = Math.max(1, rawDamage * mult);
    enemy.hp -= finalDmg;
    enemy.hitFlash = 1;

    if (enemy.hp <= 0) {
      const idx = this.enemies.indexOf(enemy);
      if (idx !== -1) {
        this.enemies.splice(idx, 1);
        this.kills++;
        const reward = ENEMY_SPECS[enemy.kind].inkReward;
        this.ink = Math.min(INK_CONFIG.maxInk, this.ink + reward);
        this.addFeedback(`+${reward}`, enemy.x, enemy.y - 10, '#38bdf8');
      }
    }
  }

  private removeDefender(defenderId: number): void {
    const idx = this.defenders.findIndex((d) => d.id === defenderId);
    if (idx !== -1) {
      this.defenders.splice(idx, 1);
    }
  }

  private findTargetInRange(x: number, y: number, range: number): EnemyEntity | null {
    let best: EnemyEntity | null = null;
    let maxDistTraveled = -1;
    for (const e of this.enemies) {
      if (Math.hypot(e.x - x, e.y - y) <= range && e.distanceTraveled > maxDistTraveled) {
        maxDistTraveled = e.distanceTraveled;
        best = e;
      }
    }
    return best;
  }

  private addVfx(
    kind: VfxKind,
    x: number,
    y: number,
    radius: number,
    color: number,
    duration: number,
  ): void {
    this.vfx.push({
      id: this.nextEntityId++,
      kind,
      x,
      y,
      radius,
      color,
      age: 0,
      duration,
    });
  }

  private addFeedback(text: string, x: number, y: number, color: string): void {
    this.feedbacks.push({
      id: this.nextEntityId++,
      text,
      x: Math.max(44, Math.min(this.map.worldWidth - 44, x)),
      y: Math.max(24, Math.min(this.map.worldHeight - 24, y)),
      color,
      age: 0,
      duration: 0.95,
    });
  }

  private updateVfxAndFeedbacks(dt: number): void {
    for (let i = this.vfx.length - 1; i >= 0; i--) {
      this.vfx[i].age += dt;
      if (this.vfx[i].age >= this.vfx[i].duration) {
        this.vfx.splice(i, 1);
      }
    }
    for (let i = this.feedbacks.length - 1; i >= 0; i--) {
      this.feedbacks[i].age += dt;
      this.feedbacks[i].y -= 26 * dt;
      if (this.feedbacks[i].age >= this.feedbacks[i].duration) {
        this.feedbacks.splice(i, 1);
      }
    }
  }
}
