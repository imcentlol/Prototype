import { describe, expect, it } from 'vitest';
import { DollarOneRecognizer } from '../DollarOneRecognizer';
import type { Point } from '../types';

function polyline(vertices: Point[], stepsPerSegment = 10): Point[] {
  const pts: Point[] = [];
  for (let i = 0; i < vertices.length - 1; i++) {
    const a = vertices[i];
    const b = vertices[i + 1];
    for (let s = 0; s < stepsPerSegment; s++) {
      const t = s / stepsPerSegment;
      pts.push({
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
      });
    }
  }
  pts.push({ ...vertices[vertices.length - 1] });
  return pts;
}

function addDeterministicJitter(points: Point[], amplitude: number, seed = 13): Point[] {
  let s = seed;
  const rand = (): number => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296 - 0.5;
  };
  return points.map((p) => ({
    x: p.x + rand() * 2 * amplitude,
    y: p.y + rand() * 2 * amplitude,
  }));
}

function transformStroke(
  points: Point[],
  dx: number,
  dy: number,
  scaleX: number,
  scaleY: number,
  angleDeg = 0,
): Point[] {
  const rad = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return points.map((p) => {
    const sx = p.x * scaleX;
    const sy = p.y * scaleY;
    return {
      x: sx * cos - sy * sin + dx,
      y: sx * sin + sy * cos + dy,
    };
  });
}

describe('DollarOneRecognizer', () => {
  const recognizer = new DollarOneRecognizer();

  it('recognizes O (Circle) as healer in both clockwise and counter-clockwise directions', () => {
    const cw: Point[] = [];
    const ccw: Point[] = [];
    for (let i = 0; i <= 30; i++) {
      const a = -Math.PI / 2 + (i / 30) * Math.PI * 2;
      cw.push({ x: 200 + Math.cos(a) * 45, y: 240 + Math.sin(a) * 42 });
      const b = -Math.PI / 2 - (i / 30) * Math.PI * 2;
      ccw.push({ x: 180 + Math.cos(b) * 50, y: 310 + Math.sin(b) * 46 });
    }

    const r1 = recognizer.recognize(addDeterministicJitter(cw, 3.5, 1));
    const r2 = recognizer.recognize(addDeterministicJitter(ccw, 3.5, 2));

    expect(r1.matched).toBe(true);
    expect(r1.kind).toBe('healer');
    expect(r1.score).toBeGreaterThan(0.75);

    expect(r2.matched).toBe(true);
    expect(r2.kind).toBe('healer');
    expect(r2.score).toBeGreaterThan(0.75);
  });

  it('recognizes Z (Zigzag) as attacker even with hand-drawn tilt and jitter', () => {
    const rawZ = polyline([
      { x: -40, y: -42 },
      { x: 44, y: -38 },
      { x: -42, y: 40 },
      { x: 46, y: 44 },
    ]);
    const handDrawn = addDeterministicJitter(transformStroke(rawZ, 160, 280, 1.1, 0.95, 10), 4, 7);

    const res = recognizer.recognize(handDrawn);
    expect(res.matched).toBe(true);
    expect(res.kind).toBe('attacker');
    expect(res.score).toBeGreaterThan(0.75);
  });

  it('recognizes ^ (Caret) as archer in both left-to-right and right-to-left strokes', () => {
    const caretLR = polyline([
      { x: 100, y: 220 },
      { x: 145, y: 135 },
      { x: 192, y: 218 },
    ]);
    const caretRL = [...caretLR].reverse();

    const r1 = recognizer.recognize(addDeterministicJitter(caretLR, 3.5, 11));
    const r2 = recognizer.recognize(addDeterministicJitter(caretRL, 3.5, 12));

    expect(r1.matched).toBe(true);
    expect(r1.kind).toBe('archer');
    expect(r2.matched).toBe(true);
    expect(r2.kind).toBe('archer');
  });

  it('recognizes U (U-Shape) as shielder and never confuses it with ^ (Caret)', () => {
    const uStroke: Point[] = [];
    for (let i = 0; i <= 8; i++) uStroke.push({ x: 110, y: 150 + i * 9 });
    for (let i = 1; i <= 12; i++) {
      const t = Math.PI - (i / 12) * Math.PI;
      uStroke.push({ x: 145 + Math.cos(t) * 35, y: 222 + Math.sin(t) * 28 });
    }
    for (let i = 1; i <= 8; i++) uStroke.push({ x: 180, y: 222 - i * 9 });

    const r1 = recognizer.recognize(addDeterministicJitter(uStroke, 3, 21));
    const r2 = recognizer.recognize(addDeterministicJitter([...uStroke].reverse(), 3, 22));

    expect(r1.matched).toBe(true);
    expect(r1.kind).toBe('shielder');
    expect(r2.matched).toBe(true);
    expect(r2.kind).toBe('shielder');
  });

  it('recognizes △ (Triangle) as boomer from top or bottom-left start', () => {
    const triTop = polyline([
      { x: 210, y: 140 },
      { x: 265, y: 245 },
      { x: 155, y: 242 },
      { x: 208, y: 144 },
    ]);
    const triBottomLeft = polyline([
      { x: 155, y: 245 },
      { x: 210, y: 140 },
      { x: 265, y: 245 },
      { x: 158, y: 244 },
    ]);

    const r1 = recognizer.recognize(addDeterministicJitter(triTop, 3.5, 31));
    const r2 = recognizer.recognize(addDeterministicJitter(triBottomLeft, 3.5, 32));

    expect(r1.matched).toBe(true);
    expect(r1.kind).toBe('boomer');
    expect(r2.matched).toBe(true);
    expect(r2.kind).toBe('boomer');
  });

  it('rejects accidental taps, straight lines, and chaotic random scribbles', () => {
    // Accidental tap
    const tap: Point[] = [
      { x: 100, y: 100 },
      { x: 102, y: 101 },
      { x: 103, y: 102 },
    ];
    expect(recognizer.recognize(tap).matched).toBe(false);

    // Straight horizontal line
    const line = polyline([
      { x: 50, y: 200 },
      { x: 260, y: 203 },
    ]);
    const lineRes = recognizer.recognize(line);
    expect(lineRes.matched).toBe(false);
    expect(lineRes.reason).toBe('straight_line');

    // Chaotic back-and-forth scribble
    const scribble = polyline(
      [
        { x: 80, y: 120 },
        { x: 220, y: 130 },
        { x: 90, y: 155 },
        { x: 230, y: 170 },
        { x: 85, y: 195 },
        { x: 225, y: 210 },
        { x: 100, y: 240 },
        { x: 210, y: 140 },
      ],
      6,
    );
    const scribbleRes = recognizer.recognize(scribble);
    expect(scribbleRes.matched).toBe(false);
  });
});
