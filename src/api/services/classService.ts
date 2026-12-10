/**
 * Class Service
 * Unified abstraction layer for Classes, Syllabi, and Lessons.
 */

import { mockService } from '../mocks/mockService';
import { ClassRoom, ClassMember, Syllabus, Lesson } from '../../interfaces/velica.interfaces';

export const classService = {
  createClass: mockService.createClass,
  updateClass: mockService.updateClass,
  deleteClass: mockService.deleteClass,
  restoreClass: mockService.restoreClass,
  getMemberStudentStats: mockService.getMemberStudentStats,
  getSyllabusById: mockService.getSyllabusById,
  createSyllabus: mockService.createSyllabus,
  updateSyllabus: mockService.updateSyllabus,
  deleteSyllabus: mockService.deleteSyllabus,
  getLessonById: mockService.getLessonById,
  createLesson: mockService.createLesson,
  updateLesson: mockService.updateLesson,
  deleteLesson: mockService.deleteLesson,
  getForStudent: mockService.getStudentClasses,
  getResults: mockService.getClassResults,
  getGradebookAudit: mockService.getGradebookAudit,
  getGradebook: mockService.getGradebook,
  getMyGradebook: mockService.getMyGradebook,
  changeGradebook: mockService.changeGradebook,
  joinByCode: mockService.joinClass,
  addMember: mockService.addClassMember,
  removeMember: mockService.removeClassMember,
  restoreMember: mockService.restoreClassMember,
  previewRoster: mockService.previewRoster,
  confirmRoster: mockService.confirmRoster,
  async getAll(): Promise<ClassRoom[]> {
    return mockService.getClasses();
  },

  async getById(id: string): Promise<ClassRoom | null> {
    return mockService.getClassById(id);
  },

  async getMembers(classId: string, includeDeleted = true): Promise<ClassMember[]> {
    return mockService.getClassMembers(classId, includeDeleted);
  },

  async getSyllabi(): Promise<Syllabus[]> {
    return mockService.getSyllabi();
  },

  async getLessons(syllabusId?: string): Promise<Lesson[]> {
    return mockService.getLessons(syllabusId);
  },
};
