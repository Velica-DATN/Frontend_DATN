/**
 * Assessment Service
 * Unified abstraction layer for managing Assessments & Exams.
 * Backed by mockService currently; seamlessly points to REST/GraphQL backend in production.
 */

import { mockService } from '../mocks/mockService';
import { Assessment } from '../../interfaces/velica.interfaces';

export const assessmentService = {
  getForStudent: mockService.getStudentAssessments,
  getAuthoringQuestions: mockService.getAuthoringQuestions,
  getAuditTrail: mockService.getAssessmentAuditTrail,
  getReleasedQuestions: mockService.getReleasedQuestions,
  getStudentDetails: mockService.getStudentAssessment,
  getExamQuestions: mockService.getQuestionsForExam,
  submit: mockService.submitExam,
  getOperations: mockService.getExamOperations,
  reportAttemptPresence: mockService.reportAttemptPresence,
  recordObservation: mockService.recordExamObservation,
  getMyProctoringSummary: mockService.getMyProctoringSummary,
  saveExamNote: mockService.saveExamNote,
  deleteExamNote: mockService.deleteExamNote,
  getFinalizedAnswers: mockService.getFinalizedExamAnswers,
  finalizeStudentAttempt: mockService.finalizeStudentAttempt,
  duplicate: mockService.duplicateAssessment,
  previewDraftImport: mockService.previewDraftImport,
  confirmDraftImport: mockService.confirmDraftImport,
  startExam: mockService.startExam,
  getMyAttempt: mockService.getMyAttempt,
  saveExamAnswers: mockService.saveExamAnswers,
  async getAll(classId?: string): Promise<Assessment[]> {
    return mockService.getAssessments(classId);
  },

  async getById(id: string): Promise<Assessment | null> {
    return mockService.getAssessmentById(id);
  },

  async create(data: Omit<Assessment, 'id' | 'createdAt'>): Promise<Assessment> {
    return mockService.createAssessment(data);
  },

  async update(id: string, data: Partial<Assessment>, revision?: number): Promise<Assessment | null> {
    return mockService.updateAssessment(id, data, revision);
  },

  async publish(id: string, revision?: number): Promise<Assessment | null> {
    return mockService.publishAssessment(id, revision);
  },

  async delete(id: string): Promise<boolean> {
    return mockService.deleteAssessment(id);
  },
};
