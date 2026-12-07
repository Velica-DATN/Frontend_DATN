import React, { useState, useEffect } from 'react';
import {
  Button,
  Space,
  Typography,
  Tag,
  Drawer,
  Form,
  Input,
  InputNumber,
  Select,
  Tabs,
  Row,
  Col,
  Spin,
  Empty,
} from 'antd';
import { ActionTable as Table } from '@/components/velica/ActionTable/ActionTable';
import {
  Check,
  ExternalLink,
  Eye,
} from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { mockService } from '../../../api/mocks/mockService';
import { notifySuccess, notifyError } from '../../../utils/notify';
import { isLowScore } from '../../../utils/scoreUtils';
import { GradeAppeal, Assessment, Submission, Question } from '../../../interfaces/velica.interfaces';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';
import { PageBackBar } from '../../../components/velica/PageBackBar/PageBackBar';
import { StatusBadge } from '../../../components/velica/StatusBadge/StatusBadge';
import { MathRenderer } from '../../../components/velica/MathRenderer/MathRenderer';
import { APPEAL_STATUS, QUESTION_TYPE } from '../../../constants/assessmentConstants';

const { Text } = Typography;

export const GradeAppeals: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [appeals, setAppeals] = useState<GradeAppeal[]>([]);
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [selectedAssessmentId, setSelectedAssessmentId] = useState<string>(id || 'all');
  const [loading, setLoading] = useState(true);
  const [selectedAppeal, setSelectedAppeal] = useState<GradeAppeal | null>(null);
  const [regradeModalOpen, setRegradeModalOpen] = useState(false);
  const [activeDrawerTab, setActiveDrawerTab] = useState<'review' | 'submission'>('review');
  const [appealSubmission, setAppealSubmission] = useState<Submission | null>(null);
  const [bankQuestions, setBankQuestions] = useState<Question[]>([]);
  const [loadingSubmission, setLoadingSubmission] = useState(false);

  const [form] = Form.useForm();

  const loadData = async (filterAsmId?: string) => {
    setLoading(true);
    const targetFilter = filterAsmId !== undefined ? filterAsmId : selectedAssessmentId;
    const [data, asms] = await Promise.all([
      mockService.getAppeals(targetFilter === 'all' ? undefined : targetFilter),
      mockService.getAssessments(),
    ]);
    setAppeals(data);
    setAssessments(asms);
    setLoading(false);
  };

  useEffect(() => {
    loadData(id || 'all');
    if (id) {
      setSelectedAssessmentId(id);
    }
    // Intentional: Synchronize filter with route param 'id' on navigation
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const handleAssessmentFilterChange = (asmId: string) => {
    setSelectedAssessmentId(asmId);
    loadData(asmId);
  };

  const handleOpenRegrade = async (
    appeal: GradeAppeal,
    initialTab: 'review' | 'submission' = 'review'
  ) => {
    setSelectedAppeal(appeal);
    setActiveDrawerTab(initialTab);
    form.setFieldsValue({
      newScore: appeal.updatedScore !== undefined ? appeal.updatedScore : appeal.currentScore,
      response: appeal.teacherResponse || '',
    });
    setRegradeModalOpen(true);
    setLoadingSubmission(true);
    setAppealSubmission(null);
    try {
      const [sub, questions] = await Promise.all([
        mockService.getSubmissionById(appeal.submissionId),
        bankQuestions.length > 0 ? Promise.resolve(bankQuestions) : mockService.getQuestions(),
      ]);
      setAppealSubmission(sub);
      if (bankQuestions.length === 0) setBankQuestions(questions);
    } finally {
      setLoadingSubmission(false);
    }
  };

  const handleSaveRegrade = async () => {
    try {
      const values = await form.validateFields();
      if (!selectedAppeal) return;

      const trimmedResp = values.response?.trim();
      // Audit trail requirement: When changing student score, explanation is required
      if (values.newScore !== selectedAppeal.currentScore && !trimmedResp) {
        notifyError(t('pages.gradeAppeals.reasonReqErr'));
        return;
      }

      // UC78: Block resolving appeal if classroom gradebook is locked
      const targetAsm = assessments.find((a) => a.id === selectedAppeal.assessmentId);
      const gbConfig = await mockService.getGradebookConfig(targetAsm?.classId || 'cls-101');
      if (gbConfig.isLocked) {
        notifyError(t('gradebook.lockedBanner'));
        return;
      }

      await mockService.respondAppeal(
        selectedAppeal.id,
        APPEAL_STATUS.APPROVED,
        trimmedResp || t('pages.gradeAppeals.defaultApprovedResp'),
        values.newScore
      );

      notifySuccess(
        t('pages.gradeAppeals.regradeSuccess', { name: selectedAppeal.studentName, score: values.newScore })
      );

      setRegradeModalOpen(false);
      loadData();
    } catch (err) {
      if (err && typeof err === 'object' && 'errorFields' in err) return;
      notifyError(err, t('pages.gradeAppeals.regradeErr'));
    }
  };

  const handleRejectAppeal = async () => {
    try {
      const values = form.getFieldsValue();
      if (!selectedAppeal) return;

      const trimmedResp = values.response?.trim();
      if (!trimmedResp) {
        notifyError(t('pages.gradeAppeals.rejectReasonReqErr'));
        return;
      }

      // UC78: Block rejecting appeal if classroom gradebook is locked
      const targetAsm = assessments.find((a) => a.id === selectedAppeal.assessmentId);
      const gbConfig = await mockService.getGradebookConfig(targetAsm?.classId || 'cls-101');
      if (gbConfig.isLocked) {
        notifyError(t('gradebook.lockedBanner'));
        return;
      }

      await mockService.respondAppeal(
        selectedAppeal.id,
        APPEAL_STATUS.REJECTED,
        trimmedResp,
        selectedAppeal.currentScore
      );

      notifySuccess(
        t('pages.gradeAppeals.rejectSuccess', { name: selectedAppeal.studentName, score: selectedAppeal.currentScore })
      );

      setRegradeModalOpen(false);
      loadData();
    } catch (err) {
      notifyError(err, t('pages.gradeAppeals.rejectErr'));
    }
  };

  const columns = [
    {
      title: t('common.stt'),
      key: 'stt',
      width: 56,
      align: 'center' as const,
      render: (_: unknown, __: unknown, idx: number) => (
        <span className="font-semibold text-xs text-secondary-color">{idx + 1}</span>
      ),
    },
    {
      title: t('pages.gradeAppeals.colStudent'),
      dataIndex: 'studentName',
      key: 'studentName',
      width: 185,
      render: (name: string, record: GradeAppeal) => (
        <div>
          <span className="velica-cell-title d-block font-semibold text-slate-900">
            {name}
          </span>
          <span className="velica-cell-desc d-block text-xs text-muted-color">
            {record.createdAt.replace('T', ' ').slice(0, 16)}
          </span>
        </div>
      ),
    },
    {
      title: t('pages.gradeAppeals.colAssessment'),
      dataIndex: 'assessmentTitle',
      key: 'assessmentTitle',
      width: 220,
      render: (title: string, record: GradeAppeal) => (
        <div className="min-w-0">
          <Text strong className="text-sm text-primary-color d-block" style={{ whiteSpace: 'normal', lineHeight: 1.35 }} title={title}>
            {title}
          </Text>
          <span className="text-2xs text-muted-color">{t('pages.gradeAppeals.subIdPrefix')} {record.submissionId}</span>
        </div>
      ),
    },
    {
      title: t('pages.gradeAppeals.colScore'),
      key: 'score',
      width: 115,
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
      title: t('pages.gradeAppeals.colReason'),
      dataIndex: 'reason',
      key: 'reason',
      render: (reason: string) => (
        <span
          className="text-xs text-secondary-color d-block line-clamp-2"
          style={{ whiteSpace: 'normal', lineHeight: 1.45 }}
          title={reason}
        >
          {reason}
        </span>
      ),
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 115,
      align: 'center' as const,
      render: (status: string) => <StatusBadge status={status} size="sm" />,
    },
    {
      title: t('pages.gradeAppeals.colFeedback'),
      dataIndex: 'teacherResponse',
      key: 'teacherResponse',
      width: 185,
      render: (resp?: string) => (
        <span
          className={`d-block line-clamp-2 text-xs ${
            resp ? 'velica-score-high font-medium' : 'velica-cell-desc text-muted-color'
          }`}
          style={{ whiteSpace: 'normal', lineHeight: 1.45 }}
          title={resp || t('pages.gradeAppeals.noFeedbackYet')}
        >
          {resp || t('pages.gradeAppeals.noFeedbackYet')}
        </span>
      ),
    },
  ];

  return (
    <div className="animate-fade-in">
      <PageBackBar
        fallbackTo={
          id
            ? ROUTE_PATHS.TEACHER.ASSESSMENT_RESULTS.replace(':id', id)
            : ROUTE_PATHS.TEACHER.ASSESSMENTS
        }
        label={Boolean(id) ? t('pages.gradeAppeals.backResultsBtn') : undefined}
      />

      <div className="velica-page-header">
        <div className="velica-page-header-start">
          <h2 className="velica-page-title">
            {t('pages.gradeAppeals.title')}
          </h2>
        </div>

        <div className="velica-page-header-end">
          <div className="d-flex items-center gap-2">
            <span className="text-xs text-muted-color font-medium">{t('pages.gradeAppeals.filterLabel')}</span>
            <Select
              value={selectedAssessmentId}
              onChange={handleAssessmentFilterChange}
              style={{ width: 260 }}
              options={[
                { value: 'all', label: t('pages.gradeAppeals.allAssessmentsOption') },
                ...assessments.map((a) => ({
                  value: a.id,
                  label: a.title,
                })),
              ]}
            />
          </div>
        </div>
      </div>

      <div className="velica-table-container">
        <Table
          dataSource={appeals}
          columns={columns}
          rowKey="id"
          loading={loading}
          onRowView={(record) => handleOpenRegrade(record, 'review')}
          rowContextMenu={(record) => [
            {
              key: 'view',
              label: t('pages.gradeAppeals.viewSubmissionBtn'),
              icon: <Eye size={14} />,
              tone: 'primary',
              onClick: () => handleOpenRegrade(record, 'submission'),
            },
            {
              key: 'regrade',
              label: record.status === APPEAL_STATUS.PENDING ? t('pages.gradeAppeals.regradeBtn') : t('pages.gradeAppeals.regradeAgainBtn'),
              icon: <Check size={14} />,
              tone: 'edit',
              onClick: () => handleOpenRegrade(record, 'review'),
            },
            {
              key: 'openGrading',
              label: t('pages.gradeAppeals.openGradingPageBtn'),
              icon: <ExternalLink size={14} />,
              tone: 'info',
              onClick: () =>
                navigate(
                  `/teacher/submissions/${record.submissionId}/grading?appealId=${record.id}`
                ),
            },
          ]}
          pagination={{
            pageSize: 8,
            showSizeChanger: true,
            pageSizeOptions: ['8', '15', '25'],
            showTotal: (total, range) => t('pages.gradeAppeals.showingFooter', { start: range[0], end: range[1], total }),
          }}
          tableLayout="auto"
          scroll={{ x: 920 }}
        />
      </div>

      {/* Appeal Regrade Slide-Over Drawer */}
      <Drawer
        title={t('pages.gradeAppeals.modalTitle', { name: selectedAppeal?.studentName })}
        open={regradeModalOpen}
        onClose={() => setRegradeModalOpen(false)}
        footer={
          <div className="d-flex justify-between items-center w-100 flex-wrap gap-2 py-1">
            <div>
              {selectedAppeal && (
                <Button
                  size="small"
                  icon={<ExternalLink size={13} />}
                  onClick={() => {
                    setRegradeModalOpen(false);
                    navigate(`/teacher/submissions/${selectedAppeal.submissionId}/grading?appealId=${selectedAppeal.id}`);
                  }}
                >
                  {t('pages.gradeAppeals.openGradingPageBtn')}
                </Button>
              )}
            </div>
            <Space>
              <Button onClick={() => setRegradeModalOpen(false)}>
                {t('common.close')}
              </Button>
              <Button
                danger
                onClick={handleRejectAppeal}
              >
                {t('pages.gradeAppeals.rejectBtn')}
              </Button>
              <Button
                type="primary"
                icon={<Check size={14} />}
                onClick={handleSaveRegrade}
                className="velica-btn-primary"
              >
                {t('pages.gradeAppeals.approveSaveBtn')}
              </Button>
            </Space>
          </div>
        }
        width={760}
        destroyOnClose
      >
        {selectedAppeal && (
          <Tabs
            activeKey={activeDrawerTab}
            onChange={(key) => setActiveDrawerTab(key as 'review' | 'submission')}
            items={[
              {
                key: 'review',
                label: t('pages.gradeAppeals.tabReview'),
                children: (
                  <div className="py-1 d-flex flex-col gap-3">
                    <div className="p-3 bg-light border rounded-3">
                      <div className="d-flex justify-between items-center mb-1 text-xs gap-2">
                        <span className="text-muted-color">{t('pages.gradeAppeals.modalExamLabel')}</span>
                        <strong className="text-primary-color">{selectedAppeal.assessmentTitle}</strong>
                      </div>
                      <div className="d-flex justify-between items-center text-xs">
                        <span className="text-muted-color">{t('pages.gradeAppeals.modalCurrentLabel')}</span>
                        <strong className="text-brand-color fs-15">
                          {selectedAppeal.currentScore} / {selectedAppeal.maxPoints} {t('common.pointsUnit')}
                        </strong>
                      </div>
                      {selectedAppeal.updatedScore !== undefined && (
                        <div className="d-flex justify-between items-center text-xs mt-1 pt-1 border-top">
                          <span className="text-success-color font-bold">{t('pages.gradeAppeals.modalNewLabel')}</span>
                          <strong className="text-success fs-15">
                            {selectedAppeal.updatedScore} / {selectedAppeal.maxPoints} {t('common.pointsUnit')}
                          </strong>
                        </div>
                      )}
                    </div>

                    <div className="p-3 bg-white border rounded-3">
                      <div className="d-flex items-center justify-between mb-1.5 gap-2">
                        <span className="text-2xs uppercase tracking-wider text-muted-color font-bold">
                          {t('pages.gradeAppeals.modalReasonHeading')}
                        </span>
                        <Button
                          size="small"
                          type="link"
                          icon={<Eye size={13} />}
                          onClick={() => setActiveDrawerTab('submission')}
                          className="p-0 text-xs font-semibold h-auto"
                        >
                          {t('pages.gradeAppeals.viewSubmissionBtn')}
                        </Button>
                      </div>
                      <div className="text-xs text-primary-color p-2.5 bg-light rounded-2 border lh-base">
                        {selectedAppeal.reason}
                      </div>
                    </div>

                    <Form form={form} layout="vertical" className="mt-1">
                      <Form.Item
                        name="newScore"
                        label={<span className="font-semibold text-xs">{t('pages.gradeAppeals.newScoreLabel', { max: selectedAppeal.maxPoints || 10 })}</span>}
                        rules={[
                          { required: true, message: t('pages.gradeAppeals.newScoreReq') },
                          { type: 'number', min: 0, max: selectedAppeal.maxPoints || 10, message: t('pages.gradeAppeals.newScoreRange', { max: selectedAppeal.maxPoints || 10 }) },
                        ]}
                      >
                        <InputNumber
                          min={0}
                          max={selectedAppeal.maxPoints || 10}
                          step={0.25}
                          className="w-100"
                          addonAfter={t('common.pointsUnit')}
                          autoFocus
                        />
                      </Form.Item>

                      <Form.Item
                        name="response"
                        label={<span className="font-semibold text-xs">{t('pages.gradeAppeals.responseLabel')}</span>}
                      >
                        <Input.TextArea
                          rows={3}
                          placeholder={t('pages.gradeAppeals.responsePlaceholder')}
                        />
                      </Form.Item>
                    </Form>
                  </div>
                ),
              },
              {
                key: 'submission',
                label: appealSubmission
                  ? t('pages.gradeAppeals.tabSubmission', { count: appealSubmission.answers?.length || 0 })
                  : t('pages.gradeAppeals.tabSubmissionEmpty'),
                children: loadingSubmission ? (
                  <div className="text-center py-5">
                    <Spin />
                  </div>
                ) : !appealSubmission ? (
                  <Empty
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                    description={t('pages.gradeAppeals.noSubmissionDetailTitle', {
                      id: selectedAppeal.submissionId,
                    })}
                  />
                ) : (
                  <div className="py-1 d-flex flex-col gap-3">
                    {/* Submission Metadata Strip */}
                    <div className="p-3 bg-light rounded-2 border">
                      <Row gutter={[12, 8]}>
                        <Col xs={12} sm={8}>
                          <div className="text-2xs text-muted-color">
                            {t('pages.gradeAppeals.submissionMetaSubmitted')}
                          </div>
                          <div className="text-xs font-semibold text-primary-color mt-0.5">
                            {appealSubmission.submittedAt.replace('T', ' ').slice(0, 16)}
                          </div>
                        </Col>
                        <Col xs={12} sm={8}>
                          <div className="text-2xs text-muted-color">
                            {t('pages.gradeAppeals.submissionMetaStatus')}
                          </div>
                          <div className="mt-0.5">
                            {appealSubmission.isLate ? (
                              <Tag color="warning" className="m-0 text-2xs">
                                {t('pages.assessmentResults.statusLate')}
                              </Tag>
                            ) : (
                              <Tag color="success" className="m-0 text-2xs">
                                {t('pages.assessmentResults.statusOnTime')}
                              </Tag>
                            )}
                          </div>
                        </Col>
                        <Col xs={12} sm={8}>
                          <div className="text-2xs text-muted-color">
                            {t('pages.gradeAppeals.submissionMetaViolations')}
                          </div>
                          <div className="mt-0.5">
                            <Tag
                              color={appealSubmission.violationCount > 0 ? 'error' : 'green'}
                              className="m-0 text-2xs"
                            >
                              {appealSubmission.violationCount > 0
                                ? t('pages.assessmentResults.tabLeaveCount', {
                                    count: appealSubmission.violationCount,
                                  })
                                : t('pages.assessmentResults.zeroViolations')}
                            </Tag>
                          </div>
                        </Col>
                      </Row>
                    </div>

                    {/* Question & Student Answer Cards */}
                    {appealSubmission.answers?.map((ans, idx) => {
                      const fullQ = bankQuestions.find((q) => q.id === ans.questionId);
                      const isEssay = ans.questionType === QUESTION_TYPE.ESSAY;
                      const options = fullQ?.options || [];

                      return (
                        <div key={ans.questionId} className="p-3 border rounded-2 bg-white">
                          <div className="d-flex items-center justify-between flex-wrap gap-2 mb-2">
                            <div className="d-flex items-center gap-1.5 flex-wrap">
                              <span className="velica-badge-index">
                                {t('pages.assessmentResults.qIndex', { num: idx + 1 })}
                              </span>
                              <Tag color={isEssay ? 'orange' : 'blue'} className="m-0 text-2xs font-medium">
                                {t(`categories.questionTypes.${ans.questionType}`, {
                                  defaultValue: ans.questionType,
                                })}
                              </Tag>
                            </div>
                            <span className="velica-score-high text-xs font-bold">
                              {ans.pointsAwarded !== null && ans.pointsAwarded !== undefined
                                ? `${ans.pointsAwarded} / ${ans.maxPoints} ${t('common.pointsUnit')}`
                                : t('pages.assessmentResults.pendingRatio', {
                                    max: ans.maxPoints,
                                    unit: t('common.pointsUnit'),
                                  })}
                            </span>
                          </div>

                          <div className="text-xs font-semibold text-primary-color mb-2.5 lh-base">
                            <MathRenderer
                              content={
                                ans.questionContent ||
                                fullQ?.content ||
                                t('pages.assessmentResults.defaultQContent')
                              }
                            />
                          </div>

                          {!isEssay && options.length > 0 ? (
                            <div className="d-flex flex-col gap-1.5 mb-2">
                              {options.map((opt, optIdx) => {
                                const rawAns =
                                  typeof ans.studentAnswer === 'string' ? ans.studentAnswer : '';
                                const selectedIds = rawAns.split(',').filter(Boolean);
                                const isSelected =
                                  ans.studentAnswer === opt.id || selectedIds.includes(opt.id);
                                const isCorrect = Boolean(opt.isCorrect);

                                return (
                                  <div
                                    key={opt.id}
                                    className="p-2 rounded-2 d-flex items-center justify-between gap-2 text-xs"
                                    style={{
                                      backgroundColor: isCorrect
                                        ? '#F0FDF4'
                                        : isSelected
                                        ? '#FFF1F2'
                                        : '#F8FAFC',
                                      border: isCorrect
                                        ? '1px solid #86EFAC'
                                        : isSelected
                                        ? '1px solid #FDA4AF'
                                        : '1px solid #E2E8F0',
                                    }}
                                  >
                                    <div className="d-flex items-center gap-2 min-w-0">
                                      <span className="font-bold text-secondary-color">
                                        {String.fromCharCode(65 + optIdx)}.
                                      </span>
                                      <span className="text-primary-color">
                                        <MathRenderer content={opt.text} />
                                      </span>
                                    </div>
                                    <div className="d-flex items-center gap-1 shrink-0">
                                      {isSelected && (
                                        <Tag
                                          color={isCorrect ? 'success' : 'error'}
                                          className="m-0 text-3xs font-semibold"
                                        >
                                          {t('pages.gradeAppeals.studentChoiceTag')}
                                        </Tag>
                                      )}
                                      {isCorrect && (
                                        <Tag color="green" className="m-0 text-3xs font-semibold">
                                          {t('pages.submissionReview.correctOptTag')}
                                        </Tag>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          ) : (
                            <div className="p-2.5 bg-light border rounded-2 text-xs mb-2">
                              <div className="text-muted-color font-semibold mb-1">
                                {t('pages.gradeAppeals.yourAnswerHeading')}
                              </div>
                              <div
                                className="text-primary-color"
                                style={{
                                  whiteSpace: 'pre-wrap',
                                  wordBreak: 'break-word',
                                  lineHeight: 1.65,
                                }}
                              >
                                {typeof ans.studentAnswer === 'string' && ans.studentAnswer.trim() ? (
                                  <MathRenderer content={ans.studentAnswer} />
                                ) : (
                                  <span className="text-muted-color italic">
                                    {t('pages.gradeAppeals.unansweredText')}
                                  </span>
                                )}
                              </div>
                            </div>
                          )}

                          {ans.feedback && (
                            <div className="p-2 rounded-2 bg-amber-50 border border-amber-200 text-xs text-amber-900">
                              <strong>{t('pages.assessmentResults.teacherFeedbackPrefix')}</strong>{' '}
                              {ans.feedback}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ),
              },
            ]}
          />
        )}
      </Drawer>
    </div>
  );
};
