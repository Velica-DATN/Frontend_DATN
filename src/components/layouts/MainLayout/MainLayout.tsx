import { demoService } from '../../../api/services/demoService';
import { SystemTooltip } from "../../velica/SystemTooltip";
import { LoadingState } from '../../velica/LoadingState';
import { LanguageSwitcher, useI18n } from '../../../i18n/I18n';
import React, { Suspense, useState, useEffect, useMemo, useCallback } from 'react';
import { ListViewStateContext } from '../../../router/useListViewState';
import { Outlet, useNavigate, useLocation, Link } from 'react-router-dom';
import {
  Layout,
  Menu,
  Avatar,
  Dropdown,
  Badge,
  Tag,
  Button,
  Modal,
  Drawer,
  message,
  Segmented,
  Popover,
  Alert,
  Grid,
} from 'antd';
import {
  LayoutDashboard,
  Bell,
  BookOpen,
  GraduationCap,
  FileCheck2,
  Users,
  FolderGit2,
  FileText,
  BarChart3,
  Settings,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Sparkles,
  RotateCcw,
  Menu as MenuIcon,
  Search,
  AlertTriangle,
  Clock,
} from 'lucide-react';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';
import { ROLE, UserRole, ROLE_LABELS } from '../../../constants/roleConstants';
import { userService } from '../../../api/services';
import { useAuth, useCurrentUser } from '../../../context/AuthContext';
import { GlobalSearchModal } from '../../velica/GlobalSearch/GlobalSearchModal';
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

export const getNavConfig = (activeRole: UserRole): NavItemConfig[] => {
  if (activeRole === ROLE.ADMIN) {
    return [
      {
        key: ROUTE_PATHS.ADMIN.DASHBOARD,
        title: 'Tổng quan hệ thống',
        icon: <LayoutDashboard size={18} />,
        defaultPath: ROUTE_PATHS.ADMIN.DASHBOARD,
      },
      {
        key: 'sub-admin-users',
        title: 'Người dùng',
        icon: <Users size={18} />,
        defaultPath: ROUTE_PATHS.ADMIN.USERS,
        children: [
          { key: ROUTE_PATHS.ADMIN.USERS, label: 'Quản lý người dùng', to: ROUTE_PATHS.ADMIN.USERS },
        ],
      },
      {
        key: 'sub-admin-ops',
        title: 'Vận hành hệ thống',
        icon: <Settings size={18} />,
        defaultPath: ROUTE_PATHS.ADMIN.AUDIT_LOGS,
        children: [
          { key: ROUTE_PATHS.ADMIN.AUDIT_LOGS, label: 'Nhật ký & Thanh tra điểm', to: ROUTE_PATHS.ADMIN.AUDIT_LOGS },
        ],
      },
    ];
  }

  if (activeRole === ROLE.TEACHER) {
    return [
      {
        key: 'sub-teacher-academics',
        title: 'Giảng dạy & Lớp học',
        icon: <GraduationCap size={18} />,
        defaultPath: ROUTE_PATHS.TEACHER.CLASSES,
        children: [
          { key: ROUTE_PATHS.TEACHER.CLASSES, label: 'Quản lý lớp học', to: ROUTE_PATHS.TEACHER.CLASSES },
          { key: ROUTE_PATHS.TEACHER.SYLLABUS, label: 'Đề cương học phần', to: ROUTE_PATHS.TEACHER.SYLLABUS },
          { key: ROUTE_PATHS.TEACHER.LESSONS, label: 'Chủ đề bài giảng', to: ROUTE_PATHS.TEACHER.LESSONS },
        ],
      },
      {
        key: 'sub-teacher-bank',
        title: 'Ngân hàng Khảo thí',
        icon: <ClipboardList size={18} />,
        defaultPath: ROUTE_PATHS.TEACHER.QUESTION_BANK,
        children: [
          { key: ROUTE_PATHS.TEACHER.QUESTION_BANK, label: 'Ngân hàng câu hỏi', to: ROUTE_PATHS.TEACHER.QUESTION_BANK },
          { key: ROUTE_PATHS.TEACHER.QUESTION_LEVELS, label: 'Mức độ Bloom', to: ROUTE_PATHS.TEACHER.QUESTION_LEVELS },
          { key: ROUTE_PATHS.TEACHER.RUBRICS, label: 'Rubric', to: ROUTE_PATHS.TEACHER.RUBRICS },
        ],
      },
      {
        key: 'sub-teacher-exams',
        title: 'Kỳ thi & Chấm bài',
        icon: <FileCheck2 size={18} />,
        defaultPath: ROUTE_PATHS.TEACHER.ASSESSMENTS,
        children: [
          { key: ROUTE_PATHS.TEACHER.ASSESSMENTS, label: 'Đề thi & Đánh giá', to: ROUTE_PATHS.TEACHER.ASSESSMENTS },
          { key: ROUTE_PATHS.TEACHER.GRADING_QUEUE, label: 'Hàng chờ chấm', to: ROUTE_PATHS.TEACHER.GRADING_QUEUE },
          { key: ROUTE_PATHS.TEACHER.GRADE_APPEALS, label: 'Phúc khảo', to: ROUTE_PATHS.TEACHER.GRADE_APPEALS },
        ],
      },
    ];
  }

  // Student
  return [
    {
      key: ROUTE_PATHS.STUDENT.CLASSES,
      title: 'Lớp học phần của tôi',
      icon: <GraduationCap size={18} />,
      defaultPath: ROUTE_PATHS.STUDENT.CLASSES,
    },
    {
      key: ROUTE_PATHS.STUDENT.ASSESSMENTS,
      title: 'Bài thi & Kiểm tra',
      icon: <FileCheck2 size={18} />,
      defaultPath: ROUTE_PATHS.STUDENT.ASSESSMENTS,
    },
    {
      key: ROUTE_PATHS.STUDENT.GRADE_REVIEWS,
      title: 'Đơn phúc khảo điểm',
      icon: <FileText size={18} />,
      defaultPath: ROUTE_PATHS.STUDENT.GRADE_REVIEWS,
    },
  ];
};



