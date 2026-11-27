import type { Point, ShapeTemplate } from './types';

function makeCircle(startAngleRad: number, clockwise: boolean, segments = 32): Point[] {
  const pts: Point[] = [];
  const dir = clockwise ? 1 : -1;
  for (let i = 0; i <= segments; i++) {
    const theta = startAngleRad + dir * (i / segments) * Math.PI * 2;
    pts.push({ x: Math.cos(theta) * 100, y: Math.sin(theta) * 100 });
  }
  return pts;
}

function makePolyline(vertices: Point[], stepsPerEdge = 12): Point[] {
  const pts: Point[] = [];
  for (let i = 0; i < vertices.length - 1; i++) {
    const a = vertices[i];
    const b = vertices[i + 1];
    for (let s = 0; s < stepsPerEdge; s++) {
      const t = s / stepsPerEdge;
      pts.push({
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
      });
    }
  }
  pts.push({ ...vertices[vertices.length - 1] });
  return pts;
}

function makeUShape(reverse = false): Point[] {
  const pts: Point[] = [];
  // Left vertical down
  for (let i = 0; i <= 10; i++) {
    pts.push({ x: -80, y: -100 + (i / 10) * 130 });
  }
  // Bottom semicircle from PI to 0 (in screen coords, +y is down)
  for (let i = 1; i <= 16; i++) {
    const theta = Math.PI - (i / 16) * Math.PI;
    pts.push({
      x: Math.cos(theta) * 80,
      y: 30 + Math.sin(theta) * 70,
    });
  }
  // Right vertical up
  for (let i = 1; i <= 10; i++) {
    pts.push({ x: 80, y: 30 - (i / 10) * 130 });
  }
  return reverse ? pts.reverse() : pts;
}

export function buildRawTemplates(): ShapeTemplate[] {
  const caretLR = makePolyline([
    { x: -90, y: 80 },
    { x: 0, y: -95 },
    { x: 90, y: 80 },
  ]);
  const caretRL = [...caretLR].reverse();

  const zigzagStandard = makePolyline([
    { x: -90, y: -90 },
    { x: 90, y: -90 },
    { x: -90, y: 90 },
    { x: 90, y: 90 },
  ]);
  const zigzagReverse = [...zigzagStandard].reverse();

  const uBlockyLR = makePolyline([
    { x: -80, y: -95 },
    { x: -80, y: 90 },
    { x: 80, y: 90 },
    { x: 80, y: -95 },
  ]);
  const uBlockyRL = [...uBlockyLR].reverse();

  const triTopCW = makePolyline([
    { x: 0, y: -100 },
    { x: 95, y: 85 },
    { x: -95, y: 85 },
    { x: 0, y: -100 },
  ]);
  const triTopCCW = [...triTopCW].reverse();

  const triBottomLeftCW = makePolyline([
    { x: -95, y: 85 },
    { x: 0, y: -100 },
    { x: 95, y: 85 },
    { x: -95, y: 85 },
  ]);
  const triBottomLeftCCW = [...triBottomLeftCW].reverse();

  return [
    // 1. Healer (O — Circle): support multiple natural start angles & directions
    { name: 'circle-top-cw', kind: 'healer', points: makeCircle(-Math.PI / 2, true) },
    { name: 'circle-top-ccw', kind: 'healer', points: makeCircle(-Math.PI / 2, false) },
    { name: 'circle-right-cw', kind: 'healer', points: makeCircle(0, true) },
    { name: 'circle-right-ccw', kind: 'healer', points: makeCircle(0, false) },
    { name: 'circle-left-cw', kind: 'healer', points: makeCircle(Math.PI, true) },
    { name: 'circle-left-ccw', kind: 'healer', points: makeCircle(Math.PI, false) },

    // 2. Attacker (Z — Zigzag)
    { name: 'zigzag-lr', kind: 'attacker', points: zigzagStandard },
    { name: 'zigzag-rl', kind: 'attacker', points: zigzagReverse },

    // 3. Archer (^ — Caret / Arrowhead)
    { name: 'caret-lr', kind: 'archer', points: caretLR },
    { name: 'caret-rl', kind: 'archer', points: caretRL },

    // 4. Shielder (U — U-Shape)
    { name: 'u-curved-lr', kind: 'shielder', points: makeUShape(false) },
    { name: 'u-curved-rl', kind: 'shielder', points: makeUShape(true) },
    { name: 'u-blocky-lr', kind: 'shielder', points: uBlockyLR },
    { name: 'u-blocky-rl', kind: 'shielder', points: uBlockyRL },

    // 5. Self-Boomer (△ — Triangle)
    { name: 'tri-top-cw', kind: 'boomer', points: triTopCW },
    { name: 'tri-top-ccw', kind: 'boomer', points: triTopCCW },
    { name: 'tri-bl-cw', kind: 'boomer', points: triBottomLeftCW },
    { name: 'tri-bl-ccw', kind: 'boomer', points: triBottomLeftCCW },
  ];
}
