import { mockService } from '../mocks/mockService';

export const systemService = {
  getAuditLogs: mockService.getAuditLogs,
  isMaintenanceMode: mockService.isMaintenanceMode,
  setMaintenanceMode: mockService.setMaintenanceMode,
};
