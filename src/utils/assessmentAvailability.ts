import { Assessment } from '../interfaces/velica.interfaces';

export type AssessmentAvailabilityState = 'NOT_OPEN' | 'OPEN' | 'CLOSED';

/**
 * Determine whether an assessment is open, not yet opened, or already past deadline
 * relative to current wall-clock time.
 */
export const getAssessmentAvailability = (
  assessment: Pick<Assessment, 'status' | 'startTime' | 'endTime'>,
  nowMs: number = Date.now()
): AssessmentAvailabilityState => {
  if (assessment.status !== 'PUBLISHED') {
    return 'NOT_OPEN';
  }

  const startMs = assessment.startTime ? new Date(assessment.startTime).getTime() : NaN;
  if (!Number.isNaN(startMs) && nowMs < startMs) {
    return 'NOT_OPEN';
  }

  const endMs = assessment.endTime ? new Date(assessment.endTime).getTime() : NaN;
  if (!Number.isNaN(endMs) && nowMs > endMs) {
    return 'CLOSED';
  }

  return 'OPEN';
};
