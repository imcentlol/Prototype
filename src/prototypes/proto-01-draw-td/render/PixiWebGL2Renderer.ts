import { Application, Container, Graphics, Sprite, Text, TextStyle } from 'pixi.js';
import type { AssetManager } from '../assets/AssetManager';
import type { SpriteKey } from '../assets/ProceduralSprites';
import type { DefenderEntity, EnemyEntity, GhostHintState, MapDefinition, RenderSnapshot } from '../core/types';
import { tileToWorldCenter } from '../maps/MapData';
import type { Point } from '../recognition/types';
import type { Renderer } from './Renderer';

const DEFENDER_SPRITES: Record<DefenderEntity['kind'], SpriteKey> = {
  healer: 'def_healer',
  attacker: 'def_attacker',
  archer: 'def_archer',
  shielder: 'def_shielder',
  boomer: 'def_boomer',
};

const ENEMY_SPRITES: Record<EnemyEntity['kind'], SpriteKey> = {
  skitterer: 'enemy_skitterer',
  vanguard: 'enemy_vanguard',
  mimic: 'enemy_mimic',
  whisperer: 'enemy_whisperer',
};

export class PixiWebGL2Renderer implements Renderer {
  private readonly assets: AssetManager;
  private app: Application | null = null;
  private container: HTMLElement | null = null;
  private resizeObserver: ResizeObserver | null = null;

  private logicalWidth = 432;
  private logicalHeight = 720;
  private currentMap: MapDefinition | null = null;
  private backendInfo = 'initializing';

  private worldRoot = new Container();
  private tileLayer = new Container();
  private auraLayer = new Graphics();
  private entityLayer = new Container();
  private hpBarLayer = new Graphics();
  private projectileLayer = new Container();
  private vfxLayer = new Graphics();
  private ghostLayer = new Container();
  private ghostGraphics = new Graphics();
  private ghostText: Text | null = null;
  private inkLayer = new Graphics();
  private feedbackLayer = new Container();

  private readonly defenderSprites = new Map<number, Sprite>();
  private readonly enemySprites = new Map<number, Sprite>();
  private readonly projectileSprites = new Map<number, Sprite>();
  private readonly feedbackTexts = new Map<number, Text>();

  constructor(assets: AssetManager) {
    this.assets = assets;
  }

  public async init(
    container: HTMLElement,
    logicalWidth: number,
    logicalHeight: number,
  ): Promise<void> {
    this.container = container;
    this.logicalWidth = logicalWidth;
    this.logicalHeight = logicalHeight;

    const app = new Application();
    await app.init({
      width: logicalWidth,
      height: logicalHeight,
      backgroundColor: 0x0b101b,
      antialias: false,
      roundPixels: true,
      autoDensity: true,
      resolution: Math.min(window.devicePixelRatio || 1, 3),
      preference: 'webgl',
      webgl: {
        preferWebGLVersion: 2,
      },
      powerPreference: 'high-performance',
    });

    this.app = app;

    // Verify WebGL context version for diagnostics
    const gl = app.canvas.getContext('webgl2') ?? app.canvas.getContext('webgl');
    if (typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext) {
      this.backendInfo = 'WebGL 2 (PixiJS v8)';
    } else {
      this.backendInfo = `WebGL (PixiJS v8: ${app.renderer.name})`;
    }

    app.canvas.style.display = 'block';
    app.canvas.style.touchAction = 'none';
    app.canvas.style.userSelect = 'none';
    app.canvas.dataset.backend = this.backendInfo;
    container.innerHTML = '';
    container.appendChild(app.canvas);

    this.entityLayer.sortableChildren = true;

    this.ghostText = new Text({
      text: 'Draw ^ to summon an Archer',
      style: new TextStyle({
        fontFamily: 'Inter, system-ui, sans-serif',
        fontSize: 13,
        fontWeight: '700',
        fill: '#fef08a',
        stroke: { color: '#0f172a', width: 3 },
      }),
    });
    this.ghostText.anchor.set(0.5);
    this.ghostLayer.addChild(this.ghostGraphics, this.ghostText);

    this.worldRoot.addChild(
      this.tileLayer,
      this.auraLayer,
      this.entityLayer,
      this.hpBarLayer,
      this.projectileLayer,
      this.vfxLayer,
      this.ghostLayer,
      this.inkLayer,
      this.feedbackLayer,
    );
    app.stage.addChild(this.worldRoot);

    this.fitToContainer();
    this.resizeObserver = new ResizeObserver(() => this.fitToContainer());
    this.resizeObserver.observe(container);
  }

