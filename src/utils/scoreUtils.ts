/**
 * Shared score classification utilities (normalized to a 10-point scale).
 * Scores strictly below 4.0 are considered failing / below threshold and highlighted in red.
 */

export function normalizeScoreTo10(
  score: number | null | undefined,
  maxScore: number = 10
): number | null {
  if (score === null || score === undefined || Number.isNaN(Number(score))) {
    return null;
  }
  const num = Number(score);
  const max = Number(maxScore) || 10;
  return max > 0 && max !== 10 ? (num / max) * 10 : num;
}

export function isLowScore(
  score: number | null | undefined,
  maxScore: number = 10
): boolean {
  const normalized = normalizeScoreTo10(score, maxScore);
  return normalized !== null && normalized < 4;
}

export function getScoreColorClass(
  score: number | null | undefined,
  maxScore: number = 10,
  passClass: string = 'velica-score-high',
  pendingClass: string = 'font-semibold text-warning-color'
): string {
  if (score === null || score === undefined || Number.isNaN(Number(score))) {
    return pendingClass;
  }
  return isLowScore(score, maxScore) ? 'velica-score-low' : passClass;
}
