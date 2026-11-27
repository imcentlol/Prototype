import { buildRawTemplates } from './templates';
import type { Point, RecognitionResult, RecognizerOptions, ShapeTemplate } from './types';

const NUM_POINTS = 64;
const SQUARE_SIZE = 250;
const HALF_DIAGONAL = 0.5 * Math.sqrt(SQUARE_SIZE * SQUARE_SIZE * 2);
// Orientation-preserving ±25° window so U (Shielder) and ^ (Archer) never collide
const ANGLE_RANGE_RAD = (25 * Math.PI) / 180;
const ANGLE_PRECISION_RAD = (2 * Math.PI) / 180;
const PHI = 0.5 * (-1 + Math.sqrt(5));

interface NormalizedTemplate {
  name: string;
  kind: ShapeTemplate['kind'];
  points: Point[];
}

export function distance(a: Point, b: Point): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

export function pathLength(points: Point[]): number {
  let len = 0;
  for (let i = 1; i < points.length; i++) {
    len += distance(points[i - 1], points[i]);
  }
  return len;
}

export function centroid(points: Point[]): Point {
  if (points.length === 0) return { x: 0, y: 0 };
  let x = 0;
  let y = 0;
  for (const p of points) {
    x += p.x;
    y += p.y;
  }
  return { x: x / points.length, y: y / points.length };
}

export function boundingBox(points: Point[]): {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  width: number;
  height: number;
} {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  return {
    minX,
    maxX,
    minY,
    maxY,
    width: Math.max(0, maxX - minX),
    height: Math.max(0, maxY - minY),
  };
}

export function resample(rawPoints: Point[], n: number): Point[] {
  if (rawPoints.length === 0) return [];
  const totalLen = pathLength(rawPoints);
  if (totalLen === 0) {
    return Array.from({ length: n }, () => ({ ...rawPoints[0] }));
  }

  const interval = totalLen / (n - 1);
  const src = rawPoints.map((p) => ({ x: p.x, y: p.y }));
  const newPoints: Point[] = [{ ...src[0] }];
  let accumulated = 0;

  for (let i = 1; i < src.length; i++) {
    const d = distance(src[i - 1], src[i]);
    if (accumulated + d >= interval) {
      const t = (interval - accumulated) / d;
      const q: Point = {
        x: src[i - 1].x + t * (src[i].x - src[i - 1].x),
        y: src[i - 1].y + t * (src[i].y - src[i - 1].y),
      };
      newPoints.push(q);
      src.splice(i, 0, q);
      accumulated = 0;
    } else {
      accumulated += d;
    }
  }

  // Handle floating-point rounding on final point
  while (newPoints.length < n) {
    newPoints.push({ ...src[src.length - 1] });
  }
  return newPoints.slice(0, n);
}

function scaleUniform(points: Point[], size: number): Point[] {
  const box = boundingBox(points);
  const maxDim = Math.max(box.width, box.height, 1e-6);
  const scale = size / maxDim;
  return points.map((p) => ({
    x: p.x * scale,
    y: p.y * scale,
  }));
}

function translateToOrigin(points: Point[]): Point[] {
  const c = centroid(points);
  return points.map((p) => ({
    x: p.x - c.x,
    y: p.y - c.y,
  }));
}

function rotateBy(points: Point[], radians: number): Point[] {
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  return points.map((p) => ({
    x: p.x * cos - p.y * sin,
    y: p.x * sin + p.y * cos,
  }));
}

function pathDistance(a: Point[], b: Point[]): number {
  let sum = 0;
  const len = Math.min(a.length, b.length);
  for (let i = 0; i < len; i++) {
    sum += distance(a[i], b[i]);
  }
  return sum / len;
}

function distanceAtAngle(points: Point[], template: Point[], radians: number): number {
  const rotated = rotateBy(points, radians);
  return pathDistance(rotated, template);
}

function distanceAtBestAngle(
  points: Point[],
  template: Point[],
  fromAngle: number,
  toAngle: number,
  threshold: number,
): number {
  let a = fromAngle;
  let b = toAngle;
  let x1 = PHI * a + (1 - PHI) * b;
  let f1 = distanceAtAngle(points, template, x1);
  let x2 = (1 - PHI) * a + PHI * b;
  let f2 = distanceAtAngle(points, template, x2);

  while (Math.abs(b - a) > threshold) {
    if (f1 < f2) {
      b = x2;
      x2 = x1;
      f2 = f1;
      x1 = PHI * a + (1 - PHI) * b;
      f1 = distanceAtAngle(points, template, x1);
    } else {
      a = x1;
      x1 = x2;
      f1 = f2;
      x2 = (1 - PHI) * a + PHI * b;
      f2 = distanceAtAngle(points, template, x2);
    }
  }
  return Math.min(f1, f2);
}

function normalizePoints(points: Point[]): Point[] {
  const resampled = resample(points, NUM_POINTS);
  const scaled = scaleUniform(resampled, SQUARE_SIZE);
  return translateToOrigin(scaled);
}

export class DollarOneRecognizer {
  private readonly confidenceThreshold: number;
  private readonly minPathLength: number;
  private readonly minBoundingDiagonal: number;
  private readonly templates: NormalizedTemplate[];

  constructor(options: RecognizerOptions = {}) {
    this.confidenceThreshold = options.confidenceThreshold ?? 0.72;
    this.minPathLength = options.minPathLength ?? 38;
    this.minBoundingDiagonal = options.minBoundingDiagonal ?? 26;
    this.templates = buildRawTemplates().map((tpl) => ({
      name: tpl.name,
      kind: tpl.kind,
      points: normalizePoints(tpl.points),
    }));
  }

  public recognize(rawPoints: Point[]): RecognitionResult {
    const center = centroid(rawPoints);

    if (rawPoints.length < 5) {
      return { matched: false, kind: null, score: 0, centroid: center, reason: 'too_short' };
    }

    const len = pathLength(rawPoints);
    if (len < this.minPathLength) {
      return { matched: false, kind: null, score: 0, centroid: center, reason: 'too_short' };
    }

    const box = boundingBox(rawPoints);
    const diag = Math.hypot(box.width, box.height);
    if (diag < this.minBoundingDiagonal) {
      return { matched: false, kind: null, score: 0, centroid: center, reason: 'too_small' };
    }

    // Reject nearly 1D straight lines
    const maxDim = Math.max(box.width, box.height);
    const minDim = Math.min(box.width, box.height);
    if (maxDim > 0 && minDim / maxDim < 0.14) {
      return { matched: false, kind: null, score: 0, centroid: center, reason: 'straight_line' };
    }

    const candidate = normalizePoints(rawPoints);

    let bestDistance = Infinity;
    let bestTemplate: NormalizedTemplate | null = null;

    for (const tpl of this.templates) {
      const d = distanceAtBestAngle(
        candidate,
        tpl.points,
        -ANGLE_RANGE_RAD,
        ANGLE_RANGE_RAD,
        ANGLE_PRECISION_RAD,
      );
      if (d < bestDistance) {
        bestDistance = d;
        bestTemplate = tpl;
      }
    }

    const score = Math.max(0, 1 - bestDistance / HALF_DIAGONAL);

    if (!bestTemplate || score < this.confidenceThreshold) {
      return {
        matched: false,
        kind: null,
        score,
        centroid: center,
        reason: 'low_confidence',
      };
    }

    return {
      matched: true,
      kind: bestTemplate.kind,
      score,
      centroid: center,
    };
  }
}