  public getCanvas(): HTMLCanvasElement | null {
    return this.app?.canvas ?? null;
  }

  public getBackendInfo(): string {
    return this.backendInfo;
  }

  public loadMap(map: MapDefinition): void {
    this.currentMap = map;
    this.tileLayer.removeChildren();

    const isMaze = map.id === 'maze';

    for (let r = 0; r < map.rows; r++) {
      for (let c = 0; c < map.cols; c++) {
        const tile = map.tiles[r][c];
        let key: SpriteKey = isMaze ? 'tile_maze_floor' : 'tile_grass';
        if (tile === 'road') key = 'tile_road';
        else if (tile === 'wall') key = 'tile_wall';
        else if (tile === 'spawn') key = 'tile_spawn';
        else if (tile === 'base') key = 'tile_base';
        else if (tile === 'decor') key = 'tile_decor';

        const sprite = new Sprite(this.assets.get(key));
        sprite.x = c * map.tileSize;
        sprite.y = r * map.tileSize;
        sprite.width = map.tileSize;
        sprite.height = map.tileSize;
        this.tileLayer.addChild(sprite);
      }
    }

    // Subtle buildable tile border guide so players can spot valid slots instantly
    const gridOverlay = new Graphics();
    for (let r = 0; r < map.rows; r++) {
      for (let c = 0; c < map.cols; c++) {
        if (map.tiles[r][c] === 'buildable') {
          gridOverlay
            .rect(c * map.tileSize + 2, r * map.tileSize + 2, map.tileSize - 4, map.tileSize - 4)
            .stroke({ color: 0xffffff, alpha: 0.06, width: 1 });
        }
      }
    }
    this.tileLayer.addChild(gridOverlay);

    // Clear pooled entity sprites on map switch
    this.clearDynamicLayers();
  }

  public screenToWorld(clientX: number, clientY: number): Point {
    const canvas = this.app?.canvas;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return { x: 0, y: 0 };
    const nx = (clientX - rect.left) / rect.width;
    const ny = (clientY - rect.top) / rect.height;
    return {
      x: nx * this.logicalWidth,
      y: ny * this.logicalHeight,
    };
  }

  public renderFrame(
    snapshot: RenderSnapshot,
    activeStroke: readonly Point[],
    ghostHint: GhostHintState | null,
  ): void {
    if (!this.app) return;

    this.renderAurasAndSnap(snapshot);
    this.renderDefenders(snapshot);
    this.renderEnemies(snapshot);
    this.renderProjectiles(snapshot);
    this.renderHealthBars(snapshot);
    this.renderVfx(snapshot);
    this.renderGhostHint(ghostHint);
    this.renderInkTrail(activeStroke);
    this.renderFeedbacks(snapshot);
  }

  public destroy(): void {
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.clearDynamicLayers();
    if (this.app) {
      this.app.destroy(true, { children: true });
      this.app = null;
    }
  }

  private fitToContainer(): void {
    if (!this.app || !this.container) return;
    const rect = this.container.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const scale = Math.min(rect.width / this.logicalWidth, rect.height / this.logicalHeight);
    const displayW = Math.floor(this.logicalWidth * scale);
    const displayH = Math.floor(this.logicalHeight * scale);

    this.app.canvas.style.width = `${displayW}px`;
    this.app.canvas.style.height = `${displayH}px`;
  }

  private clearDynamicLayers(): void {
    for (const s of this.defenderSprites.values()) s.destroy();
    this.defenderSprites.clear();
    for (const s of this.enemySprites.values()) s.destroy();
    this.enemySprites.clear();
    for (const s of this.projectileSprites.values()) s.destroy();
    this.projectileSprites.clear();
    for (const t of this.feedbackTexts.values()) t.destroy();
    this.feedbackTexts.clear();
    this.entityLayer.removeChildren();
    this.projectileLayer.removeChildren();
    this.feedbackLayer.removeChildren();
  }