export const MainLayout: React.FC = () => {
  const { t: translateUI, locale: uiLocale } = useI18n();
  const navigate = useNavigate();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const toggleSidebarCollapse = () => setCollapsed((value) => !value);

  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const { logout } = useAuth();
  const currentUser = useCurrentUser();
  const activeRole = currentUser.role;
  const [notificationsOpen, setNotificationsOpen] = useState(
    () => new URLSearchParams(location.search).get('showNotifications') === '1',
  );
  const [notifications, setNotifications] = useState<Awaited<ReturnType<typeof userService.getMyNotifications>>>([]);
  const [notificationError, setNotificationError] = useState('');
  const [notificationLoading, setNotificationLoading] = useState(true);
  const [notificationFilter, setNotificationFilter] = useState<'all' | 'unread'>('all');
  const [marking, setMarking] = useState(false);
  const notificationDesktop = Grid.useBreakpoint().md;
  const loadNotifications = useCallback(async () => {
    setNotificationLoading(true);
    setNotificationError('');
    try { setNotifications(await userService.getMyNotifications()); }
    catch { setNotificationError('Không thể tải thông báo.'); }
    finally { setNotificationLoading(false); }
  }, []);

  const changeNotificationsOpen = (open: boolean) => {
    setNotificationsOpen(open);
    if (open) void loadNotifications();
  };

  const readNotifications = async (entry?: (typeof notifications)[number]) => {
    setMarking(true);
    setNotificationError('');
    try {
      if (!entry?.read) {
        await userService.markNotificationsRead(entry?.id);
        setNotifications((items) => items.map((item) => !entry || item.id === entry.id ? { ...item, read: true } : item));
      }
      if (entry?.assessmentId && activeRole === ROLE.STUDENT) {
        setNotificationsOpen(false);
        navigate(ROUTE_PATHS.STUDENT.ASSESSMENT_REVIEW.replace(':id', encodeURIComponent(entry.assessmentId)));
      }
    } catch {
      setNotificationError('Không thể đánh dấu đã đọc. Vui lòng thử lại.');
    } finally {
      setMarking(false);
    }
  };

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

  const listViewState = useMemo(() => new Map<string, unknown>(), [currentUser.id, activeRole]);
  useEffect(() => { void loadNotifications(); }, [loadNotifications, currentUser.id]);

  // Close mobile drawer on route change
  useEffect(() => {
    setMobileDrawerOpen(false);
  }, [location.pathname]);

  // Route Authorization & Anti-Privilege Escalation Guard
  useEffect(() => {
    const p = location.pathname;
    const role = activeRole;

    // Prevent privilege escalation across route prefixes
    if (p.startsWith('/admin') && role !== ROLE.ADMIN) {
      message.error(translateUI("Bạn không có quyền truy cập vào phân hệ Quản trị viên!"));
      navigate(role === ROLE.TEACHER ? ROUTE_PATHS.TEACHER.CLASSES : ROUTE_PATHS.STUDENT.CLASSES, { replace: true });
    } else if (p.startsWith('/teacher') && role === ROLE.STUDENT) {
      message.error(translateUI("Sinh viên không có quyền truy cập vào phân hệ Quản lý Giảng viên!"));
      navigate(ROUTE_PATHS.STUDENT.CLASSES, { replace: true });
    }
  }, [location.pathname, activeRole, navigate]);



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
    if (p.startsWith('/teacher/question-bank')) return [ROUTE_PATHS.TEACHER.QUESTION_BANK];
    if (p.startsWith('/teacher/question-levels')) return [ROUTE_PATHS.TEACHER.QUESTION_LEVELS];
    if (p.startsWith('/teacher/rubrics')) return [ROUTE_PATHS.TEACHER.RUBRICS];
    if (p.includes('/grading') || p.includes('/submissions/')) return [ROUTE_PATHS.TEACHER.GRADING_QUEUE];
    if (p.includes('/appeals')) return [ROUTE_PATHS.TEACHER.GRADE_APPEALS];
    if (p.startsWith('/teacher/assessments')) return [ROUTE_PATHS.TEACHER.ASSESSMENTS];
    if (p.startsWith('/student/classes')) return [ROUTE_PATHS.STUDENT.CLASSES];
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

  const navConfig = useMemo(() => getNavConfig(activeRole), [activeRole]);

  const menuItems = useMemo(() => {
    return navConfig.map((group) => {
      if (group.children && group.children.length > 0) {
        return {
          key: group.key,
          label: (
            <span className="text-truncate d-block font-semibold">
              {translateUI(group.title)}
            </span>
          ),
          children: group.children.map((sub) => ({
            key: sub.key,
            label: (
              <Link to={sub.to} className="text-truncate d-block">
                {translateUI(sub.label)}
              </Link>
            ),
          })),
        };
      }
      return {
        key: group.key,
        label: (
          <Link to={group.defaultPath} className="text-truncate d-block font-medium">
            {translateUI(group.title)}
          </Link>
        ),
      };
    });
  }, [navConfig, translateUI]);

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
          label: <Link to={ROUTE_PATHS.PROFILE.PERSONAL_INFO}>{translateUI("Thông tin cá nhân")}</Link>,
        },
        {
          key: 'security',
          label: <Link to={ROUTE_PATHS.PROFILE.SECURITY}>{translateUI("Bảo mật & Mật khẩu")}</Link>,
        },
        ...(demoService.enabled ? [{ key: 'demo', label: <Link to={ROUTE_PATHS.DEMO}>Demo use case</Link> }] : []),
        { type: 'divider' as const },
        {
          key: 'logout',
          label: <span className="text-danger-color">{translateUI("Đăng xuất")}</span>,
          onClick: () => {
            void logout().then(() => navigate(ROUTE_PATHS.AUTH.LOGIN));
          },
        },
      ],
    }),
    [currentUser.fullName, currentUser.email, logout, navigate, translateUI]
  );

  const sidebarContent = (
    <div className="velica-sider-inner">
      {/* Brand & Logo Header */}
      <div
        role="button"
        tabIndex={0}
        aria-label={translateUI("Về trang chủ Velica")}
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
          onClick={({ key }) => {
            if (key && !key.startsWith('sub-')) {
              navigate(key);
              setMobileDrawerOpen(false);
            }
          }}
          items={menuItems}
          className="velica-sidebar-menu"
        />
      </div>
    </div>
  );



  const sortedNotifications = useMemo(
    () => [...notifications].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)),
    [notifications],
  );
  const unread = sortedNotifications.filter((entry) => !entry.read).length;
  const visibleNotifications = notificationFilter === 'unread'
    ? sortedNotifications.filter((entry) => !entry.read)
    : sortedNotifications;
  const notificationButton = <Button type="text" aria-label={translateUI("Thông báo") + (unread ? ', chưa đọc ' + unread : '')}
    aria-expanded={notificationsOpen} onClick={notificationDesktop ? undefined : () => changeNotificationsOpen(true)}
    icon={<Badge count={unread} size="small"><Bell size={18} /></Badge>} />;
  const notificationList = <div className="velica-notification-list">
    <div className="d-flex items-center justify-between gap-2 mb-2 flex-wrap">
      <Segmented size="small" value={notificationFilter}
        onChange={(value) => setNotificationFilter(value as 'all' | 'unread')}
        options={[
          { label: translateUI('Tất cả'), value: 'all' },
          { label: unread ? `${translateUI('Chưa đọc')} (${unread})` : translateUI('Chưa đọc'), value: 'unread' },
        ]} />
      {unread > 0 && <Button size="small" disabled={marking || notificationLoading}
        onClick={() => void readNotifications()}>{translateUI("Đánh dấu tất cả đã đọc")}</Button>}
    </div>
    {notificationError && <Alert type="error" message={translateUI(notificationError)}
      action={<Button size="small" onClick={() => void loadNotifications()}>{translateUI("Tải lại")}</Button>} />}
    {notificationLoading && !sortedNotifications.length ? <LoadingState label={translateUI("Đang tải thông báo")} variant="inline" /> :
      !notificationError && !visibleNotifications.length && <p className="mb-0">{notificationFilter === 'unread' ? translateUI("Không có thông báo chưa đọc.") : translateUI("Chưa có thông báo.")}</p>}
    {visibleNotifications.length > 0 && <ul className="velica-notification-items">
      {visibleNotifications.map((entry) => <li key={entry.id}>
        <div className="d-flex items-start justify-between gap-2">
          {(!entry.read || (entry.assessmentId && activeRole === ROLE.STUDENT))
            ? <Button className="velica-notification-title" type="link" disabled={marking}
              onClick={() => void readNotifications(entry)}>{entry.read ? entry.title : <strong>{entry.title}</strong>}</Button>
            : <div className="velica-notification-heading">{entry.title}</div>}
          {!entry.read && <Tag color="processing" className="m-0">{translateUI("Mới")}</Tag>}
        </div>
        <div className="velica-notification-body">{entry.message}</div>
        <div className="velica-notification-time">
          <Clock size={11} aria-hidden />
          <span>{new Date(entry.createdAt).toLocaleString(uiLocale, { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' })}</span>
        </div>
      </li>)}
    </ul>}
  </div>;

  return (
    <Layout hasSider className="velica-layout-root">
      {/* Desktop Sider */}
      <Sider
        collapsible
        collapsed={collapsed}
        onCollapse={setCollapsed}
        trigger={null}
        width={220}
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
                              {translateUI(group.title)}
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
                                    <span>{translateUI(sub.label)}</span>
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
                          aria-label={translateUI(group.title)}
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
                    <SystemTooltip key={group.key} placement="right" title={translateUI(group.title)}>
                      <div
                        role="button"
                        tabIndex={0}
                        aria-label={translateUI(group.title)}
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
                    </SystemTooltip>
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
                items={menuItems}
                className="velica-sidebar-menu"
              />
            )}
          </div>

          {/* Footer Toggle Button */}
          <div className={collapsed ? "velica-sider-footer-collapsed" : "velica-sider-footer"}>
            <SystemTooltip title={collapsed ? translateUI("Mở rộng menu") : translateUI("Thu gọn menu")}><Button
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
            >
              {!collapsed && translateUI("Thu gọn menu")}
            </Button></SystemTooltip>
          </div>
        </div>
      </Sider>

      {/* Mobile Drawer Navigation (Visible on mobile/tablet < 992px) */}
      <Drawer
        placement="left"
        closable={false}
        onClose={() => setMobileDrawerOpen(false)}
        open={mobileDrawerOpen}
        width={240}
        styles={{ body: { padding: 0 } }}
      >
        {sidebarContent}
      </Drawer>

      {/* Main App Layout */}
      <Layout className="velica-layout-main">
        {/* Top Header - Modern SaaS Navbar */}
        <Header className="velica-top-header">
          {/* Left: Mobile navigation */}
          <div className="velica-header-start">
            <Button
              type="text"
              className="d-lg-none velica-header-toggle-btn"
              aria-label={translateUI("Mở điều hướng")}
              icon={<MenuIcon size={20} className="text-brand-color" />}
              onClick={() => setMobileDrawerOpen(true)}
            />
          </div>



          <div className="velica-header-end">
            <LanguageSwitcher />
            <Button type="text" aria-label={translateUI("Tìm kiếm toàn hệ thống")} icon={<Search size={18} />}
              onClick={() => setSearchOpen(true)} />
            {notificationDesktop ? <Popover title={translateUI("Thông báo")} content={notificationList}
              trigger="click" placement="bottomRight" open={notificationsOpen} onOpenChange={changeNotificationsOpen}>
              {notificationButton}
            </Popover> : <>
              {notificationButton}
              <Drawer title={translateUI("Thông báo")} open={notificationsOpen} onClose={() => changeNotificationsOpen(false)}
                width="min(420px, 100vw)">{notificationList}</Drawer>
            </>}
            {/* Profile Dropdown */}
            <SystemTooltip title={currentUser.fullName}><span className="velica-action-trigger">
              <Dropdown menu={userMenu} placement="bottomRight" trigger={['click']}>
              <div
                role="button"
                tabIndex={0}
                aria-label={translateUI("Tài khoản: {name}", { name: currentUser.fullName })}
                className="velica-header-user-btn"
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    (e.currentTarget as HTMLElement).click();
                  }
                }}
              >
                <Avatar className="velica-header-avatar">
                  {currentUser.fullName.split(' ').pop()?.[0] || 'U'}
                </Avatar>
                <span className="velica-header-user-name">
                  {currentUser.fullName}
                </span>
              </div>
              </Dropdown>
            </span></SystemTooltip>
          </div>
        </Header>

        {/* Content canvas - Responsive padding */}
        <Content className="velica-layout-content">
          <ErrorBoundary>
            <ListViewStateContext.Provider value={listViewState}>
              <Suspense fallback={<LoadingState variant="page" label={translateUI("Đang tải trang")} />}>
                <Outlet />
              </Suspense>
            </ListViewStateContext.Provider>
          </ErrorBoundary>
        </Content>
      </Layout>

      {/* Global Spotlight Command Search Modal */}
      <GlobalSearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        activeRole={activeRole}
      />
    </Layout>
  );
};
