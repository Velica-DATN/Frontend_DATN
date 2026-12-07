import {
  ASSESSMENT_TYPE,
  ASSESSMENT_STATUS,
  QUESTION_TYPE,
  QUESTION_DIFFICULTY,
  SUBMISSION_FORMAT,
  GRADING_STATUS,
} from './assessmentConstants';
import { ROLE } from './roleConstants';

export interface CatalogOption<T = string> {
  value: T;
  labelKey: string;
  descKey?: string;
  color?: string;
  tagColor?: string;
}

export const ASSESSMENT_TYPE_CATALOG: CatalogOption[] = [
  { value: ASSESSMENT_TYPE.QUIZ, labelKey: 'categories.assessmentTypes.QUIZ', tagColor: 'cyan' },
  { value: ASSESSMENT_TYPE.MIDTERM, labelKey: 'categories.assessmentTypes.MIDTERM', tagColor: 'blue' },
  { value: ASSESSMENT_TYPE.FINAL, labelKey: 'categories.assessmentTypes.FINAL', tagColor: 'red' },
  { value: ASSESSMENT_TYPE.ASSIGNMENT, labelKey: 'categories.assessmentTypes.ASSIGNMENT', tagColor: 'orange' },
  { value: ASSESSMENT_TYPE.HOMEWORK, labelKey: 'categories.assessmentTypes.HOMEWORK', tagColor: 'purple' },
  { value: ASSESSMENT_TYPE.PRACTICE, labelKey: 'categories.assessmentTypes.PRACTICE', tagColor: 'geekblue' },
];

export const ASSESSMENT_STATUS_CATALOG: CatalogOption[] = [
  { value: ASSESSMENT_STATUS.DRAFT, labelKey: 'statuses.DRAFT', tagColor: 'default' },
  { value: ASSESSMENT_STATUS.SCHEDULED, labelKey: 'statuses.SCHEDULED', tagColor: 'gold' },
  { value: ASSESSMENT_STATUS.PUBLISHED, labelKey: 'statuses.PUBLISHED', tagColor: 'green' },
  { value: ASSESSMENT_STATUS.IN_PROGRESS, labelKey: 'statuses.IN_PROGRESS', tagColor: 'processing' },
  { value: ASSESSMENT_STATUS.CLOSED, labelKey: 'statuses.CLOSED', tagColor: 'default' },
];

export const QUESTION_TYPE_CATALOG: CatalogOption[] = [
  { value: QUESTION_TYPE.MCQ, labelKey: 'categories.questionTypes.MCQ', tagColor: 'blue', color: '#0B63CE' },
  { value: QUESTION_TYPE.MULTI_CHOICE, labelKey: 'categories.questionTypes.MULTI_CHOICE', tagColor: 'purple', color: '#06B6D4' },
  { value: QUESTION_TYPE.TRUE_FALSE, labelKey: 'categories.questionTypes.TRUE_FALSE', tagColor: 'cyan', color: '#10B981' },
  { value: QUESTION_TYPE.FILL_BLANK, labelKey: 'categories.questionTypes.FILL_BLANK', tagColor: 'geekblue', color: '#8B5CF6' },
  { value: QUESTION_TYPE.ESSAY, labelKey: 'categories.questionTypes.ESSAY', tagColor: 'orange', color: '#F59E0B' },
];

export const QUESTION_DIFFICULTY_CATALOG: CatalogOption[] = [
  {
    value: QUESTION_DIFFICULTY.EASY,
    labelKey: 'categories.difficulties.EASY',
    descKey: 'categories.difficultyDescs.EASY',
    tagColor: 'green',
    color: '#10B981',
  },
  {
    value: QUESTION_DIFFICULTY.MEDIUM,
    labelKey: 'categories.difficulties.MEDIUM',
    descKey: 'categories.difficultyDescs.MEDIUM',
    tagColor: 'blue',
    color: '#3B82F6',
  },
  {
    value: QUESTION_DIFFICULTY.HARD,
    labelKey: 'categories.difficulties.HARD',
    descKey: 'categories.difficultyDescs.HARD',
    tagColor: 'orange',
    color: '#F59E0B',
  },
  {
    value: QUESTION_DIFFICULTY.VERY_HARD,
    labelKey: 'categories.difficulties.VERY_HARD',
    descKey: 'categories.difficultyDescs.VERY_HARD',
    tagColor: 'red',
    color: '#EF4444',
  },
];

