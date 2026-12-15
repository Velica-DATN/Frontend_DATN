/**
 * Question Service
 * Unified abstraction layer for Question Bank and Rubrics.
 */

import { APP_CONFIG } from '../../config/env';
import { httpClient } from '../httpClient';
import { mockService } from '../mocks/mockService';
import { mediaService } from './mediaService';
import { Question, QuestionLevel, Rubric } from '../../interfaces/velica.interfaces';

const isHttp = () => APP_CONFIG.apiMode === 'http';

export const questionService = {
  async createQuestionLevel(...args: Parameters<typeof mockService.createQuestionLevel>): ReturnType<typeof mockService.createQuestionLevel> {
    if (isHttp()) return httpClient.post<QuestionLevel>('/question-levels', args[0]);
    return mockService.createQuestionLevel(...args);
  },
  async updateQuestionLevel(...args: Parameters<typeof mockService.updateQuestionLevel>): ReturnType<typeof mockService.updateQuestionLevel> {
    if (isHttp()) return httpClient.patch<QuestionLevel | null>(`/question-levels/${encodeURIComponent(args[0])}`, args[1]);
    return mockService.updateQuestionLevel(...args);
  },
  async deleteQuestionLevel(...args: Parameters<typeof mockService.deleteQuestionLevel>): ReturnType<typeof mockService.deleteQuestionLevel> {
    if (isHttp()) return httpClient.delete<boolean>(`/question-levels/${encodeURIComponent(args[0])}`);
    return mockService.deleteQuestionLevel(...args);
  },
  async createRubric(...args: Parameters<typeof mockService.createRubric>): ReturnType<typeof mockService.createRubric> {
    if (isHttp()) return httpClient.post<Rubric>('/rubrics', args[0]);
    return mockService.createRubric(...args);
  },
  async updateRubric(...args: Parameters<typeof mockService.updateRubric>): ReturnType<typeof mockService.updateRubric> {
    if (isHttp()) return httpClient.patch<Rubric | null>(`/rubrics/${encodeURIComponent(args[0])}`, args[1]);
    return mockService.updateRubric(...args);
  },
  async deleteRubric(...args: Parameters<typeof mockService.deleteRubric>): ReturnType<typeof mockService.deleteRubric> {
    if (isHttp()) return httpClient.delete<boolean>(`/rubrics/${encodeURIComponent(args[0])}`);
    return mockService.deleteRubric(...args);
  },
  async getBlueprintSuggestion(...args: Parameters<typeof mockService.getBlueprintSuggestion>): ReturnType<typeof mockService.getBlueprintSuggestion> {
    if (isHttp()) {
      return httpClient.get(`/classes/${encodeURIComponent(args[0])}/blueprint-suggestion`);
    }
    return mockService.getBlueprintSuggestion(...args);
  },
  async getExamScope(...args: Parameters<typeof mockService.getExamQuestionScope>): ReturnType<typeof mockService.getExamQuestionScope> {
    if (isHttp()) {
      return httpClient.get(`/classes/${encodeURIComponent(args[0])}/exam-scope`);
    }
    return mockService.getExamQuestionScope(...args);
  },
  async generateExamPreview(...args: Parameters<typeof mockService.generateExamPreview>): ReturnType<typeof mockService.generateExamPreview> {
    if (isHttp()) {
      return httpClient.post('/questions/exam-preview', args[0]);
    }
    return mockService.generateExamPreview(...args);
  },
  async previewImport(...args: Parameters<typeof mockService.previewQuestionImport>): ReturnType<typeof mockService.previewQuestionImport> {
    if (isHttp()) {
      return httpClient.post('/questions/import/preview', { fields: args[0], classId: args[1] });
    }
    return mockService.previewQuestionImport(...args);
  },
  async confirmImport(...args: Parameters<typeof mockService.confirmQuestionImport>): ReturnType<typeof mockService.confirmQuestionImport> {
    if (isHttp()) {
      return httpClient.post('/questions/import/confirm', { fields: args[0], classId: args[1] });
    }
    return mockService.confirmQuestionImport(...args);
  },
  async getAll(filter?: {
    type?: string;
    difficulty?: string;
    lessonId?: string;
    cloId?: string;
  }): Promise<Question[]> {
    if (isHttp()) return httpClient.get<Question[]>('/questions', filter);
    return mockService.getQuestions(filter);
  },

  async getById(id: string): Promise<Question | null> {
    if (isHttp()) return httpClient.get<Question | null>(`/questions/${encodeURIComponent(id)}`);
    return mockService.getQuestionById(id);
  },

  async create(
    data: Omit<Question, 'id' | 'createdAt' | 'updatedAt' | 'imageUrl' | 'imageName'>,
    image?: File | null,
  ): Promise<Question> {
    if (isHttp()) {
      const uploaded = image ? await mediaService.uploadImage(image) : undefined;
      return httpClient.post<Question>('/questions', {
        ...data,
        ...(uploaded ? { imageUrl: uploaded.url, imageName: uploaded.fileName } : {}),
      });
    }
    return mockService.createQuestion(data, image);
  },

  async update(
    id: string,
    data: Partial<Omit<Question, 'imageUrl' | 'imageName'>>,
    image?: File | null,
  ): Promise<Question | null> {
    if (isHttp()) {
      const uploaded = image ? await mediaService.uploadImage(image) : undefined;
      return httpClient.patch<Question | null>(`/questions/${encodeURIComponent(id)}`, {
        ...data,
        ...(uploaded ? { imageUrl: uploaded.url, imageName: uploaded.fileName } : {}),
      });
    }
    return mockService.updateQuestion(id, data, image);
  },

  async delete(id: string): Promise<boolean> {
    if (isHttp()) return httpClient.delete<boolean>(`/questions/${encodeURIComponent(id)}`);
    return mockService.deleteQuestion(id);
  },

  async getLevels(): Promise<QuestionLevel[]> {
    if (isHttp()) return httpClient.get<QuestionLevel[]>('/question-levels');
    return mockService.getQuestionLevels();
  },

  async getRubrics(): Promise<Rubric[]> {
    if (isHttp()) return httpClient.get<Rubric[]>('/rubrics');
    return mockService.getRubrics();
  },

  async getRubricById(id: string): Promise<Rubric | null> {
    if (isHttp()) return httpClient.get<Rubric | null>(`/rubrics/${encodeURIComponent(id)}`);
    return mockService.getRubricById(id);
  },
};
