import { ApiError, DemoServiceError } from '../apiError';
import {
  INITIAL_USERS,
  INITIAL_CLASSES,
  INITIAL_CLASS_MEMBERS,
  INITIAL_SYLLABI,
  INITIAL_LESSONS,
  INITIAL_LEVELS,
  INITIAL_QUESTIONS,
  INITIAL_ASSESSMENTS,
  INITIAL_RUBRICS,
  INITIAL_SUBMISSIONS,
  INITIAL_APPEALS,
  INITIAL_QUESTION_STATS,
  INITIAL_NOTIFICATIONS,
  INITIAL_AUDIT_LOGS,
  INITIAL_GRADE_AUDITS,
  INITIAL_EXAM_OPERATIONS,
} from './data/mockData';
import {
  User,
  ClassRoom,
  ClassMember,
  Syllabus,
  Lesson,
  Question,
  QuestionLevel,
  Assessment,
  Rubric,
  RubricPreset,
  Submission,
  GradeAppeal,
  QuestionDifficultyStat,
  AuditLogItem,
  SystemNotification,
  AssessmentSession,
  GradeAuditLog,
  GradeModificationType,
  ExamAttempt,
  ClassGradebookSettings,
  ClassGradebookChange,
  ClassGradebookRow,
  DraftQuestionImportRow,
  DraftQuestionImportPreview,
  ExamObservation,
  ExamOperationNote,
  ExamOperationsSnapshot,
} from '../../interfaces/velica.interfaces';
import { ROLE, UserRole } from '../../constants/roleConstants';
import {
  AdminDashboardSummary,
  AppealDecisionState,
  StudentAppealState,
} from '../contracts';
import {
  QUESTION_DIFFICULTY,
  ASSESSMENT_STATUS,
  GRADING_STATUS,
  APPEAL_STATUS,
  QUESTION_TYPE,
  type QuestionDifficulty,
  type QuestionType,
} from '../../constants/assessmentConstants';
import { normalizeCode, rubricLevelIndex, rubricQuestionScore, validateQuestion, validateRubric, validateSyllabus } from '../../domain/assessmentRules';
import { mockDelay } from './_mockDelay';
import { mockImageFile } from './mockImageFile';
import { buildClassAnalytics } from '../../domain/classAnalytics';
import { assignExamQuestions, type ExamGenerationPreview, type ExamGenerationRequest, type ExamQuestionScope } from '../../domain/examBlueprint';

type MockUserRecord = User & { password?: string };

const sanitizeUser = (record: MockUserRecord): User => {
  const { password: _password, ...user } = record;
  return user;
};

// Demo data lasts for this app instance. Clone fixtures so edits never mutate the source.
let usersStore: MockUserRecord[] = structuredClone(INITIAL_USERS);
const emailExists = (email: string, excludeUserId?: string): boolean => {
  const normalized = email.trim().toLowerCase();
  return usersStore.some(
    (u) => u.email.trim().toLowerCase() === normalized && u.id !== excludeUserId
  );
};
let classesStore = structuredClone(INITIAL_CLASSES);
let membersStore = structuredClone(INITIAL_CLASS_MEMBERS);
let syllabiStore = structuredClone(INITIAL_SYLLABI);
let lessonsStore = structuredClone(INITIAL_LESSONS);
let levelsStore = structuredClone(INITIAL_LEVELS);
let questionsStore = structuredClone(INITIAL_QUESTIONS);
let assessmentsStore = structuredClone(INITIAL_ASSESSMENTS);
let rubricsStore = structuredClone(INITIAL_RUBRICS);
let submissionsStore = structuredClone(INITIAL_SUBMISSIONS);
const appealsStore = structuredClone(INITIAL_APPEALS);
const notificationsStore = structuredClone(INITIAL_NOTIFICATIONS);
const auditLogsStore = structuredClone(INITIAL_AUDIT_LOGS);
const gradeAuditsStore = structuredClone(INITIAL_GRADE_AUDITS);
const examQuestions = new Map<string, Question[]>();
const examAttempts: Record<string, ExamAttempt> = {};
const decidingAppeals = new Set<string>();
const gradebookSettings = new Map<string, ClassGradebookSettings>();
const examObservations = new Map<string, ExamObservation[]>();
const examNotes = new Map<string, ExamOperationNote[]>();
const examPresence = new Map<string, string>();
const OPERATIONS_REFRESH_MS = 5_000;
const ATTEMPT_HEARTBEAT_MS = 15_000;
for (const { attempt, lastSeenAt, observations } of structuredClone(INITIAL_EXAM_OPERATIONS)) {
  const key = getAttemptKey(attempt.assessmentId, attempt.studentId);
  examAttempts[key] = attempt;
  examPresence.set(key, lastSeenAt);
  examObservations.set(key, observations);
}
const notificationReads = new Map<string, Set<string>>();
let maintenanceMode = false;
let currentUserId: string | null = null;

export const toRubricPreset = (rubric: Rubric): RubricPreset => {
  const criteria = rubric.criteria || [];
  const totalMaxScore = criteria.reduce((sum, c) => sum + (Number(c.maxPoints) || 0), 0) || 10;

  return {
    id: rubric.id,
    title: rubric.title,
    description: rubric.description,
    courseSubjectId: rubric.courseSubjectId || 'SE301',
    totalMaxScore: rubric.totalMaxScore || totalMaxScore,
    criteria: criteria.map((c) => {
      const critPoints = Number(c.maxPoints) || 0;
      const weightPercent =
        c.weightPercent ??
        (totalMaxScore > 0
          ? Math.round((critPoints / totalMaxScore) * 100)
          : Math.round(100 / (criteria.length || 1)));
      return {
        id: c.id,
        name: c.name || c.title || 'Tiêu chí đánh giá',
        title: c.title,
        maxPoints: c.maxPoints,
        weightPercent,
        levels: (c.levels || []).map((lvl) => ({
          id: lvl.id,
          label: lvl.label,
          score: lvl.score,
          minScore: lvl.minScore ?? undefined,
          description: lvl.description,
        })),
      };
    }),
    createdAt: rubric.createdAt,
  };
};

interface PendingOtpRecord {
  code: string;
  expiresAt: number;
  attempts: number;
  isLocked: boolean;
  verified?: boolean;
  token?: string;
  type: 'PASSWORD_RESET' | 'STUDENT_REGISTER' | 'PROFILE_SECURITY';
}

const OTP_RESEND_COOLDOWN_SECONDS = 60;
const PASSWORD_RESET_OTP_EXPIRY_SECONDS = 300;
const otpStore = new Map<string, PendingOtpRecord>();

function hasStudentMembership(classId: string) {
  const user = mockService.getCurrentUser();
  return user.role === ROLE.STUDENT && membersStore.some((member) =>
    member.classId === classId && member.userId === user.id && !member.isDeleted && !member.isBanned);
}

function requireRole(role: UserRole, message: string) {
  if (mockService.getCurrentRole() !== role) throw new DemoServiceError(message);
}

function canReadSyllabus(syllabusId: string) {
  if (mockService.getCurrentRole() !== ROLE.STUDENT) return true;
  return classesStore.some((entry) => entry.syllabusId === syllabusId && hasStudentMembership(entry.id));
}

function validateLesson(lesson: Pick<Lesson, 'syllabusId' | 'title' | 'orderIndex' | 'cloIds'>, id?: string) {
  const syllabus = syllabiStore.find((entry) => entry.id === lesson.syllabusId);
  if (!syllabus) throw new ApiError('SYLLABUS_UNAVAILABLE');
  if (!lesson.title.trim()) throw new DemoServiceError('Hãy nhập tên chủ đề.');
  if (!Number.isInteger(lesson.orderIndex) || lesson.orderIndex < 1) throw new DemoServiceError('Thứ tự phải là số nguyên dương.');
  if (lessonsStore.some((item) => item.id !== id && item.syllabusId === syllabus.id && item.orderIndex === lesson.orderIndex)) {
    throw new DemoServiceError('Thứ tự này đã được sử dụng trong đề cương.');
  }
  const codes = new Set(syllabus.learningObjectives.map((clo) => normalizeCode(clo.code)));
  const selected = (lesson.cloIds ?? []).map(normalizeCode);
  if (selected.some((code) => !codes.has(code))) throw new DemoServiceError('Chuẩn đầu ra phải thuộc đề cương đã chọn.');
  return { syllabusName: syllabus.name, cloIds: [...new Set(selected)] };
}

function permitsPaperReview(assessment: Assessment) {
  return assessment.allowReview !== false && assessment.reviewTiming !== 'NEVER';
}

function permitsSolutions(assessment: Assessment) {
  const now = Date.now();
  const closed = (exam: Assessment) => Boolean(exam.endTime && Date.parse(exam.endTime) <= now);
  return Boolean(assessment.gradesPublishedAt && assessment.showCorrectAnswers && permitsPaperReview(assessment) &&
    closed(assessment) && (!assessment.paperVersionId || !assessmentsStore.some((exam) =>
      exam.id !== assessment.id && exam.status === ASSESSMENT_STATUS.PUBLISHED &&
      exam.paperVersionId === assessment.paperVersionId && !closed(exam))));
}

function studentAssessmentSummary(assessment: Assessment): Assessment {
  const { examPin, ...summary } = assessment;
  return { ...summary, requiresExamPin: Boolean(examPin), allowReview: permitsPaperReview(assessment),
    showCorrectAnswers: permitsSolutions(assessment), questionIds: [], questionPoints: undefined,
    questionRubrics: undefined, absentStudentIds: undefined };
}

function studentAssessments(): Assessment[] {
  return assessmentsStore.filter((assessment) => assessment.status === ASSESSMENT_STATUS.PUBLISHED &&
    hasStudentMembership(assessment.classId));
}

function syllabusQuestionPlacements(syllabus: Syllabus) {
  const lessons = lessonsStore.filter((entry) => entry.syllabusId === syllabus.id);
  const lessonMapping = new Map(lessons.map((entry) => [entry.id, entry.id]));
  const byId = new Map(lessonsStore.map((entry) => [entry.id, entry]));
  for (const lesson of lessons) {
    let ancestor = lesson.inheritedFromLessonId;
    while (ancestor && !lessonMapping.has(ancestor)) {
      lessonMapping.set(ancestor, lesson.id);
      ancestor = byId.get(ancestor)?.inheritedFromLessonId;
    }
  }
  const byClo = new Map(syllabus.learningObjectives.flatMap((entry) => [[entry.id, entry.code], [normalizeCode(entry.code), entry.code]]));
  return {
    lessons,
    placement(question: Question) {
      const lessonId = question.lessonId && lessonMapping.get(question.lessonId);
      const clo = question.cloId && (byClo.get(question.cloId) ?? byClo.get(normalizeCode(question.cloId)));
      return lessonId && (!question.cloId || clo) ? { lessonId, clo } : undefined;
    },
  };
}

function examQuestionScope(classId: string): ExamQuestionScope {
  const { id, code, name, syllabusId } = teacherClass(classId);
  const syllabus = syllabiStore.find((entry) => entry.id === syllabusId) ?? null;
  const source = syllabus && syllabusQuestionPlacements(syllabus);
  const placements: ExamQuestionScope['placements'] = {};
  const questions = source ? questionsStore.filter((question) => {
    const placement = source.placement(question);
    if (!placement) return false;
    try { validateBankQuestion(question); }
    catch { return false; }
    placements[question.id] = placement;
    return true;
  }) : [];
  return structuredClone({
    classroom: { id, code, name },
    syllabus: syllabus && { id: syllabus.id, code: syllabus.code, name: syllabus.name, revision: syllabus.revision, learningObjectives: syllabus.learningObjectives },
    lessons: source?.lessons.map(({ id, title }) => ({ id, title })) ?? [],
    levels: levelsStore,
    questions,
    placements,
  });
}

function validateBankQuestion(question: Question) {
  validateQuestion(question);
  if (!levelsStore.some((level) => level.levelKey === question.difficulty)) throw new DemoServiceError('Mức Bloom không còn khả dụng.');
  const rubricId = question.gradingConfig?.rubricId ?? question.rubricId;
  if (question.type === QUESTION_TYPE.ESSAY) {
    const rubric = rubricsStore.find((entry) => entry.id === rubricId);
    if (!rubric) throw new ApiError('RUBRIC_UNAVAILABLE');
    validateRubric(rubric.criteria);
  }
}

function getAssessmentQuestions(assessment: Assessment): Question[] {
  const snapshot = examQuestions.get(assessment.id);
  if (assessment.status !== ASSESSMENT_STATUS.DRAFT && snapshot) return snapshot;
  return assessment.questionIds.flatMap((id) => {
    const question = questionsStore.find((entry) => entry.id === id);
    if (!question) return [];
    const rubricId = assessment.questionRubrics?.[id];
    return [{
      ...question,
      points: assessment.questionPoints?.[id] ?? question.points,
      ...(rubricId ? { rubricId, gradingConfig: { evaluationType: 'RUBRIC' as const, rubricId } } : {}),
    }];
  });
}

function freezeQuestion(question: Question): Question {
  const rubricId = question.gradingConfig?.rubricId ?? question.rubricId;
  const rubric = rubricsStore.find((entry) => entry.id === rubricId);
  return structuredClone(rubric ? {
    ...question, rubricId,
    gradingConfig: { evaluationType: 'RUBRIC', rubricId, rubricDetail: toRubricPreset(rubric) },
  } : question);
}

for (const assessment of assessmentsStore) {
  if (assessment.status !== ASSESSMENT_STATUS.DRAFT) {
    examQuestions.set(assessment.id, getAssessmentQuestions(assessment).map(freezeQuestion));
  }
}

function attemptQuestions(assessment: Assessment, attempt: ExamAttempt) {
  const order = <T extends { id: string }>(items: readonly T[], seed: string) => {
    const key = (value: string) => {
      let hash = 2166136261;
      for (const char of seed + value) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
      return hash >>> 0;
    };
    return [...items].sort((a, b) => key(a.id) - key(b.id) || a.id.localeCompare(b.id));
  };
  const paper = getAssessmentQuestions(assessment);
  const questions = assessment.shuffleQuestions ? order(paper, attempt.id) : paper;
  return questions.map((question) => assessment.shuffleAnswers && question.options
    ? { ...question, options: order(question.options, attempt.id + question.id) } : question);
}

function getAttempts() {
  return examAttempts;
}

function getAttemptKey(assessmentId: string, studentId: string) {
  return JSON.stringify([assessmentId, studentId]);
}

function teacherCanManage(assessment: Assessment) {
  const user = mockService.getCurrentUser();
  return user.role === ROLE.TEACHER &&
    classesStore.some((entry) => entry.id === assessment.classId && entry.teacherId === user.id);
}

function isExamOpen(assessment: Assessment) {
  const now = Date.now();
  return (!assessment.startTime || Date.parse(assessment.startTime) <= now) &&
    (!assessment.endTime || now < Date.parse(assessment.endTime));
}

