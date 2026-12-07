import React, { useState, useEffect, useCallback, useMemo } from 'react';
import dayjs from 'dayjs';
import {
  Button,
  Space,
  Typography,
  Tag,
  Popconfirm,
  message,
  Modal,
  Drawer,
  Tooltip,
  Row,
  Col,
  Select,
} from 'antd';
import { ActionTable as Table } from '@/components/velica/ActionTable/ActionTable';
import {
  Plus,
  Edit,
  Trash2,
  History,
  Copy,
  Tv,
} from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { mockService } from '../../../api/mocks/mockService';
import { notifySuccess, notifyError } from '../../../utils/notify';
import { Assessment, ClassRoom, Question, AuditLogItem } from '../../../interfaces/velica.interfaces';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';
import { StatusBadge } from '../../../components/velica/StatusBadge/StatusBadge';
import { FilterBar } from '../../../components/velica/FilterBar/FilterBar';
import { PageBackBar } from '../../../components/velica/PageBackBar/PageBackBar';
import { ASSESSMENT_STATUS } from '../../../constants/assessmentConstants';
import { ASSESSMENT_STATUS_CATALOG } from '../../../constants/catalogConstants';
import { ROLE } from '../../../constants/roleConstants';

const { Title, Text } = Typography;

export const AssessmentList: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClassId = searchParams.get('classId');
  const queryAuditId = searchParams.get('auditAsmId');

  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [classes, setClasses] = useState<ClassRoom[]>([]);
  const [bankQuestions, setBankQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState<string | undefined>(queryClassId || undefined);
  const [statusFilter, setStatusFilter] = useState<string | undefined>(undefined);
  const [previewAsm, setPreviewAsm] = useState<Assessment | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(8);

  // Audit Trail Drawer State
  const [auditDrawerAsm, setAuditDrawerAsm] = useState<Assessment | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [loadingAudit, setLoadingAudit] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [asmData, clsData, qData] = await Promise.all([
        mockService.getAssessments(),
        mockService.getClasses(),
        mockService.getQuestions(),
      ]);
      setAssessments(asmData);
      setClasses(clsData);
      setBankQuestions(qData);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (queryClassId) {
      setClassFilter(queryClassId);
    }
  }, [queryClassId]);

  const openAuditDrawer = useCallback(async (asm: Assessment) => {
    setAuditDrawerAsm(asm);
    setLoadingAudit(true);
    try {
      const allLogs = await mockService.getAuditLogs();
      // Lọc nhật ký dành riêng cho đề thi (chỉ ghi nhận tạo, cấu hình, xuất bản đề thi - không ghi nhận chấm điểm hay phúc khảo)
      const existingLogs = allLogs.filter(
        (l) =>
          l.entityId === asm.id &&
          l.entityType === 'ASSESSMENT' &&
          !l.action.includes('GRADE') &&
          !l.action.includes('SUBMIT') &&
          !l.action.includes('SCORE')
      );

      if (existingLogs.length > 0) {
        setAuditLogs(existingLogs);
      } else {
        // Khởi tạo lịch sử vòng đời chuẩn cho đề thi hiện tại
        const isPublished = asm.status === ASSESSMENT_STATUS.PUBLISHED;
        const baseDate = asm.createdAt ? dayjs(asm.createdAt) : dayjs('2026-10-10T08:00:00Z');

        const logs: AuditLogItem[] = [
          ...(isPublished
            ? [
                {
                  id: `log-pub-${asm.id}`,
                  userId: 'user-teacher-1',
                  userName: t('pages.assessments.auditActorDefault'),
                  userRole: ROLE.TEACHER,
                  action: 'PUBLISH_ASSESSMENT',
                  entityType: 'ASSESSMENT',
                  entityId: asm.id,
                  details: t('pages.assessments.auditPubDetail', { title: asm.title }),
                  ipAddress: '192.168.1.42',
                  timestamp: baseDate.add(2, 'hour').toISOString(),
                },
              ]
            : []),
          {
            id: `log-cfg-${asm.id}`,
            userId: 'user-teacher-1',
            userName: t('pages.assessments.auditActorDefault'),
            userRole: ROLE.TEACHER,
            action: 'UPDATE_SETTINGS',
            entityType: 'ASSESSMENT',
            entityId: asm.id,
            details: t('pages.assessments.auditSettingsDetail', { mins: asm.timeLimitMinutes || 45 }),
            ipAddress: '192.168.1.42',
            timestamp: baseDate.add(45, 'minute').toISOString(),
          },
          {
            id: `log-matrix-${asm.id}`,
            userId: 'user-teacher-1',
            userName: t('pages.assessments.auditActorDefault'),
            userRole: ROLE.TEACHER,
            action: 'UPDATE_QUESTIONS',
            entityType: 'ASSESSMENT',
            entityId: asm.id,
            details: t('pages.assessments.auditQuestionsDetail', { count: asm.totalQuestions || 2, max: asm.maxScore || 10 }),
            ipAddress: '192.168.1.42',
            timestamp: baseDate.add(15, 'minute').toISOString(),
          },
          {
            id: `log-create-${asm.id}`,
            userId: 'user-teacher-1',
            userName: t('pages.assessments.auditActorDefault'),
            userRole: ROLE.TEACHER,
            action: 'CREATE_ASSESSMENT',
            entityType: 'ASSESSMENT',
            entityId: asm.id,
            details: t('pages.assessments.auditCreateDetail', { title: asm.title, className: asm.className || '—' }),
            ipAddress: mockService.getCurrentSessionInfo().ipAddress,
            timestamp: baseDate.toISOString(),
          },
        ];
        setAuditLogs(logs);
      }
    } finally {
      setLoadingAudit(false);
    }
  }, [t]);

  const handleCloseAuditDrawer = () => {
    setAuditDrawerAsm(null);
    if (searchParams.has('auditAsmId')) {
      searchParams.delete('auditAsmId');
      setSearchParams(searchParams, { replace: true });
    }
  };

  useEffect(() => {
    if (queryAuditId && assessments.length > 0) {
      const match = assessments.find((a) => a.id === queryAuditId) || assessments[0];
      if (match) {
        openAuditDrawer(match);
      }
    }
  }, [queryAuditId, assessments, openAuditDrawer]);

  const handlePublish = async (asm: Assessment) => {
    Modal.confirm({
      title: t('pages.assessments.publishConfirmTitle'),
      content: t('pages.assessments.publishConfirmDesc', { title: asm.title }),
      okText: t('pages.assessments.publishOkBtn'),
      cancelText: t('common.cancel'),
      okButtonProps: { style: { backgroundColor: '#16A34A', borderColor: '#16A34A' } },
      onOk: async () => {
        try {
          await mockService.publishAssessment(asm.id);
          notifySuccess(t('pages.assessments.publishSuccess'));
          loadData();
        } catch (err) {
          notifyError(err, t('pages.assessments.publishErr'));
        }
      },
    });
  };

  const handleDelete = async (id: string) => {
    try {
      await mockService.deleteAssessment(id);
      notifySuccess(t('pages.assessments.deleteSuccess'));
      loadData();
    } catch (err) {
      notifyError(err, t('pages.assessments.deleteErr'));
    }
  };

  // UC50: Duplicate Assessment as Draft
  const handleDuplicate = async (asm: Assessment) => {
    try {
      const copy = await mockService.duplicateAssessment(asm.id);
      notifySuccess(t('assessmentBuilder.duplicateSuccess', { title: asm.title }));
      loadData();
      navigate(ROUTE_PATHS.TEACHER.ASSESSMENT_BUILDER_EDIT.replace(':id', copy.id));
    } catch (err) {
      notifyError(err, t('pages.assessments.duplicateErr'));
    }
  };

  const filteredAssessments = useMemo(() => {
    return assessments.filter((a) => {
      const matchesSearch =
        a.title.toLowerCase().includes(search.toLowerCase()) ||
        (a.className && a.className.toLowerCase().includes(search.toLowerCase()));
      const matchesStatus = !statusFilter || a.status === statusFilter;
      const matchesClass =
        !classFilter || a.classId === classFilter || (a.className && a.className.includes(classFilter));
      return matchesSearch && matchesStatus && matchesClass;
    });
  }, [assessments, search, statusFilter, classFilter]);

  const formatShortDate = (iso: string | null) => {
    if (!iso) return null;
    const d = new Date(iso);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${pad(d.getHours())}:${pad(d.getMinutes())} ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
  };

  const columns = [
    {
      title: t('common.stt'),
      key: 'stt',
      width: 50,
      align: 'center' as const,
      render: (_: unknown, __: unknown, idx: number) => (
        <span className="font-semibold text-xs text-secondary-color">
          {(page - 1) * pageSize + idx + 1}
        </span>
      ),
    },
    {
      title: t('pages.assessments.colTitle'),
      dataIndex: 'title',
      key: 'title',
      render: (title: string, record: Assessment) => (
        <div className="min-w-0">
          <Tooltip title={t('pages.assessments.titleTooltip', { title })} placement="topLeft">
            <span className="velica-cell-title d-block font-semibold text-slate-900" style={{ whiteSpace: 'normal', lineHeight: 1.35 }}>
              {title}
            </span>
          </Tooltip>
          <span className="text-xs text-muted-color d-block mt-0.5">
            {t('pages.assessments.metaShort', {
              count: record.totalQuestions,
              duration: record.timeLimitMinutes > 0 ? `${record.timeLimitMinutes} ${t('common.minutesUnit')}` : t('pages.assessments.freeDuration'),
            })}
          </span>
        </div>
      ),
    },
    {
      title: t('pages.assessments.colClass'),
      dataIndex: 'className',
      key: 'className',
      width: 165,
      render: (clsName: string, record: Assessment) => (
        <Tooltip title={t('pages.assessments.classTooltip', { code: clsName || '—' })} placement="topLeft">
          <Tag
            color="blue"
            className="cursor-pointer font-semibold text-xs m-0 hover:opacity-80"
            style={{ maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
            onClick={(e) => {
              e.stopPropagation();
              if (record.classId) {
                navigate(`/teacher/classes/${record.classId}`);
              }
            }}
          >
            {clsName || '—'}
          </Tag>
        </Tooltip>
      ),
    },
    {
      title: t('pages.assessments.colType'),
      dataIndex: 'type',
      key: 'type',
      width: 125,
      align: 'center' as const,
      render: (type: string) => {
        const colorMap: Record<string, string> = {
          HOMEWORK: 'purple',
          QUIZ: 'cyan',
          MIDTERM: 'blue',
          FINAL: 'red',
          ASSIGNMENT: 'orange',
        };
        return (
          <Tag color={colorMap[type] || 'geekblue'} className="m-0">
            {t(`categories.assessmentTypes.${type}`, { defaultValue: type })}
          </Tag>
        );
      },
    },
    {
      title: t('pages.assessments.colWeight'),
      dataIndex: 'weight',
      key: 'weight',
      width: 80,
      align: 'center' as const,
      render: (w: number) => <span className="velica-cell-weight font-semibold">{w}%</span>,
    },
    {
      title: t('pages.assessments.colOpenTime'),
      dataIndex: 'startTime',
      key: 'startTime',
      width: 135,
      align: 'center' as const,
      render: (startTime: string | null) => {
        const formatted = formatShortDate(startTime);
        return (
          <span className="text-xs text-secondary-color font-mono">
            {formatted || t('pages.assessments.openAlways')}
          </span>
        );
      },
    },
    {
      title: t('pages.assessments.colDeadline'),
      dataIndex: 'endTime',
      key: 'endTime',
      width: 135,
      align: 'center' as const,
      render: (endTime: string | null) => {
        const formatted = formatShortDate(endTime);
        if (!formatted) {
          return <span className="text-xs text-secondary-color">{t('pages.assessments.noDeadline')}</span>;
        }
        const isPast = new Date(endTime!).getTime() < Date.now();
        return (
          <span className={`text-xs font-mono font-semibold ${isPast ? 'text-muted-color' : 'text-primary-color'}`}>
            {formatted}
          </span>
        );
      },
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 120,
      align: 'center' as const,
      render: (status: string) => <StatusBadge status={status} />,
    },
  ];

  return (
    <div className="animate-fade-in">
      <PageBackBar
        fallbackTo={ROUTE_PATHS.TEACHER.CLASSES}
        extra={
          <Button
            type="primary"
            icon={<Plus size={16} />}
            onClick={() => navigate(ROUTE_PATHS.TEACHER.ASSESSMENT_BUILDER)}
            className="velica-btn-primary"
          >
            {t('pages.assessments.createBtn')}
          </Button>
        }
      />

      <div className="velica-page-header">
        <div className="velica-page-header-start">
          <h2 className="velica-page-title">
            {t('pages.assessments.title')}
          </h2>
        </div>
      </div>

      <FilterBar
        placeholder={t('pages.assessments.searchPlaceholder')}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        hasActiveFilters={Boolean(classFilter || statusFilter)}
        onClearFilters={() => {
          setClassFilter(undefined);
          setStatusFilter(undefined);
          setSearchParams({});
          setPage(1);
        }}
      >
        <Select
          allowClear
          placeholder={t('pages.assessments.classFilterPlaceholder')}
          className="w-240"
          value={classFilter}
          onChange={(val) => {
            setClassFilter(val);
            setPage(1);
            if (val) setSearchParams({ classId: val });
            else setSearchParams({});
          }}
        >
          {classes.map((cls) => (
            <Select.Option key={cls.id} value={cls.id}>
              {cls.code} - {cls.name}
            </Select.Option>
          ))}
        </Select>

        <Select
          allowClear
          placeholder={t('common.status')}
          className="w-180"
          value={statusFilter}
          onChange={(val) => {
            setStatusFilter(val);
            setPage(1);
          }}
          options={ASSESSMENT_STATUS_CATALOG.map((s) => ({
            value: s.value,
            label: t(s.labelKey),
          }))}
        />
      </FilterBar>

      <div className="velica-table-container">
        <Table
          dataSource={filteredAssessments}
          columns={columns}
          rowKey="id"
          loading={loading}
          onRowView={(record) => setPreviewAsm(record)}
          rowContextMenu={(record) => [
            {
              key: 'view',
              label: t('common.viewDetails'),
              onClick: () => setPreviewAsm(record),
            },
            {
              key: 'edit',
              label: t('common.edit'),
              onClick: () =>
                navigate(ROUTE_PATHS.TEACHER.ASSESSMENT_BUILDER_EDIT.replace(':id', record.id)),
            },
            ...(record.status === ASSESSMENT_STATUS.DRAFT
              ? [
                  {
                    key: 'publish',
                    label: t('pages.assessments.publishBtn'),
                    onClick: () => handlePublish(record),
                  },
                ]
              : [
                  {
                    key: 'monitor',
                    label: t('pages.assessments.monitorBtn'),
                    onClick: () =>
                      navigate(ROUTE_PATHS.TEACHER.ASSESSMENT_MONITOR.replace(':id', record.id)),
                  },
                ]),
            {
              key: 'duplicate',
              label: t('assessmentBuilder.duplicateAsDraft'),
              onClick: () => handleDuplicate(record),
            },
            {
              key: 'audit',
              label: t('pages.assessments.ctxAudit'),
              onClick: () => openAuditDrawer(record),
            },
            {
              key: 'delete',
              label: t('common.delete'),
              danger: true,
              dividerBefore: true,
              onClick: () => {
                Modal.confirm({
                  centered: true,
                  title: t('pages.assessments.deleteConfirmTitle'),
                  content: t('pages.assessments.deleteConfirmDesc', { title: record.title }),
                  okText: t('common.delete'),
                  cancelText: t('common.cancel'),
                  okButtonProps: { danger: true },
                  onOk: () => handleDelete(record.id),
                });
              },
            },
          ]}
          pagination={{
            current: page,
            pageSize: pageSize,
            showSizeChanger: true,
            pageSizeOptions: ['8', '15', '25', '50'],
            showTotal: (total, range) => t('pages.assessments.showingFooter', { start: range[0], end: range[1], total }),
            onChange: (p, ps) => {
              setPage(p);
              setPageSize(ps);
            },
          }}
          scroll={{ x: 880 }}
        />
      </div>

      {/* Assessment Overview & Quick Actions Slide-Over Drawer */}
      <Drawer
        title={previewAsm?.title || t('pages.assessments.previewTitle')}
        open={Boolean(previewAsm)}
        onClose={() => setPreviewAsm(null)}
        width={560}
        footer={
          previewAsm ? (
            <div className="d-flex items-center justify-between w-full flex-wrap gap-2">
              <Popconfirm
                title={t('pages.assessments.deleteConfirmTitle')}
                description={t('pages.assessments.deleteConfirmDesc', { title: previewAsm.title })}
                onConfirm={() => {
                  const idToDelete = previewAsm.id;
                  setPreviewAsm(null);
                  handleDelete(idToDelete);
                }}
                okText={t('common.delete')}
                cancelText={t('common.cancel')}
                okButtonProps={{ danger: true }}
              >
                <Button danger icon={<Trash2 size={14} />}>
                  {t('common.delete')}
                </Button>
              </Popconfirm>

              <Space>
                <Button onClick={() => setPreviewAsm(null)} className="velica-btn-action">
                  {t('common.close')}
                </Button>
                <Button
                  type="primary"
                  icon={<Edit size={14} />}
                  onClick={() => {
                    const a = previewAsm;
                    setPreviewAsm(null);
                    navigate(ROUTE_PATHS.TEACHER.ASSESSMENT_BUILDER_EDIT.replace(':id', a.id));
                  }}
                  className="velica-btn-primary"
                >
                  {t('pages.assessments.editWizardBtn')}
                </Button>
              </Space>
            </div>
          ) : null
        }
      >
        {previewAsm && (
          <div>
            <div className="d-flex items-center gap-2 mb-3 flex-wrap">
              <Tag color="geekblue" className="font-semibold">{t(`categories.assessmentTypes.${previewAsm.type}`, { defaultValue: previewAsm.type })}</Tag>
              <StatusBadge status={previewAsm.status} />
              <Tag color="purple">{t('pages.assessments.weightTag', { weight: previewAsm.weight })}</Tag>
              <Tag color="blue">{previewAsm.timeLimitMinutes > 0 ? `${previewAsm.timeLimitMinutes} ${t('common.minutesUnit')}` : t('pages.assessments.freeDuration')}</Tag>
            </div>

            <div className="p-3 bg-muted rounded-2 border mb-3">
              <h3 className="velica-page-title mb-1 text-base">{previewAsm.title}</h3>
              <p className="velica-cell-desc m-0">{previewAsm.description}</p>
            </div>

            {/* Assessment Meta stats */}
            <div className="p-3 bg-light rounded-2 border mb-3">
              <Row gutter={[12, 12]}>
                <Col span={12}>
                  <div className="text-xs text-muted-color">{t('pages.assessments.totalQuestionsLabel')}</div>
                  <div className="font-bold text-sm text-primary-color">{t('pages.assessments.questionsCountVal', { count: previewAsm.totalQuestions })}</div>
                </Col>
                <Col span={12}>
                  <div className="text-xs text-muted-color">{t('pages.assessments.scaleLabel')}</div>
                  <div className="font-bold text-sm text-primary-color">{t('pages.assessments.scaleVal', { max: previewAsm.maxScore, scale: previewAsm.scoreScale })}</div>
                </Col>
                <Col span={12}>
                  <div className="text-xs text-muted-color">{t('pages.assessments.openTimeLabel')}</div>
                  <div className="text-xs text-primary-color">{previewAsm.startTime ? previewAsm.startTime.slice(0, 10) : t('pages.assessments.flexible')}</div>
                </Col>
                <Col span={12}>
                  <div className="text-xs text-muted-color">{t('pages.assessments.closeTimeLabel')}</div>
                  <div className="text-xs text-primary-color">{previewAsm.endTime ? previewAsm.endTime.slice(0, 10) : t('pages.assessments.noDeadline')}</div>
                </Col>
              </Row>
            </div>

            {/* Anti-cheat Policies */}
            <div className="p-3 bg-white border rounded-2 mb-3">
              <div className="mb-2">
                <span className="font-bold text-xs text-primary-color">{t('pages.assessments.policiesHeading')}</span>
              </div>
              <ul className="m-0 pl-3 text-xs text-secondary-color d-flex flex-col gap-1">
                <li>{t('pages.assessments.policyShuffleQ')} <strong>{previewAsm.shuffleQuestions ? t('pages.assessments.toggleOn') : t('pages.assessments.toggleOff')}</strong></li>
                <li>{t('pages.assessments.policyShuffleA')} <strong>{previewAsm.shuffleAnswers ? t('pages.assessments.toggleOn') : t('pages.assessments.toggleOff')}</strong></li>
                <li>{t('pages.assessments.policyBackNav')} <strong>{previewAsm.allowBackNavigation ? t('pages.assessments.toggleOnFree') : t('pages.assessments.toggleOffForward')}</strong></li>
                <li>{t('pages.assessments.policyMaxAttempts')} <strong>{t('pages.assessments.attemptsUnit', { count: previewAsm.maxAttempts })}</strong></li>
              </ul>
            </div>

            {/* Instructions */}
            {previewAsm.instructions && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-2 mb-3">
                <div className="text-xs text-amber-800 font-bold mb-1">
                  {t('pages.assessments.instructionsHeading')}
                </div>
                <div className="text-xs text-amber-900 lh-base">
                  {previewAsm.instructions}
                </div>
              </div>
            )}

            {/* Assessment Actions */}
            <div className="d-flex items-center gap-2 flex-wrap mt-4">
              {previewAsm.status === ASSESSMENT_STATUS.DRAFT ? (
                <Button
                  type="primary"
                  className="velica-btn-publish flex-1"
                  onClick={() => {
                    const target = previewAsm;
                    setPreviewAsm(null);
                    handlePublish(target);
                  }}
                >
                  {t('pages.assessments.publishBtn')}
                </Button>
              ) : (
                <Button
                  icon={<Tv size={14} />}
                  onClick={() => {
                    const targetId = previewAsm.id;
                    setPreviewAsm(null);
                    navigate(ROUTE_PATHS.TEACHER.ASSESSMENT_MONITOR.replace(':id', targetId));
                  }}
                  className="flex-1"
                >
                  {t('pages.assessments.monitorBtn')}
                </Button>
              )}
              <Button
                icon={<Copy size={14} />}
                onClick={() => {
                  const target = previewAsm;
                  setPreviewAsm(null);
                  handleDuplicate(target);
                }}
                className="flex-1"
              >
                {t('assessmentBuilder.duplicateAsDraft')}
              </Button>
              <Button
                icon={<History size={14} />}
                onClick={() => {
                  const target = previewAsm;
                  setPreviewAsm(null);
                  openAuditDrawer(target);
                }}
                className="flex-1"
              >
                {t('pages.assessments.ctxAudit')}
              </Button>
            </div>
          </div>
        )}
      </Drawer>

      {/* Audit Trail Slide-Over Drawer */}
      <Drawer
        title={
          auditDrawerAsm
            ? `${t('pages.assessments.auditModalTitle')} — ${auditDrawerAsm.title}`
            : t('pages.assessments.auditModalTitle')
        }
        open={Boolean(auditDrawerAsm)}
        onClose={handleCloseAuditDrawer}
        width={820}
        destroyOnClose
        footer={
          <div className="d-flex justify-end">
            <Button onClick={handleCloseAuditDrawer} className="velica-btn-action">
              {t('common.close')}
            </Button>
          </div>
        }
      >
        {auditDrawerAsm && (
          <div>
            <div className="p-3 bg-light rounded-2 mb-3 border">
              <div className="text-xs text-slate-600 lh-base">
                {t('pages.assessments.auditIntro')}
              </div>
            </div>

            <Table
              dataSource={auditLogs}
              loading={loadingAudit}
              rowKey="id"
              pagination={{ pageSize: 8, showSizeChanger: true }}
              size="middle"
              scroll={{ x: 800 }}
              columns={[
                {
                  title: t('common.stt'),
                  key: 'stt',
                  width: 55,
                  align: 'center' as const,
                  render: (_: unknown, __: unknown, idx: number) => (
                    <span className="font-semibold text-xs text-slate-400">#{idx + 1}</span>
                  ),
                },
                {
                  title: t('pages.assessments.auditColTime'),
                  dataIndex: 'timestamp',
                  key: 'timestamp',
                  width: 140,
                  render: (ts: string) => {
                    const d = dayjs(ts);
                    return (
                      <div>
                        <div className="font-medium text-xs text-slate-800">
                          {d.isValid() ? d.format('DD/MM/YYYY') : ts}
                        </div>
                        <div className="text-3xs text-slate-400 font-mono">
                          {d.isValid() ? d.format('HH:mm:ss') : ''}
                        </div>
                      </div>
                    );
                  },
                },
                {
                  title: t('pages.assessments.auditColActor'),
                  dataIndex: 'userName',
                  key: 'userName',
                  width: 160,
                  render: (name: string, record: AuditLogItem) => (
                    <div>
                      <span className="font-semibold text-xs text-slate-900 d-block">{name}</span>
                      <Tag color="default" className="text-3xs m-0 border-slate-200 bg-slate-100 text-slate-600 font-normal">
                        {t(`roles.${record.userRole}`, { defaultValue: record.userRole })}
                      </Tag>
                    </div>
                  ),
                },
                {
                  title: t('pages.assessments.auditColAction'),
                  dataIndex: 'action',
                  key: 'action',
                  width: 155,
                  render: (act: string) => {
                    const actionMap: Record<string, { label: string; color: string }> = {
                      PUBLISH_ASSESSMENT: { label: t('pages.assessments.actionPublish'), color: 'success' },
                      UPDATE_SETTINGS: { label: t('pages.assessments.actionSettings'), color: 'processing' },
                      UPDATE_QUESTIONS: { label: t('pages.assessments.actionQuestions'), color: 'warning' },
                      CREATE_ASSESSMENT: { label: t('pages.assessments.actionCreate'), color: 'default' },
                      LOCK_ASSESSMENT: { label: t('pages.assessments.actionLock'), color: 'error' },
                    };
                    const mapped = actionMap[act] || { label: act, color: 'default' };
                    return (
                      <div>
                        <Tag color={mapped.color} className="text-xs font-medium m-0">
                          {mapped.label}
                        </Tag>
                        <div className="text-3xs text-slate-400 font-mono mt-0.5">{act}</div>
                      </div>
                    );
                  },
                },
                {
                  title: t('pages.assessments.auditColDetails'),
                  dataIndex: 'details',
                  key: 'details',
                  render: (details: string) => (
                    <span className="text-xs text-slate-700 lh-base d-block" style={{ wordBreak: 'break-word', whiteSpace: 'normal' }}>
                      {details}
                    </span>
                  ),
                },
                {
                  title: t('pages.assessments.auditColIp'),
                  dataIndex: 'ipAddress',
                  key: 'ipAddress',
                  width: 110,
                  align: 'center' as const,
                  render: (ip: string) => <span className="font-mono text-2xs text-slate-400">{ip}</span>,
                },
              ]}
            />
          </div>
        )}
      </Drawer>

    </div>
  );
};
