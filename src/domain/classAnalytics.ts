import { GRADING_STATUS, QUESTION_TYPE } from '../constants/assessmentConstants';
import type { Assessment, ClassMember, LearningObjective, Question, Submission } from '../interfaces/velica.interfaces';
import { normalizeCode } from './assessmentRules';

export const CLO_MASTERY_THRESHOLD = 0.5;
const lowGrade = 4;
const minimumItemSample = 5;
const tiers = [
  { id: 'low', label: 'Dưới 4', minimum: 0 },
  { id: 'middle', label: 'Từ 4 đến dưới 7', minimum: 4 },
  { id: 'high', label: 'Từ 7 trở lên', minimum: 7 },
  { id: 'missing', label: 'Chưa có điểm', minimum: null },
] as const;

export type AnalyticsTier = (typeof tiers)[number]['id'];
type Evidence = { earned: number; available: number; count: number };
type ExamSource = { assessment: Assessment; questions: Question[]; submissions: Submission[] };
const emptyEvidence = (): Evidence => ({ earned: 0, available: 0, count: 0 });
const attainment = ({ earned, available }: Evidence) => available > 0 ? earned / available : null;

function optionSelections(answer: string, question: Question) {
  let values = [answer];
  if (question.type === QUESTION_TYPE.MULTI_CHOICE) {
    try {
      const parsed: unknown = JSON.parse(answer);
      if (Array.isArray(parsed)) values = parsed.filter((entry): entry is string => typeof entry === 'string');
    } catch {
      values = answer.split(',').map((entry) => entry.trim());
    }
  }
  return new Set(values.flatMap((value) => {
    const options = question.options ?? [];
    const byId = options.find((option) => option.id === value);
    if (byId) return [byId.id];
    const matches = options.filter((option) => option.text.trim() === value.trim() && value.trim());
    return matches.length === 1 ? [matches[0].id] : [];
  }));
}

