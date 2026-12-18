/**
 * Class Service
 * Unified abstraction layer for Classes, Syllabi, and Lessons.
 */

import { APP_CONFIG } from '../../config/env';
import { httpClient } from '../httpClient';
import { mockService } from '../mocks/mockService';
import { ClassRoom, ClassMember, Syllabus, Lesson } from '../../interfaces/velica.interfaces';

const isHttp = () => APP_CONFIG.apiMode === 'http';

export const classService = {
  async createClass(...args: Parameters<typeof mockService.createClass>): ReturnType<typeof mockService.createClass> {
    if (isHttp()) return httpClient.post<ClassRoom>('/classes', args[0]);
    return mockService.createClass(...args);
  },
  async updateClass(...args: Parameters<typeof mockService.updateClass>): ReturnType<typeof mockService.updateClass> {
    if (isHttp()) return httpClient.patch(`/classes/${encodeURIComponent(args[0])}`, args[1]);
    return mockService.updateClass(...args);
  },
  async regenerateJoinCode(...args: Parameters<typeof mockService.regenerateJoinCode>): ReturnType<typeof mockService.regenerateJoinCode> {
    if (isHttp()) return httpClient.post<ClassRoom>(`/classes/${encodeURIComponent(args[0])}/join-code/regenerate`);
    return mockService.regenerateJoinCode(...args);
  },
  async deleteClass(...args: Parameters<typeof mockService.deleteClass>): ReturnType<typeof mockService.deleteClass> {
    if (isHttp()) return httpClient.delete<boolean>(`/classes/${encodeURIComponent(args[0])}`);
    return mockService.deleteClass(...args);
  },
  async restoreClass(...args: Parameters<typeof mockService.restoreClass>): ReturnType<typeof mockService.restoreClass> {
    if (isHttp()) return httpClient.post(`/classes/${encodeURIComponent(args[0])}/restore`);
    return mockService.restoreClass(...args);
  },
  async getMemberStudentStats(...args: Parameters<typeof mockService.getMemberStudentStats>): ReturnType<typeof mockService.getMemberStudentStats> {
    if (isHttp()) {
      return httpClient.get(`/class-members/${encodeURIComponent(args[0])}/stats`);
    }
    return mockService.getMemberStudentStats(...args);
  },
  async getSyllabusById(...args: Parameters<typeof mockService.getSyllabusById>): ReturnType<typeof mockService.getSyllabusById> {
    if (isHttp()) return httpClient.get<Syllabus | null>(`/syllabi/${encodeURIComponent(args[0])}`);
    return mockService.getSyllabusById(...args);
  },
  async createSyllabus(...args: Parameters<typeof mockService.createSyllabus>): ReturnType<typeof mockService.createSyllabus> {
    if (isHttp()) return httpClient.post<Syllabus>('/syllabi', args[0]);
    return mockService.createSyllabus(...args);
  },
  async updateSyllabus(...args: Parameters<typeof mockService.updateSyllabus>): ReturnType<typeof mockService.updateSyllabus> {
    if (isHttp()) return httpClient.patch(`/syllabi/${encodeURIComponent(args[0])}`, args[1]);
    return mockService.updateSyllabus(...args);
  },
  async deleteSyllabus(...args: Parameters<typeof mockService.deleteSyllabus>): ReturnType<typeof mockService.deleteSyllabus> {
    if (isHttp()) return httpClient.delete<boolean>(`/syllabi/${encodeURIComponent(args[0])}`);
    return mockService.deleteSyllabus(...args);
  },
  async getLessonById(...args: Parameters<typeof mockService.getLessonById>): ReturnType<typeof mockService.getLessonById> {
    if (isHttp()) return httpClient.get<Lesson | null>(`/lessons/${encodeURIComponent(args[0])}`);
    return mockService.getLessonById(...args);
  },
  async createLesson(...args: Parameters<typeof mockService.createLesson>): ReturnType<typeof mockService.createLesson> {
    if (isHttp()) return httpClient.post<Lesson>('/lessons', args[0]);
    return mockService.createLesson(...args);
  },
  async updateLesson(...args: Parameters<typeof mockService.updateLesson>): ReturnType<typeof mockService.updateLesson> {
    if (isHttp()) return httpClient.patch(`/lessons/${encodeURIComponent(args[0])}`, args[1]);
    return mockService.updateLesson(...args);
  },
  async deleteLesson(...args: Parameters<typeof mockService.deleteLesson>): ReturnType<typeof mockService.deleteLesson> {
    if (isHttp()) return httpClient.delete<boolean>(`/lessons/${encodeURIComponent(args[0])}`);
    return mockService.deleteLesson(...args);
  },
  async getForStudent(...args: Parameters<typeof mockService.getStudentClasses>): ReturnType<typeof mockService.getStudentClasses> {
    if (isHttp()) return httpClient.get<ClassRoom[]>('/student/classes');
    return mockService.getStudentClasses(...args);
  },
  async getResults(...args: Parameters<typeof mockService.getClassResults>): ReturnType<typeof mockService.getClassResults> {
    if (isHttp()) return httpClient.get(`/classes/${encodeURIComponent(args[0])}/results`);
    return mockService.getClassResults(...args);
  },
  async getGradebookAudit(...args: Parameters<typeof mockService.getGradebookAudit>): ReturnType<typeof mockService.getGradebookAudit> {
    if (isHttp()) return httpClient.get(`/classes/${encodeURIComponent(args[0])}/gradebook/audit`);
    return mockService.getGradebookAudit(...args);
  },
  async getGradebook(...args: Parameters<typeof mockService.getGradebook>): ReturnType<typeof mockService.getGradebook> {
    if (isHttp()) return httpClient.get(`/classes/${encodeURIComponent(args[0])}/gradebook`);
    return mockService.getGradebook(...args);
  },
  async getMyGradebook(...args: Parameters<typeof mockService.getMyGradebook>): ReturnType<typeof mockService.getMyGradebook> {
    if (isHttp()) return httpClient.get(`/student/classes/${encodeURIComponent(args[0])}/gradebook`);
    return mockService.getMyGradebook(...args);
  },
  async changeGradebook(...args: Parameters<typeof mockService.changeGradebook>): ReturnType<typeof mockService.changeGradebook> {
    if (isHttp()) return httpClient.post(`/classes/${encodeURIComponent(args[0])}/gradebook`, args[1]);
    return mockService.changeGradebook(...args);
  },
  async joinByCode(...args: Parameters<typeof mockService.joinClass>): ReturnType<typeof mockService.joinClass> {
    if (isHttp()) return httpClient.post<ClassRoom>('/student/classes/join', { code: args[0] });
    return mockService.joinClass(...args);
  },
  async addMember(...args: Parameters<typeof mockService.addClassMember>): ReturnType<typeof mockService.addClassMember> {
    if (isHttp()) return httpClient.post<ClassMember>(`/classes/${encodeURIComponent(args[0].classId)}/members`, args[0]);
    return mockService.addClassMember(...args);
  },
  async removeMember(...args: Parameters<typeof mockService.removeClassMember>): ReturnType<typeof mockService.removeClassMember> {
    if (isHttp()) return httpClient.delete<boolean>(`/class-members/${encodeURIComponent(args[0])}`);
    return mockService.removeClassMember(...args);
  },
  async restoreMember(...args: Parameters<typeof mockService.restoreClassMember>): ReturnType<typeof mockService.restoreClassMember> {
    if (isHttp()) return httpClient.post(`/class-members/${encodeURIComponent(args[0])}/restore`);
    return mockService.restoreClassMember(...args);
  },
  async previewRoster(...args: Parameters<typeof mockService.previewRoster>): ReturnType<typeof mockService.previewRoster> {
    if (isHttp()) {
      return httpClient.post(`/classes/${encodeURIComponent(args[0])}/roster/preview`, { emails: args[1] });
    }
    return mockService.previewRoster(...args);
  },
  async confirmRoster(...args: Parameters<typeof mockService.confirmRoster>): ReturnType<typeof mockService.confirmRoster> {
    if (isHttp()) {
      return httpClient.post(`/classes/${encodeURIComponent(args[0])}/roster/confirm`, { emails: args[1] });
    }
    return mockService.confirmRoster(...args);
  },
  async getAll(): Promise<ClassRoom[]> {
    if (isHttp()) return httpClient.get<ClassRoom[]>('/classes');
    return mockService.getClasses();
  },

  async getById(id: string): Promise<ClassRoom | null> {
    if (isHttp()) return httpClient.get<ClassRoom | null>(`/classes/${encodeURIComponent(id)}`);
    return mockService.getClassById(id);
  },

  async getMembers(classId: string, includeDeleted = true): Promise<ClassMember[]> {
    if (isHttp()) {
      return httpClient.get<ClassMember[]>(`/classes/${encodeURIComponent(classId)}/members`, {
        includeDeleted,
      });
    }
    return mockService.getClassMembers(classId, includeDeleted);
  },

  async getSyllabi(): Promise<Syllabus[]> {
    if (isHttp()) return httpClient.get<Syllabus[]>('/syllabi');
    return mockService.getSyllabi();
  },

  async getLessons(syllabusId?: string): Promise<Lesson[]> {
    if (isHttp()) return httpClient.get<Lesson[]>('/lessons', { syllabusId });
    return mockService.getLessons(syllabusId);
  },
};