function finalizeAttempt(asm: Assessment, attempt: ExamAttempt, studentName: string): Submission {
  const { assessmentId, studentId, answers } = attempt;
  const violationCount = examObservations.get(getAttemptKey(assessmentId, studentId))?.length ?? 0;
  const existing = submissionsStore.find((entry) => entry.assessmentId === assessmentId && entry.studentId === studentId);
  if (existing) return existing;
  const questions = attemptQuestions(asm, attempt);
  if (!questions.length) throw new ApiError('ASSESSMENT_EMPTY');

  let totalScore = 0;
  let hasEssay = false;

  // Secure comparison on original questions store (tamper-proof!)
  const answerBreakdown = questions.map((originalQ) => {
    const studentAns = answers[originalQ.id] || '';
    const qPoints = originalQ.points ?? 0;
    let isCorrect = false;
    let pointsAwarded = 0;

    if (originalQ.type === QUESTION_TYPE.MCQ) {
      const correctOpt = originalQ.options?.find((o) => o.isCorrect);
      isCorrect = Boolean(correctOpt && correctOpt.id === studentAns);
      pointsAwarded = isCorrect ? qPoints : 0;
    } else if (originalQ.type === QUESTION_TYPE.TRUE_FALSE) {
      const correctOpt = originalQ.options?.find((o) => o.isCorrect);
      isCorrect = Boolean(correctOpt && correctOpt.id === studentAns);
      pointsAwarded = isCorrect ? qPoints : 0;
    } else if (originalQ.type === QUESTION_TYPE.MULTI_CHOICE) {
      let selected: string[] = [];
      try {
        const parsed = JSON.parse(studentAns);
        selected = Array.isArray(parsed) ? parsed : [];
      } catch {
        selected = studentAns.split(',').filter(Boolean);
      }
      selected = [...new Set(selected)];
      const correctOptions = originalQ.options?.filter((o) => o.isCorrect) || [];
      const correctCount = correctOptions.length || 1;
      const correctSelected = selected.filter((sId) => correctOptions.some((co) => co.id === sId)).length;
      const wrongSelected = selected.length - correctSelected;
      const netCorrect = Math.max(0, correctSelected - wrongSelected);
      pointsAwarded = Number(((netCorrect / correctCount) * qPoints).toFixed(1));
      if (pointsAwarded > qPoints) pointsAwarded = qPoints;
      isCorrect = pointsAwarded === qPoints;
    } else if (originalQ.type === QUESTION_TYPE.FILL_BLANK) {
      const normalize = (value: string) => originalQ.fillBlankMatch === 'EXACT'
        ? value.trim() : value.trim().toLocaleLowerCase('vi-VN');
      isCorrect = Boolean(studentAns.trim() && originalQ.options?.some((option) =>
        option.isCorrect && normalize(option.text) === normalize(studentAns)));
      pointsAwarded = isCorrect ? qPoints : 0;
    } else if (originalQ.type === QUESTION_TYPE.ESSAY) {
      hasEssay = true;
      pointsAwarded = 0;
    }

    totalScore += pointsAwarded;

    return {
      questionId: originalQ.id,
      questionContent: originalQ.content,
      correctAnswer: originalQ.options?.filter((entry) => entry.isCorrect).map((entry) => entry.text).join(', '),
      questionType: originalQ.type,
      studentAnswer: studentAns,
      pointsAwarded: originalQ.type === QUESTION_TYPE.ESSAY ? undefined : pointsAwarded,
      maxPoints: qPoints,
      feedback:
        originalQ.type === QUESTION_TYPE.ESSAY
          ? 'Bài giải đã được đồng bộ vào hàng đợi chấm của Giảng viên.'
          : undefined,
    };
  });

  const newSub: Submission = {
    id: crypto.randomUUID(),
    assessmentId,
    assessmentTitle: asm?.title || 'Bài thi khảo thí',
    studentId,
    studentName,
    score: Number(totalScore.toFixed(2)),
    maxScore: asm.maxScore,
    gradingStatus: hasEssay ? GRADING_STATUS.IN_PROGRESS : GRADING_STATUS.GRADED,
    isLate: false,
    violationCount,
    answers: answerBreakdown,
    submittedAt: new Date().toISOString(),
  };

  const recorded = [newSub, ...submissionsStore];
  submissionsStore = recorded;

  mockService.addAuditLog({
    action: 'SUBMIT_EXAM',
    entityType: 'SUBMISSION',
    entityId: newSub.id,
    details: `Sinh viên ${studentName} nộp bài thi ${asm.title}. Điểm hệ thống: ${newSub.score}/${newSub.maxScore}. Tín hiệu: ${violationCount}. Trạng thái: ${newSub.gradingStatus}`,
  });

  return newSub;
}

const APPEAL_WINDOW_MS = 72 * 60 * 60 * 1000;

function getGradebookSettings(classId: string): ClassGradebookSettings {
  return structuredClone(gradebookSettings.get(classId) ?? {
    locked: false, publicItems: [], publicTotal: false, mappings: {}, offlineMarks: {},
  });
}

function gradebookFor(classroom: ClassRoom, settings: ClassGradebookSettings) {
  const syllabus = syllabiStore.find((entry) => entry.id === classroom.syllabusId);
  const gradeItems = syllabus?.assessments ?? [];
  const scale = syllabus?.scoringScale ?? 10;
  const exams = assessmentsStore.filter((entry) => entry.classId === classroom.id && entry.gradesPublishedAt);
  const rows: ClassGradebookRow[] = membersStore.filter((entry) => entry.classId === classroom.id && !entry.isDeleted)
    .map((member) => {
      const marks = Object.fromEntries(gradeItems.map(({ no }) => {
        const mapping = settings.mappings[no];
        if (!mapping?.assessmentIds.length) return [no, settings.offlineMarks[member.userId]?.[no] ?? null];
        const scores = mapping.assessmentIds.map((assessmentId) => {
          const exam = exams.find((entry) => entry.id === assessmentId);
          const paper = submissionsStore.find((entry) => entry.assessmentId === assessmentId && entry.studentId === member.userId);
          if (exam?.absentStudentIds?.includes(member.userId)) return 0;
          return exam && paper?.score != null && paper.gradingStatus === GRADING_STATUS.GRADED
            ? paper.score / exam.maxScore * scale : null;
        });
        if (scores.some((score) => score === null)) return [no, null];
        const values = scores.filter((score): score is number => score !== null);
        const mark = mapping.method === 'MAX' ? Math.max(...values)
          : mapping.method === 'SINGLE' ? values[0] : values.reduce((total, score) => total + score, 0) / values.length;
        return [no, mark];
      }));
      const complete = gradeItems.length > 0 && gradeItems.every(({ no }) => marks[no] != null) &&
        Math.abs(gradeItems.reduce((total, item) => total + item.weight, 0) - 100) < 0.0001;
      const total = complete ? gradeItems.reduce((sum, item) => sum + (marks[item.no] ?? 0) * item.weight / 100, 0) : null;
      return { studentId: member.userId, studentName: member.fullName, marks, total };
    });
  return { settings, rows, gradeItems, scale, exams };
}

function classAnalyticsFor(classroom: ClassRoom, members: ClassMember[], includeItemAnalysis = true) {
  const objectives = syllabiStore.find((entry) => entry.id === classroom.syllabusId)?.learningObjectives ?? [];
  const scopedStudents = new Set(members.map((member) => member.userId));
  const sources = assessmentsStore.filter((assessment) => assessment.classId === classroom.id && assessment.gradesPublishedAt)
    .map((assessment) => ({ assessment, questions: getAssessmentQuestions(assessment),
      submissions: submissionsStore.filter((paper) => paper.assessmentId === assessment.id && scopedStudents.has(paper.studentId)) }));
  return buildClassAnalytics(objectives, members, sources, includeItemAnalysis);
}

function teacherClass(classId: string) {
  const user = mockService.getCurrentUser();
  const classroom = classesStore.find((entry) => entry.id === classId && entry.teacherId === user.id);
  if (!classroom || user.role !== ROLE.TEACHER) throw new DemoServiceError('Bạn không phụ trách lớp học này.');
  return classroom;
}

function requireEditableGradebook(classId: string) {
  if (getGradebookSettings(classId).locked) throw new ApiError('GRADEBOOK_LOCKED');
}

function requireDraft(assessmentId: string) {
  const draft = assessmentsStore.find((entry) => entry.id === assessmentId);
  if (!draft || draft.status !== ASSESSMENT_STATUS.DRAFT || !teacherCanManage(draft)) {
    throw new DemoServiceError('Chỉ có thể thao tác trên đề nháp thuộc lớp được phân công.');
  }
  requireEditableGradebook(draft.classId);
  return draft;
}

function previewDraftQuestions(draft: Assessment, rows: DraftQuestionImportRow[]): DraftQuestionImportPreview {
  const ids = new Set(draft.questionIds);
  const eligibleIds = new Set(examQuestionScope(draft.classId).questions.map((entry) => entry.id));
  return {
    assessmentId: draft.id,
    revision: draft.revision ?? 0,
    rows: rows.map((row, index) => {
      const error = !eligibleIds.has(row.questionId)
        ? 'Mã câu hỏi không có trong ngân hàng được phép dùng.'
        : ids.has(row.questionId) ? 'Mã câu hỏi bị trùng.'
        : !Number.isFinite(row.points) || row.points <= 0 ? 'Điểm phải là số lớn hơn 0.' : undefined;
      ids.add(row.questionId);
      return { ...row, position: draft.questionIds.length + index + 1, error };
    }),
  };
}

function requireMutableMember(id: string, removing: boolean) {
  const member = membersStore.find((entry) => entry.id === id);
  if (!member) throw new DemoServiceError('Không tìm thấy thành viên.');
  teacherClass(member.classId);
  requireEditableGradebook(member.classId);
  if (removing && assessmentsStore.some((assessment) => assessment.classId === member.classId &&
      assessment.status === ASSESSMENT_STATUS.PUBLISHED && isExamOpen(assessment))) {
    throw new DemoServiceError('Không thể gỡ sinh viên trong thời gian ca thi đang mở.');
  }
  return member;
}

function checkRoster(classId: string, emails: string[]) {
  const classroom = teacherClass(classId);
  requireEditableGradebook(classId);
  if (classroom.isDeleted) throw new DemoServiceError('Hãy khôi phục lớp trước khi ghi danh.');
  const seen = new Set(membersStore.filter((member) => member.classId === classId).map((member) => member.email.toLowerCase()));
  return emails.map((value, index) => {
    const email = value.trim().toLowerCase();
    const student = usersStore.find((entry) => entry.role === ROLE.STUDENT && entry.email.toLowerCase() === email);
    const error = !student ? 'Email không khớp tài khoản sinh viên.'
      : seen.has(email) ? 'Email trùng hoặc sinh viên đã có hồ sơ trong lớp.' : undefined;
    seen.add(email);
    return { line: index + 2, email, student, error };
  });
}

function requireManagedExam(assessmentId: string) {
  const assessment = assessmentsStore.find((entry) => entry.id === assessmentId);
  if (!assessment || !teacherCanManage(assessment)) throw new DemoServiceError('Bạn không phụ trách ca thi này.');
  return assessment;
}

function previewQuestions(fields: string[][], classId?: string) {
  if (mockService.getCurrentRole() !== ROLE.TEACHER) throw new DemoServiceError('Chỉ giảng viên được nhập ngân hàng.');
  const syllabusId = classId ? teacherClass(classId).syllabusId : undefined;
  const seen = new Set(questionsStore.map((entry) => entry.content.trim().toLowerCase()));
  return fields.map((row, index) => {
    const [content = '', optionA = '', optionB = '', answer = '', difficultyCode = '', lessonId = '', cloId = ''] = row;
    const errors = [];
    const difficulty = levelsStore.find((level) => level.levelKey === difficultyCode.toUpperCase())?.levelKey;
    if (!content || (row.length !== 5 && row.length !== 7)) errors.push('Thiếu nội dung hoặc sai số cột.');
    const lesson = lessonsStore.find((entry) => entry.id === lessonId);
    const syllabus = lesson && syllabiStore.find((entry) => entry.id === lesson.syllabusId);
    if ((lessonId && !syllabus) || (classId && (!syllabus || syllabus.id !== syllabusId))) errors.push('Cần mã bài học thuộc đề cương được chọn.');
    const clo = syllabus?.learningObjectives.find((entry) => entry.id === cloId || normalizeCode(entry.code) === normalizeCode(cloId));
    if (cloId && !clo) errors.push('CLO không thuộc đề cương của bài học.');
    if (seen.has(content.toLowerCase())) errors.push('Nội dung câu hỏi đã có.');
    if (!optionA || !optionB || optionA === optionB || !['A', 'B'].includes(answer.toUpperCase())) errors.push('Cần hai lựa chọn khác nhau và đáp án A hoặc B.');
    if (!difficulty) errors.push('Mã Bloom không hợp lệ.');
    seen.add(content.toLowerCase());
    return { line: index + 2, label: content, fields: row, errors, difficulty, lessonId: lesson?.id, cloId: clo?.id };
  });
}

