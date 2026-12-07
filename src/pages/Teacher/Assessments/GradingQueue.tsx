import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Button, Space, Typography, Tag, Select, Tooltip, Dropdown } from 'antd';
import { ActionTable as Table } from '@/components/velica/ActionTable/ActionTable';
import { ArrowLeft, CheckCircle2, Clock, Eye, Edit3, MoreVertical, FileText, ShieldAlert } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { mockService } from '../../../api/mocks/mockService';
import { Submission } from '../../../interfaces/velica.interfaces';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';
import { getScoreColorClass } from '../../../utils/scoreUtils';
import { StatusBadge } from '../../../components/velica/StatusBadge/StatusBadge';
import { GRADING_STATUS } from '../../../constants/assessmentConstants';
import { GRADING_STATUS_CATALOG } from '../../../constants/catalogConstants';
import { FilterBar } from '../../../components/velica/FilterBar/FilterBar';
import { PageBackBar } from '../../../components/velica/PageBackBar/PageBackBar';

const { Title, Text } = Typography;

export const GradingQueue: React.FC = () => {
  const { t, i18n } = useTranslation();
  const locale = i18n.language === 'en' ? 'en-US' : 'vi-VN';
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string | undefined>(undefined);
  const [classFilter, setClassFilter] = useState<string | undefined>(undefined);
  const [assessmentFilter, setAssessmentFilter] = useState<string | undefined>(undefined);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(8);

  const loadData = useCallback(async () => {
    setLoading(true);
    const data = await mockService.getSubmissions(id && id !== 'all' ? id : undefined);
    setSubmissions(data);
    setLoading(false);
  }, [id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Extract unique classes and assessments for filtering
  const defaultClsName = t('pages.gradingQueue.defaultClassName');
  const availableClasses = useMemo(
    () => Array.from(new Set(submissions.map((s) => s.className || defaultClsName))),
    [submissions, defaultClsName]
  );
  const availableAssessments = useMemo(
    () => Array.from(new Set(submissions.map((s) => s.assessmentTitle))),
    [submissions]
  );

  const filteredSubmissions = useMemo(() => {
    return submissions.filter((s) => {
      const matchesSearch = s.studentName.toLowerCase().includes(search.toLowerCase());
      const matchesStatus = !statusFilter || s.gradingStatus === statusFilter;
      const matchesClass = !classFilter || (s.className || defaultClsName) === classFilter;
      const matchesAssessment = !assessmentFilter || s.assessmentTitle === assessmentFilter;
      return matchesSearch && matchesStatus && matchesClass && matchesAssessment;
    });
  }, [submissions, search, statusFilter, classFilter, assessmentFilter, defaultClsName]);

  const handleClearAllFilters = () => {
    setSearch('');
    setStatusFilter(undefined);
    setClassFilter(undefined);
    setAssessmentFilter(undefined);
    setPage(1);
  };

  const columns = [
    {
      title: t('common.stt'),
      key: 'stt',
      width: 58,
      align: 'center' as const,
      render: (_: unknown, __: unknown, idx: number) => (
        <span className="font-semibold text-xs text-secondary-color">
          {(page - 1) * pageSize + idx + 1}
        </span>
      ),
    },
    {
      title: t('pages.gradingQueue.colStudent'),
      dataIndex: 'studentName',
      key: 'studentName',
      width: 180,
      ellipsis: true,
      render: (name: string, record: Submission) => {
        const timeFormatted = record.submittedAt
          ? new Date(record.submittedAt).toLocaleString(locale, {
              hour: '2-digit',
              minute: '2-digit',
              day: '2-digit',
              month: '2-digit',
            })
          : '—';
        return (
          <div style={{ maxWidth: 165 }}>
            <Tooltip title={name} placement="topLeft">
              <span className="velica-cell-title velica-table-cell-ellipsis">{name}</span>
            </Tooltip>
            <span className="velica-cell-desc-single text-xs">
              {t('pages.gradingQueue.submittedPrefix')} {timeFormatted}
            </span>
          </div>
        );
      },
    },
    {
      title: t('pages.gradingQueue.colClass'),
      dataIndex: 'className',
      key: 'className',
      width: 160,
      ellipsis: true,
      render: (_cls: string, record: Submission) => {
        const cName = record.className || defaultClsName;
        return (
          <Tooltip title={cName} placement="topLeft">
            <Tag color="blue" className="font-semibold text-xs m-0 velica-table-cell-ellipsis" style={{ maxWidth: 140 }}>
              {cName}
            </Tag>
          </Tooltip>
        );
      },
    },
    {
      title: t('pages.gradingQueue.colAssessment'),
      dataIndex: 'assessmentTitle',
      key: 'assessmentTitle',
      width: 220,
      ellipsis: true,
      render: (title: string) => (
        <Tooltip title={title} placement="topLeft">
          <span className="text-brand-color font-medium velica-table-cell-ellipsis" style={{ maxWidth: 200 }}>
            {title}
          </span>
        </Tooltip>
      ),
    },
    {
      title: t('pages.gradingQueue.colStatus'),
      dataIndex: 'gradingStatus',
      key: 'gradingStatus',
      width: 140,
      render: (status: string) => <StatusBadge status={status} size="sm" />,
    },
    {
      title: t('pages.gradingQueue.colScore'),
      dataIndex: 'score',
      key: 'score',
      width: 110,
      align: 'center' as const,
      render: (score: number | null, record: Submission) => (
        <span
          className={getScoreColorClass(
            score,
            record.maxScore,
            'font-semibold text-success-color'
          )}
        >
          {score !== null ? `${score} / ${record.maxScore}` : t('pages.gradingQueue.pendingGrade')}
        </span>
      ),
    },
    {
      title: t('pages.gradingQueue.colViolations'),
      dataIndex: 'violationCount',
      key: 'violationCount',
      width: 110,
      align: 'center' as const,
      render: (count: number) =>
        count > 0
          ? <Tag color="error" className="m-0">{t('pages.gradingQueue.violationCount', { count })}</Tag>
          : <Tag color="success" className="m-0">{t('pages.gradingQueue.zeroViolations')}</Tag>,
    },
    {
      title: t('pages.gradingQueue.colMainActions'),
      key: 'action',
      width: 205,
      fixed: 'right' as const,
      align: 'right' as const,
      render: (_: unknown, record: Submission) => {
        const moreItems = {
          items: [
            {
              key: 'view',
              icon: <Eye size={14} />,
              label: t('pages.gradingQueue.ctxViewRubric'),
              onClick: () => navigate(`/teacher/submissions/${record.id}/grading`),
            },
            {
              key: 'appeals',
              icon: <FileText size={14} />,
              label: t('pages.gradingQueue.ctxAppeals'),
              onClick: () =>
                navigate(
                  ROUTE_PATHS.TEACHER.ASSESSMENT_APPEALS.replace(
                    ':id',
                    record.assessmentId || 'asm-101'
                  )
                ),
            },
            ...(record.violationCount > 0
              ? [
                  {
                    key: 'violation',
                    danger: true,
                    icon: <ShieldAlert size={14} />,
                    label: t('pages.gradingQueue.ctxViolations', { count: record.violationCount }),
                    onClick: () => navigate(`/teacher/submissions/${record.id}/grading`),
                  },
                ]
              : []),
          ],
        };

        return (
          <Space size={6}>
            <Button
              type={record.gradingStatus === GRADING_STATUS.GRADED ? 'default' : 'primary'}
              size="small"
              onClick={() => navigate(`/teacher/submissions/${record.id}/grading`)}
              className={
                record.gradingStatus === GRADING_STATUS.GRADED
                  ? 'velica-btn-action font-medium'
                  : 'velica-btn-primary font-medium'
              }
            >
              {record.gradingStatus === GRADING_STATUS.GRADED ? t('pages.gradingQueue.gradeAgainBtn') : t('pages.gradingQueue.gradeNowBtn')}
            </Button>

            <Dropdown menu={moreItems} trigger={['click']}>
              <Button type="text" size="small" icon={<MoreVertical size={16} />} />
            </Dropdown>
          </Space>
        );
      },
    },
  ];

  return (
    <div className="animate-fade-in">
      <PageBackBar
        fallbackTo={ROUTE_PATHS.TEACHER.ASSESSMENTS}
        label={Boolean(id) ? t('pages.gradingQueue.backExamsBtn') : undefined}
      />

      {/* 1. Header Toolbar */}
      <div className="velica-page-header">
        <div className="velica-page-header-start">
          <h1 className="velica-page-title">
            {t('pages.gradingQueue.title')}
          </h1>
        </div>
      </div>

      {/* Multi-attribute FilterBar: Search, Class, Subject/Assessment, Status */}
      <FilterBar
        placeholder={t('pages.gradingQueue.searchPlaceholder')}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        onClearFilters={handleClearAllFilters}
        hasActiveFilters={Boolean(statusFilter || classFilter || assessmentFilter || search)}
      >
        <Select
          allowClear
          placeholder={t('pages.gradingQueue.classFilterPlaceholder')}
          className="w-220"
          value={classFilter}
          onChange={(val) => {
            setClassFilter(val);
            setPage(1);
          }}
        >
          {availableClasses.map((cls) => (
            <Select.Option key={cls} value={cls}>
              {cls}
            </Select.Option>
          ))}
        </Select>

        <Select
          allowClear
          placeholder={t('pages.gradingQueue.assessmentFilterPlaceholder')}
          className="w-240"
          value={assessmentFilter}
          onChange={(val) => {
            setAssessmentFilter(val);
            setPage(1);
          }}
        >
          {availableAssessments.map((title) => (
            <Select.Option key={title} value={title}>
              {title}
            </Select.Option>
          ))}
        </Select>

        <Select
          allowClear
          placeholder={t('gradingQueue.statusPlaceholder')}
          className="w-180"
          value={statusFilter}
          onChange={(val) => {
            setStatusFilter(val);
            setPage(1);
          }}
          options={GRADING_STATUS_CATALOG.map((item) => ({
            value: item.value,
            label: t(item.labelKey),
          }))}
        />
      </FilterBar>

      <div className="velica-table-container">
        <Table
          dataSource={filteredSubmissions}
          columns={columns}
          rowKey="id"
          loading={loading}
          onRowView={(record) => navigate(`/teacher/submissions/${record.id}/grading`)}
          rowContextMenu={(record) => [
            {
              key: 'view',
              label: t('pages.gradingQueue.ctxViewGrade'),
              onClick: () => navigate(`/teacher/submissions/${record.id}/grading`),
            },
            {
              key: 'appeals',
              label: t('pages.gradingQueue.ctxAppeals'),
              onClick: () =>
                navigate(
                  ROUTE_PATHS.TEACHER.ASSESSMENT_APPEALS.replace(
                    ':id',
                    record.assessmentId || 'asm-101'
                  )
                ),
            },
          ]}
          pagination={{
            current: page,
            pageSize: pageSize,
            showSizeChanger: true,
            pageSizeOptions: ['8', '15', '25', '50'],
            showTotal: (total, range) =>
              t('gradingQueue.totalRange', { start: range[0], end: range[1], total }),
            onChange: (p, ps) => {
              setPage(p);
              setPageSize(ps);
            },
          }}
          scroll={{ x: 1080 }}
        />
      </div>
    </div>
  );
};
