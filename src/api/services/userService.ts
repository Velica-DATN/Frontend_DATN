/**
 * User & Authentication Service
 * Unified abstraction layer for User Management, Profiles, and Active Sessions.
 */

import { APP_CONFIG } from '../../config/env';
import { httpClient } from '../httpClient';
import { mockService } from '../mocks/mockService';
import { SystemNotification, User } from '../../interfaces/velica.interfaces';
import { UserRole } from '../../constants/roleConstants';

const isHttp = () => APP_CONFIG.apiMode === 'http';

export const userService = {
  async fetchSessionUser(): Promise<User | null> {
    if (isHttp()) {
      try {
        return await httpClient.get<User>('/auth/me');
      } catch {
        return null;
      }
    }
    return mockService.fetchSessionUser();
  },

  async login(credentials: { usernameOrEmail: string; password?: string }) {
    if (isHttp()) {
      return httpClient.post<{
        status: 'SUCCESS' | 'PENDING' | 'REJECTED' | 'SUSPENDED';
        user: User;
        role?: UserRole;
        reason?: string;
      }>('/auth/login', credentials);
    }
    return mockService.login(credentials);
  },

  async logout(): Promise<void> {
    if (isHttp()) {
      await httpClient.post<void>('/auth/logout');
      return;
    }
    await mockService.logout();
  },

  async getAll(): Promise<User[]> {
    if (isHttp()) return httpClient.get<User[]>('/users');
    return mockService.getUsers();
  },

  async checkEmailExists(email: string, excludeUserId?: string): Promise<boolean> {
    if (isHttp()) {
      const res = await httpClient.get<{ exists: boolean }>('/users/check-email', {
        email,
        excludeUserId,
      });
      return res.exists;
    }
    return mockService.checkEmailExists(email, excludeUserId);
  },

  async updateUser(id: string, data: Partial<User>): Promise<User | null> {
    if (isHttp()) return httpClient.patch<User | null>(`/users/${encodeURIComponent(id)}`, data);
    return mockService.updateUser(id, data);
  },

  async updateAvatar(id: string, file: File | null): Promise<User> {
    if (isHttp()) {
      if (!file) return httpClient.delete<User>(`/users/${encodeURIComponent(id)}/avatar`);
      const formData = new FormData();
      formData.append('avatar', file);
      return httpClient.upload<User>(`/users/${encodeURIComponent(id)}/avatar`, formData);
    }
    return mockService.updateAvatar(id, file);
  },

  async approveUser(id: string): Promise<User | null> {
    if (isHttp()) return httpClient.post<User | null>(`/users/${encodeURIComponent(id)}/approve`);
    return mockService.approveUser(id);
  },

  async rejectUser(id: string, reason: string): Promise<User | null> {
    if (isHttp()) return httpClient.post<User | null>(`/users/${encodeURIComponent(id)}/reject`, { reason });
    return mockService.rejectUser(id, reason);
  },

  async suspendUser(id: string, reason: string): Promise<User | null> {
    if (isHttp()) return httpClient.post<User | null>(`/users/${encodeURIComponent(id)}/suspend`, { reason });
    return mockService.suspendUser(id, reason);
  },

  async createTeacher(data: Parameters<typeof mockService.createTeacher>[0]) {
    if (isHttp()) {
      return httpClient.post<Awaited<ReturnType<typeof mockService.createTeacher>>>('/users/teachers', data);
    }
    return mockService.createTeacher(data);
  },

  async createUser(data: Parameters<typeof mockService.createUser>[0]) {
    if (isHttp()) return httpClient.post<User>('/users', data);
    return mockService.createUser(data);
  },

  async setArchived(id: string, archived: boolean) {
    if (isHttp()) return httpClient.patch<User>(`/users/${encodeURIComponent(id)}/archive`, { archived });
    return mockService.setUserArchived(id, archived);
  },

  async resetCredentials(id: string) {
    if (isHttp()) {
      return httpClient.post<Awaited<ReturnType<typeof mockService.resetUserCredentials>>>(
        `/users/${encodeURIComponent(id)}/reset-credentials`
      );
    }
    return mockService.resetUserCredentials(id);
  },

  async deleteUnactivated(id: string, reason: string) {
    if (isHttp()) {
      return httpClient.request<boolean>(`/users/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        body: { reason },
      });
    }
    return mockService.deleteUser(id, reason);
  },

  async previewTeacherImport(fields: string[][]) {
    if (isHttp()) {
      return httpClient.post<Awaited<ReturnType<typeof mockService.previewTeacherImport>>>(
        '/users/teachers/import/preview',
        { fields }
      );
    }
    return mockService.previewTeacherImport(fields);
  },

  async confirmTeacherImport(fields: string[][]) {
    if (isHttp()) {
      return httpClient.post<number>('/users/teachers/import/confirm', { fields });
    }
    return mockService.confirmTeacherImport(fields);
  },

  async getMyNotifications(): Promise<Array<SystemNotification & { read: boolean }>> {
    if (isHttp()) return httpClient.get<Array<SystemNotification & { read: boolean }>>('/notifications/me');
    return mockService.getMyNotifications();
  },

  async markNotificationsRead(id?: string): Promise<void> {
    if (isHttp()) {
      await httpClient.post<void>('/notifications/read', { id });
      return;
    }
    await mockService.markNotificationsRead(id);
  },

  async requestPasswordReset(email: string) {
    if (isHttp()) {
      return httpClient.post<Awaited<ReturnType<typeof mockService.requestPasswordReset>>>(
        '/auth/password-reset/request',
        { email }
      );
    }
    return mockService.requestPasswordReset(email);
  },

  async verifyPasswordResetCode(email: string, otp: string) {
    if (isHttp()) {
      return httpClient.post<Awaited<ReturnType<typeof mockService.verifyPasswordResetOtp>>>(
        '/auth/password-reset/verify',
        { email, otp }
      );
    }
    return mockService.verifyPasswordResetOtp(email, otp);
  },

  async resetPassword(email: string, token: string, newPassword: string) {
    if (isHttp()) {
      return httpClient.post<{ success: boolean }>('/auth/password-reset/confirm', {
        email,
        token,
        newPassword,
      });
    }
    return mockService.resetPasswordWithToken(email, token, newPassword);
  },

  async sendRegistrationCode(email: string) {
    if (isHttp()) {
      return httpClient.post<Awaited<ReturnType<typeof mockService.sendRegistrationOtp>>>(
        '/auth/register/otp',
        { email }
      );
    }
    return mockService.sendRegistrationOtp(email);
  },

  async verifyRegistrationCode(email: string, otp: string) {
    if (isHttp()) {
      return httpClient.post<{ success: boolean }>('/auth/register/verify', { email, otp });
    }
    return mockService.verifyRegistrationOtp(email, otp);
  },

  async registerStudent(data: { fullName: string; email: string; password: string }) {
    if (isHttp()) return httpClient.post<User>('/auth/register', data);
    return mockService.registerStudent(data);
  },

  async sendProfileSecurityOtp(userId: string) {
    if (isHttp()) {
      return httpClient.post<Awaited<ReturnType<typeof mockService.sendProfileSecurityOtp>>>(
        '/auth/profile-security/otp',
        { userId }
      );
    }
    return mockService.sendProfileSecurityOtp(userId);
  },

  async changePassword(userId: string, currentPassword: string, newPassword: string, otp: string) {
    if (isHttp()) {
      return httpClient.post<{ success: boolean }>('/auth/change-password', {
        userId,
        currentPassword,
        newPassword,
        otp,
      });
    }
    return mockService.changePassword(userId, currentPassword, newPassword, otp);
  },
};
