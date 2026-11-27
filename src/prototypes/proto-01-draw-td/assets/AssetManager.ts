import { Assets, Texture } from 'pixi.js';
import {
  ALL_SPRITE_KEYS,
  createProceduralTexture,
  type SpriteKey,
} from './ProceduralSprites';

const LOCAL_ASSET_BASE = '/assets/proto-01';

export class AssetManager {
  private readonly textures = new Map<SpriteKey, Texture>();
  private loaded = false;

  public async loadAll(): Promise<void> {
    if (this.loaded) return;

    await Promise.all(
      ALL_SPRITE_KEYS.map(async (key) => {
        const localUrl = `${LOCAL_ASSET_BASE}/${key}.png`;
        try {
          const tex = await Assets.load<Texture>({
            src: localUrl,
            data: { scaleMode: 'nearest' },
          });
          if (tex && tex.source) {
            tex.source.scaleMode = 'nearest';
            this.textures.set(key, tex);
            return;
          }
        } catch {
          // Graceful automatic fallback to deterministic procedural pixel-art
        }
        this.textures.set(key, createProceduralTexture(key, 3));
      }),
    );

    this.loaded = true;
  }

  public get(key: SpriteKey): Texture {
    const tex = this.textures.get(key);
    if (!tex) {
      const fallback = createProceduralTexture(key, 3);
      this.textures.set(key, fallback);
      return fallback;
    }
    return tex;
  }

  public destroy(): void {
    this.textures.clear();
    this.loaded = false;
  }
}
