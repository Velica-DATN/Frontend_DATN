import { SystemTooltip } from "../../../components/velica/SystemTooltip";
import { useI18n } from "../../../i18n/I18n";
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
  Tag,
  Card,
  message,
  Popconfirm,
  Radio,
  Row,
  Col,
  Select,
} from 'antd';
import {
  Edit,
  Trash2,
  Shield,
  ShieldCheck,
  Search,
  Layers,
} from 'lucide-react';
import { ROLE } from '../../../constants/roleConstants';

const { Title, Text } = Typography;

export interface SystemRoleItem {
  id: string;
  name: string;
  code: string;
  description: string;
  userCount: number;
  status: 'ACTIVE' | 'INACTIVE';
  isSystem: boolean;
  createdAt: string;
}


const DEFAULT_ROLES: SystemRoleItem[] = [
  {
    id: 'r-admin',
    name: 'Quản trị viên (Admin)',
    code: ROLE.ADMIN,
    description: 'Toàn quyền cấu hình tham số hệ thống, quản lý tài khoản người dùng, vận hành và kiểm toán dữ liệu.',
    userCount: 4,
    status: 'ACTIVE',
    isSystem: true,
    createdAt: '2026-01-01',
  },
  {
    id: 'r-teacher',
    name: 'Giảng viên (Teacher)',
    code: ROLE.TEACHER,
    description: 'Quản lý học phần, ngân hàng câu hỏi, biên soạn đề thi, tổ chức đánh giá, chấm điểm và xử lý phúc khảo.',
    userCount: 86,
    status: 'ACTIVE',
    isSystem: true,
    createdAt: '2026-01-01',
  },
  {
    id: 'r-student',
    name: 'Sinh viên (Student)',
    code: ROLE.STUDENT,
    description: 'Tham gia lớp học phần, làm bài kiểm tra trực tuyến, theo dõi bảng điểm minh bạch và nộp đơn phúc khảo.',
    userCount: 1150,
    status: 'ACTIVE',
    isSystem: true,
    createdAt: '2026-01-01',
  },
];