  private renderAurasAndSnap(snapshot: RenderSnapshot): void {
    this.auraLayer.clear();

    // Snap preview highlight under finger/cursor while drawing
    if (snapshot.snapPreviewTile && this.currentMap) {
      const ts = this.currentMap.tileSize;
      const x = snapshot.snapPreviewTile.col * ts;
      const y = snapshot.snapPreviewTile.row * ts;
      const color = snapshot.snapPreviewValid ? 0x38bdf8 : 0xef4444;
      this.auraLayer
        .roundRect(x + 3, y + 3, ts - 6, ts - 6, 6)
        .fill({ color, alpha: 0.2 })
        .stroke({ color, alpha: 0.85, width: 2 });
    }

    // Whisperer dread auras
    for (const e of snapshot.enemies) {
      if (e.dreadRadius > 0) {
        const pulse = 0.12 + 0.05 * Math.sin(snapshot.time * 5);
        this.auraLayer
          .circle(e.x, e.y, e.dreadRadius)
          .fill({ color: 0xa855f7, alpha: pulse })
          .stroke({ color: 0xc084fc, alpha: 0.35, width: 1.5 });
      }
    }

    // Armed Self-Boomer warning radius
    for (const d of snapshot.defenders) {
      if (d.kind === 'boomer' && d.fuseTimer > 0) {
        const ratio = 1 - d.fuseTimer / Math.max(0.01, d.fuseDuration);
        this.auraLayer
          .circle(d.x, d.y, d.range)
          .fill({ color: 0xf97316, alpha: 0.14 + ratio * 0.2 })
          .stroke({ color: 0xfb923c, alpha: 0.75, width: 2 });
      }
    }
  }

  private renderDefenders(snapshot: RenderSnapshot): void {
    const activeIds = new Set<number>();
    for (const d of snapshot.defenders) {
      activeIds.add(d.id);
      let sprite = this.defenderSprites.get(d.id);
      if (!sprite) {
        sprite = new Sprite(this.assets.get(DEFENDER_SPRITES[d.kind]));
        sprite.anchor.set(0.5);
        this.entityLayer.addChild(sprite);
        this.defenderSprites.set(d.id, sprite);
      }

      const pop = 1 + d.spawnAnim * 0.35 + d.attackFlash * 0.12;
      const fusePulse =
        d.kind === 'boomer' && d.fuseTimer > 0
          ? 1 + Math.sin(snapshot.time * 36) * 0.16
          : 1;
      const size = 40 * pop * fusePulse;
      sprite.width = size;
      sprite.height = size;
      sprite.x = d.x;
      sprite.y = d.y;
      sprite.zIndex = Math.round(d.y);

      if (d.kind === 'boomer' && d.fuseTimer > 0) {
        sprite.tint = Math.sin(snapshot.time * 32) > 0 ? 0xffedd5 : 0xf97316;
      } else if (d.slowedTimer > 0) {
        sprite.tint = 0xd8b4fe;
      } else {
        sprite.tint = 0xffffff;
      }
    }

    for (const [id, sprite] of this.defenderSprites.entries()) {
      if (!activeIds.has(id)) {
        sprite.destroy();
        this.defenderSprites.delete(id);
      }
    }
  }

  private renderEnemies(snapshot: RenderSnapshot): void {
    const activeIds = new Set<number>();
    for (const e of snapshot.enemies) {
      activeIds.add(e.id);
      let sprite = this.enemySprites.get(e.id);
      if (!sprite) {
        sprite = new Sprite(this.assets.get(ENEMY_SPRITES[e.kind]));
        sprite.anchor.set(0.5);
        this.entityLayer.addChild(sprite);
        this.enemySprites.set(e.id, sprite);
      }

      const bob = Math.sin(snapshot.time * (e.kind === 'skitterer' ? 18 : 9) + e.id) * 2;
      const baseSize = e.kind === 'vanguard' ? 42 : e.kind === 'skitterer' ? 32 : 36;
      sprite.width = baseSize;
      sprite.height = baseSize;
      sprite.x = e.x;
      sprite.y = e.y + bob;
      sprite.zIndex = Math.round(e.y) + 1;

      if (e.hitFlash > 0.2) {
        sprite.tint = 0xffb4b4;
      } else if (e.slowTimer > 0) {
        sprite.tint = 0x7dd3fc;
      } else {
        sprite.tint = 0xffffff;
      }
    }

    for (const [id, sprite] of this.enemySprites.entries()) {
      if (!activeIds.has(id)) {
        sprite.destroy();
        this.enemySprites.delete(id);
      }
    }
  }

