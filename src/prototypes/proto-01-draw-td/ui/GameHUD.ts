import { createSpriteDataUrl, type SpriteKey } from '../assets/ProceduralSprites';
import { DEFENDER_ORDER, DEFENDER_SPECS } from '../core/balance';
import type { HudSnapshot, MapId } from '../core/types';
import type { DefenderKind } from '../recognition/types';
import './hud.css';

const DEFENDER_ICON_KEY: Record<DefenderKind, SpriteKey> = {
  healer: 'def_healer',
  attacker: 'def_attacker',
  archer: 'def_archer',
  shielder: 'def_shielder',
  boomer: 'def_boomer',
};

export interface GameHudCallbacks {
  onExit: () => void;
  onSwitchMap: (mapId: MapId) => void;
  onTogglePause: () => void;
  onRestart: () => void;
}

export class GameHUD {
  public readonly root: HTMLElement;
  public readonly stageHost: HTMLElement;

  private readonly hpEl: HTMLElement;
  private readonly waveEl: HTMLElement;
  private readonly inkLabelEl: HTMLElement;
  private readonly inkFillEl: HTMLElement;
  private readonly pauseBtn: HTMLButtonElement;
  private readonly mapButtons: Record<MapId, HTMLButtonElement>;
  private readonly cheatItems = new Map<DefenderKind, HTMLElement>();
  private readonly overlayEl: HTMLElement;
  private readonly modalTitleEl: HTMLElement;
  private readonly modalBodyEl: HTMLElement;

  constructor(container: HTMLElement, callbacks: GameHudCallbacks) {
    container.innerHTML = `
      <div class="td-shell" data-testid="proto-01-shell">
        <header class="td-topbar">
          <div class="td-top-group">
            <button type="button" class="td-btn" id="td-back" aria-label="Back to selector">←</button>
            <span class="td-pill td-pill-hp" id="td-hp">♥ 20/20</span>
            <span class="td-pill td-pill-wave" id="td-wave">W1</span>
          </div>

          <div class="td-top-group">
            <div class="td-map-switch" role="group" aria-label="Map switcher">
              <button type="button" class="td-btn td-btn-active" id="td-map-kingdom" data-map="kingdom">Kingdom</button>
              <button type="button" class="td-btn" id="td-map-maze" data-map="maze">Maze</button>
            </div>
            <button type="button" class="td-btn" id="td-pause">⏸</button>
          </div>
        </header>

        <main class="td-stage-wrap">
          <div class="td-stage-canvas-host" id="td-stage-host"></div>

          <div class="td-overlay" id="td-overlay">
            <div class="td-modal">
              <h2 id="td-modal-title">Paused</h2>
              <p id="td-modal-body">Draw shapes directly on the battlefield to summon defenders.</p>
              <div class="td-modal-actions">
                <button type="button" class="td-btn td-btn-primary" id="td-resume">Resume</button>
                <button type="button" class="td-btn" id="td-restart">Restart</button>
              </div>
            </div>
          </div>
        </main>

        <footer class="td-bottom">
          <div class="td-ink-row">
            <span class="td-ink-label" id="td-ink-label">INK 70</span>
            <div class="td-ink-track">
              <div class="td-ink-fill" id="td-ink-fill"></div>
            </div>
          </div>
          <div class="td-cheatsheet" id="td-cheatsheet"></div>
        </footer>
      </div>
    `;

    this.root = container.querySelector('.td-shell')!;
    this.stageHost = container.querySelector('#td-stage-host')!;
    this.hpEl = container.querySelector('#td-hp')!;
    this.waveEl = container.querySelector('#td-wave')!;
    this.inkLabelEl = container.querySelector('#td-ink-label')!;
    this.inkFillEl = container.querySelector('#td-ink-fill')!;
    this.pauseBtn = container.querySelector('#td-pause')!;
    this.overlayEl = container.querySelector('#td-overlay')!;
    this.modalTitleEl = container.querySelector('#td-modal-title')!;
    this.modalBodyEl = container.querySelector('#td-modal-body')!;

    this.mapButtons = {
      kingdom: container.querySelector('#td-map-kingdom')!,
      maze: container.querySelector('#td-map-maze')!,
    };

    // Build 5-shape cheat sheet with pixel sprite icons
    const cheatContainer = container.querySelector('#td-cheatsheet')!;
    for (const kind of DEFENDER_ORDER) {
      const spec = DEFENDER_SPECS[kind];
      const item = document.createElement('div');
      item.className = 'td-cheat-item';
      item.dataset.defender = kind;
      const iconUrl = createSpriteDataUrl(DEFENDER_ICON_KEY[kind], 2);
      item.innerHTML = `
        <div class="td-cheat-top">
          <img class="td-cheat-icon" src="${iconUrl}" alt="${spec.name}" />
          <span class="td-cheat-symbol" style="color:${spec.accentHex}">${spec.symbol}</span>
        </div>
        <div class="td-cheat-meta">
          <span>${spec.name}</span>
          <span class="td-cheat-cost">${spec.cost}</span>
        </div>
      `;
      cheatContainer.appendChild(item);
      this.cheatItems.set(kind, item);
    }

    container.querySelector('#td-back')?.addEventListener('click', callbacks.onExit);
    this.mapButtons.kingdom.addEventListener('click', () => callbacks.onSwitchMap('kingdom'));
    this.mapButtons.maze.addEventListener('click', () => callbacks.onSwitchMap('maze'));
    this.pauseBtn.addEventListener('click', callbacks.onTogglePause);
    container.querySelector('#td-resume')?.addEventListener('click', callbacks.onTogglePause);
    container.querySelector('#td-restart')?.addEventListener('click', callbacks.onRestart);
  }