export const AGGREGATION_RULE_CATALOG: CatalogOption<'SINGLE' | 'MAX' | 'AVERAGE'>[] = [
  { value: 'SINGLE', labelKey: 'categories.aggregationRules.SINGLE', tagColor: 'blue' },
  { value: 'MAX', labelKey: 'categories.aggregationRules.MAX', tagColor: 'green' },
  { value: 'AVERAGE', labelKey: 'categories.aggregationRules.AVERAGE', tagColor: 'purple' },
];

export const SUBMISSION_FORMAT_CATALOG: CatalogOption[] = [
  { value: SUBMISSION_FORMAT.PLAINTEXT, labelKey: 'categories.submissionFormats.PLAINTEXT' },
  { value: SUBMISSION_FORMAT.FILE_UPLOAD, labelKey: 'categories.submissionFormats.FILE_UPLOAD' },
  { value: SUBMISSION_FORMAT.HYBRID, labelKey: 'categories.submissionFormats.HYBRID' },
];

export const ROLE_CATALOG: CatalogOption[] = [
  { value: ROLE.ADMIN, labelKey: 'roles.ADMIN', tagColor: 'volcano', color: '#F59E0B' },
  { value: ROLE.TEACHER, labelKey: 'roles.TEACHER', tagColor: 'geekblue', color: '#06B6D4' },
  { value: ROLE.STUDENT, labelKey: 'roles.STUDENT', tagColor: 'cyan', color: '#0B63CE' },
];

export const ACCOUNT_APPROVAL_STATUS_CATALOG: CatalogOption[] = [
  { value: 'APPROVED', labelKey: 'categories.approvalStatuses.APPROVED', tagColor: 'green' },
  { value: 'PENDING', labelKey: 'categories.approvalStatuses.PENDING', tagColor: 'gold' },
  { value: 'REJECTED', labelKey: 'categories.approvalStatuses.REJECTED', tagColor: 'red' },
  { value: 'SUSPENDED', labelKey: 'categories.approvalStatuses.SUSPENDED', tagColor: 'default' },
];

export const GRADING_STATUS_CATALOG: CatalogOption[] = [
  { value: GRADING_STATUS.PENDING_MANUAL, labelKey: 'statuses.PENDING_MANUAL', tagColor: 'orange' },
  { value: GRADING_STATUS.GRADED, labelKey: 'statuses.GRADED', tagColor: 'green' },
  { value: GRADING_STATUS.AUTO_GRADED, labelKey: 'statuses.AUTO_GRADED', tagColor: 'cyan' },
];

export const TIME_RANGE_CATALOG: CatalogOption<'7D' | '30D' | 'ALL'>[] = [
  { value: '7D', labelKey: 'categories.timeRanges.7D' },
  { value: '30D', labelKey: 'categories.timeRanges.30D' },
  { value: 'ALL', labelKey: 'common.all' },
];

export const ROLE_STATUS_FILTER_CATALOG: CatalogOption<'ALL' | 'ACTIVE' | 'INACTIVE'>[] = [
  { value: 'ALL', labelKey: 'categories.roleFilterStatuses.ALL' },
  { value: 'ACTIVE', labelKey: 'categories.roleFilterStatuses.ACTIVE' },
  { value: 'INACTIVE', labelKey: 'categories.roleFilterStatuses.INACTIVE' },
];

export const ROLE_TYPE_FILTER_CATALOG: CatalogOption<'ALL' | 'SYSTEM' | 'CUSTOM'>[] = [
  { value: 'ALL', labelKey: 'categories.roleTypes.ALL' },
  { value: 'SYSTEM', labelKey: 'categories.roleTypes.SYSTEM' },
  { value: 'CUSTOM', labelKey: 'categories.roleTypes.CUSTOM' },
];

