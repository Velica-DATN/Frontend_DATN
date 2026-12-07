import React, { useState, useEffect } from 'react';
import {
  Button,
  Space,
  Typography,
  Form,
  Input,
  Select,
  Tag,
  Popconfirm,
  Modal,
  Drawer,
  Tooltip,
  Radio,
  Alert,
} from 'antd';
import { ActionTable as Table } from '@/components/velica/ActionTable/ActionTable';
import {
  Plus,
  Edit,
  Trash2,
  Lock,
  Unlock,
  KeyRound,
  CheckCircle2,
  Clock,
  UserCheck,
  UserPlus,
  GraduationCap,
  UploadCloud,
  Archive,
  RotateCcw,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { mockService } from '../../../api/mocks/mockService';
import { notifySuccess, notifyError } from '../../../utils/notify';
import { User, AccountStatus } from '../../../interfaces/velica.interfaces';
import { ROLE, UserRole } from '../../../constants/roleConstants';
import {
  ROLE_CATALOG,
  ACCOUNT_APPROVAL_STATUS_CATALOG,
  ACADEMIC_TITLES_CATALOG,
  SYSTEM_REJECTION_REASON_PRESETS,
  SYSTEM_SUSPEND_REASON_PRESETS,
} from '../../../constants/catalogConstants';
import { FilterBar } from '../../../components/velica/FilterBar/FilterBar';
import { PageBackBar } from '../../../components/velica/PageBackBar/PageBackBar';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';
import { ImportTeachersDrawer } from './ImportTeachersDrawer';

const { Title, Text, Paragraph } = Typography;
const { TextArea } = Input;

export const UserManagement: React.FC = () => {
  const { t } = useTranslation();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<string | undefined>(undefined);
  const [statusFilter, setStatusFilter] = useState<'ALL' | AccountStatus>('ALL');
  const [archiveFilter, setArchiveFilter] = useState<'ACTIVE' | 'ARCHIVED'>('ACTIVE');
  const [importTeachersOpen, setImportTeachersOpen] = useState(false);

  // Permanent delete modal (UC101)
  const [permDeleteUser, setPermDeleteUser] = useState<User | null>(null);
  const [permDeleteReason, setPermDeleteReason] = useState('');

  // Drawer for standard User Create/Edit
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [form] = Form.useForm();

  // Modal for Teacher Creation (Admin exclusively creates Teachers)
  const [isTeacherModalOpen, setIsTeacherModalOpen] = useState(false);
  const [teacherForm] = Form.useForm();
  const [teacherSubmitting, setTeacherSubmitting] = useState(false);

  // Modal for Rejecting Student Account
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [userToReject, setUserToReject] = useState<User | null>(null);
  const [rejectionReasonText, setRejectionReasonText] = useState('');
  const [rejecting, setRejecting] = useState(false);

  // Modal for Suspending Account
  const [suspendModalOpen, setSuspendModalOpen] = useState(false);
  const [userToSuspend, setUserToSuspend] = useState<User | null>(null);
  const [suspendReasonText, setSuspendReasonText] = useState('');
  const [suspending, setSuspending] = useState(false);

  // Modal to View Status Reason (Rejection / Suspension)
  const [viewReasonModalOpen, setViewReasonModalOpen] = useState(false);
  const [selectedUserForReason, setSelectedUserForReason] = useState<User | null>(null);

  const loadData = async () => {
    setLoading(true);
    const data = await mockService.getUsers();
    setUsers(data);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  // Count for pending banner
  const pendingCount = users.filter((u) => u.approvalStatus === 'PENDING').length;

  // Standard Create
  const handleOpenCreate = () => {
    setEditingUser(null);
    form.resetFields();
    form.setFieldsValue({ role: ROLE.STUDENT, isActive: true, approvalStatus: 'APPROVED' });
    setIsDrawerOpen(true);
  };

  // Open dedicated Teacher creation
  const handleOpenCreateTeacher = () => {
    teacherForm.resetFields();
    teacherForm.setFieldsValue({
      department: t('pages.users.defaultDept'),
      academicTitle: t('pages.users.defaultAcademicTitle'),
    });
    setIsTeacherModalOpen(true);
  };

  const handleCreateTeacherSubmit = async () => {
    try {
      const values = await teacherForm.validateFields();
      const trimmedEmail = values.email?.trim().toLowerCase();

      if (mockService.checkEmailExists(trimmedEmail)) {
        notifyError(t('pages.users.emailExistsErr', { email: trimmedEmail }));
        return;
      }

      setTeacherSubmitting(true);
      await mockService.createTeacher({
        fullName: values.fullName.trim(),
        email: trimmedEmail,
        department: values.department?.trim(),
        academicTitle: values.academicTitle,
        phoneNumber: values.phoneNumber?.trim(),
      });
      setTeacherSubmitting(false);
      setIsTeacherModalOpen(false);
      notifySuccess(t('pages.users.createTeacherSuccess', { name: values.fullName }));
      loadData();
    } catch (err: any) {
      setTeacherSubmitting(false);
      if (err && typeof err === 'object' && 'errorFields' in err && Array.isArray(err.errorFields) && err.errorFields.length > 0) {
        const firstErr = err.errorFields[0];
        try {
          teacherForm.scrollToField(firstErr.name, { behavior: 'smooth', block: 'center', focus: true });
        } catch {
          // ignore
        }
        return;
      }
      notifyError(err, t('pages.users.createTeacherErr'));
    }
  };

  const handleOpenEdit = (user: User) => {
    setEditingUser(user);
    form.setFieldsValue({
      username: user.username,
      fullName: user.fullName,
      email: user.email,
      role: user.role,
      department: user.department,
      phoneNumber: user.phoneNumber,
      isActive: user.isActive,
      approvalStatus: user.approvalStatus || 'APPROVED',
      rejectionReason: user.rejectionReason,
    });
    setIsDrawerOpen(true);
  };

  const handleFormSubmit = async () => {
    try {
      const values = await form.validateFields();

      const trimmedName = values.fullName?.trim();
      if (!trimmedName) {
        notifyError(t('pages.users.nameRequiredErr'));
        return;
      }

      const trimmedUsername = values.username?.trim();
      if (!trimmedUsername || !/^[a-zA-Z0-9_.-]{3,30}$/.test(trimmedUsername)) {
        notifyError(t('pages.users.usernamePatternErr'));
        return;
      }

      const trimmedEmail = values.email?.trim().toLowerCase();

      // Check email uniqueness
      if (mockService.checkEmailExists(trimmedEmail, editingUser?.id)) {
        notifyError(t('pages.users.emailExistsErr', { email: trimmedEmail }));
        return;
      }

      // Check username uniqueness
      const duplicateUsername = users.find(
        (u) => u.username.toLowerCase() === trimmedUsername.toLowerCase() && u.id !== editingUser?.id
      );
      if (duplicateUsername) {
        notifyError(t('pages.users.usernameExistsErr', { username: trimmedUsername }));
        return;
      }

      if (values.phoneNumber && values.phoneNumber.trim()) {
        const phone = values.phoneNumber.trim();
        if (!/^(0|84)(3|5|7|8|9)[0-9]{8}$/.test(phone)) {
          notifyError(t('pages.users.phonePatternErr'));
          return;
        }
      }

      const payload = {
        ...values,
        fullName: trimmedName,
        username: trimmedUsername,
        email: trimmedEmail,
        department: values.department?.trim(),
        phoneNumber: values.phoneNumber?.trim(),
        approvalStatus: values.approvalStatus || 'APPROVED',
      };

      if (editingUser) {
        await mockService.updateUser(editingUser.id, payload);
        notifySuccess(t('pages.users.updateSuccess'));
      } else {
        await mockService.createUser({
          ...payload,
          isActive: true,
          approvalStatus: 'APPROVED',
          isEmailVerified: true,
        });
        notifySuccess(t('pages.users.createSuccess'));
      }
      setIsDrawerOpen(false);
      loadData();
    } catch (err: any) {
      if (err && typeof err === 'object' && 'errorFields' in err && Array.isArray(err.errorFields) && err.errorFields.length > 0) {
        const firstErr = err.errorFields[0];
        try {
          form.scrollToField(firstErr.name, { behavior: 'smooth', block: 'center', focus: true });
        } catch {
          // ignore
        }
        return;
      }
      notifyError(err, t('pages.users.saveErr'));
    }
  };

  // Quick Approve PENDING User
  const handleApprove = async (user: User) => {
    try {
      await mockService.approveUser(user.id);
      notifySuccess(t('pages.users.approveSuccess', { name: user.fullName }));
      loadData();
    } catch (err) {
      notifyError(err, t('pages.users.approveErr'));
    }
  };

  // Open Reject Modal
  const handleOpenRejectModal = (user: User) => {
    setUserToReject(user);
    setRejectionReasonText('');
    setRejectModalOpen(true);
  };

  const handleConfirmReject = async () => {
    if (!userToReject) return;
    if (!rejectionReasonText.trim()) {
      notifyError(t('pages.users.rejectReasonRequiredErr'));
      return;
    }

    setRejecting(true);
    try {
      await mockService.rejectUser(userToReject.id, rejectionReasonText.trim());
      setRejectModalOpen(false);
      notifySuccess(t('pages.users.rejectSuccess', { name: userToReject.fullName }));
      loadData();
    } catch (err) {
      notifyError(err, t('pages.users.rejectErr'));
    } finally {
      setRejecting(false);
    }
  };

  // Open Suspend Modal
  const handleOpenSuspendModal = (user: User) => {
    setUserToSuspend(user);
    setSuspendReasonText('');
    setSuspendModalOpen(true);
  };

  const handleConfirmSuspend = async () => {
    if (!userToSuspend) return;
    if (!suspendReasonText.trim()) {
      notifyError(t('pages.users.suspendReasonRequiredErr'));
      return;
    }

    setSuspending(true);
    try {
      await mockService.suspendUser(userToSuspend.id, suspendReasonText.trim());
      setSuspendModalOpen(false);
      notifySuccess(t('pages.users.suspendSuccess', { name: userToSuspend.fullName }));
      loadData();
    } catch (err) {
      notifyError(err, t('pages.users.suspendErr'));
    } finally {
      setSuspending(false);
    }
  };

  // View Reason
  const handleViewReason = (user: User) => {
    setSelectedUserForReason(user);
    setViewReasonModalOpen(true);
  };

  // Reset User Password
  const handleResetPassword = (user: User) => {
    Modal.confirm({
      title: t('pages.users.resetPwdTitle', { name: user.fullName }),
      content: t('pages.users.resetPwdContent'),
      okText: t('pages.users.resetPwdOk'),
      cancelText: t('common.cancel'),
      onOk: () => {
        notifySuccess(t('pages.users.resetPwdSuccess', { name: user.fullName }));
      },
    });
  };

  // UC100: Archive / Restore User
  const handleArchiveToggle = async (user: User, isArchived: boolean) => {
    try {
      await mockService.archiveUser(user.id, isArchived);
      notifySuccess(t('common.success'));
      loadData();
    } catch (err) {
      notifyError(err, t('common.error'));
    }
  };

  // UC101: Permanent Delete User (strict rules)
  const handleConfirmPermanentDelete = async () => {
    if (!permDeleteUser) return;
    if (!permDeleteReason.trim()) {
      notifyError(t('common.reason'));
      return;
    }
    try {
      await mockService.permanentlyDeleteUser(permDeleteUser.id, permDeleteReason.trim());
      notifySuccess(t('common.success'));
      setPermDeleteUser(null);
      setPermDeleteReason('');
      loadData();
    } catch (err: any) {
      notifyError(err);
    }
  };

  const filteredUsers = users.filter((u) => {
    const matchesArchive = archiveFilter === 'ARCHIVED' ? Boolean(u.isArchived) : !u.isArchived;
    if (!matchesArchive) return false;

    const matchesSearch =
      u.fullName.toLowerCase().includes(search.toLowerCase()) ||
      u.email.toLowerCase().includes(search.toLowerCase()) ||
      u.username.toLowerCase().includes(search.toLowerCase());

    const matchesRole = roleFilter ? u.role === roleFilter : true;

    const userStatus: AccountStatus = u.approvalStatus || 'APPROVED';
    const matchesStatus = statusFilter === 'ALL' ? true : userStatus === statusFilter;

    return matchesSearch && matchesRole && matchesStatus;
  });

  const columns = [
    {
      title: t('common.stt'),
      key: 'stt',
      width: 55,
      align: 'center' as const,
      render: (_: unknown, __: unknown, idx: number) => (
        <span className="font-semibold text-xs text-secondary-color">{idx + 1}</span>
      ),
    },
    {
      title: t('pages.users.colFullName'),
      dataIndex: 'fullName',
      key: 'fullName',
      ellipsis: true,
      render: (name: string, record: User) => (
        <div className="overflow-hidden">
          <div className="d-flex items-center gap-1.5">
            <Text strong className="velica-cell-title text-truncate" title={name}>
              {name}
            </Text>
            {record.academicTitle && (
              <span className="text-2xs px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-medium">
                {record.academicTitle}
              </span>
            )}
          </div>
          <div className="text-xs text-slate-500 text-truncate">
            <span>@{record.username}</span>
          </div>
        </div>
      ),
    },
    {
      title: t('pages.users.colEmail'),
      dataIndex: 'email',
      key: 'email',
      width: 210,
      ellipsis: true,
      render: (email: string, record: User) => (
        <div>
          <span className="velica-cell-desc text-truncate d-block font-mono text-xs" title={email}>
            {email}
          </span>
          <span className="text-2xs text-brand-color">
            {record.isEmailVerified ? t('pages.users.emailVerified') : t('pages.users.emailUnverified')}
          </span>
        </div>
      ),
    },
    {
      title: t('pages.users.colRole'),
      dataIndex: 'role',
      key: 'role',
      width: 140,
      render: (role: UserRole) => {
        const colors = {
          [ROLE.ADMIN]: 'volcano',
          [ROLE.TEACHER]: 'geekblue',
          [ROLE.STUDENT]: 'cyan',
        };
        return (
          <Tag color={colors[role]} className="velica-tag-pill font-medium">
            {t(`roles.${role}`)}
          </Tag>
        );
      },
    },
    {
      title: t('pages.users.colStatus'),
      key: 'approvalStatus',
      width: 170,
      render: (_: unknown, record: User) => {
        const status = record.approvalStatus || 'APPROVED';
        if (status === 'PENDING') {
          return (
            <Tag color="gold" className="velica-tag-pill">
              {t('pages.users.statusPending')}
            </Tag>
          );
        }
        if (status === 'REJECTED') {
          return (
            <Tooltip title={t('pages.users.clickViewRejectTip')}>
              <Tag
                color="error"
                className="velica-tag-pill cursor-pointer"
                onClick={() => handleViewReason(record)}
              >
                {t('pages.users.statusRejected')}
              </Tag>
            </Tooltip>
          );
        }
        if (status === 'SUSPENDED') {
          return (
            <Tooltip title={t('pages.users.clickViewSuspendTip')}>
              <Tag
                color="purple"
                className="velica-tag-pill cursor-pointer"
                onClick={() => handleViewReason(record)}
              >
                {t('pages.users.statusSuspended')}
              </Tag>
            </Tooltip>
          );
        }
        return (
          <Tag color="success" className="velica-tag-pill">
            {t('pages.users.statusApproved')}
          </Tag>
        );
      },
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 190,
      fixed: 'right' as const,
      align: 'center' as const,
      render: (_: unknown, record: User) => {
        if (record.isArchived) {
          return (
            <Space size={4}>
              <Tooltip title={t('admin.restoreUser')}>
                <Button
                  type="text"
                  className="btn-action-icon text-success-color"
                  icon={<RotateCcw size={15} />}
                  onClick={() => handleArchiveToggle(record, false)}
                />
              </Tooltip>
              <Tooltip title={t('admin.permanentDeleteUser')}>
                <Button
                  type="text"
                  danger
                  className="btn-action-icon"
                  icon={<Trash2 size={15} />}
                  onClick={() => {
                    setPermDeleteUser(record);
                    setPermDeleteReason('');
                  }}
                />
              </Tooltip>
            </Space>
          );
        }

        const status = record.approvalStatus || 'APPROVED';

        // PENDING accounts: Prioritize Approve / Reject
        if (status === 'PENDING') {
          return (
            <Space size={4}>
              <Tooltip title={t('pages.users.approveTip')}>
                <Button
                  type="primary"
                  size="small"
                  className="velica-btn-publish text-xs px-2"
                  onClick={() => handleApprove(record)}
                >
                  {t('pages.users.approveBtn')}
                </Button>
              </Tooltip>
              <Tooltip title={t('pages.users.rejectTip')}>
                <Button
                  danger
                  size="small"
                  className="font-medium text-xs px-2"
                  onClick={() => handleOpenRejectModal(record)}
                >
                  {t('pages.users.rejectBtn')}
                </Button>
              </Tooltip>
            </Space>
          );
        }

        // REJECTED or SUSPENDED accounts: Allow re-approve & edit (archive in context menu)
        if (status === 'REJECTED' || status === 'SUSPENDED') {
          return (
            <Space size={4}>
              <Button
                size="small"
                type="primary"
                ghost
                onClick={() => handleApprove(record)}
              >
                {t('pages.users.approveBtn')}
              </Button>
              <Button
                size="small"
                onClick={() => handleOpenEdit(record)}
              >
                {t('common.edit')}
              </Button>
            </Space>
          );
        }

        // APPROVED accounts: Edit inline; Reset/Suspend/Archive in right-click context menu
        return (
          <Button
            size="small"
            onClick={() => handleOpenEdit(record)}
          >
            {t('common.edit')}
          </Button>
        );
      },
    },
  ];

  return (
    <div className="animate-fade-in">
      <PageBackBar
        fallbackTo={ROUTE_PATHS.ADMIN.DASHBOARD}
        extra={
          <Space size={8} wrap>
            <Button
              icon={<UploadCloud size={15} />}
              onClick={() => setImportTeachersOpen(true)}
              className="velica-btn-action"
            >
              {t('admin.importTeachersBtn')}
            </Button>
            <Button
              type="primary"
              icon={<GraduationCap size={16} />}
              onClick={handleOpenCreateTeacher}
              className="velica-btn-primary"
            >
              {t('pages.users.createTeacherBtn')}
            </Button>
            <Button
              icon={<Plus size={16} />}
              onClick={handleOpenCreate}
              className="velica-btn-action"
            >
              {t('pages.users.createOtherBtn')}
            </Button>
          </Space>
        }
      />

      <div className="velica-page-header">
        <div className="velica-page-header-start">
          <Title level={4} className="velica-page-title">
            {t('pages.users.title')}
          </Title>
        </div>
      </div>

      {/* Status Segmented Filter Bar */}
      <div className="velica-filter-toolbar mb-3">
        <div className="d-flex items-center justify-between flex-wrap gap-2 w-100">
          <div className="d-flex items-center gap-1.5 flex-wrap">
            <span className="text-xs font-semibold text-slate-500 me-2">{t('pages.users.approvalFilterLabel')}</span>
            <Radio.Group
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              buttonStyle="solid"
              size="middle"
            >
              <Radio.Button value="ALL">{t('pages.users.allWithCount')}</Radio.Button>
              <Radio.Button value="PENDING">{t('pages.users.pendingBadge')}</Radio.Button>
              <Radio.Button value="APPROVED">{t('pages.users.approvedWithCount')}</Radio.Button>
              <Radio.Button value="REJECTED">{t('pages.users.rejectedWithCount')}</Radio.Button>
              <Radio.Button value="SUSPENDED">{t('pages.users.suspendedWithCount')}</Radio.Button>
            </Radio.Group>
          </div>

          {pendingCount > 0 && statusFilter !== 'PENDING' && (
            <Button
              type="link"
              size="small"
              className="text-amber-700 font-semibold text-xs p-0"
              onClick={() => setStatusFilter('PENDING')}
            >
              {t('pages.users.pendingBanner', { count: pendingCount })}
            </Button>
          )}
        </div>
      </div>

      <FilterBar
        placeholder={t('pages.users.searchPlaceholder')}
        onSearchChange={setSearch}
        onClearFilters={() => {
          setRoleFilter(undefined);
          setStatusFilter('ALL');
        }}
        hasActiveFilters={Boolean(roleFilter || statusFilter !== 'ALL')}
      >
        <Select
          allowClear
          placeholder={t('common.filter')}
          className="w-180"
          value={roleFilter}
          onChange={setRoleFilter}
          options={ROLE_CATALOG.map((r) => ({ value: r.value, label: t(r.labelKey) }))}
        />
        <Radio.Group
          value={archiveFilter}
          onChange={(e) => setArchiveFilter(e.target.value)}
          size="middle"
        >
          <Radio.Button value="ACTIVE">{t('statuses.ACTIVE')}</Radio.Button>
          <Radio.Button value="ARCHIVED">{t('statuses.ARCHIVED')}</Radio.Button>
        </Radio.Group>
      </FilterBar>

      <div className="velica-table-container">
        <Table
          dataSource={filteredUsers}
          columns={columns}
          rowKey="id"
          loading={loading}
          onRowView={(record) => {
            if (record.approvalStatus === 'REJECTED' || record.approvalStatus === 'SUSPENDED') {
              handleViewReason(record);
            } else {
              handleOpenEdit(record);
            }
          }}
          rowContextMenu={(record) => {
            if (record.isArchived) {
              return [
                {
                  key: 'view',
                  label: t('common.viewDetails'),
                  onClick: () => handleOpenEdit(record),
                },
                {
                  key: 'restore',
                  label: t('admin.restoreUser'),
                  onClick: () => handleArchiveToggle(record, false),
                },
                {
                  key: 'permDelete',
                  label: t('admin.permanentDeleteUser'),
                  danger: true,
                  dividerBefore: true,
                  onClick: () => {
                    setPermDeleteUser(record);
                    setPermDeleteReason('');
                  },
                },
              ];
            }

            const status = record.approvalStatus || 'APPROVED';
            if (status === 'PENDING') {
              return [
                {
                  key: 'view',
                  label: t('common.viewDetails'),
                  onClick: () => handleOpenEdit(record),
                },
                {
                  key: 'approve',
                  label: t('pages.users.ctxApprove'),
                  onClick: () => handleApprove(record),
                },
                {
                  key: 'reject',
                  label: t('pages.users.ctxReject'),
                  danger: true,
                  dividerBefore: true,
                  onClick: () => handleOpenRejectModal(record),
                },
              ];
            }

            if (status === 'REJECTED' || status === 'SUSPENDED') {
              return [
                {
                  key: 'reason',
                  label: t('pages.users.ctxViewReason'),
                  onClick: () => handleViewReason(record),
                },
                {
                  key: 'edit',
                  label: t('common.edit'),
                  onClick: () => handleOpenEdit(record),
                },
                {
                  key: 'approve',
                  label: t('pages.users.ctxReapprove'),
                  onClick: () => handleApprove(record),
                },
                {
                  key: 'archive',
                  label: t('admin.archiveUser'),
                  danger: true,
                  dividerBefore: true,
                  onClick: () => {
                    Modal.confirm({
                      centered: true,
                      title: t('admin.archiveUser'),
                      onOk: () => handleArchiveToggle(record, true),
                      okText: t('common.confirm'),
                      cancelText: t('common.cancel'),
                    });
                  },
                },
              ];
            }

            return [
              {
                key: 'view',
                label: t('common.viewDetails'),
                onClick: () => handleOpenEdit(record),
              },
              {
                key: 'edit',
                label: t('common.edit'),
                onClick: () => handleOpenEdit(record),
              },
              {
                key: 'resetPwd',
                label: t('pages.users.ctxResetPwd'),
                onClick: () => handleResetPassword(record),
              },
              {
                key: 'suspend',
                label: t('pages.users.ctxSuspend'),
                onClick: () => handleOpenSuspendModal(record),
              },
              ...(record.role !== ROLE.ADMIN
                ? [
                    {
                      key: 'archive',
                      label: t('admin.archiveUser'),
                      danger: true,
                      dividerBefore: true,
                      onClick: () => {
                        Modal.confirm({
                          centered: true,
                          title: t('admin.archiveUser'),
                          onOk: () => handleArchiveToggle(record, true),
                          okText: t('common.confirm'),
                          cancelText: t('common.cancel'),
                        });
                      },
                    },
                  ]
                : []),
            ];
          }}
          pagination={{
            pageSize: 8,
            showSizeChanger: true,
            pageSizeOptions: ['8', '15', '25', '50'],
            showTotal: (total, range) => t('pages.users.showingFooter', { start: range[0], end: range[1], total }),
          }}
          scroll={{ x: 980 }}
        />
      </div>

      {/* Slide-Over Drawer: Admin creates Teacher Account */}
      <Drawer
        title={t('pages.users.teacherModalTitle')}
        open={isTeacherModalOpen}
        onClose={() => setIsTeacherModalOpen(false)}
        maskClosable={false}
        width={480}
        footer={
          <div className="d-flex justify-end gap-2">
            <Button onClick={() => setIsTeacherModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button
              type="primary"
              loading={teacherSubmitting}
              onClick={handleCreateTeacherSubmit}
              className="velica-btn-primary"
            >
              {t('pages.users.createActivateBtn')}
            </Button>
          </div>
        }
      >
        <Form form={teacherForm} layout="vertical">
          <Form.Item
            name="fullName"
            label={t('pages.users.teacherNameLabel')}
            rules={[{ required: true, message: t('pages.users.teacherNameReq') }]}
          >
            <Input placeholder={t('pages.users.teacherNamePlaceholder')} className="velica-form-input" />
          </Form.Item>

          <Form.Item
            name="email"
            label={t('pages.users.officialEmailLabel')}
            rules={[
              { required: true, message: t('pages.users.emailReq') },
              { type: 'email', message: t('pages.users.emailInvalid') },
            ]}
          >
            <Input placeholder={t('pages.users.emailPlaceholder')} className="velica-form-input" />
          </Form.Item>

          <div className="row g-2">
            <div className="col-sm-6">
              <Form.Item name="academicTitle" label={t('pages.users.academicTitleLabel')}>
                <Select
                  className="velica-form-input"
                  options={ACADEMIC_TITLES_CATALOG.map((item) => ({
                    value: item.value,
                    label: t(item.labelKey),
                  }))}
                />
              </Form.Item>
            </div>
            <div className="col-sm-6">
              <Form.Item name="phoneNumber" label={t('pages.users.phoneLabel')}>
                <Input placeholder={t('pages.users.phonePlaceholder')} className="velica-form-input" />
              </Form.Item>
            </div>
          </div>

          <Form.Item name="department" label={t('pages.users.deptFullLabel')}>
            <Input placeholder={t('pages.users.deptDetailPlaceholder')} className="velica-form-input" />
          </Form.Item>
        </Form>
      </Drawer>

      {/* Modal: Reject Student Account with Required Reason */}
      <Modal
        title={
          <span className="font-bold text-primary-color">{t('pages.users.rejectModalTitle')}</span>
        }
        open={rejectModalOpen}
        onCancel={() => setRejectModalOpen(false)}
        centered
        footer={[
          <Button key="cancel" onClick={() => setRejectModalOpen(false)}>
            {t('common.cancel')}
          </Button>,
          <Button
            key="submit"
            type="primary"
            danger
            loading={rejecting}
            onClick={handleConfirmReject}
          >
            {t('pages.users.confirmRejectBtn')}
          </Button>,
        ]}
        width={540}
      >
        {userToReject && (
          <div className="mb-3 p-3 bg-slate-50 rounded border border-slate-200 text-xs">
            <div>
              <strong>{t('pages.users.studentLabel')}</strong> {userToReject.fullName}
            </div>
            <div>
              <strong>Email:</strong> {userToReject.email}
            </div>
          </div>
        )}

        <Paragraph className="text-xs text-slate-600 mb-2">
          {t('pages.users.rejectPrompt')}
        </Paragraph>

        {/* Quick Reason Chips */}
        <div className="mb-2 d-flex flex-wrap gap-1">
          {SYSTEM_REJECTION_REASON_PRESETS.map((preset) => {
            const label = t(preset.labelKey);
            return (
              <button
                key={preset.value}
                type="button"
                className="text-2xs bg-slate-100 hover:bg-slate-200 text-slate-700 px-2 py-1 rounded transition-colors text-left"
                onClick={() => setRejectionReasonText(label)}
              >
                + {label}
              </button>
            );
          })}
        </div>

        <TextArea
          rows={4}
          value={rejectionReasonText}
          onChange={(e) => setRejectionReasonText(e.target.value)}
          placeholder={t('pages.users.rejectReasonPlaceholder')}
          className="velica-form-input"
        />
      </Modal>

      {/* Modal: Suspend Account with Reason */}
      <Modal
        title={
          <span className="font-bold text-primary-color">{t('pages.users.suspendModalTitle')}</span>
        }
        open={suspendModalOpen}
        onCancel={() => setSuspendModalOpen(false)}
        centered
        footer={[
          <Button key="cancel" onClick={() => setSuspendModalOpen(false)}>
            {t('common.cancel')}
          </Button>,
          <Button
            key="submit"
            type="primary"
            className="bg-amber-600 hover:bg-amber-700 text-white"
            loading={suspending}
            onClick={handleConfirmSuspend}
          >
            {t('pages.users.confirmSuspendBtn')}
          </Button>,
        ]}
        width={540}
      >
        {userToSuspend && (
          <div className="mb-3 p-3 bg-slate-50 rounded border border-slate-200 text-xs">
            <div>
              <strong>{t('pages.users.userLabel')}</strong> {userToSuspend.fullName} ({t(`roles.${userToSuspend.role}`)})
            </div>
            <div>
              <strong>Email:</strong> {userToSuspend.email}
            </div>
          </div>
        )}

        <Paragraph className="text-xs text-slate-600 mb-2">
          {t('pages.users.suspendPrompt')}
        </Paragraph>

        <div className="mb-2 d-flex flex-wrap gap-1">
          {SYSTEM_SUSPEND_REASON_PRESETS.map((preset) => {
            const label = t(preset.labelKey);
            return (
              <button
                key={preset.value}
                type="button"
                className="text-2xs bg-slate-100 hover:bg-slate-200 text-slate-700 px-2 py-1 rounded transition-colors text-left"
                onClick={() => setSuspendReasonText(label)}
              >
                + {label}
              </button>
            );
          })}
        </div>

        <TextArea
          rows={3}
          value={suspendReasonText}
          onChange={(e) => setSuspendReasonText(e.target.value)}
          placeholder={t('pages.users.lockReasonPlaceholder')}
          className="velica-form-input"
        />
      </Modal>

      {/* Modal: View Rejection / Suspension Reason */}
      <Modal
        title={
          <span className="font-bold text-primary-color">{t('pages.users.reasonModalTitle')}</span>
        }
        open={viewReasonModalOpen}
        onCancel={() => setViewReasonModalOpen(false)}
        centered
        footer={[
          <Button key="close" onClick={() => setViewReasonModalOpen(false)}>
            {t('common.close')}
          </Button>,
          selectedUserForReason && selectedUserForReason.approvalStatus !== 'APPROVED' && (
            <Button
              key="reapprove"
              type="primary"
              className="velica-btn-publish"
              onClick={async () => {
                if (selectedUserForReason) {
                  await handleApprove(selectedUserForReason);
                  setViewReasonModalOpen(false);
                }
              }}
            >
              {t('pages.users.reapproveActivateBtn')}
            </Button>
          ),
        ]}
        width={500}
      >
        {selectedUserForReason && (
          <div className="space-y-3">
            <div className="p-3 bg-slate-50 rounded border border-slate-200 text-xs">
              <div className="mb-1">
                <strong>{t('pages.users.fullNameSummaryLabel')}</strong> {selectedUserForReason.fullName}
              </div>
              <div className="mb-1">
                <strong>Email:</strong> {selectedUserForReason.email}
              </div>
              <div className="mb-1">
                <strong>{t('pages.users.roleSummaryLabel')}</strong> {t(`roles.${selectedUserForReason.role}`)}
              </div>
              <div>
                <strong>{t('pages.users.statusSummaryLabel')}</strong>{' '}
                <Tag
                  color={
                    selectedUserForReason.approvalStatus === 'REJECTED'
                      ? 'error'
                      : selectedUserForReason.approvalStatus === 'SUSPENDED'
                      ? 'purple'
                      : 'gold'
                  }
                >
                  {selectedUserForReason.approvalStatus}
                </Tag>
              </div>
            </div>

            <div className="p-3 bg-amber-50 rounded border border-amber-200">
              <div className="text-xs font-semibold text-amber-900 mb-1">
                {t('pages.users.reasonBoxTitle')}
              </div>
              <p className="text-xs text-amber-800 mb-0 font-medium leading-relaxed">
                {selectedUserForReason.rejectionReason || t('pages.users.noReasonProvided')}
              </p>
            </div>
          </div>
        )}
      </Modal>

      {/* Standard Create / Edit User Slide-Over Drawer */}
      <Drawer
        title={editingUser ? t('pages.users.editModalTitle') : t('pages.users.createModalTitle')}
        open={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        maskClosable={false}
        width={500}
        footer={
          <div className="d-flex justify-end gap-2">
            <Button onClick={() => setIsDrawerOpen(false)} className="velica-btn-action">
              {t('common.cancel')}
            </Button>
            <Button
              type="primary"
              onClick={handleFormSubmit}
              className="velica-btn-primary"
            >
              {editingUser ? t('common.save') : t('pages.users.createAccountBtn')}
            </Button>
          </div>
        }
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="fullName"
            label={t('pages.users.fullNameLabel')}
            rules={[{ required: true, message: t('pages.users.fullNameShortReq') }]}
          >
            <Input placeholder={t('pages.users.fullNamePlaceholder')} className="velica-form-input" />
          </Form.Item>

          <Form.Item
            name="username"
            label={t('pages.users.usernameLabel')}
            rules={[{ required: true, message: t('pages.users.usernameReq') }]}
          >
            <Input placeholder={t('pages.users.usernamePlaceholder')} className="velica-form-input" />
          </Form.Item>

          <Form.Item
            name="email"
            label={t('pages.users.schoolEmailLabel')}
            rules={[
              { required: true, message: t('pages.users.schoolEmailShortReq') },
              { type: 'email', message: t('pages.users.emailInvalid') },
            ]}
          >
            <Input placeholder={t('pages.users.emailPlaceholder')} className="velica-form-input" />
          </Form.Item>

          <Form.Item
            name="role"
            label={t('pages.users.roleLabel')}
            rules={[{ required: true }]}
          >
            <Select
              className="velica-form-input"
              disabled={Boolean(editingUser)}
              options={ROLE_CATALOG.map((r) => ({ value: r.value, label: t(r.labelKey) }))}
            />
          </Form.Item>

          <Form.Item
            name="approvalStatus"
            label={t('pages.users.approvalStatusLabel')}
          >
            <Select
              className="velica-form-input"
              options={ACCOUNT_APPROVAL_STATUS_CATALOG.map((item) => ({
                value: item.value,
                label: t(item.labelKey),
              }))}
            />
          </Form.Item>

          <Form.Item name="department" label={t('pages.users.deptLabel')}>
            <Input placeholder={t('pages.users.deptPlaceholder')} className="velica-form-input" />
          </Form.Item>

          <Form.Item name="phoneNumber" label={t('pages.users.phoneLabel')}>
            <Input placeholder={t('pages.users.phonePlaceholder')} className="velica-form-input" />
          </Form.Item>

          <Form.Item name="rejectionReason" label={t('pages.users.rejectionReasonLabel')}>
            <TextArea rows={2} placeholder={t('pages.users.statusReasonPlaceholder')} className="velica-form-input" />
          </Form.Item>
        </Form>
      </Drawer>

      {/* UC96: Import Teachers CSV Drawer */}
      <ImportTeachersDrawer
        open={importTeachersOpen}
        onClose={() => setImportTeachersOpen(false)}
        existingUsers={users}
        onImported={loadData}
      />

      {/* UC101: Permanent Delete Archived Account Modal */}
      <Modal
        title={t('admin.permanentDeleteUser')}
        open={Boolean(permDeleteUser)}
        onCancel={() => setPermDeleteUser(null)}
        onOk={handleConfirmPermanentDelete}
        centered
        okText={t('common.delete')}
        cancelText={t('common.cancel')}
        okButtonProps={{ danger: true }}
      >
        <Alert type="error" showIcon message={t('admin.permanentDeleteConfirm')} className="mb-3 text-xs" />
        <Input.TextArea
          rows={3}
          value={permDeleteReason}
          onChange={(e) => setPermDeleteReason(e.target.value)}
          placeholder={t('common.reason')}
        />
      </Modal>
    </div>
  );
};
