import React, { useState, useEffect } from 'react';
import {
  Card,
  Button,
  Tag,
  Typography,
  Space,
  Row,
  Col,
  Divider,
  Alert,
  Tooltip,
  Badge,
  Spin,
  message,
} from 'antd';
import {
  ArrowLeft,
  CheckCircle2,
  XCircle,
  HelpCircle,
  Award,
  Clock,
  BookOpen,
  ShieldAlert,
  ChevronRight,
  FileText,
  ShieldCheck,
  History,
} from 'lucide-react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { mockService } from '../../../api/mocks/mockService';
import { Submission, Assessment, Question } from '../../../interfaces/velica.interfaces';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';
import { isLowScore } from '../../../utils/scoreUtils';
import { QUESTION_TYPE } from '../../../constants/assessmentConstants';
import { GradeAppealModal } from '../../../components/velica/GradeAppealModal/GradeAppealModal';

const { Title, Text, Paragraph } = Typography;

export const AssessmentSubmissionReview: React.FC = () => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const subIdParam = searchParams.get('subId');

  const [submission, setSubmission] = useState<Submission | null>(null);
  const [assessment, setAssessment] = useState<Assessment | null>(null);
  const [questionsMap, setQuestionsMap] = useState<Record<string, Question>>({});
  const [loading, setLoading] = useState(true);

  // Grade Appeal Modal
  const [appealModalOpen, setAppealModalOpen] = useState(false);

  useEffect(() => {
    const loadReviewData = async () => {
      setLoading(true);
      const [allSubs, allAsms, allQuestions] = await Promise.all([
        mockService.getSubmissions(),
        mockService.getAssessments(),
        mockService.getQuestions(),
      ]);

      // Find submission by subId or assessmentId
      let sub = allSubs.find(
        (s) => s.id === subIdParam || s.assessmentId === id || s.id === id
      );

      // Fallback to first submission if not found
      if (!sub && allSubs.length > 0) {
        sub = allSubs[0];
      }

      setSubmission(sub || null);

      if (sub) {
        const asm = allAsms.find((a) => a.id === sub.assessmentId);
        setAssessment(asm || null);
      }

      // Index questions by id
      const qMap: Record<string, Question> = {};
      allQuestions.forEach((q) => {
        qMap[q.id] = q;
      });
      setQuestionsMap(qMap);

      setLoading(false);
    };

    loadReviewData();
  }, [id, subIdParam]);

  if (loading) {
    return (
      <div className="text-center py-5">
        <Spin size="large" tip={t('pages.submissionReview.loadingTip')} />
      </div>
    );
  }

  if (!submission) {
    return (
      <div className="animate-fade-in p-4 text-center">
        <Card className="velica-card max-w-560 mx-auto py-5">
          <FileText size={48} className="text-muted-color mx-auto mb-3 opacity-50" />
          <Title level={4}>{t('pages.submissionReview.notFoundTitle')}</Title>
          <Paragraph type="secondary">
            {t('pages.submissionReview.notFoundDesc')}
          </Paragraph>
          <Button
            type="primary"
            onClick={() => navigate(ROUTE_PATHS.STUDENT.ASSESSMENTS)}
            className="velica-btn-primary"
          >
            {t('pages.submissionReview.backToListBtn')}
          </Button>
        </Card>
      </div>
    );
  }

  const hasScore = submission.score !== null && submission.score !== undefined;
  const numericScore = hasScore ? Number(submission.score) : 0;
  const maxScoreValue = Number(submission.maxScore) || 10;
  const scale10Score = maxScoreValue > 0 && maxScoreValue !== 10
    ? (numericScore / maxScoreValue) * 10
    : numericScore;
  const isFailingScore = hasScore && scale10Score < 4;

  const scoreBoxTheme = !hasScore
    ? {
        background: 'linear-gradient(135deg, #EFF6FF 0%, #DBEAFE 100%)',
        border: '1.5px solid #3B82F6',
        boxShadow: '0 4px 14px rgba(11, 99, 206, 0.12)',
        labelColor: '#1E40AF',
        valueColor: '#0B63CE',
        maxColor: '#3B82F6',
      }
    : isFailingScore
    ? {
        background: 'linear-gradient(135deg, #FEF2F2 0%, #FEE2E2 100%)',
        border: '1.5px solid #EF4444',
        boxShadow: '0 4px 14px rgba(239, 68, 68, 0.14)',
        labelColor: '#B91C1C',
        valueColor: '#DC2626',
        maxColor: '#EF4444',
      }
    : {
        background: 'linear-gradient(135deg, #ECFDF3 0%, #D1FAE5 100%)',
        border: '1.5px solid #16A34A',
        boxShadow: '0 4px 14px rgba(22, 163, 74, 0.14)',
        labelColor: '#15803D',
        valueColor: '#16A34A',
        maxColor: '#15803D',
      };

  return (
    <div className="animate-fade-in">
      {/* 1. Top Navigation Bar */}
      <div className="velica-back-nav-bar d-flex items-center justify-between">
        <Button
          type="text"
          icon={<ArrowLeft size={14} />}
          onClick={() => navigate(ROUTE_PATHS.STUDENT.ASSESSMENTS)}
          className="velica-back-btn"
        >
          {t('pages.submissionReview.backBtn')}
        </Button>

        <div className="d-flex items-center gap-2">
          <Button
            type="primary"
            icon={<ShieldAlert size={14} />}
            onClick={() => setAppealModalOpen(true)}
            className="velica-btn-primary text-xs"
          >
            {t('pages.submissionReview.appealBtn')}
          </Button>
        </div>
      </div>

      {/* 2. Split 2-Card Summary: Info Card + Highlighted Score Card */}
      <Row gutter={[16, 16]} className="mb-3" align="stretch">
        <Col xs={24} md={17}>
          <div className="bg-white border rounded-3 px-4 py-3 h-100 d-flex flex-col justify-center">
            <h1 className="velica-hero-title fs-22 mb-1.5">
              {submission.assessmentTitle}
            </h1>
            <div className="text-xs text-muted-color">
              {t('pages.submissionReview.submittedCardLabel')}:{' '}
              <span className="font-semibold text-primary-color font-mono">
                {submission.submittedAt
                  ? new Date(submission.submittedAt).toLocaleString(i18n.language === 'en' ? 'en-US' : 'vi-VN')
                  : '—'}
              </span>
            </div>
          </div>
        </Col>

        <Col xs={24} md={7}>
          <div
            className="rounded-3 px-4 py-3 h-100 d-flex flex-col justify-center text-md-end"
            style={{
              background: scoreBoxTheme.background,
              border: scoreBoxTheme.border,
              boxShadow: scoreBoxTheme.boxShadow,
            }}
          >
            <div
              className="text-xs uppercase tracking-wider font-bold"
              style={{ color: scoreBoxTheme.labelColor }}
            >
              {t('pages.submissionReview.scoreEarnedLabel')}
            </div>
            <div className="mt-1 d-flex items-baseline justify-content-md-end gap-1">
              <span
                style={{
                  fontSize: 34,
                  fontWeight: 800,
                  lineHeight: 1.1,
                  color: scoreBoxTheme.valueColor,
                }}
              >
                {hasScore ? `${submission.score}` : t('pages.submissionReview.pendingGrade')}
              </span>
              <span
                className="font-semibold"
                style={{ fontSize: 16, color: scoreBoxTheme.maxColor }}
              >
                / {submission.maxScore}{t('common.pointsUnit')}
              </span>
            </div>
          </div>
        </Col>
      </Row>

      {/* Grade Override / Audit Transparency Alert Banner */}
      {(submission.isOverridden || submission.overrideReason) && (
        <Alert
          type="info"
          className={submission.overrideType === 'APPEAL' ? 'mb-3 border-purple' : 'mb-3 border-brand'}
          message={
            <div className="d-flex items-center justify-between flex-wrap gap-2">
              <span className="font-bold text-dark">
                {submission.overrideType === 'APPEAL'
                  ? t('pages.submissionReview.overrideAppealTitle')
                  : t('pages.submissionReview.overrideManualTitle')}
              </span>
              <Tag color={submission.overrideType === 'APPEAL' ? 'purple' : 'blue'} className="m-0 font-semibold text-xs">
                {submission.overrideType === 'APPEAL'
                  ? t('pages.submissionReview.overrideAppealTag')
                  : t('pages.submissionReview.overrideManualTag')}
              </Tag>
            </div>
          }
          description={
            <div className="mt-1 text-xs">
              <div className="d-flex items-center gap-2 flex-wrap mb-1">
                <span>
                  {t('pages.submissionReview.origScoreLabel')}{' '}
                  <del className="text-muted-color">
                    {submission.originalScore !== null && submission.originalScore !== undefined
                      ? `${submission.originalScore}${t('common.pointsUnit')}`
                      : '—'}
                  </del>
                </span>
                <span>→</span>
                <span>
                  {t('pages.submissionReview.newScoreLabel')}{' '}
                  <strong className={isLowScore(submission.score, submission.maxScore) ? 'velica-score-low' : 'text-success'}>
                    {submission.score}{t('common.pointsUnit')}
                  </strong>
                </span>
                <span className="text-secondary-color">{submission.overriddenBy || '—'}</span>
              </div>
              <div className="text-secondary-color">
                {submission.overrideReason ||
                  (submission.overrideType === 'APPEAL'
                    ? t('pages.submissionReview.defaultAppealReason')
                    : t('pages.submissionReview.defaultManualReason'))}
              </div>
            </div>
          }
        />
      )}

      {/* Proctoring Summary (Compact when 0 signals) */}
      {(submission.violationCount || 0) === 0 ? (
        <div className="d-flex items-center justify-between px-3 py-2 bg-white border rounded-3 mb-3 text-xs">
          <span className="font-semibold text-secondary-color">{t('proctoringSummary.title')}</span>
          <Tag color="success" className="m-0">
            {t('proctoringSummary.noSignals')}
          </Tag>
        </div>
      ) : (
        <Alert
          type="warning"
          className="mb-3 rounded-3"
          message={
            <div className="d-flex items-center justify-between flex-wrap gap-2">
              <span className="font-semibold text-sm">{t('proctoringSummary.title')}</span>
              <Tag color="warning" className="m-0">
                {t('proctoringSummary.signalCount')}: {submission.violationCount}
              </Tag>
            </div>
          }
          description={<span className="text-xs">{t('proctoringSummary.disclaimer')}</span>}
        />
      )}

      {/* 3. Question Quick Jump Navigator */}
      <Card className="velica-card mb-4 border shadow-xs" bodyStyle={{ padding: '12px 16px' }}>
        <div className="d-flex items-center justify-between flex-wrap gap-2">
          <div className="d-flex items-center gap-2">
            <span className="font-bold text-xs text-secondary-color uppercase tracking-wider">
              {t('pages.submissionReview.navTitle')}
            </span>
            <div className="d-flex items-center gap-1 flex-wrap">
              {submission.answers.map((ans, idx) => {
                const isEssay = ans.questionType === 'ESSAY';
                const isCorrect = (ans.pointsAwarded || 0) > 0;
                return (
                  <a
                    key={ans.questionId}
                    href={`#question-${idx + 1}`}
                    className={`d-inline-flex items-center justify-center rounded-2 font-semibold text-xs text-decoration-none`}
                    style={{
                      width: 30,
                      height: 30,
                      backgroundColor: isEssay ? '#F3E8FF' : isCorrect ? '#ECFDF5' : '#FEF2F2',
                      color: isEssay ? '#7E22CE' : isCorrect ? '#047857' : '#B91C1C',
                      border: isEssay ? '1px solid #D8B4FE' : isCorrect ? '1px solid #A7F3D0' : '1px solid #FECACA',
                    }}
                    title={t('pages.submissionReview.navItemTitle', {
                      num: idx + 1,
                      state: isEssay
                        ? t('pages.submissionReview.navStateEssay')
                        : isCorrect
                        ? t('pages.submissionReview.navStateCorrect')
                        : t('pages.submissionReview.navStateWrong'),
                    })}
                  >
                    {idx + 1}
                  </a>
                );
              })}
            </div>
          </div>

          <div className="d-flex items-center gap-3 text-xs text-muted-color">
            <span className="d-flex items-center gap-1">
              <span className="rounded-circle d-inline-block" style={{ width: 8, height: 8, backgroundColor: '#10B981' }} />
              {t('pages.submissionReview.legendCorrect')}
            </span>
            <span className="d-flex items-center gap-1">
              <span className="rounded-circle d-inline-block" style={{ width: 8, height: 8, backgroundColor: '#EF4444' }} />
              {t('pages.submissionReview.legendWrong')}
            </span>
            <span className="d-flex items-center gap-1">
              <span className="rounded-circle d-inline-block" style={{ width: 8, height: 8, backgroundColor: '#A855F7' }} />
              {t('pages.submissionReview.legendEssay')}
            </span>
          </div>
        </div>
      </Card>

      {/* 4. Detailed Question Breakdown List */}
      <div className="d-flex flex-col gap-4">
        {submission.answers.map((ans, idx) => {
          const fullQ = questionsMap[ans.questionId];
          const isEssay = ans.questionType === 'ESSAY';
          const isFullPoints = ans.pointsAwarded === ans.maxPoints;
          const isZero = ans.pointsAwarded === 0;

          // Parse options if available
          const options = fullQ?.options || [];
          const explanation = fullQ?.explanation || t('pages.submissionReview.defaultExplanation');

          return (
            <Card
              key={ans.questionId}
              id={`question-${idx + 1}`}
              className="velica-card border shadow-xs"
              title={
                <div className="d-flex items-center justify-between flex-wrap gap-2">
                  <div className="d-flex items-center gap-2">
                    <span className="font-bold text-sm text-brand-color">
                      {t('pages.submissionReview.qTitle', { num: idx + 1 })}
                    </span>
                    <Tag color={isEssay ? 'purple' : 'blue'} className="text-2xs m-0">
                      {isEssay ? t('pages.submissionReview.essayTag') : ans.questionType || t('pages.submissionReview.mcqTag')}
                    </Tag>
                    {fullQ?.difficulty && (
                      <Tag className="velica-badge-gray text-2xs m-0">
                        {fullQ.difficulty}
                      </Tag>
                    )}
                  </div>

                  <div className="d-flex items-center gap-2">
                    <Tag
                      color={isFullPoints ? 'green' : isZero ? 'error' : 'orange'}
                      className="font-bold text-xs m-0 px-2 py-0.5"
                    >
                      {ans.pointsAwarded !== null && ans.pointsAwarded !== undefined
                        ? `${ans.pointsAwarded} / ${ans.maxPoints} ${t('common.pointsUnit')}`
                        : t('pages.submissionReview.pendingScoreRatio', { max: ans.maxPoints, unit: t('common.pointsUnit') })}
                    </Tag>
                  </div>
                </div>
              }
            >
              {/* Question Text */}
              <div className="text-sm font-semibold text-primary-color mb-3 leading-relaxed">
                {ans.questionContent || fullQ?.content || t('pages.submissionReview.defaultQPrompt', { num: idx + 1 })}
              </div>

              {/* MCQ / Multi Choice / True-False Options */}
              {!isEssay && options.length > 0 && (
                <div className="d-flex flex-col gap-2 mb-4">
                  {options.map((opt, oIdx) => {
                    const optLetter = String.fromCharCode(65 + oIdx);
                    const isSelected =
                      ans.studentAnswer === opt.id ||
                      (typeof ans.studentAnswer === 'string' && ans.studentAnswer.includes(opt.id));
                    const isCorrect = opt.isCorrect;

                    let bgClass = 'bg-white border';
                    let borderStyle = '1px solid #E2E8F0';
                    let badgeNode = null;

                    if (isCorrect) {
                      bgClass = 'bg-success-subtle';
                      borderStyle = '1.5px solid #10B981';
                      badgeNode = (
                        <Tag color="success" className="font-semibold text-2xs m-0">
                          {t('pages.submissionReview.correctOptTag')}
                        </Tag>
                      );
                    } else if (isSelected && !isCorrect) {
                      bgClass = 'bg-danger-subtle';
                      borderStyle = '1.5px solid #EF4444';
                      badgeNode = (
                        <Tag color="error" className="font-semibold text-2xs m-0">
                          {t('pages.submissionReview.yourWrongChoiceTag')}
                        </Tag>
                      );
                    }

                    return (
                      <div
                        key={opt.id}
                        className={`p-3 rounded-2 d-flex items-center justify-between gap-3 ${bgClass}`}
                        style={{ border: borderStyle }}
                      >
                        <div className="d-flex items-center gap-3">
                          <span
                            className={`d-inline-flex items-center justify-center rounded-circle font-bold text-xs ${
                              isSelected
                                ? 'bg-brand text-white'
                                : 'bg-light text-secondary-color border'
                            }`}
                            style={{ width: 26, height: 26 }}
                          >
                            {optLetter}
                          </span>
                          <span className="text-xs font-medium text-primary-color">
                            {opt.text}
                          </span>
                        </div>

                        <div className="d-flex items-center gap-2 flex-shrink-0">
                          {isSelected && isCorrect && (
                            <Tag color="success" className="font-semibold text-2xs m-0">
                              {t('pages.submissionReview.youPickedCorrectTag')}
                            </Tag>
                          )}
                          {isSelected && !isCorrect && badgeNode}
                          {!isSelected && isCorrect && badgeNode}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Essay Answer Display */}
              {isEssay && (
                <div className="mb-4">
                  <div className="p-3 bg-light border rounded-2 mb-3">
                    <div className="text-2xs font-bold text-muted-color uppercase tracking-wider mb-2">
                      {t('pages.submissionReview.essayWorkHeader')}
                    </div>
                    <div
                      className="text-xs text-primary-color m-0 bg-white p-3 border rounded-2"
                      style={{
                        whiteSpace: 'pre-wrap',
                        wordBreak: 'break-word',
                        overflowWrap: 'break-word',
                        lineHeight: 1.8,
                      }}
                    >
                      {typeof ans.studentAnswer === 'string'
                        ? ans.studentAnswer
                        : JSON.stringify(ans.studentAnswer, null, 2)}
                    </div>
                  </div>

                  {ans.feedback && (
                    <div className="p-3 bg-warning-subtle border-warning rounded-2 mb-2">
                      <div className="font-bold text-xs text-amber-800 mb-1">
                        {t('pages.submissionReview.teacherRemarksHeader')}
                      </div>
                      <div className="text-xs text-amber-900 leading-relaxed">
                        {ans.feedback}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Detailed Academic Explanation / Rationale */}
              <div className="p-3 bg-blue-subtle border-blue rounded-2">
                <div className="font-bold text-xs text-blue-900 mb-1">
                  {t('pages.submissionReview.rationaleHeader')}
                </div>
                <div className="text-xs text-blue-950 leading-relaxed">
                  {explanation}
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Grade Appeal Request Modal */}
      <GradeAppealModal
        open={appealModalOpen}
        onClose={() => setAppealModalOpen(false)}
        preselectedAssessmentId={submission.assessmentId}
        onSuccess={() => {
          message.success(t('pages.submissionReview.appealSuccessMsg'));
        }}
      />
    </div>
  );
};
