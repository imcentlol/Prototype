export interface Point {
  x: number;
  y: number;
}

export type DefenderKind = 'healer' | 'attacker' | 'archer' | 'shielder' | 'boomer';

export type RejectionReason = 'too_short' | 'too_small' | 'straight_line' | 'low_confidence';

export interface RecognitionResult {
  matched: boolean;
  kind: DefenderKind | null;
  score: number;
  centroid: Point;
  reason?: RejectionReason;
}

export interface ShapeTemplate {
  name: string;
  kind: DefenderKind;
  points: Point[];
}

export interface RecognizerOptions {
  /** Minimum confidence score in [0, 1] required to accept a match. Default: 0.72 */
  confidenceThreshold?: number;
  /** Minimum total stroke path length in logical world units. Default: 38 */
  minPathLength?: number;
  /** Minimum bounding box diagonal in logical world units. Default: 26 */
  minBoundingDiagonal?: number;
}