function previewTeachers(fields: string[][]) {
  if (mockService.getCurrentRole() !== ROLE.ADMIN) throw new DemoServiceError('Chỉ admin được nhập tài khoản giảng viên.');
  const emails = new Set(usersStore.map((entry) => entry.email.toLowerCase()));
  const usernames = new Set(usersStore.map((entry) => entry.username.toLowerCase()));
  return fields.map((row, index) => {
    const [name = '', rawEmail = ''] = row;
    const email = rawEmail.toLowerCase();
    const username = email.split('@')[0];
    const errors = [];
    if (!name || row.length !== 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.push('Họ tên, email hoặc số cột không hợp lệ.');
    if (emails.has(email) || usernames.has(username)) errors.push('Email hoặc tên đăng nhập bị trùng.');
    emails.add(email);
    usernames.add(username);
    return { line: index + 2, label: email, fields: row, errors, email, username };
  });
}

function closeExpiredAttempts(assessment: Assessment, now = Date.now()) {
  if (assessment.status !== ASSESSMENT_STATUS.PUBLISHED || assessment.gradesPublishedAt) return;
  for (const attempt of Object.values(getAttempts())) {
    if (attempt.assessmentId !== assessment.id || !(Date.parse(attempt.cutoffAt) <= now)) continue;
    const student = usersStore.find((entry) => entry.id === attempt.studentId);
    if (student) finalizeAttempt(assessment, attempt, student.fullName);
  }
}

export const mockService = {
  // Authentication & Session Simulation
  login: async ({ usernameOrEmail, password }: { usernameOrEmail: string; password?: string }) => {
    await mockDelay();
    const id = usernameOrEmail.trim().toLowerCase();
    const user = usersStore.find(
      (u) => u.email.trim().toLowerCase() === id || u.username.trim().toLowerCase() === id
    );
    if (!user) {
      throw new ApiError('INVALID_CREDENTIALS');
    }

    const expectedPassword = user.password ?? (INITIAL_USERS.some((entry) => entry.id === user.id) ? 'password123' : undefined);
    if (!password || password !== expectedPassword) {
      throw new ApiError('INVALID_CREDENTIALS');
    }

    if (user.approvalStatus === 'PENDING') {
      return { status: 'PENDING' as const, user };
    }
    if (user.approvalStatus === 'REJECTED') {
      return { status: 'REJECTED' as const, user, reason: user.rejectionReason };
    }
    if (user.approvalStatus === 'SUSPENDED' || user.isArchived || !user.isActive) {
      return { status: 'SUSPENDED' as const, user, reason: user.rejectionReason };
    }

    if (mockService.getSessionUser()?.id === user.id) {
      throw new ApiError('SESSION_ALREADY_ACTIVE');
    }
    currentUserId = user.id;
    return { status: 'SUCCESS' as const, user: sanitizeUser(user), role: user.role };
  },

  // Password Reset Flow (Secure Server-side OTP & Token Validation)
  requestPasswordReset: async (email: string) => {
    await mockDelay();
    const normalized = email.trim().toLowerCase();
    const user = usersStore.find((u) => u.email.trim().toLowerCase() === normalized);
    if (!user || user.role === ROLE.ADMIN || user.approvalStatus === 'REJECTED' ||
        user.approvalStatus === 'SUSPENDED' || !user.isEmailVerified) {
      return { success: true, email: normalized, expiresIn: PASSWORD_RESET_OTP_EXPIRY_SECONDS, resendAfterSeconds: OTP_RESEND_COOLDOWN_SECONDS, token: crypto.randomUUID(), otpCode: undefined };
    }

    const now = Date.now();
    const existing = otpStore.get(`reset_${normalized}`);
    if (existing && !existing.isLocked) {
      const resendAt = existing.expiresAt - (PASSWORD_RESET_OTP_EXPIRY_SECONDS - OTP_RESEND_COOLDOWN_SECONDS) * 1000;
      const waitSecs = Math.ceil((resendAt - now) / 1000);
      if (waitSecs > 0) {
        throw new ApiError('OTP_COOLDOWN', { seconds: waitSecs });
      }
    }

    const newCode = Math.floor(100000 + Math.random() * 900000).toString();
    const generatedToken = `tok_${now}_${Math.random().toString(36).substring(2, 11)}`;

    otpStore.set(`reset_${normalized}`, {
      code: newCode,
      expiresAt: now + PASSWORD_RESET_OTP_EXPIRY_SECONDS * 1000,
      attempts: 0,
      isLocked: false,
      token: generatedToken,
      type: 'PASSWORD_RESET',
    });

    return {
      success: true,
      email: normalized,
      expiresIn: PASSWORD_RESET_OTP_EXPIRY_SECONDS,
      resendAfterSeconds: OTP_RESEND_COOLDOWN_SECONDS,
      token: generatedToken,
      otpCode: newCode,
    };
  },

  verifyPasswordResetOtp: async (email: string, otp: string) => {
    await mockDelay();
    const normalized = email.trim().toLowerCase();
    const record = otpStore.get(`reset_${normalized}`);
    if (!record) {
      throw new ApiError('PASSWORD_RESET_EXPIRED');
    }
    if (record.isLocked) {
      throw new ApiError('OTP_LOCKED');
    }
    if (Date.now() > record.expiresAt) {
      throw new ApiError('OTP_EXPIRED');
    }

    const cleanOtp = otp.trim();
    if (cleanOtp !== record.code) {
      record.attempts += 1;
      if (record.attempts >= 5) {
        record.isLocked = true;
        throw new ApiError('OTP_LOCKED');
      }
      const remaining = 5 - record.attempts;
      throw new ApiError('OTP_INVALID_WITH_ATTEMPTS', { remaining });
    }

    record.verified = true;
    return {
      success: true,
      resetToken: record.token,
    };
  },

  resetPasswordWithToken: async (email: string, token: string, newPassword: string) => {
    await mockDelay();
    const normalized = email.trim().toLowerCase();
    const record = otpStore.get(`reset_${normalized}`);
    if (!record || record.token !== token || !record.verified) {
      throw new ApiError('PASSWORD_RESET_EXPIRED');
    }
    if (Date.now() > record.expiresAt) {
      throw new ApiError('PASSWORD_RESET_EXPIRED');
    }

    const userIndex = usersStore.findIndex((u) => u.email.trim().toLowerCase() === normalized);
    if (userIndex === -1) {
      throw new ApiError('ACCOUNT_NOT_FOUND');
    }

    usersStore[userIndex] = {
      ...usersStore[userIndex],
      password: newPassword,
    };
    otpStore.delete(`reset_${normalized}`);

    mockService.addAuditLog({
      action: 'RESET_PASSWORD_SUCCESS',
      entityType: 'USER',
      entityId: usersStore[userIndex].id,
      details: 'Đặt lại mật khẩu qua email xác minh.',
    }, usersStore[userIndex]);
    if (currentUserId === usersStore[userIndex].id) await mockService.logout();

    return { success: true };
  },

  // Student Registration OTP
  sendRegistrationOtp: async (email: string) => {
    await mockDelay();
    const normalized = email.trim().toLowerCase();
    if (emailExists(normalized)) {
      throw new ApiError('EMAIL_ALREADY_REGISTERED');
    }
    const newCode = Math.floor(100000 + Math.random() * 900000).toString();
    otpStore.set(`reg_${normalized}`, {
      code: newCode,
      expiresAt: Date.now() + 10 * 60 * 1000,
      attempts: 0,
      isLocked: false,
      type: 'STUDENT_REGISTER',
    });
    return { success: true, email: normalized, otpCode: newCode, resendAfterSeconds: OTP_RESEND_COOLDOWN_SECONDS };
  },

  verifyRegistrationOtp: async (email: string, otp: string) => {
    await mockDelay();
    const normalized = email.trim().toLowerCase();
    const record = otpStore.get(`reg_${normalized}`);
    if (!record) {
      throw new ApiError('OTP_EXPIRED');
    }
    if (record.isLocked || record.attempts >= 5) {
      throw new ApiError('OTP_LOCKED');
    }
    if (Date.now() > record.expiresAt) {
      throw new ApiError('OTP_EXPIRED');
    }
    if (record.code !== otp.trim()) {
      record.attempts += 1;
      throw new ApiError('OTP_INVALID');
    }
    otpStore.delete(`reg_${normalized}`);
    return { success: true };
  },

  // Profile Security OTP & Password Change
  sendProfileSecurityOtp: async (userId: string) => {
    await mockDelay();
    const user = usersStore.find((u) => u.id === userId);
    if (!user) throw new DemoServiceError('Không tìm thấy người dùng');
    const newCode = Math.floor(100000 + Math.random() * 900000).toString();
    otpStore.set(`sec_${user.id}`, {
      code: newCode,
      expiresAt: Date.now() + 5 * 60 * 1000,
      attempts: 0,
      isLocked: false,
      type: 'PROFILE_SECURITY',
    });
    return { success: true, email: user.email, otpCode: newCode, resendAfterSeconds: OTP_RESEND_COOLDOWN_SECONDS };
  },

  changePassword: async (userId: string, currentPassword: string, newPassword: string, otp: string) => {
    await mockDelay();
    const userIndex = usersStore.findIndex((u) => u.id === userId);
    if (userIndex === -1) throw new DemoServiceError('Không tìm thấy người dùng.');

    const user = usersStore[userIndex];
    const expected = user.password || 'password123';
    if (currentPassword !== expected) {
      throw new ApiError('CURRENT_PASSWORD_INVALID');
    }

    if (currentPassword === newPassword) {
      throw new ApiError('PASSWORD_UNCHANGED');
    }

    const record = otpStore.get(`sec_${userId}`);
    if (!record || Date.now() > record.expiresAt) {
      throw new ApiError('OTP_EXPIRED');
    }
    if (record.code !== otp.trim()) {
      throw new ApiError('OTP_INVALID');
    }

    usersStore[userIndex] = { ...user, password: newPassword };
    otpStore.delete(`sec_${userId}`);

    mockService.addAuditLog({
      action: 'CHANGE_PASSWORD',
      entityType: 'USER',
      entityId: user.id,
      details: `Đổi mật khẩu tài khoản thành công qua OTP bảo mật email: ${user.email}`,
    });

    return { success: true };
  },

  enterDemoRole: async (role: UserRole) => {
    const account = INITIAL_USERS.find((entry) => entry.role === role && entry.isActive);
    if (!account || !usersStore.some((entry) => entry.id === account.id && entry.isActive && !entry.isArchived)) {
      throw new DemoServiceError('Tài khoản mẫu của vai trò này không khả dụng.');
    }
    currentUserId = account.id;
    return mockService.getCurrentUser();
  },
  getSessionUser: (): User | null => {
    const found = usersStore.find((user) => user.id === currentUserId && user.isActive && !user.isArchived &&
      user.approvalStatus !== 'SUSPENDED' && user.approvalStatus !== 'REJECTED' && user.approvalStatus !== 'PENDING');
    return found ? sanitizeUser(found) : null;
  },
  fetchSessionUser: async (): Promise<User | null> => {
    return mockService.getSessionUser();
  },
  getCurrentRole: (): UserRole => mockService.getCurrentUser().role,
  getCurrentUser: (): User => {
    const user = mockService.getSessionUser();
    if (!user) throw new DemoServiceError('Phiên đăng nhập đã kết thúc.');
    return user;
  },
  logout: async () => {
    currentUserId = null;
  },

  // Maintenance & System Summary
  isMaintenanceMode: async () => maintenanceMode,
  setMaintenanceMode: async (enabled: boolean) => {
    await mockDelay();
    maintenanceMode = enabled;
    return enabled;
  },
  getDashboardSummary: async (): Promise<AdminDashboardSummary> => {
    await mockDelay();
    const difficultyCounts: Record<QuestionDifficulty, number> = {
      [QUESTION_DIFFICULTY.EASY]: 0,
      [QUESTION_DIFFICULTY.MEDIUM]: 0,
      [QUESTION_DIFFICULTY.HARD]: 0,
      [QUESTION_DIFFICULTY.VERY_HARD]: 0,
    };
    const questionTypeCounts: Record<QuestionType, number> = {
      [QUESTION_TYPE.MCQ]: 0,
      [QUESTION_TYPE.MULTI_CHOICE]: 0,
      [QUESTION_TYPE.TRUE_FALSE]: 0,
      [QUESTION_TYPE.ESSAY]: 0,
      [QUESTION_TYPE.FILL_BLANK]: 0,
    };
    for (const q of questionsStore) {
      if (difficultyCounts[q.difficulty] !== undefined) difficultyCounts[q.difficulty]++;
      if (questionTypeCounts[q.type] !== undefined) questionTypeCounts[q.type]++;
    }
    return {
      totalUsers: usersStore.length,
      activeUsers: usersStore.filter((u) => u.isActive && !u.isArchived).length,
      pendingApprovals: usersStore.filter((u) => u.approvalStatus === 'PENDING').length,
      totalClasses: classesStore.length,
      activeClasses: classesStore.filter((c) => !c.isDeleted).length,
      totalSyllabi: syllabiStore.length,
      totalQuestions: questionsStore.length,
      totalAssessments: assessmentsStore.length,
      publishedAssessments: assessmentsStore.filter((a) => a.status === ASSESSMENT_STATUS.PUBLISHED).length,
      totalSubmissions: submissionsStore.length,
      pendingAppeals: appealsStore.filter((a) => a.status === APPEAL_STATUS.PENDING).length,
      difficultyCounts,
      questionTypeCounts,
    };
  },

  // Users
  previewTeacherImport: async (fields: string[][]) => {
    await mockDelay();
    return previewTeachers(fields);
  },
  confirmTeacherImport: async (fields: string[][]) => {
    await mockDelay();
    const preview = previewTeachers(fields);
    if (!preview.length || preview.some((row) => row.errors.length)) throw new DemoServiceError('Danh sách đã thay đổi hoặc còn dòng lỗi.');
    const imported = preview.map((row): User => ({
      id: crypto.randomUUID(), username: row.username, email: row.email, fullName: row.fields[0],
      role: ROLE.TEACHER, approvalStatus: 'PENDING', isEmailVerified: false, isActive: false,
      createdAt: new Date().toISOString(),
    }));
    usersStore = [...imported, ...usersStore];
    mockService.addAuditLog({ action: 'IMPORT_TEACHERS', entityType: 'USER', entityId: crypto.randomUUID(), details: `Đã nhập ${imported.length} tài khoản chờ kích hoạt.` });
    return imported.length;
  },
  getUsers: async () => {
    await mockDelay();
    return usersStore.map(sanitizeUser);
  },
  getUserById: async (id: string) => {
    await mockDelay();
    const found = usersStore.find((u) => u.id === id);
    return found ? sanitizeUser(found) : null;
  },
  checkEmailExists: async (email: string, excludeUserId?: string): Promise<boolean> => {
    await mockDelay();
    return emailExists(email, excludeUserId);
  },
  approveUser: async (id: string) => {
    await mockDelay();
    usersStore = usersStore.map((u) =>
      u.id === id ? { ...u, approvalStatus: 'APPROVED', isActive: true, rejectionReason: undefined } : u
    );
    return usersStore.find((u) => u.id === id) || null;
  },
  rejectUser: async (id: string, reason: string) => {
    await mockDelay();
    usersStore = usersStore.map((u) =>
      u.id === id ? { ...u, approvalStatus: 'REJECTED', rejectionReason: reason, isActive: false } : u
    );
    return usersStore.find((u) => u.id === id) || null;
  },
  suspendUser: async (id: string, reason: string) => {
    await mockDelay();
    usersStore = usersStore.map((u) =>
      u.id === id ? { ...u, approvalStatus: 'SUSPENDED', rejectionReason: reason, isActive: false } : u
    );
    return usersStore.find((u) => u.id === id) || null;
  },
  registerStudent: async (data: {
    fullName: string;
    email: string;
    password: string;
  }) => {
    await mockDelay();
    const newUser: MockUserRecord = {
      id: `user-student-${Date.now()}`,
      username: data.email.split('@')[0],
      fullName: data.fullName,
      email: data.email,
      role: ROLE.STUDENT,
      approvalStatus: 'APPROVED',
      password: data.password,
      isEmailVerified: true,
      isActive: true,
      status: 'Đang học',
      createdAt: new Date().toISOString(),
    };
    usersStore.unshift(newUser);
    return sanitizeUser(newUser);
  },
  createTeacher: async (data: {
    fullName: string;
    email: string;
    department?: string;
    academicTitle?: string;
    phoneNumber?: string;
  }) => {
    await mockDelay();
    const caller = mockService.getCurrentUser();
    if (caller.role !== ROLE.ADMIN || emailExists(data.email)) {
      throw new DemoServiceError('Không thể cấp tài khoản với email này.');
    }
    const temporaryPassword = `Aa1-${crypto.randomUUID()}`;
    const newTeacher: MockUserRecord = {
      id: `user-teacher-${Date.now()}`,
      username: data.email.split('@')[0],
      fullName: data.fullName,
      email: data.email,
      role: ROLE.TEACHER,
      department: data.department,
      academicTitle: data.academicTitle,
      password: temporaryPassword,
      phoneNumber: data.phoneNumber,
      approvalStatus: 'APPROVED',
      isEmailVerified: true,
      isActive: true,
      status: 'Đang công tác',
      createdAt: new Date().toISOString(),
    };
    usersStore.unshift(newTeacher);
    const { password: _password, ...account } = newTeacher;
    return { account, temporaryPassword };
  },
  createUser: async (user: Omit<User, 'id' | 'createdAt'>) => {
    await mockDelay();
    if (mockService.getCurrentUser().role !== ROLE.ADMIN || user.role === ROLE.ADMIN) {
      throw new DemoServiceError('Chỉ cấp tài khoản sinh viên hoặc giảng viên.');
    }
    const newUser: User = {
      ...user,
      id: `user-${Date.now()}`,
      approvalStatus: user.approvalStatus || 'APPROVED',
      isEmailVerified: user.isEmailVerified ?? true,
      createdAt: new Date().toISOString(),
    };
    usersStore.unshift(newUser);
    return newUser;
  },
  updateUser: async (id: string, updates: Partial<User>) => {
    await mockDelay();
    if (updates.avatarUrl !== undefined) throw new DemoServiceError('Ảnh đại diện cần được cập nhật bằng tệp tải lên.');
    const caller = mockService.getCurrentUser();
    const target = usersStore.find((entry) => entry.id === id);
    if (!target || (caller.id !== id && (caller.role !== ROLE.ADMIN || target.role === ROLE.ADMIN))) {
      throw new DemoServiceError('Bạn không có quyền cập nhật tài khoản này.');
    }
    const protectedValues = caller.id === id
      ? { email: target.email, username: target.username, approvalStatus: target.approvalStatus, isActive: target.isActive }
      : {};
    usersStore = usersStore.map((u) => (u.id === id ? { ...u, ...updates, ...protectedValues, role: target.role } : u));
    return usersStore.find((u) => u.id === id) || null;
  },
  updateAvatar: async (id: string, file: File | null) => {
    const avatarUrl = file ? await mockImageFile(file) : undefined;
    await mockDelay();
    const user = mockService.getCurrentUser();
    if (user.id !== id) throw new DemoServiceError('Bạn chỉ có thể cập nhật ảnh đại diện của mình.');
    const updated = { ...user, avatarUrl };
    usersStore = usersStore.map((entry) => entry.id === id ? updated : entry);
    return updated;
  },
  setUserArchived: async (id: string, archived: boolean) => {
    await mockDelay();
    const caller = mockService.getCurrentUser();
    const target = usersStore.find((entry) => entry.id === id);
    if (caller.role !== ROLE.ADMIN || !target || target.role === ROLE.ADMIN) {
      throw new DemoServiceError('Không có quyền thay đổi trạng thái lưu trữ của tài khoản.');
    }
    const updated = { ...target, isArchived: archived };
    usersStore = usersStore.map((entry) => entry.id === id ? updated : entry);
    mockService.addAuditLog({ action: archived ? 'ARCHIVE_USER' : 'RESTORE_USER', entityType: 'USER', entityId: id, details: target.email });
    return updated;
  },
  resetUserCredentials: async (id: string) => {
    await mockDelay();
    const caller = mockService.getCurrentUser();
    const target = usersStore.find((entry) => entry.id === id);
    if (caller.role !== ROLE.ADMIN || !target || target.role === ROLE.ADMIN || target.isArchived ||
        !target.isEmailVerified || !target.isActive) {
      throw new DemoServiceError('Tài khoản chưa đủ điều kiện khôi phục.');
    }
    await mockService.requestPasswordReset(target.email);
    mockService.addAuditLog({ action: 'REQUEST_USER_PASSWORD_RESET', entityType: 'USER', entityId: id, details: target.email });
    return { email: target.email, state: 'QUEUED_IN_DEMO' as const };
  },
  deleteUser: async (id: string, reason: string) => {
    await mockDelay();
    const caller = mockService.getCurrentUser();
    const target = usersStore.find((entry) => entry.id === id);
    const hasReferences = membersStore.some((member) => member.userId === id) ||
      classesStore.some((entry) => entry.teacherId === id) ||
      assessmentsStore.some((entry) => entry.createdBy === id || entry.createdBy === target?.fullName) ||
      submissionsStore.some((entry) => entry.studentId === id) ||
      appealsStore.some((entry) => entry.studentId === id);
    if (caller.role !== ROLE.ADMIN || !target?.isArchived || target.role === ROLE.ADMIN ||
        target.isEmailVerified || target.approvalStatus !== 'PENDING' || hasReferences || !reason.trim()) {
      throw new DemoServiceError('Chỉ xóa tài khoản đã lưu trữ, chưa kích hoạt và chưa có dữ liệu nghiệp vụ.');
    }
    usersStore = usersStore.filter((entry) => entry.id !== id);
    mockService.addAuditLog({ action: 'DELETE_USER', entityType: 'USER', entityId: id, details: reason.trim() });
    return true;
  },

  // Classes
  getClasses: async (): Promise<ClassRoom[]> => {
    await mockDelay();
    const user = mockService.getCurrentUser();
    if (user.role === ROLE.STUDENT) return mockService.getStudentClasses();
    return classesStore.filter((entry) => user.role === ROLE.ADMIN || entry.teacherId === user.id).map((entry) => ({
      ...entry,
      memberCount: membersStore.filter((member) => member.classId === entry.id && member.role === 'STUDENT' && !member.isDeleted).length,
      assessmentCount: assessmentsStore.filter((assessment) => assessment.classId === entry.id).length,
    }));
  },
  getClassById: async (id: string) => {
    await mockDelay();
    const user = mockService.getCurrentUser();
    return classesStore.find((entry) => entry.id === id && (user.role === ROLE.ADMIN ||
      user.id === entry.teacherId || hasStudentMembership(entry.id))) ?? null;
  },
  createClass: async (cls: Omit<ClassRoom, 'id' | 'createdAt' | 'memberCount' | 'assessmentCount'>) => {
    await mockDelay();
    const teacher = mockService.getCurrentUser();
    if (teacher.role !== ROLE.TEACHER) throw new DemoServiceError('Chỉ giảng viên có thể tạo lớp.');
    const syllabus = syllabiStore.find((entry) => entry.id === cls.syllabusId);
    if (!syllabus) throw new DemoServiceError('Hãy chọn một phiên bản đề cương có sẵn.');
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let joinCode: string;
    do {
      joinCode = Array.from(crypto.getRandomValues(new Uint8Array(7)), (value) => alphabet[value % alphabet.length]).join('');
    } while (classesStore.some((entry) => entry.joinCode === joinCode));
    const newClass: ClassRoom = {
      ...cls, joinCode, teacherId: teacher.id, teacherName: teacher.fullName,
      id: `cls-${Date.now()}`,
      memberCount: 0,
      assessmentCount: 0,
      createdAt: new Date().toISOString(),
    };
    classesStore.unshift(newClass);
    return newClass;
  },
  updateClass: async (id: string, updates: Partial<ClassRoom>) => {
    await mockDelay();
    const classroom = teacherClass(id);
    if (classroom.isDeleted) throw new DemoServiceError('Không thể chỉnh sửa lớp đã lưu trữ.');
    if (updates.syllabusId && !syllabiStore.some((entry) => entry.id === updates.syllabusId)) throw new ApiError('SYLLABUS_UNAVAILABLE');
    if (updates.syllabusId && updates.syllabusId !== classroom.syllabusId &&
        assessmentsStore.some((entry) => entry.classId === id)) {
      throw new DemoServiceError('Chỉ có thể đổi đề cương trước khi lớp có bài đánh giá.');
    }
    classesStore = classesStore.map((c) => (c.id === id ? { ...c, ...updates } : c));
    return classesStore.find((c) => c.id === id) || null;
  },
  regenerateJoinCode: async (id: string): Promise<ClassRoom> => {
    await mockDelay();
    const classroom = teacherClass(id);
    if (classroom.isDeleted) throw new DemoServiceError('Chỉ có thể đổi mã tham gia cho lớp đang hoạt động.');
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let nextCode: string;
    do {
      nextCode = Array.from(crypto.getRandomValues(new Uint8Array(7)), (value) => alphabet[value % alphabet.length]).join('');
    } while (nextCode === classroom.joinCode || classesStore.some((entry) => entry.joinCode === nextCode));
    const updated: ClassRoom = { ...classroom, joinCode: nextCode };
    classesStore = classesStore.map((c) => (c.id === id ? updated : c));
    mockService.addAuditLog({
      action: 'CLASS_JOIN_CODE_REGENERATED',
      entityType: 'CLASSROOM',
      entityId: id,
      details: JSON.stringify({ classCode: classroom.code, previousJoinCode: classroom.joinCode, joinCode: nextCode }),
    });
    return updated;
  },
  deleteClass: async (id: string) => {
    await mockDelay();
    teacherClass(id);
    if (assessmentsStore.some((assessment) => assessment.classId === id &&
        assessment.status === ASSESSMENT_STATUS.PUBLISHED && isExamOpen(assessment))) {
      throw new DemoServiceError('Không thể lưu trữ lớp khi còn ca thi đang mở.');
    }
    classesStore = classesStore.map((entry) => entry.id === id
      ? { ...entry, isDeleted: true, deletedAt: new Date().toISOString() } : entry);
    return true;
  },
  restoreClass: async (id: string) => {
    await mockDelay();
    teacherClass(id);
    if (assessmentsStore.some((assessment) => assessment.classId === id &&
        assessment.status === ASSESSMENT_STATUS.PUBLISHED && isExamOpen(assessment))) {
      throw new DemoServiceError('Không thể khôi phục lớp khi còn ca thi đang mở.');
    }
    classesStore = classesStore.map((entry) => entry.id === id
      ? { ...entry, isDeleted: false, deletedAt: undefined } : entry);
    return true;
  },

  // Class Members
  getClassMembers: async (classId?: string, includeDeleted: boolean = true) => {
    await mockDelay();
    const allowed = new Set((await mockService.getClasses()).map((entry) => entry.id));
    return membersStore.filter((member) => allowed.has(member.classId) && (!classId || member.classId === classId) &&
      (includeDeleted || !member.isDeleted));
  },
  getStudentClasses: async (): Promise<ClassRoom[]> => {
    await mockDelay();
    return classesStore.filter((entry) => hasStudentMembership(entry.id)).map((entry) => ({
      ...entry,
      memberCount: membersStore.filter((member) => member.classId === entry.id && !member.isDeleted).length,
      assessmentCount: studentAssessments().filter((assessment) => assessment.classId === entry.id).length,
    }));
  },
  joinClass: async (code: string) => {
    await mockDelay();
    const user = mockService.getCurrentUser();
    const normalized = code.trim().toUpperCase();
    const classroom = classesStore.find((entry) => !entry.isDeleted && entry.joinCode?.toUpperCase() === normalized);
    if (user.role !== ROLE.STUDENT || !classroom) throw new DemoServiceError('Mã tham gia không hợp lệ.');
    requireEditableGradebook(classroom.id);
    const existing = membersStore.find((member) => member.classId === classroom.id && member.userId === user.id);
    if (existing) throw new DemoServiceError(existing.isDeleted
      ? 'Hãy liên hệ giảng viên để khôi phục tư cách thành viên.'
      : 'Bạn đã có tư cách thành viên trong lớp này.');
    membersStore.unshift({
      id: crypto.randomUUID(), classId: classroom.id, userId: user.id, fullName: user.fullName,
      email: user.email, role: 'STUDENT', isBanned: false, joinedAt: new Date().toISOString(),
    });
    return classroom;
  },
  addClassMember: async (member: Omit<ClassMember, 'id' | 'joinedAt'>) => {
    await mockDelay();
    const classroom = teacherClass(member.classId);
    if (classroom.isDeleted) {
      throw new DemoServiceError('Không thể chỉnh sửa lớp đã lưu trữ.');
    }
    requireEditableGradebook(member.classId);
    const normalizedEmail = member.email.trim().toLowerCase();
    const account = usersStore.find((entry) => entry.email.toLowerCase() === normalizedEmail);
    if (!account) {
      throw new DemoServiceError('Không tìm thấy tài khoản sinh viên cho email này.');
    }
    if (account.role !== ROLE.STUDENT || !account.isActive || account.isArchived) {
      throw new DemoServiceError('Tài khoản này không phải sinh viên đủ điều kiện ghi danh.');
    }
    const existing = membersStore.find((entry) => entry.classId === member.classId && entry.userId === account.id);
    if (existing) {
      throw new DemoServiceError(
        existing.isDeleted
          ? 'Sinh viên đã bị xóa mềm khỏi lớp. Hãy dùng thao tác Khôi phục trong danh sách thành viên.'
          : 'Sinh viên đã có hồ sơ thành viên trong lớp.'
      );
    }
    const newMember: ClassMember = {
      ...member, userId: account.id, fullName: account.fullName, email: account.email,
      id: `mem-${Date.now()}`,
      joinedAt: new Date().toISOString().split('T')[0],
      isBanned: false,
      isGlobalBanned: false,
      isDeleted: false,
      submissionCount: 0,
    };
    membersStore.push(newMember);
    return newMember;
  },
  removeClassMember: async (id: string) => {
    await mockDelay();
    requireMutableMember(id, true);
    membersStore = membersStore.map((member) => member.id === id
      ? { ...member, isDeleted: true, deletedAt: new Date().toISOString() } : member);
    return true;
  },
  restoreClassMember: async (id: string) => {
    await mockDelay();
    requireMutableMember(id, false);
    membersStore = membersStore.map((member) => member.id === id
      ? { ...member, isDeleted: false, isBanned: false, deletedAt: undefined } : member);
    return true;
  },
  previewRoster: async (classId: string, emails: string[]) => {
    await mockDelay();
    return checkRoster(classId, emails).map(({ student, ...row }) => ({ ...row, name: student?.fullName }));
  },
  confirmRoster: async (classId: string, emails: string[]) => {
    await mockDelay();
    const rows = checkRoster(classId, emails);
    if (!rows.length || rows.some((row) => row.error)) throw new DemoServiceError('Danh sách có lỗi. Hãy xem trước và kiểm tra lại.');
    const created = rows.flatMap(({ student }) => student ? [{
      id: crypto.randomUUID(), classId, userId: student.id, fullName: student.fullName, email: student.email,
      role: 'STUDENT' as const, isBanned: false, joinedAt: new Date().toISOString(),
    }] : []);
    membersStore = [...membersStore, ...created];
    return created.length;
  },
  getMemberStudentStats: async (memberId: string) => {
    await mockDelay();
    const member = membersStore.find((entry) => entry.id === memberId && entry.role === 'STUDENT' && !entry.isDeleted);
    if (!member) throw new DemoServiceError('Không tìm thấy sinh viên đang thuộc lớp.');
    const classroom = teacherClass(member.classId);
    const report = classAnalyticsFor(classroom, [member], false);
    return { member, progress: report.students[0], cloThreshold: report.policy.cloThreshold };
  },
  // Syllabi
  getSyllabi: async () => {
    await mockDelay();
    return structuredClone(syllabiStore.filter((entry) => canReadSyllabus(entry.id)));
  },
  getSyllabusById: async (id: string) => {
    await mockDelay();
    return canReadSyllabus(id) ? structuredClone(syllabiStore.find((s) => s.id === id) ?? null) : null;
  },
  createSyllabus: async (data: Omit<Syllabus, 'id' | 'createdAt' | 'updatedAt' | 'lessonCount'>) => {
    await mockDelay();
    requireRole(ROLE.TEACHER, 'Chỉ giảng viên được thực hiện thao tác này.');
    validateSyllabus(data);
    if (syllabiStore.some((entry) => normalizeCode(entry.code) === normalizeCode(data.code))) {
      throw new DemoServiceError('Mã học phần đã có đề cương. Hãy tạo phiên bản từ đề cương hiện có.');
    }
    const newSyllabus: Syllabus = {
      ...data,
      code: normalizeCode(data.code),
      learningObjectives: data.learningObjectives.map((entry) => ({ ...entry, id: entry.id || crypto.randomUUID(), code: normalizeCode(entry.code) })),
      id: crypto.randomUUID(),
      lessonCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    syllabiStore.unshift(newSyllabus);
    return newSyllabus;
  },
  updateSyllabus: async (id: string, data: Partial<Syllabus>) => {
    await mockDelay();
    requireRole(ROLE.TEACHER, 'Chỉ giảng viên được thực hiện thao tác này.');
    const current = syllabiStore.find((entry) => entry.id === id);
    if (!current) throw new ApiError('SYLLABUS_UNAVAILABLE');
    const next = { ...current, ...data, id, versionOf: current.versionOf, updatedAt: new Date().toISOString() };
    validateSyllabus(next);
    next.code = normalizeCode(next.code);
    next.learningObjectives = next.learningObjectives.map((entry) => {
      const code = normalizeCode(entry.code);
      return { ...entry, code, id: entry.id || current.learningObjectives.find((item) => normalizeCode(item.code) === code)?.id || crypto.randomUUID() };
    });
    const family = current.versionOf ?? current.id;
    if (syllabiStore.some((entry) => (entry.versionOf ?? entry.id) !== family &&
        normalizeCode(entry.code) === normalizeCode(next.code))) throw new DemoServiceError('Mã học phần đã được sử dụng.');
    if (classesStore.some((entry) => entry.syllabusId === id)) {
      const revision = Math.max(...syllabiStore.filter((entry) => (entry.versionOf ?? entry.id) === family)
        .map((entry) => entry.revision ?? 1)) + 1;
      const version = { ...structuredClone(next), id: crypto.randomUUID(), versionOf: family, revision, createdAt: next.updatedAt };
      const codes = new Set(version.learningObjectives.map((entry) => normalizeCode(entry.code)));
      const copied = lessonsStore.filter((entry) => entry.syllabusId === id).map((entry) => ({
        ...structuredClone(entry), id: crypto.randomUUID(), inheritedFromLessonId: entry.id, syllabusId: version.id, syllabusName: version.name,
        cloIds: entry.cloIds?.filter((code) => codes.has(normalizeCode(code))),
      }));
      version.lessonCount = copied.length;
      lessonsStore.push(...copied);
      syllabiStore.unshift(version);
      return version;
    }
    syllabiStore = syllabiStore.map((entry) => entry.id === id ? next : entry);
    return next;
  },
  deleteSyllabus: async (id: string) => {
    await mockDelay();
    requireRole(ROLE.TEACHER, 'Chỉ giảng viên được thực hiện thao tác này.');
    if (classesStore.some((entry) => entry.syllabusId === id) || lessonsStore.some((entry) => entry.syllabusId === id) ||
        syllabiStore.some((entry) => entry.versionOf === id)) {
      throw new DemoServiceError('Đề cương đang được lớp, bài giảng hoặc phiên bản khác sử dụng.');
    }
    syllabiStore = syllabiStore.filter((entry) => entry.id !== id);
    return true;
  },

  // Lessons
  getLessons: async (syllabusId?: string) => {
    await mockDelay();
    return structuredClone(lessonsStore.filter((lesson) =>
      (!syllabusId || lesson.syllabusId === syllabusId) && canReadSyllabus(lesson.syllabusId))
      .sort((first, second) => first.orderIndex - second.orderIndex));
  },
  getLessonById: async (id: string) => {
    await mockDelay();
    const lesson = lessonsStore.find((entry) => entry.id === id);
    return lesson && canReadSyllabus(lesson.syllabusId) ? structuredClone(lesson) : null;
  },
  createLesson: async (lesson: Omit<Lesson, 'id' | 'createdAt' | 'questionCount'>) => {
    await mockDelay();
    requireRole(ROLE.TEACHER, 'Chỉ giảng viên được tạo chủ đề.');
    const newLesson: Lesson = {
      ...lesson, ...validateLesson(lesson), title: lesson.title.trim(),
      id: crypto.randomUUID(), questionCount: 0, createdAt: new Date().toISOString(),
    };
    lessonsStore.push(newLesson);
    syllabiStore = syllabiStore.map((entry) => entry.id === lesson.syllabusId
      ? { ...entry, lessonCount: lessonsStore.filter((item) => item.syllabusId === entry.id).length } : entry);
    return structuredClone(newLesson);
  },
  updateLesson: async (id: string, updates: Partial<Lesson>) => {
    await mockDelay();
    requireRole(ROLE.TEACHER, 'Chỉ giảng viên được sửa chủ đề.');
    const current = lessonsStore.find((entry) => entry.id === id);
    if (!current) throw new DemoServiceError('Chủ đề không còn khả dụng.');
    if (updates.syllabusId && updates.syllabusId !== current.syllabusId) {
      throw new DemoServiceError('Không thể chuyển chủ đề sang đề cương khác khi chỉnh sửa.');
    }
    const next = { ...current, title: updates.title?.trim() ?? current.title, description: updates.description ?? current.description,
      content: updates.content ?? current.content, orderIndex: updates.orderIndex ?? current.orderIndex,
      cloIds: updates.cloIds ?? current.cloIds };
    const validated = { ...next, ...validateLesson(next, id) };
    lessonsStore = lessonsStore.map((entry) => entry.id === id ? validated : entry);
    return structuredClone(validated);
  },
  deleteLesson: async (id: string) => {
    await mockDelay();
    requireRole(ROLE.TEACHER, 'Chỉ giảng viên được xóa chủ đề.');
    const lesson = lessonsStore.find((entry) => entry.id === id);
    if (!lesson) return true;
    lessonsStore = lessonsStore.filter((entry) => entry.id !== id);
    questionsStore = questionsStore.map((question) => question.lessonId === id
      ? { ...question, lessonId: undefined, lessonTitle: undefined, cloId: undefined } : question);
    syllabiStore = syllabiStore.map((entry) => entry.id === lesson.syllabusId
      ? { ...entry, lessonCount: lessonsStore.filter((item) => item.syllabusId === entry.id).length } : entry);
    return true;
  },

  getQuestionLevels: async () => {
    await mockDelay();
    return [...levelsStore];
  },
  createQuestionLevel: async (level: Omit<QuestionLevel, 'id' | 'inUseCount'>) => {
    await mockDelay();
    const newLevel: QuestionLevel = {
      ...level,
      id: `lvl-${Date.now()}`,
      inUseCount: 0,
    };
    levelsStore.push(newLevel);
    return newLevel;
  },
  updateQuestionLevel: async (id: string, updates: Partial<QuestionLevel>) => {
    await mockDelay();
    levelsStore = levelsStore.map((lvl) => (lvl.id === id ? { ...lvl, ...updates } : lvl));
    return levelsStore.find((lvl) => lvl.id === id) || null;
  },
  deleteQuestionLevel: async (id: string) => {
    await mockDelay();
    const found = levelsStore.find((lvl) => lvl.id === id);
    if (found && found.inUseCount > 0) {
      throw new ApiError('QUESTION_LEVEL_IN_USE', { name: found.name, count: found.inUseCount });
    }
    levelsStore = levelsStore.filter((lvl) => lvl.id !== id);
    return true;
  },

  // Questions
  previewQuestionImport: async (fields: string[][], classId?: string) => {
    await mockDelay();
    return previewQuestions(fields, classId);
  },
  confirmQuestionImport: async (fields: string[][], classId?: string) => {
    await mockDelay();
    const preview = previewQuestions(fields, classId);
    if (!preview.length || preview.some((row) => row.errors.length)) throw new DemoServiceError('Dữ liệu đã thay đổi hoặc còn dòng lỗi. Hãy chọn lại CSV.');
    const now = new Date().toISOString();
    const imported = preview.flatMap((row): Question[] => {
      if (!row.difficulty) return [];
      const [content, optionA, optionB, answer] = row.fields;
      return [{
        id: crypto.randomUUID(), content, type: QUESTION_TYPE.MCQ, difficulty: row.difficulty,
        lessonId: row.lessonId, cloId: row.cloId,
        options: [optionA, optionB].map((text, index) => ({
          id: crypto.randomUUID(), text, isCorrect: ['A', 'B'][index] === answer.toUpperCase(),
        })),
        createdAt: now, updatedAt: now,
      }];
    });
    questionsStore = [...imported, ...questionsStore];
    return imported.length;
  },
  getQuestions: async (filter?: { type?: string; difficulty?: string; lessonId?: string }) => {
    await mockDelay();
    if (mockService.getCurrentRole() === ROLE.STUDENT) throw new DemoServiceError('Bạn không có quyền truy cập ngân hàng câu hỏi.');
    let result = [...questionsStore];
    if (filter?.type) {
      result = result.filter((q) => q.type === filter.type);
    }
    if (filter?.difficulty) {
      result = result.filter((q) => q.difficulty === filter.difficulty);
    }
    if (filter?.lessonId) {
      result = result.filter((q) => q.lessonId === filter.lessonId);
    }
    return result;
  },
  getQuestionById: async (id: string) => {
    await mockDelay();
    if (mockService.getCurrentRole() === ROLE.STUDENT) throw new DemoServiceError('Bạn không có quyền xem đáp án trong ngân hàng.');
    return questionsStore.find((q) => q.id === id) || null;
  },
  getBlueprintSuggestion: async (classId: string) => {
    await mockDelay();
    teacherClass(classId);
    const official = assessmentsStore.filter((entry) => entry.classId === classId && entry.gradesPublishedAt)
      .sort((a, b) => Date.parse(b.gradesPublishedAt!) - Date.parse(a.gradesPublishedAt!));
    for (const exam of official) {
      const papers = submissionsStore.filter((paper) => paper.assessmentId === exam.id && paper.gradingStatus === GRADING_STATUS.GRADED);
      const frozen = getAssessmentQuestions(exam);
      const tally = new Map<string, { earned: number; possible: number }>();
      for (const paper of papers) {
        for (const answer of paper.answers) {
          const level = frozen.find((item) => item.id === answer.questionId)?.difficulty;
          if (!level || answer.pointsAwarded == null || answer.maxPoints <= 0) continue;
          const current = tally.get(level) ?? { earned: 0, possible: 0 };
          current.earned += answer.pointsAwarded;
          current.possible += answer.maxPoints;
          tally.set(level, current);
        }
      }
      if (tally.size) return { examTitle: exam.title, sample: papers.length,
        levels: [...tally].map(([level, result]) => ({ level, attainment: Math.min(1, result.earned / result.possible) })) };
    }
    return null;
  },
  getExamQuestionScope: async (classId: string): Promise<ExamQuestionScope> => {
    await mockDelay();
    return examQuestionScope(classId);
  },
  generateExamPreview: async (request: ExamGenerationRequest): Promise<ExamGenerationPreview> => {
    await mockDelay();
    const scope = examQuestionScope(request.classId);
    if (scope.syllabus?.id !== request.syllabusId) throw new DemoServiceError('Đề cương của lớp đã thay đổi. Hãy tải lại phạm vi câu hỏi.');
    if (!request.quotas.length || request.quotas.some((row) => !Number.isInteger(row.count) || row.count < 1) ||
        request.quotas.reduce((count, row) => count + row.count, 0) > 200) {
      throw new DemoServiceError('Ma trận cần từ 1 đến 200 câu.');
    }
    if (request.quotas.some((row) => (row.lessonId && !scope.lessons.some((lesson) => lesson.id === row.lessonId)) ||
        (row.clo && !scope.syllabus?.learningObjectives.some((clo) => clo.code === row.clo)))) {
      throw new DemoServiceError('Bài học hoặc CLO đã thay đổi. Hãy tải lại phạm vi câu hỏi.');
    }
    const excluded = new Set(request.excludedQuestionIds);
    const pool = scope.questions.filter((question) => !excluded.has(question.id));
    for (let index = pool.length - 1; index > 0; index -= 1) {
      const swap = Math.floor(Math.random() * (index + 1));
      [pool[index], pool[swap]] = [pool[swap], pool[index]];
    }
    const { questions, missing, groupByQuestionId } = assignExamQuestions(request.quotas, pool,
      (question) => scope.placements[question.id]?.clo, (question) => scope.placements[question.id]?.lessonId);
    return { questions, missing, groupByQuestionId };
  },
  createQuestion: async (question: Omit<Question, 'id' | 'createdAt' | 'updatedAt'>, image?: File | null) => {
    if (question.imageUrl !== undefined || question.imageName !== undefined) throw new DemoServiceError('Hãy tải tệp ảnh minh họa lên.');
    requireRole(ROLE.TEACHER, 'Chỉ giảng viên có thể tạo câu hỏi.');
    if (image && !question.imageAlt?.trim()) throw new DemoServiceError('Hãy mô tả nội dung ảnh.');
    const imageUrl = image ? await mockImageFile(image) : undefined;
    await mockDelay();
    requireRole(ROLE.TEACHER, 'Chỉ giảng viên có thể tạo câu hỏi.');
    const newQ: Question = {
      ...question,
      imageUrl, imageName: image?.name, imageAlt: image ? question.imageAlt?.trim() : undefined,
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    validateBankQuestion(newQ);
    questionsStore.unshift(newQ);
    return newQ;
  },
  updateQuestion: async (id: string, updates: Partial<Question>, image?: File | null) => {
    if ('imageUrl' in updates || 'imageName' in updates) throw new DemoServiceError('Hãy tải tệp ảnh minh họa lên.');
    requireRole(ROLE.TEACHER, 'Chỉ giảng viên có thể chỉnh sửa câu hỏi.');
    if (image && !updates.imageAlt?.trim()) throw new DemoServiceError('Hãy mô tả nội dung ảnh.');
    const imageUrl = image ? await mockImageFile(image) : undefined;
    await mockDelay();
    if (mockService.getCurrentRole() !== ROLE.TEACHER) throw new DemoServiceError('Chỉ giảng viên có thể chỉnh sửa câu hỏi.');
    const current = questionsStore.find((entry) => entry.id === id);
    if (!current) return null;
    const next = { ...current, ...updates, ...(image === undefined ? {} : { imageUrl, imageName: image?.name }),
      id, updatedAt: new Date().toISOString() };
    if (!next.imageUrl) next.imageAlt = undefined;
    validateBankQuestion(next);
    questionsStore = questionsStore.map((entry) => entry.id === id ? next : entry);
    return questionsStore.find((q) => q.id === id) || null;
  },
  deleteQuestion: async (id: string) => {
    await mockDelay();
    requireRole(ROLE.TEACHER, 'Chỉ giảng viên được thực hiện thao tác này.');
    const drafts = assessmentsStore.filter((entry) => entry.status === ASSESSMENT_STATUS.DRAFT && entry.questionIds.includes(id));
    if (drafts.length) throw new ApiError('QUESTION_IN_USE_IN_DRAFTS', { titles: drafts.map((entry) => entry.title).join(', ') });
    questionsStore = questionsStore.filter((q) => q.id !== id);
    return true;
  },

  // Secure Exam Questions for Taking (Sanitizes & strips isCorrect/rubrics to prevent FE cheating)
  getQuestionsForExam: async (assessmentId: string): Promise<Question[]> => {
    await mockDelay();
    const asm = studentAssessments().find((assessment) => assessment.id === assessmentId);
    const user = mockService.getCurrentUser();
    const attempt = getAttempts()[getAttemptKey(assessmentId, user.id)];
    if (!asm || !attempt || Date.now() >= Date.parse(attempt.cutoffAt) ||
        submissionsStore.some((entry) => entry.assessmentId === assessmentId && entry.studentId === user.id)) return [];
    const matched = attemptQuestions(asm, attempt);

    return matched.map((q) => ({
      ...q,
      // Strip isCorrect from options!
      options: q.type === QUESTION_TYPE.FILL_BLANK ? undefined : q.options?.map((opt) => ({
        id: opt.id,
        text: opt.text,
      })),
      rubricId: undefined,
      gradingConfig: undefined,
      explanation: undefined,
    })) as Question[];
  },

  // Assessments
  getMyAttempt: async (assessmentId: string) => {
    await mockDelay();
    const user = mockService.getCurrentUser();
    return user.role === ROLE.STUDENT ? getAttempts()[getAttemptKey(assessmentId, user.id)] ?? null : null;
  },
  startExam: async (assessmentId: string, pin?: string) => {
    await mockDelay();
    const assessment = studentAssessments().find((entry) => entry.id === assessmentId);
    const user = mockService.getCurrentUser();
    if (!assessment || classesStore.find((entry) => entry.id === assessment.classId)?.isDeleted) {
      throw new DemoServiceError('Bạn không có quyền làm bài thi này.');
    }
    if (submissionsStore.some((entry) => entry.assessmentId === assessmentId && entry.studentId === user.id)) {
      throw new DemoServiceError('Bài thi đã được nộp.');
    }
    const attempts = getAttempts();
    const key = getAttemptKey(assessmentId, user.id);
    const existing = attempts[key];
    if (existing) return existing;
    if (!isExamOpen(assessment) || !assessment.endTime || assessment.timeLimitMinutes <= 0) {
      throw new DemoServiceError('Ca thi chưa mở hoặc đã kết thúc.');
    }
    if (assessment.examPin && pin !== assessment.examPin) throw new DemoServiceError('Mã PIN không chính xác.');
    const start = Date.now();
    const cutoff = Math.min(Date.parse(assessment.endTime), start + assessment.timeLimitMinutes * 60_000);
    const attempt: ExamAttempt = {
      id: crypto.randomUUID(), assessmentId, studentId: user.id,
      startedAt: new Date(start).toISOString(), cutoffAt: new Date(cutoff).toISOString(),
      answers: {}, revision: 0,
    };
    attempts[key] = attempt;
    examPresence.set(key, attempt.startedAt);
    return attempt;
  },
  saveExamAnswers: async (assessmentId: string, revision: number, answers: Record<string, string>) => {
    await mockDelay();
    const user = mockService.getCurrentUser();
    const attempts = getAttempts();
    const key = getAttemptKey(assessmentId, user.id);
    const attempt = attempts[key];
    if (!attempt || !studentAssessments().some((entry) => entry.id === assessmentId) ||
        Date.now() >= Date.parse(attempt.cutoffAt) ||
        submissionsStore.some((entry) => entry.assessmentId === assessmentId && entry.studentId === user.id)) {
      throw new DemoServiceError('Lượt thi không còn nhận sửa đổi.');
    }
    if (revision <= attempt.revision) return attempt;
    const updated = { ...attempt, answers, revision, acceptedAt: new Date().toISOString() };
    attempts[key] = updated;
    examPresence.set(key, updated.acceptedAt);
    return updated;
  },
  getStudentAssessment: async (id: string) => {
    await mockDelay();
    const assessment = studentAssessments().find((entry) => entry.id === id);
    return assessment ? studentAssessmentSummary(assessment) : null;
  },
  getStudentAssessments: async () => {
    await mockDelay();
    return studentAssessments().map(studentAssessmentSummary);
  },
  getMySubmissions: async (): Promise<Submission[]> => {
    await mockDelay();
    const user = mockService.getCurrentUser();
    if (user.role !== ROLE.STUDENT) return [];
    const availableIds = new Set(studentAssessments().map((assessment) => assessment.id));
    return submissionsStore
      .filter((entry) => entry.studentId === user.id && availableIds.has(entry.assessmentId))
      .map((entry) => {
        const assessment = assessmentsStore.find((item) => item.id === entry.assessmentId);
        const official = Boolean(assessment?.gradesPublishedAt);
        return {
          ...entry,
          score: official ? entry.score : null,
          originalScore: official ? entry.originalScore : undefined,
          overallFeedback: official ? entry.overallFeedback : undefined,
          answers: official && assessment && permitsPaperReview(assessment) ? entry.answers.map(({ correctAnswer, ...answer }) => ({
            ...answer, correctAnswer: permitsSolutions(assessment) ? correctAnswer : undefined,
          })) : [],
        };
      });
  },
  getGradeReleaseReadiness: async (id: string) => {
    await mockDelay();
    const assessment = requireManagedExam(id);
    const published = Boolean(assessment.gradesPublishedAt);
    const open = !assessment.endTime || Date.parse(assessment.endTime) > Date.now();
    const locked = getGradebookSettings(assessment.classId).locked;
    closeExpiredAttempts(assessment);
    const papers = submissionsStore.filter((paper) => paper.assessmentId === id);
    const ungraded = papers.filter((paper) => paper.gradingStatus !== GRADING_STATUS.GRADED).length;
    const withoutSubmission = open || assessment.status !== ASSESSMENT_STATUS.PUBLISHED ? undefined : published ? assessment.absentStudentIds?.length : membersStore
      .filter((member) => member.classId === assessment.classId && member.role === ROLE.STUDENT && !member.isDeleted &&
        !papers.some((paper) => paper.studentId === member.userId)).length;
    return { published, open, locked, ungraded, withoutSubmission, draft: assessment.status !== ASSESSMENT_STATUS.PUBLISHED };
  },
  publishGrades: async (id: string) => {
    await mockDelay();
    const assessment = assessmentsStore.find((item) => item.id === id);
    if (!assessment || !teacherCanManage(assessment) || assessment.status !== ASSESSMENT_STATUS.PUBLISHED ||
        !assessment.endTime || !(Date.parse(assessment.endTime) <= Date.now())) {
      throw new DemoServiceError('Chỉ công bố điểm sau khi ca thi kết thúc.');
    }
    requireEditableGradebook(assessment.classId);
    if (assessment.gradesPublishedAt) return assessment;
    Object.values(getAttempts()).filter((attempt) => attempt.assessmentId === id).forEach((attempt) => {
      const user = usersStore.find((entry) => entry.id === attempt.studentId);
      if (user) finalizeAttempt(assessment, attempt, user.fullName);
    });
    if (submissionsStore.some((entry) => entry.assessmentId === id && entry.gradingStatus !== GRADING_STATUS.GRADED)) {
      throw new DemoServiceError('Cần chấm xong các bài nộp trước khi công bố điểm.');
    }
    const absentStudentIds = membersStore.filter((member) => member.classId === assessment.classId && member.role === ROLE.STUDENT && !member.isDeleted &&
      !submissionsStore.some((paper) => paper.assessmentId === assessment.id && paper.studentId === member.userId))
      .map((member) => member.userId);
    const published = { ...assessment, gradesPublishedAt: new Date().toISOString(), absentStudentIds };
    assessmentsStore = assessmentsStore.map((entry) => entry.id === id ? published : entry);
    for (const member of membersStore.filter((entry) => entry.classId === assessment.classId && !entry.isDeleted)) {
      notificationsStore.unshift({
        id: crypto.randomUUID(), recipientId: member.userId, recipientScope: 'STUDENTS',
        title: 'Đã công bố điểm', message: assessment.title, assessmentId: assessment.id,
        sentBy: mockService.getCurrentUser().id, createdAt: published.gradesPublishedAt,
      });
    }
    mockService.addAuditLog({
      action: 'PUBLISH_GRADES', entityType: 'ASSESSMENT', entityId: id, details: assessment.title,
    });
    return published;
  },
  getAssessments: async (classId?: string) => {
    await mockDelay();
    const user = mockService.getCurrentUser();
    const allowed = user.role === ROLE.STUDENT ? studentAssessments().map(studentAssessmentSummary)
      : assessmentsStore.filter((entry) => user.role === ROLE.ADMIN || teacherCanManage(entry));
    return allowed.filter((entry) => !classId || entry.classId === classId);
  },
  getAssessmentById: async (id: string) => {
    const assessments = await mockService.getAssessments();
    return assessments.find((entry) => entry.id === id) ?? null;
  },
  getAssessmentAuditTrail: async (id: string) => {
    await mockDelay();
    requireManagedExam(id);
    return structuredClone(auditLogsStore.filter((log) => log.entityType === 'ASSESSMENT' && log.entityId === id &&
      !log.action.includes('GRADE') && !log.action.includes('SUBMIT') && !log.action.includes('SCORE')));
  },
  getAuthoringQuestions: async (id: string) => {
    await mockDelay();
    const assessment = assessmentsStore.find((entry) => entry.id === id);
    return assessment && teacherCanManage(assessment) ? getAssessmentQuestions(assessment) : [];
  },
  getReleasedQuestions: async (id: string) => {
    await mockDelay();
    const user = mockService.getCurrentUser();
    const assessment = studentAssessments().find((entry) => entry.id === id);
    if (!assessment?.gradesPublishedAt || !permitsPaperReview(assessment) ||
        !submissionsStore.some((entry) => entry.assessmentId === id && entry.studentId === user.id)) return [];
    const attempt = getAttempts()[getAttemptKey(id, user.id)];
    const questions = attempt ? attemptQuestions(assessment, attempt) : getAssessmentQuestions(assessment);
    const showSolutions = permitsSolutions(assessment);
    return questions.map((question) => ({
      ...question, rubricId: undefined, gradingConfig: undefined,
      explanation: showSolutions ? question.explanation : undefined,
      options: !showSolutions && question.type === QUESTION_TYPE.FILL_BLANK ? undefined :
        question.options?.map((option) => ({ ...option, isCorrect: Boolean(showSolutions && option.isCorrect) })),
    }));
  },
  createAssessment: async (assessment: Omit<Assessment, 'id' | 'createdAt'>) => {
    await mockDelay();
    teacherClass(assessment.classId);
    requireEditableGradebook(assessment.classId);
    const newAsm: Assessment = {
      ...assessment, status: ASSESSMENT_STATUS.DRAFT, revision: 0,
      id: `asm-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    assessmentsStore.unshift(newAsm);
    mockService.addAuditLog({ action: 'CREATE_ASSESSMENT', entityType: 'ASSESSMENT', entityId: newAsm.id, details: newAsm.title });
    return newAsm;
  },
  updateAssessment: async (id: string, updates: Partial<Assessment>, expectedRevision?: number) => {
    await mockDelay();
    const assessment = requireDraft(id);
    if (expectedRevision !== undefined && (assessment.revision ?? 0) !== expectedRevision) {
      throw new DemoServiceError('Đề nháp đã thay đổi. Hãy mở lại phiên bản mới trước khi lưu.');
    }
    if (updates.classId && updates.classId !== assessment.classId) {
      teacherClass(updates.classId);
      requireEditableGradebook(updates.classId);
    }
    updates = { ...updates, status: ASSESSMENT_STATUS.DRAFT, gradesPublishedAt: undefined, revision: (assessment.revision ?? 0) + 1 };
    assessmentsStore = assessmentsStore.map((a) => (a.id === id ? { ...a, ...updates } : a));
    mockService.addAuditLog({ action: 'UPDATE_ASSESSMENT', entityType: 'ASSESSMENT', entityId: id, details: updates.title ?? assessment.title });
    return assessmentsStore.find((a) => a.id === id) || null;
  },
  duplicateAssessment: async (id: string) => {
    await mockDelay();
    const source = assessmentsStore.find((entry) => entry.id === id);
    if (!source || !teacherCanManage(source)) throw new DemoServiceError('Không tìm thấy đề trong lớp được phân công.');
    requireEditableGradebook(source.classId);
    const copy: Assessment = {
      ...structuredClone(source),
      id: crypto.randomUUID(), title: `${source.title} · Bản sao`, status: ASSESSMENT_STATUS.DRAFT,
      startTime: null, endTime: null, gradesPublishedAt: undefined, absentStudentIds: undefined, paperVersionId: undefined, revision: 0,
      createdAt: new Date().toISOString(), createdBy: mockService.getCurrentUser().id,
    };
    assessmentsStore.unshift(copy);
    return copy;
  },
  previewDraftImport: async (id: string, rows: DraftQuestionImportRow[]) => {
    await mockDelay();
    return previewDraftQuestions(requireDraft(id), rows);
  },
  confirmDraftImport: async (preview: DraftQuestionImportPreview) => {
    await mockDelay();
    const draft = requireDraft(preview.assessmentId);
    if (preview.revision !== (draft.revision ?? 0)) throw new DemoServiceError('Đề nháp đã thay đổi. Hãy tải lại và xem trước lần nữa.');
    const { rows } = previewDraftQuestions(draft, preview.rows);
    if (!rows.length || rows.some((row) => row.error)) throw new DemoServiceError('Cần sửa các dòng lỗi trước khi xác nhận.');
    const questionIds = [...draft.questionIds, ...rows.map((row) => row.questionId)];
    const questionPoints = { ...draft.questionPoints, ...Object.fromEntries(rows.map((row) => [row.questionId, row.points])) };
    const updated = { ...draft, questionIds, questionPoints, totalQuestions: questionIds.length, revision: preview.revision + 1 };
    assessmentsStore = assessmentsStore.map((entry) => entry.id === draft.id ? updated : entry);
    return updated;
  },
  publishAssessment: async (id: string, expectedRevision?: number) => {
    await mockDelay();
    const assessment = assessmentsStore.find((entry) => entry.id === id);
    if (!assessment) throw new DemoServiceError('Không tìm thấy đề thi.');
    if (!teacherCanManage(assessment)) throw new DemoServiceError('Bạn không phụ trách đề thi này.');
    if (assessment.status === ASSESSMENT_STATUS.PUBLISHED) return assessment;
    if (expectedRevision !== undefined && (assessment.revision ?? 0) !== expectedRevision) {
      throw new DemoServiceError('Đề nháp đã thay đổi sau khi rà soát.');
    }
    requireEditableGradebook(assessment.classId);
    if (assessment.examPin && !/^\d{6}$/.test(assessment.examPin)) throw new DemoServiceError('Mã PIN phải có đúng 6 chữ số.');
    const questions = getAssessmentQuestions(assessment);
    if (!assessment.startTime || !assessment.endTime ||
        !(Date.parse(assessment.startTime) < Date.parse(assessment.endTime))) {
      throw new DemoServiceError('Cần thiết lập giờ mở và giờ đóng ca thi hợp lệ.');
    }
    if (!Number.isInteger(assessment.timeLimitMinutes) || assessment.timeLimitMinutes < 5 ||
        assessment.timeLimitMinutes > 180 || ![10, 100].includes(assessment.maxScore)) {
      throw new DemoServiceError('Thời lượng phải từ 5 đến 180 phút. Thang điểm phải là 10 hoặc 100.');
    }
    if (questions.length === 0 || questions.length !== assessment.questionIds.length) {
      throw new DemoServiceError('Đề thi cần có đủ câu hỏi hợp lệ.');
    }
    if (new Set(assessment.questionIds).size !== assessment.questionIds.length) throw new DemoServiceError('Đề thi có câu hỏi trùng.');
    const eligibleIds = new Set(examQuestionScope(assessment.classId).questions.map((question) => question.id));
    if (questions.some((question) => !eligibleIds.has(question.id))) {
      throw new DemoServiceError('Có câu hỏi nằm ngoài phạm vi đề cương của lớp.');
    }
    questions.forEach(validateBankQuestion);
    const total = questions.reduce((sum, question) => sum + (question.points ?? 0), 0);
    if (questions.some((question) => !Number.isFinite(question.points) || (question.points ?? 0) <= 0) ||
        Math.abs(total - assessment.maxScore) > 0.0001) {
      throw new DemoServiceError('Tổng điểm câu hỏi phải bằng điểm tối đa của đề.');
    }
    const snapshot = questions.map(freezeQuestion);
    examQuestions.set(id, snapshot);
    assessmentsStore = assessmentsStore.map((entry) => entry.id === id
      ? { ...entry, status: ASSESSMENT_STATUS.PUBLISHED, paperVersionId: crypto.randomUUID(), maxAttempts: 1, latePolicy: undefined }
      : entry);
    // Add audit log
    const asm = assessmentsStore.find((a) => a.id === id);
    mockService.addAuditLog({
      action: 'PUBLISH_ASSESSMENT',
      entityType: 'ASSESSMENT',
      entityId: id,
      details: `Xuất bản đề thi "${asm?.title || id}". Cấu trúc đề thi đã được khóa bảo vệ.`,
    });
    return assessmentsStore.find((a) => a.id === id) || null;
  },
  deleteAssessment: async (id: string) => {
    await mockDelay();
    requireDraft(id);
    assessmentsStore = assessmentsStore.filter((a) => a.id !== id);
    return true;
  },

  // Writing Rubrics
  getRubrics: async () => {
    await mockDelay();
    return [...rubricsStore];
  },
  getRubricPresets: async (subjectId?: string): Promise<RubricPreset[]> => {
    await mockDelay();
    const presets = rubricsStore.map(toRubricPreset);
    if (subjectId) {
      return presets.filter((p) => !p.courseSubjectId || p.courseSubjectId === subjectId);
    }
    return presets;
  },
  getRubricById: async (id: string) => {
    await mockDelay();
    return rubricsStore.find((r) => r.id === id) || null;
  },
  createRubric: async (rubric: Omit<Rubric, 'id' | 'createdAt'>) => {
    await mockDelay();
    validateRubric(rubric.criteria);
    const newRubric: Rubric = {
      ...rubric,
      criteria: rubric.criteria.map((entry) => ({ ...entry, id: entry.id || crypto.randomUUID(),
        levels: entry.levels.map((level) => ({ ...level, id: level.id || crypto.randomUUID() })) })),
      id: `rubric-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    rubricsStore.push(newRubric);
    return newRubric;
  },
  updateRubric: async (id: string, updates: Partial<Rubric>) => {
    await mockDelay();
    const rubric = rubricsStore.find((entry) => entry.id === id);
    if (!rubric) return null;
    const next = { ...rubric, ...updates, id };
    validateRubric(next.criteria);
    next.criteria = next.criteria.map((entry) => ({ ...entry, id: entry.id || crypto.randomUUID(),
      levels: entry.levels.map((level) => ({ ...level, id: level.id || crypto.randomUUID() })) }));
    rubricsStore = rubricsStore.map((entry) => entry.id === id ? next : entry);
    return rubricsStore.find((r) => r.id === id) || null;
  },
  deleteRubric: async (id: string) => {
    await mockDelay();
    if (questionsStore.some((item) => (item.gradingConfig?.rubricId ?? item.rubricId) === id) ||
        assessmentsStore.some((item) => item.status === ASSESSMENT_STATUS.DRAFT && Object.values(item.questionRubrics ?? {}).includes(id))) {
      throw new DemoServiceError('Rubric còn được sử dụng trong câu hỏi hoặc đề nháp.');
    }
    rubricsStore = rubricsStore.filter((entry) => entry.id !== id);
    return true;
  },

  // Submissions & Grading
  getSubmissions: async (assessmentId?: string): Promise<Submission[]> => {
    await mockDelay();
    const user = mockService.getCurrentUser();
    if (user.role === ROLE.TEACHER) {
      assessmentsStore.filter((assessment) => (!assessmentId || assessment.id === assessmentId) && teacherCanManage(assessment))
        .forEach((assessment) => closeExpiredAttempts(assessment));
    }
    const permitted = user.role === ROLE.STUDENT ? await mockService.getMySubmissions()
      : submissionsStore.filter((entry) => user.role === ROLE.ADMIN ||
        assessmentsStore.some((assessment) => assessment.id === entry.assessmentId && teacherCanManage(assessment)));
    return permitted.filter((entry) => !assessmentId || entry.assessmentId === assessmentId);
  },
  getGradingPaper: async (submissionId: string) => {
    await mockDelay();
    const paper = submissionsStore.find((entry) => entry.id === submissionId);
    const assessment = assessmentsStore.find((entry) => entry.id === paper?.assessmentId);
    if (!paper || !assessment || !teacherCanManage(assessment)) return null;
    const attempt = getAttempts()[getAttemptKey(assessment.id, paper.studentId)];
    const questions = attempt ? attemptQuestions(assessment, attempt) : getAssessmentQuestions(assessment);
    const rubrics = questions.flatMap((question) => {
      const snapshot = question.gradingConfig?.rubricDetail;
      if (!snapshot) return rubricsStore.filter((entry) => entry.id === question.rubricId);
      return [{
        ...snapshot,
        description: snapshot.description ?? '',
        createdAt: snapshot.createdAt ?? assessment.createdAt,
        criteria: snapshot.criteria.map((criterion) => ({
          id: criterion.id, title: criterion.title ?? criterion.name, weightPercent: criterion.weightPercent,
          maxPoints: criterion.maxPoints ?? snapshot.totalMaxScore * criterion.weightPercent / 100,
          levels: (criterion.levels ?? []).map((level, index) => ({ ...level, id: level.id ?? String(index) })),
        })),
      }];
    });
    const locked = getGradebookSettings(assessment.classId).locked;
    return { paper, questions, rubrics, editable: !locked && !assessment.gradesPublishedAt,
      readOnlyReason: locked ? 'Sổ điểm đang khóa.' : assessment.gradesPublishedAt ? 'Điểm đã công bố.' : undefined };
  },
  getSubmissionById: async (id: string) => {
    await mockDelay();
    const visible = await mockService.getSubmissions();
    return visible.find((entry) => entry.id === id) ?? null;
  },
  createSubmission: async (submission: Omit<Submission, 'id' | 'submittedAt'>) => {
    await mockDelay();
    const newSub: Submission = {
      ...submission,
      id: `sub-${Date.now()}`,
      submittedAt: new Date().toISOString(),
    };
    const existingIndex = submissionsStore.findIndex(
      (s) => s.assessmentId === newSub.assessmentId && s.studentId === newSub.studentId
    );
    if (existingIndex >= 0) {
      submissionsStore[existingIndex] = newSub;
    } else {
      submissionsStore.unshift(newSub);
    }
    return newSub;
  },

  // Tamper-Proof Exam Submission (Scores and Answer Comparisons are handled on the server/mock layer)
  submitExam: async (assessmentId: string) => {
    await mockDelay();
    const user = mockService.getCurrentUser();
    const assessment = studentAssessments().find((entry) => entry.id === assessmentId);
    const attempt = getAttempts()[getAttemptKey(assessmentId, user.id)];
    if (!assessment || !attempt) throw new DemoServiceError('Không tìm thấy lượt thi của bạn.');
    return finalizeAttempt(assessment, attempt, user.fullName);
  },
  getGradebookAudit: async (classId: string) => {
    await mockDelay();
    teacherClass(classId);
    return auditLogsStore.filter((entry) => entry.entityType === 'GRADEBOOK' && entry.entityId === classId);
  },
  getGradebook: async (classId: string) => {
    await mockDelay();
    return gradebookFor(teacherClass(classId), getGradebookSettings(classId));
  },
  getMyGradebook: async (classId: string) => {
    await mockDelay();
    if (!hasStudentMembership(classId)) return null;
    const classroom = classesStore.find((entry) => entry.id === classId);
    if (!classroom) return null;
    const state = gradebookFor(classroom, getGradebookSettings(classId));
    const user = mockService.getCurrentUser();
    const own = state.rows.find((entry) => entry.studentId === user.id);
    if (!own) return null;
    const member = membersStore.find((entry) => entry.userId === user.id && entry.classId === classId && !entry.isDeleted && !entry.isBanned);
    const clo = member ? classAnalyticsFor(classroom, [member], false).students[0]?.clo ?? [] : [];
    return {
      scale: state.scale, clo,
      total: state.settings.locked && state.settings.publicTotal ? own.total : null,
      marks: state.gradeItems.filter((item) => state.settings.publicItems.includes(item.no))
        .map((item) => ({ ...item, score: own.marks[item.no] })),
    };
  },
  changeGradebook: async (classId: string, change: ClassGradebookChange) => {
    await mockDelay();
    const classroom = teacherClass(classId);
    const settings = getGradebookSettings(classId);
    const before = structuredClone(settings);
    const book = gradebookFor(classroom, settings);
    const target = 'item' in change ? book.gradeItems.find((item) => item.no === change.item) : undefined;
    if ('item' in change && change.item !== undefined && !target) throw new DemoServiceError('Không tìm thấy hạng mục điểm.');
    switch (change.type) {
      case 'MAP': {
        requireEditableGradebook(classId);
        const ids = [...new Set(change.assessmentIds)];
        const inUse = Object.entries(settings.mappings).some(([item, mapping]) =>
          Number(item) !== change.item && mapping.assessmentIds.some((id) => ids.includes(id)));
        if (inUse || ids.some((id) => !book.exams.some((exam) => exam.id === id)) ||
            (change.method === 'SINGLE' && ids.length > 1)) {
          throw new DemoServiceError('Chỉ gán bài cùng lớp đã có kết quả chính thức và chưa được gán vào hạng mục khác.');
        }
        if (ids.length && Object.values(settings.offlineMarks).some((marks) => marks[change.item] !== undefined)) {
          throw new DemoServiceError('Hạng mục đang dùng điểm nhập tay.');
        }
        settings.mappings[change.item] = { assessmentIds: ids, method: change.method };
        break;
      }
      case 'MARK': {
        requireEditableGradebook(classId);
        if (!book.rows.some((entry) => entry.studentId === change.studentId) ||
            settings.mappings[change.item]?.assessmentIds.length ||
            (change.score !== null && (!Number.isFinite(change.score) || change.score < 0 || change.score > book.scale))) {
          throw new DemoServiceError('Điểm hoặc hạng mục nhập tay không hợp lệ.');
        }
        const marks = settings.offlineMarks[change.studentId] ?? {};
        if (change.score === null) delete marks[change.item];
        else marks[change.item] = change.score;
        settings.offlineMarks[change.studentId] = marks;
        break;
      }
      case 'VISIBILITY':
        if (change.item === undefined) {
          if (change.visible && !settings.locked) throw new DemoServiceError('Cần khóa sổ trước khi công khai tổng kết.');
          settings.publicTotal = change.visible;
        } else {
          settings.publicItems = settings.publicItems.filter((item) => item !== change.item);
          if (change.visible) settings.publicItems.push(change.item);
        }
        break;
      case 'LOCK': {
        if (settings.locked) break;
        const assessments = assessmentsStore.filter((entry) => entry.classId === classId && entry.status === ASSESSMENT_STATUS.PUBLISHED);
        const hasPendingAppeals = appealsStore.some((appeal) => appeal.status === APPEAL_STATUS.PENDING &&
          assessments.some((assessment) => assessment.id === appeal.assessmentId));
        if (!book.gradeItems.length || !book.rows.length || book.rows.some((row) => row.total === null) ||
            assessments.some((assessment) => !assessment.gradesPublishedAt || !assessment.endTime || Date.parse(assessment.endTime) > Date.now()) ||
            hasPendingAppeals) {
          throw new DemoServiceError('Cần đủ điểm, kết thúc các ca thi, công bố kết quả và xử lý hết phúc khảo đang chờ.');
        }
        if (!change.acknowledgeOpenAppealWindow && assessments.some((assessment) =>
          Date.now() - Date.parse(assessment.gradesPublishedAt ?? '') < APPEAL_WINDOW_MS)) {
          throw new DemoServiceError('Còn thời hạn phúc khảo. Hãy xác nhận trước khi khóa sổ.');
        }
        settings.locked = true;
        break;
      }
      case 'REOPEN':
        if (!change.reason.trim()) throw new DemoServiceError('Cần ghi lý do mở lại sổ.');
        settings.locked = false;
        settings.publicTotal = false;
        break;
    }
    gradebookSettings.set(classId, settings);
    mockService.addAuditLog({
      action: `GRADEBOOK_${change.type}`, entityType: 'GRADEBOOK', entityId: classId,
      details: JSON.stringify({ change, before, after: settings }),
    });
    return gradebookFor(classroom, settings);
  },
  getClassResults: async (classId: string) => {
    await mockDelay();
    const classroom = teacherClass(classId);
    const members = membersStore.filter((member) => member.classId === classId && member.role === 'STUDENT' && !member.isDeleted);
    return classAnalyticsFor(classroom, members);
  },
  reportAttemptPresence: async (assessmentId: string, attemptId: string) => {
    const user = mockService.getSessionUser();
    if (user?.role !== ROLE.STUDENT || !studentAssessments().some((entry) => entry.id === assessmentId)) return null;
    const key = getAttemptKey(assessmentId, user.id);
    const attempt = examAttempts[key];
    if (attempt?.id !== attemptId || Date.now() >= Date.parse(attempt.cutoffAt) ||
        submissionsStore.some((entry) => entry.assessmentId === assessmentId && entry.studentId === user.id)) return null;
    examPresence.set(key, new Date().toISOString());
    return { refreshAfterMs: ATTEMPT_HEARTBEAT_MS };
  },
  recordExamObservation: async (assessmentId: string) => {
    const user = mockService.getSessionUser();
    if (user?.role !== ROLE.STUDENT || !studentAssessments().some((entry) => entry.id === assessmentId && entry.enableProctoring)) return;
    const key = getAttemptKey(assessmentId, user.id);
    const attempt = examAttempts[key];
    if (!attempt || Date.now() >= Date.parse(attempt.cutoffAt) ||
        submissionsStore.some((paper) => paper.studentId === user.id && paper.assessmentId === assessmentId)) return;
    const previous = examObservations.get(key) ?? [];
    if (previous.some((item) => Date.now() - Date.parse(item.observedAt) < 1_000)) return;
    examObservations.set(key, [...previous, {
      id: crypto.randomUUID(), observedAt: new Date().toISOString(), label: 'Trang bài thi chuyển sang nền',
      detail: 'Trình duyệt báo trang bài thi vừa bị ẩn.',
    }]);
  },
  getMyProctoringSummary: async (assessmentId: string) => {
    await mockDelay();
    const user = mockService.getCurrentUser();
    const assessment = studentAssessments().find((entry) => entry.id === assessmentId);
    if (!assessment?.endTime || Date.parse(assessment.endTime) > Date.now()) return null;
    if (!submissionsStore.some((paper) => paper.assessmentId === assessmentId && paper.studentId === user.id)) return null;
    return structuredClone(examObservations.get(getAttemptKey(assessmentId, user.id)) ?? []);
  },
  saveExamNote: async (assessmentId: string, text: string, id?: string) => {
    await mockDelay();
    requireManagedExam(assessmentId);
    const notes = examNotes.get(assessmentId) ?? [];
    if (!text.trim() || text.length > 500) throw new DemoServiceError('Ghi chú phải có từ 1 đến 500 ký tự.');
    if (id && !notes.some((note) => note.id === id)) throw new DemoServiceError('Ghi chú đã thay đổi hoặc bị xóa.');
    const entry = { id: id ?? crypto.randomUUID(), text: text.trim(), updatedAt: new Date().toISOString(), author: mockService.getCurrentUser().fullName };
    examNotes.set(assessmentId, id ? notes.map((note) => note.id === id ? entry : note) : [entry, ...notes]);
    return entry;
  },
  deleteExamNote: async (assessmentId: string, id: string) => {
    await mockDelay();
    requireManagedExam(assessmentId);
    const notes = examNotes.get(assessmentId) ?? [];
    if (!notes.some((note) => note.id === id)) throw new DemoServiceError('Ghi chú đã bị xóa.');
    examNotes.set(assessmentId, notes.filter((note) => note.id !== id));
  },
  getFinalizedExamAnswers: async (assessmentId: string, studentId: string) => {
    await mockDelay();
    const assessment = requireManagedExam(assessmentId);
    const paper = submissionsStore.find((entry) => entry.assessmentId === assessmentId && entry.studentId === studentId);
    if (!paper) throw new DemoServiceError('Chỉ xem được bài đã nộp hoặc đã chốt.');
    const attempt = getAttempts()[getAttemptKey(assessmentId, studentId)];
    const questions = new Map((attempt ? attemptQuestions(assessment, attempt) : getAssessmentQuestions(assessment))
      .map((question) => [question.id, question]));
    return paper.answers.map(({ questionId, questionContent, questionType, studentAnswer, maxPoints }) => {
      const question = questions.get(questionId);
      return {
        answer: { questionId, questionContent, questionType, studentAnswer, maxPoints },
        question: question && { content: questionContent || question.content, type: question.type, imageUrl: question.imageUrl, imageAlt: question.imageAlt,
          options: question.type === QUESTION_TYPE.FILL_BLANK ? undefined
            : question.options?.map(({ id, text }) => ({ id, text, isCorrect: false })) },
      };
    });
  },
  getExamOperations: async (assessmentId: string): Promise<ExamOperationsSnapshot> => {
    await mockDelay();
    const assessment = requireManagedExam(assessmentId);
    if (assessment.status === ASSESSMENT_STATUS.DRAFT) throw new DemoServiceError('Giám sát chỉ khả dụng khi đề đã xuất bản.');
    const classroom = teacherClass(assessment.classId);
    const now = Date.now();
    const attempts = Object.values(getAttempts()).filter((entry) => entry.assessmentId === assessmentId);
    closeExpiredAttempts(assessment, now);
    const participants: ExamOperationsSnapshot['participants'] = membersStore
      .filter((member) => member.classId === assessment.classId && member.role === 'STUDENT' && !member.isDeleted)
      .map((member) => {
        const attempt = attempts.find((entry) => entry.studentId === member.userId);
        const submission = submissionsStore.find((entry) => entry.assessmentId === assessmentId && entry.studentId === member.userId);
        const key = getAttemptKey(assessmentId, member.userId);
        const lastSeenAt = examPresence.get(key);
        return {
          studentId: member.userId, studentName: member.fullName, attemptId: attempt?.id,
          status: submission ? 'SUBMITTED' : attempt ? 'IN_PROGRESS' : 'NOT_STARTED',
          connection: submission || !lastSeenAt ? 'UNKNOWN' :
            now - Date.parse(lastSeenAt) > ATTEMPT_HEARTBEAT_MS * 2 ? 'STALE' : 'RECENT',
          lastSeenAt,
          startedAt: attempt?.startedAt, cutoffAt: attempt?.cutoffAt, acceptedAt: attempt?.acceptedAt, submittedAt: submission?.submittedAt,
          observations: examObservations.get(key) ?? [],
          answeredCount: submission ? submission.answers.filter((answer) => answer.studentAnswer.trim()).length
            : Object.values(attempt?.answers ?? {}).filter((answer) => answer.trim()).length,
        };
      });
    const { id, title, startTime, endTime, enableProctoring } = assessment;
    return structuredClone({
      exam: { id, title, startTime, endTime, enableProctoring },
      className: classroom.name,
      totalQuestions: assessment.questionIds.length,
      updatedAt: new Date(now).toISOString(),
      refreshAfterMs: OPERATIONS_REFRESH_MS,
      participants,
      notes: examNotes.get(assessmentId) ?? [],
    });
  },
  finalizeStudentAttempt: async (assessmentId: string, studentId: string, reason: string) => {
    await mockDelay();
    const assessment = assessmentsStore.find((entry) => entry.id === assessmentId);
    const attempt = getAttempts()[getAttemptKey(assessmentId, studentId)];
    const student = usersStore.find((entry) => entry.id === studentId);
    if (!assessment || !teacherCanManage(assessment) || !attempt || !student || !reason.trim()) {
      throw new DemoServiceError('Cần lượt thi hợp lệ và lý do chốt hộ.');
    }
    const existing = submissionsStore.find((entry) => entry.assessmentId === assessmentId && entry.studentId === studentId);
    if (existing) return existing;
    const receipt = finalizeAttempt(assessment, attempt, student.fullName);
    mockService.addAuditLog({ action: 'FINALIZE_ATTEMPT', entityType: 'SUBMISSION', entityId: receipt.id, details: reason.trim() });
    return receipt;
  },
  gradeSubmission: async (
    submissionId: string,
    grades: {
      questionId: string;
      pointsAwarded?: number;
      feedback: string;
      rubricScores?: Record<string, number>;
    }[],
    options: { complete?: boolean; overallFeedback?: string } = {},
  ) => {
    await mockDelay();
    const sub = submissionsStore.find((s) => s.id === submissionId);
    const assessment = assessmentsStore.find((entry) => entry.id === sub?.assessmentId);
    if (!sub || !assessment || !teacherCanManage(assessment)) throw new DemoServiceError('Không tìm thấy bài nộp được phân công.');
    requireEditableGradebook(assessment.classId);
    if (assessment.gradesPublishedAt) throw new DemoServiceError('Điểm đã công bố. Hãy dùng luồng điều chỉnh điểm hoặc phúc khảo.');

    const complete = options.complete ?? true;
    const attempt = getAttempts()[getAttemptKey(assessment.id, sub.studentId)];
    const questions = attempt ? attemptQuestions(assessment, attempt) : getAssessmentQuestions(assessment);
    const answers = sub.answers.map((answer) => {
      if (answer.questionType !== QUESTION_TYPE.ESSAY) return answer;
      const submitted = grades.find((entry) => entry.questionId === answer.questionId);
      const selections = submitted?.rubricScores ?? answer.rubricScores ?? {};
      const question = questions.find((entry) => entry.id === answer.questionId);
      const snapshot = question?.gradingConfig?.rubricDetail;
      const rubricId = question?.gradingConfig?.rubricId ?? question?.rubricId;
      const criteria = snapshot
        ? snapshot.criteria.map((criterion) => ({
            id: criterion.id,
            title: criterion.title ?? criterion.name,
            maxPoints: criterion.maxPoints ?? snapshot.totalMaxScore * criterion.weightPercent / 100,
            weightPercent: criterion.weightPercent,
            levels: (criterion.levels ?? []).map((level, index) => ({ ...level, id: level.id ?? String(index) })),
          }))
        : rubricsStore.find((entry) => entry.id === rubricId)?.criteria ?? [];
      if (Object.entries(selections).some(([criterionId, points]) => {
        const criterion = criteria.find((entry) => entry.id === criterionId);
        return !criterion || rubricLevelIndex(criterion, points) < 0;
      })) throw new ApiError('RUBRIC_SCORE_OUT_OF_RANGE');
      const awarded = rubricQuestionScore(criteria, selections, answer.maxPoints);
      if (complete && awarded === null) throw new DemoServiceError('Hãy chọn đầy đủ mức của rubric cho từng câu tự luận trước khi hoàn tất.');
      return {
        ...answer,
        pointsAwarded: awarded ?? undefined,
        feedback: submitted?.feedback ?? answer.feedback,
        rubricScores: selections,
      };
    });
    const total = answers.reduce((sum, answer) => sum + (answer.pointsAwarded ?? 0), 0);
    sub.answers = answers;
    if (options.overallFeedback !== undefined) sub.overallFeedback = options.overallFeedback.trim();
    sub.score = complete ? Number(total.toFixed(2)) : null;
    sub.gradingStatus = complete ? GRADING_STATUS.GRADED : GRADING_STATUS.IN_PROGRESS;

    mockService.addAuditLog({
      action: complete ? 'GRADE_SUBMISSION' : 'SAVE_GRADING_DRAFT',
      entityType: 'SUBMISSION',
      entityId: submissionId,
      details: `Giáo viên hoàn tất chấm điểm bài nộp của ${sub.studentName}: ${sub.score}/${sub.maxScore} điểm.`,
    });

    return { ...sub };
  },
  overrideGrade: async (
    submissionId: string,
    newScore: number,
    reason: string,
    type: GradeModificationType = 'MANUAL',
    appealId?: string
  ) => {
    await mockDelay();
    const sub = submissionsStore.find((s) => s.id === submissionId);
    const assessment = assessmentsStore.find((entry) => entry.id === sub?.assessmentId);
    if (!sub || !assessment?.gradesPublishedAt || !teacherCanManage(assessment)) {
      throw new DemoServiceError('Chỉ điều chỉnh kết quả chính thức của lớp được phân công.');
    }
    requireEditableGradebook(assessment.classId);
    if (!reason.trim() || !Number.isFinite(newScore) || newScore < 0 || newScore > sub.maxScore ||
        (type === 'MANUAL' && appealsStore.some((entry) => entry.submissionId === sub.id && entry.status === APPEAL_STATUS.PENDING))) {
      throw new DemoServiceError('Điểm hoặc lý do không hợp lệ, hoặc bài nộp đang chờ phúc khảo.');
    }
    const oldScore = sub.score;
    sub.originalScore = sub.originalScore !== undefined ? sub.originalScore : oldScore;
    sub.score = newScore;
    sub.isOverridden = true;
    sub.overrideType = type;
    sub.overrideReason = reason;
    if (appealId) {
      sub.appealId = appealId;
    }
    const currentUser = mockService.getCurrentUser();
    sub.overriddenBy = currentUser.fullName;
    sub.overriddenAt = new Date().toISOString();

    const typeLabel = type === 'APPEAL' ? 'Phúc khảo' : 'Sửa trực tiếp';
    mockService.addAuditLog({
      action: 'OVERRIDE_GRADE',
      entityType: 'SUBMISSION',
      entityId: submissionId,
      details: `[${typeLabel}] Điều chỉnh điểm sinh viên ${sub.studentName} từ ${oldScore ?? '—'} thành ${newScore}. Lý do: ${reason}`,
    });

    const newGradeAudit: GradeAuditLog = {
      id: `ga-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      type: type,
      appealId: appealId,
      classId: sub.classId,
      className: sub.className,
      assessmentId: sub.assessmentId,
      assessmentTitle: sub.assessmentTitle,
      submissionId: sub.id,
      studentId: sub.studentId,
      studentName: sub.studentName,
      componentName: sub.assessmentTitle || 'Bài kiểm tra',
      oldScore: oldScore,
      newScore: newScore,
      changedBy: currentUser.fullName,
      changedByRole: currentUser.role,
      reason: reason,
      timestamp: new Date().toISOString(),
    };
    gradeAuditsStore.unshift(newGradeAudit);

    return { ...sub };
  },

  // Grade Audit Logs Querying & Recording (Unified Direct Overrides & Appeals)
  getGradeAuditLogs: async (filter?: {
    type?: GradeModificationType;
    classId?: string;
    studentId?: string;
    submissionId?: string;
    assessmentId?: string;
    appealId?: string;
    changedBy?: string;
    search?: string;
  }) => {
    await mockDelay();
    let logs = [...gradeAuditsStore];
    if (filter) {
      if (filter.type) {
        logs = logs.filter((l) => l.type === filter.type);
      }
      if (filter.classId && filter.classId !== 'all') {
        logs = logs.filter((l) => l.classId === filter.classId);
      }
      if (filter.studentId) {
        logs = logs.filter((l) => l.studentId === filter.studentId);
      }
      if (filter.submissionId) {
        logs = logs.filter((l) => l.submissionId === filter.submissionId);
      }
      if (filter.assessmentId && filter.assessmentId !== 'all') {
        logs = logs.filter((l) => l.assessmentId === filter.assessmentId);
      }
      if (filter.appealId) {
        logs = logs.filter((l) => l.appealId === filter.appealId);
      }
      if (filter.changedBy && filter.changedBy !== 'all') {
        logs = logs.filter((l) => l.changedBy === filter.changedBy);
      }
      if (filter.search) {
        const q = filter.search.toLowerCase().trim();
        logs = logs.filter(
          (l) =>
            l.studentName.toLowerCase().includes(q) ||
            (l.assessmentTitle && l.assessmentTitle.toLowerCase().includes(q)) ||
            (l.componentName && l.componentName.toLowerCase().includes(q)) ||
            (l.className && l.className.toLowerCase().includes(q)) ||
            (l.changedBy && l.changedBy.toLowerCase().includes(q)) ||
            (l.reason && l.reason.toLowerCase().includes(q)) ||
            (l.appealId && l.appealId.toLowerCase().includes(q))
        );
      }
    }
    return logs;
  },

  recordGradeAudit: async (entry: {
    type?: GradeModificationType;
    appealId?: string;
    classId?: string;
    className?: string;
    assessmentId?: string;
    assessmentTitle?: string;
    submissionId?: string;
    studentId: string;
    studentName: string;
    componentName: string;
    oldScore: number | null;
    newScore: number;
    reason: string;
    changedBy?: string;
    changedByRole?: UserRole;
  }) => {
    await mockDelay();
    const currentUser = mockService.getCurrentUser();
    const newLog: GradeAuditLog = {
      id: `ga-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      type: entry.type || 'MANUAL',
      appealId: entry.appealId,
      classId: entry.classId,
      className: entry.className,
      assessmentId: entry.assessmentId,
      assessmentTitle: entry.assessmentTitle,
      submissionId: entry.submissionId,
      studentId: entry.studentId,
      studentName: entry.studentName,
      componentName: entry.componentName,
      oldScore: entry.oldScore,
      newScore: entry.newScore,
      changedBy: entry.changedBy || currentUser.fullName,
      changedByRole: entry.changedByRole || currentUser.role,
      reason: entry.reason,
      timestamp: new Date().toISOString(),
    };
    gradeAuditsStore.unshift(newLog);

    const typeTag = (entry.type || 'MANUAL') === 'APPEAL' ? 'Phúc khảo' : 'Sửa trực tiếp';
    mockService.addAuditLog({
      action: 'GRADE_OVERRIDE',
      entityType: 'GRADEBOOK',
      entityId: entry.studentId,
      details: `[${typeTag} - ${entry.componentName}] Điều chỉnh điểm SV ${entry.studentName} từ ${entry.oldScore ?? '—'} thành ${entry.newScore}. Lý do: ${entry.reason}`,
    });

    return newLog;
  },

  // Grade Appeals
  getMyAppealState: async (submissionId: string): Promise<StudentAppealState & { existingId?: string }> => {
    await mockDelay();
    const user = mockService.getCurrentUser();
    const paper = submissionsStore.find((item) => item.id === submissionId && item.studentId === user.id);
    const assessment = studentAssessments().find((item) => item.id === paper?.assessmentId);
    if (!assessment?.gradesPublishedAt) return { deadline: null, reasonCode: 'GRADES_NOT_PUBLISHED' };
    const deadline = Date.parse(assessment.gradesPublishedAt) + APPEAL_WINDOW_MS;
    const existing = appealsStore.find((item) => item.submissionId === submissionId && item.studentId === user.id);
    if (existing) return { existingId: existing.id, deadline, reasonCode: 'APPEAL_ALREADY_SUBMITTED' };
    if (Date.now() >= deadline) return { deadline, reasonCode: 'APPEAL_WINDOW_EXPIRED' };
    if (getGradebookSettings(assessment.classId).locked) return { deadline, reasonCode: 'GRADEBOOK_LOCKED' };
    return { deadline, reasonCode: null };
  },
  getAppealDecisionState: async (id: string): Promise<AppealDecisionState> => {
    await mockDelay();
    const appeal = appealsStore.find((entry) => entry.id === id);
    const assessment = assessmentsStore.find((entry) => entry.id === appeal?.assessmentId);
    if (!appeal || !assessment || !teacherCanManage(assessment)) throw new DemoServiceError('Không thể mở đơn phúc khảo.');
    if (appeal.status !== APPEAL_STATUS.PENDING) return { status: 'RESOLVED', reasonCode: 'APPEAL_ALREADY_RESOLVED' } as const;
    if (getGradebookSettings(assessment.classId).locked) {
      return { status: 'LOCKED', reasonCode: 'GRADEBOOK_LOCKED', classId: assessment.classId } as const;
    }
    if (!assessment.gradesPublishedAt) return { status: 'UNPUBLISHED', reasonCode: 'GRADES_NOT_PUBLISHED' } as const;
    return { status: 'READY' } as const;
  },
  getAppeals: async (assessmentId?: string) => {
    await mockDelay();
    const user = mockService.getCurrentUser();
    return appealsStore.filter((entry) => (!assessmentId || assessmentId === 'all' || entry.assessmentId === assessmentId) &&
      (user.role === ROLE.STUDENT ? entry.studentId === user.id
        : user.role === ROLE.ADMIN || assessmentsStore.some((assessment) => assessment.id === entry.assessmentId && teacherCanManage(assessment))));
  },
  getAppealBySubmissionId: async (submissionId: string) => {
    const visible = await mockService.getAppeals();
    return visible.find((entry) => entry.submissionId === submissionId) ?? null;
  },
  getAppealById: async (id: string) => {
    const visible = await mockService.getAppeals();
    return visible.find((entry) => entry.id === id) ?? null;
  },
  createAppeal: async (appeal: Omit<GradeAppeal, 'id' | 'createdAt' | 'status'>) => {
    await mockDelay();
    const user = mockService.getCurrentUser();
    const submission = submissionsStore.find((entry) => entry.id === appeal.submissionId &&
      entry.assessmentId === appeal.assessmentId && entry.studentId === user.id);
    const assessment = assessmentsStore.find((entry) => entry.id === appeal.assessmentId);
    if (!submission || !assessment?.gradesPublishedAt || !hasStudentMembership(assessment.classId) ||
        Date.now() >= Date.parse(assessment.gradesPublishedAt) + APPEAL_WINDOW_MS) {
      throw new DemoServiceError('Kết quả không đủ điều kiện phúc khảo hoặc đã quá thời hạn 72 giờ.');
    }
    requireEditableGradebook(assessment.classId);
    if (appealsStore.some((entry) => entry.submissionId === submission.id)) throw new DemoServiceError('Bạn đã gửi đơn cho bài thi này.');
    const newAppeal: GradeAppeal = {
      ...appeal, studentId: user.id, studentName: user.fullName,
      id: `app-${Date.now()}`,
      status: APPEAL_STATUS.PENDING,
      createdAt: new Date().toISOString(),
    };
    appealsStore.unshift(newAppeal);
    return newAppeal;
  },
  respondAppeal: async (id: string, status: typeof APPEAL_STATUS.APPROVED | typeof APPEAL_STATUS.REJECTED, response: string, newScore?: number) => {
    await mockDelay();
    const appeal = appealsStore.find((a) => a.id === id);
    const assessment = assessmentsStore.find((entry) => entry.id === appeal?.assessmentId);
    if (!appeal || !assessment || !teacherCanManage(assessment)) throw new DemoServiceError('Không tìm thấy đơn trong phạm vi quản lý.');
    requireEditableGradebook(assessment.classId);
    if (appeal.status !== APPEAL_STATUS.PENDING || decidingAppeals.has(id) || !response.trim()) {
      throw new DemoServiceError('Cần đơn đang chờ và lý do xử lý. Hãy tải lại nếu đơn vừa thay đổi.');
    }
    if (!assessment.gradesPublishedAt) throw new DemoServiceError('Kết quả bài thi chưa được công bố.');
    decidingAppeals.add(id);
    try {
      if (status === APPEAL_STATUS.APPROVED && newScore !== undefined) {
        await mockService.overrideGrade(appeal.submissionId, newScore, `Chấm phúc khảo: ${response.trim()}`, 'APPEAL', appeal.id);
        appeal.updatedScore = newScore;
      }
      appeal.status = status;
      appeal.teacherResponse = response.trim();
      appeal.reviewedAt = new Date().toISOString();
      mockService.addAuditLog({ action: 'RESOLVE_APPEAL', entityId: id, entityType: 'GRADE_APPEAL', details: appeal.teacherResponse });
      return appeal;
    } finally {
      decidingAppeals.delete(id);
    }
  },

  // Question Analytics
  getQuestionStats: async () => {
    await mockDelay();
    return [...INITIAL_QUESTION_STATS];
  },

  // Notifications
  getMyNotifications: async (): Promise<Array<SystemNotification & { read: boolean }>> => {
    await mockDelay();
    const user = mockService.getCurrentUser();
    const read = new Set(notificationReads.get(user.id));
    return notificationsStore.filter((entry) => entry.recipientId ? entry.recipientId === user.id
      : entry.recipientScope === 'ALL' || (entry.recipientScope === 'TEACHERS' ? user.role === ROLE.TEACHER : user.role === ROLE.STUDENT))
      .map((entry) => ({ ...entry, read: read.has(entry.id) }));
  },
  markNotificationsRead: async (id?: string) => {
    const user = mockService.getCurrentUser();
    const notifications = await mockService.getMyNotifications();
    if (mockService.getSessionUser()?.id !== user.id) return;
    const read = new Set(notificationReads.get(user.id));
    notifications.filter((entry) => !id || entry.id === id).forEach((entry) => read.add(entry.id));
    notificationReads.set(user.id, read);
  },
  getNotifications: async () => {
    await mockDelay();
    return [...notificationsStore];
  },
  createNotification: async (notif: Omit<SystemNotification, 'id' | 'createdAt'>) => {
    await mockDelay();
    const newNotif: SystemNotification = {
      ...notif,
      id: `notif-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    notificationsStore.unshift(newNotif);
    return newNotif;
  },

  // Audit Logs
  getAuditLogs: async () => {
    await mockDelay();
    requireRole(ROLE.ADMIN, 'Chỉ quản trị viên được xem nhật ký hệ thống.');
    return structuredClone(auditLogsStore);
  },
  addAuditLog: (entry: { action: string; entityType: string; entityId: string; details: string }, actor?: User): void => {
    const user = actor ?? mockService.getCurrentUser();
    const newLog: AuditLogItem = {
      id: crypto.randomUUID(),
      userId: user.id,
      userName: user.fullName,
      userRole: user.role,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId,
      details: entry.details,
      ipAddress: '',
      timestamp: new Date().toISOString(),
    };
    auditLogsStore.unshift(newLog);
  },

};
