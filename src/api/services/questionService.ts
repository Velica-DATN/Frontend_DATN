/**
 * Question Service
 * Unified abstraction layer for Question Bank and Rubrics.
 */

import { mockService } from '../mocks/mockService';
import { Question, QuestionLevel, Rubric } from '../../interfaces/velica.interfaces';

export const questionService = {
  createQuestionLevel: mockService.createQuestionLevel,
  updateQuestionLevel: mockService.updateQuestionLevel,
  deleteQuestionLevel: mockService.deleteQuestionLevel,
  createRubric: mockService.createRubric,
  updateRubric: mockService.updateRubric,
  deleteRubric: mockService.deleteRubric,
  getBlueprintSuggestion: mockService.getBlueprintSuggestion,
  getExamScope: mockService.getExamQuestionScope,
  generateExamPreview: mockService.generateExamPreview,
  previewImport: mockService.previewQuestionImport,
  confirmImport: mockService.confirmQuestionImport,
  async getAll(filter?: {
    type?: string;
    difficulty?: string;
    lessonId?: string;
    cloId?: string;
  }): Promise<Question[]> {
    return mockService.getQuestions(filter);
  },

  async getById(id: string): Promise<Question | null> {
    return mockService.getQuestionById(id);
  },

  async create(data: Omit<Question, 'id' | 'createdAt' | 'updatedAt' | 'imageUrl' | 'imageName'>, image?: File | null): Promise<Question> {
    return mockService.createQuestion(data, image);
  },

  async update(id: string, data: Partial<Omit<Question, 'imageUrl' | 'imageName'>>, image?: File | null): Promise<Question | null> {
    return mockService.updateQuestion(id, data, image);
  },

  async delete(id: string): Promise<boolean> {
    return mockService.deleteQuestion(id);
  },

  async getLevels(): Promise<QuestionLevel[]> {
    return mockService.getQuestionLevels();
  },

  async getRubrics(): Promise<Rubric[]> {
    return mockService.getRubrics();
  },

  async getRubricById(id: string): Promise<Rubric | null> {
    return mockService.getRubricById(id);
  },
};
