import { LoadingState } from '../../../components/velica/LoadingState';
import { StatusBadge } from '../../../components/velica/StatusBadge/StatusBadge';
import { useEffect, useState } from 'react';
import { Alert, Button, Card, Col, Empty, Input, Radio, Row, Select, Space, Tag, Typography, message } from 'antd';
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
  const [error, setError] = useState('');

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
      if (active) setError(cause instanceof Error ? cause.message : 'Không thể tải bài nộp.');
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [submissionId]);

  if (loading) return <LoadingState label="Đang tải bài nộp" variant="page" />;
  if (!data) return <Alert type="error" message={error || 'Không tìm thấy bài nộp.'} />;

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
      message.success(complete ? 'Đã hoàn tất chấm bài.' : 'Đã lưu tạm phần chấm.');
      if (complete) navigate(target);
    } catch (cause) {
      message.error(cause instanceof Error ? cause.message : 'Không thể lưu điểm.');
    } finally {
      setBusy(false);
    }
  };

  if (resultReview) return <section className="velica-workspace submitted-paper-page">
    <DetailHeading title={'Bài làm của ' + paper.studentName} currentLabel="Bài làm"
      ancestor={{ to: ROUTE_PATHS.TEACHER.ASSESSMENTS, label: 'Đề thi' }}
      parent={{ to: ROUTE_PATHS.TEACHER.ASSESSMENT_RESULTS.replace(':id', paper.assessmentId), label: 'Kết quả bài thi' }}
      metadata={<><Typography.Text type="secondary">{paper.assessmentTitle}</Typography.Text>
        {paper.score == null ? <StatusBadge status="PENDING_MANUAL" label="Chờ chấm" /> : <Tag>{paper.score} / {paper.maxScore} điểm</Tag>}
        <Typography.Text type="secondary">Nộp lúc {new Date(paper.submittedAt).toLocaleString('vi-VN')}</Typography.Text></>} />
    <SubmittedPaper entries={paper.answers.map((entry) => ({ answer: entry, question: questions.find((item) => item.id === entry.questionId) }))}
      showAnswers />
  </section>;

  return (
    <Space direction="vertical" size="large" className="w-100">
      {!embeddedSubmissionId && <DetailHeading title={paper.studentName} currentLabel="Chấm bài"
        ancestor={gradingSource !== ROUTE_PATHS.TEACHER.GRADING_QUEUE ? { to: ROUTE_PATHS.TEACHER.ASSESSMENTS, label: 'Đề thi' } : undefined}
        parent={{ to: target, label: appealId ? 'Đơn phúc khảo' : 'Hàng chờ chấm' }}
        metadata={<Typography.Text type="secondary">{paper.assessmentTitle}{paper.className && ` · ${paper.className}`}</Typography.Text>} />}
      {!embeddedSubmissionId && !allowEdit && <Alert type="info" message={appealId ? 'Xem bài làm để xử lý đơn phúc khảo.' : data.readOnlyReason} />}
      <div className="velica-preview-toolbar">
        <Select value={answerIndex} aria-label="Chọn câu" style={{ minWidth: 'min(205px, 100%)' }} onChange={setAnswerIndex}
          options={paper.answers.map((item, index) => ({
            value: index, label: `Câu ${index + 1} · ${item.questionType === QUESTION_TYPE.ESSAY ? essayScore(item) === null ? 'Chưa đủ tiêu chí' : 'Đã chọn rubric' : 'Chấm tự động'}`,
          }))} />
        <Button disabled={answerIndex === 0} onClick={() => setAnswerIndex(answerIndex - 1)}>Câu trước</Button>
        <Button disabled={answerIndex >= paper.answers.length - 1} onClick={() => setAnswerIndex(answerIndex + 1)}>Câu sau</Button>
        <Tag>{numberReady}/{essays.length} câu tự luận đủ tiêu chí</Tag>
      </div>
      {!answer ? <Empty description="Bài nộp chưa có câu trả lời." /> : (
        <Row gutter={[16, 16]}>
          <Col xs={24} lg={12}>
            <SubmittedQuestion answer={answer} question={question} number={answerIndex + 1} showAnswers showScore={false} />
          </Col>
          <Col xs={24} lg={12}>
            <Card title={rubric?.title ?? 'Điểm câu hỏi'} extra={<Typography.Text strong className="velica-table-number">{score == null ? 'Chưa đủ tiêu chí' : `${score} / ${answer.maxPoints}`}</Typography.Text>}>
              {answer.questionType === QUESTION_TYPE.ESSAY ? (
                <Space direction="vertical" className="w-100" size="middle">
                  {!rubric && <Alert type="warning" message="Câu tự luận chưa có rubric khả dụng." />}
                  {rubric?.criteria.map((criterion) => (
                    <div key={criterion.id}>
                      <Typography.Text strong>{criterion.title}</Typography.Text>
                      <Radio.Group className="d-flex flex-column gap-2 mt-2" aria-label={criterion.title}
                        disabled={!allowEdit || busy} value={selectedGrade.rubricScores[criterion.id]}
                        onChange={(event) => update({ rubricScores: { ...selectedGrade.rubricScores, [criterion.id]: event.target.value } })}>
                        {criterion.levels.map((level) => <Radio value={level.score} key={level.id}>
                          {level.label} · {level.score}/{criterion.maxPoints}
                          {level.description && <div><Typography.Text type="secondary">{level.description}</Typography.Text></div>}
                        </Radio>)}
                      </Radio.Group>
                    </div>
                  ))}
                  <Input.TextArea aria-label="Nhận xét câu" placeholder="Nhận xét cho câu này" rows={3}
                    disabled={!allowEdit || busy} value={selectedGrade.feedback} onChange={(event) => update({ feedback: event.target.value })} />
                </Space>
              ) : <Typography.Text>Kết quả chấm tự động</Typography.Text>}
            </Card>
          </Col>
        </Row>
      )}
      <Card size="small" title="Nhận xét chung">
        <Input.TextArea aria-label="Nhận xét chung" value={feedback} disabled={!allowEdit || busy}
          onChange={(event) => setFeedback(event.target.value)} rows={2} />
        {allowEdit && essays.length > 0 && <Space className="mt-3" wrap>
          <Button loading={busy} onClick={() => void save(false)}>Lưu tạm</Button>
          <Button loading={busy} type="primary" disabled={numberReady !== essays.length} onClick={() => void save(true)}>
            Hoàn tất chấm
          </Button>
        </Space>}
      </Card>
    </Space>
  );
};
