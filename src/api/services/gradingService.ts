/**
 * Grading Service
 * Unified abstraction layer for Submissions, Manual Grading, and Grade Appeals.
 */

import { APP_CONFIG } from '../../config/env';
import { AppealDecisionState, StudentAppealState } from '../contracts';
import { httpClient } from '../httpClient';
import { mockService } from '../mocks/mockService';
import { Submission, GradeAppeal, GradeAuditLog } from '../../interfaces/velica.interfaces';
import { APPEAL_STATUS } from '../../constants/assessmentConstants';

const isHttp = () => APP_CONFIG.apiMode === 'http';

export const gradingService = {
  async createAppeal(...args: Parameters<typeof mockService.createAppeal>): ReturnType<typeof mockService.createAppeal> {
    if (isHttp()) return httpClient.post<GradeAppeal>('/appeals', args[0]);
    return mockService.createAppeal(...args);
  },
  async getGradeAuditLogs(...args: Parameters<typeof mockService.getGradeAuditLogs>): Promise<GradeAuditLog[]> {
    if (isHttp()) return httpClient.get<GradeAuditLog[]>('/grading/audit-logs', args[0]);
    return mockService.getGradeAuditLogs(...args);
  },
  async getMyAppealState(submissionId: string): Promise<StudentAppealState & { existingId?: string }> {
    if (isHttp()) {
      return httpClient.get<StudentAppealState & { existingId?: string }>(
        `/student/submissions/${encodeURIComponent(submissionId)}/appeal-state`,
      );
    }
    return mockService.getMyAppealState(submissionId);
  },
  async getAppealDecisionState(id: string): Promise<AppealDecisionState> {
    if (isHttp()) {
      return httpClient.get<AppealDecisionState>(`/appeals/${encodeURIComponent(id)}/decision-state`);
    }
    return mockService.getAppealDecisionState(id);
  },
  async getGradingPaper(...args: Parameters<typeof mockService.getGradingPaper>): ReturnType<typeof mockService.getGradingPaper> {
    if (isHttp()) {
      return httpClient.get(`/submissions/${encodeURIComponent(args[0])}/grading-paper`);
    }
    return mockService.getGradingPaper(...args);
  },
  async getMySubmissions(...args: Parameters<typeof mockService.getMySubmissions>): ReturnType<typeof mockService.getMySubmissions> {
    if (isHttp()) return httpClient.get<Submission[]>('/student/submissions');
    return mockService.getMySubmissions(...args);
  },
  async getReleaseReadiness(...args: Parameters<typeof mockService.getGradeReleaseReadiness>): ReturnType<typeof mockService.getGradeReleaseReadiness> {
    if (isHttp()) {
      return httpClient.get(`/assessments/${encodeURIComponent(args[0])}/release-readiness`);
    }
    return mockService.getGradeReleaseReadiness(...args);
  },
  async publishGrades(...args: Parameters<typeof mockService.publishGrades>): ReturnType<typeof mockService.publishGrades> {
    if (isHttp()) {
      return httpClient.post(`/assessments/${encodeURIComponent(args[0])}/publish-grades`);
    }
    return mockService.publishGrades(...args);
  },
  async getSubmissions(assessmentId?: string): Promise<Submission[]> {
    if (isHttp()) return httpClient.get<Submission[]>('/submissions', { assessmentId });
    return mockService.getSubmissions(assessmentId);
  },

  async getSubmissionById(id: string): Promise<Submission | null> {
    if (isHttp()) return httpClient.get<Submission | null>(`/submissions/${encodeURIComponent(id)}`);
    return mockService.getSubmissionById(id);
  },

  async gradeSubmission(...args: Parameters<typeof mockService.gradeSubmission>): ReturnType<typeof mockService.gradeSubmission> {
    if (isHttp()) {
      return httpClient.post<Submission>(`/submissions/${encodeURIComponent(args[0])}/grade`, {
        grades: args[1],
        options: args[2],
      });
    }
    return mockService.gradeSubmission(...args);
  },

  async overrideGrade(
    submissionId: string,
    newScore: number,
    reason: string,
  ): Promise<Submission> {
    if (isHttp()) {
      return httpClient.post<Submission>(`/submissions/${encodeURIComponent(submissionId)}/override-grade`, {
        newScore,
        reason,
      });
    }
    return mockService.overrideGrade(submissionId, newScore, reason);
  },

  async getAppeals(assessmentId?: string): Promise<GradeAppeal[]> {
    if (isHttp()) return httpClient.get<GradeAppeal[]>('/appeals', { assessmentId });
    return mockService.getAppeals(assessmentId);
  },

  async getAppealById(id: string): Promise<GradeAppeal | null> {
    if (isHttp()) return httpClient.get<GradeAppeal | null>(`/appeals/${encodeURIComponent(id)}`);
    return mockService.getAppealById(id);
  },

  async getAppealBySubmissionId(submissionId: string): Promise<GradeAppeal | null> {
    if (isHttp()) {
      return httpClient.get<GradeAppeal | null>(`/submissions/${encodeURIComponent(submissionId)}/appeal`);
    }
    return mockService.getAppealBySubmissionId(submissionId);
  },

  async respondAppeal(
    appealId: string,
    status: typeof APPEAL_STATUS.APPROVED | typeof APPEAL_STATUS.REJECTED,
    response: string,
    newScore?: number,
  ): Promise<GradeAppeal> {
    if (isHttp()) {
      return httpClient.post<GradeAppeal>(`/appeals/${encodeURIComponent(appealId)}/respond`, {
        status,
        response,
        newScore,
      });
    }
    return mockService.respondAppeal(appealId, status, response, newScore);
  },
};
