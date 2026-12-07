import React, { useState, useEffect } from 'react';
import {
  Card,
  Form,
  Input,
  Button,
  Typography,
  Row,
  Col,
  message,
  Tag,
} from 'antd';
import { Lock, Mail } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { mockService } from '../../api/mocks/mockService';
import { User } from '../../interfaces/velica.interfaces';
import { notifySuccess, notifyError } from '../../utils/notify';
import { PageBackBar } from '../../components/velica/PageBackBar/PageBackBar';

const { Title, Text } = Typography;

export const SecuritySettings: React.FC = () => {
  const { t } = useTranslation();
  const [form] = Form.useForm();
  const [currentUser] = useState<User>(() => mockService.getCurrentUser());
  const [loading, setLoading] = useState(false);
  const [otpLoading, setOtpLoading] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [countdown, setCountdown] = useState(0);

  // Countdown timer for OTP resend
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (countdown > 0) {
      timer = setTimeout(() => setCountdown(countdown - 1), 1000);
    }
    return () => clearTimeout(timer);
  }, [countdown]);

  // Send OTP to email
  const handleSendOtp = async () => {
    try {
      await form.validateFields(['currentPassword', 'newPassword', 'confirmNewPassword']);
      const currentPwd = form.getFieldValue('currentPassword');
      const newPwd = form.getFieldValue('newPassword');

      if (currentPwd && newPwd && currentPwd === newPwd) {
        message.error(t('pages.security.samePasswordError'));
        return;
      }

      setOtpLoading(true);
      const res = await mockService.sendProfileSecurityOtp(currentUser.id);
      setOtpLoading(false);
      setOtpSent(true);
      setCountdown(60);
      notifySuccess(t('pages.security.otpSentSuccess', { email: currentUser.email }));
      message.info({
        content: t('pages.security.otpInboxMock', { code: res.otpCode }),
        duration: 8,
      });
    } catch (err: any) {
      setOtpLoading(false);
      notifyError(err, t('pages.security.fillPasswordBeforeOtp'));
    }
  };

  // Submit Password Change with OTP confirmation
  const handleConfirmChangePassword = async () => {
    try {
      const values = await form.validateFields();
      if (!values.otp || !/^\d{6}$/.test(values.otp.trim())) {
        notifyError(t('pages.security.invalidOtp6Error'));
        return;
      }

      setLoading(true);
      await mockService.changePassword(
        currentUser.id,
        values.currentPassword,
        values.newPassword,
        values.otp.trim()
      );
      setLoading(false);
      notifySuccess(t('pages.security.changeSuccess'));
      form.resetFields();
      setOtpSent(false);
      setCountdown(0);
    } catch (err: any) {
      setLoading(false);
      if (err && typeof err === 'object' && 'errorFields' in err) return;
      notifyError(err, t('pages.security.changeError'));
    }
  };

  return (
    <div className="velica-security-wrapper animate-fade-in pb-5">
      <PageBackBar />

      {/* Page Header */}
      <div className="velica-page-header">
        <div className="velica-page-header-start">
          <Title level={4} className="velica-page-title m-0">
            {t('pages.security.title')}
          </Title>
        </div>
      </div>

      <Row gutter={[24, 24]}>
        <Col xs={24} md={20} lg={16} xl={14}>
          {/* Card: Change Password with Email Verification */}
          <Card bordered className="velica-profile-card">
            <div className="velica-profile-card-header mb-4">
              <span className="fw-bold text-dark fs-6">{t('pages.security.cardTitle')}</span>
              <Tag color="blue" className="text-xs m-0">
                {t('pages.security.emailProtectedTag')}
              </Tag>
            </div>

            <Form form={form} layout="vertical" onFinish={handleConfirmChangePassword}>
              <Form.Item
                name="currentPassword"
                label={t('pages.security.currentPwdLabel')}
                rules={[{ required: true, message: t('pages.security.currentPwdRequired') }]}
              >
                <Input.Password
                  placeholder={t('pages.security.currentPasswordPlaceholder')}
                  className="velica-profile-input"
                  prefix={<Lock size={15} className="text-muted-color me-1" />}
                />
              </Form.Item>

              <Form.Item
                name="newPassword"
                label={t('pages.security.newPwdLabel')}
                rules={[
                  { required: true, message: t('pages.security.newPwdRequired') },
                  { min: 8, message: t('pages.security.newPwdMin') },
                  {
                    pattern: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/,
                    message: t('pages.security.newPwdPattern'),
                  },
                ]}
              >
                <Input.Password
                  placeholder={t('pages.security.newPasswordPlaceholder')}
                  className="velica-profile-input"
                  prefix={<Lock size={15} className="text-muted-color me-1" />}
                />
              </Form.Item>

              <Form.Item
                name="confirmNewPassword"
                label={t('pages.security.confirmPwdLabel')}
                dependencies={['newPassword']}
                rules={[
                  { required: true, message: t('pages.security.confirmPwdRequired') },
                  ({ getFieldValue }) => ({
                    validator(_, value) {
                      if (!value || getFieldValue('newPassword') === value) {
                        return Promise.resolve();
                      }
                      return Promise.reject(new Error(t('pages.security.pwdMismatch')));
                    },
                  }),
                ]}
              >
                <Input.Password
                  placeholder={t('pages.security.confirmPasswordPlaceholder')}
                  className="velica-profile-input"
                  prefix={<Lock size={15} className="text-muted-color me-1" />}
                />
              </Form.Item>

              <Form.Item
                name="otp"
                label={t('pages.security.otpLabel')}
                extra={
                  <div className="text-xs text-muted-color mt-1">
                    {t('pages.security.otpExtraPrefix')} <span className="font-mono text-dark fw-semibold">{currentUser.email}</span>
                  </div>
                }
                rules={[
                  { required: true, message: t('pages.security.otpRequired') },
                  { pattern: /^\d{6}$/, message: t('pages.security.otpPattern') },
                ]}
              >
                <Row gutter={10}>
                  <Col flex="1">
                    <Input
                      placeholder={t('pages.security.otpPlaceholder')}
                      maxLength={6}
                      className="velica-profile-input font-mono fw-semibold"
                      style={{ letterSpacing: '1px' }}
                      prefix={<Mail size={15} className="text-muted-color me-1" />}
                    />
                  </Col>
                  <Col>
                    <Button
                      type={otpSent ? 'default' : 'primary'}
                      disabled={countdown > 0 || otpLoading}
                      loading={otpLoading}
                      onClick={handleSendOtp}
                      className={!otpSent ? 'velica-btn-primary' : ''}
                      style={{ minWidth: '130px', height: '36px' }}
                    >
                      {countdown > 0 ? t('pages.security.resendAfter', { sec: countdown }) : otpSent ? t('pages.security.resendCodeBtn') : t('pages.security.getOtpBtn')}
                    </Button>
                  </Col>
                </Row>
              </Form.Item>

              <div className="pt-2 text-end">
                <Button
                  type="primary"
                  htmlType="submit"
                  loading={loading}
                  className="velica-btn-primary"
                  size="large"
                  style={{ minWidth: '190px' }}
                >
                  {t('pages.security.submitBtn')}
                </Button>
              </div>
            </Form>
          </Card>
        </Col>
      </Row>
    </div>
  );
};
