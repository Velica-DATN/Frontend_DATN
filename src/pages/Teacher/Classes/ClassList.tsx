import React, { useState, useEffect } from 'react';
import {
  Button,
  Space,
  Typography,
  Form,
  Input,
  Select,
  Popconfirm,
  Tag,
  Row,
  Col,
  Segmented,
  Modal,
  Drawer,
  Tooltip,
  Dropdown,
  message,
} from 'antd';
import { ActionTable as Table } from '@/components/velica/ActionTable/ActionTable';
import {
  Plus,
  Users,
  BarChart2,
  Trash2,
  Edit,
  LayoutGrid,
  List as ListIcon,
  GraduationCap,
  BookOpen,
  AlertTriangle,
  MoreVertical,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { mockService } from '../../../api/mocks/mockService';
import { notifySuccess, notifyError } from '../../../utils/notify';
import { ClassRoom, Syllabus } from '../../../interfaces/velica.interfaces';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';
import { FilterBar } from '../../../components/velica/FilterBar/FilterBar';
import { PageBackBar } from '../../../components/velica/PageBackBar/PageBackBar';

const { Title, Text } = Typography;

export const ClassList: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [classes, setClasses] = useState<ClassRoom[]>([]);
  const [syllabi, setSyllabi] = useState<Syllabus[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingClass, setEditingClass] = useState<ClassRoom | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(8);

  const [form] = Form.useForm();

  const loadData = async () => {
    setLoading(true);
    const [clsList, sylList] = await Promise.all([
      mockService.getClasses(),
      mockService.getSyllabi(),
    ]);
    setClasses(clsList);
    setSyllabi(sylList);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleOpenCreate = () => {
    setEditingClass(null);
    form.resetFields();
    setIsModalOpen(true);
  };

  const handleOpenEdit = (cls: ClassRoom) => {
    setEditingClass(cls);
    form.setFieldsValue({
      code: cls.code,
      name: cls.name,
      description: cls.description,
      term: cls.term,
      syllabusId: cls.syllabusId,
    });
    setIsModalOpen(true);
  };

  const handleFormSubmit = async () => {
    try {
      const values = await form.validateFields();
      const currentUser = mockService.getCurrentUser();
      const syl = syllabi.find((s) => s.id === values.syllabusId);

      if (editingClass) {
        await mockService.updateClass(editingClass.id, {
          ...values,
          syllabusName: syl?.name,
        });
        notifySuccess(t('pages.teacherClasses.updateSuccess'));
      } else {
        await mockService.createClass({
          ...values,
          teacherId: currentUser.id,
          teacherName: currentUser.fullName,
          syllabusName: syl?.name,
        });
        notifySuccess(t('pages.teacherClasses.createSuccess'));
      }
      setIsModalOpen(false);
      loadData();
    } catch (err: any) {
      if (err && typeof err === 'object' && 'errorFields' in err && Array.isArray(err.errorFields) && err.errorFields.length > 0) {
        const firstErr = err.errorFields[0];
        message.error(firstErr?.errors?.[0] || t('pages.teacherClasses.saveErr'));
        try {
          form.scrollToField(firstErr.name, { behavior: 'smooth', block: 'center', focus: true });
        } catch {
          // ignore
        }
        return;
      }
      notifyError(err, t('pages.teacherClasses.saveErr'));
    }
  };

  const [activeTab, setActiveTab] = useState<'active' | 'archived'>('active');

  const handleDelete = async (cls: ClassRoom) => {
    if (cls.memberCount > 0 || cls.assessmentCount > 0) {
      Modal.confirm({
        title: t('pages.teacherClasses.softDeleteTitle', { name: cls.name }),
        content: (
          <div>
            <p>{t('pages.teacherClasses.softDeleteStats', { members: cls.memberCount, assessments: cls.assessmentCount })}</p>
            <p className="text-muted-color">
              {t('pages.teacherClasses.softDeleteDesc')}
            </p>
          </div>
        ),
        okText: t('pages.teacherClasses.softDeleteOk'),
        okButtonProps: { danger: true },
        cancelText: t('common.cancel'),
        onOk: async () => {
          try {
            await mockService.deleteClass(cls.id);
            notifySuccess(t('pages.teacherClasses.softDeleteSuccess', { code: cls.code }));
            loadData();
          } catch (err) {
            notifyError(err, t('pages.teacherClasses.softDeleteErr'));
          }
        },
      });
    } else {
      Modal.confirm({
        title: t('pages.teacherClasses.hardDeleteTitle', { name: cls.name }),
        content: t('pages.teacherClasses.hardDeleteDesc'),
        okText: t('pages.teacherClasses.hardDeleteOk'),
        okButtonProps: { danger: true },
        cancelText: t('common.cancel'),
        onOk: async () => {
          try {
            await mockService.deleteClass(cls.id, true);
            notifySuccess(t('pages.teacherClasses.hardDeleteSuccess'));
            loadData();
          } catch (err) {
            notifyError(err, t('pages.teacherClasses.hardDeleteErr'));
          }
        },
      });
    }
  };

  const handleRestore = async (cls: ClassRoom) => {
    try {
      await mockService.restoreClass(cls.id);
      notifySuccess(t('pages.teacherClasses.restoreSuccess', { code: cls.code }));
      loadData();
    } catch (err) {
      notifyError(err, t('pages.teacherClasses.restoreErr'));
    }
  };

  const filteredClasses = classes
    .filter((c) => (activeTab === 'active' ? !c.isDeleted : !!c.isDeleted))
    .filter(
      (c) =>
        c.name.toLowerCase().includes(search.toLowerCase()) ||
        c.code.toLowerCase().includes(search.toLowerCase())
    );

  const columns = [
    {
      title: t('common.stt'),
      key: 'stt',
      width: 60,
      align: 'center' as const,
      render: (_: unknown, __: unknown, idx: number) => (
        <span className="font-semibold text-xs text-secondary-color">
          #{(page - 1) * pageSize + idx + 1}
        </span>
      ),
    },
    {
      title: t('pages.teacherClasses.colCode'),
      dataIndex: 'code',
      key: 'code',
      width: 120,
      render: (code: string, record: ClassRoom) => (
        <Space>
          <Tag color="geekblue" className="font-semibold">{code}</Tag>
          {record.isDeleted && <Tag color="error">{t('pages.teacherClasses.softDeletedTag')}</Tag>}
        </Space>
      ),
    },
    {
      title: t('pages.teacherClasses.colName'),
      dataIndex: 'name',
      key: 'name',
      ellipsis: true,
      render: (name: string, record: ClassRoom) => (
        <div className="overflow-hidden min-w-0">
          <Text strong className="velica-cell-title text-truncate d-block" title={name}>{name}</Text>
          {record.description && (
            <Text type="secondary" className="velica-cell-desc text-truncate d-block" title={record.description}>{record.description}</Text>
          )}
        </div>
      ),
    },
    {
      title: t('pages.teacherClasses.colSyllabus'),
      dataIndex: 'syllabusName',
      key: 'syllabusName',
      width: 240,
      ellipsis: true,
      render: (name: string) => (
        <span className="velica-cell-title text-brand-color text-truncate d-block" title={name || t('pages.teacherClasses.unassigned')}>
          {name || t('pages.teacherClasses.unassigned')}
        </span>
      ),
    },
    {
      title: t('pages.teacherClasses.colStudents'),
      dataIndex: 'memberCount',
      key: 'memberCount',
      width: 120,
      align: 'center' as const,
      render: (count: number) => <span>{t('pages.teacherClasses.studentCount', { count })}</span>,
    },
    {
      title: t('pages.teacherClasses.colMainActions'),
      key: 'action',
      width: 235,
      fixed: 'right' as const,
      align: 'right' as const,
      render: (_: unknown, record: ClassRoom) => (
        <Space size={6}>
          {!record.isDeleted ? (
            <>
              <Button
                type="primary"
                size="small"
                onClick={() => navigate(ROUTE_PATHS.TEACHER.CLASS_DETAIL.replace(':id', record.id))}
                className="velica-btn-primary"
              >
                {t('pages.teacherClasses.enterClass')}
              </Button>
              <Dropdown
                menu={{
                  items: [
                    {
                      key: 'analytics',
                      icon: <BarChart2 size={14} className="text-success-color" />,
                      label: t('pages.teacherClasses.analyticsTooltip'),
                      onClick: () => navigate(`${ROUTE_PATHS.TEACHER.CLASS_DETAIL.replace(':id', record.id)}?tab=analytics`),
                    },
                    {
                      key: 'edit',
                      icon: <Edit size={14} />,
                      label: t('pages.teacherClasses.editTooltip'),
                      onClick: () => handleOpenEdit(record),
                    },
                    { type: 'divider' as const },
                    {
                      key: 'delete',
                      danger: true,
                      icon: <Trash2 size={14} />,
                      label: t('pages.teacherClasses.deleteOrArchiveTooltip'),
                      onClick: () => handleDelete(record),
                    },
                  ],
                }}
                trigger={['click']}
              >
                <Button type="text" size="small" icon={<MoreVertical size={16} />} />
              </Dropdown>
            </>
          ) : (
            <Button
              type="primary"
              size="small"
              onClick={() => handleRestore(record)}
            >
              {t('pages.teacherClasses.restoreTooltip')}
            </Button>
          )}
        </Space>
      ),
    },
  ];

  return (
    <div className="animate-fade-in">
      <PageBackBar
        fallbackTo={ROUTE_PATHS.TEACHER.SYLLABUS}
        extra={
          <Button
            type="primary"
            icon={<Plus size={16} />}
            onClick={handleOpenCreate}
            className="velica-btn-primary"
          >
            {t('pages.teacherClasses.createBtn')}
          </Button>
        }
      />

      <div className="velica-page-header">
        <div className="velica-page-header-start">
          <h2 className="velica-page-title">
            {t('pages.teacherClasses.title')}
          </h2>
        </div>
      </div>

      {/* Filter and View Mode Switcher */}
      <div className="velica-filter-toolbar">
        <div className="velica-filter-search">
          <FilterBar
            placeholder={t('classroom.searchPlaceholder')}
            onSearchChange={setSearch}
          />
        </div>

        {/* Status Tab & View mode toggle */}
        <div className="d-flex items-center gap-2 flex-wrap">
          <Segmented
            value={activeTab}
            onChange={(val) => setActiveTab(val as 'active' | 'archived')}
            options={[
              { label: t('classroom.activeTab'), value: 'active' },
              { label: t('classroom.archivedTab'), value: 'archived' },
            ]}
          />
          <Segmented
            value={viewMode}
            onChange={(val) => setViewMode(val as 'grid' | 'table')}
            options={[
              {
                label: (
                  <span className="d-inline-flex items-center gap-1 font-semibold">
                    <LayoutGrid size={15} /> {t('classroom.gridView')}
                  </span>
                ),
                value: 'grid',
              },
              {
                label: (
                  <span className="d-inline-flex items-center gap-1 font-semibold">
                    <ListIcon size={15} /> {t('classroom.tableView')}
                  </span>
                ),
                value: 'table',
              },
            ]}
          />
        </div>
      </div>

      {/* View Mode: Card Grid (K12Online Course Tile Style) */}
      {viewMode === 'grid' ? (
        <Row gutter={[20, 20]}>
          {filteredClasses.map((cls, idx) => {
            const coverVariant = idx % 4 === 0 ? '' : `velica-course-cover-${idx % 4}`;
            return (
              <Col xs={24} md={12} xl={8} key={cls.id}>
                <div className="velica-course-card">
                  {/* K12Online Course Card Cover Banner */}
                  <div className={`velica-course-cover ${coverVariant}`}>
                    <div className="velica-course-cover-top">
                      <span className="velica-course-cover-code">{cls.code}</span>
                      <span className="velica-course-cover-term">{cls.term || t('pages.teacherClasses.defaultTerm')}</span>
                    </div>
                  </div>

                  {/* Course Body */}
                  <div className="velica-course-body">
                    <div>
                      <h3 className="velica-course-name" title={cls.name}>
                        {cls.name}
                      </h3>

                      {/* Syllabus Info */}
                      <div
                        className="velica-course-syllabus-pill cursor-pointer hover-text-brand"
                        onClick={() => navigate(`${ROUTE_PATHS.TEACHER.CLASS_DETAIL.replace(':id', cls.id)}?tab=syllabus`)}
                        title={t('pages.teacherClasses.viewSyllabusTooltip')}
                      >
                        <span className="velica-course-syllabus-title">
                          {cls.syllabusName || t('pages.teacherClasses.noSyllabusLinked')}
                        </span>
                      </div>

                      <p className="velica-course-desc">
                        {cls.description || t('pages.teacherClasses.defaultCardDesc')}
                      </p>

                      {/* Course Stats */}
                      <div className="velica-course-stats-grid">
                        <div>
                          <div className="velica-course-stat-val">{cls.memberCount ?? 0}</div>
                          <div className="velica-course-stat-lbl">{t('pages.teacherClasses.studentsLabel')}</div>
                        </div>
                        <div>
                          <div className="velica-course-stat-val-brand">{cls.assessmentCount ?? 0}</div>
                          <div className="velica-course-stat-lbl">{t('pages.teacherClasses.assessmentsLabel')}</div>
                        </div>
                      </div>
                    </div>

                    {/* Action Footer */}
                    <div className="velica-course-actions-footer">
                      {!cls.isDeleted ? (
                        <>
                          <Button
                            type="primary"
                            onClick={() => navigate(ROUTE_PATHS.TEACHER.CLASS_DETAIL.replace(':id', cls.id))}
                            className="velica-btn-primary flex-1"
                          >
                            {t('pages.teacherClasses.enterClass')}
                          </Button>
                          <Tooltip title={t('pages.teacherClasses.analyticsCardTooltip')}>
                            <Button
                              icon={<BarChart2 size={15} />}
                              onClick={() => navigate(`${ROUTE_PATHS.TEACHER.CLASS_DETAIL.replace(':id', cls.id)}?tab=analytics`)}
                              className="velica-btn-action"
                            />
                          </Tooltip>
                          <Tooltip title={t('pages.teacherClasses.editTooltip')}>
                            <Button
                              icon={<Edit size={15} />}
                              onClick={() => handleOpenEdit(cls)}
                              className="velica-btn-action"
                            />
                          </Tooltip>
                          <Tooltip title={t('pages.teacherClasses.softDeleteTooltip')}>
                            <Button
                              icon={<Trash2 size={15} />}
                              danger
                              onClick={() => handleDelete(cls)}
                              className="velica-btn-action"
                            />
                          </Tooltip>
                        </>
                      ) : (
                        <Button
                          type="primary"
                          onClick={() => handleRestore(cls)}
                          className="flex-1"
                        >
                          {t('pages.teacherClasses.restoreTooltip')}
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              </Col>
            );
          })}
        </Row>
      ) : (
        /* View Mode: Table */
        <div className="velica-table-container">
          <Table
            dataSource={filteredClasses}
            columns={columns}
            rowKey="id"
            loading={loading}
            onRowView={(record) =>
              navigate(ROUTE_PATHS.TEACHER.CLASS_DETAIL.replace(':id', record.id))
            }
            rowContextMenu={(record) =>
              !record.isDeleted
                ? [
                    {
                      key: 'view',
                      label: t('pages.teacherClasses.enterOrViewClass'),
                      onClick: () =>
                        navigate(ROUTE_PATHS.TEACHER.CLASS_DETAIL.replace(':id', record.id)),
                    },
                    {
                      key: 'edit',
                      label: t('pages.teacherClasses.editTooltip'),
                      onClick: () => handleOpenEdit(record),
                    },
                    {
                      key: 'analytics',
                      label: t('pages.teacherClasses.analyticsTooltip'),
                      onClick: () =>
                        navigate(
                          `${ROUTE_PATHS.TEACHER.CLASS_DETAIL.replace(':id', record.id)}?tab=analytics`
                        ),
                    },
                    {
                      key: 'delete',
                      label: t('pages.teacherClasses.deleteOrArchiveTooltip'),
                      danger: true,
                      dividerBefore: true,
                      onClick: () => handleDelete(record),
                    },
                  ]
                : [
                    {
                      key: 'view',
                      label: t('pages.teacherClasses.viewClassDetails'),
                      onClick: () =>
                        navigate(ROUTE_PATHS.TEACHER.CLASS_DETAIL.replace(':id', record.id)),
                    },
                    {
                      key: 'restore',
                      label: t('pages.teacherClasses.restoreTooltip'),
                      onClick: () => handleRestore(record),
                    },
                  ]
            }
            pagination={{
              current: page,
              pageSize: pageSize,
              showSizeChanger: true,
              pageSizeOptions: ['8', '15', '25', '50'],
              showTotal: (total, range) => t('pages.teacherClasses.showingFooter', { start: range[0], end: range[1], total }),
              onChange: (p, ps) => {
                setPage(p);
                setPageSize(ps);
              },
            }}
            scroll={{ x: 1000 }}
          />
        </div>
      )}

      {/* Slide-Over Drawer Create/Edit Class */}
      <Drawer
        title={
          editingClass ? t('pages.teacherClasses.editModalTitle') : t('pages.teacherClasses.createModalTitle')
        }
        open={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        maskClosable={false}
        width={520}
        footer={
          <div className="d-flex justify-end gap-2">
            <Button onClick={() => setIsModalOpen(false)} className="velica-btn-action">
              {t('common.cancel')}
            </Button>
            <Button
              type="primary"
              onClick={handleFormSubmit}
              className="velica-btn-primary"
            >
              {editingClass ? t('pages.teacherClasses.saveChangesBtn') : t('pages.teacherClasses.createSubmitBtn')}
            </Button>
          </div>
        }
      >
        {editingClass && (editingClass.memberCount > 0 || editingClass.assessmentCount > 0) && (
          <div className="p-3 bg-amber-50 border border-amber-200 rounded-3 mb-3 text-xs text-amber-900 leading-relaxed">
            <div className="font-bold d-flex items-center gap-1.5 mb-1 text-amber-950">
              <AlertTriangle size={14} className="text-amber-600" />
              {t('pages.teacherClasses.editBusinessNoteTitle')}
            </div>
            {t('pages.teacherClasses.editBusinessStats', { members: editingClass.memberCount, assessments: editingClass.assessmentCount })}{' '}
            {t('pages.teacherClasses.editBusinessImpact')}
          </div>
        )}

        <Form form={form} layout="vertical" className="velica-drawer-form">
          <Form.Item
            name="code"
            label={t('pages.teacherClasses.codeLabel')}
            rules={[{ required: true, message: t('pages.teacherClasses.codeReq') }]}
          >
            <Input placeholder={t('pages.teacherClasses.codePlaceholder')} />
          </Form.Item>

          <Form.Item
            name="name"
            label={t('pages.teacherClasses.nameLabel')}
            rules={[{ required: true, message: t('pages.teacherClasses.nameReq') }]}
          >
            <Input placeholder={t('pages.teacherClasses.namePlaceholder')} />
          </Form.Item>

          <Form.Item
            name="syllabusId"
            label={t('pages.teacherClasses.syllabusLabel')}
            rules={[{ required: true, message: t('pages.teacherClasses.syllabusReq') }]}
          >
            <Select placeholder={t('pages.teacherClasses.syllabusPlaceholder')}>
              {syllabi.map((s) => (
                <Select.Option key={s.id} value={s.id}>
                  {s.code} - {s.name}
                </Select.Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item name="description" label={t('pages.teacherClasses.descLabel')}>
            <Input.TextArea rows={3} placeholder={t('pages.teacherClasses.descPlaceholder')} />
          </Form.Item>
        </Form>
      </Drawer>
    </div>
  );
};
