import { SystemTooltip } from "../../../components/velica/SystemTooltip";
import { useI18n, useLocalizedError } from "../../../i18n/I18n";
import { DetailHeading } from '../../../components/velica/DetailHeading';
import { useListViewState } from '../../../router/useListViewState';
import { RecordTable } from '../../../components/velica/RecordTable';
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Alert, Button, Space, Typography, Tag, Select,  Dropdown } from 'antd';
import { CheckCircle2, Clock, Eye, MoreVertical, FileText, ShieldAlert } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { gradingService } from '../../../api/services';
import { Submission } from '../../../interfaces/velica.interfaces';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';
import { StatusBadge } from '../../../components/velica/StatusBadge/StatusBadge';
import { GRADING_STATUS } from '../../../constants/assessmentConstants';
import { FilterBar } from '../../../components/velica/FilterBar/FilterBar';

const { Title, Text } = Typography;

export const GradingQueue: React.FC = () => {
  const { t: translateUI, locale: uiLocale } = useI18n();
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const gradingSource = id ? ROUTE_PATHS.TEACHER.ASSESSMENT_GRADING.replace(':id', id) : ROUTE_PATHS.TEACHER.GRADING_QUEUE;
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useListViewState('search', '');
  const [statusFilter, setStatusFilter] = useListViewState<string | undefined>('statusFilter', 'NEEDS_GRADING');
  const [loadError, setLoadError] = useLocalizedError();
  const [classFilter, setClassFilter] = useListViewState<string | undefined>('classFilter', undefined);
  const [assessmentFilter, setAssessmentFilter] = useListViewState<string | undefined>('assessmentFilter', undefined);
  const [page, setPage] = useListViewState('page', 1);
  const [pageSize, setPageSize] = useListViewState('pageSize', 8);

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      setSubmissions(await gradingService.getSubmissions(id && id !== 'all' ? id : undefined));
    } catch (cause) {
      setLoadError(cause, "Không thể tải hàng chờ.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Extract unique classes and assessments for filtering
  const availableClasses = useMemo(
    () => Array.from(new Set(submissions.map((s) => s.className ?? 'Chưa có tên lớp'))),
    [submissions]
  );
  const availableAssessments = useMemo(
    () => Array.from(new Set(submissions.map((s) => s.assessmentTitle))),
    [submissions]
  );

  const filteredSubmissions = useMemo(() => {
    return submissions.filter((s) => {
      const matchesSearch = s.studentName.toLowerCase().includes(search.toLowerCase());
      const matchesStatus = !statusFilter || (statusFilter === 'NEEDS_GRADING'
        ? [GRADING_STATUS.PENDING_MANUAL, GRADING_STATUS.IN_PROGRESS].some((status) => status === s.gradingStatus)
        : s.gradingStatus === statusFilter);
      const matchesClass = !classFilter || (s.className ?? 'Chưa có tên lớp') === classFilter;
      const matchesAssessment = !assessmentFilter || s.assessmentTitle === assessmentFilter;
      return matchesSearch && matchesStatus && matchesClass && matchesAssessment;
    });
  }, [submissions, search, statusFilter, classFilter, assessmentFilter]);

  const handleClearAllFilters = () => {
    setSearch('');
    setStatusFilter(undefined);
    setClassFilter(undefined);
    setAssessmentFilter(undefined);
    setPage(1);
  };

  const columns = [
    {
      title: 'Sinh viên nộp bài',
      dataIndex: 'studentName',
      key: 'studentName',
      ellipsis: true,
      render: (name: string, record: Submission) => {
        const timeFormatted = record.submittedAt
          ? new Date(record.submittedAt).toLocaleString(uiLocale, {
              hour: '2-digit',
              minute: '2-digit',
              day: '2-digit',
              month: '2-digit',
            })
          : '—';
        return (
          <div style={{ maxWidth: 165 }}>
            <SystemTooltip title={name}>
              <span className="velica-cell-title">{name}</span>
            </SystemTooltip>
            <span className="velica-cell-desc-single text-xs">
              {translateUI("Nộp:")} {timeFormatted}
            </span>
          </div>
        );
      },
    },
    {
      title: 'Lớp học phần',
      dataIndex: 'className',
      key: 'className',
      width: 126,
      ellipsis: true,
      render: (cls: string, record: Submission) => {
        const cName = record.className ?? 'Chưa có tên lớp';
        return (
          <SystemTooltip title={cName}>
            <Tag color="blue" className="font-semibold text-xs m-0 velica-table-cell-ellipsis" style={{ maxWidth: 140 }}>
              {cName}
            </Tag>
          </SystemTooltip>
        );
      },
    },
    {
      title: 'Bài kiểm tra',
      dataIndex: 'assessmentTitle',
      key: 'assessmentTitle',
      ellipsis: true,
      render: (title: string) => (
        <SystemTooltip title={title}>
          <span className="text-brand-color font-medium velica-table-cell-ellipsis" style={{ maxWidth: 200 }}>
            {title}
          </span>
        </SystemTooltip>
      ),
    },
    {
      title: 'Trạng thái chấm',
      dataIndex: 'gradingStatus',
      key: 'gradingStatus',
      width: 144,
      render: (status: string) => <StatusBadge status={status} size="sm" />,
    },
    {
      title: 'Điểm hiện tại',
      align: 'right' as const,
      dataIndex: 'score',
      key: 'score',
      width: 100,
      render: (score: number | null, record: Submission) => (
        <span className={score !== null ? 'font-semibold text-success-color' : 'font-semibold text-warning-color'}>
          {score !== null ? `${score} / ${record.maxScore}` : translateUI("Chờ chấm")}
        </span>
      ),
    },
    {
      title: 'Tín hiệu giám sát',
      dataIndex: 'violationCount',
      key: 'violationCount',
      width: 86,
      align: 'center' as const,
      render: (count: number) =>
        count > 0 ? <Tag color="warning" className="m-0">{translateUI('{count} tín hiệu', { count })}</Tag> : <span className="velica-table-metadata">0</span>,
    },
    {
      title: 'Thao tác chính',
      key: 'action',
      width: 146,
      fixed: 'right' as const,
      align: 'right' as const,
      render: (_: unknown, record: Submission) => {
        const moreItems = {
          items: [
            {
              key: 'view',
              icon: <Eye size={14} />,
              label: 'Xem bài làm & Tiêu chí Rubric',
              onClick: () => navigate(`/teacher/submissions/${record.id}/grading`, { state: { gradingSource } }),
            },
            {
              key: 'appeals',
              icon: <FileText size={14} />,
              label: 'Đơn phúc khảo bài thi',
              onClick: () =>
                navigate(
                  ROUTE_PATHS.TEACHER.ASSESSMENT_APPEALS.replace(
                    ':id',
                    record.assessmentId
                  )
                ),
            },
            ...(record.violationCount > 0
              ? [
                  {
                    key: 'violation',
                    danger: true,
                    icon: <ShieldAlert size={14} />,
                    label: translateUI("Xem {count} tín hiệu giám sát", { count: record.violationCount }),
                    onClick: () => navigate(`/teacher/submissions/${record.id}/grading`, { state: { gradingSource } }),
                  },
                ]
              : []),
          ],
        };

        return (
          <Space size={[4, 4]} wrap className="velica-table-actions">
            <Button
              type={record.gradingStatus === GRADING_STATUS.GRADED ? 'default' : 'primary'}
              size="small"
              onClick={() => navigate(`/teacher/submissions/${record.id}/grading`, { state: { gradingSource } })}
              className={
                record.gradingStatus === GRADING_STATUS.GRADED
                  ? 'velica-btn-action font-medium'
                  : 'velica-btn-primary font-medium'
              }
            >
              {record.gradingStatus === GRADING_STATUS.GRADED ? translateUI("Xem bài") : translateUI("Chấm bài")}
            </Button>

            <Dropdown menu={moreItems} trigger={['click']}>
              <Button size="small" className="velica-compact-action" aria-label={translateUI('Thêm thao tác')}
                icon={<MoreVertical size={16} aria-hidden />} />
            </Dropdown>
          </Space>
        );
      },
    },
  ];

  return (
    <div className="animate-fade-in">
      <DetailHeading title={translateUI("Hàng chờ chấm")} parent={id ? { to: ROUTE_PATHS.TEACHER.ASSESSMENTS, label: 'Đề thi' } : undefined} />

      {/* Multi-attribute FilterBar: Search, Class, Subject/Assessment, Status */}
      <FilterBar initialSearch={search}
        placeholder={translateUI("Tìm theo tên sinh viên...")}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        onClearFilters={handleClearAllFilters}
        hasActiveFilters={Boolean(statusFilter || classFilter || assessmentFilter || search)}
      >
        <Select
          allowClear
          placeholder={translateUI("Lọc theo Lớp học")}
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
          placeholder={translateUI("Lọc theo Đề thi / Môn học")}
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
          placeholder={translateUI("Lọc theo trạng thái chấm")}
          className="w-180"
          value={statusFilter}
          onChange={(val) => {
            setStatusFilter(val);
            setPage(1);
          }}
        >
          <Select.Option value="NEEDS_GRADING">{translateUI("Cần chấm tự luận")}</Select.Option>
          <Select.Option value={GRADING_STATUS.IN_PROGRESS}>{translateUI("Đang chấm")}</Select.Option>
          <Select.Option value={GRADING_STATUS.PENDING_MANUAL}>{translateUI("Chờ chấm tự luận")}</Select.Option>
          <Select.Option value={GRADING_STATUS.GRADED}>{translateUI("Đã chấm hoàn tất")}</Select.Option>
          <Select.Option value={GRADING_STATUS.AUTO_GRADED}>{translateUI("Chấm tự động")}</Select.Option>
        </Select>
      </FilterBar>

      {loadError && <Alert className="mb-3" type="error" message={loadError} action={<Button onClick={() => void loadData()}>{translateUI("Thử lại")}</Button>} />}
        <RecordTable
          locale={{ emptyText: translateUI('Chưa có bài nộp phù hợp với bộ lọc.') }}
          dataSource={filteredSubmissions}
          columns={columns}
          rowKey="id"
          loading={loading}
          pagination={{
            current: page,
            pageSize: pageSize,
            showSizeChanger: true,
            pageSizeOptions: ['8', '15', '25', '50'],
            showTotal: (total, [first, last]) => translateUI("Hiển thị {first}–{last} / {total} bài nộp", { first, last, total }),
            onChange: (p, ps) => {
              setPage(p);
              setPageSize(ps);
            },
          }}
          scroll={{ x: 834 }}
        />
    </div>
  );
};
