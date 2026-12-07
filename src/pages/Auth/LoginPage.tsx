import React, { useMemo, useState } from 'react';
import { Form, Input, Button, Typography, message, Checkbox, Modal, Alert, Segmented, Divider, List } from 'antd';
import {
  Lock,
  User,
  ArrowRight,
  GraduationCap,
  Users,
  ShieldCheck,
  Check,
  Clock,
  XCircle,
  AlertTriangle,
  Globe,
  UserPlus,
} from 'lucide-react';
import { useNavigate, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { setAppLanguage, AppLanguage } from '../../i18n';
import { mockService } from '../../api/mocks/mockService';
import { ROLE, UserRole } from '../../constants/roleConstants';
import { ROUTE_PATHS } from '../../router/constants/routePaths';
import { AuthHeroPane } from './components/AuthHeroPane';

const { Title, Paragraph } = Typography;

// Demo role icons (account profiles come dynamically from mockService.getDemoPresets())
const ROLE_ICON_MAP: Record<UserRole, React.ReactNode> = {
  [ROLE.TEACHER]: <GraduationCap size={16} />,
  [ROLE.STUDENT]: <Users size={16} />,
  [ROLE.ADMIN]: <ShieldCheck size={16} />,
};

export const LoginPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const rolePresets = useMemo(() => mockService.getDemoPresets(), []);
  const [loading, setLoading] = useState(false);
  const [selectedRole, setSelectedRole] = useState<UserRole>(ROLE.TEACHER);
  const [activeTab, setActiveTab] = useState<'academic' | 'admin'>('academic');
  const [googleModalOpen, setGoogleModalOpen] = useState(false);
  const [form] = Form.useForm();

  // Status Modals
  const [pendingModalVisible, setPendingModalVisible] = useState(false);
  const [rejectedModalVisible, setRejectedModalVisible] = useState(false);
  const [suspendedModalVisible, setSuspendedModalVisible] = useState(false);
  const [blockedAccountInfo, setBlockedAccountInfo] = useState<{
    fullName: string;
    email: string;
    reason?: string;
  }>({ fullName: '', email: '' });

  const handleRoleSelect = (role: UserRole) => {
    setSelectedRole(role);
    if (role === ROLE.ADMIN) {
      setActiveTab('admin');
    } else {
      setActiveTab('academic');
    }
    form.setFieldsValue({
      username: rolePresets[role].email,
      password: 'password123',
    });
  };

  const handleTabChange = (tab: 'academic' | 'admin') => {
    setActiveTab(tab);
    if (tab === 'admin') {
      setSelectedRole(ROLE.ADMIN);
      form.setFieldsValue({
        username: rolePresets[ROLE.ADMIN].email,
        password: 'password123',
      });
    } else {
      setSelectedRole(ROLE.TEACHER);
      form.setFieldsValue({
        username: rolePresets[ROLE.TEACHER].email,
        password: 'password123',
      });
    }
  };

  const executeLoginNavigation = (role: UserRole) => {
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      message.success(`${t('common.success')}: ${t(`roles.${role}`)}`);
      if (role === ROLE.ADMIN) {
        navigate(ROUTE_PATHS.ADMIN.DASHBOARD);
      } else if (role === ROLE.TEACHER) {
        navigate(ROUTE_PATHS.TEACHER.CLASSES);
      } else {
        navigate(ROUTE_PATHS.STUDENT.CLASSES);
      }
    }, 350);
  };

  // UC03: Sign in with Google Workspace
  const handleGoogleLoginSelect = async (email: string | null) => {
    setGoogleModalOpen(false);
    if (!email) {
      message.info(t('auth.googleRedirectSignup'));
      navigate(`${ROUTE_PATHS.AUTH.REGISTER}?google=1&email=tan.student@velica.edu.vn&name=Sinh%20Vien%20Moi`);
      return;
    }
    try {
      setLoading(true);
      const res = await mockService.login({ usernameOrEmail: email });
      setLoading(false);
      if (res.status === 'PENDING') {
        setBlockedAccountInfo({ fullName: res.user.fullName, email: res.user.email });
        setPendingModalVisible(true);
        return;
      }
      if (res.status === 'REJECTED') {
        setBlockedAccountInfo({ fullName: res.user.fullName, email: res.user.email, reason: res.reason });
        setRejectedModalVisible(true);
        return;
      }
      if (res.status === 'SUSPENDED') {
        setBlockedAccountInfo({ fullName: res.user.fullName, email: res.user.email, reason: res.reason });
        setSuspendedModalVisible(true);
        return;
      }
      message.success(t('auth.googleSuccess'));
      executeLoginNavigation(res.role);
    } catch (err: any) {
      setLoading(false);
      message.error(err.message || t('common.error'));
    }
  };

  const handleLogin = async (role: UserRole = selectedRole) => {
    const userEmail = rolePresets[role].email;
    try {
      setLoading(true);
      const res = await mockService.login({
        usernameOrEmail: userEmail,
        password: 'password123',
      });
      setLoading(false);
      if (res.status === 'PENDING') {
        setBlockedAccountInfo({ fullName: res.user.fullName, email: res.user.email });
        setPendingModalVisible(true);
        return;
      }
      if (res.status === 'REJECTED') {
        setBlockedAccountInfo({
          fullName: res.user.fullName,
          email: res.user.email,
          reason: res.reason || t('pages.auth.rejectedDefault'),
        });
        setRejectedModalVisible(true);
        return;
      }
      if (res.status === 'SUSPENDED') {
        setBlockedAccountInfo({
          fullName: res.user.fullName,
          email: res.user.email,
          reason: res.reason || t('pages.auth.suspendedDefault'),
        });
        setSuspendedModalVisible(true);
        return;
      }
      executeLoginNavigation(res.role);
    } catch (err: any) {
      setLoading(false);
      message.error(err.message || t('pages.auth.loginFailedDefault'));
    }
  };

  const handleCustomSubmit = async () => {
    try {
      const values = await form.validateFields();
      setLoading(true);
      const res = await mockService.login({
        usernameOrEmail: values.username,
        password: values.password,
      });
      setLoading(false);
      if (res.status === 'PENDING') {
        setBlockedAccountInfo({ fullName: res.user.fullName, email: res.user.email });
        setPendingModalVisible(true);
        return;
      }
      if (res.status === 'REJECTED') {
        setBlockedAccountInfo({
          fullName: res.user.fullName,
          email: res.user.email,
          reason: res.reason || t('pages.auth.rejectedDefault'),
        });
        setRejectedModalVisible(true);
        return;
      }
      if (res.status === 'SUSPENDED') {
        setBlockedAccountInfo({
          fullName: res.user.fullName,
          email: res.user.email,
          reason: res.reason || t('pages.auth.suspendedDefault'),
        });
        setSuspendedModalVisible(true);
        return;
      }
      executeLoginNavigation(res.role);
    } catch (err: any) {
      setLoading(false);
      message.error(err.message || t('pages.auth.wrongCredsDefault'));
    }
  };

  return (
    <div className="velica-auth-page-container">
      <AuthHeroPane
        description={t('pages.auth.loginHeroDesc')}
      />

      {/* Right Pane: Clean White Form Pane */}
      <div className="velica-auth-form-pane">
        {/* Top Role / Tab Switcher + Language Toggle */}
        <div className="d-flex items-center justify-between gap-2 mb-2">
          <div className="velica-auth-tabs-row m-0 flex-1">
            <button
              type="button"
              className={`velica-auth-tab-btn ${activeTab === 'academic' ? 'active' : ''}`}
              onClick={() => handleTabChange('academic')}
            >
              {t('auth.academicTab')}
            </button>
            <button
              type="button"
              className={`velica-auth-tab-btn ${activeTab === 'admin' ? 'active' : ''}`}
              onClick={() => handleTabChange('admin')}
            >
              {t('auth.adminTab')}
            </button>
          </div>
          <Segmented
            size="small"
            value={i18n.language === 'en' ? 'en' : 'vi'}
            onChange={(val) => setAppLanguage(val as AppLanguage)}
            options={[
              { label: 'VI', value: 'vi' },
              { label: 'EN', value: 'en' },
            ]}
          />
        </div>

        {/* Form Body Container */}
        <div className="velica-auth-form-content">
          <div className="velica-auth-title-section">
            <Title level={2} className="velica-auth-main-heading">
              {t('auth.loginHeading')}
            </Title>
            <Paragraph className="velica-auth-main-subheading">
              {t('auth.loginSubheading')}
            </Paragraph>
          </div>

          {/* Quick Role Selection Buttons */}
          <div className="velica-auth-roles-selection-row">
            {(['TEACHER', 'STUDENT', 'ADMIN'] as UserRole[]).map((role) => {
              const isSelected = selectedRole === role;
              return (
                <button
                  key={role}
                  type="button"
                  onClick={() => handleRoleSelect(role)}
                  className={`velica-auth-role-pill-btn ${isSelected ? 'active' : ''}`}
                >
                  <span className="velica-auth-role-pill-icon">{ROLE_ICON_MAP[role]}</span>
                  <span>{t(`roles.${role}`)}</span>
                  {isSelected && <Check size={14} className="ms-1 text-teal-600" />}
                </button>
              );
            })}
          </div>

          {/* Current Selected Role Account Preview */}
          <div className="velica-auth-active-account-preview">
            <div className="velica-auth-preview-badge gap-2">
              <span className="font-semibold text-slate-800">{rolePresets[selectedRole].name}</span>
              <span className="text-slate-500 text-xs">{t(rolePresets[selectedRole].subtitleKey)}</span>
            </div>
          </div>

          {/* Standard Form Inputs */}
          <Form
            form={form}
            layout="vertical"
            onFinish={handleCustomSubmit}
            requiredMark={false}
            className="velica-auth-form"
            initialValues={{
              username: rolePresets[selectedRole].email,
              password: 'password123',
            }}
          >
            <Form.Item
              name="username"
              label={<span className="velica-form-label">{t('auth.usernameLabel')}</span>}
              rules={[{ required: true, message: t('auth.usernameLabel') }]}
            >
              <Input
                size="large"
                prefix={<User size={17} className="text-slate-400 me-2" />}
                placeholder={t('pages.auth.loginEmailPlaceholder')}
                className="velica-auth-input"
              />
            </Form.Item>

            <Form.Item
              name="password"
              label={<span className="velica-form-label">{t('auth.passwordLabel')}</span>}
              rules={[{ required: true, message: t('auth.passwordLabel') }]}
            >
              <Input.Password
                size="large"
                prefix={<Lock size={17} className="text-slate-400 me-2" />}
                placeholder="••••••••"
                className="velica-auth-input"
              />
            </Form.Item>

            <div className="d-flex items-center justify-between mb-3 text-xs">
              <Checkbox defaultChecked className="text-slate-600">
                {t('auth.rememberMe')}
              </Checkbox>
              <button
                type="button"
                className="velica-auth-link-btn"
                onClick={() => navigate(ROUTE_PATHS.AUTH.FORGOT_PASSWORD)}
              >
                {t('auth.forgotPassword')}
              </button>
            </div>

            {/* Primary Action Button */}
            <Button
              type="primary"
              htmlType="submit"
              block
              size="large"
              loading={loading}
              icon={<ArrowRight size={17} />}
              className="velica-auth-cta-btn"
            >
              {t('auth.signInBtn')}
            </Button>

            <Divider className="my-3 text-xs text-muted-color">{t('pages.auth.orDivider')}</Divider>

            <Button
              block
              size="large"
              icon={<Globe size={16} />}
              onClick={() => setGoogleModalOpen(true)}
              className="mb-2"
            >
              {t('auth.googleSignInBtn')}
            </Button>

            <div className="velica-auth-btn-caption">
              {t('auth.sessionPolicyNote')}
            </div>
          </Form>
        </div>

        {/* Bottom Section */}
        <div className="velica-auth-bottom-section">
          <div className="velica-auth-signup-footer">
            <span className="text-slate-500">{t('auth.noAccount')} </span>
            <Link to={ROUTE_PATHS.AUTH.REGISTER} className="velica-auth-switch-link">
              {t('auth.registerNow')}
            </Link>
          </div>
        </div>
      </div>

      {/* Google OAuth Account Picker Simulation Modal (UC03) */}
      <Modal
        title={t('auth.googleModalTitle')}
        open={googleModalOpen}
        onCancel={() => setGoogleModalOpen(false)}
        centered
        footer={null}
      >
        <Paragraph className="text-xs text-secondary-color mb-3">
          {t('auth.googleModalDesc')}
        </Paragraph>
        <List
          bordered
          size="small"
          dataSource={[
            { role: ROLE.TEACHER, email: rolePresets[ROLE.TEACHER].email, name: rolePresets[ROLE.TEACHER].name },
            { role: ROLE.STUDENT, email: rolePresets[ROLE.STUDENT].email, name: rolePresets[ROLE.STUDENT].name },
            { role: ROLE.ADMIN, email: rolePresets[ROLE.ADMIN].email, name: rolePresets[ROLE.ADMIN].name },
          ]}
          renderItem={(item) => (
            <List.Item
              className="cursor-pointer hover:bg-slate-50"
              onClick={() => handleGoogleLoginSelect(item.email)}
            >
              <div>
                <div className="font-semibold text-sm">{item.name}</div>
                <div className="text-xs text-muted-color">{item.email} ({t(`roles.${item.role}`)})</div>
              </div>
              <ArrowRight size={15} className="text-brand-color" />
            </List.Item>
          )}
        />
        <Button
          block
          icon={<UserPlus size={15} />}
          className="mt-3"
          onClick={() => handleGoogleLoginSelect(null)}
        >
          {t('auth.googleNewStudentOption')}
        </Button>
      </Modal>

      {/* Modal: PENDING Account Notification */}
      <Modal
        title={
          <div className="d-flex items-center gap-2 text-amber-600">
            <Clock size={20} />
            <span className="font-bold text-slate-800">{t('pages.auth.pendingModalTitle')}</span>
          </div>
        }
        open={pendingModalVisible}
        onCancel={() => setPendingModalVisible(false)}
        centered
        footer={[
          <Button key="close" type="primary" onClick={() => setPendingModalVisible(false)}>
            {t('pages.auth.understoodBtn')}
          </Button>,
        ]}
      >
        <div className="py-2 text-xs leading-relaxed text-slate-600 space-y-2">
          <p className="mb-2">
            {t('pages.auth.greetingPrefix')} <strong>{blockedAccountInfo.fullName}</strong> ({blockedAccountInfo.email}),
          </p>
          <Alert
            type="warning"
            showIcon
            message={t('pages.auth.pendingAlertTitle')}
            description={t('pages.auth.pendingAlertDesc')}
          />
          <p className="text-slate-500 mt-2 mb-0">
            {t('pages.auth.pendingContactNote')}
          </p>
        </div>
      </Modal>

      <Modal
        title={
          <div className="d-flex items-center gap-2 text-rose-600">
            <XCircle size={20} />
            <span className="font-bold text-slate-800">{t('pages.auth.rejectedModalTitle')}</span>
          </div>
        }
        open={rejectedModalVisible}
        onCancel={() => setRejectedModalVisible(false)}
        centered
        footer={[
          <Button key="close" onClick={() => setRejectedModalVisible(false)}>
            {t('common.close')}
          </Button>,
          <Button
            key="reregister"
            type="primary"
            className="bg-teal-700 hover:bg-teal-800 text-white"
            onClick={() => {
              setRejectedModalVisible(false);
              navigate(ROUTE_PATHS.AUTH.REGISTER);
            }}
          >
            {t('pages.auth.reregisterBtn')}
          </Button>,
        ]}
      >
        <div className="py-2 text-xs leading-relaxed text-slate-600 space-y-3">
          <p className="mb-2">
            {t('pages.auth.greetingPrefix')} <strong>{blockedAccountInfo.fullName}</strong>, {t('pages.auth.rejectedIntroPrefix')}{' '}
            <strong className="font-mono">{blockedAccountInfo.email}</strong> {t('pages.auth.rejectedIntroSuffix')}
          </p>

          <div className="p-3 bg-rose-50 border border-rose-200 rounded-md">
            <div className="font-semibold text-rose-900 mb-1">
              {t('pages.auth.rejectedReasonTitle')}
            </div>
            <div className="text-rose-800 font-medium">
              "{blockedAccountInfo.reason}"
            </div>
          </div>

          <div className="p-3 bg-slate-50 border border-slate-200 rounded-md space-y-1">
            <div className="font-semibold text-slate-800">
              {t('pages.auth.rejectedGuideTitle')}
            </div>
            <div className="text-slate-600">
              {t('pages.auth.rejectedGuide1')}
            </div>
            <div className="text-slate-600">
              {t('pages.auth.rejectedGuide2')}
            </div>
            <div className="text-slate-600">
              {t('pages.auth.rejectedGuide3')}
            </div>
          </div>
        </div>
      </Modal>

      <Modal
        title={
          <div className="d-flex items-center gap-2 text-purple-600">
            <AlertTriangle size={20} />
            <span className="font-bold text-slate-800">{t('pages.auth.suspendedModalTitle')}</span>
          </div>
        }
        open={suspendedModalVisible}
        onCancel={() => setSuspendedModalVisible(false)}
        centered
        footer={[
          <Button key="close" type="primary" onClick={() => setSuspendedModalVisible(false)}>
            {t('pages.auth.understoodBtn')}
          </Button>,
        ]}
      >
        <div className="py-2 text-xs leading-relaxed text-slate-600 space-y-3">
          <p className="mb-2">
            {t('pages.auth.suspendedMsgPrefix')} <strong>{blockedAccountInfo.fullName}</strong> ({blockedAccountInfo.email}) {t('pages.auth.suspendedMsgSuffix')}
          </p>

          <div className="p-3 bg-purple-50 border border-purple-200 rounded-md">
            <div className="font-semibold text-purple-900 mb-1">{t('pages.auth.suspendedReasonLabel')}</div>
            <div className="text-purple-800 font-medium">"{blockedAccountInfo.reason}"</div>
          </div>

          <p className="text-slate-500 mb-0">
            {t('pages.auth.suspendedContactNote')}
          </p>
        </div>
      </Modal>
    </div>
  );
};
