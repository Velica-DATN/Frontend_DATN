import React, { useState, useEffect } from 'react';
import { Typography, Button, Drawer, Tag, Space, Tooltip } from 'antd';
import { ActionTable as Table } from '@/components/velica/ActionTable/ActionTable';
import { ArrowLeft, CheckCircle2, Eye, ShieldAlert } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { mockService } from '../../../api/mocks/mockService';
import { GradeAppeal } from '../../../interfaces/velica.interfaces';
import { StatusBadge } from '../../../components/velica/StatusBadge/StatusBadge';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';
import { APPEAL_STATUS } from '../../../constants/assessmentConstants';
import { GradeAppealModal } from '../../../components/velica/GradeAppealModal/GradeAppealModal';
import { isLowScore } from '../../../utils/scoreUtils';

const { Text } = Typography;

export const GradeReviews: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [appeals, setAppeals] = useState<GradeAppeal[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedAppeal, setSelectedAppeal] = useState<GradeAppeal | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [appealModalOpen, setAppealModalOpen] = useState(false);

  useEffect(() => {
    const fetchAppeals = async () => {
      setLoading(true);
      const data = await mockService.getAppeals();
      setAppeals(data);
      setLoading(false);
    };
    fetchAppeals();
  }, []);

  const handleOpenDetail = (appeal: GradeAppeal) => {
    setSelectedAppeal(appeal);
    setDrawerOpen(true);
  };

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
      title: t('pages.gradeReviews.colAssessment'),
      dataIndex: 'assessmentTitle',
      key: 'assessmentTitle',
      width: 260,
      render: (title: string, record: GradeAppeal) => (
        <div>
          <Text strong className="velica-cell-title text-truncate d-block cursor-pointer hover-text-brand" onClick={() => handleOpenDetail(record)}>
            {title}
          </Text>
          <span className="velica-cell-desc d-block text-truncate">
            {t('pages.gradeReviews.submittedAtPrefix')} {record.createdAt.replace('T', ' ').slice(0, 16)}
          </span>
        </div>
      ),
    },
    {
      title: t('pages.gradeReviews.colScore'),
      key: 'score',
      width: 160,
      align: 'center' as const,
      render: (_: unknown, record: GradeAppeal) => {
        const hasUpdated =
          record.updatedScore !== undefined && record.updatedScore !== record.currentScore;
        const displayScore = hasUpdated ? record.updatedScore : record.currentScore;
        return (
          <span
            className={`text-xs ${
              isLowScore(displayScore, record.maxPoints)
                ? 'velica-score-low'
                : hasUpdated
                ? 'font-bold text-success-color'
                : 'font-semibold text-primary-color'
            }`}
          >
            {displayScore} / {record.maxPoints} {t('common.pointsUnit')}
          </span>
        );
      },
    },
    {
      title: t('pages.gradeReviews.colReason'),
      dataIndex: 'reason',
      key: 'reason',
      ellipsis: true,
      render: (reason: string, record: GradeAppeal) => (
        <Tooltip title={reason} placement="topLeft">
          <span
            className="velica-cell-desc text-truncate d-block cursor-pointer"
            onClick={() => handleOpenDetail(record)}
          >
            {reason}
          </span>
        </Tooltip>
      ),
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 140,
      render: (status: string) => <StatusBadge status={status} size="sm" />,
    },
    {
      title: t('pages.gradeReviews.colFeedback'),
      dataIndex: 'teacherResponse',
      key: 'teacherResponse',
      width: 240,
      ellipsis: true,
      render: (resp?: string, record?: GradeAppeal) => (
        <Tooltip title={resp || t('pages.gradeReviews.waitingTooltip')} placement="topLeft">
          <span
            className={`cursor-pointer text-truncate d-block ${
              resp ? 'velica-score-high font-semibold' : 'velica-cell-desc'
            }`}
            onClick={() => record && handleOpenDetail(record)}
          >
            {resp || t('pages.gradeReviews.waitingShort')}
          </span>
        </Tooltip>
      ),
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 110,
      align: 'right' as const,
      render: (_: unknown, record: GradeAppeal) => (
        <Button
          size="small"
          onClick={() => handleOpenDetail(record)}
          className="velica-btn-action"
        >
          {t('common.details')}
        </Button>
      ),
    },
  ];

  return (
    <div className="animate-fade-in">
      <div className="velica-back-nav-bar">
        <Button
          type="text"
          icon={<ArrowLeft size={14} />}
          onClick={() => navigate(ROUTE_PATHS.STUDENT.ASSESSMENTS)}
          className="velica-back-btn"
        >
          {t('pages.gradeReviews.backBtn')}
        </Button>
        <Button
          type="primary"
          icon={<ShieldAlert size={15} />}
          onClick={() => setAppealModalOpen(true)}
          className="velica-btn-primary"
        >
          {t('pages.gradeReviews.createBtn')}
        </Button>
      </div>

      <div className="velica-page-header">
        <div className="velica-page-header-start">
          <h2 className="velica-page-title">
            {t('pages.gradeReviews.title')}
          </h2>
        </div>
      </div>

      <div className="velica-table-container">
        <Table
          dataSource={appeals}
          columns={columns}
          rowKey="id"
          loading={loading}
          onRowView={(record) => handleOpenDetail(record)}
          rowContextMenu={(record) => [
            {
              key: 'view',
              label: t('common.viewDetails'),
              onClick: () => handleOpenDetail(record),
            },
            {
              key: 'submission',
              label: t('pages.gradeReviews.viewSubmissionBtn'),
              onClick: () =>
                navigate(
                  `${ROUTE_PATHS.STUDENT.ASSESSMENT_REVIEW.replace(':id', record.assessmentId)}?subId=${record.submissionId}`
                ),
            },
          ]}
          pagination={{
            pageSize: 8,
            showSizeChanger: true,
            pageSizeOptions: ['8', '15', '25'],
            showTotal: (total, range) => t('pages.gradeReviews.showingFooter', { start: range[0], end: range[1], total }),
          }}
          tableLayout="fixed"
        />
      </div>

      {/* Detail Slide-Over Drawer */}
      <Drawer
        title={<span className="font-bold">{t('pages.gradeReviews.detailModalTitle')}</span>}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        width={520}
        footer={
          <div className="d-flex justify-between items-center gap-2">
            <div>
              {selectedAppeal && (
                <Button
                  icon={<Eye size={14} />}
                  onClick={() => {
                    setDrawerOpen(false);
                    navigate(
                      `${ROUTE_PATHS.STUDENT.ASSESSMENT_REVIEW.replace(':id', selectedAppeal.assessmentId)}?subId=${selectedAppeal.submissionId}`
                    );
                  }}
                  className="velica-btn-action"
                >
                  {t('pages.gradeReviews.viewSubmissionBtn')}
                </Button>
              )}
            </div>
            <Button onClick={() => setDrawerOpen(false)} className="velica-btn-action">
              {t('common.close')}
            </Button>
          </div>
        }
      >
        {selectedAppeal && (
          <div className="d-flex flex-col gap-3">
            {/* Header Card */}
            <div className="p-3 bg-light border rounded-3">
              <div className="d-flex justify-between items-center mb-2">
                <div>
                  <span className="badge bg-light-brand text-brand-color font-bold text-xs mb-1">
                    {selectedAppeal.assessmentTitle}
                  </span>
                  <div className="text-xs text-muted-color">
                    {t('pages.gradeReviews.submittedDatePrefix')} {selectedAppeal.createdAt.replace('T', ' ').slice(0, 16)}
                  </div>
                </div>
                <StatusBadge status={selectedAppeal.status} size="sm" />
              </div>

              <div className="d-flex items-center justify-between pt-2 border-top text-xs">
                <span>{t('pages.gradeReviews.initialScoreLabel')}</span>
                <strong className="text-primary-color fs-14">
                  {selectedAppeal.currentScore} / {selectedAppeal.maxPoints} {t('common.pointsUnit')}
                </strong>
              </div>

              {selectedAppeal.updatedScore !== undefined && (
                <div className="d-flex items-center justify-between pt-1.5 text-xs text-success-color font-bold">
                  <span>{t('pages.gradeReviews.regradedScoreLabel')}</span>
                  <span className="fs-15 text-success">
                    {selectedAppeal.updatedScore} / {selectedAppeal.maxPoints} {t('common.pointsUnit')}
                  </span>
                </div>
              )}
            </div>

            {selectedAppeal.status === APPEAL_STATUS.APPROVED && (
              <div className="p-2.5 bg-brand-light border border-brand-subtle rounded-2 text-2xs text-brand-color">
                <span>
                  {t('pages.gradeReviews.syncedBanner')}
                </span>
              </div>
            )}

            {/* Student's Reason */}
            <div className="p-3 bg-white border rounded-3">
              <div className="text-xs font-bold text-secondary-color text-uppercase mb-1.5">
                {t('pages.gradeReviews.yourReasonTitle')}
              </div>
              <div className="text-xs text-primary-color p-2.5 bg-light rounded-2 border lh-base">
                {selectedAppeal.reason}
              </div>
            </div>

            {/* Teacher Feedback & Remarks */}
            <div
              className={`p-3 border rounded-3 ${
                selectedAppeal.status === APPEAL_STATUS.APPROVED
                  ? 'bg-light-green border-success-subtle'
                  : selectedAppeal.status === APPEAL_STATUS.REJECTED
                  ? 'bg-light border-danger-subtle'
                  : 'bg-light border-light'
              }`}
            >
              <div className="d-flex items-center gap-2 text-xs font-bold text-uppercase mb-1">
                <CheckCircle2
                  size={14}
                  className={
                    selectedAppeal.status === APPEAL_STATUS.APPROVED
                      ? 'text-success-color'
                      : 'text-secondary-color'
                  }
                />
                <span
                  className={
                    selectedAppeal.status === APPEAL_STATUS.APPROVED
                      ? 'text-success-color'
                      : 'text-primary-color'
                  }
                >
                  {t('pages.gradeReviews.teacherFeedbackTitle')}
                </span>
              </div>

              <div className="text-xs text-primary-color p-2 bg-white rounded-2 border lh-base mt-2">
                {selectedAppeal.teacherResponse || (
                  <span className="text-muted-color italic">
                    {t('pages.gradeReviews.pendingResponseNote')}
                  </span>
                )}
              </div>
            </div>
          </div>
        )}
      </Drawer>

      {/* Grade Appeal Creation Modal */}
      <GradeAppealModal
        open={appealModalOpen}
        onClose={() => setAppealModalOpen(false)}
        onSuccess={(newAppeal) => {
          setAppeals((prev) => [newAppeal, ...prev]);
          setAppealModalOpen(false);
        }}
      />
    </div>
  );
};
