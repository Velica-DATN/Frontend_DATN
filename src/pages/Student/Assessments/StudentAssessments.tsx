import React, { useState, useEffect } from 'react';
import {
  Card,
  Space,
  Typography,
  Tag,
  Segmented,
  Drawer,
  Form,
  Select,
  Input,
  message,
  Row,
  Col,
} from 'antd';
import { ActionTable as Table } from '@/components/velica/ActionTable/ActionTable';
import {
  FileCheck2,
  Clock,
  Eye,
  MessageSquarePlus,
  Send,
  CheckCircle2,
} from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { GradeAppealModal } from '../../../components/velica/GradeAppealModal/GradeAppealModal';
import { StatCard } from '../../../components/velica/StatCard/StatCard';
import { mockService } from '../../../api/mocks/mockService';
import { Assessment, Submission } from '../../../interfaces/velica.interfaces';
import { getScoreColorClass } from '../../../utils/scoreUtils';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';
import { StatusBadge } from '../../../components/velica/StatusBadge/StatusBadge';
import { FilterBar } from '../../../components/velica/FilterBar/FilterBar';
import { PageBackBar } from '../../../components/velica/PageBackBar/PageBackBar';
import { getAssessmentAvailability } from '../../../utils/assessmentAvailability';

const { Title, Text } = Typography;
const { TextArea } = Input;