export const MONITOR_STATUS_CATALOG: CatalogOption<'ALL' | 'IN_PROGRESS' | 'SUBMITTED' | 'TIMED_OUT'>[] = [
  { value: 'ALL', labelKey: 'common.all' },
  { value: 'IN_PROGRESS', labelKey: 'statuses.IN_PROGRESS' },
  { value: 'SUBMITTED', labelKey: 'statuses.SUBMITTED' },
  { value: 'TIMED_OUT', labelKey: 'statuses.TIMED_OUT' },
];

export const AUDIT_MODIFICATION_TYPE_CATALOG: CatalogOption<'ALL' | 'MANUAL' | 'APPEAL'>[] = [
  { value: 'ALL', labelKey: 'common.all' },
  { value: 'MANUAL', labelKey: 'categories.auditModTypes.MANUAL' },
  { value: 'APPEAL', labelKey: 'categories.auditModTypes.APPEAL' },
];

export const CLASS_MEMBER_STATUS_CATALOG: CatalogOption<'ALL' | 'NORMAL' | 'CLASS_BANNED' | 'SOFT_DELETED'>[] = [
  { value: 'ALL', labelKey: 'categories.memberFilterStatuses.ALL' },
  { value: 'NORMAL', labelKey: 'categories.memberFilterStatuses.NORMAL' },
  { value: 'CLASS_BANNED', labelKey: 'categories.memberFilterStatuses.CLASS_BANNED' },
  { value: 'SOFT_DELETED', labelKey: 'categories.memberFilterStatuses.SOFT_DELETED' },
];

export const SCORING_SCALE_CATALOG: CatalogOption<number>[] = [
  { value: 10, labelKey: 'categories.scoringScales.10' },
  { value: 100, labelKey: 'categories.scoringScales.100' },
];

export const SYLLABUS_ASSESSMENT_CATEGORY_CATALOG: CatalogOption<'on-going' | 'Final exam'>[] = [
  { value: 'on-going', labelKey: 'categories.syllabusCategories.ON_GOING' },
  { value: 'Final exam', labelKey: 'categories.syllabusCategories.FINAL_EXAM' },
];

export const SYLLABUS_ASSESSMENT_FORMAT_CATALOG: CatalogOption[] = [
  { value: 'Nộp file bài tập / Đồ án', labelKey: 'categories.syllabusFormats.FILE_SUBMISSION' },
  { value: 'Làm Quiz trắc nghiệm trực tuyến', labelKey: 'categories.syllabusFormats.ONLINE_QUIZ' },
  { value: 'Bài kiểm tra tự luận trực tuyến', labelKey: 'categories.syllabusFormats.ONLINE_ESSAY' },
  { value: 'Vấn đáp / Thuyết trình bảo vệ', labelKey: 'categories.syllabusFormats.ORAL_DEFENSE' },
  { value: 'Thực hành Lab / Coding', labelKey: 'categories.syllabusFormats.HANDS_ON_LAB' },
  { value: 'Practical coding & Report', labelKey: 'categories.syllabusFormats.PRACTICAL_REPORT' },
  { value: 'End-to-end System Implementation & Defense', labelKey: 'categories.syllabusFormats.SYSTEM_DEFENSE' },
];

export const SYLLABUS_GRADING_GUIDE_CATALOG: CatalogOption[] = [
  { value: 'Chấm tự động qua hệ thống khảo thí Velica', labelKey: 'categories.syllabusGradingGuides.AUTO' },
  { value: 'Chấm theo thang đáp án chuẩn & Rubric bộ môn', labelKey: 'categories.syllabusGradingGuides.STANDARD_RUBRIC' },
  { value: 'Đánh giá trực tiếp tại buổi thuyết trình / Vấn đáp', labelKey: 'categories.syllabusGradingGuides.ORAL' },
  {
    value: 'Continuous evaluation through GitHub commits and final report presentation',
    labelKey: 'categories.syllabusGradingGuides.CONTINUOUS_GITHUB',
  },
  {
    value: 'Team demonstration, architecture evaluation & individual Q&A defense',
    labelKey: 'categories.syllabusGradingGuides.TEAM_DEFENSE',
  },
];