  public update(hud: HudSnapshot): void {
    this.hpEl.textContent = `♥ ${hud.baseHp}/${hud.maxBaseHp}`;
    this.waveEl.textContent =
      hud.waveState === 'intermission'
        ? `W${hud.wave + 1} in ${Math.ceil(hud.intermissionTimer)}s`
        : `W${hud.wave} • ${hud.kills}☠`;

    const inkInt = Math.floor(hud.ink);
    this.inkLabelEl.textContent = `INK ${inkInt}`;
    this.inkFillEl.style.width = `${Math.max(0, Math.min(100, (hud.ink / hud.maxInk) * 100))}%`;

    this.mapButtons.kingdom.classList.toggle('td-btn-active', hud.mapId === 'kingdom');
    this.mapButtons.maze.classList.toggle('td-btn-active', hud.mapId === 'maze');
    this.pauseBtn.textContent = hud.paused ? '▶' : '⏸';

    for (const kind of DEFENDER_ORDER) {
      const el = this.cheatItems.get(kind);
      if (el) {
        el.classList.toggle('is-unaffordable', hud.ink < DEFENDER_SPECS[kind].cost);
      }
    }

    const resumeBtn = this.overlayEl.querySelector<HTMLButtonElement>('#td-resume');
    if (hud.waveState === 'gameover') {
      this.overlayEl.classList.add('is-visible');
      this.modalTitleEl.textContent = 'Gate Breached!';
      this.modalBodyEl.textContent = `Reached Wave ${hud.wave} • Banished ${hud.kills} horrors.`;
      if (resumeBtn) resumeBtn.style.display = 'none';
    } else if (hud.paused) {
      this.overlayEl.classList.add('is-visible');
      this.modalTitleEl.textContent = 'Paused';
      this.modalBodyEl.textContent = `Wave ${hud.wave} • Draw O, Z, ^, U, or △ on any open tile.`;
      if (resumeBtn) resumeBtn.style.display = '';
    } else {
      this.overlayEl.classList.remove('is-visible');
    }
  }
}
