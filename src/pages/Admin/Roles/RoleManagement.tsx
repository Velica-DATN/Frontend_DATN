import React, { useState, useEffect } from 'react';
import {
  Button,
  Space,
  Typography,
  Modal,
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
  Tooltip,
} from 'antd';
import { ActionTable as Table } from '@/components/velica/ActionTable/ActionTable';
import { PageBackBar } from '../../../components/velica/PageBackBar/PageBackBar';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';
import {
  Plus,
  Edit,
  Trash2,
  Shield,
  ShieldCheck,
  Users,
  Search,
  Lock,
  Layers,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  ROLE_STATUS_FILTER_CATALOG,
  ROLE_TYPE_FILTER_CATALOG,
} from '../../../constants/catalogConstants';
import { StatCard } from '../../../components/velica/StatCard/StatCard';
import { notifySuccess, notifyError } from '../../../utils/notify';
import { mockService } from '../../../api/mocks/mockService';
import { ROLE } from '../../../constants/roleConstants';
import { SystemRoleItem } from '../../../interfaces/velica.interfaces';

const { Title, Text } = Typography;

export const RoleManagement: React.FC = () => {
  const { t } = useTranslation();
  const [roles, setRoles] = useState<SystemRoleItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'SYSTEM' | 'CUSTOM'>('ALL');

  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<SystemRoleItem | null>(null);

  const [form] = Form.useForm();

  const loadRoles = async () => {
    setLoading(true);
    const data = await mockService.getRoles();
    setRoles(data);
    setLoading(false);
  };

  useEffect(() => {
    loadRoles();
  }, []);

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

  const handleDeleteRole = async (role: SystemRoleItem) => {
    if (role.isSystem) {
      notifyError(t('pages.roles.errCannotDeleteSystem'));
      return;
    }
    await mockService.deleteRole(role.id);
    notifySuccess(t('pages.roles.deleteSuccess', { name: role.name }));
    loadRoles();
  };

  const handleToggleStatus = async (role: SystemRoleItem) => {
    const newStatus = role.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    await mockService.updateRole(role.id, { status: newStatus });
    notifySuccess(
      t('pages.roles.toggleSuccess', {
        name: role.name,
        status: newStatus === 'ACTIVE' ? t('pages.roles.statusActive') : t('pages.roles.statusInactive'),
      })
    );
    loadRoles();
  };

  const handleFormSubmit = async () => {
    try {
      const values = await form.validateFields();
      const trimmedName = values.name.trim();
      const trimmedCode = values.code.trim().toUpperCase();

      if (!trimmedName) {
        notifyError(t('pages.roles.errNameRequired'));
        return;
      }
      if (!trimmedCode) {
        notifyError(t('pages.roles.errCodeRequired'));
        return;
      }

      // Check duplicate name
      const duplicateName = roles.find(
        (r) => r.name.toLowerCase() === trimmedName.toLowerCase() && r.id !== editingRole?.id
      );
      if (duplicateName) {
        notifyError(t('pages.roles.errDuplicateName', { name: trimmedName }));
        return;
      }

      // Check duplicate code
      const duplicateCode = roles.find(
        (r) => r.code.toUpperCase() === trimmedCode && r.id !== editingRole?.id
      );
      if (duplicateCode) {
        notifyError(t('pages.roles.errDuplicateCode', { code: trimmedCode }));
        return;
      }

      if (editingRole) {
        await mockService.updateRole(editingRole.id, {
          name: trimmedName,
          code: editingRole.isSystem ? editingRole.code : trimmedCode,
          description: values.description?.trim() || '',
          status: values.status || 'ACTIVE',
        });
        notifySuccess(t('pages.roles.updateSuccess'));
      } else {
        await mockService.createRole({
          name: trimmedName,
          code: trimmedCode,
          description: values.description?.trim() || '',
          status: values.status || 'ACTIVE',
          isSystem: false,
        });
        notifySuccess(t('pages.roles.createSuccess', { name: trimmedName }));
      }

      setIsDrawerOpen(false);
      loadRoles();
    } catch (err: any) {
      if (err && typeof err === 'object' && 'errorFields' in err && Array.isArray(err.errorFields) && err.errorFields.length > 0) {
        const firstErr = err.errorFields[0];
        message.error(firstErr?.errors?.[0] || t('pages.roles.saveError'));
        try {
          form.scrollToField(firstErr.name, { behavior: 'smooth', block: 'center', focus: true });
        } catch {
          // ignore
        }
        return;
      }
      notifyError(err, t('pages.roles.saveError'));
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
      title: t('common.stt'),
      key: 'stt',
      width: 60,
      align: 'center' as const,
      render: (_: unknown, __: unknown, idx: number) => (
        <span className="font-semibold text-xs text-secondary-color">#{idx + 1}</span>
      ),
    },
    {
      title: t('pages.roles.colName'),
      dataIndex: 'name',
      key: 'name',
      render: (name: string, record: SystemRoleItem) => {
        const displayName = record.isSystem
          ? record.code === ROLE.ADMIN
            ? t('pages.roles.sysAdminName')
            : record.code === ROLE.TEACHER
            ? t('pages.roles.sysTeacherName')
            : record.code === ROLE.STUDENT
            ? t('pages.roles.sysStudentName')
            : name
          : name;
        const displayDesc = record.isSystem
          ? record.code === ROLE.ADMIN
            ? t('pages.roles.sysAdminDesc')
            : record.code === ROLE.TEACHER
            ? t('pages.roles.sysTeacherDesc')
            : record.code === ROLE.STUDENT
            ? t('pages.roles.sysStudentDesc')
            : record.description
          : record.description;
        return (
          <div className="overflow-hidden min-w-0">
            <div className="d-flex items-center gap-2">
              <span className="font-semibold text-base text-brand-color">{displayName}</span>
              {record.isSystem ? (
                <Tag color="cyan" className="velica-tag-pill font-medium">
                  {t('pages.roles.systemDefaultTag')}
                </Tag>
              ) : (
                <Tag color="purple" className="velica-tag-pill font-medium">
                  {t('pages.roles.customTag')}
                </Tag>
              )}
            </div>
            <div className="text-secondary-color text-xs mt-1 leading-normal text-truncate" title={displayDesc}>
              {displayDesc}
            </div>
          </div>
        );
      },
    },
    {
      title: t('pages.roles.colCode'),
      dataIndex: 'code',
      key: 'code',
      width: 140,
      render: (code: string) => (
        <Tag color="blue" className="font-mono font-semibold px-2 py-0.5 text-xs m-0">
          {code}
        </Tag>
      ),
    },
    {
      title: t('pages.roles.colUserCount'),
      dataIndex: 'userCount',
      key: 'userCount',
      width: 140,
      align: 'center' as const,
      render: (count: number) => (
        <span className="text-xs font-semibold text-primary-color">
          {t('pages.roles.accountsCount', { count: count.toLocaleString() })}
        </span>
      ),
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 130,
      render: (status: 'ACTIVE' | 'INACTIVE', record: SystemRoleItem) => (
        <Tooltip title={record.isSystem ? t('pages.roles.systemAlwaysActiveTip') : t('pages.roles.toggleStatusTip')}>
          <Tag
            color={status === 'ACTIVE' ? 'success' : 'default'}
            className={`velica-tag-pill font-medium m-0 ${!record.isSystem ? 'cursor-pointer select-none' : ''}`}
            onClick={() => {
              if (!record.isSystem) {
                handleToggleStatus(record);
              }
            }}
          >
            {status === 'ACTIVE' ? t('pages.roles.statusActive') : t('pages.roles.statusInactive')}
          </Tag>
        </Tooltip>
      ),
    },
    {
      title: t('common.createdAt'),
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 110,
      render: (date: string) => <span className="font-mono text-xs text-muted-color">{date}</span>,
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 100,
      fixed: 'right' as const,
      align: 'right' as const,
      render: (_: unknown, record: SystemRoleItem) => (
        <Button
          size="small"
          onClick={() => handleOpenEdit(record)}
        >
          {t('common.edit')}
        </Button>
      ),
    },
  ];

  return (
    <div className="animate-fade-in pb-5">
      <PageBackBar
        fallbackTo={ROUTE_PATHS.ADMIN.DASHBOARD}
        extra={
          <Button
            type="primary"
            icon={<Plus size={16} />}
            onClick={handleOpenCreate}
            className="velica-btn-primary"
          >
            {t('pages.roles.createBtn')}
          </Button>
        }
      />

      {/* Page Header */}
      <div className="velica-page-header">
        <div className="velica-page-header-start">
          <Title level={4} className="velica-page-title">
            {t('pages.roles.title')}
          </Title>
        </div>
      </div>

      {/* Metrics Row (K12Online StatCards) */}
      <Row gutter={[16, 16]} className="mb-4">
        <Col xs={12} sm={6}>
          <StatCard
            title={t('pages.roles.statTotalTitle')}
            value={totalRoles}
            accent="blue"
            subtext={t('pages.roles.statTotalSub')}
          />
        </Col>
        <Col xs={12} sm={6}>
          <StatCard
            title={t('pages.roles.statSystemTitle')}
            value={systemRolesCount}
            accent="purple"
            subtext={t('pages.roles.statSystemSub')}
          />
        </Col>
        <Col xs={12} sm={6}>
          <StatCard
            title={t('pages.roles.statCustomTitle')}
            value={customRolesCount}
            accent="orange"
            subtext={t('pages.roles.statCustomSub')}
          />
        </Col>
        <Col xs={12} sm={6}>
          <StatCard
            title={t('pages.roles.statUsersTitle')}
            value={totalUsersAssigned.toLocaleString()}
            accent="green"
            subtext={t('pages.roles.statUsersSub')}
          />
        </Col>
      </Row>

      {/* Filter Bar */}
      <div className="velica-filter-toolbar mb-3">
        <Row gutter={[12, 12]} align="middle" className="w-100">
          <Col xs={24} md={12} lg={10}>
            <Input
              prefix={<Search size={16} className="text-muted-color me-1" />}
              placeholder={t('pages.roles.searchPlaceholder')}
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
              options={ROLE_STATUS_FILTER_CATALOG.map((item) => ({
                value: item.value,
                label: t(item.labelKey),
              }))}
            />
          </Col>
          <Col xs={12} sm={6} md={6} lg={4}>
            <Select
              className="w-100"
              value={typeFilter}
              onChange={(val) => setTypeFilter(val)}
              options={ROLE_TYPE_FILTER_CATALOG.map((item) => ({
                value: item.value,
                label: t(item.labelKey),
              }))}
            />
          </Col>
          <Col xs={24} sm={12} md={6} lg={6} className="text-end">
            <Text type="secondary" className="text-xs">
              {t('pages.roles.showingCount', { count: filteredRoles.length, total: roles.length })}
            </Text>
          </Col>
        </Row>
      </div>

      {/* Roles Table */}
      <div className="velica-table-container">
        <Table
          dataSource={filteredRoles}
          columns={columns}
          rowKey="id"
          onRowView={(record) => handleOpenEdit(record)}
          rowContextMenu={(record) => [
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
            ...(!record.isSystem
              ? [
                  {
                    key: 'toggle',
                    label: record.status === 'ACTIVE' ? t('pages.roles.ctxPause') : t('pages.roles.ctxActivate'),
                    onClick: () => handleToggleStatus(record),
                  },
                  {
                    key: 'delete',
                    label: t('common.delete'),
                    danger: true,
                    dividerBefore: true,
                    onClick: () => {
                      Modal.confirm({
                        centered: true,
                        title: t('pages.roles.deleteConfirmTitle'),
                        content:
                          record.userCount > 0
                            ? t('pages.roles.deleteConfirmWithUsers', { name: record.name, count: record.userCount })
                            : t('pages.roles.deleteConfirmEmpty', { name: record.name }),
                        okText: t('common.delete'),
                        cancelText: t('common.cancel'),
                        okButtonProps: { danger: true },
                        onOk: () => handleDeleteRole(record),
                      });
                    },
                  },
                ]
              : []),
          ]}
          pagination={{
            pageSize: 8,
            showSizeChanger: true,
            pageSizeOptions: ['8', '15', '25'],
            showTotal: (total, range) => t('pages.roles.showingFooter', { start: range[0], end: range[1], total }),
          }}
          scroll={{ x: 900 }}
        />
      </div>

      {/* Create / Edit Slide-Over Drawer */}
      <Drawer
        title={editingRole ? t('pages.roles.modalEditTitle') : t('pages.roles.modalCreateTitle')}
        open={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        maskClosable={false}
        width={480}
        footer={
          <div className="d-flex items-center justify-between w-full">
            <div>
              {editingRole && !editingRole.isSystem && (
                <Popconfirm
                  title={t('pages.roles.deleteConfirmTitle')}
                  description={
                    editingRole.userCount > 0
                      ? t('pages.roles.deleteConfirmWithUsers', { name: editingRole.name, count: editingRole.userCount })
                      : t('pages.roles.deleteConfirmEmpty', { name: editingRole.name })
                  }
                  onConfirm={() => {
                    handleDeleteRole(editingRole);
                    setIsDrawerOpen(false);
                  }}
                  okText={t('pages.roles.deleteRoleOk')}
                  cancelText={t('common.cancel')}
                  okButtonProps={{ danger: true }}
                >
                  <Button danger>{t('common.delete')}</Button>
                </Popconfirm>
              )}
            </div>
            <Space>
              <Button onClick={() => setIsDrawerOpen(false)} className="velica-btn-action">
                {t('common.cancel')}
              </Button>
              <Button type="primary" onClick={handleFormSubmit} className="velica-btn-primary">
                {editingRole ? t('common.save') : t('pages.roles.createRoleSubmitBtn')}
              </Button>
            </Space>
          </div>
        }
      >
        <Form form={form} layout="vertical" className="mt-2">
          <Form.Item
            name="name"
            label={t('pages.roles.nameLabel')}
            rules={[{ required: true, message: t('pages.roles.errNameRequired') }]}
          >
            <Input
              placeholder={t('pages.roles.namePlaceholder')}
              className="velica-form-input"
            />
          </Form.Item>

          <Form.Item
            name="code"
            label={t('pages.roles.codeLabel')}
            rules={[
              { required: true, message: t('pages.roles.errCodeRequired') },
              {
                pattern: /^[A-Z0-9_]+$/,
                message: t('pages.roles.codePatternMsg'),
              },
            ]}
            extra={
              editingRole?.isSystem ? (
                <span className="text-xs text-muted-color">
                  {t('pages.roles.codeSystemExtra')}
                </span>
              ) : (
                <span className="text-xs text-muted-color">
                  {t('pages.roles.codeCustomExtra')}
                </span>
              )
            }
          >
            <Input
              placeholder={t('pages.roles.codePlaceholder')}
              disabled={editingRole?.isSystem}
              onChange={(e) => {
                form.setFieldsValue({ code: e.target.value.toUpperCase() });
              }}
              className="velica-form-input font-mono uppercase"
            />
          </Form.Item>

          <Form.Item
            name="description"
            label={t('pages.roles.descLabel')}
          >
            <Input.TextArea
              rows={4}
              placeholder={t('pages.roles.descPlaceholder')}
              className="velica-form-input"
            />
          </Form.Item>

          <Form.Item
            name="status"
            label={t('pages.roles.statusLabel')}
            initialValue="ACTIVE"
          >
            <Radio.Group>
              <Radio value="ACTIVE">
                <span className="text-success font-medium">{t('pages.roles.radioActive')}</span>
              </Radio>
              <Radio value="INACTIVE" disabled={editingRole?.isSystem}>
                <span className="text-secondary-color">{t('pages.roles.radioInactive')}</span>
              </Radio>
            </Radio.Group>
          </Form.Item>
        </Form>
      </Drawer>
    </div>
  );
};
