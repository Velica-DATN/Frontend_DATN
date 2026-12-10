import { useI18n, useLocalizedError } from "../../../i18n/I18n";
import { LoadingState } from '../../../components/velica/LoadingState';
import { TriangleAlert } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Button, Card, Checkbox, Col, Input, Modal, Radio, Result, Row, Space, Typography } from 'antd';
import { useNavigate, useParams } from 'react-router-dom';
import { assessmentService, gradingService } from '../../../api/services';
import { Assessment, ExamAttempt, Question } from '../../../interfaces/velica.interfaces';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';
import { TimerDisplay } from '../../../components/velica/TimerDisplay/TimerDisplay';
import { QUESTION_TYPE } from '../../../constants/assessmentConstants';
import { answerSelection, QuestionOptionLabel, QuestionPrompt } from '../../../components/velica/QuestionView/QuestionView';

type AnswerRevision = Pick<ExamAttempt, 'answers' | 'revision'>;

export const AssessmentTaking = () => {
  const { t: translateUI } = useI18n();
  const { id } = useParams();
  const navigate = useNavigate();
  const [assessment, setAssessment] = useState<Assessment | null>(null);
  const [attempt, setAttempt] = useState<ExamAttempt | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [draft, setDraft] = useState<AnswerRevision>({ answers: {}, revision: 0 });
  const latestDraft = useRef(draft);
  const acceptedRevision = useRef(0);
  const submitting = useRef(false);
  const [index, setIndex] = useState(0);
  const [remaining, setRemaining] = useState(0);
  const [online, setOnline] = useState(navigator.onLine);
  const [saveMessage, setSaveMessage] = useState('');
  const [error, setError] = useLocalizedError();
  const [busy, setBusy] = useState(true);
  const [confirm, setConfirm] = useState(false);
  const [submittingUi, setSubmittingUi] = useState(false);
  const [retry, setRetry] = useState(0);
  const [pinRequired, setPinRequired] = useState(false);
  const [pin, setPin] = useState('');
  const pendingPin = useRef<string>();

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setBusy(true);
      setError('');
      setAttempt(null);
      setPinRequired(false);
      try {
        if (!id) throw new Error('Thiếu mã bài thi.');
        const [details, receipts] = await Promise.all([
          assessmentService.getStudentDetails(id),
          gradingService.getMySubmissions(),
        ]);
        if (cancelled) return;
        if (!details) throw new Error('Bài thi không khả dụng với tài khoản của bạn.');
        if (receipts.some((receipt) => receipt.assessmentId === id)) {
          navigate(ROUTE_PATHS.STUDENT.ASSESSMENT_SUBMISSION.replace(':id', id), { replace: true });
          return;
        }
        const providedPin = pendingPin.current;
        pendingPin.current = undefined;
        if (details.requiresExamPin && !(await assessmentService.getMyAttempt(id))) {
          if (cancelled) return;
          setPinRequired(true);
          if (!providedPin) return;
        }
        const activeAttempt = await assessmentService.startExam(id, providedPin);
        setPinRequired(false);
        setPin('');
        const paper = await assessmentService.getExamQuestions(id);
        if (cancelled) return;
        if (!paper.length && Date.parse(activeAttempt.cutoffAt) > Date.now()) {
          throw new Error('Không thể tải câu hỏi của đề thi.');
        }
        const recovered = { answers: activeAttempt.answers, revision: activeAttempt.revision };
        latestDraft.current = recovered;
        acceptedRevision.current = activeAttempt.revision;
        setIndex(0);
        setDraft(recovered);
        setAssessment(details);
        setQuestions(paper);
        setRemaining(Math.max(0, Math.ceil((Date.parse(activeAttempt.cutoffAt) - Date.now()) / 1000)));
        setAttempt(activeAttempt);
      } catch (cause) {
        if (!cancelled) setError(cause, "Không thể tải bài thi.");
      } finally {
        if (!cancelled) setBusy(false);
      }
    };
    void load();
    return () => { cancelled = true; };
  }, [id, navigate, retry]);

  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

  useEffect(() => {
    if (!attempt) return;
    const update = () => setRemaining(Math.max(0, Math.ceil((Date.parse(attempt.cutoffAt) - Date.now()) / 1000)));
    const timer = window.setInterval(update, 500);
    return () => window.clearInterval(timer);
  }, [attempt]);

  useEffect(() => {
    if (!attempt || !assessment?.enableProctoring) return;
    const onObservation = () => {
      if (!document.hidden) return;
      void assessmentService.recordObservation(attempt.assessmentId).catch(() => {});
    };
    document.addEventListener('visibilitychange', onObservation);
    return () => document.removeEventListener('visibilitychange', onObservation);
  }, [assessment?.enableProctoring, attempt]);

  const attemptId = attempt?.id;
  const assessmentId = attempt?.assessmentId;
  useEffect(() => {
    if (!attemptId || !assessmentId || !online) return;
    let active = true;
    let timer: number | undefined;
    const report = async () => {
      try {
        const next = await assessmentService.reportAttemptPresence(assessmentId, attemptId);
        if (active && next) timer = window.setTimeout(() => void report(), next.refreshAfterMs);
      } catch {
        if (active) timer = window.setTimeout(() => void report(), 15_000);
      }
    };
    void report();
    return () => { active = false; window.clearTimeout(timer); };
  }, [assessmentId, attemptId, online]);

  const synchronize = useCallback(async () => {
    if (!attempt || !navigator.onLine || Date.now() >= Date.parse(attempt.cutoffAt)) return;
    const current = latestDraft.current;
    if (current.revision <= acceptedRevision.current) return;
    const accepted = await assessmentService.saveExamAnswers(attempt.assessmentId, current.revision, current.answers);
    acceptedRevision.current = Math.max(acceptedRevision.current, accepted.revision);
    if (latestDraft.current.revision <= accepted.revision) {
      latestDraft.current = accepted;
      setDraft(accepted);
      setSaveMessage('Đã đồng bộ với dịch vụ khảo thí');
    }
  }, [attempt]);

  useEffect(() => {
    if (!attempt || !online) return;
    const sync = () => { void synchronize().catch(() => setSaveMessage('Còn câu trả lời chờ đồng bộ')); };
    sync();
    const timer = window.setInterval(sync, 5000);
    return () => window.clearInterval(timer);
  }, [attempt, online, synchronize]);

  const submit = useCallback(async () => {
    if (!attempt || submitting.current || !navigator.onLine) return;
    submitting.current = true;
    setSubmittingUi(true);
    setError('');
    try {
      if (Date.now() < Date.parse(attempt.cutoffAt)) await synchronize();
      await assessmentService.submit(attempt.assessmentId);
      navigate(ROUTE_PATHS.STUDENT.ASSESSMENT_SUBMISSION.replace(':id', attempt.assessmentId), { replace: true });
    } catch (cause) {
      setError(cause, "Không thể nộp bài. Hãy thử lại.");
    } finally {
      submitting.current = false;
      setSubmittingUi(false);
    }
  }, [attempt, navigate, synchronize]);

  useEffect(() => {
    if (attempt && online && remaining === 0) void submit();
  }, [attempt, online, remaining, submit]);

  const answerQuestion = (questionId: string, value: string) => {
    if (!attempt || remaining <= 0 || submitting.current) return;
    const current = latestDraft.current;
    const updated = { revision: current.revision + 1, answers: { ...current.answers, [questionId]: value } };
    latestDraft.current = updated;
    setDraft(updated);
    setSaveMessage('Đang chờ đồng bộ câu trả lời');
  };

  if (busy) return <LoadingState label={translateUI("Đang mở lượt thi")} variant="page" />;
  if (pinRequired) return <Card title={translateUI("Nhập mã PIN vào thi")} style={{ maxWidth: 440, margin: '24px auto' }}>
    <form onSubmit={(event) => {
      event.preventDefault();
      if (!/^\d{6}$/.test(pin)) { setError('Nhập đúng 6 chữ số.'); return; }
      pendingPin.current = pin;
      setRetry((value) => value + 1);
    }}>
      <label htmlFor="exam-entry-pin" className="d-block mb-2">{translateUI('Mã do giảng viên cung cấp')}</label>
      <Input.Password id="exam-entry-pin" value={pin} inputMode="numeric" maxLength={6} autoComplete="off"
        onChange={(event) => { setPin(event.target.value); setError(''); }} />
      {error && <Alert type="error" className="mt-3" message={translateUI(error)} />}
      <Space wrap className="mt-3">
        <Button onClick={() => navigate(ROUTE_PATHS.STUDENT.ASSESSMENTS)}>{translateUI("Quay lại")}</Button>
        <Button type="primary" htmlType="submit">{translateUI("Vào thi")}</Button>
      </Space>
    </form>
  </Card>;
  if (!attempt || !assessment) {
    return <Result status="warning" icon={<TriangleAlert size={46} className="text-warning-color" aria-hidden />} title={translateUI(error)} extra={[
      <Button key="retry" onClick={() => setRetry((value) => value + 1)}>{translateUI("Thử lại")}</Button>,
      <Button key="back" onClick={() => navigate(ROUTE_PATHS.STUDENT.ASSESSMENTS)}>{translateUI('Về danh sách bài thi')}</Button>,
    ]} />;
  }

  const question = questions[index];
  const value = question ? draft.answers[question.id] ?? '' : '';
  const answered = questions.filter((entry) => draft.answers[entry.id]?.trim()).length;
  const readOnly = remaining <= 0 || submittingUi;
  const options = question?.options?.map((option, index) => ({
    label: <QuestionOptionLabel type={question.type} index={index} text={option.text} />, value: option.id,
  })) ?? [];

  return (
    <main className="container py-4">
      <Space direction="vertical" size="large" className="w-100">
        <div className="velica-taking-header">
          <h1 className="velica-page-title">{assessment.title}</h1>
          <Space wrap>
            <TimerDisplay totalSeconds={remaining} size="md" />
            <Button type="primary" disabled={!online} loading={submittingUi} onClick={() => setConfirm(true)}>
              {remaining > 0 ? translateUI("Nộp bài") : translateUI("Lấy biên nhận")}
            </Button>
          </Space>
        </div>
        {!online && <Alert type="warning" message={translateUI("Mất kết nối. Giữ màn làm bài mở để đồng bộ khi có mạng.")} />}
        {error && <Alert type="error" message={translateUI(error)} />}
        <Typography.Text type="secondary" role="status">{translateUI(saveMessage)}</Typography.Text>
        {question && <Row gutter={[16, 16]}>
          <Col xs={24} md={17}>
            <Card title={translateUI('Câu {current} / {total} · {points} điểm', {
              current: index + 1, total: questions.length, points: question.points ?? 0,
            })}>
              <Space direction="vertical" size="large" className="w-100">
                <QuestionPrompt content={question.content} imageUrl={question.imageUrl} imageAlt={question.imageAlt} />
                {question.type === QUESTION_TYPE.MULTI_CHOICE ? (
                  <Checkbox.Group className="d-flex flex-column gap-2" options={options} value={answerSelection(value, question.type)}
                    disabled={readOnly} onChange={(values) => answerQuestion(question.id, values.length ? JSON.stringify(values) : '')} />
                ) : question.type === QUESTION_TYPE.ESSAY || question.type === QUESTION_TYPE.FILL_BLANK ? (
                  <Input.TextArea autoSize={{ minRows: question.type === QUESTION_TYPE.ESSAY ? 5 : 1 }}
                    aria-label={translateUI("Câu trả lời của bạn")} disabled={readOnly} value={value}
                    onChange={(event) => answerQuestion(question.id, event.target.value)} />
                ) : (
                  <Radio.Group className="d-flex flex-column gap-2" options={options} value={value}
                    disabled={readOnly} onChange={(event) => answerQuestion(question.id, event.target.value)} />
                )}
                <Space wrap>
                  <Button disabled={index === 0 || !assessment.allowBackNavigation} onClick={() => setIndex(index - 1)}>{translateUI("Câu trước")}</Button>
                  <Button disabled={index >= questions.length - 1} onClick={() => setIndex(index + 1)}>{translateUI('Câu tiếp theo')}</Button>
                </Space>
              </Space>
            </Card>
          </Col>
          <Col xs={24} md={7}>
            <Card title={translateUI('Đã trả lời {answered}/{total}', { answered, total: questions.length })}>
              <div className="velica-taking-question-index">
                {questions.map((entry, position) => (
                  <Button key={entry.id} aria-label={translateUI(draft.answers[entry.id]?.trim()
                    ? 'Câu {number}, đã trả lời' : 'Câu {number}, chưa trả lời', { number: position + 1 })}
                    aria-current={position === index ? 'step' : undefined}
                    type={position === index ? 'primary' : draft.answers[entry.id]?.trim() ? 'default' : 'dashed'}
                    disabled={!assessment.allowBackNavigation && position !== index}
                    onClick={() => setIndex(position)}>{position + 1}</Button>
                ))}
              </div>
            </Card>
          </Col>
        </Row>}
      </Space>
      <Modal open={confirm} title={translateUI("Xác nhận nộp bài")} okText={translateUI("Nộp bài")} cancelText={translateUI("Quay lại")}
        onCancel={() => setConfirm(false)} confirmLoading={submittingUi}
        onOk={async () => { await submit(); setConfirm(false); }}>
        {translateUI('Còn {count} câu chưa trả lời.', { count: questions.length - answered })}
      </Modal>
    </main>
  );
};