  private renderProjectiles(snapshot: RenderSnapshot): void {
    const activeIds = new Set<number>();
    for (const p of snapshot.projectiles) {
      activeIds.add(p.id);
      let sprite = this.projectileSprites.get(p.id);
      if (!sprite) {
        sprite = new Sprite(this.assets.get('proj_arrow'));
        sprite.anchor.set(0.5);
        sprite.width = 22;
        sprite.height = 22;
        this.projectileLayer.addChild(sprite);
        this.projectileSprites.set(p.id, sprite);
      }
      sprite.x = p.x;
      sprite.y = p.y;
      sprite.rotation = p.angle;
    }

    for (const [id, sprite] of this.projectileSprites.entries()) {
      if (!activeIds.has(id)) {
        sprite.destroy();
        this.projectileSprites.delete(id);
      }
    }
  }

  private renderHealthBars(snapshot: RenderSnapshot): void {
    this.hpBarLayer.clear();

    for (const d of snapshot.defenders) {
      if (d.hp >= d.maxHp) continue;
      const w = 30;
      const h = 4;
      const x = d.x - w * 0.5;
      const y = d.y - 24;
      const ratio = Math.max(0, d.hp / d.maxHp);
      this.hpBarLayer.rect(x, y, w, h).fill({ color: 0x0f172a, alpha: 0.85 });
      this.hpBarLayer.rect(x, y, w * ratio, h).fill({ color: 0x34d399 });
    }

    for (const e of snapshot.enemies) {
      const w = e.kind === 'vanguard' ? 34 : 26;
      const h = 4;
      const x = e.x - w * 0.5;
      const y = e.y - 22;
      const ratio = Math.max(0, e.hp / e.maxHp);
      this.hpBarLayer.rect(x, y, w, h).fill({ color: 0x0f172a, alpha: 0.85 });
      this.hpBarLayer.rect(x, y, w * ratio, h).fill({ color: 0xf43f5e });
    }
  }

  private renderVfx(snapshot: RenderSnapshot): void {
    this.vfxLayer.clear();
    for (const v of snapshot.vfx) {
      const t = Math.min(1, v.age / v.duration);
      const alpha = 1 - t;
      if (v.kind === 'explosion') {
        this.vfxLayer
          .circle(v.x, v.y, v.radius * (0.35 + t * 0.7))
          .fill({ color: v.color, alpha: alpha * 0.45 })
          .stroke({ color: 0xfef08a, alpha, width: 4 * alpha });
      } else if (v.kind === 'slash') {
        this.vfxLayer
          .moveTo(v.x - 14, v.y - 10)
          .lineTo(v.x + 14, v.y + 10)
          .stroke({ color: v.color, alpha, width: 4 });
      } else {
        this.vfxLayer
          .circle(v.x, v.y, v.radius * (0.3 + t * 0.7))
          .stroke({ color: v.color, alpha, width: 3 });
      }
    }
  }

