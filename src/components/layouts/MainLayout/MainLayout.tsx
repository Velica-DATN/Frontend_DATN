import React, { useState, useEffect, useMemo, Suspense } from 'react';
import { Outlet, useNavigate, useLocation, Link } from 'react-router-dom';
import {
  Layout,
  Menu,
  Avatar,
  Dropdown,
  Badge,
  Tag,
  Button,
  Tooltip,
  Modal,
  Drawer,
  message,
  Segmented,
  Popover,
  Spin,
} from 'antd';
import {
  LayoutDashboard,
  BookOpen,
  GraduationCap,
  FileCheck2,
  Users,
  ShieldCheck,
  FolderGit2,
  FileText,
  BarChart3,
  Settings,
  LogOut,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ClipboardList,
  Sparkles,
  RotateCcw,
  UserCheck,
  Menu as MenuIcon,
  Search,
  AlertTriangle,
  Bell,
  Globe,
  Wrench,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { TFunction } from 'i18next';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';
import { ROLE, UserRole } from '../../../constants/roleConstants';
import { ROLE_CATALOG } from '../../../constants/catalogConstants';
import { setAppLanguage, AppLanguage } from '../../../i18n';
import { mockService } from '../../../api/mocks/mockService';
import { GlobalSearchModal } from '../../velica/GlobalSearch/GlobalSearchModal';
import { NotificationCenterDrawer } from '../../velica/Notifications/NotificationCenterDrawer';
import { ErrorBoundary } from '../../ErrorBoundary';
import logoImg from '../../../assets/logo.png';

const { Header, Sider, Content } = Layout;

export interface NavItemConfig {
  key: string;
  title: string;
  icon: React.ReactNode;
  defaultPath: string;
  children?: { key: string; label: string; to: string }[];
}

export const getNavConfig = (activeRole: UserRole, t: TFunction): NavItemConfig[] => {
  if (activeRole === ROLE.ADMIN) {
    return [
      {
        key: ROUTE_PATHS.ADMIN.DASHBOARD,
        title: t('nav.adminDashboard'),
        icon: <LayoutDashboard size={18} />,
        defaultPath: ROUTE_PATHS.ADMIN.DASHBOARD,
      },
      {
        key: 'sub-admin-users',
        title: t('nav.adminUsersGroup'),
        icon: <Users size={18} />,
        defaultPath: ROUTE_PATHS.ADMIN.USERS,
        children: [
          { key: ROUTE_PATHS.ADMIN.USERS, label: t('nav.adminUsers'), to: ROUTE_PATHS.ADMIN.USERS },
          { key: ROUTE_PATHS.ADMIN.ROLES, label: t('nav.adminRoles'), to: ROUTE_PATHS.ADMIN.ROLES },
        ],
      },
      {
        key: 'sub-admin-ops',
        title: t('nav.adminOpsGroup'),
        icon: <Settings size={18} />,
        defaultPath: ROUTE_PATHS.ADMIN.MAINTENANCE,
        children: [
          { key: ROUTE_PATHS.ADMIN.MAINTENANCE, label: t('nav.adminMaintenance'), to: ROUTE_PATHS.ADMIN.MAINTENANCE },
          { key: ROUTE_PATHS.ADMIN.AUDIT_LOGS, label: t('nav.adminAuditLogs'), to: ROUTE_PATHS.ADMIN.AUDIT_LOGS },
        ],
      },
    ];
  }

  if (activeRole === ROLE.TEACHER) {
    return [
      {
        key: 'sub-teacher-academics',
        title: t('nav.teacherAcademicsGroup'),
        icon: <GraduationCap size={18} />,
        defaultPath: ROUTE_PATHS.TEACHER.CLASSES,
        children: [
          { key: ROUTE_PATHS.TEACHER.CLASSES, label: t('nav.teacherClasses'), to: ROUTE_PATHS.TEACHER.CLASSES },
          { key: ROUTE_PATHS.TEACHER.SYLLABUS, label: t('nav.teacherSyllabus'), to: ROUTE_PATHS.TEACHER.SYLLABUS },
          { key: ROUTE_PATHS.TEACHER.LESSONS, label: t('nav.teacherLessons'), to: ROUTE_PATHS.TEACHER.LESSONS },
        ],
      },
      {
        key: 'sub-teacher-bank',
        title: t('nav.teacherBankGroup'),
        icon: <ClipboardList size={18} />,
        defaultPath: ROUTE_PATHS.TEACHER.QUESTION_BANK,
        children: [
          { key: ROUTE_PATHS.TEACHER.QUESTION_BANK, label: t('nav.teacherQuestionBank'), to: ROUTE_PATHS.TEACHER.QUESTION_BANK },
          { key: ROUTE_PATHS.TEACHER.QUESTION_LEVELS, label: t('nav.teacherQuestionLevels'), to: ROUTE_PATHS.TEACHER.QUESTION_LEVELS },
          { key: ROUTE_PATHS.TEACHER.RUBRICS, label: t('nav.teacherRubrics'), to: ROUTE_PATHS.TEACHER.RUBRICS },
        ],
      },
      {
        key: 'sub-teacher-exams',
        title: t('nav.teacherExamsGroup'),
        icon: <FileCheck2 size={18} />,
        defaultPath: ROUTE_PATHS.TEACHER.ASSESSMENTS,
        children: [
          { key: ROUTE_PATHS.TEACHER.ASSESSMENTS, label: t('nav.teacherAssessments'), to: ROUTE_PATHS.TEACHER.ASSESSMENTS },
          { key: ROUTE_PATHS.TEACHER.GRADING_QUEUE, label: t('nav.teacherGradingQueue'), to: ROUTE_PATHS.TEACHER.GRADING_QUEUE },
          { key: ROUTE_PATHS.TEACHER.GRADE_APPEALS, label: t('nav.teacherGradeAppeals'), to: ROUTE_PATHS.TEACHER.GRADE_APPEALS },
        ],
      },
    ];
  }

  // Student
  return [
    {
      key: ROUTE_PATHS.STUDENT.CLASSES,
      title: t('nav.studentClasses'),
      icon: <GraduationCap size={18} />,
      defaultPath: ROUTE_PATHS.STUDENT.CLASSES,
    },
    {
      key: ROUTE_PATHS.STUDENT.SYLLABUS,
      title: t('nav.studentSyllabus'),
      icon: <BookOpen size={18} />,
      defaultPath: ROUTE_PATHS.STUDENT.SYLLABUS,
    },
    {
      key: ROUTE_PATHS.STUDENT.ASSESSMENTS,
      title: t('nav.studentAssessments'),
      icon: <FileCheck2 size={18} />,
      defaultPath: ROUTE_PATHS.STUDENT.ASSESSMENTS,
    },
    {
      key: ROUTE_PATHS.STUDENT.GRADE_REVIEWS,
      title: t('nav.studentGradeReviews'),
      icon: <FileText size={18} />,
      defaultPath: ROUTE_PATHS.STUDENT.GRADE_REVIEWS,
    },
  ];
};



export const MainLayout: React.FC = () => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('velica_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });

  const toggleSidebarCollapse = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('velica_sidebar_collapsed', String(next));
      } catch {}
      return next;
    });
  };

  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [activeRole, setActiveRole] = useState<UserRole>(mockService.getCurrentRole());
  const [notifDrawerOpen, setNotifDrawerOpen] = useState(false);
  const [unreadNotifCount, setUnreadNotifCount] = useState(0);
  const isMaintenanceMode = mockService.isMaintenanceMode();

  // Global Command Palette Search State
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, []);

  const currentUser = mockService.getCurrentUser();

  // Close mobile drawer on route change
  useEffect(() => {
    setMobileDrawerOpen(false);
  }, [location.pathname]);

  // Route Authorization & Anti-Privilege Escalation Guard
  useEffect(() => {
    const p = location.pathname;
    const role = mockService.getCurrentRole();

    // Prevent privilege escalation across route prefixes
    if (p.startsWith('/admin') && role !== ROLE.ADMIN) {
      message.error(t('nav.noPermissionAdmin'));
      navigate(role === ROLE.TEACHER ? ROUTE_PATHS.TEACHER.CLASSES : ROUTE_PATHS.STUDENT.CLASSES, { replace: true });
    } else if (p.startsWith('/teacher') && role === ROLE.STUDENT) {
      message.error(t('nav.noPermissionTeacher'));
      navigate(ROUTE_PATHS.STUDENT.CLASSES, { replace: true });
    }
  }, [location.pathname, activeRole, navigate, t]);

  const pageInfo = useMemo(() => {
    const p = location.pathname;
    if (p.includes('/admin/users')) return { title: t('nav.adminUsers') };
    if (p.includes('/admin/roles')) return { title: t('nav.adminRoles') };
    if (p.includes('/admin/audit-logs')) return { title: t('nav.adminAuditLogs') };
    if (p.includes('/admin/maintenance')) return { title: t('nav.adminMaintenance') };
    if (p.includes('/admin/dashboard')) return { title: t('nav.adminDashboard') };
    if (p.includes('/teacher/classes')) return { title: t('nav.teacherClasses') };
    if (p.includes('/teacher/syllabus') || p.includes('/teacher/syllabi')) return { title: t('nav.teacherSyllabus') };
    if (p.includes('/teacher/lessons')) return { title: t('nav.teacherLessons') };
    if (p.includes('/teacher/question-levels')) return { title: t('nav.teacherQuestionLevels') };
    if (p.includes('/teacher/question-bank')) return { title: t('nav.teacherQuestionBank') };
    if (p.includes('/teacher/assessments')) return { title: t('nav.teacherAssessments') };
    if (p.includes('/teacher/rubrics')) return { title: t('nav.teacherRubrics') };
    if (p.includes('/teacher/grading') || p.includes('/submissions/')) return { title: t('nav.teacherGradingQueue') };
    if (p.includes('/teacher/appeals')) return { title: t('nav.teacherGradeAppeals') };
    if (p.includes('/student/classes')) return { title: t('nav.studentClasses') };
    if (p.includes('/student/syllabus')) return { title: t('nav.studentSyllabus') };
    if (p.includes('/student/assessments') || p.includes('/student/results')) return { title: t('nav.studentAssessments') };
    if (p.includes('/student/grade-reviews')) return { title: t('nav.studentGradeReviews') };
    if (p.includes('/profile/personal-info')) return { title: t('nav.profileInfo') };
    if (p.includes('/profile/security-settings')) return { title: t('nav.profileSecurity') };
    return { title: t('common.appName') };
  }, [location.pathname, t]);

  const handleRoleChange = (newRole: UserRole) => {
    mockService.setCurrentRole(newRole);
    setActiveRole(newRole);
    message.success(t('nav.switchRoleToast', { role: t(`roles.${newRole}`) }));
    if (newRole === ROLE.ADMIN) {
      navigate(ROUTE_PATHS.ADMIN.DASHBOARD);
    } else if (newRole === ROLE.TEACHER) {
      navigate(ROUTE_PATHS.TEACHER.CLASSES);
    } else {
      navigate(ROUTE_PATHS.STUDENT.CLASSES);
    }
  };

  const handleResetData = () => {
    Modal.confirm({
      title: t('nav.resetSampleData'),
      content: t('nav.resetSampleDesc'),
      okText: t('common.restore'),
      cancelText: t('common.cancel'),
      onOk: () => {
        mockService.resetAllData();
        message.success(t('nav.resetSampleSuccess'));
        window.location.reload();
      },
    });
  };

