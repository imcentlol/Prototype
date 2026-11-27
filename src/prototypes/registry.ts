import type { PrototypeMeta } from './types';

export const PROTOTYPE_REGISTRY: PrototypeMeta[] = [
  {
    id: 'proto-01-draw-td',
    title: 'Draw-to-Summon TD',
    subtitle: 'Prototype 01 • Fast-Paced Gesture Tower Defense',
    description:
      'Draw O, Z, ^, U, or △ directly on the battlefield to summon 5 defenders against rapid horror waves across Kingdom and Maze maps.',
    tags: ['WebGL 2', 'PixiJS v8', '$1 Recognizer', 'Mobile-First'],
    accentColor: '#38bdf8',
    status: 'playable',
    load: () => import('./proto-01-draw-td/index'),
  },
];

export function findPrototypeById(id: string): PrototypeMeta | undefined {
  return PROTOTYPE_REGISTRY.find((p) => p.id === id);
}