  private renderGhostHint(ghostHint: GhostHintState | null): void {
    this.ghostGraphics.clear();
    if (!ghostHint || !ghostHint.active) {
      this.ghostLayer.visible = false;
      return;
    }

    this.ghostLayer.visible = true;
    const cx = ghostHint.tileCenter.x;
    const cy = ghostHint.tileCenter.y;

    // Highlight target tile
    this.ghostGraphics
      .roundRect(cx - 22, cy - 22, 44, 44, 8)
      .fill({ color: 0xfbbf24, alpha: 0.14 })
      .stroke({ color: 0xfde68a, alpha: 0.7, width: 2 });

    // Animated '^' stroke guide
    const p0 = { x: cx - 26, y: cy + 20 };
    const p1 = { x: cx, y: cy - 24 };
    const p2 = { x: cx + 26, y: cy + 20 };

    // Faint full guide path
    this.ghostGraphics
      .moveTo(p0.x, p0.y)
      .lineTo(p1.x, p1.y)
      .lineTo(p2.x, p2.y)
      .stroke({ color: 0xfef08a, alpha: 0.35, width: 4, cap: 'round', join: 'round' });

    // Animated moving dot & partial stroke
    const prog = ghostHint.progress;
    let tipX = p0.x;
    let tipY = p0.y;
    if (prog < 0.5) {
      const u = prog * 2;
      tipX = p0.x + (p1.x - p0.x) * u;
      tipY = p0.y + (p1.y - p0.y) * u;
      this.ghostGraphics
        .moveTo(p0.x, p0.y)
        .lineTo(tipX, tipY)
        .stroke({ color: 0xfbbf24, alpha: 0.95, width: 5, cap: 'round' });
    } else {
      const u = (prog - 0.5) * 2;
      tipX = p1.x + (p2.x - p1.x) * u;
      tipY = p1.y + (p2.y - p1.y) * u;
      this.ghostGraphics
        .moveTo(p0.x, p0.y)
        .lineTo(p1.x, p1.y)
        .lineTo(tipX, tipY)
        .stroke({ color: 0xfbbf24, alpha: 0.95, width: 5, cap: 'round', join: 'round' });
    }

    this.ghostGraphics.circle(tipX, tipY, 6).fill({ color: 0xffffff, alpha: 0.95 });

    if (this.ghostText) {
      this.ghostText.text = ghostHint.label;
      this.ghostText.x = Math.max(105, Math.min(this.logicalWidth - 105, cx));
      this.ghostText.y = cy - 42;
    }
  }

  private renderInkTrail(activeStroke: readonly Point[]): void {
    this.inkLayer.clear();
    if (activeStroke.length < 2) return;

    // Outer cyan glow
    this.inkLayer.moveTo(activeStroke[0].x, activeStroke[0].y);
    for (let i = 1; i < activeStroke.length; i++) {
      this.inkLayer.lineTo(activeStroke[i].x, activeStroke[i].y);
    }
    this.inkLayer.stroke({
      color: 0x38bdf8,
      alpha: 0.35,
      width: 14,
      cap: 'round',
      join: 'round',
    });

    // Bright core ink stroke
    this.inkLayer.moveTo(activeStroke[0].x, activeStroke[0].y);
    for (let i = 1; i < activeStroke.length; i++) {
      this.inkLayer.lineTo(activeStroke[i].x, activeStroke[i].y);
    }
    this.inkLayer.stroke({
      color: 0xe0f2fe,
      alpha: 0.96,
      width: 5,
      cap: 'round',
      join: 'round',
    });

    const tail = activeStroke[activeStroke.length - 1];
    this.inkLayer.circle(tail.x, tail.y, 5).fill({ color: 0xffffff, alpha: 0.95 });
  }

  private renderFeedbacks(snapshot: RenderSnapshot): void {
    const activeIds = new Set<number>();
    for (const fb of snapshot.feedbacks) {
      activeIds.add(fb.id);
      let text = this.feedbackTexts.get(fb.id);
      if (!text) {
        text = new Text({
          text: fb.text,
          style: new TextStyle({
            fontFamily: 'Inter, system-ui, sans-serif',
            fontSize: 13,
            fontWeight: '800',
            fill: fb.color,
            stroke: { color: '#090d16', width: 3 },
          }),
        });
        text.anchor.set(0.5);
        this.feedbackLayer.addChild(text);
        this.feedbackTexts.set(fb.id, text);
      }
      text.x = fb.x;
      text.y = fb.y;
      text.alpha = Math.max(0, 1 - fb.age / fb.duration);
    }

    for (const [id, text] of this.feedbackTexts.entries()) {
      if (!activeIds.has(id)) {
        text.destroy();
        this.feedbackTexts.delete(id);
      }
    }
  }
}

export { tileToWorldCenter };
