import React, { useState, useEffect } from 'react';
import {
  Button,
  Space,
  Typography,
  Modal,
  Drawer,
  Form,
  Input,
  InputNumber,
  Select,
  Tag,
  Card,
  Segmented,
  Row,
  Col,
  Tooltip,
} from 'antd';
import { ActionTable as Table } from '@/components/velica/ActionTable/ActionTable';
import { Plus, Eye, Edit, Trash2, BookOpen, Layers, LayoutGrid, ListFilter } from 'lucide-react';
import { PageBackBar } from '../../../components/velica/PageBackBar/PageBackBar';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { mockService } from '../../../api/mocks/mockService';
import { notifySuccess, notifyError } from '../../../utils/notify';
import { Syllabus } from '../../../interfaces/velica.interfaces';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';
import { ROLE } from '../../../constants/roleConstants';
import { SYLLABUS_ASSESSMENT_CATEGORY_CATALOG } from '../../../constants/catalogConstants';
import { FilterBar } from '../../../components/velica/FilterBar/FilterBar';

const { Title, Text } = Typography;

export const SyllabusList: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const isStudent = mockService.getCurrentRole() === ROLE.STUDENT;
  const detailRoute = (sylId: string) =>
    (isStudent ? ROUTE_PATHS.STUDENT.SYLLABUS_DETAIL : ROUTE_PATHS.TEACHER.SYLLABUS_DETAIL).replace(':id', sylId);
  const [syllabi, setSyllabi] = useState<Syllabus[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSyllabus, setEditingSyllabus] = useState<Syllabus | null>(null);
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');

  const [form] = Form.useForm();

  const loadData = async () => {
    setLoading(true);
    const [data, classes] = await Promise.all([
      mockService.getSyllabi(),
      isStudent ? mockService.getClasses() : Promise.resolve([]),
    ]);
    if (isStudent) {
      const enrolledSyllabusIds = new Set(classes.filter((c) => !c.isDeleted).map((c) => c.syllabusId));
      setSyllabi(enrolledSyllabusIds.size > 0 ? data.filter((s) => enrolledSyllabusIds.has(s.id)) : data);
    } else {
      setSyllabi(data);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleOpenCreate = () => {
    navigate(ROUTE_PATHS.TEACHER.SYLLABUS_CREATE);
  };

  const handleOpenEdit = (syl: Syllabus) => {
    navigate(ROUTE_PATHS.TEACHER.SYLLABUS_EDIT.replace(':id', syl.id));
  };

  const handleFormSubmit = async () => {
    try {
      const values = await form.validateFields();
      if (editingSyllabus) {
        await mockService.updateSyllabus(editingSyllabus.id, values);
        notifySuccess(t('pages.teacherSyllabus.updateSuccess'));
      } else {
        await mockService.createSyllabus(values);
        notifySuccess(t('pages.teacherSyllabus.createSuccess'));
      }
      setIsModalOpen(false);
      loadData();
    } catch (err) {
      if (err && typeof err === 'object' && 'errorFields' in err) return;
      notifyError(err, t('pages.teacherSyllabus.saveErr'));
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await mockService.deleteSyllabus(id);
      notifySuccess(t('pages.teacherSyllabus.deleteSuccess'));
      loadData();
    } catch (err) {
      notifyError(err, t('pages.teacherSyllabus.deleteErr'));
    }
  };

  const filteredSyllabi = syllabi.filter(
    (s) =>
      s.name.toLowerCase().includes(search.toLowerCase()) ||
      s.code.toLowerCase().includes(search.toLowerCase())
  );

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
      title: t('pages.teacherSyllabus.colCode'),
      dataIndex: 'code',
      key: 'code',
      width: 130,
      render: (code: string) => <Tag color="blue" className="font-semibold">{code}</Tag>,
    },
    {
      title: t('pages.teacherSyllabus.colName'),
      dataIndex: 'name',
      key: 'name',
      ellipsis: true,
      render: (name: string, record: Syllabus) => (
        <div
          className="cursor-pointer overflow-hidden min-w-0"
          onClick={() => navigate(detailRoute(record.id))}
        >
          <Tooltip title={name} placement="topLeft">
            <span className="velica-cell-title hover:text-brand-color d-block truncate font-semibold">{name}</span>
          </Tooltip>
          <Tooltip title={record.description} placement="topLeft">
            <span className="velica-cell-desc text-muted-color d-block truncate">{record.description}</span>
          </Tooltip>
        </div>
      ),
    },
    {
      title: t('pages.teacherSyllabus.colLessons'),
      dataIndex: 'lessonCount',
      key: 'lessonCount',
      width: 130,
      align: 'center' as const,
      render: (count: number) => (
        <span className="text-xs font-medium text-secondary-color">{t('pages.teacherSyllabus.lessonCountUnit', { count })}</span>
      ),
    },
    {
      title: t('pages.teacherSyllabus.colClos'),
      dataIndex: 'learningObjectives',
      key: 'learningObjectives',
      width: 190,
      render: (clos: Syllabus['learningObjectives']) => (
        <Space size={4} wrap>
          {clos?.map((c) => (
            <Tag key={c.id || c.code} color="cyan">
              {c.code}
            </Tag>
          ))}
        </Space>
      ),
    },
    ...(isStudent
      ? []
      : [
          {
            title: t('common.actions'),
            key: 'action',
            width: 185,
            fixed: 'right' as const,
            align: 'right' as const,
            render: (_: unknown, record: Syllabus) => (
              <Button size="small" onClick={() => handleOpenEdit(record)}>
                {t('common.edit')}
              </Button>
            ),
          },
        ]),
  ];

  return (
    <div className="animate-fade-in">
      <PageBackBar
        fallbackTo={isStudent ? ROUTE_PATHS.STUDENT.CLASSES : ROUTE_PATHS.TEACHER.CLASSES}
        extra={
          !isStudent ? (
            <Button
              type="primary"
              icon={<Plus size={16} />}
              onClick={handleOpenCreate}
              className="velica-btn-primary"
            >
              {t('pages.teacherSyllabus.createBtn')}
            </Button>
          ) : undefined
        }
      />

      <div className="velica-page-header">
        <div className="velica-page-header-start">
          <h1 className="velica-page-title">
            {isStudent ? t('nav.studentSyllabus') : t('pages.teacherSyllabus.title')}
          </h1>
        </div>
      </div>

      <div className="velica-filter-toolbar">
        <div className="velica-filter-search">
          <FilterBar
            placeholder={t('syllabus.searchPlaceholder')}
            onSearchChange={setSearch}
          />
        </div>
        <Segmented
          value={viewMode}
          onChange={(val) => setViewMode(val as 'cards' | 'table')}
          options={[
            {
              label: t('syllabus.cardView'),
              value: 'cards',
              icon: <LayoutGrid size={15} className="d-inline mr-1 align-middle" />,
            },
            {
              label: t('syllabus.tableView'),
              value: 'table',
              icon: <ListFilter size={15} className="d-inline mr-1 align-middle" />,
            },
          ]}
        />
      </div>

      {viewMode === 'cards' ? (
        <Row gutter={[20, 20]} className="mb-6">
          {filteredSyllabi.map((syl, idx) => {
            const coverVariant = idx % 4 === 0 ? '' : `velica-course-cover-${idx % 4}`;
            return (
              <Col xs={24} md={12} xl={8} key={syl.id}>
                <div className="velica-course-card">
                  <div
                    className={`velica-course-cover cursor-pointer ${coverVariant}`}
                    onClick={() => navigate(detailRoute(syl.id))}
                  >
                    <div className="velica-course-cover-top">
                      <span className="velica-course-cover-code">{syl.code}</span>
                      <span className="velica-course-cover-term">
                        {syl.learningObjectives?.length || 0} CLO
                      </span>
                    </div>
                  </div>

                <div className="velica-course-body">
                  <h3
                    className="velica-course-name cursor-pointer hover:text-brand-color"
                    onClick={() => navigate(detailRoute(syl.id))}
                  >
                    {syl.name}
                  </h3>
                  <p className="velica-course-desc">
                    {syl.description}
                  </p>

                  <div className="mb-4">
                    <div className="text-xs font-semibold text-secondary-color mb-1">
                      {t('pages.teacherSyllabus.cloLabel')}
                    </div>
                    <Space size={4} wrap>
                      {syl.learningObjectives?.map((clo) => (
                        <span
                          key={clo.code}
                          className="velica-badge-indigo text-xs font-semibold"
                        >
                          {clo.code}
                        </span>
                      ))}
                    </Space>
                  </div>

                  <div className="d-flex items-center justify-between p-3 rounded-3 bg-light mt-auto mb-4">
                    <span className="text-sm text-secondary-color">
                      <strong>{syl.lessonCount || 4}</strong> {t('pages.teacherSyllabus.digitalLessonsCount')}
                    </span>
                    <span className="text-sm text-secondary-color">
                      <strong>{syl.learningObjectives?.length || 3}</strong> {t('pages.teacherSyllabus.cloIndicatorsCount')}
                    </span>
                  </div>

                  <div className="d-flex gap-2">
                    <Button
                      type="primary"
                      block
                      onClick={() => navigate(detailRoute(syl.id))}
                      className="velica-btn-primary flex-1"
                    >
                      {t('pages.teacherSyllabus.detailBtn')}
                    </Button>
                    {!isStudent && (
                      <Button
                        icon={<Edit size={14} />}
                        onClick={() => handleOpenEdit(syl)}
                        className="velica-btn-action"
                      />
                    )}
                  </div>
                </div>
              </div>
            </Col>
            );
          })}
        </Row>
      ) : (
        <div className="velica-table-container">
          <Table
            dataSource={filteredSyllabi}
            columns={columns}
            rowKey="id"
            loading={loading}
            onRowView={(record) => navigate(detailRoute(record.id))}
            rowContextMenu={(record) => {
              const items = [
                {
                  key: 'view',
                  label: t('common.viewDetails'),
                  onClick: () => navigate(detailRoute(record.id)),
                },
              ];
              if (!isStudent) {
                items.push(
                  {
                    key: 'edit',
                    label: t('common.edit'),
                    onClick: () => handleOpenEdit(record),
                  },
                  {
                    key: 'delete',
                    label: t('common.delete'),
                    danger: true,
                    dividerBefore: true,
                    onClick: () => {
                      Modal.confirm({
                        centered: true,
                        title: t('pages.teacherSyllabus.deleteConfirmTitle'),
                        content: t('pages.teacherSyllabus.deleteConfirmDesc'),
                        okText: t('common.delete'),
                        cancelText: t('common.cancel'),
                        okButtonProps: { danger: true },
                        onOk: () => handleDelete(record.id),
                      });
                    },
                  } as any
                );
              }
              return items;
            }}
            pagination={{
              pageSize: 8,
              showSizeChanger: true,
              pageSizeOptions: ['8', '15', '25'],
              showTotal: (total, range) => t('pages.teacherSyllabus.showingFooter', { start: range[0], end: range[1], total }),
            }}
            scroll={{ x: 900 }}
          />
        </div>
      )}

      {/* Create / Edit Syllabus Slide-Over Drawer */}
      <Drawer
        title={
          editingSyllabus ? t('pages.teacherSyllabus.editModalTitle') : t('pages.teacherSyllabus.createModalTitle')
        }
        open={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        maskClosable={false}
        width={620}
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
              {editingSyllabus ? t('common.save') : t('pages.teacherSyllabus.createSubmitBtn')}
            </Button>
          </div>
        }
      >
        <Form form={form} layout="vertical" className="velica-drawer-form">
          <Form.Item
            name="code"
            label={t('pages.teacherSyllabus.codeLabel')}
            rules={[{ required: true, message: t('pages.teacherSyllabus.codeReq') }]}
          >
            <Input placeholder={t('pages.teacherSyllabus.codePlaceholder')} />
          </Form.Item>

          <Form.Item
            name="name"
            label={t('pages.teacherSyllabus.nameLabel')}
            rules={[{ required: true, message: t('pages.teacherSyllabus.nameReq') }]}
          >
            <Input placeholder={t('pages.teacherSyllabus.namePlaceholder')} />
          </Form.Item>

          <Form.Item name="description" label={t('pages.teacherSyllabus.descLabel')}>
            <Input.TextArea rows={3} placeholder={t('pages.teacherSyllabus.descPlaceholder')} />
          </Form.Item>

          {/* Dynamic Learning Objectives */}
          <Form.List name="learningObjectives">
            {(fields, { add, remove }) => (
              <div className="velica-form-section">
                <div className="velica-form-section-header">
                  <div>
                    <Text strong className="velica-form-section-title">{t('pages.teacherSyllabus.cloSectionTitle')}</Text>
                    <div className="velica-form-section-desc">{t('pages.teacherSyllabus.cloSectionDesc')}</div>
                  </div>
                  <Button type="dashed" size="small" onClick={() => add({ code: `CLO${fields.length + 1}`, description: '' })}>
                    {t('pages.teacherSyllabus.addCloBtn')}
                  </Button>
                </div>
                {fields.map(({ key, name, ...restField }) => (
                  <div key={key} className="velica-form-row items-baseline mb-2">
                    <Form.Item
                      {...restField}
                      name={[name, 'code']}
                      rules={[{ required: true, message: t('pages.teacherSyllabus.cloCodeReq') }]}
                      className="velica-form-col-fixed-sm mb-0"
                    >
                      <Input placeholder={t('pages.teacherSyllabus.cloPlaceholder')} />
                    </Form.Item>
                    <Form.Item
                      {...restField}
                      name={[name, 'description']}
                      rules={[{ required: true, message: t('pages.teacherSyllabus.cloDescReq') }]}
                      className="velica-form-col-flex mb-0"
                    >
                      <Input placeholder={t('pages.teacherSyllabus.cloDescPlaceholder')} />
                    </Form.Item>
                    <Button
                      type="text"
                      danger
                      icon={<Trash2 size={16} />}
                      onClick={() => remove(name)}
                    />
                  </div>
                ))}
              </div>
            )}
          </Form.List>

          {/* Assessment Scheme Form.List */}
          <Form.List name="assessments">
            {(fields, { add, remove }) => (
              <div className="velica-form-section mt-4">
                <div className="velica-form-section-header">
                  <div>
                    <Text strong className="velica-form-section-title">{t('pages.teacherSyllabus.assessmentSectionTitle')}</Text>
                    <div className="velica-form-section-desc">{t('pages.teacherSyllabus.assessmentSectionDesc')}</div>
                  </div>
                  <Button
                    type="dashed"
                    size="small"
                    onClick={() =>
                      add({
                        category: t('pages.teacherSyllabus.defaultComponentCategory'),
                        type: 'on-going',
                        weight: 10,
                        completionCriteria: '> 0',
                        clo: 'CLO1',
                      })
                    }
                  >
                    {t('pages.teacherSyllabus.addComponentBtn')}
                  </Button>
                </div>
                {fields.map(({ key, name, ...restField }) => (
                  <div key={key} className="p-3 bg-light border rounded-2 mb-2">
                    <div className="d-flex justify-between items-center mb-2">
                      <span className="font-semibold text-xs text-brand-color">{t('pages.teacherSyllabus.componentIndex', { index: name + 1 })}</span>
                      {fields.length > 1 && (
                        <Trash2
                          size={15}
                          className="text-danger-color cursor-pointer"
                          onClick={() => remove(name)}
                        />
                      )}
                    </div>
                    <Row gutter={8}>
                      <Col span={9}>
                        <Form.Item
                          {...restField}
                          name={[name, 'category']}
                          label={<span className="text-xs">{t('pages.teacherSyllabus.categoryNameLabel')}</span>}
                          rules={[{ required: true, message: t('pages.teacherSyllabus.categoryNameReq') }]}
                          className="mb-2"
                        >
                          <Input placeholder={t('pages.teacherSyllabus.assessmentNamePlaceholder')} />
                        </Form.Item>
                      </Col>
                      <Col span={5}>
                        <Form.Item
                          {...restField}
                          name={[name, 'type']}
                          label={<span className="text-xs">{t('syllabus.categoryLabel')}</span>}
                          rules={[{ required: true }]}
                          className="mb-2"
                        >
                          <Select
                            options={SYLLABUS_ASSESSMENT_CATEGORY_CATALOG.map((item) => ({
                              value: item.value,
                              label: t(item.labelKey),
                            }))}
                          />
                        </Form.Item>
                      </Col>
                      <Col span={5}>
                        <Form.Item
                          {...restField}
                          name={[name, 'weight']}
                          label={<span className="text-xs">{t('pages.teacherSyllabus.weightLabel')}</span>}
                          rules={[{ required: true, message: t('pages.teacherSyllabus.weightReq') }]}
                          className="mb-2"
                        >
                          <InputNumber min={1} max={100} addonAfter="%" className="w-100" />
                        </Form.Item>
                      </Col>
                      <Col span={5}>
                        <Form.Item
                          {...restField}
                          name={[name, 'clo']}
                          label={<span className="text-xs">{t('pages.teacherSyllabus.cloMappingLabel')}</span>}
                          className="mb-2"
                        >
                          <Input placeholder={t('pages.teacherSyllabus.cloMappingPlaceholder')} />
                        </Form.Item>
                      </Col>
                    </Row>
                  </div>
                ))}
              </div>
            )}
          </Form.List>
        </Form>
      </Drawer>
    </div>
  );
};
