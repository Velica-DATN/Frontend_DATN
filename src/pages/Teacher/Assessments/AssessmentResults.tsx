import React, { useState, useEffect, useCallback } from 'react';
import {
  Button,
  Space,
  Typography,
  Row,
  Col,
  Tag,
  Modal,
  Drawer,
  Form,
  Input,
  InputNumber,
  Tooltip,
  Segmented,
} from 'antd';
import { ActionTable as Table } from '@/components/velica/ActionTable/ActionTable';
import {
  ArrowLeft,
  CheckCircle,
  Edit,
  Download,
  BarChart3,
  Eye,
  AlertTriangle,
  ShieldCheck,
  History,
} from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AUDIT_MODIFICATION_TYPE_CATALOG } from '../../../constants/catalogConstants';
import { mockService } from '../../../api/mocks/mockService';
import { notifySuccess, notifyError } from '../../../utils/notify';
import { getScoreColorClass } from '../../../utils/scoreUtils';
import { Assessment, Submission, GradeAppeal, GradeAuditLog } from '../../../interfaces/velica.interfaces';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';
import { StatCard } from '../../../components/velica/StatCard/StatCard';
import { FilterBar } from '../../../components/velica/FilterBar/FilterBar';

const { Title, Text } = Typography;

export const AssessmentResults: React.FC = () => {
  const { t, i18n } = useTranslation();
  const locale = i18n.language === 'en' ? 'en-US' : 'vi-VN';
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [assessment, setAssessment] = useState<Assessment | null>(null);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [appeals, setAppeals] = useState<GradeAppeal[]>([]);
  const [assessmentAudits, setAssessmentAudits] = useState<GradeAuditLog[]>([]);
  const [auditDrawerOpen, setAuditDrawerOpen] = useState(false);
  const [auditTypeFilter, setAuditTypeFilter] = useState<'ALL' | 'MANUAL' | 'APPEAL'>('ALL');
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [overrideDrawerOpen, setOverrideDrawerOpen] = useState(false);
  const [selectedSub, setSelectedSub] = useState<Submission | null>(null);
  const [viewSubDrawerOpen, setViewSubDrawerOpen] = useState(false);
  const [selectedViewSub, setSelectedViewSub] = useState<Submission | null>(null);

  const [form] = Form.useForm();

  const loadData = useCallback(async () => {
    setLoading(true);
    const [asm, subs, appList, audits] = await Promise.all([
      mockService.getAssessmentById(id || 'asm-1'),
      mockService.getSubmissions(id),
      mockService.getAppeals(id),
      mockService.getGradeAuditLogs({ assessmentId: id || 'asm-1' }),
    ]);
    setAssessment(asm);
    setSubmissions(subs);
    setAppeals(appList);
    setAssessmentAudits(audits);
    setLoading(false);
  }, [id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // UC73: Confirm & publish official exam grades
  const handleConfirmOfficial = () => {
    Modal.confirm({
      title: t('pages.assessmentResults.publishConfirmTitle'),
      content: t('pages.assessmentResults.publishConfirmDesc'),
      okText: t('common.confirm'),
      cancelText: t('common.cancel'),
      okButtonProps: { style: { backgroundColor: '#10B981', borderColor: '#10B981', borderRadius: '8px' } },
      cancelButtonProps: { style: { borderRadius: '8px' } },
      onOk: async () => {
        try {
          await mockService.publishOfficialGrades(id || 'asm-1');
          notifySuccess(t('pages.assessmentResults.publishSuccess'));
          loadData();
        } catch (err: any) {
          notifyError(err, t('pages.assessmentResults.publishErr'));
        }
      },
    });
  };

  const scoreMetrics = React.useMemo(() => {
    const scored = submissions.map((s) => s.score).filter((sc): sc is number => sc !== null && sc !== undefined);
    if (scored.length === 0) {
      return { avg: '—', highest: '—', lowest: '—', belowAvg: 0 };
    }
    const avg = (scored.reduce((a, b) => a + b, 0) / scored.length).toFixed(2);
    const highest = Math.max(...scored).toFixed(1);
    const lowest = Math.min(...scored).toFixed(1);
    const belowAvg = scored.filter((s) => s < 5.0).length;
    return { avg, highest, lowest, belowAvg };
  }, [submissions]);

  // Backlog Domain 3 Item 13: Override Student Grade
  const handleOpenOverride = (sub: Submission) => {
    setSelectedSub(sub);
    form.setFieldsValue({
      newScore: sub.score || 0,
      reason: '',
    });
    setOverrideDrawerOpen(true);
  };

  const handleSaveOverride = async () => {
    try {
      const values = await form.validateFields();
      if (!selectedSub) return;

      const trimmedReason = values.reason?.trim();
      if (!trimmedReason || trimmedReason.length < 5) {
        notifyError(t('pages.assessmentResults.overrideReasonReqErr'));
        return;
      }

      await mockService.overrideGrade(selectedSub.id, values.newScore, trimmedReason, 'MANUAL');
      notifySuccess(t('pages.assessmentResults.overrideSuccess', { name: selectedSub.studentName, score: values.newScore }));
      setOverrideDrawerOpen(false);
      loadData();
    } catch (err) {
      if (err && typeof err === 'object' && 'errorFields' in err) return;
      notifyError(err, t('pages.assessmentResults.overrideErr'));
    }
  };

  const filteredSubmissions = submissions.filter((s) =>
    s.studentName.toLowerCase().includes(search.toLowerCase())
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
      title: t('pages.assessmentResults.colStudent'),
      dataIndex: 'studentName',
      key: 'studentName',
      ellipsis: true,
      render: (name: string, record: Submission) => {
        const studentAppeal = appeals.find(
          (a) => a.submissionId === record.id || a.studentName === record.studentName
        );
        return (
          <div style={{ maxWidth: 260 }}>
            <div className="d-flex items-center gap-1.5 flex-wrap">
              <Tooltip title={name}>
                <Text strong className="velica-cell-title text-truncate d-inline-block" style={{ maxWidth: 180 }}>
                  {name}
                </Text>
              </Tooltip>
              {studentAppeal && (
                <Tooltip title={t('pages.assessmentResults.appealBadgeTooltip', { reason: studentAppeal.reason })}>
                  <Tag
                    color="purple"
                    className="m-0 text-2xs font-bold cursor-pointer"
                    onClick={() =>
                      navigate(
                        `/teacher/submissions/${record.id}/grading?appealId=${studentAppeal.id}`
                      )
                    }
                  >
                    {t('pages.assessmentResults.appealBadgeLabel')}
                  </Tag>
                </Tooltip>
              )}
            </div>
            <Text type="secondary" className="velica-cell-desc text-truncate d-block">
              {t('pages.assessmentResults.submittedAtPrefix')} {record.submittedAt}
            </Text>
          </div>
        );
      },
    },
    {
      title: t('pages.assessmentResults.colSubmissionStatus'),
      dataIndex: 'isLate',
      key: 'isLate',
      render: (isLate: boolean) =>
        isLate
          ? <Tag color="warning" className="rounded-2">{t('pages.assessmentResults.statusLate')}</Tag>
          : <Tag color="success" className="rounded-2">{t('pages.assessmentResults.statusOnTime')}</Tag>,
    },
    {
      title: t('pages.assessmentResults.colViolations'),
      dataIndex: 'violationCount',
      key: 'violationCount',
      align: 'center' as const,
      render: (v: number) =>
        v > 0 ? (
          <Tooltip title={t('pages.assessmentResults.violationTooltip', { count: v })}>
            <Tag color="error" className="rounded-2 cursor-pointer">
              {t('pages.assessmentResults.timesCount', { count: v })}
            </Tag>
          </Tooltip>
        ) : (
          <span className="text-muted-color">{t('pages.assessmentResults.zeroTimes')}</span>
        ),
    },
    {
      title: t('pages.assessmentResults.colOfficialScore'),
      dataIndex: 'score',
      key: 'score',
      align: 'center' as const,
      render: (score: number | null, record: Submission) => {
        const hasOverride = record.isOverridden || assessmentAudits.some((a) => a.submissionId === record.id);
        return (
          <div className="d-flex items-center justify-center gap-1.5 flex-wrap">
            <span
              className={getScoreColorClass(
                score,
                record.maxScore,
                'font-bold text-base text-success-color',
                'font-bold text-base text-warning-color'
              )}
            >
              {score !== null ? `${score} / ${record.maxScore}` : t('pages.assessmentResults.noScoreYet')}
            </span>
            {hasOverride && (
              <Tooltip title={t('pages.assessmentResults.overriddenTooltip')}>
                <Tag color="purple" className="m-0 text-2xs cursor-pointer" onClick={() => setAuditDrawerOpen(true)}>
                  {t('pages.assessmentResults.overriddenTag')}
                </Tag>
              </Tooltip>
            )}
          </div>
        );
      },
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 245,
      fixed: 'right' as const,
      align: 'right' as const,
      render: (_: unknown, record: Submission) => {
        const studentAppeal = appeals.find(
          (a) => a.submissionId === record.id || a.studentName === record.studentName
        );
        return (
          <Space size={6}>
            <Button
              type="text"
              onClick={() => {
                navigate(
                  `/teacher/submissions/${record.id}/grading${studentAppeal ? `?appealId=${studentAppeal.id}` : ''}`
                );
              }}
              className="text-brand-color font-medium"
            >
              {t('pages.assessmentResults.viewSubBtn')}
            </Button>
            {studentAppeal ? (
              <Button
                type="text"
                onClick={() => {
                  navigate(
                    `/teacher/submissions/${record.id}/grading?appealId=${studentAppeal.id}`
                  );
                }}
                className="text-amber-600 font-bold"
              >
                {t('pages.assessmentResults.gradeAppealBtn')}
              </Button>
            ) : (
              <Button
                type="text"
                icon={<Edit size={15} className="text-secondary-color" />}
                onClick={() => handleOpenOverride(record)}
                className="text-secondary-color font-medium"
              >
                {t('pages.assessmentResults.overrideBtn')}
              </Button>
            )}
          </Space>
        );
      },
    },
  ];

  // UC-GRD-07: Export Assessment Gradebook
  const handleExportGradebook = () => {
    const csvContent =
      '\uFEFF' +
      `${t('pages.assessmentResults.csvHeader')}\n` +
      submissions
        .map(
          (s) =>
            `"${s.studentId}","${s.studentName}","${s.submittedAt}","${s.isLate ? t('pages.assessmentResults.csvLate') : t('pages.assessmentResults.csvOnTime')}","${s.violationCount || 0}","${s.score ?? t('pages.assessmentResults.csvPending')}","${s.maxScore}"`
        )
        .join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `${t('pages.assessmentResults.csvFilePrefix')}_${assessment?.title || t('pages.assessmentResults.csvDefaultName')}_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    notifySuccess(t('pages.assessmentResults.exportSuccess'));
  };

  return (
    <div className="animate-fade-in">
      <div className="velica-back-nav-bar">
        <Button
          type="text"
          icon={<ArrowLeft size={14} />}
          onClick={() => navigate(ROUTE_PATHS.TEACHER.ASSESSMENTS)}
          className="velica-back-btn"
        >
          {t('pages.assessmentResults.backBtn')}
        </Button>
      </div>

      <div className="velica-page-header">
        <div className="velica-page-header-start">
          <Title level={4} className="velica-page-title">
            {t('pages.assessmentResults.title', {
              title: assessment?.title || t('pages.assessmentResults.defaultTitle'),
            })}
          </Title>
        </div>

        <div className="velica-page-header-end">
          <Button
            icon={<ShieldCheck size={15} className="text-brand-color" />}
            onClick={() =>
              navigate(ROUTE_PATHS.TEACHER.ASSESSMENT_APPEALS.replace(':id', id || 'asm-1'))
            }
            className="velica-btn-action"
          >
            {t('pages.assessmentResults.appealsBtn')} {appeals.length > 0 ? `(${appeals.length})` : ''}
          </Button>
          <Button
            icon={<BarChart3 size={15} />}
            onClick={() =>
              navigate(
                `/teacher/classes/${assessment?.classId || 'cls-101'}?tab=analytics&subView=PSYCHOMETRICS&assessmentId=${id || 'asm-1'}`
              )
            }
            className="velica-btn-action"
          >
            {t('pages.assessmentResults.cttBtn')}
          </Button>
          <Button
            icon={<Download size={15} />}
            onClick={handleExportGradebook}
            className="velica-btn-action"
          >
            {t('pages.assessmentResults.exportBtn')}
          </Button>
          <Button
            icon={<History size={15} className="text-purple" />}
            onClick={() => setAuditDrawerOpen(true)}
            className="velica-btn-action"
          >
            {t('pages.assessmentResults.auditBtn', { count: assessmentAudits.length })}
          </Button>
          <Button
            type="primary"
            icon={<CheckCircle size={16} />}
            onClick={handleConfirmOfficial}
            className="velica-btn-publish"
          >
            {t('pages.assessmentResults.publishBtn')}
          </Button>
        </div>
      </div>

      {/* Result Metrics (Dynamically computed from submissions) */}
      <Row gutter={[16, 16]} className="mb-4">
        <Col xs={24} sm={6}>
          <StatCard
            title={t('pages.assessmentResults.avgScoreTitle')}
            value={`${scoreMetrics.avg} / 10`}
            accent="blue"
          />
        </Col>
        <Col xs={24} sm={6}>
          <StatCard
            title={t('pages.assessmentResults.highestScoreTitle')}
            value={`${scoreMetrics.highest} / 10`}
            accent="green"
          />
        </Col>
        <Col xs={24} sm={6}>
          <StatCard
            title={t('pages.assessmentResults.lowestScoreTitle')}
            value={`${scoreMetrics.lowest} / 10`}
            accent="orange"
            subtext={`${scoreMetrics.belowAvg} < 5.0`}
          />
        </Col>
        <Col xs={24} sm={6}>
          <StatCard
            title={t('pages.assessmentResults.submissionsTitle')}
            value={`${submissions.length}`}
            accent="purple"
            subtext={assessment?.isOfficialGradesPublished ? t('statuses.PUBLISHED') : t('statuses.DRAFT')}
          />
        </Col>
      </Row>

      <FilterBar
        placeholder={t('pages.assessmentResults.searchPlaceholder')}
        onSearchChange={setSearch}
      />

      <div className="velica-table-container">
        <Table
          dataSource={filteredSubmissions}
          columns={columns}
          rowKey="id"
          loading={loading}
          onRowView={(record) => {
            const studentAppeal = appeals.find(
              (a) => a.submissionId === record.id || a.studentName === record.studentName
            );
            navigate(
              `/teacher/submissions/${record.id}/grading${studentAppeal ? `?appealId=${studentAppeal.id}` : ''}`
            );
          }}
          rowContextMenu={(record) => {
            const studentAppeal = appeals.find(
              (a) => a.submissionId === record.id || a.studentName === record.studentName
            );
            return [
              {
                key: 'view',
                label: t('pages.assessmentResults.viewSubBtn'),
                onClick: () =>
                  navigate(
                    `/teacher/submissions/${record.id}/grading${studentAppeal ? `?appealId=${studentAppeal.id}` : ''}`
                  ),
              },
              ...(studentAppeal
                ? [
                    {
                      key: 'appeal',
                      label: t('pages.assessmentResults.gradeAppealBtn'),
                      onClick: () =>
                        navigate(
                          `/teacher/submissions/${record.id}/grading?appealId=${studentAppeal.id}`
                        ),
                    },
                  ]
                : [
                    {
                      key: 'override',
                      label: t('pages.assessmentResults.overrideCtxLabel'),
                      onClick: () => handleOpenOverride(record),
                    },
                  ]),
            ];
          }}
          pagination={{
            pageSize: 8,
            showSizeChanger: true,
            pageSizeOptions: ['8', '15', '25', '50'],
            showTotal: (total, range) => t('pages.assessmentResults.showingFooter', { start: range[0], end: range[1], total }),
          }}
          scroll={{ x: 'max-content' }}
        />
      </div>

      {/* Override Grade Slide-Over Drawer */}
      <Drawer
        title={t('pages.assessmentResults.overrideModalTitle', { name: selectedSub?.studentName })}
        open={overrideDrawerOpen}
        onClose={() => setOverrideDrawerOpen(false)}
        width={480}
        footer={
          <div className="d-flex justify-end gap-2">
            <Button onClick={() => setOverrideDrawerOpen(false)} className="velica-btn-action">
              {t('common.cancel')}
            </Button>
            <Button
              type="primary"
              onClick={handleSaveOverride}
              className="velica-btn-primary"
            >
              {t('pages.assessmentResults.updateScoreBtn')}
            </Button>
          </div>
        }
      >
        <Form form={form} layout="vertical" className="velica-drawer-form">
          <div className="velica-clo-card mb-3">
            <Text type="secondary">{t('pages.assessmentResults.currentScoreLabel')}</Text>{' '}
            <Text strong className="text-brand-color font-bold text-base">
              {selectedSub?.score} / {selectedSub?.maxScore} {t('common.pointsUnit')}
            </Text>
          </div>

          <Form.Item
            name="newScore"
            label={t('pages.assessmentResults.newScoreFieldLabel')}
            rules={[
              { required: true, message: t('pages.assessmentResults.newScoreReq') },
              { type: 'number', min: 0, max: selectedSub?.maxScore || 10, message: t('pages.assessmentResults.newScoreRange', { max: selectedSub?.maxScore || 10 }) },
            ]}
          >
            <InputNumber min={0} max={selectedSub?.maxScore || 10} step={0.25} className="w-100" />
          </Form.Item>

          <Form.Item
            name="reason"
            label={t('pages.assessmentResults.reasonFieldLabel')}
            rules={[{ required: true, message: t('pages.assessmentResults.reasonFieldReq') }]}
          >
            <Input.TextArea
              rows={4}
              placeholder={t('pages.assessmentResults.auditReasonPlaceholder')}
            />
          </Form.Item>
        </Form>
      </Drawer>

      {/* View Full Student Submission Slide-Over Drawer */}
      <Drawer
        title={t('pages.assessmentResults.subModalTitle', { name: selectedViewSub?.studentName })}
        open={viewSubDrawerOpen}
        onClose={() => setViewSubDrawerOpen(false)}
        width={640}
        footer={
          <div className="d-flex justify-end gap-2">
            <Button onClick={() => setViewSubDrawerOpen(false)} className="velica-btn-action">
              {t('common.close')}
            </Button>
            {selectedViewSub && (
              <Button
                type="primary"
                icon={<Edit size={14} />}
                onClick={() => {
                  handleOpenOverride(selectedViewSub);
                }}
                className="velica-btn-primary"
              >
                {t('pages.assessmentResults.overrideCtxLabel')}
              </Button>
            )}
          </div>
        }
      >
        {selectedViewSub && (
          <div>
            {/* Overview Summary Box */}
            <div className="p-3 bg-muted rounded-2 border mb-4">
              <Row gutter={[12, 12]}>
                <Col span={8}>
                  <div className="text-xs text-muted-color">{t('pages.assessmentResults.officialScoreLabel')}</div>
                  <div className="velica-score-high text-lg font-bold">
                    {selectedViewSub.score !== null ? `${selectedViewSub.score} / ${selectedViewSub.maxScore} ${t('common.pointsUnit')}` : t('pages.assessmentResults.pendingShort')}
                  </div>
                </Col>
                <Col span={8}>
                  <div className="text-xs text-muted-color">{t('pages.assessmentResults.subStatusLabel')}</div>
                  <div className="font-semibold text-xs mt-1">
                    {selectedViewSub.isLate ? (
                      <Tag color="warning">{t('pages.assessmentResults.statusLate')}</Tag>
                    ) : (
                      <Tag color="success">{t('pages.assessmentResults.statusOnTime')}</Tag>
                    )}
                  </div>
                </Col>
                <Col span={8}>
                  <div className="text-xs text-muted-color">{t('pages.assessmentResults.violationAlertLabel')}</div>
                  <div className="font-semibold text-xs mt-1">
                    {selectedViewSub.violationCount > 0 ? (
                      <Tag color="error">{t('pages.assessmentResults.tabLeaveCount', { count: selectedViewSub.violationCount })}</Tag>
                    ) : (
                      <Tag color="green">{t('pages.assessmentResults.zeroViolations')}</Tag>
                    )}
                  </div>
                </Col>
              </Row>
            </div>

            {/* Questions Breakdown */}
            <h4 className="text-sm font-bold text-primary-color mb-3">
              {t('pages.assessmentResults.answersBreakdownHeading', { count: selectedViewSub.answers?.length || 0 })}
            </h4>

            {selectedViewSub.answers?.map((ans, idx) => (
              <div key={ans.questionId} className="p-3 border rounded-2 mb-3 bg-white shadow-2xs">
                <div className="d-flex items-center justify-between mb-2">
                  <div className="d-flex items-center gap-2">
                    <span className="font-bold text-xs text-brand-color">
                      {t('pages.assessmentResults.qIndex', { num: idx + 1 })}
                    </span>
                    <Tag color={ans.questionType === 'ESSAY' ? 'orange' : 'blue'} className="text-xs">
                      {ans.questionType === 'ESSAY' ? t('pages.assessmentResults.typeEssay') : t('pages.assessmentResults.typeMcq')}
                    </Tag>
                  </div>
                  <span className="velica-score-high text-xs font-bold">
                    {ans.pointsAwarded !== null && ans.pointsAwarded !== undefined
                      ? `${ans.pointsAwarded} / ${ans.maxPoints} ${t('common.pointsUnit')}`
                      : t('pages.assessmentResults.pendingRatio', { max: ans.maxPoints, unit: t('common.pointsUnit') })}
                  </span>
                </div>

                <div className="text-xs font-medium text-primary-color mb-2">
                  {ans.questionContent || t('pages.assessmentResults.defaultQContent')}
                </div>

                <div className="p-3 bg-white border rounded-2 text-xs mb-2 shadow-2xs">
                  <div className="text-muted-color font-semibold mb-1">{t('pages.assessmentResults.studentAnswerLabel')}</div>
                  <div
                    className="font-medium text-primary-color"
                    style={{
                      whiteSpace: 'pre-wrap',
                      wordBreak: 'break-word',
                      overflowWrap: 'break-word',
                      lineHeight: 1.8,
                    }}
                  >
                    {typeof ans.studentAnswer === 'string' ? ans.studentAnswer : JSON.stringify(ans.studentAnswer)}
                  </div>
                </div>

                {ans.feedback && (
                  <div className="text-xs text-secondary-color bg-warning-bg p-2 rounded-1 border-warning-border">
                    <strong>{t('pages.assessmentResults.teacherFeedbackPrefix')}</strong> {ans.feedback}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Drawer>

      {/* Assessment Grade Audit Log Slide-Over Drawer */}
      <Drawer
        title={t('pages.assessmentResults.auditModalTitle')}
        open={auditDrawerOpen}
        onClose={() => setAuditDrawerOpen(false)}
        width={760}
        footer={
          <div className="d-flex justify-end">
            <Button onClick={() => setAuditDrawerOpen(false)} className="velica-btn-action">
              {t('common.close')}
            </Button>
          </div>
        }
      >
        <div className="mb-3 d-flex items-center justify-between flex-wrap gap-2">
          <Segmented
            value={auditTypeFilter}
            onChange={(val) => setAuditTypeFilter(val as 'ALL' | 'MANUAL' | 'APPEAL')}
            options={AUDIT_MODIFICATION_TYPE_CATALOG.map((item) => ({
              value: item.value,
              label: t(item.labelKey),
            }))}
          />
        </div>

        <Table
          dataSource={assessmentAudits.filter((log) => {
            if (auditTypeFilter !== 'ALL') {
              const currentType = log.type || 'MANUAL';
              if (currentType !== auditTypeFilter) {
                return false;
              }
            }
            return true;
          })}
          rowKey="id"
          pagination={{ pageSize: 8, showSizeChanger: true }}
          columns={[
            {
              title: t('common.stt'),
              key: 'stt',
              width: 55,
              align: 'center' as const,
              render: (_: unknown, __: unknown, idx: number) => (
                <span className="font-semibold text-xs text-muted-color">#{idx + 1}</span>
              ),
            },
            {
              title: t('pages.assessmentResults.auditColTime'),
              dataIndex: 'timestamp',
              key: 'timestamp',
              width: 130,
              render: (ts: string) => (
                <div className="text-xs">
                  <div className="font-semibold text-dark">{new Date(ts).toLocaleDateString(locale)}</div>
                  <div className="text-muted-color">{new Date(ts).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })}</div>
                </div>
              ),
            },
            {
              title: t('pages.assessmentResults.auditColType'),
              key: 'type',
              width: 125,
              render: (_: unknown, r: GradeAuditLog) => (
                <div>
                  {r.type === 'APPEAL' ? (
                    <div>
                      <Tag color="purple" className="m-0 font-semibold text-2xs">
                        {t('pages.assessmentResults.auditTypeAppeal')}
                      </Tag>
                      {r.appealId && (
                        <div className="font-mono text-2xs text-muted-color mt-0.5">
                          {r.appealId}
                        </div>
                      )}
                    </div>
                  ) : (
                    <Tag color="blue" className="m-0 font-semibold text-2xs">
                      {t('pages.assessmentResults.auditTypeManual')}
                    </Tag>
                  )}
                </div>
              ),
            },
            {
              title: t('pages.assessmentResults.auditColStudent'),
              key: 'student',
              width: 170,
              render: (_: unknown, r: GradeAuditLog) => (
                <div>
                  <div className="font-semibold text-xs text-dark">{r.studentName}</div>
                </div>
              ),
            },
            {
              title: t('pages.assessmentResults.auditColDelta'),
              key: 'scores',
              width: 130,
              align: 'center' as const,
              render: (_: unknown, r: GradeAuditLog) => (
                <div className="text-xs">
                  <del className="text-muted-color">{r.oldScore !== null ? `${r.oldScore}${t('common.pointsUnit')}` : '—'}</del>
                  {' ➔ '}
                  <strong className="text-success">{r.newScore}{t('common.pointsUnit')}</strong>
                </div>
              ),
            },
            {
              title: t('pages.assessmentResults.auditColReason'),
              key: 'reason',
              render: (_: unknown, r: GradeAuditLog) => (
                <div className="text-xs">
                  <div className="text-2xs text-muted-color mb-0.5">
                    {t('pages.assessmentResults.auditActorPrefix')} <strong className="text-dark">{r.changedBy}</strong>
                  </div>
                  <div className="text-secondary-color">
                    <em>"{r.reason}"</em>
                  </div>
                </div>
              ),
            },
          ]}
        />
      </Drawer>
    </div>
  );
};
