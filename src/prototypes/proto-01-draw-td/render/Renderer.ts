import type { GhostHintState, MapDefinition, RenderSnapshot } from '../core/types';
import type { Point } from '../recognition/types';

export interface Renderer {
  init(container: HTMLElement, logicalWidth: number, logicalHeight: number): Promise<void>;
  getCanvas(): HTMLCanvasElement | null;
  getBackendInfo(): string;
  loadMap(map: MapDefinition): void;
  renderFrame(
    snapshot: RenderSnapshot,
    activeStroke: readonly Point[],
    ghostHint: GhostHintState | null,
  ): void;
  screenToWorld(clientX: number, clientY: number): Point;
  destroy(): void;
}
