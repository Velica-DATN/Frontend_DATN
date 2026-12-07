import React, { useState, useEffect } from 'react';
import { Form, Input, Button, Typography, message, Steps, Alert } from 'antd';
import {
  Mail,
  Lock,
  ArrowRight,
  ArrowLeft,
  KeyRound,
  CheckCircle2,
  ShieldCheck,
  RefreshCw,
  Clock,
  AlertTriangle,
  ShieldAlert,
  Send,
} from 'lucide-react';
import { useNavigate, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ROUTE_PATHS } from '../../router/constants/routePaths';
import { AuthHeroPane } from './components/AuthHeroPane';
import { mockService } from '../../api/mocks/mockService';

const { Title, Paragraph, Text } = Typography;

// Anti-Spam Business Rule Constants
const COOLDOWN_SECONDS = 60; // 60s cooldown between requests
const OTP_EXPIRY_SECONDS = 300; // 5 minutes expiration
const MAX_RESEND_ATTEMPTS = 3; // Maximum 3 OTP requests per session
const MAX_FAILED_ATTEMPTS = 5; // Maximum 5 failed verification attempts

export const ForgotPasswordPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [currentStep, setCurrentStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [emailInput, setEmailInput] = useState('an.nguyen@velica.edu.vn');
  const [otpValue, setOtpValue] = useState('');
  const [resetToken, setResetToken] = useState('');

  // Anti-Spam State Management
  const [resendCount, setResendCount] = useState(1);
  const [cooldown, setCooldown] = useState(COOLDOWN_SECONDS);
  const [isCooldownActive, setIsCooldownActive] = useState(false);
  const [otpExpiresIn, setOtpExpiresIn] = useState(OTP_EXPIRY_SECONDS);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [isLockedByBruteforce, setIsLockedByBruteforce] = useState(false);

  const [formStep1] = Form.useForm();
  const [formStep3] = Form.useForm();

  // Cooldown countdown timer (60s)
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (isCooldownActive && cooldown > 0) {
      timer = setInterval(() => {
        setCooldown((prev) => prev - 1);
      }, 1000);
    } else if (cooldown === 0) {
      setIsCooldownActive(false);
    }
    return () => clearInterval(timer);
  }, [isCooldownActive, cooldown]);

  // OTP Validity countdown timer (5 mins)
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (currentStep === 1 && otpExpiresIn > 0 && !isLockedByBruteforce) {
      timer = setInterval(() => {
        setOtpExpiresIn((prev) => prev - 1);
      }, 1000);
    } else if (otpExpiresIn === 0 && currentStep === 1) {
      message.warning(t('pages.auth.forgotOtpExpiredWarn'));
    }
    return () => clearInterval(timer);
  }, [currentStep, otpExpiresIn, isLockedByBruteforce, t]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // Step 1: Validate email against verified accounts & send reset link
  const handleStep1Submit = async () => {
    try {
      const values = await formStep1.validateFields();
      const inputEmail = values.email.trim().toLowerCase();

      setLoading(true);
      const res = await mockService.requestPasswordReset(inputEmail);

      setEmailInput(inputEmail);
      setResetToken(res.token);
      setResendCount(1);
      setFailedAttempts(0);
      setIsLockedByBruteforce(false);
      setOtpExpiresIn(res.expiresIn);
      setCooldown(COOLDOWN_SECONDS);
      setIsCooldownActive(true);
      setLoading(false);
      setCurrentStep(1);

      message.success(t('pages.auth.resetSentSuccess', { email: inputEmail }));
      message.info({
        content: t('pages.auth.resetOtpMock', { code: res.otpCode }),
        duration: 8,
      });
    } catch (err: any) {
      setLoading(false);
      message.error(err.message || t('pages.auth.sendResetErr'));
    }
  };

  // Resend OTP & Reset link
  const handleResendOtp = async () => {
    if (isCooldownActive) {
      message.warning(t('pages.auth.waitCooldown', { sec: cooldown }));
      return;
    }

    if (resendCount >= MAX_RESEND_ATTEMPTS) {
      message.error(
        t('pages.auth.limitReachedErr', { max: MAX_RESEND_ATTEMPTS })
      );
      return;
    }

    try {
      setLoading(true);
      const res = await mockService.requestPasswordReset(emailInput);
      setLoading(false);
      const nextCount = resendCount + 1;
      setResendCount(nextCount);
      setResetToken(res.token);
      setOtpValue('');
      setOtpExpiresIn(res.expiresIn);
      setCooldown(COOLDOWN_SECONDS);
      setIsCooldownActive(true);
      setFailedAttempts(0);
      setIsLockedByBruteforce(false);

      message.success(t('pages.auth.resendSuccess', { count: nextCount, max: MAX_RESEND_ATTEMPTS }));
      message.info({
        content: t('pages.auth.resendOtpMock', { code: res.otpCode }),
        duration: 8,
      });
    } catch (err: any) {
      setLoading(false);
      message.error(err.message || t('pages.auth.resendErr'));
    }
  };

  // Step 2: Verify OTP
  const handleStep2Submit = async () => {
    if (isLockedByBruteforce) {
      message.error(t('pages.auth.lockedBruteforceErr'));
      return;
    }

    if (otpExpiresIn <= 0) {
      message.error(t('pages.auth.expired5mErr'));
      return;
    }

    if (!otpValue || otpValue.trim().length < 6) {
      message.error(t('pages.auth.enterOtp6Err'));
      return;
    }

    setLoading(true);
    try {
      const res = await mockService.verifyPasswordResetOtp(emailInput, otpValue.trim());
      setLoading(false);
      if (res.success && res.resetToken) {
        setResetToken(res.resetToken);
        message.success(t('pages.auth.verifiedOk'));
        setCurrentStep(2);
      }
    } catch (err: any) {
      setLoading(false);
      const newFailed = failedAttempts + 1;
      setFailedAttempts(newFailed);
      if (newFailed >= MAX_FAILED_ATTEMPTS) {
        setIsLockedByBruteforce(true);
      }
      message.error(err.message || t('pages.auth.invalidOtpErr'));
    }
  };

  // Step 3: Set New Password
  const handleStep3Submit = async () => {
    try {
      const values = await formStep3.validateFields();
      setLoading(true);
      await mockService.resetPasswordWithToken(emailInput, resetToken, values.newPassword);
      setLoading(false);
      setCurrentStep(3);
      message.success(t('pages.auth.resetSaveSuccess'));
    } catch (err: any) {
      setLoading(false);
      message.error(err.message || t('pages.auth.resetSaveErr'));
    }
  };

  return (
    <div className="velica-auth-page-container">
      {/* Left Pane: Consistent Hero Presentation with Big Logo */}
      <AuthHeroPane
        headline={t('pages.auth.forgotHeroHeadline')}
        description={t('pages.auth.forgotHeroDesc')}
      />

      {/* Right Pane: Multi-Step Flow */}
      <div className="velica-auth-form-pane">
        {/* Top Header Row with Back to Login */}
        <div className="d-flex items-center justify-between mb-4">
          <Link
            to={ROUTE_PATHS.AUTH.LOGIN}
            className="d-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-teal-700 transition-colors"
          >
            <ArrowLeft size={16} />
            <span>{t('pages.auth.backToLogin')}</span>
          </Link>
          <div className="text-xs font-semibold text-slate-400">
            {t('pages.auth.stepFraction', { step: Math.min(currentStep + 1, 3) })}
          </div>
        </div>

        {/* Steps Progress Indicator */}
        <div className="mb-4">
          <Steps
            current={currentStep}
            size="small"
            className="velica-auth-steps"
            items={[
              { title: t('pages.auth.stepEmail') },
              { title: t('pages.auth.stepOtp') },
              { title: t('pages.auth.stepReset') },
            ]}
          />
        </div>

        {/* Step 1: Request Reset Link */}
        {currentStep === 0 && (
          <div className="velica-auth-form-content">
            <div className="velica-auth-title-section">
              <Title level={2} className="velica-auth-main-heading">
                {t('pages.auth.forgotHeading')}
              </Title>
              <Paragraph className="velica-auth-main-subheading">
                {t('pages.auth.forgotSub')}
              </Paragraph>
            </div>

            {/* Quick Demo Pre-fill options */}
            <div className="d-flex gap-2 mb-3">
              <button
                type="button"
                className="velica-auth-preset-chip"
                onClick={() => formStep1.setFieldsValue({ email: 'an.nguyen@velica.edu.vn' })}
              >
                {t('pages.auth.presetTeacher')}
              </button>
              <button
                type="button"
                className="velica-auth-preset-chip"
                onClick={() => formStep1.setFieldsValue({ email: 'nam.lh@velica.edu.vn' })}
              >
                {t('pages.auth.presetStudent')}
              </button>
            </div>

            <Form
              form={formStep1}
              layout="vertical"
              onFinish={handleStep1Submit}
              requiredMark={false}
              className="velica-auth-form"
              initialValues={{ email: 'an.nguyen@velica.edu.vn' }}
            >
              <Form.Item
                name="email"
                label={<span className="velica-form-label">{t('pages.auth.verifiedEmailLabel')}</span>}
                rules={[
                  { required: true, message: t('pages.auth.schoolEmailReq') },
                  { type: 'email', message: t('pages.auth.schoolEmailFmt') },
                ]}
              >
                <Input
                  size="large"
                  prefix={<Mail size={17} className="text-slate-400 me-2" />}
                  placeholder={t('pages.auth.emailPlaceholder')}
                  className="velica-auth-input"
                />
              </Form.Item>

              <Button
                type="primary"
                htmlType="submit"
                block
                size="large"
                loading={loading}
                icon={<Send size={17} />}
                className="velica-auth-cta-btn mt-2"
              >
                {t('pages.auth.sendResetBtn')}
              </Button>
            </Form>
          </div>
        )}

        {/* Step 2: Reset Link & OTP Verification */}
        {currentStep === 1 && (
          <div className="velica-auth-form-content">
            <div className="velica-auth-title-section">
              <Title level={2} className="velica-auth-main-heading">
                {t('pages.auth.checkEmailTitle')}
              </Title>
              <Paragraph className="velica-auth-main-subheading">
                {t('pages.auth.checkEmailSubPrefix')}{' '}
                <strong className="text-slate-900 font-mono">{emailInput}</strong>:
              </Paragraph>
            </div>

            {/* Security Verification Notice */}
            <div className="p-3 mb-4 rounded-lg bg-teal-50 border border-teal-200 text-xs">
              <div className="d-flex items-center gap-2 font-semibold text-teal-900 mb-1.5">
                <ShieldCheck size={16} className="text-teal-700" />
                <span>{t('pages.auth.antiSpoofTitle')}</span>
              </div>
              <p className="text-teal-800 m-0 leading-relaxed">
                {t('pages.auth.antiSpoofDesc')}
              </p>
            </div>

            {/* Enter 6-digit OTP */}
            <div className="text-xs text-slate-500 font-semibold mb-2">
              {t('pages.auth.enter6DigitTitle')}
            </div>

            {/* Security Status Bar */}
            <div className="velica-auth-security-status-card mb-3">
              <div className="d-flex items-center justify-between text-xs">
                <span className="d-flex items-center gap-1.5 text-slate-600 font-medium">
                  <Clock size={14} className={otpExpiresIn <= 60 ? 'text-amber-500' : 'text-teal-600'} />
                  <span>{t('pages.auth.linkValidity')}</span>
                  <strong className={otpExpiresIn <= 60 ? 'text-rose-600 font-mono' : 'text-slate-800 font-mono'}>
                    {formatTime(otpExpiresIn)}
                  </strong>
                </span>

                <span className="text-xs text-slate-500">
                  {t('pages.auth.sendAttempts')} <strong className="text-teal-700">{resendCount}/{MAX_RESEND_ATTEMPTS}</strong>
                </span>
              </div>
            </div>

            {/* Bruteforce Lock Alert */}
            {isLockedByBruteforce && (
              <Alert
                type="error"
                showIcon
                icon={<ShieldAlert size={18} />}
                message={t('pages.auth.lockedTitle')}
                description={t('pages.auth.lockedDesc', { max: MAX_FAILED_ATTEMPTS })}
                className="mb-3"
              />
            )}

            {!isLockedByBruteforce && otpExpiresIn === 0 && (
              <Alert
                type="warning"
                showIcon
                icon={<AlertTriangle size={18} />}
                message={t('pages.auth.expiredTitle')}
                description={t('pages.auth.expiredDesc')}
                className="mb-3"
              />
            )}

            {!isLockedByBruteforce && failedAttempts > 0 && otpExpiresIn > 0 && (
              <Alert
                type="warning"
                showIcon
                message={t('pages.auth.wrongCountTitle', { count: failedAttempts, max: MAX_FAILED_ATTEMPTS })}
                description={t('pages.auth.wrongCountDesc', { remain: MAX_FAILED_ATTEMPTS - failedAttempts })}
                className="mb-3"
              />
            )}

            <div className="my-3">
              <Input.OTP
                size="large"
                length={6}
                value={otpValue}
                onChange={(val) => setOtpValue(val)}
                disabled={isLockedByBruteforce || otpExpiresIn === 0}
                className="velica-auth-otp-input"
              />
            </div>

            {/* Anti-Spam Resend Controls */}
            <div className="d-flex items-center justify-between mb-4 text-xs">
              {resendCount >= MAX_RESEND_ATTEMPTS ? (
                <span className="text-amber-600 font-medium d-flex items-center gap-1">
                  <AlertTriangle size={13} />
                  <span>{t('pages.auth.outOfResends')}</span>
                </span>
              ) : isCooldownActive ? (
                <span className="text-slate-500">
                  {t('pages.auth.resendIn')} <strong className="text-teal-700 font-mono">{cooldown}s</strong>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={handleResendOtp}
                  className="d-flex items-center gap-1 font-semibold text-teal-700 hover:underline bg-transparent border-0 p-0 cursor-pointer"
                >
                  <RefreshCw size={13} />
                  <span>{t('pages.auth.resendEmailCount', { count: resendCount, max: MAX_RESEND_ATTEMPTS })}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setCurrentStep(0)}
                className="text-slate-500 hover:text-slate-700 bg-transparent border-0 p-0 cursor-pointer"
              >
                {t('pages.auth.changeEmailBtn')}
              </button>
            </div>

            <Button
              type="primary"
              block
              size="large"
              loading={loading}
              onClick={handleStep2Submit}
              disabled={isLockedByBruteforce || otpExpiresIn === 0 || otpValue.length < 6}
              icon={<ShieldCheck size={17} />}
              className="velica-auth-cta-btn"
            >
              {t('pages.auth.verifyCodeBtn')}
            </Button>
          </div>
        )}

        {/* Step 3: Set New Password */}
        {currentStep === 2 && (
          <div className="velica-auth-form-content">
            <div className="velica-auth-title-section">
              <Title level={2} className="velica-auth-main-heading">
                {t('pages.auth.setNewPwdTitle')}
              </Title>
              <Paragraph className="velica-auth-main-subheading">
                {t('pages.auth.setNewPwdSub')}
              </Paragraph>
            </div>

            <Form
              form={formStep3}
              layout="vertical"
              onFinish={handleStep3Submit}
              requiredMark={false}
              className="velica-auth-form"
            >
              <Form.Item
                name="newPassword"
                label={<span className="velica-form-label">{t('pages.auth.newPwdLabel')}</span>}
                rules={[
                  { required: true, message: t('pages.auth.newPwdReq') },
                  { min: 6, message: t('pages.auth.newPwdMin6') },
                ]}
              >
                <Input.Password
                  size="large"
                  prefix={<Lock size={17} className="text-slate-400 me-2" />}
                  placeholder={t('pages.auth.newPasswordPlaceholder')}
                  className="velica-auth-input"
                />
              </Form.Item>

              <Form.Item
                name="confirmNewPassword"
                label={<span className="velica-form-label">{t('pages.auth.confirmNewPwdLabel')}</span>}
                dependencies={['newPassword']}
                rules={[
                  { required: true, message: t('pages.auth.confirmNewPwdReq') },
                  ({ getFieldValue }) => ({
                    validator(_, value) {
                      if (!value || getFieldValue('newPassword') === value) {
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
                  placeholder={t('pages.auth.confirmNewPasswordPlaceholder')}
                  className="velica-auth-input"
                />
              </Form.Item>

              <Button
                type="primary"
                htmlType="submit"
                block
                size="large"
                loading={loading}
                icon={<KeyRound size={17} />}
                className="velica-auth-cta-btn mt-2"
              >
                {t('pages.auth.saveNewPwdBtn')}
              </Button>
            </Form>
          </div>
        )}

        {/* Step 4: Success Screen */}
        {currentStep === 3 && (
          <div className="velica-auth-form-content text-center py-4">
            <div className="velica-auth-success-icon-wrapper mb-3">
              <CheckCircle2 size={48} className="text-teal-600" />
            </div>

            <Title level={2} className="velica-auth-main-heading mb-2">
              {t('pages.auth.resetDoneTitle')}
            </Title>
            <Paragraph className="velica-auth-main-subheading mb-4 max-w-sm mx-auto">
              {t('pages.auth.resetDoneSub')}
            </Paragraph>

            <Button
              type="primary"
              block
              size="large"
              icon={<ArrowRight size={17} />}
              onClick={() => navigate(ROUTE_PATHS.AUTH.LOGIN)}
              className="velica-auth-cta-btn"
            >
              {t('pages.auth.loginNowBtn')}
            </Button>
          </div>
        )}

        {/* Bottom Switch Link */}
        <div className="velica-auth-signup-footer mt-4">
          <span className="text-slate-500">{t('pages.auth.rememberPwd')} </span>
          <Link to={ROUTE_PATHS.AUTH.LOGIN} className="velica-auth-switch-link">
            {t('pages.auth.loginLink')}
          </Link>
        </div>
      </div>
    </div>
  );
};