export const RoleManagement: React.FC = () => {
  const { t: translateUI } = useI18n();
  const [roles, setRoles] = useState<SystemRoleItem[]>(DEFAULT_ROLES);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'SYSTEM' | 'CUSTOM'>('ALL');

  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<SystemRoleItem | null>(null);

  const [form] = Form.useForm();

  const handleOpenCreate = () => {
    setEditingRole(null);
    form.resetFields();
    form.setFieldsValue({
      status: 'ACTIVE',
    });
    setIsDrawerOpen(true);
  };

  const handleOpenEdit = (role: SystemRoleItem) => {
    setEditingRole(role);
    form.setFieldsValue({
      name: role.name,
      code: role.code,
      description: role.description,
      status: role.status,
    });
    setIsDrawerOpen(true);
  };

  const handleDeleteRole = (role: SystemRoleItem) => {
    if (role.isSystem) {
      message.error(translateUI("Vai trò cốt lõi của hệ thống không thể xóa!"));
      return;
    }
    setRoles((prev) => prev.filter((r) => r.id !== role.id));
    message.success(translateUI("Đã xóa vai trò \"{name}\" thành công!", { name: role.name }));
  };

  const handleToggleStatus = (role: SystemRoleItem) => {
    const newStatus = role.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    setRoles((prev) =>
      prev.map((r) => (r.id === role.id ? { ...r, status: newStatus } : r))
    );
    message.success(
      translateUI("Đã chuyển trạng thái vai trò \"{name}\" sang {status}", { name: role.name, status: newStatus === 'ACTIVE' ? translateUI("Đang hoạt động") : translateUI("Tạm ngừng") })
    );
  };

  const handleFormSubmit = async () => {
    try {
      const values = await form.validateFields();
      const trimmedName = values.name.trim();
      const trimmedCode = values.code.trim().toUpperCase();

      if (!trimmedName) {
        message.error(translateUI("Vui lòng nhập tên vai trò!"));
        return;
      }
      if (!trimmedCode) {
        message.error(translateUI("Vui lòng nhập mã vai trò!"));
        return;
      }

      // Check duplicate name
      const duplicateName = roles.find(
        (r) => r.name.toLowerCase() === trimmedName.toLowerCase() && r.id !== editingRole?.id
      );
      if (duplicateName) {
        message.error(translateUI("Tên vai trò \"{name}\" đã tồn tại trên hệ thống!", { name: trimmedName }));
        return;
      }

      // Check duplicate code
      const duplicateCode = roles.find(
        (r) => r.code.toUpperCase() === trimmedCode && r.id !== editingRole?.id
      );
      if (duplicateCode) {
        message.error(translateUI("Mã vai trò \"{code}\" đã được sử dụng!", { code: trimmedCode }));
        return;
      }

      if (editingRole) {
        setRoles((prev) =>
          prev.map((r) =>
            r.id === editingRole.id
              ? {
                  ...r,
                  name: trimmedName,
                  code: r.isSystem ? r.code : trimmedCode,
                  description: values.description?.trim() || '',
                  status: values.status || 'ACTIVE',
                }
              : r
          )
        );
        message.success(translateUI("Cập nhật thông tin vai trò thành công!"));
      } else {
        const newRole: SystemRoleItem = {
          id: `role-${Date.now()}`,
          name: trimmedName,
          code: trimmedCode,
          description: values.description?.trim() || '',
          userCount: 0,
          status: values.status || 'ACTIVE',
          isSystem: false,
          createdAt: new Date().toISOString().split('T')[0],
        };
        setRoles((prev) => [...prev, newRole]);
        message.success(translateUI("Tạo mới vai trò \"{name}\" thành công!", { name: trimmedName }));
      }

      setIsDrawerOpen(false);
    } catch {
      // validation error
    }
  };

  // Filtered Roles
  const filteredRoles = roles.filter((role) => {
    const matchSearch =
      role.name.toLowerCase().includes(search.toLowerCase()) ||
      role.code.toLowerCase().includes(search.toLowerCase()) ||
      role.description.toLowerCase().includes(search.toLowerCase());

    const matchStatus = statusFilter === 'ALL' || role.status === statusFilter;

    const matchType =
      typeFilter === 'ALL' ||
      (typeFilter === 'SYSTEM' && role.isSystem) ||
      (typeFilter === 'CUSTOM' && !role.isSystem);

    return matchSearch && matchStatus && matchType;
  });

  // Metrics
  const totalRoles = roles.length;
  const systemRolesCount = roles.filter((r) => r.isSystem).length;
  const customRolesCount = roles.filter((r) => !r.isSystem).length;
  const totalUsersAssigned = roles.reduce((sum, r) => sum + r.userCount, 0);

  const columns = [
    {
      title: 'Tên vai trò',
      dataIndex: 'name',
      key: 'name',
      render: (name: string, record: SystemRoleItem) => (
        <div className="overflow-hidden min-w-0">
          <div className="d-flex items-center gap-2">
            <span className="font-semibold text-base text-brand-color">{name}</span>
            {record.isSystem ? (
              <Tag color="cyan" className="velica-tag-pill font-medium">
                {translateUI("Mặc định hệ thống")}
              </Tag>
            ) : (
              <Tag color="purple" className="velica-tag-pill font-medium">
                {translateUI("Tùy chỉnh")}
              </Tag>
            )}
          </div>
          <SystemTooltip title={record.description}><div className="text-secondary-color text-xs mt-1 leading-normal text-truncate">
            {record.description}
          </div></SystemTooltip>
        </div>
      ),
    },
    {
      title: 'Mã định danh',
      dataIndex: 'code',
      key: 'code',
      width: 126,
      render: (code: string) => (
        <Tag color="blue" className="font-mono font-semibold px-2 py-0.5 text-xs m-0">
          {code}
        </Tag>
      ),
    },
    {
      title: 'Số người dùng',
      align: 'right' as const,
      className: 'velica-table-number',
      dataIndex: 'userCount',
      key: 'userCount',
      width: 112,
      render: (count: number) => (
        <Tag color="geekblue" className="velica-tag-pill font-medium m-0">
          {count.toLocaleString()} {translateUI("tài khoản")}
        </Tag>
      ),
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      width: 118,
      render: (status: 'ACTIVE' | 'INACTIVE', record: SystemRoleItem) => {
        const badge = <StatusBadge status={status} label={status === 'ACTIVE' ? translateUI("Đang hoạt động") : translateUI("Tạm ngừng")} size="sm" />;
        return record.isSystem
          ? <SystemTooltip title={translateUI("Vai trò hệ thống luôn duy trì trạng thái hoạt động")}><span>{badge}</span></SystemTooltip>
          : <SystemTooltip title={translateUI("Đổi trạng thái")}><Button type="text" size="small" className="p-0"
            aria-label={status === 'ACTIVE' ? translateUI("Tạm ngừng vai trò") : translateUI("Kích hoạt vai trò")}
            onClick={() => handleToggleStatus(record)}>{badge}</Button></SystemTooltip>;
      },
    },
    {
      title: 'Ngày tạo',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 110,
      render: (date: string) => <span className="font-mono text-xs text-muted-color">{date}</span>,
    },
    {
      title: 'Thao tác',
      key: 'action',
      width: 96,
      fixed: 'right' as const,
      align: 'right' as const,
      render: (_: unknown, record: SystemRoleItem) => (
        <Space size={4}>
          <SystemTooltip title={translateUI("Chỉnh sửa vai trò")}>
            <Button
              type="text"
              size="small"
              icon={<Edit size={16} className="text-brand-color" />}
              onClick={() => handleOpenEdit(record)}
            />
          </SystemTooltip>

          {record.isSystem ? (
            <SystemTooltip title={translateUI("Vai trò hệ thống mặc định không thể xóa")}>
              <Button
                type="text"
                size="small"
                disabled
                icon={<Trash2 size={16} className="text-muted-color opacity-30" />}
              />
            </SystemTooltip>
          ) : (
            <Popconfirm
              icon={null}
              title={translateUI("Xác nhận xóa vai trò")}
              description={
                record.userCount > 0
                  ? translateUI("Vai trò \"{name}\" đang có {count} tài khoản áp dụng. Bạn có chắc chắn muốn xóa không?", { name: record.name, count: record.userCount })
                  : translateUI("Bạn có chắc chắn muốn xóa vai trò \"{name}\" khỏi hệ thống không?", { name: record.name })
              }
              onConfirm={() => handleDeleteRole(record)}
              okText={translateUI("Xóa vai trò")}
              cancelText={translateUI("Hủy")}
              okButtonProps={{ danger: true }}
            >
              <SystemTooltip title={translateUI("Xóa vai trò tùy chỉnh")}>
                <Button
                  type="text"
                  size="small"
                  danger
                  icon={<Trash2 size={16} />}
                />
              </SystemTooltip>
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  return (
    <div className="animate-fade-in pb-5">
      {/* Page Header */}
      <div className="velica-page-header">
        <div className="velica-page-header-start">
          <h1 className="velica-page-title d-flex items-center gap-2">
            <ShieldCheck size={22} className="text-brand-color" />
            {translateUI("Quản Lý Danh Mục Vai Trò (Role Management)")}
          </h1>
        </div>
        <Button
          type="primary"
          onClick={handleOpenCreate}
          className="velica-btn-primary"
        >
          {translateUI("Tạo vai trò mới")}
        </Button>
      </div>

      {/* Metrics Row */}
      <Row gutter={[16, 16]} className="mb-4">
        <Col xs={12} sm={6}>
          <Card size="small" className="velica-stat-card">
            <div className="text-secondary-color text-xs font-medium">{translateUI("Tổng số vai trò")}</div>
            <div className="text-2xl font-bold text-brand-color mt-1">{totalRoles}</div>
            <div className="text-xs text-muted-color mt-1">{translateUI("Đang cấu hình trong hệ thống")}</div>
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card size="small" className="velica-stat-card">
            <div className="text-secondary-color text-xs font-medium">{translateUI("Vai trò hệ thống")}</div>
            <div className="text-2xl font-bold text-cyan mt-1">{systemRolesCount}</div>
            <div className="text-xs text-muted-color mt-1">{translateUI("Cốt lõi không thể xóa")}</div>
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card size="small" className="velica-stat-card">
            <div className="text-secondary-color text-xs font-medium">{translateUI("Vai trò tùy chỉnh")}</div>
            <div className="text-2xl font-bold text-purple mt-1">{customRolesCount}</div>
            <div className="text-xs text-muted-color mt-1">{translateUI("Mở rộng theo nhu cầu đào tạo")}</div>
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card size="small" className="velica-stat-card">
            <div className="text-secondary-color text-xs font-medium">{translateUI("Tổng tài khoản phân bổ")}</div>
            <div className="text-2xl font-bold text-success mt-1">{totalUsersAssigned.toLocaleString()}</div>
            <div className="text-xs text-muted-color mt-1">{translateUI("Người dùng đang hoạt động")}</div>
          </Card>
        </Col>
      </Row>

      {/* Filter Bar */}
      <Card size="small" className="mb-3 velica-admin-card">
        <Row gutter={[12, 12]} align="middle">
          <Col xs={24} md={12} lg={10}>
            <Input
              prefix={<Search size={16} className="text-muted-color me-1" />}
              placeholder={translateUI("Tìm kiếm theo tên vai trò, mã định danh hoặc mô tả...")}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              allowClear
              className="velica-form-input"
            />
          </Col>
          <Col xs={12} sm={6} md={6} lg={4}>
            <Select
              className="w-100"
              value={statusFilter}
              onChange={(val) => setStatusFilter(val)}
              options={[
                { label: translateUI("Tất cả trạng thái"), value: 'ALL' },
                { label: translateUI("Đang hoạt động"), value: 'ACTIVE' },
                { label: translateUI("Tạm ngừng"), value: 'INACTIVE' },
              ]}
            />
          </Col>
          <Col xs={12} sm={6} md={6} lg={4}>
            <Select
              className="w-100"
              value={typeFilter}
              onChange={(val) => setTypeFilter(val)}
              options={[
                { label: translateUI("Tất cả loại vai trò"), value: 'ALL' },
                { label: translateUI("Vai trò hệ thống"), value: 'SYSTEM' },
                { label: translateUI("Vai trò tùy chỉnh"), value: 'CUSTOM' },
              ]}
            />
          </Col>
          <Col xs={24} sm={12} md={6} lg={6} className="text-end">
            <Text type="secondary" className="text-xs">{translateUI("Hiển thị") + " "}<strong>{filteredRoles.length}</strong> / {roles.length} {translateUI("vai trò")}
            </Text>
          </Col>
        </Row>
      </Card>

      {/* Roles Table */}
      <RecordTable
          dataSource={filteredRoles}
          columns={columns}
          rowKey="id"
          pagination={{
            defaultPageSize: 8,
            showSizeChanger: true,
            pageSizeOptions: ['8', '15', '25'],
            showTotal: (total, [first, last]) => translateUI("Hiển thị {first}–{last} / {total} vai trò", { first, last, total }),
          }}
          scroll={{ x: 780 }}
        />

      {/* Create / Edit Drawer (Opening from the side for UX consistency) */}
      <Drawer
        title={
          <div className="d-flex items-center gap-2">
            <Shield size={18} className="text-brand-color" />
            <span>{editingRole ? translateUI("Chỉnh sửa thông tin vai trò") : translateUI("Tạo mới vai trò người dùng")}</span>
          </div>
        }
        open={isDrawerOpen}
        forceRender
        onClose={() => setIsDrawerOpen(false)}
        width={480}
        extra={
          <Space>
            <Button onClick={() => setIsDrawerOpen(false)} className="velica-btn-action">{translateUI("Hủy")}</Button>
            <Button type="primary" onClick={handleFormSubmit} className="velica-btn-primary">
              {editingRole ? translateUI("Lưu thay đổi") : translateUI("Tạo vai trò")}
            </Button>
          </Space>
        }
      >
        <Form form={form} layout="vertical" className="mt-2">
          <Form.Item
            name="name"
            label={translateUI("Tên vai trò")}
            rules={[{ required: true, message: translateUI("Vui lòng nhập tên vai trò!") }]}
          >
            <Input
              placeholder={translateUI("Vd: Cố vấn học tập (Academic Advisor)")}
              className="velica-form-input"
            />
          </Form.Item>

          <Form.Item
            name="code"
            label={translateUI("Mã vai trò (Role Code)")}
            rules={[
              { required: true, message: translateUI("Vui lòng nhập mã vai trò!") },
              {
                pattern: /^[A-Z0-9_]+$/,
                message: translateUI("Mã vai trò chỉ gồm chữ in hoa, số và dấu gạch dưới (Vd: ADVISOR, AUDITOR)"),
              },
            ]}
            extra={
              editingRole?.isSystem ? (
                <span className="text-xs text-muted-color">
                  {translateUI("Mã vai trò hệ thống mặc định được cố định để bảo toàn logic phần mềm.")}
                </span>
              ) : (
                <span className="text-xs text-muted-color">
                  {translateUI("Mã vai trò nên viết HOA, không dấu (Vd: ADVISOR, AUDITOR).")}
                </span>
              )
            }
          >
            <Input
              placeholder="Vd: ADVISOR"
              disabled={editingRole?.isSystem}
              onChange={(e) => {
                form.setFieldsValue({ code: e.target.value.toUpperCase() });
              }}
              className="velica-form-input font-mono uppercase"
            />
          </Form.Item>

          <Form.Item
            name="description"
            label={translateUI("Mô tả chức năng & phạm vi nhiệm vụ")}
          >
            <Input.TextArea
              rows={4}
              placeholder={translateUI("Mô tả tóm tắt mục đích và nhiệm vụ của vai trò này trong nhà trường...")}
              className="velica-form-input"
            />
          </Form.Item>

          <Form.Item
            name="status"
            label={translateUI("Trạng thái hoạt động")}
            initialValue="ACTIVE"
          >
            <Radio.Group>
              <Radio value="ACTIVE">
                <span className="text-success font-medium">{translateUI("Đang hoạt động (Active)")}</span>
              </Radio>
              <Radio value="INACTIVE" disabled={editingRole?.isSystem}>
                <span className="text-secondary-color">{translateUI("Tạm ngừng (Inactive)")}</span>
              </Radio>
            </Radio.Group>
          </Form.Item>
        </Form>
      </Drawer>
    </div>
  );
};
