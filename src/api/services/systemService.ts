import { APP_CONFIG } from '../../config/env';
import { AdminDashboardSummary } from '../contracts';
import { httpClient } from '../httpClient';
import { mockService } from '../mocks/mockService';
import { AuditLogItem } from '../../interfaces/velica.interfaces';

const isHttp = () => APP_CONFIG.apiMode === 'http';

export const systemService = {
  async getAuditLogs(): Promise<AuditLogItem[]> {
    if (isHttp()) return httpClient.get<AuditLogItem[]>('/admin/audit-logs');
    return mockService.getAuditLogs();
  },

  async isMaintenanceMode(): Promise<boolean> {
    if (isHttp()) {
      const res = await httpClient.get<{ enabled: boolean }>('/system/maintenance');
      return res.enabled;
    }
    return mockService.isMaintenanceMode();
  },

  async setMaintenanceMode(enabled: boolean): Promise<boolean> {
    if (isHttp()) {
      const res = await httpClient.put<{ enabled: boolean }>('/system/maintenance', { enabled });
      return res.enabled;
    }
    return mockService.setMaintenanceMode(enabled);
  },

  async getDashboardSummary(): Promise<AdminDashboardSummary> {
    if (isHttp()) {
      return httpClient.get<AdminDashboardSummary>('/admin/dashboard/summary');
    }
    return mockService.getDashboardSummary();
  },
};
