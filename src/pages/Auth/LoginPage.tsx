import { useState } from 'react';
import { Alert, Button, Form, Input, Modal, Select, Space, Typography, message } from 'antd';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { userService } from '../../api/services';
import { ROLE, ROLE_LABELS } from '../../constants/roleConstants';
import { ROUTE_PATHS } from '../../router/constants/routePaths';
import { AuthHeroPane } from './components/AuthHeroPane';

interface SignInFields {
  usernameOrEmail: string;
  password: string;
}

export const LoginPage = () => {
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [googleOpen, setGoogleOpen] = useState(params.get('provider') === 'google');
  const [googleChoice, setGoogleChoice] = useState<string>(ROLE.STUDENT);
  const [googleError, setGoogleError] = useState('');
  const continueGoogle = () => {
    setGoogleError('');
    if (googleChoice === 'NEW') {
      navigate(ROUTE_PATHS.AUTH.REGISTER);
      return;
    }
    if (googleChoice === 'DENIED' || googleChoice === 'UNLINKED' || googleChoice === 'OCCUPIED') {
      const detail = googleChoice === 'DENIED' ? 'Google không cấp quyền. Bạn có thể thử lại.' :
        googleChoice === 'UNLINKED' ? 'Không thể đối chiếu tài khoản với email Google.' :
        'Tài khoản đang có một phiên Web hoạt động.';
      setGoogleError(detail);
      return;
    }
    try {
      if (googleChoice !== ROLE.ADMIN && googleChoice !== ROLE.TEACHER && googleChoice !== ROLE.STUDENT) return;
      userService.enterDemoRole(googleChoice);
      navigate(ROUTE_PATHS.HOME, { replace: true });
    } catch (cause) {
      setGoogleError(cause instanceof Error ? cause.message : 'Không thể đăng nhập demo.');
    }
  };

  const signIn = async (fields: SignInFields) => {
    setLoading(true);
    try {
      const result = await userService.login(fields);
      if (result.status !== 'SUCCESS') {
        message.error(result.status === 'PENDING' ? 'Tài khoản chưa được kích hoạt.' :
          result.reason || 'Tài khoản hiện không thể đăng nhập.');
        return;
      }
      const destination = result.role === ROLE.ADMIN ? ROUTE_PATHS.ADMIN.DASHBOARD :
        result.role === ROLE.TEACHER ? ROUTE_PATHS.TEACHER.CLASSES : ROUTE_PATHS.STUDENT.CLASSES;
      navigate(destination, { replace: true });
    } catch (cause) {
      message.error(cause instanceof Error ? cause.message : 'Không thể đăng nhập.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="velica-auth-page-container">
      <AuthHeroPane description="Quản lý lớp học, tổ chức kỳ thi và theo dõi kết quả học tập." />
      <div className="velica-auth-form-pane">
        <div className="velica-auth-form-content">
          <Typography.Title level={2}>Đăng nhập</Typography.Title>
          <Link to={ROUTE_PATHS.DEMO}>Mở demo use case</Link>
          <Form<SignInFields> layout="vertical" onFinish={(fields) => void signIn(fields)} requiredMark={false}>
            <Form.Item name="usernameOrEmail" label="Tên đăng nhập hoặc email" rules={[{ required: true }]}>
              <Input autoComplete="username" size="large" />
            </Form.Item>
            <Form.Item name="password" label="Mật khẩu" rules={[{ required: true }]}>
              <Input.Password autoComplete="current-password" size="large" />
            </Form.Item>
            <Button type="primary" htmlType="submit" block size="large" loading={loading}>Đăng nhập</Button>
          </Form>
          <Button block className="mt-3" onClick={() => { setGoogleError(''); setGoogleOpen(true); }}>
            Đăng nhập bằng Google (mô phỏng)
          </Button>
          <Modal title="Đăng nhập Google · Mô phỏng" open={googleOpen} onOk={continueGoogle}
            onCancel={() => setGoogleOpen(false)} okText="Tiếp tục" cancelText="Hủy">
            <Space direction="vertical" className="w-100">
              <Select aria-label="Tình huống đăng nhập Google" style={{ width: '100%' }} value={googleChoice}
                onChange={(choice) => { setGoogleChoice(choice); setGoogleError(''); }}
                options={[
                  ...Object.values(ROLE).map((role) => ({ value: role, label: `Đã liên kết · ${ROLE_LABELS[role]}` })),
                  { value: 'NEW', label: 'Sinh viên chưa đăng ký' },
                  { value: 'DENIED', label: 'Nhà cung cấp từ chối' },
                  { value: 'UNLINKED', label: 'Email chưa liên kết hoặc bị trùng' },
                  { value: 'OCCUPIED', label: 'Đã có phiên Web hoạt động' },
                ]} />
              {googleError && <Alert type="error" showIcon message={googleError} />}
            </Space>
          </Modal>
          <div className="d-flex justify-content-between gap-3 mt-3">
            <Link to={ROUTE_PATHS.AUTH.FORGOT_PASSWORD}>Quên mật khẩu?</Link>
            <Link to={ROUTE_PATHS.AUTH.REGISTER}>Đăng ký sinh viên</Link>
          </div>
        </div>
      </div>
    </div>
  );
};