export const StudentAssessments: React.FC = () => {
  const { t, i18n } = useTranslation();
  const locale = i18n.language === 'en' ? 'en-US' : 'vi-VN';
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterTab, setFilterTab] = useState<string>('ALL');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(8);

  // Review & Appeal Drawer states
  const [selectedSub, setSelectedSub] = useState<Submission | null>(null);
  const [reviewDrawerOpen, setReviewDrawerOpen] = useState(false);
  const [appealModalOpen, setAppealModalOpen] = useState(false);
  const [appealForm] = Form.useForm();
  const [isSubmittingAppeal, setIsSubmittingAppeal] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      const [asms, subs] = await Promise.all([
        mockService.getAssessments(),
        mockService.getSubmissions(),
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

  const handleOpenReview = (sub: Submission) => {
    navigate(`/student/assessments/${sub.assessmentId}/review`);
  };

  const handleOpenAppeal = (sub: Submission) => {
    setSelectedSub(sub);
    setAppealModalOpen(true);
  };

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
    (a) => getAssessmentAvailability(a) === 'OPEN' && !submissions.some((s) => s.assessmentId === a.id)
  ).length;

  const notifyUnavailableAssessment = (record: Assessment, availability: 'NOT_OPEN' | 'CLOSED') => {
    if (availability === 'CLOSED') {
      message.warning(t('pages.studentAssessments.closedNotify'));
      return;
    }
    if (record.startTime) {
      const timeStr = new Date(record.startTime).toLocaleString(locale, {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
      message.warning(t('pages.studentAssessments.notOpenNotifyWithTime', { time: timeStr }));
      return;
    }
    message.warning(t('pages.studentAssessments.notOpenNotify'));
  };

  const columns = [
    {
      title: 'STT',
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
      title: t('pages.studentAssessments.colTitle'),
      dataIndex: 'title',
      key: 'title',
      render: (title: string, record: Assessment) => (
        <div style={{ minWidth: 220 }}>
          <span
            className="font-semibold text-primary-color d-block"
            style={{ fontSize: 13.5, lineHeight: 1.4, whiteSpace: 'normal', wordBreak: 'break-word' }}
          >
            {title}
          </span>
          <span className="text-xs text-muted-color d-block" style={{ marginTop: 2, whiteSpace: 'normal' }}>
            {record.className || '—'} — {t('pages.studentAssessments.weightPrefix')} <strong>{record.weight}%</strong> ({record.totalQuestions} {t('common.questionsUnit')})
          </span>
        </div>
      ),
    },
    {
      title: t('pages.studentAssessments.colFormat'),
      dataIndex: 'type',
      key: 'type',
      width: 158,
      render: (type: string) => {
        const colors: Record<string, string> = {
          HOMEWORK: 'purple',
          QUIZ: 'cyan',
          MIDTERM: 'blue',
          FINAL: 'red',
          ASSIGNMENT: 'orange',
        };
        return (
          <Tag color={colors[type] || 'geekblue'} style={{ whiteSpace: 'nowrap', margin: 0 }}>
            {t(`categories.assessmentTypes.${type}`, type)}
          </Tag>
        );
      },
    },
    {
      title: t('pages.studentAssessments.colDuration'),
      dataIndex: 'timeLimitMinutes',
      key: 'timeLimitMinutes',
      width: 96,
      align: 'center' as const,
      render: (mins: number) => (
        <span style={{ whiteSpace: 'nowrap' }}>
          {mins > 0 ? `${mins} ${t('common.minutesUnit')}` : t('pages.studentAssessments.durationFree')}
        </span>
      ),
    },
    {
      title: t('pages.studentAssessments.colOpenTime'),
      dataIndex: 'startTime',
      key: 'startTime',
      width: 140,
      render: (startTime: string | null) => (
        <span className="text-xs text-secondary-color" style={{ whiteSpace: 'nowrap' }}>
          {startTime
            ? new Date(startTime).toLocaleString(locale, {
                day: '2-digit',
                month: '2-digit',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              })
            : t('pages.studentAssessments.openFree')}
        </span>
      ),
    },
    {
      title: t('pages.studentAssessments.colDeadline'),
      dataIndex: 'endTime',
      key: 'endTime',
      width: 140,
      render: (endTime: string | null) => {
        if (!endTime) {
          return (
            <span className="text-xs text-secondary-color" style={{ whiteSpace: 'nowrap' }}>
              {t('pages.studentAssessments.unlimited')}
            </span>
          );
        }
        const isPast = new Date(endTime).getTime() < Date.now();
        return (
          <span
            className={`text-xs font-semibold ${isPast ? 'text-muted-color' : 'text-primary-color'}`}
            style={{ whiteSpace: 'nowrap' }}
          >
            {new Date(endTime).toLocaleString(locale, {
              day: '2-digit',
              month: '2-digit',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            })}
          </span>
        );
      },
    },
    {
      title: t('pages.studentAssessments.colScoreStatus'),
      key: 'scoreStatus',
      width: 160,
      align: 'center' as const,
      render: (_: unknown, record: Assessment) => {
        const sub = submissions.find((s) => s.assessmentId === record.id);
        if (sub) {
          if (sub.score !== null && sub.score !== undefined) {
            return (
              <span className={getScoreColorClass(sub.score, sub.maxScore)} style={{ whiteSpace: 'nowrap' }}>
                {sub.score} / {sub.maxScore} {t('common.pointsUnit')}
              </span>
            );
          }
          return <StatusBadge status={sub.gradingStatus} size="sm" />;
        }
        const availability = getAssessmentAvailability(record);
        if (availability === 'NOT_OPEN') {
          return (
            <StatusBadge
              status="SCHEDULED"
              label={t('pages.studentAssessments.notOpenTag')}
              size="sm"
            />
          );
        }
        if (availability === 'CLOSED') {
          return <StatusBadge status="CLOSED" size="sm" />;
        }
        return (
          <StatusBadge
            status="PUBLISHED"
            label={t('pages.studentAssessments.statusOpen')}
            size="sm"
          />
        );
      },
    },
  ];

  return (
    <div className="animate-fade-in">
      <PageBackBar fallbackTo={ROUTE_PATHS.STUDENT.CLASSES} />

      {/* 1. Page Header */}
      <div className="velica-page-header">
        <div className="velica-page-header-start">
          <h2 className="velica-page-title">
            {t('pages.studentAssessments.title')}
          </h2>
        </div>
      </div>

      {/* K12Online Student Assessment Summary */}
      <Row gutter={[16, 16]} className="mb-4">
        <Col xs={24} sm={8}>
          <StatCard
            title={t('pages.studentAssessments.statTotalTitle')}
            value={publishedAssessments.length}
            accent="blue"
            subtext={t('pages.studentAssessments.statTotalSub')}
          />
        </Col>
        <Col xs={24} sm={8}>
          <StatCard
            title={t('pages.studentAssessments.statPendingTitle')}
            value={pendingCount}
            accent="orange"
            subtext={t('pages.studentAssessments.statPendingSub')}
          />
        </Col>
        <Col xs={24} sm={8}>
          <StatCard
            title={t('pages.studentAssessments.statCompletedTitle')}
            value={completedCount}
            accent="green"
            subtext={t('pages.studentAssessments.statCompletedSub')}
          />
        </Col>
      </Row>

      {/* 2. Filter Toolbar */}
      <div className="velica-filter-toolbar">
        <div className="velica-filter-search">
          <FilterBar
            placeholder={t('pages.studentAssessments.searchPlaceholder')}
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
            { label: t('pages.studentAssessments.tabAll'), value: 'ALL' },
            { label: t('pages.studentAssessments.tabPending'), value: 'PENDING' },
            { label: t('pages.studentAssessments.tabCompleted'), value: 'COMPLETED' },
          ]}
        />
      </div>

      {/* 3. Table of Assessments */}
      <div className="velica-table-container">
        <Table
          dataSource={filteredAssessments}
          columns={columns}
          rowKey="id"
          loading={loading}
          onRowView={(record) => {
            const sub = submissions.find((s) => s.assessmentId === record.id);
            if (sub) {
              handleOpenReview(sub);
              return;
            }
            const availability = getAssessmentAvailability(record);
            if (availability === 'OPEN') {
              navigate(ROUTE_PATHS.STUDENT.ASSESSMENT_INSTRUCTIONS.replace(':id', record.id));
            } else {
              notifyUnavailableAssessment(record, availability);
            }
          }}
          rowContextMenu={(record) => {
            const sub = submissions.find((s) => s.assessmentId === record.id);
            if (sub) {
              return [
                {
                  key: 'review',
                  label: t('pages.studentAssessments.reviewWorkBtn'),
                  onClick: () => handleOpenReview(sub),
                },
              ];
            }
            const availability = getAssessmentAvailability(record);
            if (availability === 'OPEN') {
              return [
                {
                  key: 'start',
                  label: t('pages.studentAssessments.startExamBtn'),
                  onClick: () =>
                    navigate(ROUTE_PATHS.STUDENT.ASSESSMENT_INSTRUCTIONS.replace(':id', record.id)),
                },
              ];
            }
            return [
              {
                key: 'statusInfo',
                label:
                  availability === 'NOT_OPEN'
                    ? t('pages.studentAssessments.notOpenTag')
                    : t('statuses.CLOSED'),
                onClick: () => notifyUnavailableAssessment(record, availability),
              },
            ];
          }}
          pagination={{
            current: page,
            pageSize: pageSize,
            showSizeChanger: true,
            pageSizeOptions: ['8', '15', '25'],
            showTotal: (total, range) => t('pages.studentAssessments.showingFooter', { start: range[0], end: range[1], total }),
            onChange: (p, ps) => {
              setPage(p);
              setPageSize(ps);
            },
          }}
          size="middle"
          tableLayout="auto"
          scroll={{ x: 'max-content' }}
        />
      </div>

      {/* Grade Appeal Modal */}
      <GradeAppealModal
        open={appealModalOpen}
        onClose={() => setAppealModalOpen(false)}
        preselectedAssessmentId={selectedSub?.assessmentId}
        onSuccess={() => {
          setAppealModalOpen(false);
          navigate(ROUTE_PATHS.STUDENT.GRADE_REVIEWS);
        }}
      />
    </div>
  );
};
