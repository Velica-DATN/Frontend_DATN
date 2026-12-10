import { DemoServiceError } from '../apiError';
import { mockService } from '../mocks/mockService';
import { ROLE, type UserRole } from '../../constants/roleConstants';

const googleFailures = {
  DENIED: 'Google không cấp quyền. Bạn có thể thử lại.',
  UNLINKED: 'Không thể đối chiếu tài khoản với email Google.',
  OCCUPIED: 'Tài khoản đang có một phiên Web hoạt động.',
} as const;

export type DemoGoogleScenario = UserRole | 'NEW' | keyof typeof googleFailures;

const enabled = import.meta.env.VITE_ENABLE_DEMO_UI !== 'false';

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
  enterRole(role: UserRole) {
    if (!enabled) throw new DemoServiceError('Không mở được khu vực demo.');
    return mockService.enterDemoRole(role);
  },
  signInWithGoogle(scenario: DemoGoogleScenario) {
    if (!enabled) throw new DemoServiceError('Không thể đăng nhập demo.');
    switch (scenario) {
      case 'NEW': return 'REGISTER';
      case 'DENIED':
      case 'UNLINKED':
      case 'OCCUPIED': throw new DemoServiceError(googleFailures[scenario]);
      default:
        mockService.enterDemoRole(scenario);
        return 'SUCCESS';
    }
  },
};