// Determine which submenus should be open based on URL path
const getOpenKeysForPath = (p: string): string[] => {
  const keys: string[] = [];
  if (p.includes('/teacher/classes') || p.includes('/teacher/syllabus') || p.includes('/teacher/lessons') || p.includes('/teacher/syllabi')) {
    keys.push('sub-teacher-academics');
  }
  if (p.includes('/teacher/question-bank') || p.includes('/teacher/question-levels') || p.includes('/teacher/rubrics')) {
    keys.push('sub-teacher-bank');
  }
  if (p.includes('/teacher/assessments') || p.includes('/teacher/grading') || p.includes('/teacher/appeals') || p.includes('/teacher/submissions')) {
    keys.push('sub-teacher-exams');
  }
  if (p.includes('/admin/users') || p.includes('/admin/roles')) {
    keys.push('sub-admin-users');
  }
  if (p.includes('/admin/stats') || p.includes('/admin/audit') || p.includes('/admin/maintenance')) {
    keys.push('sub-admin-ops');
  }
  return keys;
};

  const getSelectedKeys = (): string[] => {
    const p = location.pathname;
    if (p.startsWith('/teacher/classes')) return [ROUTE_PATHS.TEACHER.CLASSES];
    if (p.startsWith('/teacher/syllabus') || p.startsWith('/teacher/syllabi')) return [ROUTE_PATHS.TEACHER.SYLLABUS];
    if (p.startsWith('/teacher/lessons')) return [ROUTE_PATHS.TEACHER.LESSONS];
    if (p.startsWith('/teacher/question-levels')) return [ROUTE_PATHS.TEACHER.QUESTION_LEVELS];
    if (p.startsWith('/teacher/question-bank')) return [ROUTE_PATHS.TEACHER.QUESTION_BANK];
    if (p.startsWith('/teacher/rubrics')) return [ROUTE_PATHS.TEACHER.RUBRICS];
    if (p.includes('/grading') || p.includes('/submissions/')) return [ROUTE_PATHS.TEACHER.GRADING_QUEUE];
    if (p.includes('/appeals')) return [ROUTE_PATHS.TEACHER.GRADE_APPEALS];
    if (p.startsWith('/teacher/assessments')) return [ROUTE_PATHS.TEACHER.ASSESSMENTS];
    if (p.startsWith('/student/classes')) return [ROUTE_PATHS.STUDENT.CLASSES];
    if (p.startsWith('/student/syllabus')) return [ROUTE_PATHS.STUDENT.SYLLABUS];
    if (p.startsWith('/student/assessments') || p.startsWith('/student/results')) return [ROUTE_PATHS.STUDENT.ASSESSMENTS];
    if (p.startsWith('/student/grade-reviews')) return [ROUTE_PATHS.STUDENT.GRADE_REVIEWS];
    if (p.startsWith('/admin/users')) return [ROUTE_PATHS.ADMIN.USERS];
    if (p.startsWith('/admin/roles')) return [ROUTE_PATHS.ADMIN.ROLES];
    if (p.startsWith('/admin/maintenance')) return [ROUTE_PATHS.ADMIN.MAINTENANCE];
    if (p.startsWith('/admin/audit-logs')) return [ROUTE_PATHS.ADMIN.AUDIT_LOGS];
    if (p.startsWith('/admin/dashboard')) return [ROUTE_PATHS.ADMIN.DASHBOARD];
    return [p];
  };

  const [openKeys, setOpenKeys] = useState<string[]>(() => getOpenKeysForPath(location.pathname));

  useEffect(() => {
    if (!collapsed) {
      const autoKeys = getOpenKeysForPath(location.pathname);
      setOpenKeys((prev) => Array.from(new Set([...prev, ...autoKeys])));
    } else {
      setOpenKeys([]);
    }
  }, [location.pathname, collapsed]);

  const navConfig = useMemo(() => getNavConfig(activeRole, t), [activeRole, t]);

  const menuItems = useMemo(() => {
    return navConfig.map((group) => {
      if (group.children && group.children.length > 0) {
        return {
          key: group.key,
          icon: group.icon,
          label: (
            <span className="text-truncate d-block font-semibold">
              {group.title}
            </span>
          ),
          children: group.children.map((sub) => ({
            key: sub.key,
            label: (
              <Link to={sub.to} className="text-truncate d-block">
                {sub.label}
              </Link>
            ),
          })),
        };
      }
      return {
        key: group.key,
        icon: group.icon,
        label: (
          <Link to={group.defaultPath} className="text-truncate d-block font-medium">
            {group.title}
          </Link>
        ),
      };
    });
  }, [navConfig]);

  const userMenu = useMemo(
    () => ({
      items: [
        {
          key: 'user-info-header',
          disabled: true,
          label: (
            <div className="py-1">
              <div className="fw-semibold text-dark">{currentUser.fullName}</div>
              <div className="text-xs text-muted-color">{currentUser.email}</div>
            </div>
          ),
        },
        { type: 'divider' as const },
        {
          key: 'profile',
          icon: <UserCheck size={16} />,
          label: <Link to={ROUTE_PATHS.PROFILE.PERSONAL_INFO}>{t('nav.profileInfo')}</Link>,
        },
        {
          key: 'security',
          icon: <ShieldCheck size={16} />,
          label: <Link to={ROUTE_PATHS.PROFILE.SECURITY}>{t('nav.profileSecurity')}</Link>,
        },
        { type: 'divider' as const },
        {
          key: 'logout',
          icon: <LogOut size={16} className="text-danger-color" />,
          label: <span className="text-danger-color">{t('nav.logout')}</span>,
          onClick: () => {
            message.info(t('auth.logoutSuccess'));
            navigate(ROUTE_PATHS.AUTH.LOGIN);
          },
        },
      ],
    }),
    [currentUser.fullName, currentUser.email, navigate, t]
  );

  const sidebarContent = (
    <div className="velica-sider-inner">
      {/* Brand & Logo Header */}
      <div
        role="button"
        tabIndex={0}
        aria-label={t('components.mainLayout.homeAria')}
        className="velica-sider-header cursor-pointer"
        onClick={() =>
          navigate(
            activeRole === ROLE.ADMIN
              ? ROUTE_PATHS.ADMIN.DASHBOARD
              : activeRole === ROLE.STUDENT
              ? ROUTE_PATHS.STUDENT.CLASSES
              : ROUTE_PATHS.TEACHER.CLASSES
          )
        }
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            navigate(
              activeRole === ROLE.ADMIN
                ? ROUTE_PATHS.ADMIN.DASHBOARD
                : activeRole === ROLE.STUDENT
                ? ROUTE_PATHS.STUDENT.CLASSES
                : ROUTE_PATHS.TEACHER.CLASSES
            );
          }
        }}
      >
        <div className="velica-sider-brand-badge">
          <img
            src={logoImg}
            alt="Velica"
            className="velica-sider-logo-img"
          />
        </div>
        <div className="d-flex flex-col flex-1">
          <span className="velica-sider-brand-title">
            Velica
          </span>
          <span className="velica-sider-brand-sub">
            Academic Assessment
          </span>
        </div>
      </div>

      {/* Navigation Menu */}
      <div className="velica-sider-menu-wrapper">
        <Menu
          mode="inline"
          theme="light"
          selectedKeys={getSelectedKeys()}
          openKeys={openKeys}
          onOpenChange={(keys) => setOpenKeys(keys)}
          onClick={({ key, domEvent }) => {
            if (key && !key.startsWith('sub-')) {
              const target = domEvent.target as HTMLElement | null;
              if (!target?.closest('a')) {
                navigate(key);
              }
              setMobileDrawerOpen(false);
            }
          }}
          items={menuItems}
          className="velica-sidebar-menu"
        />
      </div>
    </div>
  );



  return (
    <Layout hasSider className="velica-layout-root">
      {/* Desktop Sider */}
      <Sider
        collapsible
        collapsed={collapsed}
        onCollapse={(c) => {
          setCollapsed(c);
          try {
            localStorage.setItem('velica_sidebar_collapsed', String(c));
          } catch {}
        }}
        trigger={null}
        width={256}
        collapsedWidth={64}
        theme="light"
        className="velica-sider-desktop"
      >
        <div className="velica-sider-inner">
          {/* Brand & Logo Header */}
          <div
            className={collapsed ? "velica-sider-header-collapsed cursor-pointer" : "velica-sider-header cursor-pointer"}
            onClick={() =>
              navigate(
                activeRole === ROLE.ADMIN
                  ? ROUTE_PATHS.ADMIN.DASHBOARD
                  : activeRole === ROLE.STUDENT
                  ? ROUTE_PATHS.STUDENT.CLASSES
                  : ROUTE_PATHS.TEACHER.CLASSES
              )
            }
          >
            {collapsed ? (
              <img src={logoImg} alt="Velica" className="velica-sider-logo-collapsed" />
            ) : (
              <>
                <div className="velica-sider-brand-badge">
                  <img src={logoImg} alt="Velica" className="velica-sider-logo-img" />
                </div>
                <div className="d-flex flex-col flex-1 overflow-hidden">
                  <span className="velica-sider-brand-title">Velica</span>
                  <span className="velica-sider-brand-sub">Academic Assessment</span>
                </div>
              </>
            )}
          </div>

          {/* Navigation Menu */}
          <div className="velica-sider-menu-wrapper w-100">
            {collapsed ? (
              <div className="velica-collapsed-nav-list">
                {navConfig.map((group) => {
                  const isGroupActive = group.children
                    ? group.children.some((sub) => location.pathname.startsWith(sub.to))
                    : location.pathname.startsWith(group.defaultPath);

                  if (group.children && group.children.length > 0) {
                    return (
                      <Popover
                        key={group.key}
                        placement="rightTop"
                        trigger="hover"
                        overlayClassName="velica-collapsed-popover-overlay"
                        mouseEnterDelay={0.08}
                        mouseLeaveDelay={0.15}
                        content={
                          <div className="velica-collapsed-popover-menu">
                            <div className="velica-collapsed-popover-header">
                              {group.title}
                            </div>
                            <div className="velica-collapsed-popover-list">
                              {group.children.map((sub) => {
                                const isSubActive = location.pathname.startsWith(sub.to);
                                return (
                                  <Link
                                    key={sub.key}
                                    to={sub.to}
                                    className={`velica-collapsed-popover-item ${isSubActive ? 'active' : ''}`}
                                  >
                                    <span className="velica-collapsed-popover-item-dot" />
                                    <span>{sub.label}</span>
                                  </Link>
                                );
                              })}
                            </div>
                          </div>
                        }
                      >
                        <div
                          role="button"
                          tabIndex={0}
                          aria-label={group.title}
                          className={`velica-collapsed-icon-btn ${isGroupActive ? 'active' : ''}`}
                          onClick={() => navigate(group.defaultPath)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              navigate(group.defaultPath);
                            }
                          }}
                        >
                          {group.icon}
                        </div>
                      </Popover>
                    );
                  }

                  return (
                    <Tooltip key={group.key} placement="right" title={group.title}>
                      <div
                        role="button"
                        tabIndex={0}
                        aria-label={group.title}
                        className={`velica-collapsed-icon-btn ${isGroupActive ? 'active' : ''}`}
                        onClick={() => navigate(group.defaultPath)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            navigate(group.defaultPath);
                          }
                        }}
                      >
                        {group.icon}
                      </div>
                    </Tooltip>
                  );
                })}
              </div>
            ) : (
              <Menu
                mode="inline"
                theme="light"
                selectedKeys={getSelectedKeys()}
                openKeys={openKeys}
                onOpenChange={(keys) => setOpenKeys(keys)}
                onClick={({ key, domEvent }) => {
                  if (key && !key.startsWith('sub-')) {
                    const target = domEvent.target as HTMLElement | null;
                    if (!target?.closest('a')) {
                      navigate(key);
                    }
                  }
                }}
                items={menuItems}
                className="velica-sidebar-menu"
              />
            )}
          </div>

          {/* Footer Toggle Button */}
          <div className={collapsed ? "velica-sider-footer-collapsed" : "velica-sider-footer"}>
            <Button
              type="text"
              onClick={toggleSidebarCollapse}
              icon={
                collapsed ? (
                  <ChevronRight size={17} className="text-muted-color" />
                ) : (
                  <ChevronLeft size={17} className="text-muted-color" />
                )
              }
              className="velica-sider-toggle-btn"
              title={collapsed ? t('nav.expandMenu') : t('nav.collapseMenu')}
            >
              {!collapsed && t('nav.collapseMenu')}
            </Button>
          </div>
        </div>
      </Sider>

      {/* Mobile Drawer Navigation (Visible on mobile/tablet < 992px) */}
      <Drawer
        placement="left"
        closable={false}
        onClose={() => setMobileDrawerOpen(false)}
        open={mobileDrawerOpen}
        width={256}
        styles={{ body: { padding: 0 } }}
      >
        {sidebarContent}
      </Drawer>

      {/* Main App Layout */}
      <Layout className="velica-layout-main">
        {/* Top Header - K12Online Clean White Topbar */}
        <Header className="velica-top-header">
          {/* Left: Mobile Toggle + Page Title + Quick Search Pill */}
          <div className="velica-header-start">
            <Button
              type="text"
              className="d-lg-none velica-header-toggle-btn"
              icon={<MenuIcon size={20} />}
              onClick={() => setMobileDrawerOpen(true)}
            />

            <span className="velica-header-page-title">
              {pageInfo.title}
            </span>

            <span className="velica-header-divider d-none d-xl-inline-block" />

            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="velica-header-search-trigger"
            >
              <span className="d-inline-flex items-center gap-2">
                <Search size={14} />
                <span>{t('common.search')}...</span>
              </span>
              <span className="velica-header-search-trigger-kbd">
                Ctrl+K
              </span>
            </button>
          </div>

          {/* Right: Language Switcher + Role Switcher + Notifications + Reset + K12 Profile Pill */}
          <div className="velica-header-end">
            <Segmented
              size="small"
              value={i18n.language === 'en' ? 'en' : 'vi'}
              onChange={(val) => setAppLanguage(val as AppLanguage)}
              options={[
                { label: 'VI', value: 'vi' },
                { label: 'EN', value: 'en' },
              ]}
            />

            <Segmented
              size="small"
              value={activeRole}
              onChange={(val) => handleRoleChange(val as UserRole)}
              options={ROLE_CATALOG.map((r) => ({
                label: t(r.labelKey),
                value: r.value,
              }))}
            />

            <Tooltip title={t('notifications.title')}>
              <Badge count={unreadNotifCount} size="small" offset={[-3, 3]}>
                <Button
                  type="text"
                  onClick={() => setNotifDrawerOpen(true)}
                  icon={<Bell size={16} />}
                  className="velica-header-icon-btn"
                  aria-label={t('notifications.title')}
                />
              </Badge>
            </Tooltip>

            <Tooltip title={t('nav.resetSampleData')}>
              <Button
                type="text"
                onClick={handleResetData}
                icon={<RotateCcw size={15} />}
                className="velica-header-reset-btn"
                aria-label={t('nav.resetSampleData')}
              />
            </Tooltip>

            {/* Profile Dropdown Pill */}
            <Dropdown menu={userMenu} placement="bottomRight" trigger={['click']}>
              <div
                role="button"
                tabIndex={0}
                aria-label={t('header.accountAria', { name: currentUser.fullName })}
                className="velica-header-user-btn"
                title={currentUser.fullName}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    (e.currentTarget as HTMLElement).click();
                  }
                }}
              >
                <Avatar size={28} className="velica-header-avatar">
                  {currentUser.fullName.split(' ').pop()?.[0] || 'U'}
                </Avatar>
                <div className="velica-header-user-meta">
                  <span className="velica-header-user-name">
                    {currentUser.fullName}
                  </span>
                  <span className="velica-header-user-role">
                    {t(`roles.${activeRole}`)}
                  </span>
                </div>
                <ChevronDown size={14} className="text-muted-color d-none d-md-inline" />
              </div>
            </Dropdown>
          </div>
        </Header>

        {/* Content canvas - Responsive padding */}
        <Content className="velica-layout-content">
          {isMaintenanceMode && activeRole !== ROLE.ADMIN ? (
            <div className="d-flex items-center justify-center py-5" style={{ minHeight: '60vh' }}>
              <div className="p-5 bg-white border rounded-4 shadow-sm text-center" style={{ maxWidth: 520 }}>
                <div className="mb-3 d-inline-flex p-3 rounded-circle bg-rose-50 text-rose-600">
                  <Wrench size={32} />
                </div>
                <h3 className="font-bold text-dark mb-2">{t('maintenance.bannerTitle')}</h3>
                <p className="text-secondary-color text-sm mb-4">{t('maintenance.bannerDesc')}</p>
                <Button
                  type="primary"
                  onClick={() => navigate(ROUTE_PATHS.AUTH.LOGIN)}
                  className="velica-btn-primary"
                >
                  {t('maintenance.backToLogin')}
                </Button>
              </div>
            </div>
          ) : (
            <ErrorBoundary resetKey={location.pathname}>
              <Suspense
                fallback={
                  <div
                    className="d-flex items-center justify-center w-full p-5"
                    style={{ minHeight: '50vh' }}
                    role="status"
                    aria-live="polite"
                    aria-label={t('common.loading')}
                  >
                    <Spin size="large" />
                  </div>
                }
              >
                <Outlet />
              </Suspense>
            </ErrorBoundary>
          )}
        </Content>
      </Layout>

      {/* Global Spotlight Command Search Modal */}
      <GlobalSearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        activeRole={activeRole}
      />

      {/* Personal Notifications Drawer (UC09, UC10, UC-NTF-01) */}
      <NotificationCenterDrawer
        open={notifDrawerOpen}
        onClose={() => setNotifDrawerOpen(false)}
        onUnreadCountChange={setUnreadNotifCount}
      />
    </Layout>
  );
};
