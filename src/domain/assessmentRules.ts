import { QUESTION_TYPE } from '../constants/assessmentConstants';
import type { Question, RubricCriteria, Syllabus } from '../interfaces/velica.interfaces';

export const normalizeCode = (value: string) => value.trim().toUpperCase();

export function validateSyllabus(syllabus: Pick<Syllabus, 'code' | 'name' | 'learningObjectives' | 'assessments'>) {
  if (!syllabus.code?.trim() || !syllabus.name?.trim()) throw new Error('Cần có mã và tên học phần.');
  const objectives = syllabus.learningObjectives ?? [];
  const codes = new Set(objectives.map((item) => normalizeCode(item.code)));
  if (!objectives.length || objectives.some((item) => !item.code?.trim() || !item.description?.trim())) {
    throw new Error('Cần ít nhất một CLO có mã và mô tả.');
  }
  if (codes.size !== objectives.length) throw new Error('Mã CLO phải duy nhất trong đề cương.');
  const items = syllabus.assessments ?? [];
  if (!items.length || items.some((item) => !item.category?.trim() || !Number.isFinite(item.weight) || item.weight <= 0) ||
      Math.abs(items.reduce((sum, item) => sum + item.weight, 0) - 100) > 0.0001) {
    throw new Error('Mỗi hạng mục phải có tên, trọng số dương và tổng trọng số phải bằng 100%.');
  }
  if (new Set(items.map((item) => item.no)).size !== items.length) throw new Error('Số thứ tự hạng mục phải duy nhất.');
  for (const item of items) {
    const mapped = (item.clo ?? '').split(',').map(normalizeCode).filter(Boolean);
    if (mapped.some((code) => !codes.has(code))) throw new Error(`Hạng mục "${item.category}" tham chiếu CLO không có trong đề cương.`);
  }
}

export function validateQuestion(question: Pick<Question, 'content' | 'type' | 'options' | 'rubricId' | 'gradingConfig'>) {
  if (!question.content?.trim()) throw new Error('Cần nhập nội dung câu hỏi.');
  const options = question.options ?? [];
  if (question.type === QUESTION_TYPE.ESSAY) {
    if (!(question.gradingConfig?.rubricId ?? question.rubricId)) throw new Error('Cần chọn rubric cho câu tự luận.');
    return;
  }
  if (question.type === QUESTION_TYPE.FILL_BLANK) {
    if (!options.length || options.some((option) => !option.text?.trim() || !option.isCorrect)) throw new Error('Cần ít nhất một đáp án điền khuyết hợp lệ.');
    return;
  }
  if (options.length < 2 || options.some((option) => !option.text?.trim())) throw new Error('Cần ít nhất hai phương án có nội dung.');
  if (new Set(options.map((option) => normalizeCode(option.text))).size !== options.length) throw new Error('Các phương án phải khác nhau.');
  const correct = options.filter((option) => option.isCorrect).length;
  if (question.type === QUESTION_TYPE.MULTI_CHOICE && correct < 2) throw new Error('Câu nhiều lựa chọn cần ít nhất hai đáp án đúng.');
  if (question.type !== QUESTION_TYPE.MULTI_CHOICE && correct !== 1) throw new Error('Cần chọn đúng một đáp án.');
  if (question.type === QUESTION_TYPE.TRUE_FALSE && options.length !== 2) throw new Error('Câu đúng/sai cần đúng hai phương án.');
}

export function validateRubric(criteria: readonly RubricCriteria[]) {
  if (!criteria?.length) throw new Error('Rubric cần ít nhất một tiêu chí.');
  if (criteria.some((criterion) => !(criterion.name ?? criterion.title)?.trim() ||
      !Number.isFinite(criterion.maxPoints) || criterion.maxPoints <= 0 ||
      (criterion.levels?.length ?? 0) < 2 ||
      criterion.levels.some((level) => !level.label?.trim() ||
        !Number.isFinite(level.score) || level.score < 0 || level.score > criterion.maxPoints ||
        !Number.isFinite(level.minScore ?? level.score) || (level.minScore ?? level.score) < 0 ||
        (level.minScore ?? level.score) > level.score))) {
    throw new Error('Mỗi tiêu chí cần tên, điểm tối đa dương và ít nhất hai mức trong thang điểm.');
  }
  for (const { levels } of criteria) {
    if (!levels.some((level) => level.minScore != null && level.minScore < level.score)) continue;
    const ordered = [...levels].sort((a, b) => (a.minScore ?? a.score) - (b.minScore ?? b.score));
    if (ordered.some((level, index) => index > 0 && (level.minScore ?? level.score) <= ordered[index - 1].score)) {
      throw new Error('Các khoảng điểm trong cùng một tiêu chí không được trùng nhau.');
    }
  }
  const weights = criteria.filter((criterion) => criterion.weightPercent !== undefined);
  if (weights.length && (weights.length !== criteria.length || weights.some((criterion) => !(criterion.weightPercent! > 0)) ||
      Math.abs(weights.reduce((sum, criterion) => sum + criterion.weightPercent!, 0) - 100) > 0.0001)) {
    throw new Error('Nếu khai báo trọng số rubric, tổng trọng số phải bằng 100%.');
  }
}

export function rubricLevelIndex(criterion: RubricCriteria, points: number | undefined) {
  if (points === undefined || !Number.isFinite(points) || points < 0 || points > criterion.maxPoints) return -1;
  return (criterion.levels ?? []).findIndex((level) => level && points >= (level.minScore ?? level.score) && points <= level.score);
}

export function rubricQuestionScore(
  criteria: readonly RubricCriteria[],
  selections: Readonly<Record<string, number>>,
  questionMax: number,
) {
  if (!criteria.length || !Number.isFinite(questionMax) || questionMax < 0) return null;
  const base = criteria.reduce((sum, criterion) => sum + criterion.maxPoints, 0);
  if (base <= 0) return null;
  let fraction = 0;
  let totalWeight = 0;
  for (const criterion of criteria) {
    const value = selections[criterion.id];
    const weight = criterion.weightPercent ?? criterion.maxPoints / base * 100;
    if (criterion.maxPoints <= 0 || !Number.isFinite(weight) || weight < 0 ||
        rubricLevelIndex(criterion, value) < 0) return null;
    fraction += value / criterion.maxPoints * weight;
    totalWeight += weight;
  }
  return totalWeight > 0 ? Math.min(questionMax, Math.round(fraction / totalWeight * questionMax * 100) / 100) : null;
}

export function allocateQuestionPoints(ids: readonly string[], points: number) {
  const units = Math.round(points * 100);
  if (!ids.length || !Number.isSafeInteger(units) || units < ids.length) return null;
  const each = Math.floor(units / ids.length);
  const remainder = units % ids.length;
  return Object.fromEntries(ids.map((id, index) => [id, (each + Number(index < remainder)) / 100]));
}