export const PERFORMANCE_TIER_CATALOG: Array<{
  key: 'EXCELLENT' | 'GOOD' | 'AVERAGE' | 'AT_RISK';
  labelKey: string;
  minScore: number;
  maxScore: number;
  color: string;
  bgColor: string;
  borderColor: string;
  tagColor: string;
}> = [
  {
    key: 'EXCELLENT',
    labelKey: 'categories.performanceTiers.EXCELLENT',
    minScore: 8.5,
    maxScore: 10.1,
    color: '#059669',
    bgColor: '#F0FDF4',
    borderColor: '#BBF7D0',
    tagColor: 'green',
  },
  {
    key: 'GOOD',
    labelKey: 'categories.performanceTiers.GOOD',
    minScore: 7.0,
    maxScore: 8.5,
    color: '#2563EB',
    bgColor: '#EFF6FF',
    borderColor: '#BFDBFE',
    tagColor: 'blue',
  },
  {
    key: 'AVERAGE',
    labelKey: 'categories.performanceTiers.AVERAGE',
    minScore: 5.0,
    maxScore: 7.0,
    color: '#D97706',
    bgColor: '#FFFBEB',
    borderColor: '#FDE68A',
    tagColor: 'orange',
  },
  {
    key: 'AT_RISK',
    labelKey: 'categories.performanceTiers.AT_RISK',
    minScore: -1,
    maxScore: 5.0,
    color: '#DC2626',
    bgColor: '#FFF1F2',
    borderColor: '#FECDD3',
    tagColor: 'red',
  },
];

export const NOTIFICATION_SCOPE_CATALOG: CatalogOption<'ALL' | 'TEACHERS' | 'STUDENTS'>[] = [
  { value: 'ALL', labelKey: 'categories.notificationScopes.ALL' },
  { value: 'TEACHERS', labelKey: 'categories.notificationScopes.TEACHERS' },
  { value: 'STUDENTS', labelKey: 'categories.notificationScopes.STUDENTS' },
];

export const AUDIT_EVENT_TYPE_CATALOG: CatalogOption[] = [
  { value: 'ALL', labelKey: 'categories.auditEventTypes.ALL' },
  { value: 'USER', labelKey: 'categories.auditEventTypes.USER' },
  { value: 'ASSESSMENT', labelKey: 'categories.auditEventTypes.ASSESSMENT' },
  { value: 'SUBMISSION', labelKey: 'categories.auditEventTypes.SUBMISSION' },
  { value: 'GRADEBOOK', labelKey: 'categories.auditEventTypes.GRADEBOOK' },
  { value: 'CLASSROOM', labelKey: 'categories.auditEventTypes.CLASSROOM' },
];

export const SYSTEM_REJECTION_REASON_PRESETS: CatalogOption<string>[] = [
  { value: 'NAME_MISMATCH', labelKey: 'admin.rejectionReasons.NAME_MISMATCH' },
  { value: 'INVALID_EMAIL', labelKey: 'admin.rejectionReasons.INVALID_EMAIL' },
  { value: 'DUPLICATE_RECORD', labelKey: 'admin.rejectionReasons.DUPLICATE_RECORD' },
  { value: 'VERIFY_OFFICE', labelKey: 'admin.rejectionReasons.VERIFY_OFFICE' },
];

export const SYSTEM_SUSPEND_REASON_PRESETS: CatalogOption<string>[] = [
  { value: 'EXAM_VIOLATION', labelKey: 'admin.suspendReasons.EXAM_VIOLATION' },
  { value: 'ACADEMIC_AUDIT', labelKey: 'admin.suspendReasons.ACADEMIC_AUDIT' },
  { value: 'SECURITY_SUSPECT', labelKey: 'admin.suspendReasons.SECURITY_SUSPECT' },
];

export const ACADEMIC_TITLES_CATALOG: CatalogOption[] = [
  { value: 'Cử nhân', labelKey: 'categories.academicTitles.BACHELOR' },
  { value: 'Thạc sĩ', labelKey: 'categories.academicTitles.MASTER' },
  { value: 'Tiến sĩ', labelKey: 'categories.academicTitles.PHD' },
  { value: 'Phó Giáo sư', labelKey: 'categories.academicTitles.ASSOC_PROF' },
  { value: 'Giáo sư', labelKey: 'categories.academicTitles.PROFESSOR' },
];
