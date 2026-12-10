import { useI18n, useLocalizedError } from "../../../i18n/I18n";
import { RubricMatrix } from '../../../components/velica/RubricMatrix';
import { LoadingState } from '../../../components/velica/LoadingState';
import { StatusBadge } from '../../../components/velica/StatusBadge/StatusBadge';
import { useEffect, useState } from 'react';
import { Alert, Button, Card, Col, Empty, Input, Row, Select, Space, Tag, Typography, message } from 'antd';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { gradingService } from '../../../api/services';
import { DetailHeading } from '../../../components/velica/DetailHeading';
import { SubmittedPaper, SubmittedQuestion } from '../../../components/velica/QuestionView/SubmittedQuestion';
import { QUESTION_TYPE } from '../../../constants/assessmentConstants';
import { rubricQuestionScore } from '../../../domain/assessmentRules';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';

type GradingPaper = NonNullable<Awaited<ReturnType<typeof gradingService.getGradingPaper>>>;
type EssayEntry = { rubricScores: Record<string, number>; feedback: string };

const blankGrade: EssayEntry = { rubricScores: {}, feedback: '' };

export const ManualGrading = ({ embeddedSubmissionId }: { embeddedSubmissionId?: string } = {}) => {
  const { t: translateUI, tError, locale: uiLocale } = useI18n();
  const route = useParams();
  const submissionId = embeddedSubmissionId ?? route.submissionId;
  const [params] = useSearchParams();
  const appealId = params.get('appealId');
  const resultReview = !embeddedSubmissionId && params.get('view') === 'results';
  const navigate = useNavigate();
  const gradingSource = (useLocation().state as { gradingSource?: string } | null)?.gradingSource;
  const [data, setData] = useState<GradingPaper>();
  const [grades, setGrades] = useState<Record<string, EssayEntry>>({});
  const [feedback, setFeedback] = useState('');
  const [answerIndex, setAnswerIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useLocalizedError();

  useEffect(() => {
    let active = true;
    setLoading(true);
    setData(undefined);
    setError('');
    if (!submissionId) { setLoading(false); return; }
    gradingService.getGradingPaper(submissionId).then((result) => {
      if (!active) return;
      if (!result) { setError('Bài nộp không khả dụng với tài khoản của bạn.'); return; }
      setData(result);
      setGrades(Object.fromEntries(result.paper.answers.map((item) => [item.questionId, {
        rubricScores: item.rubricScores ?? {}, feedback: item.feedback ?? '',
      }])));
      setFeedback(result.paper.overallFeedback ?? '');
      const firstEssay = result.paper.answers.findIndex((item) => item.questionType === QUESTION_TYPE.ESSAY);
      setAnswerIndex(Math.max(0, firstEssay));
    }).catch((cause) => {
      if (active) setError(cause, "Không thể tải bài nộp.");
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [submissionId]);

  if (loading) return <LoadingState label={translateUI("Đang tải bài nộp")} variant="page" />;
  if (!data) return <Alert type="error" message={error || translateUI("Không tìm thấy bài nộp.")} />;

  const { paper, questions, rubrics } = data;
  const allowEdit = data.editable && !appealId && !embeddedSubmissionId && !resultReview;
  const answer = paper.answers[answerIndex];
  const question = questions.find((item) => item.id === answer?.questionId);
  const findRubric = (id: string) => {
    const item = questions.find((entry) => entry.id === id);
    return rubrics.find((entry) => entry.id === (item?.gradingConfig?.rubricId ?? item?.rubricId));
  };
  const rubric = answer && findRubric(answer.questionId);
  const essays = paper.answers.filter((item) => item.questionType === QUESTION_TYPE.ESSAY);
  const selectedGrade = grades[answer?.questionId] ?? blankGrade;
  const essayScore = (item: typeof paper.answers[number]) =>
    rubricQuestionScore(findRubric(item.questionId)?.criteria ?? [], grades[item.questionId]?.rubricScores ?? {}, item.maxPoints);
  const numberReady = essays.filter((item) => essayScore(item) !== null).length;
  const score = answer?.questionType === QUESTION_TYPE.ESSAY ? essayScore(answer) : answer?.pointsAwarded;
  const target = appealId
    ? `${ROUTE_PATHS.TEACHER.ASSESSMENT_APPEALS.replace(':id', paper.assessmentId)}?appealId=${encodeURIComponent(appealId)}`
    : gradingSource === ROUTE_PATHS.TEACHER.GRADING_QUEUE ? gradingSource
    : ROUTE_PATHS.TEACHER.ASSESSMENT_GRADING.replace(':id', paper.assessmentId);

  const update = (item: Partial<EssayEntry>) => {
    if (!answer || !allowEdit) return;
    setGrades((current) => ({ ...current, [answer.questionId]: { ...current[answer.questionId], ...item } as EssayEntry }));
  };

  const save = async (complete: boolean) => {
    if (!allowEdit || busy) return;
    setBusy(true);
    try {
      await gradingService.gradeSubmission(paper.id, essays.map((item) => ({
        questionId: item.questionId,
        rubricScores: grades[item.questionId]?.rubricScores ?? {},
        feedback: grades[item.questionId]?.feedback ?? '',
      })), { complete, overallFeedback: feedback });
      message.success(complete ? translateUI("Đã hoàn tất chấm bài.") : translateUI("Đã lưu tạm phần chấm."));
      if (complete) navigate(target);
    } catch (cause) {
      message.error(tError(cause, "Không thể lưu điểm."));
    } finally {
      setBusy(false);
    }
  };

  if (resultReview) return <section className="velica-workspace submitted-paper-page">
    <DetailHeading title={translateUI('Bài làm của {name}', { name: paper.studentName })} currentLabel="Bài làm"
      ancestor={{ to: ROUTE_PATHS.TEACHER.ASSESSMENTS, label: 'Đề thi' }}
      parent={{ to: ROUTE_PATHS.TEACHER.ASSESSMENT_RESULTS.replace(':id', paper.assessmentId), label: 'Kết quả bài thi' }}
      metadata={<><Typography.Text type="secondary">{paper.assessmentTitle}</Typography.Text>
        {paper.score == null ? <StatusBadge status="PENDING_MANUAL" label={translateUI("Chờ chấm")} /> : <Tag>{paper.score} / {paper.maxScore}{" " + translateUI("điểm")}</Tag>}
        <Typography.Text type="secondary">{translateUI("Nộp lúc") + " "}{new Date(paper.submittedAt).toLocaleString(uiLocale)}</Typography.Text></>} />
    <SubmittedPaper entries={paper.answers.map((entry) => ({ answer: entry, question: questions.find((item) => item.id === entry.questionId) }))}
      showAnswers />
  </section>;

  return (
    <Space direction="vertical" size="large" className="w-100">
      {!embeddedSubmissionId && <DetailHeading title={paper.studentName} currentLabel={translateUI("Chấm bài")}
        ancestor={gradingSource !== ROUTE_PATHS.TEACHER.GRADING_QUEUE ? { to: ROUTE_PATHS.TEACHER.ASSESSMENTS, label: 'Đề thi' } : undefined}
        parent={{ to: target, label: appealId ? 'Đơn phúc khảo' : 'Hàng chờ chấm' }}
        metadata={<Typography.Text type="secondary">{paper.assessmentTitle}{paper.className && ` · ${paper.className}`}</Typography.Text>} />}
      {!embeddedSubmissionId && <Alert type="info" message={allowEdit
        ? translateUI('Điểm ở màn chấm là điểm tạm. Công bố điểm chính thức từ trang Kết quả.')
        : appealId ? translateUI("Xem bài làm để xử lý đơn phúc khảo.") : translateUI(data.readOnlyReason ?? 'Bài làm chỉ được xem.')} />}
      <div className="velica-preview-toolbar">
        <Select value={answerIndex} aria-label={translateUI("Chọn câu")} style={{ minWidth: 'min(205px, 100%)' }} onChange={setAnswerIndex}
          options={paper.answers.map((item, index) => ({
            value: index,
            label: translateUI('Câu {number} · {status}', {
              number: index + 1,
              status: translateUI(item.questionType === QUESTION_TYPE.ESSAY
                ? essayScore(item) === null ? 'Chưa đủ tiêu chí' : 'Đã chọn rubric'
                : 'Chấm tự động'),
            }),
          }))} />
        <Button disabled={answerIndex === 0} onClick={() => setAnswerIndex(answerIndex - 1)}>{translateUI("Câu trước")}</Button>
        <Button disabled={answerIndex >= paper.answers.length - 1} onClick={() => setAnswerIndex(answerIndex + 1)}>{translateUI("Câu sau")}</Button>
        <Tag>{numberReady}/{essays.length} {translateUI("câu tự luận đủ tiêu chí")}</Tag>
      </div>
      {!answer ? <Empty description={translateUI("Bài nộp chưa có câu trả lời.")} /> : (
        <Row gutter={[16, 16]}>
          <Col xs={24} lg={answer.questionType === QUESTION_TYPE.ESSAY ? 24 : 12}>
            <SubmittedQuestion answer={answer} question={question} number={answerIndex + 1} showAnswers showScore={false} />
          </Col>
          <Col xs={24} lg={answer.questionType === QUESTION_TYPE.ESSAY ? 24 : 12}>
            <Card size="small" className="velica-reading-panel" title={<h3>{rubric?.title ?? translateUI("Điểm câu hỏi")}</h3>}
              extra={<Typography.Text strong className="velica-table-number">{score == null ? translateUI("Chưa đủ tiêu chí") : `${score} / ${answer.maxPoints}`}</Typography.Text>}>
              {answer.questionType === QUESTION_TYPE.ESSAY ? (
                <Space direction="vertical" className="w-100" size="middle">
                  {!rubric && <Alert type="warning" message={translateUI("Câu tự luận chưa có rubric khả dụng.")} />}
                  {rubric && <RubricMatrix criteria={rubric.criteria} scores={selectedGrade.rubricScores}
                    disabled={busy}
                    onSelect={allowEdit ? (criterionId, points) =>
                      update({ rubricScores: { ...selectedGrade.rubricScores, [criterionId]: points } }) : undefined} />}
                  <Input.TextArea aria-label={translateUI("Nhận xét câu")} placeholder={translateUI("Nhận xét cho câu này")} rows={3}
                    disabled={!allowEdit || busy} value={selectedGrade.feedback} onChange={(event) => update({ feedback: event.target.value })} />
                </Space>
              ) : <Typography.Text>{translateUI("Kết quả chấm tự động")}</Typography.Text>}
            </Card>
          </Col>
        </Row>
      )}
      <Card size="small" className="velica-reading-panel" title={<h2>{translateUI("Nhận xét chung")}</h2>}>
        <Input.TextArea aria-label={translateUI("Nhận xét chung")} value={feedback} disabled={!allowEdit || busy}
          onChange={(event) => setFeedback(event.target.value)} rows={2} />
        {allowEdit && essays.length > 0 && <Space className="mt-3" wrap>
          <Button loading={busy} onClick={() => void save(false)}>{translateUI("Lưu tạm")}</Button>
          <Button loading={busy} type="primary" disabled={numberReady !== essays.length} onClick={() => void save(true)}>{translateUI("Hoàn tất chấm")}</Button>
        </Space>}
      </Card>
    </Space>
  );
};
