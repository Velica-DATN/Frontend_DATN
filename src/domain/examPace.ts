import type { ExamOperationParticipant } from '../interfaces/velica.interfaces';

export function getExamPace(entry: ExamOperationParticipant, updatedAt: string, totalQuestions: number) {
  const start = Date.parse(entry.startedAt ?? '');
  const end = Date.parse(entry.submittedAt ?? updatedAt);
  const cutoff = Date.parse(entry.cutoffAt ?? '');
  if (entry.status === 'NOT_STARTED' || !Number.isFinite(start) || !Number.isFinite(end) || end < start) return null;

  const hasLimit = Number.isFinite(cutoff) && cutoff > start;
  const elapsed = (hasLimit ? Math.min(end, cutoff) : end) - start;
  const answered = Math.max(0, Math.min(entry.answeredCount, totalQuestions));

  return {
    elapsedSeconds: Math.floor(elapsed / 1000),
    secondsPerAnswer: answered && elapsed > 0 ? Math.round(elapsed / (answered * 1000)) : null,
    usedPercent: hasLimit ? Math.round(elapsed / (cutoff - start) * 100) : null,
  };
}
