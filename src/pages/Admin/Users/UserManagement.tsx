import { SystemTooltip } from "../../../components/velica/SystemTooltip";
import { useI18n } from "../../../i18n/I18n";
import { useListViewState } from '../../../router/useListViewState';
import { ActionMenu, type ActionMenuItem } from '../../../components/velica/ActionMenu';
import { StatusBadge } from '../../../components/velica/StatusBadge/StatusBadge';
import { RecordTable } from '../../../components/velica/RecordTable';
import React, { useState, useEffect } from 'react';
import {
  Button,
  Space,
  Typography,
  Drawer,
  Form,
  Input,
  Select,
  Popconfirm,
  message,
  Modal,
  Badge,
  Radio,
  Alert,
} from 'antd';
import {
  Edit,
  Trash2,
  Lock,
  Unlock,
  KeyRound,
  CheckCircle2,
  XCircle,
  Clock,
  AlertTriangle,
  UserCheck,
  UserPlus,
  Info,
  GraduationCap,
} from 'lucide-react';
import { CsvImport } from '../../../components/velica/CsvImport';
import { userService } from '../../../api/services';
import { APP_CONFIG } from '../../../config/env';
import { User, AccountStatus } from '../../../interfaces/velica.interfaces';
import { ROLE, UserRole, ROLE_LABELS } from '../../../constants/roleConstants';
import { FilterBar } from '../../../components/velica/FilterBar/FilterBar';

const { Title, Text, Paragraph } = Typography;
const { TextArea } = Input;

const COMMON_REJECT_REASONS = [
  'Thông tin họ tên hoặc thông tin đăng ký không khớp với hồ sơ tuyển sinh.',
  'Email không đúng định dạng email sinh viên chính thức của trường.',
  'Hồ sơ trùng lặp thông tin, nghi vấn tài khoản không hợp lệ.',
  'Vui lòng liên hệ Văn phòng Đào tạo (P.A102) để xác minh danh tính.',
];

const COMMON_SUSPEND_REASONS = [
  'Tạm khóa do vi phạm quy chế phòng thi trực tuyến trong học kỳ.',
  'Tạm khóa phục vụ công tác thanh tra học vụ theo yêu cầu của Phòng Đào tạo.',
  'Phát hiện dấu hiệu đăng nhập bất thường hoặc nghi ngờ bị chiếm đoạt tài khoản.',
];

