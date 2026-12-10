import { useI18n } from "../../../i18n/I18n";
import { useListViewState } from '../../../router/useListViewState';
import { AssessmentScheduleCell } from '../../../components/velica/AssessmentScheduleCell';
import { RecordTable } from '../../../components/velica/RecordTable';
import React, { useState, useEffect } from 'react';
import {
  Segmented,
  Input,
  Tooltip,
} from 'antd';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { assessmentService, gradingService } from '../../../api/services';
import { Assessment, Submission } from '../../../interfaces/velica.interfaces';
import { StudentAssessmentAction, StudentAssessmentStatus } from './StudentAssessmentRow';
import { FilterBar } from '../../../components/velica/FilterBar/FilterBar';



export const StudentAssessments: React.FC = () => {
  const { t: translateUI } = useI18n();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useListViewState('search', '');
  const [filterTab, setFilterTab] = useListViewState<string>('filterTab', 'ALL');
  const [page, setPage] = useListViewState('page', 1);
  const [pageSize, setPageSize] = useListViewState('pageSize', 8);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      const [asms, subs] = await Promise.all([
        assessmentService.getForStudent(),
        gradingService.getMySubmissions(),
      ]);
      setAssessments(asms);
      setSubmissions(subs);
      setLoading(false);

      // If URL has review param, navigate directly to dedicated review page
      const reviewAsmId = searchParams.get('review');
      if (reviewAsmId) {
        navigate(`/student/assessments/${reviewAsmId}/review`);
      }
    };
    fetchData();
  }, [searchParams, navigate]);

  // Filter assessments
  const publishedAssessments = assessments.filter((a) => a.status !== 'DRAFT');

  const filteredAssessments = publishedAssessments.filter((record) => {
    const matchesSearch =
      record.title.toLowerCase().includes(search.toLowerCase()) ||
      (record.className && record.className.toLowerCase().includes(search.toLowerCase()));

    const sub = submissions.find((s) => s.assessmentId === record.id);
    const hasSubmitted = !!sub;

    if (!matchesSearch) return false;

    if (filterTab === 'PENDING') {
      return !hasSubmitted && record.status === 'PUBLISHED';
    }
    if (filterTab === 'COMPLETED') {
      return hasSubmitted;
    }
    return true;
  });

  const completedCount = publishedAssessments.filter((a) =>
    submissions.some((s) => s.assessmentId === a.id)
  ).length;

  const pendingCount = publishedAssessments.filter(
    (a) => a.status === 'PUBLISHED' && !submissions.some((s) => s.assessmentId === a.id)
  ).length;

  const columns = [
    {
      title: 'Bài đánh giá',
      dataIndex: 'title',
      key: 'title',
      ellipsis: true,
      render: (title: string, record: Assessment) => (
        <div className="overflow-hidden min-w-0">
          <Tooltip title={title} placement="topLeft">
            <span className="velica-cell-title font-semibold">{title}</span>
          </Tooltip>
          <span className="velica-cell-desc-single text-xs text-muted-color d-block truncate">
            {record.className ?? translateUI("Chưa có tên lớp")} {translateUI("• Trọng số:")} <strong>{record.weight}%</strong> • {record.totalQuestions} {translateUI("câu hỏi")}
          </span>
        </div>
      ),
    },
    {
      title: 'Hình thức',
      dataIndex: 'type',
      key: 'type',
      width: 112,
      render: (type: string) => {
        if (type === 'HOMEWORK') return <span>{translateUI("Bài tập về nhà")}</span>;
        if (type === 'QUIZ') return <span>{translateUI('Bài kiểm tra')}</span>;
        if (type === 'MIDTERM') return <span>{translateUI("Giữa kỳ")}</span>;
        if (type === 'FINAL') return <span>{translateUI("Cuối kỳ")}</span>;
        if (type === 'ASSIGNMENT') return <span>{translateUI("Bài tập lớn")}</span>;
        return <span>{type}</span>;
      },
    },
    {
      title: 'Lịch',
      key: 'schedule',
      width: 185,
      render: (_: unknown, record: Assessment) => <AssessmentScheduleCell {...record} showDuration />,
    },
    {
      title: 'Điểm số & Tình trạng', key: 'scoreStatus', width: 146,
      render: (_: unknown, record: Assessment) => <StudentAssessmentStatus assessment={record}
        submission={submissions.find((entry) => entry.assessmentId === record.id)} />,
    },
    {
      title: 'Thao tác', key: 'action', width: 169, align: 'right' as const,
      render: (_: unknown, record: Assessment) => <StudentAssessmentAction assessment={record}
        submission={submissions.find((entry) => entry.assessmentId === record.id)} />,
    },
  ];

  return (
    <div className="animate-fade-in">
      {/* 1. Page Header */}
      <div className="velica-page-header">
        <div className="velica-page-header-start">
          <h1 className="velica-page-title">
            {translateUI("Bài thi và bài tập")}
          </h1>
        </div>
      </div>

      {/* 2. Filter Toolbar */}
      <div className="velica-filter-toolbar">
        <div className="velica-filter-search">
          <FilterBar initialSearch={search}
            placeholder={translateUI("Tìm kiếm bài thi theo tên hoặc lớp học phần...")}
            onSearchChange={(val) => {
              setSearch(val);
              setPage(1);
            }}
          />
        </div>

        <Segmented
          value={filterTab}
          onChange={(val) => {
            setFilterTab(val as string);
            setPage(1);
          }}
          options={[
            { label: translateUI("Tất cả ({count})", { count: publishedAssessments.length }), value: 'ALL' },
            { label: translateUI("Chưa nộp ({count})", { count: pendingCount }), value: 'PENDING' },
            { label: translateUI("Đã nộp ({count})", { count: completedCount }), value: 'COMPLETED' },
          ]}
        />
      </div>

      {/* 3. Table of Assessments */}
        <RecordTable
          dataSource={filteredAssessments}
          columns={columns}
          rowKey="id"
          loading={loading}
          pagination={{
            current: page,
            pageSize: pageSize,
            showSizeChanger: true,
            pageSizeOptions: ['8', '15', '25'],
            showTotal: (total, [first, last]) => translateUI("Hiển thị {first}–{last} / {total} bài thi", { first, last, total }),
            onChange: (p, ps) => {
              setPage(p);
              setPageSize(ps);
            },
          }}
          size="middle"
          scroll={{ x: 722 }}
        />

    </div>
  );
};
