import React, { useState, useEffect } from 'react';
import { Form, Input, Button, Typography, message, Checkbox, Row, Col, Alert, Steps } from 'antd';
import {
  Lock,
  User,
  Mail,
  ArrowRight,
  ShieldCheck,
  Clock,
  KeyRound,
  RefreshCw,
  ArrowLeft,
} from 'lucide-react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ROUTE_PATHS } from '../../router/constants/routePaths';
import { AuthHeroPane } from './components/AuthHeroPane';
import { mockService } from '../../api/mocks/mockService';

const { Title, Paragraph, Text } = Typography;

export const SignUpPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [currentStep, setCurrentStep] = useState<0 | 1 | 2>(0);
  const [loading, setLoading] = useState(false);
  const [form] = Form.useForm();

  useEffect(() => {
    const prefillEmail = searchParams.get('email');
    const prefillName = searchParams.get('name');
    if (prefillEmail || prefillName) {
      form.setFieldsValue({
        email: prefillEmail || '',
        fullName: prefillName || '',
      });
    }
  }, [searchParams, form]);

  // Registration data state
  const [studentData, setStudentData] = useState<{
    fullName: string;
    email: string;
  }>({
    fullName: '',
    email: '',
  });

  // OTP Verification state
  const [otpValue, setOtpValue] = useState('');
  const [otpCooldown, setOtpCooldown] = useState(60);
  const [isCooldownActive, setIsCooldownActive] = useState(false);

  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (isCooldownActive && otpCooldown > 0) {
      timer = setInterval(() => setOtpCooldown((prev) => prev - 1), 1000);
    } else if (otpCooldown === 0) {
      setIsCooldownActive(false);
    }
    return () => clearInterval(timer);
  }, [isCooldownActive, otpCooldown]);

  // Step 1: Submit info & Validate duplicate email
  const handleStep1Submit = async () => {
    try {
      const values = await form.validateFields();
      const email = values.email.trim().toLowerCase();

      setLoading(true);
      const res = await mockService.sendRegistrationOtp(email);

      setStudentData({
        fullName: values.fullName.trim(),
        email: email,
      });

      setLoading(false);
      setCurrentStep(1);
      setOtpCooldown(60);
      setIsCooldownActive(true);
      message.success(t('pages.auth.signupOtpSent', { email }));
      message.info({
        content: t('pages.auth.signupOtpMock', { code: res.otpCode }),
        duration: 8,
      });
    } catch (err: any) {
      setLoading(false);
      message.error(err.message || t('pages.auth.signupOtpSendErr'));
    }
  };

  // Step 2: Resend OTP
  const handleResendOtp = async () => {
    if (isCooldownActive) {
      message.warning(t('pages.auth.signupResendWait', { sec: otpCooldown }));
      return;
    }
    try {
      setLoading(true);
      const res = await mockService.sendRegistrationOtp(studentData.email);
      setLoading(false);
      setOtpCooldown(60);
      setIsCooldownActive(true);
      message.success(t('pages.auth.signupResendSuccess'));
      message.info({
        content: t('pages.auth.signupResendMock', { code: res.otpCode }),
        duration: 8,
      });
    } catch (err: any) {
      setLoading(false);
      message.error(err.message || t('pages.auth.signupResendErr'));
    }
  };

  // Step 2: Verify OTP and save to system as PENDING
  const handleVerifyOtp = async () => {
    if (!otpValue || otpValue.trim().length < 6) {
      message.error(t('pages.auth.signupOtpMin6'));
      return;
    }

    setLoading(true);
    try {
      await mockService.verifyRegistrationOtp(studentData.email, otpValue.trim());

      // Register student with PENDING status
      await mockService.registerStudent({
        fullName: studentData.fullName,
        email: studentData.email,
      });

      setLoading(false);
      setCurrentStep(2);
      message.success(t('pages.auth.signupSuccessPending'));
    } catch (err: any) {
      setLoading(false);
      message.error(err.message || t('pages.auth.signupOtpWrong'));
    }
  };

  return (
    <div className="velica-auth-page-container">
      {/* Left Pane: Clean Hero Presentation with Large Logo */}
      <AuthHeroPane
        headline={t('pages.auth.signupHeroHeadline')}
        description={t('pages.auth.signupHeroDesc')}
      />

      {/* Right Pane: Clean White Form Pane */}
      <div className="velica-auth-form-pane">
        {/* Top Role / Tab Switcher */}
        <div className="velica-auth-tabs-row">
          <button type="button" className="velica-auth-tab-btn active">
            {t('pages.auth.signupTabRegister')}
          </button>
          <button
            type="button"
            className="velica-auth-tab-btn"
            onClick={() => navigate(ROUTE_PATHS.AUTH.LOGIN)}
          >
            {t('pages.auth.signupTabHasAccount')}
          </button>
        </div>

        {/* Steps Progress Header */}
        <div className="mb-4">
          <Steps
            current={currentStep}
            size="small"
            className="velica-auth-steps"
            items={[
              { title: t('pages.auth.stepInfo') },
              { title: t('pages.auth.stepVerify') },
              { title: t('pages.auth.stepPending') },
            ]}
          />
        </div>

        {/* Notice: Teacher accounts are created by Admin */}
        {currentStep === 0 && (
          <Alert
            type="info"
            showIcon
            className="mb-4 text-xs"
            message={t('pages.auth.policyTitle')}
            description={t('pages.auth.policyDesc')}
          />
        )}

        {/* Form Content Area */}
        <div className="velica-auth-form-content">
          {/* STEP 0: Student Info Form */}
          {currentStep === 0 && (
            <>
              <div className="velica-auth-title-section">
                <Title level={2} className="velica-auth-main-heading">
                  {t('pages.auth.signupHeading')}
                </Title>
                <Paragraph className="velica-auth-main-subheading">
                  {t('pages.auth.signupSub')}
                </Paragraph>
              </div>

              <Form
                form={form}
                layout="vertical"
                onFinish={handleStep1Submit}
                requiredMark={false}
                className="velica-auth-form"
              >
                <Form.Item
                  name="fullName"
                  label={<span className="velica-form-label">{t('pages.auth.fullNameLabel')}</span>}
                  rules={[{ required: true, message: t('pages.auth.fullNameReq') }]}
                >
                  <Input
                    size="large"
                    prefix={<User size={17} className="text-slate-400 me-2" />}
                    placeholder={t('pages.auth.fullNamePlaceholder')}
                    className="velica-auth-input"
                  />
                </Form.Item>

                <Form.Item
                  name="email"
                  label={<span className="velica-form-label">{t('pages.auth.schoolEmailLabel')}</span>}
                  rules={[
                    { required: true, message: t('pages.auth.schoolEmailReq') },
                    { type: 'email', message: t('pages.auth.schoolEmailFmt') },
                  ]}
                >
                  <Input
                    size="large"
                    prefix={<Mail size={17} className="text-slate-400 me-2" />}
                    placeholder={t('pages.auth.signupEmailPlaceholder')}
                    className="velica-auth-input"
                  />
                </Form.Item>

                <Row gutter={12}>
                  <Col xs={24} sm={12}>
                    <Form.Item
                      name="password"
                      label={<span className="velica-form-label">{t('pages.auth.pwdLabel')}</span>}
                      rules={[
                        { required: true, message: t('pages.auth.pwdReq') },
                        { min: 6, message: t('pages.auth.pwdMin6') },
                      ]}
                    >
                      <Input.Password
                        size="large"
                        prefix={<Lock size={17} className="text-slate-400 me-2" />}
                        placeholder={t('pages.auth.minPasswordPlaceholder')}
                        className="velica-auth-input"
                      />
                    </Form.Item>
                  </Col>
                  <Col xs={24} sm={12}>
                    <Form.Item
                      name="confirmPassword"
                      label={<span className="velica-form-label">{t('pages.auth.confirmPwdLabel')}</span>}
                      dependencies={['password']}
                      rules={[
                        { required: true, message: t('pages.auth.confirmPwdReq') },
                        ({ getFieldValue }) => ({
                          validator(_, value) {
                            if (!value || getFieldValue('password') === value) {
                              return Promise.resolve();
                            }
                            return Promise.reject(new Error(t('pages.auth.pwdMismatch')));
                          },
                        }),
                      ]}
                    >
                      <Input.Password
                        size="large"
                        prefix={<Lock size={17} className="text-slate-400 me-2" />}
                        placeholder={t('pages.auth.repeatPasswordPlaceholder')}
                        className="velica-auth-input"
                      />
                    </Form.Item>
                  </Col>
                </Row>

                <Form.Item
                  name="agreement"
                  valuePropName="checked"
                  rules={[
                    {
                      validator: (_, value) =>
                        value
                          ? Promise.resolve()
                          : Promise.reject(new Error(t('pages.auth.agreeReq'))),
                    },
                  ]}
                  className="mb-3"
                >
                  <Checkbox className="text-xs text-slate-600">
                    {t('pages.auth.agreeText')}
                  </Checkbox>
                </Form.Item>

                <Button
                  type="primary"
                  htmlType="submit"
                  block
                  size="large"
                  loading={loading}
                  icon={<ArrowRight size={17} />}
                  className="velica-auth-cta-btn"
                >
                  {t('pages.auth.continueVerifyBtn')}
                </Button>
                <div className="velica-auth-btn-caption">
                  {t('pages.auth.otpNote')}
                </div>
              </Form>
            </>
          )}

          {/* STEP 1: Verify Email OTP */}
          {currentStep === 1 && (
            <div>
              <div className="d-flex items-center gap-2 mb-3">
                <button
                  type="button"
                  className="btn-action-icon text-slate-500 hover:text-slate-800"
                  onClick={() => setCurrentStep(0)}
                >
                  <ArrowLeft size={16} />
                </button>
                <span className="text-xs text-slate-500">{t('pages.auth.backToEdit')}</span>
              </div>

              <div className="velica-auth-title-section">
                <Title level={2} className="velica-auth-main-heading">
                  {t('pages.auth.verifyHeading')}
                </Title>
                <Paragraph className="velica-auth-main-subheading">
                  {t('pages.auth.verifySubPrefix')}{' '}
                  <strong className="text-slate-900 font-mono">{studentData.email}</strong>{t('pages.auth.verifySubSuffix')}
                </Paragraph>
              </div>

              <div className="mb-4">
                <Input
                  size="large"
                  prefix={<KeyRound size={17} className="text-slate-400 me-2" />}
                  placeholder={t('pages.auth.verifyCodePlaceholder')}
                  maxLength={6}
                  value={otpValue}
                  onChange={(e) => setOtpValue(e.target.value.replace(/\D/g, ''))}
                  className="velica-auth-input font-mono text-center tracking-widest text-lg font-bold"
                />
              </div>

              <div className="d-flex items-center justify-between mb-4 text-xs">
                <span className="text-slate-500">{t('pages.auth.notReceivedOtp')}</span>
                <button
                  type="button"
                  disabled={isCooldownActive}
                  onClick={handleResendOtp}
                  className={`velica-auth-link-btn d-inline-flex items-center gap-1 ${
                    isCooldownActive ? 'opacity-50 cursor-not-allowed text-slate-400' : ''
                  }`}
                >
                  <RefreshCw size={12} className={isCooldownActive ? 'animate-spin' : ''} />
                  <span>
                    {isCooldownActive ? t('pages.security.resendAfter', { sec: otpCooldown }) : t('pages.auth.resendVerifyCode')}
                  </span>
                </button>
              </div>

              <Button
                type="primary"
                block
                size="large"
                loading={loading}
                icon={<ShieldCheck size={18} />}
                onClick={handleVerifyOtp}
                className="velica-auth-cta-btn"
              >
                {t('pages.auth.verifyAndRegisterBtn')}
              </Button>
            </div>
          )}

          {/* STEP 2: Pending Approval Confirmation Screen */}
          {currentStep === 2 && (
            <div className="text-center py-2">
              <div className="d-inline-flex items-center justify-center w-16 h-16 rounded-full bg-amber-50 text-amber-600 mb-3 border border-amber-200">
                <Clock size={36} />
              </div>

              <div className="inline-block px-3 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 mb-2">
                {t('pages.auth.pendingBadgeStatus')}
              </div>

              <Title level={3} className="text-slate-900 mb-2 font-bold">
                {t('pages.auth.pendingSuccessTitle')}
              </Title>

              <Paragraph className="text-slate-600 text-sm leading-relaxed mb-4">
                {t('pages.auth.pendingSuccessPrefix')} <strong className="text-slate-900 font-mono">{studentData.email}</strong> {t('pages.auth.pendingSuccessSuffix')}
              </Paragraph>

              <div className="p-3.5 bg-slate-50 rounded-lg border border-slate-200 text-left text-xs mb-4 space-y-1.5">
                <div className="text-slate-500">
                  <strong className="text-slate-700">{t('pages.auth.pendingStudentLabel')}</strong> {studentData.fullName}
                </div>
                <div className="text-slate-500">
                  <strong className="text-slate-700">{t('pages.auth.pendingProcessLabel')}</strong> {t('pages.auth.pendingProcessDesc')}
                </div>
              </div>

              <Button
                type="primary"
                block
                size="large"
                onClick={() => navigate(ROUTE_PATHS.AUTH.LOGIN)}
                className="velica-auth-cta-btn"
              >
                {t('pages.auth.backToLoginBtn')}
              </Button>
            </div>
          )}
        </div>

        {/* Bottom Section */}
        {currentStep === 0 && (
          <div className="velica-auth-bottom-section">
            <div className="velica-auth-signup-footer">
              <span className="text-slate-500">{t('pages.auth.alreadyHaveAccount')} </span>
              <Link to={ROUTE_PATHS.AUTH.LOGIN} className="velica-auth-switch-link">
                {t('pages.auth.loginNowLink')}
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
