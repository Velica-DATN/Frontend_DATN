/**
 * User & Authentication Service
 * Unified abstraction layer for User Management, Profiles, and Active Roles.
 */

import { mockService } from '../mocks/mockService';
import { User } from '../../interfaces/velica.interfaces';
import { UserRole } from '../../constants/roleConstants';

export const userService = {
  updateAvatar: mockService.updateAvatar,
  approveUser: mockService.approveUser,
  changePassword: mockService.changePassword,
  checkEmailExists: mockService.checkEmailExists,
  createTeacher: mockService.createTeacher,
  createUser: mockService.createUser,
  rejectUser: mockService.rejectUser,
  sendProfileSecurityOtp: mockService.sendProfileSecurityOtp,
  suspendUser: mockService.suspendUser,
  async getAll(): Promise<User[]> {
    return mockService.getUsers();
  },

  getCurrentUser(): User {
    return mockService.getCurrentUser();
  },

  getCurrentRole(): UserRole {
    return mockService.getCurrentRole();
  },

  previewTeacherImport: mockService.previewTeacherImport,
  confirmTeacherImport: mockService.confirmTeacherImport,
  enterDemoRole: mockService.enterDemoRole,
  getSessionUser: mockService.getSessionUser,
  login: mockService.login,
  logout: mockService.logout,
  setArchived: mockService.setUserArchived,
  resetCredentials: mockService.resetUserCredentials,
  deleteUnactivated: mockService.deleteUser,
  getMyNotifications: mockService.getMyNotifications,
  markNotificationsRead: mockService.markNotificationsRead,
  requestPasswordReset: mockService.requestPasswordReset,
  verifyPasswordResetCode: mockService.verifyPasswordResetOtp,
  resetPassword: mockService.resetPasswordWithToken,
  sendRegistrationCode: mockService.sendRegistrationOtp,
  verifyRegistrationCode: mockService.verifyRegistrationOtp,
  registerStudent: mockService.registerStudent,

  async updateUser(id: string, data: Partial<User>): Promise<User | null> {
    return mockService.updateUser(id, data);
  },
};
