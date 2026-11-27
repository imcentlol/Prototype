export interface PrototypeMeta {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  tags: string[];
  accentColor: string;
  status: 'playable' | 'wip';
  load: () => Promise<{ createPrototype: () => PrototypeInstance }>;
}

export interface PrototypeInstance {
  mount(container: HTMLElement, onExit: () => void): Promise<void>;
  unmount(): void;
}
