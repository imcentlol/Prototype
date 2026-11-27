import type { Point } from '../recognition/types';

export interface StrokeInputCallbacks {
  screenToWorld: (clientX: number, clientY: number) => Point;
  onStrokeChange: (points: readonly Point[]) => void;
  onStrokeComplete: (points: Point[]) => void;
}

export class StrokeInput {
  private readonly element: HTMLElement;
  private readonly callbacks: StrokeInputCallbacks;
  private activePointerId: number | null = null;
  private points: Point[] = [];

  constructor(element: HTMLElement, callbacks: StrokeInputCallbacks) {
    this.element = element;
    this.callbacks = callbacks;

    this.element.style.touchAction = 'none';
    this.element.addEventListener('pointerdown', this.handlePointerDown);
    this.element.addEventListener('pointermove', this.handlePointerMove);
    this.element.addEventListener('pointerup', this.handlePointerUp);
    this.element.addEventListener('pointercancel', this.handlePointerCancel);
  }

  public getActivePoints(): readonly Point[] {
    return this.points;
  }

  public destroy(): void {
    this.element.removeEventListener('pointerdown', this.handlePointerDown);
    this.element.removeEventListener('pointermove', this.handlePointerMove);
    this.element.removeEventListener('pointerup', this.handlePointerUp);
    this.element.removeEventListener('pointercancel', this.handlePointerCancel);
  }

  private readonly handlePointerDown = (e: PointerEvent): void => {
    if (this.activePointerId !== null) return;
    e.preventDefault();
    this.activePointerId = e.pointerId;
    try {
      this.element.setPointerCapture(e.pointerId);
    } catch {
      // Synthetic pointer events in tests may not support capture
    }
    const pt = this.callbacks.screenToWorld(e.clientX, e.clientY);
    this.points = [pt];
    this.callbacks.onStrokeChange(this.points);
  };

  private readonly handlePointerMove = (e: PointerEvent): void => {
    if (this.activePointerId !== e.pointerId) return;
    e.preventDefault();
    const pt = this.callbacks.screenToWorld(e.clientX, e.clientY);
    const last = this.points[this.points.length - 1];
    if (!last || Math.hypot(pt.x - last.x, pt.y - last.y) >= 3) {
      this.points.push(pt);
      this.callbacks.onStrokeChange(this.points);
    }
  };

  private readonly handlePointerUp = (e: PointerEvent): void => {
    if (this.activePointerId !== e.pointerId) return;
    e.preventDefault();
    const pt = this.callbacks.screenToWorld(e.clientX, e.clientY);
    this.points.push(pt);
    const completed = [...this.points];
    this.resetPointer(e.pointerId);
    this.callbacks.onStrokeComplete(completed);
  };

  private readonly handlePointerCancel = (e: PointerEvent): void => {
    if (this.activePointerId !== e.pointerId) return;
    this.resetPointer(e.pointerId);
  };

  private resetPointer(pointerId: number): void {
    try {
      if (this.element.hasPointerCapture(pointerId)) {
        this.element.releasePointerCapture(pointerId);
      }
    } catch {
      // ignore
    }
    this.activePointerId = null;
    this.points = [];
    this.callbacks.onStrokeChange(this.points);
  }
}
