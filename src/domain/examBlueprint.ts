import type { ClassRoom, Lesson, Question, QuestionLevel, Syllabus } from '../interfaces/velica.interfaces';

export interface QuestionQuota {
  id: string;
  difficulty?: string;
  clo?: string;
  lessonId?: string;
  type?: string;
  count: number;
}

export interface ExamQuestionScope {
  classroom: Pick<ClassRoom, 'id' | 'code' | 'name'>;
  syllabus: Pick<Syllabus, 'id' | 'code' | 'name' | 'revision' | 'learningObjectives'> | null;
  lessons: Pick<Lesson, 'id' | 'title'>[];
  levels: QuestionLevel[];
  questions: Question[];
  placements: Record<string, { lessonId: string; clo?: string }>;
}

export interface ExamGenerationRequest {
  classId: string;
  syllabusId: string;
  quotas: QuestionQuota[];
  excludedQuestionIds: string[];
}

export type ExamGenerationPreview = Pick<ReturnType<typeof assignExamQuestions>, 'missing' | 'questions' | 'groupByQuestionId'>;

export function matchesExamQuota(quota: QuestionQuota, question: Question, clo?: string, lessonId?: string) {
  return (!quota.difficulty || question.difficulty === quota.difficulty) &&
    (!quota.clo || clo === quota.clo) && (!quota.type || question.type === quota.type) &&
    (!quota.lessonId || lessonId === quota.lessonId);
}

export function assignExamQuestions(quotas: QuestionQuota[], pool: Question[],
  questionClo: (question: Question) => string | undefined, questionLesson?: (question: Question) => string | undefined) {
  const available = quotas.map((quota) => pool.filter((question) =>
    matchesExamQuota(quota, question, questionClo(question), questionLesson?.(question))));
  const slots = quotas.flatMap((quota, index) => Array.from({ length: quota.count }, () => index));
  const assigned = new Map<string, number>();
  const findSlot = (slot: number, visited: Set<string>): boolean => {
    for (const question of available[slots[slot]]) {
      if (visited.has(question.id)) continue;
      visited.add(question.id);
      const previous = assigned.get(question.id);
      if (previous === undefined || findSlot(previous, visited)) {
        assigned.set(question.id, slot);
        return true;
      }
    }
    return false;
  };
  const filled = slots.map((_, slot) => findSlot(slot, new Set()));
  const missing = quotas.map((_, index) => slots.filter((row, slot) => row === index && !filled[slot]).length);
  const groupByQuestionId = Object.fromEntries([...assigned].map(([questionId, slot]) => [questionId, quotas[slots[slot]].id]));
  return { available, missing, groupByQuestionId, questions: [...pool].filter((question) => assigned.has(question.id))
    .sort((a, b) => assigned.get(a.id)! - assigned.get(b.id)!) };
}

