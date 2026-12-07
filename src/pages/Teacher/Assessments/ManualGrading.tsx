import React, { useState, useEffect } from 'react';
import {
  Card,
  Typography,
  Button,
  Space,
  Input,
  InputNumber,
  Tag,
  Divider,
  Row,
  Col,
  message,
  Tooltip,
  Segmented,
  Badge,
  Modal,
  Form,
} from 'antd';
import {
  ProgressBar as BsProgressBar,
} from 'react-bootstrap';
import {
  ArrowLeft,
  Check,
  Award,
  CheckCircle2,
  XCircle,
  HelpCircle,
  AlertCircle,
  Copy,
  Edit3,
} from 'lucide-react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { mockService } from '../../../api/mocks/mockService';
import { notifySuccess, notifyError } from '../../../utils/notify';
import { Rubric, Submission, Question, GradeAppeal } from '../../../interfaces/velica.interfaces';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';
import { QUESTION_TYPE, APPEAL_STATUS } from '../../../constants/assessmentConstants';
import { StatusBadge } from '../../../components/velica/StatusBadge/StatusBadge';
import { MathRenderer } from '../../../components/velica/MathRenderer/MathRenderer';
import { useTranslation } from 'react-i18next';

const { Title, Text, Paragraph } = Typography;

type ViewFilterMode = 'ALL' | 'ESSAY_ONLY' | 'MCQ_ONLY';

