import { QuestionDifficulty, QuestionType } from '../constants/assessmentConstants';

export interface PaginatedQuery {
  page?: number;
  pageSize?: number;
  search?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface MediaUploadResult {
  url: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
}

export type AppealReasonCode =
  | 'GRADES_NOT_PUBLISHED'
  | 'APPEAL_ALREADY_SUBMITTED'
  | 'APPEAL_WINDOW_EXPIRED'
  | 'GRADEBOOK_LOCKED'
  | 'APPEAL_ALREADY_RESOLVED';

export interface StudentAppealState {
  deadline: number | null;
  reasonCode: AppealReasonCode | null;
}

export type AppealDecisionState =
  | { status: 'READY' }
  | { status: 'RESOLVED'; reasonCode: AppealReasonCode }
  | { status: 'LOCKED'; reasonCode: AppealReasonCode; classId: string }
  | { status: 'UNPUBLISHED'; reasonCode: AppealReasonCode };

export interface AdminDashboardSummary {
  totalUsers: number;
  activeUsers: number;
  pendingApprovals: number;
  totalClasses: number;
  activeClasses: number;
  totalSyllabi: number;
  totalQuestions: number;
  totalAssessments: number;
  publishedAssessments: number;
  totalSubmissions: number;
  pendingAppeals: number;
  difficultyCounts: Record<QuestionDifficulty, number>;
  questionTypeCounts: Record<QuestionType, number>;
}
