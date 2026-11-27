import { PROTOTYPE_REGISTRY, findPrototypeById } from '../prototypes/registry';
import type { PrototypeInstance, PrototypeMeta } from '../prototypes/types';
import './styles.css';

export class PrototypeSelector {
  private readonly root: HTMLElement;
  private activeInstance: PrototypeInstance | null = null;
  private isLoading = false;

  constructor(root: HTMLElement) {
    this.root = root;
    window.addEventListener('hashchange', this.handleHashChange);
  }

  public async start(): Promise<void> {
    const hashId = window.location.hash.replace(/^#\/?/, '').trim();
    const matched = hashId ? findPrototypeById(hashId) : undefined;
    if (matched) {
      await this.launchPrototype(matched);
    } else {
      this.renderSelector();
    }
  }

  private readonly handleHashChange = (): void => {
    const hashId = window.location.hash.replace(/^#\/?/, '').trim();
    if (!hashId) {
      this.exitActivePrototype();
      this.renderSelector();
      return;
    }
    const matched = findPrototypeById(hashId);
    if (matched) {
      void this.launchPrototype(matched);
    }
  };

  private exitActivePrototype(): void {
    if (this.activeInstance) {
      this.activeInstance.unmount();
      this.activeInstance = null;
    }
  }

  private async launchPrototype(meta: PrototypeMeta): Promise<void> {
    if (this.isLoading) return;
    this.isLoading = true;
    this.exitActivePrototype();

    if (window.location.hash !== `#${meta.id}`) {
      window.history.replaceState(null, '', `#${meta.id}`);
    }

    this.root.innerHTML = `
      <div class="launcher-shell" style="justify-content:center;align-items:center;">
        <div style="text-align:center;color:#94a3b8;font-size:14px;">
          Loading <strong style="color:#f1f5f9;">${meta.title}</strong>...
        </div>
      </div>
    `;

    try {
      const mod = await meta.load();
      const instance = mod.createPrototype();
      this.activeInstance = instance;
      this.root.innerHTML = '';
      await instance.mount(this.root, () => {
        this.exitActivePrototype();
        window.history.replaceState(null, '', '#');
        this.renderSelector();
      });
    } catch (err) {
      console.error('Failed to mount prototype:', err);
      this.root.innerHTML = `
        <div class="launcher-shell" style="justify-content:center;align-items:center;">
          <div style="max-width:360px;text-align:center;">
            <h2 style="margin:0 0 8px;">Failed to load prototype</h2>
            <p style="color:#94a3b8;font-size:13px;">${String(err)}</p>
            <button id="retry-home" class="proto-cta" style="border:none;width:100%;cursor:pointer;">Back to Selector</button>
          </div>
        </div>
      `;
      this.root.querySelector('#retry-home')?.addEventListener('click', () => {
        window.history.replaceState(null, '', '#');
        this.renderSelector();
      });
    } finally {
      this.isLoading = false;
    }
  }

  private renderSelector(): void {
    this.root.innerHTML = `
      <div class="launcher-shell" data-testid="prototype-selector">
        <div class="launcher-inner">
          <header class="launcher-header">
            <span class="launcher-kicker">2D WebGL Prototype Lab</span>
            <h1 class="launcher-title">Prototype Selector</h1>
            <p class="launcher-subtitle">
              Modular mobile-first 2D prototypes. Each prototype runs in its own isolated folder under
              <code>src/prototypes/</code>.
            </p>
          </header>

          <section class="proto-grid" id="proto-grid"></section>

          <footer class="launcher-footer">
            Optimized for mobile portrait &amp; desktop landscape • WebGL 2 Backend
          </footer>
        </div>
      </div>
    `;

    const grid = this.root.querySelector('#proto-grid');
    if (!grid) return;

    for (const proto of PROTOTYPE_REGISTRY) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'proto-card';
      card.dataset.prototypeId = proto.id;
      card.innerHTML = `
        <div class="proto-card-top">
          <span class="proto-badge">● ${proto.status}</span>
          <span class="proto-id">${proto.id}</span>
        </div>
        <h2 class="proto-card-title">${proto.title}</h2>
        <p class="proto-card-subtitle">${proto.subtitle}</p>
        <p class="proto-card-desc">${proto.description}</p>
        <div class="proto-tags">
          ${proto.tags.map((t) => `<span class="proto-tag">${t}</span>`).join('')}
        </div>
        <div class="proto-cta">Play Prototype →</div>
      `;
      card.addEventListener('click', () => {
        void this.launchPrototype(proto);
      });
      grid.appendChild(card);
    }
  }
}