export const ManualGrading: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { submissionId } = useParams<{ submissionId: string }>();
  const [searchParams] = useSearchParams();
  const appealIdParam = searchParams.get('appealId');
  const [submission, setSubmission] = useState<Submission | null>(null);
  const [appeal, setAppeal] = useState<GradeAppeal | null>(null);
  const [appealModalVisible, setAppealModalVisible] = useState(false);
  const [appealForm] = Form.useForm();
  const [rubrics, setRubrics] = useState<Rubric[]>([]);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);

  // View filter: ALL | ESSAY_ONLY | MCQ_ONLY
  const [viewFilter, setViewFilter] = useState<ViewFilterMode>('ALL');

  // Grades state per essay question: questionId -> { rubricScores: Record<critId, score>, feedback: string }
  const [essayGrades, setEssayGrades] = useState<
    Record<string, { rubricScores: Record<string, number>; feedback: string }>
  >({});
  const [overallFeedback, setOverallFeedback] = useState<string>(
    t('pages.manualGrading.defaultOverallFeedback')
  );

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      const targetSubId = submissionId || 'sub-2';
      const [sub, rList, qList, foundAppeal] = await Promise.all([
        mockService.getSubmissionById(targetSubId),
        mockService.getRubrics(),
        mockService.getQuestions(),
        appealIdParam
          ? mockService.getAppealById(appealIdParam)
          : mockService.getAppealBySubmissionId(targetSubId),
      ]);
      setSubmission(sub);
      setAppeal(foundAppeal);
      setRubrics(rList);
      setQuestions(qList);

      // Initialize grading state for all essay questions
      if (sub) {
        const initialEssayGrades: Record<
          string,
          { rubricScores: Record<string, number>; feedback: string }
        > = {};

        sub.answers.forEach((ans) => {
          if (ans.questionType === QUESTION_TYPE.ESSAY) {
            // Find corresponding question to get its rubricId
            const qMatch = qList.find((q) => q.id === ans.questionId);
            const targetRubric =
              rList.find((r) => r.id === qMatch?.rubricId) ||
              (ans.questionId === 'q-6' ? rList[1] : rList[0]) ||
              rList[0];

            const defaultScores: Record<string, number> = {};
            targetRubric?.criteria?.forEach((crit) => {
              // Default to second level or proportional score
              defaultScores[crit.id] = crit.levels[1]?.score ?? crit.maxPoints * 0.8;
            });

            initialEssayGrades[ans.questionId] = {
              rubricScores: ans.rubricScores || defaultScores,
              feedback: ans.feedback || (ans.questionId === 'q-5' ? t('pages.manualGrading.defaultQ5Feedback') : t('pages.manualGrading.defaultSagaFeedback')),
            };
          }
        });

        setEssayGrades(initialEssayGrades);
      }

      setLoading(false);
    };
    fetchData();
  }, [submissionId, appealIdParam]);

  const handleOpenAppealModal = () => {
    appealForm.setFieldsValue({
      newScore: appeal?.updatedScore ?? appeal?.currentScore ?? submission?.score ?? 0,
      response: appeal?.teacherResponse || '',
    });
    setAppealModalVisible(true);
  };

  const handleSaveAppealGrade = async () => {
    try {
      const values = await appealForm.validateFields();
      if (!appeal || !submission) return;

      const trimmedResp = values.response?.trim();
      if (values.newScore !== appeal.currentScore && !trimmedResp) {
        notifyError(t('pages.manualGrading.appealReasonReqErr'));
        return;
      }

      await mockService.respondAppeal(
        appeal.id,
        APPEAL_STATUS.APPROVED,
        trimmedResp || t('pages.manualGrading.defaultAppealResp'),
        values.newScore
      );

      setSubmission((prev) => (prev ? { ...prev, score: values.newScore } : prev));
      setAppeal((prev) =>
        prev
          ? {
              ...prev,
              status: APPEAL_STATUS.APPROVED,
              updatedScore: values.newScore,
              teacherResponse: values.response,
              reviewedAt: new Date().toISOString(),
            }
          : prev
      );

      notifySuccess(t('pages.manualGrading.appealSuccess', { score: values.newScore }));
      setAppealModalVisible(false);
    } catch (err) {
      if (err && typeof err === 'object' && 'errorFields' in err) return;
      notifyError(err, t('pages.manualGrading.appealErr'));
    }
  };

  // Compute points
  const essayQuestions = submission?.answers.filter(
    (a) => a.questionType === QUESTION_TYPE.ESSAY
  ) || [];
  const mcqQuestions = submission?.answers.filter(
    (a) => a.questionType !== QUESTION_TYPE.ESSAY
  ) || [];

  const autoMcqScore = mcqQuestions.reduce(
    (acc, curr) => acc + (curr.pointsAwarded || 0),
    0
  );

  const calculateQuestionScore = (qId: string, maxPoints: number) => {
    const qGrade = essayGrades[qId];
    if (!qGrade) return 0;
    const rawTotal = Object.values(qGrade.rubricScores).reduce((a, b) => a + b, 0);
    return Math.min(rawTotal, maxPoints);
  };

  const totalEssayScore = essayQuestions.reduce((acc, q) => {
    return acc + calculateQuestionScore(q.questionId, q.maxPoints);
  }, 0);

  const totalPossibleScore = submission?.maxScore || 10;
  const currentTotalScore = Number((autoMcqScore + totalEssayScore).toFixed(2));

  const handleRubricScoreChange = (qId: string, critId: string, score: number) => {
    setEssayGrades((prev) => {
      const currentQ = prev[qId] || { rubricScores: {}, feedback: '' };
      return {
        ...prev,
        [qId]: {
          ...currentQ,
          rubricScores: {
            ...currentQ.rubricScores,
            [critId]: score,
          },
        },
      };
    });
  };

  const handleQuestionFeedbackChange = (qId: string, feedbackText: string) => {
    setEssayGrades((prev) => {
      const currentQ = prev[qId] || { rubricScores: {}, feedback: '' };
      return {
        ...prev,
        [qId]: {
          ...currentQ,
          feedback: feedbackText,
        },
      };
    });
  };

  const handleSaveAllGrades = async () => {
    if (!submission) return;

    for (const q of essayQuestions) {
      const points = calculateQuestionScore(q.questionId, q.maxPoints);
      if (points < 0 || points > q.maxPoints) {
        message.error(t('pages.manualGrading.essayRangeErr', { points, max: q.maxPoints }));
        return;
      }
    }

    const gradesPayload = essayQuestions.map((q) => {
      const qGrade = essayGrades[q.questionId];
      const points = calculateQuestionScore(q.questionId, q.maxPoints);
      return {
        questionId: q.questionId,
        pointsAwarded: Number(points.toFixed(2)),
        feedback: qGrade?.feedback || '',
        rubricScores: qGrade?.rubricScores,
      };
    });

    try {
      await mockService.gradeSubmission(submission.id, gradesPayload);
      notifySuccess(
        t('pages.manualGrading.gradeSuccess', { name: submission.studentName, total: currentTotalScore, max: totalPossibleScore })
      );
      navigate(ROUTE_PATHS.TEACHER.ASSESSMENT_GRADING.replace(':id', submission.assessmentId));
    } catch (err) {
      notifyError(err, t('pages.manualGrading.gradeErr'));
    }
  };

  const getRubricForQuestion = (qId: string): Rubric | null => {
    const qMatch = questions.find((q) => q.id === qId);
    if (qMatch?.rubricId) {
      const found = rubrics.find((r) => r.id === qMatch.rubricId);
      if (found) return found;
    }
    if (qId === 'q-6' && rubrics[1]) return rubrics[1];
    return rubrics[0] || null;
  };

  const displayedAnswers = (submission?.answers || []).filter((ans) => {
    if (viewFilter === 'ESSAY_ONLY') return ans.questionType === QUESTION_TYPE.ESSAY;
    if (viewFilter === 'MCQ_ONLY') return ans.questionType !== QUESTION_TYPE.ESSAY;
    return true;
  });

  return (
    <div className="animate-fade-in pb-5">
      <div className="velica-back-nav-bar">
        <Button
          type="text"
          icon={<ArrowLeft size={14} />}
          onClick={() => navigate(-1)}
          className="velica-back-btn"
        >
          {t('pages.manualGrading.backBtn')}
        </Button>
      </div>

      {/* Appeal Banner: when student has submitted an appeal */}
      {appeal && (
        <div className="p-3 mb-4 rounded-3 border d-flex items-center justify-between flex-wrap gap-3 bg-amber-50 border-amber-200">
          <div>
            <div className="d-flex items-center gap-2">
              <span className="font-bold text-sm text-amber-950">
                {t('pages.manualGrading.appealBannerTitle', { name: submission?.studentName })}
              </span>
              <StatusBadge status={appeal.status} size="sm" />
            </div>
            <div className="text-xs text-amber-900 mt-1">
              <strong>{t('pages.manualGrading.appealBannerReason')}</strong> "{appeal.reason}"
            </div>
            <div className="text-xs text-amber-800 mt-0.5">
              {t('pages.manualGrading.appealBannerCurrentScore')} <strong className="text-primary-color">{appeal.currentScore} / {appeal.maxPoints} {t('common.pointsUnit')}</strong>
              {appeal.updatedScore !== undefined && (
                <span className="ms-2 text-success font-bold">
                  {t('pages.manualGrading.appealBannerNewScore', { score: appeal.updatedScore })}
                </span>
              )}
              {appeal.teacherResponse && (
                <span className="ms-2 text-muted-color">
                  {t('pages.manualGrading.appealBannerResp', { resp: appeal.teacherResponse })}
                </span>
              )}
            </div>
          </div>

          <Button
            type="primary"
            icon={<Award size={15} />}
            style={{ backgroundColor: '#ea580c', borderColor: '#ea580c', borderRadius: '8px' }}
            onClick={handleOpenAppealModal}
          >
            {t('pages.manualGrading.gradeAppealBtn')}
          </Button>
        </div>
      )}

      {/* Header Info Banner */}
      <div className="velica-hero-banner mb-4">
        <div className="velica-hero-header">
          <div>
            <div className="d-flex items-center gap-2 flex-wrap mb-2">
              <span className="badge bg-primary text-white font-medium px-2 py-1">
                {submission?.className || t('pages.manualGrading.defaultClassName')}
              </span>
              <span className="velica-badge-gray">
                {submission?.assessmentTitle}
              </span>
              <span className="velica-badge-gray">
                {t('pages.manualGrading.submittedAt', { time: submission?.submittedAt })}
              </span>
              {submission?.violationCount && submission.violationCount > 0 ? (
                <Tag color="error">{t('pages.manualGrading.tabViolations', { count: submission.violationCount })}</Tag>
              ) : (
                <Tag color="success">{t('pages.manualGrading.noViolations')}</Tag>
              )}
            </div>

            <h1 className="velica-hero-title mb-0">
              {t('pages.manualGrading.heroTitle', { name: submission?.studentName || '' })}
            </h1>
          </div>

          {/* Quick Total Score Summary Box */}
          <div className="velica-score-preview-box">
            <div className="velica-score-preview-label">{t('pages.manualGrading.totalScoreLabel')}</div>
            <div className="velica-score-preview-val text-brand-color font-bold fs-22">
              {currentTotalScore} / {totalPossibleScore} {t('common.pointsUnit')}
            </div>
            <div className="d-flex justify-between text-xs text-muted-color mb-1">
              <span>{t('pages.manualGrading.mcqLabel')} <strong>{autoMcqScore} {t('common.pointsUnit')}</strong></span>
              <span>{t('pages.manualGrading.essayLabel')} <strong>{totalEssayScore.toFixed(1)} {t('common.pointsUnit')}</strong></span>
            </div>
            <BsProgressBar
              variant="primary"
              now={(currentTotalScore / totalPossibleScore) * 100}
              className="velica-progress-bar-sm"
            />
          </div>
        </div>
      </div>

      {/* Control Toolbar: Filter Mode & Progress */}
      <div className="d-flex justify-between items-center flex-wrap gap-3 mb-4 bg-light p-3 rounded-3 border">
        <div className="d-flex items-center gap-2">
          <span className="text-xs font-semibold text-secondary-color">{t('pages.manualGrading.viewModeLabel')}</span>
          <Segmented
            value={viewFilter}
            onChange={(val) => setViewFilter(val as ViewFilterMode)}
            options={[
              { label: t('pages.manualGrading.filterAll'), value: 'ALL' },
              {
                label: (
                  <span className="font-bold text-amber-600">
                    {t('pages.manualGrading.filterEssay')}
                  </span>
                ),
                value: 'ESSAY_ONLY',
              },
              { label: t('pages.manualGrading.filterMcq'), value: 'MCQ_ONLY' },
            ]}
          />
        </div>

        <div className="d-flex items-center gap-2">
          {appeal && (
            <Button
              icon={<Award size={16} className="text-amber-600" />}
              onClick={handleOpenAppealModal}
              className="velica-btn-action font-semibold text-xs"
              style={{ borderColor: '#fed7aa', backgroundColor: '#fff7ed' }}
            >
              {t('pages.manualGrading.appealBtnScore', { score: appeal.updatedScore ?? appeal.currentScore })}
            </Button>
          )}
          <Button
            type="primary"
            icon={<Check size={16} />}
            onClick={handleSaveAllGrades}
            className="velica-btn-primary"
          >
            {t('pages.manualGrading.saveGradesBtn', { score: currentTotalScore })}
          </Button>
        </div>
      </div>

      {/* Main List of Questions */}
      <div className="d-flex flex-col gap-4">
        {displayedAnswers.map((ans) => {
          const isEssay = ans.questionType === QUESTION_TYPE.ESSAY;
          const originalIndex = (submission?.answers || []).findIndex((a) => a.questionId === ans.questionId);
          const qMatch = questions.find((q) => q.id === ans.questionId);

          if (!isEssay) {
            const isCorrect = (ans.pointsAwarded || 0) > 0;
            return (
              <Card
                key={ans.questionId}
                className="velica-card border shadow-xs"
                title={
                  <div className="d-flex justify-between items-center">
                    <div className="d-flex items-center gap-2">
                      <Tag color="cyan" className="font-semibold text-xs m-0">
                        {t('pages.manualGrading.mcqCardTag', { num: originalIndex + 1 })}
                      </Tag>
                      <Tag color="green" className="text-xs m-0 font-medium">
                        {t('pages.manualGrading.autoGradedTag')}
                      </Tag>
                    </div>
                    <div className="d-flex items-center gap-2">
                      <span className="text-xs text-muted-color">{t('pages.manualGrading.earnedPointsLabel')}</span>
                      <strong className={isCorrect ? 'text-success-color fs-15' : 'text-danger-color fs-15'}>
                        {ans.pointsAwarded || 0} / {ans.maxPoints} {t('common.pointsUnit')}
                      </strong>
                    </div>
                  </div>
                }
              >
                <div className="font-semibold text-primary-color mb-3 text-sm">
                  <MathRenderer content={ans.questionContent} />
                </div>

                {/* Options List */}
                <div className="d-flex flex-col gap-2 mb-2">
                  {qMatch?.options?.map((opt) => {
                    const isSelected = ans.studentAnswer === opt.id;
                    const isCorrectOpt = opt.isCorrect;

                    let optionBg = 'bg-light border-light';
                    let badge = null;

                    if (isSelected && isCorrectOpt) {
                      optionBg = 'bg-emerald-50 border-emerald-300 text-emerald-800';
                      badge = (
                        <Tag color="success" className="font-semibold text-xs m-0">
                          {t('pages.manualGrading.studentPickedCorrect')}
                        </Tag>
                      );
                    } else if (isSelected && !isCorrectOpt) {
                      optionBg = 'bg-rose-50 border-rose-300 text-rose-800';
                      badge = (
                        <Tag color="error" className="font-semibold text-xs m-0">
                          {t('pages.manualGrading.studentPickedWrong')}
                        </Tag>
                      );
                    } else if (!isSelected && isCorrectOpt) {
                      optionBg = 'bg-emerald-50 border-emerald-200 text-emerald-800';
                      badge = (
                        <Tag color="blue" className="text-xs m-0">
                          {t('pages.manualGrading.correctOptionTag')}
                        </Tag>
                      );
                    }

                    return (
                      <div
                        key={opt.id}
                        className={`p-2 px-3 rounded-2 border d-flex justify-between items-center text-xs ${optionBg}`}
                      >
                        <span className="font-medium">
                          <MathRenderer content={opt.text} />
                        </span>
                        {badge}
                      </div>
                    );
                  }) || (
                    <div className="p-2 bg-light rounded-2 text-xs d-flex items-center gap-3 flex-wrap">
                      <span>{t('pages.manualGrading.fallbackPickedLabel')} <strong className="text-primary-color">{ans.studentAnswer}</strong></span>
                      <span>{t('pages.manualGrading.fallbackCorrectLabel')} <strong className="text-success-color">{ans.correctAnswer || ans.studentAnswer}</strong></span>
                    </div>
                  )}
                </div>

                {qMatch?.explanation && (
                  <div className="p-2 bg-subtle rounded-2 text-xs text-muted-color mt-2">
                    <strong>{t('pages.manualGrading.explanationHeading')}</strong> <MathRenderer content={qMatch.explanation} />
                  </div>
                )}
              </Card>
            );
          }

          // Rich Essay Question Card
          const targetRubric = getRubricForQuestion(ans.questionId);
          const currentQGrade = essayGrades[ans.questionId] || { rubricScores: {}, feedback: '' };
          const awardedForQuestion = calculateQuestionScore(ans.questionId, ans.maxPoints);

          return (
            <Card
              key={ans.questionId}
              className="velica-card border shadow-xs"
              title={
                <div className="d-flex justify-between items-center flex-wrap gap-2">
                  <div className="d-flex items-center gap-2">
                    <Tag color="orange" className="font-bold text-xs m-0 py-0.5 px-2">
                      {t('pages.manualGrading.essayCardTag', { num: originalIndex + 1 })}
                    </Tag>
                    <span className="font-bold text-primary-color text-sm">
                      {targetRubric?.title || t('pages.manualGrading.defaultRubricTitle')}
                    </span>
                  </div>
                  <div className="d-flex items-center gap-2">
                    <span className="text-xs text-muted-color">{t('pages.manualGrading.questionPointsLabel')}</span>
                    <span className="badge bg-primary text-white font-bold fs-14">
                      {awardedForQuestion.toFixed(2)} / {ans.maxPoints} {t('common.pointsUnit')}
                    </span>
                  </div>
                </div>
              }
            >
              {/* Question prompt */}
              <div className="bg-light p-3 rounded-3 border mb-3">
                <Text strong className="d-block text-primary-color mb-1">
                  {t('pages.manualGrading.questionPromptHeading')}
                </Text>
                <div className="text-sm text-secondary-color leading-relaxed font-medium">
                  <MathRenderer content={ans.questionContent} />
                </div>
              </div>

              {/* Student Answer Box */}
              <div className="velica-essay-answer-box mb-4">
                <div className="d-flex justify-between items-center mb-2">
                  <Text strong className="text-brand-color text-xs">
                    {t('pages.manualGrading.studentAnswerHeading')}
                  </Text>
                  <Tooltip title={t('pages.manualGrading.copyAnswerTooltip')}>
                    <Button
                      size="small"
                      type="text"
                      icon={<Copy size={13} />}
                      onClick={() => {
                        navigator.clipboard.writeText(ans.studentAnswer);
                        message.success(t('pages.manualGrading.copiedAnswerMsg'));
                      }}
                      className="text-muted-color"
                    >
                      {t('pages.manualGrading.copyBtn')}
                    </Button>
                  </Tooltip>
                </div>
                <div
                  className="text-sm text-primary-color bg-white p-3.5 border rounded-2 shadow-2xs"
                  style={{
                    whiteSpace: 'pre-wrap',
                    wordBreak: 'break-word',
                    overflowWrap: 'break-word',
                    lineHeight: 1.8,
                  }}
                >
                  {ans.studentAnswer}
                </div>
              </div>

              {/* RUBRIC SCORING CRITERIA BLOCK */}
              <div className="bg-subtle p-3 rounded-3 border">
                <div className="d-flex items-center justify-between mb-3 flex-wrap gap-2">
                  <strong className="text-sm text-primary-color">
                    {t('pages.manualGrading.rubricCriteriaHeading', { num: originalIndex + 1 })}
                  </strong>
                  <span className="text-xs text-muted-color">
                    {t('pages.manualGrading.rubricQuickHint')}
                  </span>
                </div>

                <div className="d-flex flex-col gap-3">
                  {targetRubric?.criteria?.map((crit) => {
                    const currentCritScore =
                      currentQGrade.rubricScores[crit.id] ?? crit.levels[0]?.score ?? 1.0;

                    return (
                      <div
                        key={crit.id}
                        className="p-3 bg-white border rounded-3 shadow-2xs"
                      >
                        <div className="d-flex justify-between items-center mb-2 flex-wrap gap-2">
                          <div>
                            <Text strong className="text-primary-color text-xs d-block">
                              {crit.title}
                            </Text>
                            <span className="text-xs text-muted-color">
                              {t('pages.manualGrading.criterionScaleMax', { max: crit.maxPoints })}
                            </span>
                          </div>

                          <div className="d-flex items-center gap-2">
                            <span className="text-xs font-semibold text-secondary-color">{t('pages.manualGrading.gradeInputLabel')}</span>
                            <InputNumber
                              min={0}
                              max={crit.maxPoints}
                              step={0.25}
                              value={currentCritScore}
                              onChange={(val) =>
                                handleRubricScoreChange(ans.questionId, crit.id, val || 0)
                              }
                              addonAfter={t('common.pointsUnit')}
                              className="w-110"
                            />
                          </div>
                        </div>

                        {/* Quick-select level descriptor cards */}
                        <div className="d-flex gap-2 flex-wrap mt-2">
                          {crit.levels.map((lvl) => {
                            const isSelected = currentCritScore === lvl.score;
                            return (
                              <Tooltip key={lvl.id} title={lvl.description} placement="top">
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleRubricScoreChange(ans.questionId, crit.id, lvl.score)
                                  }
                                  className={`btn btn-sm text-start p-2 border rounded-2 flex-1 min-w-160 cursor-pointer transition-all ${
                                    isSelected
                                      ? 'btn-light border-primary shadow-xs bg-blue-50'
                                      : 'btn-white border-light bg-light hover:bg-slate-50'
                                  }`}
                                >
                                  <div className="d-flex justify-between items-center mb-1">
                                    <strong className="text-xs text-primary-color">{lvl.label}</strong>
                                    <span
                                      className={`badge ${
                                        isSelected ? 'bg-primary text-white' : 'bg-secondary text-white'
                                      }`}
                                    >
                                      {lvl.score}{t('common.pointsUnit')}
                                    </span>
                                  </div>
                                  <div className="text-xs text-muted-color line-clamp-2">
                                    {lvl.description}
                                  </div>
                                </button>
                              </Tooltip>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Question-specific feedback input */}
                <div className="mt-3">
                  <div className="mb-1">
                    <span className="text-xs font-semibold text-primary-color">
                      {t('pages.manualGrading.questionFeedbackLabel', { num: originalIndex + 1 })}
                    </span>
                  </div>
                  <Input.TextArea
                    rows={2}
                    value={currentQGrade.feedback}
                    onChange={(e) =>
                      handleQuestionFeedbackChange(ans.questionId, e.target.value)
                    }
                    placeholder={t('pages.manualGrading.questionFeedbackPlaceholder', { num: originalIndex + 1 })}
                    className="text-xs"
                  />
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Overall Final Feedback & Submission Section */}
      <Card className="velica-card mt-4 border shadow-xs">
        <Title level={5} className="font-bold mb-2">
          {t('pages.manualGrading.overallFeedbackTitle')}
        </Title>
        <Input.TextArea
          rows={3}
          value={overallFeedback}
          onChange={(e) => setOverallFeedback(e.target.value)}
          placeholder={t('pages.manualGrading.overallFeedbackPlaceholder')}
          className="mb-3 text-xs"
        />

        <div className="d-flex justify-between items-center flex-wrap gap-2">
          <div className="text-xs text-muted-color">
            {t('pages.manualGrading.summaryMcq')} <strong>{autoMcqScore} {t('common.pointsUnit')}</strong> + {t('pages.manualGrading.summaryEssay')}{' '}
            <strong>{totalEssayScore.toFixed(2)} {t('common.pointsUnit')}</strong> = {t('pages.manualGrading.summaryFinal')}{' '}
            <strong className="text-brand-color fs-15">{currentTotalScore} / {totalPossibleScore} {t('common.pointsUnit')}</strong>
          </div>

          <div className="d-flex gap-2">
            <Button onClick={() => navigate(-1)}>{t('pages.manualGrading.cancelDiscardBtn')}</Button>
            <Button
              type="primary"
              icon={<Check size={16} />}
              onClick={handleSaveAllGrades}
              className="velica-btn-primary"
            >
              {t('pages.manualGrading.finishGradingBtn')}
            </Button>
          </div>
        </div>
      </Card>

      {/* Appeal Modal */}
      <Modal
        title={
          <span className="font-bold">
            {t('pages.manualGrading.appealModalTitle', { name: submission?.studentName })}
          </span>
        }
        open={appealModalVisible}
        onCancel={() => setAppealModalVisible(false)}
        centered
        width={540}
        destroyOnClose
        footer={[
          <Button key="cancel" onClick={() => setAppealModalVisible(false)} className="velica-btn-action">
            {t('common.cancel')}
          </Button>,
          <Button
            key="submit"
            type="primary"
            onClick={handleSaveAppealGrade}
            className="velica-btn-primary"
          >
            {t('pages.manualGrading.appealModalUpdateBtn')}
          </Button>,
        ]}
      >
        {appeal && (
          <div className="py-2 d-flex flex-col gap-3">
            <div className="p-3 bg-light border rounded-3">
              <div className="d-flex justify-between items-center mb-1 text-xs">
                <span className="text-muted-color">{t('pages.manualGrading.appealModalExamLabel')}</span>
                <strong className="text-primary-color">{appeal.assessmentTitle}</strong>
              </div>
              <div className="d-flex justify-between items-center text-xs">
                <span className="text-muted-color">{t('pages.manualGrading.appealModalCurrentLabel')}</span>
                <strong className="text-brand-color fs-15">
                  {appeal.currentScore} / {appeal.maxPoints} {t('common.pointsUnit')}
                </strong>
              </div>
              {appeal.updatedScore !== undefined && (
                <div className="d-flex justify-between items-center text-xs mt-1 pt-1 border-top">
                  <span className="text-success-color font-bold">{t('pages.manualGrading.appealModalNewLabel')}</span>
                  <strong className="text-success fs-15">
                    {appeal.updatedScore} / {appeal.maxPoints} {t('common.pointsUnit')}
                  </strong>
                </div>
              )}
            </div>

            <div className="p-3 bg-white border rounded-3">
              <span className="text-2xs uppercase tracking-wider text-muted-color font-bold d-block mb-1">
                {t('pages.manualGrading.appealModalReasonHeading')}
              </span>
              <div className="text-xs text-primary-color p-2 bg-light rounded-2 border lh-base">
                {appeal.reason}
              </div>
            </div>

            <Form form={appealForm} layout="vertical" className="mt-1">
              <Form.Item
                name="newScore"
                label={<span className="font-semibold text-xs">{t('pages.manualGrading.appealModalScoreLabel', { max: appeal.maxPoints || 10 })}</span>}
                rules={[
                  { required: true, message: t('pages.manualGrading.appealModalScoreReq') },
                  { type: 'number', min: 0, max: appeal.maxPoints || 10, message: t('pages.manualGrading.appealModalScoreRange', { max: appeal.maxPoints || 10 }) },
                ]}
              >
                <InputNumber
                  min={0}
                  max={appeal.maxPoints || 10}
                  step={0.25}
                  className="w-100"
                  addonAfter={t('common.pointsUnit')}
                  autoFocus
                />
              </Form.Item>

              <Form.Item
                name="response"
                label={<span className="font-semibold text-xs">{t('pages.manualGrading.appealModalRespLabel')}</span>}
              >
                <Input.TextArea
                  rows={3}
                  placeholder={t('pages.manualGrading.appealResponsePlaceholder')}
                />
              </Form.Item>
            </Form>
          </div>
        )}
      </Modal>
    </div>
  );
};
