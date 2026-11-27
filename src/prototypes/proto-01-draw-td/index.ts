import type { PrototypeInstance } from '../types';
import { AssetManager } from './assets/AssetManager';
import { GameEngine } from './core/GameEngine';
import { StrokeInput } from './input/StrokeInput';
import { WORLD_HEIGHT, WORLD_WIDTH } from './maps/MapData';
import { DollarOneRecognizer, centroid } from './recognition/DollarOneRecognizer';
import { PixiWebGL2Renderer } from './render/PixiWebGL2Renderer';
import type { Renderer } from './render/Renderer';
import { GameHUD } from './ui/GameHUD';

class DrawTdPrototype implements PrototypeInstance {
  private assets: AssetManager | null = null;
  private renderer: Renderer | null = null;
  private engine: GameEngine | null = null;
  private input: StrokeInput | null = null;
  private hud: GameHUD | null = null;
  private rafId: number | null = null;
  private lastTimestamp = 0;

  public async mount(container: HTMLElement, onExit: () => void): Promise<void> {
    const assets = new AssetManager();
    await assets.loadAll();
    this.assets = assets;

    const engine = new GameEngine('kingdom');
    this.engine = engine;

    const recognizer = new DollarOneRecognizer({
      confidenceThreshold: 0.72,
      minPathLength: 36,
      minBoundingDiagonal: 24,
    });

    const hud = new GameHUD(container, {
      onExit,
      onSwitchMap: (mapId) => {
        const nextMap = engine.switchMap(mapId);
        this.renderer?.loadMap(nextMap);
      },
      onTogglePause: () => {
        engine.togglePause();
      },
      onRestart: () => {
        engine.reset();
      },
    });
    this.hud = hud;

    const renderer: Renderer = new PixiWebGL2Renderer(assets);
    await renderer.init(hud.stageHost, WORLD_WIDTH, WORLD_HEIGHT);
    renderer.loadMap(engine.getMap());
    this.renderer = renderer;

    const canvas = renderer.getCanvas();
    if (canvas) {
      this.input = new StrokeInput(canvas, {
        screenToWorld: (cx, cy) => renderer.screenToWorld(cx, cy),
        onStrokeChange: (pts) => {
          if (pts.length > 0) {
            engine.updateSnapPreview(centroid([...pts]));
          } else {
            engine.updateSnapPreview(null);
          }
        },
        onStrokeComplete: (pts) => {
          engine.updateSnapPreview(null);
          const result = recognizer.recognize(pts);
          if (result.matched && result.kind) {
            engine.trySummon(result.kind, result.centroid);
          } else {
            engine.reportInvalidStroke(result.reason ?? 'low_confidence', result.centroid);
          }
        },
      });
    }

    this.lastTimestamp = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  public unmount(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.input?.destroy();
    this.input = null;
    this.renderer?.destroy();
    this.renderer = null;
    this.assets?.destroy();
    this.assets = null;
    this.engine = null;
    this.hud = null;
  }

  private readonly loop = (now: number): void => {
    const dt = (now - this.lastTimestamp) / 1000;
    this.lastTimestamp = now;

    if (this.engine && this.renderer && this.hud) {
      this.engine.step(dt);
      this.renderer.renderFrame(
        this.engine.getRenderSnapshot(),
        this.input?.getActivePoints() ?? [],
        this.engine.getGhostHint(),
      );
      this.hud.update(this.engine.getHudSnapshot());
    }

    this.rafId = requestAnimationFrame(this.loop);
  };
}

export function createPrototype(): PrototypeInstance {
  return new DrawTdPrototype();
}
