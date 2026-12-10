import { useI18n, useLocalizedError } from "../../../i18n/I18n";
import { RubricMatrix } from '../../../components/velica/RubricMatrix';
import { LoadingState } from '../../../components/velica/LoadingState';
import { StatusBadge } from '../../../components/velica/StatusBadge/StatusBadge';
import { useEffect, useRef, useState } from 'react';
import { Alert, Button, Card, Col, Empty, Input, Row, Segmented, Space, Tag, Typography, message } from 'antd';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { gradingService } from '../../../api/services';
import { DetailHeading } from '../../../components/velica/DetailHeading';
import { SubmittedPaper, SubmittedQuestion } from '../../../components/velica/QuestionView/SubmittedQuestion';
import { QUESTION_TYPE } from '../../../constants/assessmentConstants';
import { rubricQuestionScore } from '../../../domain/assessmentRules';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';
import './manualGrading.css';

type GradingPaper = NonNullable<Awaited<ReturnType<typeof gradingService.getGradingPaper>>>;
type EssayEntry = { rubricScores: Record<string, number>; feedback: string };
type QuestionFilter = 'all' | 'essay' | 'pending';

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
  const [questionFilter, setQuestionFilter] = useState<QuestionFilter>('all');
  const navigatorRef = useRef<HTMLElement>(null);
  const questionRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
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
      setQuestionFilter(firstEssay >= 0 && result.editable && !embeddedSubmissionId && !appealId ? 'essay' : 'all');
    }).catch((cause) => {
      if (active) setError(cause, "Không thể tải bài nộp.");
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [submissionId, embeddedSubmissionId, appealId, setError]);

  useEffect(() => {
    const grid = gridRef.current;
    const active = grid?.querySelector<HTMLElement>('[aria-current="step"]');
    if (!grid || !active) return;
    const bounds = grid.getBoundingClientRect();
    const button = active.getBoundingClientRect();
    if (button.top < bounds.top) grid.scrollTop -= bounds.top - button.top + 3;
    else if (button.bottom > bounds.bottom) grid.scrollTop += button.bottom - bounds.bottom + 3;
  }, [answerIndex, questionFilter, data]);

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
  const essayScores = new Map(essays.map((item) => [item.questionId,
    rubricQuestionScore(findRubric(item.questionId)?.criteria ?? [], grades[item.questionId]?.rubricScores ?? {}, item.maxPoints)]));
  const numberReady = [...essayScores.values()].filter((points) => points !== null).length;
  const indexedAnswers = paper.answers.map((item, index) => ({
    index,
    status: item.questionType !== QUESTION_TYPE.ESSAY ? 'auto' as const
      : (allowEdit ? essayScores.get(item.questionId) != null : item.pointsAwarded != null) ? 'ready' as const : 'pending' as const,
  }));
  const answersIn = (filter: QuestionFilter) => indexedAnswers.filter(({ status }) =>
    filter === 'all' || (filter === 'essay' ? status !== 'auto' : status === 'pending'));
  const visibleAnswers = answersIn(questionFilter);
  const previousQuestion = [...visibleAnswers].reverse().find(({ index }) => index < answerIndex);
  const nextQuestion = visibleAnswers.find(({ index }) => index > answerIndex);
  const selectQuestion = (index: number) => {
    setAnswerIndex(index);
    const content = questionRef.current;
    const navigationBottom = navigatorRef.current?.getBoundingClientRect().bottom;
    if (content && navigationBottom != null && content.getBoundingClientRect().top < navigationBottom) {
      content.style.scrollMarginTop = `${navigationBottom + 12}px`;
      content.scrollIntoView({ block: 'start' });
    }
  };
  const questionStatus = {
    auto: translateUI('Chấm tự động'),
    ready: translateUI('Đã đủ tiêu chí'),
    pending: translateUI('Cần chấm'),
  };
  const objectiveAnswers = paper.answers.filter((item) => item.questionType !== QUESTION_TYPE.ESSAY);
  const objectivePoints = objectiveAnswers.reduce((sum, item) => sum + (item.pointsAwarded ?? 0), 0);
  const objectiveMax = objectiveAnswers.reduce((sum, item) => sum + item.maxPoints, 0);
  const provisionalTotal = numberReady === essays.length
    ? objectivePoints + [...essayScores.values()].reduce<number>((sum, points) => sum + (points ?? 0), 0) : null;
  const score = answer?.questionType === QUESTION_TYPE.ESSAY && allowEdit ? essayScores.get(answer.questionId) : answer?.pointsAwarded;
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
    <section className="velica-grading-workspace">
      {!embeddedSubmissionId && <DetailHeading title={paper.studentName} currentLabel={translateUI("Chấm bài")}
        ancestor={gradingSource !== ROUTE_PATHS.TEACHER.GRADING_QUEUE ? { to: ROUTE_PATHS.TEACHER.ASSESSMENTS, label: 'Đề thi' } : undefined}
        parent={{ to: target, label: appealId ? 'Đơn phúc khảo' : 'Hàng chờ chấm' }}
        metadata={<Typography.Text type="secondary">{paper.assessmentTitle}{paper.className && ` · ${paper.className}`}</Typography.Text>} />}
      {!embeddedSubmissionId && <Alert type="info" message={allowEdit
        ? translateUI('Điểm ở màn chấm là điểm tạm. Công bố điểm chính thức từ trang Kết quả.')
        : appealId ? translateUI("Xem bài làm để xử lý đơn phúc khảo.") : translateUI(data.readOnlyReason ?? 'Bài làm chỉ được xem.')} />}
      {allowEdit && <Space wrap>
        {objectiveAnswers.length > 0 && <Tag>{translateUI('Điểm chấm tự động: {score}/{max}', {
          score: Number(objectivePoints.toFixed(2)), max: objectiveMax,
        })}</Tag>}
        <Tag>{provisionalTotal === null ? translateUI('Điểm tạm chưa đủ tiêu chí')
          : translateUI('Tổng điểm tạm: {score}/{max}', { score: Number(provisionalTotal.toFixed(2)), max: paper.maxScore })}</Tag>
      </Space>}
      {answer && <nav ref={navigatorRef} className={!embeddedSubmissionId && !appealId ? 'velica-grading-nav velica-grading-nav--sticky' : 'velica-grading-nav'}
        aria-label={translateUI('Điều hướng câu hỏi')}>
        <div className="velica-grading-nav-header">
          <Typography.Text strong aria-live="polite">
            {translateUI('Câu {number}/{total}', { number: answerIndex + 1, total: paper.answers.length })}
            {' · '}{questionStatus[indexedAnswers[answerIndex].status]}
          </Typography.Text>
          <Space wrap>
            <Button size="small" disabled={!previousQuestion}
              onClick={() => previousQuestion && selectQuestion(previousQuestion.index)}>{translateUI('Câu trước')}</Button>
            <Button size="small" disabled={!nextQuestion}
              onClick={() => nextQuestion && selectQuestion(nextQuestion.index)}>{translateUI('Câu sau')}</Button>
          </Space>
        </div>
        {essays.length > 0 && (objectiveAnswers.length > 0 || allowEdit) && <Segmented<QuestionFilter>
          size="small" aria-label={translateUI('Lọc câu hỏi')} value={questionFilter}
          onChange={(filter) => {
            setQuestionFilter(filter);
            const matches = answersIn(filter);
            if (matches.length && !matches.some(({ index }) => index === answerIndex)) selectQuestion(matches[0].index);
          }}
          options={[
            { value: 'all', label: translateUI('Tất cả') },
            { value: 'essay', label: translateUI('Tự luận') },
            ...(allowEdit ? [{ value: 'pending' as const, label: translateUI('Cần chấm ({count})', { count: essays.length - numberReady }) }] : []),
          ]} />}
        {visibleAnswers.length ? <div ref={gridRef} className="velica-grading-question-grid">
          {visibleAnswers.map(({ index, status }) => <button
            key={paper.answers[index].questionId} type="button" data-status={status}
            aria-label={translateUI('Câu {number} · {status}', { number: index + 1, status: questionStatus[status] })}
            aria-current={index === answerIndex ? 'step' : undefined} onClick={() => selectQuestion(index)}>
            {index + 1}
          </button>)}
        </div> : <Typography.Text type="secondary">{translateUI('Không còn câu tự luận cần chấm.')}</Typography.Text>}
        {visibleAnswers.length > 0 && <div className="velica-grading-nav-legend">
          {(Object.keys(questionStatus) as (keyof typeof questionStatus)[]).filter((status) => visibleAnswers.some((item) => item.status === status))
            .map((status) => <span key={status} data-status={status}>{questionStatus[status]}</span>)}
        </div>}
      </nav>}
      {!answer ? <Empty description={translateUI("Bài nộp chưa có câu trả lời.")} /> : (
        <div ref={questionRef}><Row gutter={[16, 16]}>
          <Col xs={24} lg={answer.questionType === QUESTION_TYPE.ESSAY ? 24 : 12}>
            <SubmittedQuestion answer={answer} question={question} number={answerIndex + 1} showAnswers showScore={false} />
          </Col>
          <Col xs={24} lg={answer.questionType === QUESTION_TYPE.ESSAY ? 24 : 12}>
            <Card size="small" className="velica-reading-panel" title={<h3>{rubric?.title ?? translateUI("Điểm câu hỏi")}</h3>}
              extra={<Typography.Text strong className="velica-table-number">{score == null ? translateUI("Chưa đủ tiêu chí") : `${score} / ${answer.maxPoints}`}</Typography.Text>}>
              {answer.questionType === QUESTION_TYPE.ESSAY ? (
                <Space direction="vertical" className="w-100" size="middle">
                  {!rubric && <Alert type="warning" message={translateUI("Câu tự luận chưa có rubric khả dụng.")} />}
                  {rubric && allowEdit && rubric.criteria.some((item) => item.levels.some((level) => level.minScore != null && level.minScore < level.score)) &&
                    <Typography.Text type="secondary">{translateUI('Chọn mức theo mô tả, sau đó nhập điểm trong khoảng của mức đó.')}</Typography.Text>}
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
        </Row></div>
      )}
      <Card size="small" className="velica-reading-panel" title={<h2>{translateUI("Nhận xét chung")}</h2>}>
        <Input.TextArea aria-label={translateUI("Nhận xét chung")} value={feedback} disabled={!allowEdit || busy}
          onChange={(event) => setFeedback(event.target.value)} rows={2} />
        {allowEdit && essays.length > 0 && <Space className="mt-3" wrap>
          <Button loading={busy} onClick={() => void save(false)}>{translateUI("Lưu tạm")}</Button>
          <Button loading={busy} type="primary" disabled={numberReady !== essays.length} onClick={() => void save(true)}>{translateUI("Hoàn tất chấm")}</Button>
        </Space>}
      </Card>
    </section>
  );
};
