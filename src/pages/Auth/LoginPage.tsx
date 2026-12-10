import { useState } from 'react';
import { Alert, Button, Form, Input, Modal, Select, Space, Typography, message } from 'antd';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { userService } from '../../api/services';
import { ROLE, ROLE_LABELS } from '../../constants/roleConstants';
import { ROUTE_PATHS } from '../../router/constants/routePaths';
import { AuthHeroPane } from './components/AuthHeroPane';
import { LanguageSwitcher, useI18n, useLocalizedError } from '../../i18n/I18n';

interface SignInFields {
  usernameOrEmail: string;
  password: string;
}

export const LoginPage = () => {
  const { t: translateUI, tError } = useI18n();
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [googleOpen, setGoogleOpen] = useState(params.get('provider') === 'google');
  const [googleChoice, setGoogleChoice] = useState<string>(ROLE.STUDENT);
  const [googleError, setGoogleError] = useLocalizedError();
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
      setGoogleError(cause, "Không thể đăng nhập demo.");
    }
  };

  const signIn = async (fields: SignInFields) => {
    setLoading(true);
    try {
      const result = await userService.login(fields);
      if (result.status !== 'SUCCESS') {
        message.error(result.status === 'PENDING' ? translateUI("Tài khoản chưa được kích hoạt.") :
          result.reason || translateUI("Tài khoản hiện không thể đăng nhập."));
        return;
      }
      const destination = result.role === ROLE.ADMIN ? ROUTE_PATHS.ADMIN.DASHBOARD :
        result.role === ROLE.TEACHER ? ROUTE_PATHS.TEACHER.CLASSES : ROUTE_PATHS.STUDENT.CLASSES;
      navigate(destination, { replace: true });
    } catch (cause) {
      message.error(tError(cause, "Không thể đăng nhập."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="velica-auth-page-container">
      <AuthHeroPane description={translateUI("Quản lý lớp học, tổ chức kỳ thi và theo dõi kết quả học tập.")} />
      <div className="velica-auth-form-pane">
        <div className="velica-auth-form-content">
          <div className="d-flex justify-content-end mb-3"><LanguageSwitcher /></div>
          <Typography.Title level={2}>{translateUI("Đăng nhập")}</Typography.Title>
          <Link to={ROUTE_PATHS.DEMO}>{translateUI("Mở demo use case")}</Link>
          <Form<SignInFields> layout="vertical" onFinish={(fields) => void signIn(fields)} requiredMark={false}>
            <Form.Item name="usernameOrEmail" label={translateUI("Tên đăng nhập hoặc email")} rules={[{ required: true }]}>
              <Input autoComplete="username" size="large" />
            </Form.Item>
            <Form.Item name="password" label={translateUI("Mật khẩu")} rules={[{ required: true }]}>
              <Input.Password autoComplete="current-password" size="large" />
            </Form.Item>
            <Button type="primary" htmlType="submit" block size="large" loading={loading}>{translateUI("Đăng nhập")}</Button>
          </Form>
          <Button block className="mt-3" onClick={() => { setGoogleError(''); setGoogleOpen(true); }}>{translateUI("Đăng nhập bằng Google (mô phỏng)")}</Button>
          <Modal title={translateUI("Đăng nhập Google · Mô phỏng")} open={googleOpen} onOk={continueGoogle}
            onCancel={() => setGoogleOpen(false)} okText={translateUI("Tiếp tục")} cancelText={translateUI("Hủy")}>
            <Space direction="vertical" className="w-100">
              <Select aria-label={translateUI("Tình huống đăng nhập Google")} style={{ width: '100%' }} value={googleChoice}
                onChange={(choice) => { setGoogleChoice(choice); setGoogleError(''); }}
                options={[
                  ...Object.values(ROLE).map((role) => ({
                    value: role, label: translateUI('Đã liên kết · {role}', { role: translateUI(ROLE_LABELS[role]) }),
                  })),
                  { value: 'NEW', label: translateUI("Sinh viên chưa đăng ký") },
                  { value: 'DENIED', label: translateUI("Nhà cung cấp từ chối") },
                  { value: 'UNLINKED', label: translateUI("Email chưa liên kết hoặc bị trùng") },
                  { value: 'OCCUPIED', label: translateUI("Đã có phiên Web hoạt động") },
                ]} />
              {googleError && <Alert type="error" message={googleError} />}
            </Space>
          </Modal>
          <div className="d-flex justify-content-between gap-3 mt-3">
            <Link to={ROUTE_PATHS.AUTH.FORGOT_PASSWORD}>{translateUI("Quên mật khẩu?")}</Link>
            <Link to={ROUTE_PATHS.AUTH.REGISTER}>{translateUI("Đăng ký sinh viên")}</Link>
          </div>
        </div>
      </div>
    </div>
  );
};