export function buildClassAnalytics(objectives: LearningObjective[], members: ClassMember[], sources: ExamSource[], includeItemAnalysis = true) {
  const roster = new Map(members.map((member) => [member.userId, member]));
  const codeByKey = new Map(objectives.flatMap((clo) => [[clo.id, clo.code], [normalizeCode(clo.code), clo.code]]));
  const resolveClo = (key: string) => codeByKey.get(key) ?? codeByKey.get(normalizeCode(key));
  const byStudent = new Map(members.map((member) => [member.userId, {
    evidence: new Map<string, Evidence>(),
    history: [] as { id: string; title: string; score: number; rawScore: number; maxScore: number; publishedAt: string;
      absent?: boolean; feedback?: string }[],
  }]));
  const exams = sources.filter(({ assessment }) => assessment.gradesPublishedAt)
    .sort((a, b) => Date.parse(a.assessment.gradesPublishedAt!) - Date.parse(b.assessment.gradesPublishedAt!) ||
      Date.parse(a.assessment.endTime ?? a.assessment.createdAt) - Date.parse(b.assessment.endTime ?? b.assessment.createdAt) ||
      a.assessment.id.localeCompare(b.assessment.id))
    .map(({ assessment, questions, submissions }) => {
      const publishedAt = assessment.gradesPublishedAt!;
      const officialByStudent = new Map<string, Submission>();
      for (const paper of [...submissions].sort((a, b) => a.submittedAt.localeCompare(b.submittedAt) || a.id.localeCompare(b.id))) {
        if (paper.assessmentId === assessment.id && roster.has(paper.studentId) && paper.gradingStatus === GRADING_STATUS.GRADED &&
            paper.score !== null && Number.isFinite(paper.score) && Number.isFinite(paper.maxScore) &&
            paper.maxScore > 0 && paper.score >= 0 && paper.score <= paper.maxScore) officialByStudent.set(paper.studentId, paper);
      }
      const scored = [...officialByStudent.values()].map((paper) => ({
        paper, score: paper.score! / paper.maxScore * 10, marks: new Map(paper.answers.map((answer) => [answer.questionId, answer])),
      }));
      const itemMark = (mark: Submission['answers'][number] | undefined) =>
        mark && Number.isFinite(mark.maxPoints) && mark.maxPoints > 0 && mark.pointsAwarded !== undefined &&
          Number.isFinite(mark.pointsAwarded) && mark.pointsAwarded >= 0 && mark.pointsAwarded <= mark.maxPoints
          ? mark.pointsAwarded / mark.maxPoints : null;
      for (const { paper, score, marks } of scored) {
        const student = byStudent.get(paper.studentId)!;
        student.history.push({ id: assessment.id, title: assessment.title, score, rawScore: paper.score!, maxScore: paper.maxScore,
          publishedAt, feedback: paper.overallFeedback });
        for (const question of questions) {
          const mark = marks.get(question.id);
          if (!mark || itemMark(mark) === null) continue;
          const allocation = question.cloAllocations ?? (question.cloId ? [{ cloId: question.cloId, weightPercent: 100 }] : []);
          if (Math.abs(allocation.reduce((sum, entry) => sum + entry.weightPercent, 0) - 100) > 0.0001 ||
              allocation.some((entry) => !Number.isFinite(entry.weightPercent) || entry.weightPercent <= 0)) continue;
          for (const entry of allocation) {
            const code = resolveClo(entry.cloId);
            if (!code) continue;
            const tally = student.evidence.get(code) ?? emptyEvidence();
            tally.earned += mark.pointsAwarded! * entry.weightPercent / 100;
            tally.available += mark.maxPoints * entry.weightPercent / 100;
            tally.count += 1;
            student.evidence.set(code, tally);
          }
        }
      }
      const absences = new Set(assessment.absentStudentIds ?? []);
      let absentCount = 0;
      for (const studentId of absences) {
        const student = byStudent.get(studentId);
        if (!student || officialByStudent.has(studentId) || !Number.isFinite(assessment.maxScore) || assessment.maxScore <= 0) continue;
        student.history.push({ id: assessment.id, title: assessment.title, score: 0, rawScore: 0, maxScore: assessment.maxScore,
          publishedAt, absent: true });
        absentCount += 1;
      }
      const complete = includeItemAnalysis && questions.length === assessment.questionIds.length ? scored.filter(({ marks }) => questions.length &&
        questions.every((question) => itemMark(marks.get(question.id)) !== null)) : [];
      complete.sort((a, b) => b.score - a.score || a.paper.studentId.localeCompare(b.paper.studentId));
      const groupSize = Math.max(1, Math.floor(complete.length * 0.27));
      const hasSample = complete.length >= minimumItemSample;
      const items = (includeItemAnalysis ? questions : []).map((question, index) => {
        const binary = question.type === QUESTION_TYPE.MCQ || question.type === QUESTION_TYPE.TRUE_FALSE || question.type === QUESTION_TYPE.FILL_BLANK;
        const mean = (rows: typeof complete) => rows.reduce((sum, { marks }) => {
          const value = itemMark(marks.get(question.id))!;
          return sum + (binary ? Number(value >= 1) : value);
        }, 0) / rows.length;
        const hasOptions = question.type === QUESTION_TYPE.MCQ || question.type === QUESTION_TYPE.MULTI_CHOICE || question.type === QUESTION_TYPE.TRUE_FALSE;
        const selections = hasOptions ? complete.map(({ marks }) => optionSelections(marks.get(question.id)?.studentAnswer ?? '', question)) : [];
        return {
          id: question.id, number: index + 1, content: question.content, imageUrl: question.imageUrl, type: question.type,
          cloCodes: [...new Set((question.cloAllocations?.map((allocation) => allocation.cloId) ?? [question.cloId ?? ''])
            .map(resolveClo).filter((code): code is string => Boolean(code)))],
          sampleSize: complete.length, difficulty: hasSample ? mean(complete) : null,
          discrimination: hasSample ? mean(complete.slice(0, groupSize)) - mean(complete.slice(-groupSize)) : null,
          choices: hasOptions ? (question.options ?? []).map((option) => ({
            id: option.id, text: option.text, correct: option.isCorrect,
            count: selections.filter((selection) => selection.has(option.id)).length,
          })) : [],
          unansweredCount: selections.filter((selection) => !selection.size).length,
        };
      });
      const officialCount = scored.length + absentCount;
      return { id: assessment.id, title: assessment.title, revision: assessment.revision, publishedAt,
        sampleSize: officialCount, average: officialCount ? scored.reduce((sum, entry) => sum + entry.score, 0) / officialCount : null, items };
    });
  const students = members.map(({ id: memberId, userId, fullName, email }) => {
    const { history, evidence } = byStudent.get(userId)!;
    const average = history.length ? history.reduce((total, exam) => total + exam.score, 0) / history.length : null;
    const tier = average === null ? 'missing' : average < tiers[1].minimum ? 'low' : average < tiers[2].minimum ? 'middle' : 'high';
    const lastTwo = history.slice(-2);
    const clo = objectives.map(({ code }) => {
      const data = evidence.get(code) ?? emptyEvidence();
      return { code, ...data, attainment: attainment(data) };
    });
    return {
      id: userId, memberId, name: fullName, email, average, tier: tier as AnalyticsTier, history: [...history].reverse(), clo,
      lowGrades: lastTwo.length === 2 && lastTwo.every((exam) => exam.score < lowGrade) ? lastTwo : [],
      lowClo: clo.filter((entry) => entry.attainment !== null && entry.attainment < CLO_MASTERY_THRESHOLD),
    };
  });
  return { exams: exams.reverse(), objectives, students, policy: { tiers, cloThreshold: CLO_MASTERY_THRESHOLD, lowGrade, minimumItemSample } };
}

export type ClassAnalyticsReport = ReturnType<typeof buildClassAnalytics>;
