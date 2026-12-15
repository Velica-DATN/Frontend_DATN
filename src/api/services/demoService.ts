import { APP_CONFIG } from '../../config/env';
import { ApiError } from '../apiError';
import { mockService } from '../mocks/mockService';
import { ROLE, type UserRole } from '../../constants/roleConstants';

const googleFailureCodes = {
  DENIED: 'GOOGLE_AUTH_DENIED',
  UNLINKED: 'GOOGLE_AUTH_UNLINKED',
  OCCUPIED: 'SESSION_ALREADY_ACTIVE',
} as const;

export type DemoGoogleScenario = UserRole | 'NEW' | keyof typeof googleFailureCodes;

const enabled = APP_CONFIG.enableDemoUi;

export const demoService = {
  enabled,
  defaultGoogleScenario: ROLE.STUDENT,
  googleScenarios: [
    ...Object.values(ROLE).map((role) => ({ value: role, role })),
    { value: 'NEW', label: 'Sinh viên chưa đăng ký' },
    { value: 'DENIED', label: 'Nhà cung cấp từ chối' },
    { value: 'UNLINKED', label: 'Email chưa liên kết hoặc bị trùng' },
    { value: 'OCCUPIED', label: 'Đã có phiên Web hoạt động' },
  ] as const,
  async enterRole(role: UserRole) {
    if (!enabled) throw new ApiError('DEMO_DISABLED');
    return mockService.enterDemoRole(role);
  },
  async signInWithGoogle(scenario: DemoGoogleScenario) {
    if (!enabled) throw new ApiError('DEMO_DISABLED');
    switch (scenario) {
      case 'NEW':
        return 'REGISTER' as const;
      case 'DENIED':
      case 'UNLINKED':
      case 'OCCUPIED':
        throw new ApiError(googleFailureCodes[scenario]);
      default:
        await mockService.enterDemoRole(scenario);
        return 'SUCCESS' as const;
    }
  },
};
