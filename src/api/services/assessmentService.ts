/**
 * Assessment Service
 * Unified abstraction layer for managing Assessments & Exams.
 * Routes to HTTP backend when VITE_API_MODE=http, or mockService in local demo mode.
 */

import { APP_CONFIG } from '../../config/env';
import { httpClient } from '../httpClient';
import { mockService } from '../mocks/mockService';
import { Assessment, AuditLogItem, ExamAttempt, ExamOperationsSnapshot, Question } from '../../interfaces/velica.interfaces';

const isHttp = () => APP_CONFIG.apiMode === 'http';

export const assessmentService = {
  async getForStudent(...args: Parameters<typeof mockService.getStudentAssessments>): ReturnType<typeof mockService.getStudentAssessments> {
    if (isHttp()) return httpClient.get('/student/assessments');
    return mockService.getStudentAssessments(...args);
  },
  async getAuthoringQuestions(...args: Parameters<typeof mockService.getAuthoringQuestions>): ReturnType<typeof mockService.getAuthoringQuestions> {
    if (isHttp()) return httpClient.get<Question[]>(`/classes/${encodeURIComponent(args[0])}/authoring-questions`);
    return mockService.getAuthoringQuestions(...args);
  },
  async getAuditTrail(...args: Parameters<typeof mockService.getAssessmentAuditTrail>): ReturnType<typeof mockService.getAssessmentAuditTrail> {
    if (isHttp()) return httpClient.get<AuditLogItem[]>(`/assessments/${encodeURIComponent(args[0])}/audit`);
    return mockService.getAssessmentAuditTrail(...args);
  },
  async getReleasedQuestions(...args: Parameters<typeof mockService.getReleasedQuestions>): ReturnType<typeof mockService.getReleasedQuestions> {
    if (isHttp()) return httpClient.get(`/assessments/${encodeURIComponent(args[0])}/released-questions`);
    return mockService.getReleasedQuestions(...args);
  },
  async getStudentDetails(...args: Parameters<typeof mockService.getStudentAssessment>): ReturnType<typeof mockService.getStudentAssessment> {
    if (isHttp()) return httpClient.get(`/student/assessments/${encodeURIComponent(args[0])}`);
    return mockService.getStudentAssessment(...args);
  },
  async getExamQuestions(...args: Parameters<typeof mockService.getQuestionsForExam>): ReturnType<typeof mockService.getQuestionsForExam> {
    if (isHttp()) return httpClient.get<Question[]>(`/student/assessments/${encodeURIComponent(args[0])}/questions`);
    return mockService.getQuestionsForExam(...args);
  },
  async submit(...args: Parameters<typeof mockService.submitExam>): ReturnType<typeof mockService.submitExam> {
    if (isHttp()) {
      return httpClient.post(`/student/assessments/${encodeURIComponent(args[0])}/submit`);
    }
    return mockService.submitExam(...args);
  },
  async getOperations(...args: Parameters<typeof mockService.getExamOperations>): Promise<ExamOperationsSnapshot> {
    if (isHttp()) return httpClient.get<ExamOperationsSnapshot>(`/assessments/${encodeURIComponent(args[0])}/operations`);
    return mockService.getExamOperations(...args);
  },
  async reportAttemptPresence(...args: Parameters<typeof mockService.reportAttemptPresence>): ReturnType<typeof mockService.reportAttemptPresence> {
    if (isHttp()) {
      return httpClient.post(`/student/assessments/${encodeURIComponent(args[0])}/presence`, { attemptId: args[1] });
    }
    return mockService.reportAttemptPresence(...args);
  },
  async recordObservation(...args: Parameters<typeof mockService.recordExamObservation>): ReturnType<typeof mockService.recordExamObservation> {
    if (isHttp()) {
      return httpClient.post(`/student/assessments/${encodeURIComponent(args[0])}/observations`);
    }
    return mockService.recordExamObservation(...args);
  },
  async getMyProctoringSummary(...args: Parameters<typeof mockService.getMyProctoringSummary>): ReturnType<typeof mockService.getMyProctoringSummary> {
    if (isHttp()) {
      return httpClient.get(`/student/assessments/${encodeURIComponent(args[0])}/proctoring-summary`);
    }
    return mockService.getMyProctoringSummary(...args);
  },
  async saveExamNote(...args: Parameters<typeof mockService.saveExamNote>): ReturnType<typeof mockService.saveExamNote> {
    if (isHttp()) {
      return httpClient.post(`/assessments/${encodeURIComponent(args[0])}/notes`, { text: args[1], id: args[2] });
    }
    return mockService.saveExamNote(...args);
  },
  async deleteExamNote(...args: Parameters<typeof mockService.deleteExamNote>): ReturnType<typeof mockService.deleteExamNote> {
    if (isHttp()) {
      return httpClient.delete(`/assessments/${encodeURIComponent(args[0])}/notes/${encodeURIComponent(args[1])}`);
    }
    return mockService.deleteExamNote(...args);
  },
  async getFinalizedAnswers(...args: Parameters<typeof mockService.getFinalizedExamAnswers>): ReturnType<typeof mockService.getFinalizedExamAnswers> {
    if (isHttp()) {
      return httpClient.get(`/assessments/${encodeURIComponent(args[0])}/students/${encodeURIComponent(args[1])}/answers`);
    }
    return mockService.getFinalizedExamAnswers(...args);
  },
  async finalizeStudentAttempt(...args: Parameters<typeof mockService.finalizeStudentAttempt>): ReturnType<typeof mockService.finalizeStudentAttempt> {
    if (isHttp()) {
      return httpClient.post(
        `/assessments/${encodeURIComponent(args[0])}/students/${encodeURIComponent(args[1])}/finalize`,
        { reason: args[2] },
      );
    }
    return mockService.finalizeStudentAttempt(...args);
  },
  async duplicate(...args: Parameters<typeof mockService.duplicateAssessment>): ReturnType<typeof mockService.duplicateAssessment> {
    if (isHttp()) return httpClient.post<Assessment>(`/assessments/${encodeURIComponent(args[0])}/duplicate`);
    return mockService.duplicateAssessment(...args);
  },
  async previewDraftImport(...args: Parameters<typeof mockService.previewDraftImport>): ReturnType<typeof mockService.previewDraftImport> {
    if (isHttp()) {
      return httpClient.post(`/assessments/${encodeURIComponent(args[0])}/import/preview`, { rows: args[1] });
    }
    return mockService.previewDraftImport(...args);
  },
  async confirmDraftImport(...args: Parameters<typeof mockService.confirmDraftImport>): ReturnType<typeof mockService.confirmDraftImport> {
    if (isHttp()) {
      return httpClient.post(`/assessments/${encodeURIComponent(args[0].assessmentId)}/import/confirm`, args[0]);
    }
    return mockService.confirmDraftImport(...args);
  },
  async startExam(...args: Parameters<typeof mockService.startExam>): ReturnType<typeof mockService.startExam> {
    if (isHttp()) return httpClient.post<ExamAttempt>(`/student/assessments/${encodeURIComponent(args[0])}/start`);
    return mockService.startExam(...args);
  },
  async getMyAttempt(...args: Parameters<typeof mockService.getMyAttempt>): ReturnType<typeof mockService.getMyAttempt> {
    if (isHttp()) return httpClient.get<ExamAttempt | null>(`/student/assessments/${encodeURIComponent(args[0])}/attempt`);
    return mockService.getMyAttempt(...args);
  },
  async saveExamAnswers(...args: Parameters<typeof mockService.saveExamAnswers>): ReturnType<typeof mockService.saveExamAnswers> {
    if (isHttp()) {
      return httpClient.put(`/student/assessments/${encodeURIComponent(args[0])}/answers`, {
        revision: args[1],
        answers: args[2],
      });
    }
    return mockService.saveExamAnswers(...args);
  },
  async getAll(classId?: string): Promise<Assessment[]> {
    if (isHttp()) return httpClient.get<Assessment[]>('/assessments', { classId });
    return mockService.getAssessments(classId);
  },

  async getById(id: string): Promise<Assessment | null> {
    if (isHttp()) return httpClient.get<Assessment | null>(`/assessments/${encodeURIComponent(id)}`);
    return mockService.getAssessmentById(id);
  },

  async create(data: Omit<Assessment, 'id' | 'createdAt'>): Promise<Assessment> {
    if (isHttp()) return httpClient.post<Assessment>('/assessments', data);
    return mockService.createAssessment(data);
  },

  async update(id: string, data: Partial<Assessment>, revision?: number): Promise<Assessment | null> {
    if (isHttp()) {
      return httpClient.patch<Assessment | null>(`/assessments/${encodeURIComponent(id)}`, {
        ...data,
        revision,
      });
    }
    return mockService.updateAssessment(id, data, revision);
  },

  async publish(id: string, revision?: number): Promise<Assessment | null> {
    if (isHttp()) {
      return httpClient.post<Assessment | null>(`/assessments/${encodeURIComponent(id)}/publish`, {
        revision,
      });
    }
    return mockService.publishAssessment(id, revision);
  },

  async delete(id: string): Promise<boolean> {
    if (isHttp()) return httpClient.delete<boolean>(`/assessments/${encodeURIComponent(id)}`);
    return mockService.deleteAssessment(id);
  },
};