export const UserManagement: React.FC = () => {
  const { t: translateUI, tError } = useI18n();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useListViewState('search', '');
  const [roleFilter, setRoleFilter] = useListViewState<string | undefined>('roleFilter', undefined);
  const [statusFilter, setStatusFilter] = useListViewState<'ALL' | AccountStatus>('statusFilter', 'ALL');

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
    const data = await userService.getAll();
    setUsers(data);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  // Counts for status tabs
  const pendingCount = users.filter((u) => u.approvalStatus === 'PENDING').length;
  const approvedCount = users.filter((u) => (u.approvalStatus || 'APPROVED') === 'APPROVED').length;
  const rejectedCount = users.filter((u) => u.approvalStatus === 'REJECTED').length;
  const suspendedCount = users.filter((u) => u.approvalStatus === 'SUSPENDED').length;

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
      department: 'Khoa Công Nghệ Phần Mềm',
      academicTitle: 'Tiến sĩ',
    });
    setIsTeacherModalOpen(true);
  };

  const handleCreateTeacherSubmit = async () => {
    try {
      const values = await teacherForm.validateFields();
      const trimmedEmail = values.email?.trim().toLowerCase();

      if (await userService.checkEmailExists(trimmedEmail)) {
        message.error(translateUI("Email \"{email}\" đã tồn tại trên hệ thống! Vui lòng chọn email khác.", { email: trimmedEmail }));
        return;
      }

      setTeacherSubmitting(true);
      const result = await userService.createTeacher({
        fullName: values.fullName.trim(),
        email: trimmedEmail,
        department: values.department?.trim(),
        academicTitle: values.academicTitle,
        phoneNumber: values.phoneNumber?.trim(),
      });
      setTeacherSubmitting(false);
      setIsTeacherModalOpen(false);
      Modal.info({ icon: null, title: translateUI("Đã cấp tài khoản cho {name}", { name: result.account.fullName }), content: <code>{result.temporaryPassword}</code> });
      loadData();
    } catch {
      // form error
      setTeacherSubmitting(false);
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
        message.error(translateUI("Họ và tên người dùng không được để trống!"));
        return;
      }

      const trimmedUsername = values.username?.trim();
      if (!trimmedUsername || !/^[a-zA-Z0-9_.-]{3,30}$/.test(trimmedUsername)) {
        message.error(translateUI("Tên đăng nhập phải từ 3 đến 30 ký tự, chỉ chứa chữ cái, số, gạch dưới, gạch ngang hoặc dấu chấm!"));
        return;
      }

      const trimmedEmail = values.email?.trim().toLowerCase();

      // Check email uniqueness
      if (await userService.checkEmailExists(trimmedEmail, editingUser?.id)) {
        message.error(translateUI("Email \"{email}\" đã tồn tại trên hệ thống! Vui lòng chọn email khác.", { email: trimmedEmail }));
        return;
      }

      // Check username uniqueness
      const duplicateUsername = users.find(
        (u) => u.username.toLowerCase() === trimmedUsername.toLowerCase() && u.id !== editingUser?.id
      );
      if (duplicateUsername) {
        message.error(translateUI("Tên đăng nhập \"{username}\" đã tồn tại! Vui lòng chọn tên khác.", { username: trimmedUsername }));
        return;
      }

      if (values.phoneNumber && values.phoneNumber.trim()) {
        const phone = values.phoneNumber.trim();
        if (!/^(0|84)(3|5|7|8|9)[0-9]{8}$/.test(phone)) {
          message.error(translateUI("Số điện thoại liên lạc không hợp lệ theo định dạng viễn thông Việt Nam!"));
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
        await userService.updateUser(editingUser.id, payload);
        message.success(translateUI("Cập nhật tài khoản người dùng thành công!"));
      } else {
        await userService.createUser({
          ...payload,
          isActive: true,
          approvalStatus: 'APPROVED',
          isEmailVerified: true,
        });
        message.success(translateUI("Tạo tài khoản mới thành công!"));
      }
      setIsDrawerOpen(false);
      loadData();
    } catch {
      // form error
    }
  };

  // Quick Approve PENDING User
  const handleApprove = async (user: User) => {
    await userService.approveUser(user.id);
    message.success(translateUI("Đã phê duyệt tài khoản sinh viên: {name}!", { name: user.fullName }));
    loadData();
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
      message.error(translateUI("Vui lòng nhập lý do từ chối để sinh viên biết cách khắc phục!"));
      return;
    }

    setRejecting(true);
    await userService.rejectUser(userToReject.id, rejectionReasonText.trim());
    setRejecting(false);
    setRejectModalOpen(false);
    message.success(translateUI("Đã từ chối duyệt tài khoản cho {name} với lý do cụ thể.", { name: userToReject.fullName }));
    loadData();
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
      message.error(translateUI("Vui lòng nhập lý do tạm khóa tài khoản!"));
      return;
    }

    setSuspending(true);
    await userService.suspendUser(userToSuspend.id, suspendReasonText.trim());
    setSuspending(false);
    setSuspendModalOpen(false);
    message.success(translateUI("Đã tạm khóa tài khoản của {name}.", { name: userToSuspend.fullName }));
    loadData();
  };

  // View Reason
  const handleViewReason = (user: User) => {
    setSelectedUserForReason(user);
    setViewReasonModalOpen(true);
  };

  const handleResetPassword = (user: User) => {
    Modal.confirm({
      icon: null,
      title: translateUI("Cấp lại mật khẩu cho {name}?", { name: user.fullName }),
      okText: translateUI("Cấp lại mật khẩu"), cancelText: translateUI("Hủy"),
      onOk: async () => {
        try {
          const result = await userService.resetCredentials(user.id);
          Modal.info({ icon: null, title: translateUI("Đã tiếp nhận yêu cầu khôi phục"), content: translateUI("Kênh email mô phỏng: {email}.", { email: result.email }) });
        } catch (cause) {
          message.error(tError(cause, "Không thể cấp lại mật khẩu."));
          throw cause;
        }
      },
    });
  };

  const confirmPermanentDeletion = (user: User) => {
    let reason = '';
    Modal.confirm({
      icon: null,
      title: translateUI("Xóa vĩnh viễn tài khoản {name}?", { name: user.fullName }),
      content: <Input.TextArea aria-label={translateUI("Lý do xóa tài khoản")} placeholder={translateUI("Nhập lý do xóa")} onChange={(event) => { reason = event.target.value; }} />,
      okText: translateUI("Xóa vĩnh viễn"),
      cancelText: translateUI("Hủy"),
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          if (!reason.trim()) throw new Error('Cần nhập lý do xóa.');
          await userService.deleteUnactivated(user.id, reason);
          message.success(translateUI("Đã xóa tài khoản chưa từng kích hoạt."));
          await loadData();
        } catch (cause) {
          message.error(tError(cause, "Không thể xóa tài khoản."));
          throw cause;
        }
      },
    });
  };

  const handleDelete = async (id: string) => {
    const user = users.find((entry) => entry.id === id);
    if (!user) return;
    try {
      await userService.setArchived(id, !user.isArchived);
      message.success(user.isArchived ? translateUI("Đã khôi phục tài khoản.") : translateUI("Đã lưu trữ tài khoản."));
      loadData();
    } catch (cause) {
      message.error(tError(cause, "Không thể thay đổi trạng thái tài khoản."));
    }
  };

  const filteredUsers = users.filter((u) => {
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
      title: 'Họ và tên & Thông tin',
      dataIndex: 'fullName',
      key: 'fullName',
      ellipsis: true,
      render: (name: string, record: User) => (
        <div className="overflow-hidden">
          <div className="d-flex items-center gap-1.5">
            <SystemTooltip title={name}><Text strong className="velica-cell-title">
              {name}
            </Text></SystemTooltip>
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
      title: 'Email trường',
      dataIndex: 'email',
      key: 'email',
      width: 200,
      ellipsis: true,
      render: (email: string, record: User) => (
        <div>
          <SystemTooltip title={email}><span className="velica-cell-desc text-truncate d-block font-mono text-xs">
            {email}
          </span></SystemTooltip>
          <span className="text-2xs text-teal-600">
            {record.isEmailVerified ? translateUI("Đã xác minh email") : translateUI("Chưa xác minh")}
          </span>
        </div>
      ),
    },
    {
      title: 'Vai trò',
      dataIndex: 'role',
      key: 'role',
      width: 108,
      render: (role: UserRole) => translateUI(ROLE_LABELS[role]),
    },
    {
      title: 'Trạng thái',
      key: 'approvalStatus',
      width: 126,
      render: (_: unknown, record: User) => <StatusBadge
        status={record.isArchived ? 'ARCHIVED' : record.approvalStatus || 'APPROVED'}
        label={!record.isArchived && record.approvalStatus === 'PENDING' ? translateUI("Chờ duyệt") : undefined} />,
    },
    {
      title: 'Thao tác',
      key: 'action',
      width: 96,
      align: 'right' as const,
      render: (_: unknown, record: User) => {
        if (record.role === ROLE.ADMIN) return <span className="velica-table-metadata">{translateUI("Được bảo vệ")}</span>;
        const status = record.approvalStatus || 'APPROVED';
        const archive: ActionMenuItem = { key: 'archive', label: 'Lưu trữ', danger: true, onClick: () => {
          if (status === 'PENDING') { void handleDelete(record.id); return; }
          Modal.confirm({ icon: null, title: translateUI("Lưu trữ tài khoản?"), content: record.fullName,
            okText: translateUI("Lưu trữ"), cancelText: translateUI("Hủy"), okButtonProps: { danger: true },
            onOk: () => handleDelete(record.id) });
        } };
        const edit: ActionMenuItem = { key: 'edit', label: 'Chỉnh sửa', onClick: () => handleOpenEdit(record) };
        let items: ActionMenuItem[];
        if (record.isArchived) {
          items = [{ key: 'restore', label: 'Khôi phục', onClick: () => void handleDelete(record.id) }];
          if (record.approvalStatus === 'PENDING' && !record.isEmailVerified) {
            items.push({ key: 'delete', label: 'Xóa vĩnh viễn', danger: true, onClick: () => confirmPermanentDeletion(record) });
          }
        } else if (status === 'PENDING') {
          items = [
            { key: 'approve', label: 'Duyệt', onClick: () => handleApprove(record) },
            { key: 'reject', label: 'Từ chối', danger: true, onClick: () => handleOpenRejectModal(record) },
            archive,
          ];
        } else if (status === 'REJECTED' || status === 'SUSPENDED') {
          items = [
            { key: 'reason', label: 'Xem lý do', onClick: () => handleViewReason(record) },
            { key: 'approve', label: 'Duyệt lại', onClick: () => handleApprove(record) }, edit, archive,
          ];
        } else {
          items = [edit,
            { key: 'suspend', label: 'Tạm khóa', onClick: () => handleOpenSuspendModal(record) },
            { key: 'reset', label: 'Cấp lại mật khẩu', onClick: () => handleResetPassword(record) }, archive,
          ];
        }
        return <ActionMenu compact label={translateUI("Thao tác tài khoản {name}", { name: record.fullName })} items={items} />;
      },
    },
  ];

  return (
    <div className="animate-fade-in">
      <div className="velica-page-header">
        <div className="velica-page-header-start">
          <h1 className="velica-page-title">
            {translateUI("Quản trị Tài khoản & Phê duyệt Người dùng")}
          </h1>
        </div>
        <Space size={8} wrap>
          <CsvImport title={translateUI("Nhập giảng viên CSV")} header={['fullName', 'email']}
            preview={userService.previewTeacherImport} confirm={userService.confirmTeacherImport}
            onComplete={() => void loadData()} />
          <Button
            type="primary"
            onClick={handleOpenCreateTeacher}
            className="bg-teal-700 hover:bg-teal-800 text-white font-medium"
          >
            {translateUI("Tạo Giảng viên")}
          </Button>
          <Button
            onClick={handleOpenCreate}
            className="velica-btn-action"
          >
            {translateUI("Thêm người dùng khác")}
          </Button>
        </Space>
      </div>

      {/* Status Segmented Filter Bar */}
      <div className="mb-3.5 bg-white p-2.5 rounded-lg border border-slate-200 shadow-xs">
        <div className="d-flex items-center justify-between flex-wrap gap-2">
          <div className="d-flex items-center gap-1.5 flex-wrap">
            <span className="text-xs font-semibold text-slate-500 me-2">{translateUI("Bộ lọc phê duyệt:")}</span>
            <Radio.Group
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              buttonStyle="solid"
              size="middle"
            >
              <Radio.Button value="ALL">
                {translateUI('Tất cả ({count})', { count: users.length })}
              </Radio.Button>
              <Radio.Button value="PENDING">
                <Badge count={pendingCount} offset={[8, -2]} size="small">
                  <span className="pe-1">{translateUI("Chờ duyệt (PENDING)")}</span>
                </Badge>
              </Radio.Button>
              <Radio.Button value="APPROVED">
                {translateUI('Đã duyệt ({count})', { count: approvedCount })}
              </Radio.Button>
              <Radio.Button value="REJECTED">
                {translateUI('Bị từ chối ({count})', { count: rejectedCount })}
              </Radio.Button>
              <Radio.Button value="SUSPENDED">
                {translateUI('Tạm khóa ({count})', { count: suspendedCount })}
              </Radio.Button>
            </Radio.Group>
          </div>

          {pendingCount > 0 && statusFilter !== 'PENDING' && (
            <Button
              type="link"
              size="small"
              className="text-amber-700 font-semibold text-xs p-0"
              onClick={() => setStatusFilter('PENDING')}
            >
              {translateUI("Có")} {pendingCount} {translateUI("sinh viên đang chờ duyệt tài khoản")}
            </Button>
          )}
        </div>
      </div>

      <FilterBar initialSearch={search}
        placeholder={translateUI("Tìm kiếm theo họ tên hoặc email trường...")}
        onSearchChange={setSearch}
        onClearFilters={() => {
          setRoleFilter(undefined);
          setStatusFilter('ALL');
        }}
        hasActiveFilters={Boolean(roleFilter || statusFilter !== 'ALL')}
      >
        <Select
          allowClear
          placeholder={translateUI("Lọc theo Vai trò")}
          className="w-180"
          value={roleFilter}
          onChange={setRoleFilter}
        >
          <Select.Option value={ROLE.ADMIN}>Administrator</Select.Option>
          <Select.Option value={ROLE.TEACHER}>{translateUI("Giảng viên")}</Select.Option>
          <Select.Option value={ROLE.STUDENT}>{translateUI("Sinh viên")}</Select.Option>
        </Select>
      </FilterBar>

      <RecordTable
          dataSource={filteredUsers}
          columns={columns}
          rowKey="id"
          loading={loading}
          pagination={{
            defaultPageSize: 8,
            showSizeChanger: true,
            pageSizeOptions: ['8', '15', '25', '50'],
            showTotal: (total, [first, last]) => translateUI("Hiển thị {first}–{last} / {total} tài khoản", { first, last, total }),
          }}
          scroll={{ x: 728 }}
        />

      {/* Modal: Admin creates Teacher Account */}
      <Modal
        title={
          <div className="d-flex items-center gap-2">
            <GraduationCap className="text-teal-700" size={20} />
            <span className="font-bold text-slate-800">{translateUI("Cấp Tài khoản Giảng viên Mới")}</span>
          </div>
        }
        open={isTeacherModalOpen} forceRender
        onCancel={() => setIsTeacherModalOpen(false)}
        footer={[
          <Button key="cancel" onClick={() => setIsTeacherModalOpen(false)}>{translateUI("Hủy")}</Button>,
          <Button
            key="submit"
            type="primary"
            loading={teacherSubmitting}
            onClick={handleCreateTeacherSubmit}
            className="bg-teal-700 hover:bg-teal-800 text-white font-medium"
          >
            {translateUI("Khởi tạo & Kích hoạt")}
          </Button>,
        ]}
        width={560}
      >
        <Alert
          type="info"
          className="mb-4 text-xs"
          message={translateUI("Quy định Quản trị Velica")}
          description={translateUI("Cấp tài khoản giảng viên theo email trường. Dịch vụ mô phỏng cấp mật khẩu riêng cho tài khoản.")}
        />

        <Form form={teacherForm} layout="vertical">
          <Form.Item
            name="fullName"
            label={translateUI("Họ và tên Giảng viên")}
            rules={[{ required: true, message: translateUI("Vui lòng nhập họ và tên") }]}
          >
            <Input placeholder={translateUI("Vd: TS. Nguyễn Văn An")} className="velica-form-input" />
          </Form.Item>

          <Form.Item
            name="email"
            label={translateUI("Email trường chính thức (@{domain})", { domain: APP_CONFIG.schoolEmailDomain })}
            rules={[
              { required: true, message: translateUI("Vui lòng nhập email trường") },
              { type: 'email', message: translateUI("Email không hợp lệ") },
            ]}
          >
            <Input placeholder={translateUI("Vd: an.nguyen@{domain}", { domain: APP_CONFIG.schoolEmailDomain })} className="velica-form-input" />
          </Form.Item>

          <div className="row g-2">
            <div className="col-sm-6">
              <Form.Item name="academicTitle" label={translateUI("Học vị / Học hàm")}>
                <Select className="velica-form-input">
                  <Select.Option value="Cử nhân">{translateUI("Cử nhân")}</Select.Option>
                  <Select.Option value="Thạc sĩ">{translateUI("Thạc sĩ (ThS.)")}</Select.Option>
                  <Select.Option value="Tiến sĩ">{translateUI("Tiến sĩ (TS.)")}</Select.Option>
                  <Select.Option value="Phó Giáo sư">{translateUI("Phó Giáo sư (PGS.TS)")}</Select.Option>
                  <Select.Option value="Giáo sư">{translateUI("Giáo sư (GS.TS)")}</Select.Option>
                </Select>
              </Form.Item>
            </div>
            <div className="col-sm-6">
              <Form.Item name="phoneNumber" label={translateUI("Số điện thoại liên lạc")}>
                <Input placeholder="Vd: 0912345678" className="velica-form-input" />
              </Form.Item>
            </div>
          </div>

          <Form.Item name="department" label={translateUI("Khoa / Viện / Bộ môn trực thuộc")}>
            <Input placeholder={translateUI("Vd: Khoa Công Nghệ Phần Mềm • Bộ môn KTPM")} className="velica-form-input" />
          </Form.Item>
        </Form>
      </Modal>

      {/* Modal: Reject Student Account with Required Reason */}
      <Modal
        title={
          <div className="d-flex items-center gap-2 text-rose-600">
            <XCircle size={20} />
            <span className="font-bold text-slate-800">{translateUI("Từ chối Phê duyệt Tài khoản Sinh viên")}</span>
          </div>
        }
        open={rejectModalOpen}
        onCancel={() => setRejectModalOpen(false)}
        footer={[
          <Button key="cancel" onClick={() => setRejectModalOpen(false)}>{translateUI("Hủy")}</Button>,
          <Button
            key="submit"
            type="primary"
            danger
            loading={rejecting}
            onClick={handleConfirmReject}
          >
            {translateUI("Xác nhận Từ chối")}
          </Button>,
        ]}
        width={540}
      >
        {userToReject && (
          <div className="mb-3 p-3 bg-slate-50 rounded border border-slate-200 text-xs">
            <div>
              <strong>{translateUI("Sinh viên:")}</strong> {userToReject.fullName}
            </div>
            <div>
              <strong>Email:</strong> {userToReject.email}
            </div>
          </div>
        )}

        <Paragraph className="text-xs text-slate-600 mb-2">
          {translateUI("Vui lòng nhập lý do từ chối cụ thể. Lý do này sẽ được hiển thị cho sinh viên khi họ cố gắng đăng nhập, giúp họ nắm rõ nguyên nhân và cách liên hệ khắc phục:")}
        </Paragraph>

        {/* Quick Reason Chips */}
        <div className="mb-2 d-flex flex-wrap gap-1">
          {COMMON_REJECT_REASONS.map((r, idx) => (
            <button
              key={idx}
              type="button"
              className="text-2xs bg-slate-100 hover:bg-slate-200 text-slate-700 px-2 py-1 rounded transition-colors text-left"
              onClick={() => setRejectionReasonText(r)}
            >
              + {r}
            </button>
          ))}
        </div>

        <TextArea
          rows={4}
          value={rejectionReasonText}
          onChange={(e) => setRejectionReasonText(e.target.value)}
          placeholder={translateUI("Nhập lý do từ chối chi tiết...")}
          className="velica-form-input"
        />
      </Modal>

      {/* Modal: Suspend Account with Reason */}
      <Modal
        title={
          <div className="d-flex items-center gap-2 text-amber-600">
            <AlertTriangle size={20} />
            <span className="font-bold text-slate-800">{translateUI("Tạm khóa Tài khoản Người dùng")}</span>
          </div>
        }
        open={suspendModalOpen}
        onCancel={() => setSuspendModalOpen(false)}
        footer={[
          <Button key="cancel" onClick={() => setSuspendModalOpen(false)}>{translateUI("Hủy")}</Button>,
          <Button
            key="submit"
            type="primary"
            className="bg-amber-600 hover:bg-amber-700 text-white"
            loading={suspending}
            onClick={handleConfirmSuspend}
          >
            {translateUI("Xác nhận Khóa tài khoản")}
          </Button>,
        ]}
        width={540}
      >
        {userToSuspend && (
          <div className="mb-3 p-3 bg-slate-50 rounded border border-slate-200 text-xs">
            <div>
              <strong>{translateUI('Người dùng')}:</strong> {userToSuspend.fullName} ({translateUI(ROLE_LABELS[userToSuspend.role])})
            </div>
            <div>
              <strong>Email:</strong> {userToSuspend.email}
            </div>
          </div>
        )}

        <Paragraph className="text-xs text-slate-600 mb-2">
          {translateUI("Nhập lý do tạm khóa để thông báo tới người dùng và lưu vào nhật ký kiểm toán hệ thống:")}
        </Paragraph>

        <div className="mb-2 d-flex flex-wrap gap-1">
          {COMMON_SUSPEND_REASONS.map((r, idx) => (
            <button
              key={idx}
              type="button"
              className="text-2xs bg-slate-100 hover:bg-slate-200 text-slate-700 px-2 py-1 rounded transition-colors text-left"
              onClick={() => setSuspendReasonText(r)}
            >
              + {r}
            </button>
          ))}
        </div>

        <TextArea
          rows={3}
          value={suspendReasonText}
          onChange={(e) => setSuspendReasonText(e.target.value)}
          placeholder={translateUI("Nhập lý do tạm khóa...")}
          className="velica-form-input"
        />
      </Modal>

      {/* Modal: View Rejection / Suspension Reason */}
      <Modal
        title={
          <div className="d-flex items-center gap-2">
            <Info className="text-teal-700" size={20} />
            <span className="font-bold text-slate-800">{translateUI("Chi tiết Trạng thái Tài khoản")}</span>
          </div>
        }
        open={viewReasonModalOpen}
        onCancel={() => setViewReasonModalOpen(false)}
        footer={[
          <Button key="close" onClick={() => setViewReasonModalOpen(false)}>{translateUI("Đóng")}</Button>,
          selectedUserForReason && selectedUserForReason.approvalStatus !== 'APPROVED' && (
            <Button
              key="reapprove"
              type="primary"
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
              onClick={async () => {
                if (selectedUserForReason) {
                  await handleApprove(selectedUserForReason);
                  setViewReasonModalOpen(false);
                }
              }}
            >
              {translateUI("Phê duyệt / Kích hoạt lại")}
            </Button>
          ),
        ]}
        width={500}
      >
        {selectedUserForReason && (
          <div className="space-y-3">
            <div className="p-3 bg-slate-50 rounded border border-slate-200 text-xs">
              <div className="mb-1">
                <strong>{translateUI("Họ và tên:")}</strong> {selectedUserForReason.fullName}
              </div>
              <div className="mb-1">
                <strong>Email:</strong> {selectedUserForReason.email}
              </div>
              <div className="mb-1">
                <strong>{translateUI('Vai trò')}:</strong> {translateUI(ROLE_LABELS[selectedUserForReason.role])}
              </div>
              <div>
                <strong>{translateUI("Trạng thái:")}</strong>{' '}
                <StatusBadge status={selectedUserForReason.approvalStatus ?? 'APPROVED'}
                  label={selectedUserForReason.approvalStatus === 'PENDING' ? translateUI("Chờ duyệt") : undefined} />
              </div>
            </div>

            <div className="p-3 bg-amber-50 rounded border border-amber-200">
              <div className="text-xs font-semibold text-amber-900 mb-1">
                {translateUI("Lý do từ chối / Tạm khóa đã thông báo:")}
              </div>
              <p className="text-xs text-amber-800 mb-0 font-medium leading-relaxed">
                {selectedUserForReason.rejectionReason || translateUI("Chưa cập nhật lý do cụ thể.")}
              </p>
            </div>
          </div>
        )}
      </Modal>

      {/* Standard Create / Edit User Drawer */}
      <Drawer
        title={editingUser ? translateUI("Chỉnh sửa tài khoản người dùng") : translateUI("Tạo tài khoản người dùng mới")}
        open={isDrawerOpen} forceRender
        onClose={() => setIsDrawerOpen(false)}
        width={500}
        extra={
          <Space>
            <Button onClick={() => setIsDrawerOpen(false)} className="velica-btn-action">{translateUI("Hủy")}</Button>
            <Button
              type="primary"
              onClick={handleFormSubmit}
              className="velica-btn-primary"
            >
              {editingUser ? translateUI("Lưu thay đổi") : translateUI("Tạo tài khoản")}
            </Button>
          </Space>
        }
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="fullName"
            label={translateUI("Họ và tên")}
            rules={[{ required: true, message: translateUI("Nhập họ và tên") }]}
          >
            <Input placeholder={translateUI("Vd: Nguyễn Văn A")} className="velica-form-input" />
          </Form.Item>

          <Form.Item
            name="username"
            label={translateUI("Tên đăng nhập")}
            rules={[{ required: true, message: translateUI("Nhập username") }]}
          >
            <Input placeholder="Vd: gv_nguyen" className="velica-form-input" />
          </Form.Item>

          <Form.Item
            name="email"
            label={translateUI("Email trường")}
            rules={[
              { required: true, message: translateUI("Nhập email") },
              { type: 'email', message: translateUI("Email không hợp lệ") },
            ]}
          >
            <Input placeholder={translateUI("Vd: an.nguyen@{domain}", { domain: APP_CONFIG.schoolEmailDomain })} className="velica-form-input" />
          </Form.Item>

          <Form.Item
            name="role"
            label={translateUI("Vai trò")}
            rules={[{ required: true }]}
          >
            <Select className="velica-form-input">
              <Select.Option value={ROLE.ADMIN}>Administrator</Select.Option>
              <Select.Option value={ROLE.TEACHER}>{translateUI("Giảng viên")}</Select.Option>
              <Select.Option value={ROLE.STUDENT}>{translateUI("Sinh viên")}</Select.Option>
            </Select>
          </Form.Item>

          <Form.Item
            name="approvalStatus"
            label={translateUI("Trạng thái phê duyệt")}
          >
            <Select className="velica-form-input">
              <Select.Option value="APPROVED">{translateUI("Đã duyệt (APPROVED)")}</Select.Option>
              <Select.Option value="PENDING">{translateUI("Chờ duyệt (PENDING)")}</Select.Option>
              <Select.Option value="REJECTED">{translateUI("Bị từ chối (REJECTED)")}</Select.Option>
              <Select.Option value="SUSPENDED">{translateUI("Tạm khóa (SUSPENDED)")}</Select.Option>
            </Select>
          </Form.Item>

          <Form.Item name="department" label={translateUI("Khoa / Viện / Bộ môn")}>
            <Input placeholder={translateUI("Vd: Khoa Công Nghệ Phần Mềm")} className="velica-form-input" />
          </Form.Item>

          <Form.Item name="phoneNumber" label={translateUI("Số điện thoại liên lạc")}>
            <Input placeholder="Vd: 0912345678" className="velica-form-input" />
          </Form.Item>

          <Form.Item name="rejectionReason" label={translateUI("Ghi chú lý do (nếu từ chối hoặc tạm khóa)")}>
            <TextArea rows={2} placeholder={translateUI("Lý do hiển thị cho người dùng...")} className="velica-form-input" />
          </Form.Item>
        </Form>
      </Drawer>
    </div>
  );
};
