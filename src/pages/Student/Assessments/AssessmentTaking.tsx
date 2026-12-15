import { SystemTooltip } from "../../../components/velica/SystemTooltip";
import { useI18n, useLocalizedError } from "../../../i18n/I18n";
import { LoadingState } from '../../../components/velica/LoadingState';
import { Bookmark, TriangleAlert } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Button, Card, Checkbox, Col, Input, Modal, Progress, Radio, Result, Row, Space, Typography } from 'antd';
import { useNavigate, useParams } from 'react-router-dom';
import { assessmentService, gradingService } from '../../../api/services';
import { useAuth } from '../../../context/AuthContext';
import { Assessment, ExamAttempt, Question } from '../../../interfaces/velica.interfaces';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';
import { TimerDisplay } from '../../../components/velica/TimerDisplay/TimerDisplay';
import { QUESTION_TYPE } from '../../../constants/assessmentConstants';
import { answerSelection, QuestionOptionLabel, QuestionPrompt } from '../../../components/velica/QuestionView/QuestionView';
import { studentAssessmentTypeLabel } from './StudentAssessmentRow';
import logoImg from '../../../assets/logo.png';
import './studentAssessment.css';

type AnswerRevision = Pick<ExamAttempt, 'answers' | 'revision'>;

export const AssessmentTaking = () => {
  const { t: translateUI, locale } = useI18n();
  const { user: sessionUser } = useAuth();
  const { id } = useParams();
  const navigate = useNavigate();
  const [assessment, setAssessment] = useState<Assessment | null>(null);
  const [attempt, setAttempt] = useState<ExamAttempt | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [draft, setDraft] = useState<AnswerRevision>({ answers: {}, revision: 0 });
  const latestDraft = useRef(draft);
  const acceptedRevision = useRef(0);
  const activeAttemptId = useRef<string>();
  const activeSave = useRef<{ attemptId: string; promise: Promise<void> }>();
  const [acceptedAnswers, setAcceptedAnswers] = useState<ExamAttempt['answers']>({});
  const [acceptedAt, setAcceptedAt] = useState<string>();
  const [savingAnswers, setSavingAnswers] = useState(false);
  const [marked, setMarked] = useState<Set<string>>(() => new Set());
  const [markedOnly, setMarkedOnly] = useState(false);
  const submitting = useRef(false);
  const [index, setIndex] = useState(0);
  const questionRef = useRef<HTMLDivElement>(null);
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
      activeAttemptId.current = undefined;
      setSavingAnswers(false);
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
        activeAttemptId.current = activeAttempt.id;
        setAcceptedAnswers(activeAttempt.answers);
        setAcceptedAt(activeAttempt.acceptedAt);
        setMarked(new Set());
        setMarkedOnly(false);
        setSaveMessage('');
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
    return () => { cancelled = true; activeAttemptId.current = undefined; };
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

  const synchronize = useCallback(async function flushAnswers() {
    if (!attempt || activeAttemptId.current !== attempt.id || !navigator.onLine || Date.now() >= Date.parse(attempt.cutoffAt)) return;
    if (activeSave.current?.attemptId === attempt.id) {
      await activeSave.current.promise;
      if (latestDraft.current.revision > acceptedRevision.current) await flushAnswers();
      return;
    }
    const current = latestDraft.current;
    if (current.revision <= acceptedRevision.current) return;
    setSavingAnswers(true);
    const promise = assessmentService.saveExamAnswers(attempt.assessmentId, current.revision, current.answers).then((accepted) => {
      if (activeAttemptId.current !== attempt.id || accepted.revision < acceptedRevision.current) return;
      acceptedRevision.current = accepted.revision;
      setAcceptedAnswers(accepted.answers);
      setAcceptedAt(accepted.acceptedAt);
      if (latestDraft.current.revision <= accepted.revision) {
        latestDraft.current = accepted;
        setDraft(accepted);
        setSaveMessage('');
      }
    });
    activeSave.current = { attemptId: attempt.id, promise };
    try {
      await promise;
    } finally {
      if (activeSave.current?.promise === promise) activeSave.current = undefined;
      if (activeAttemptId.current === attempt.id) setSavingAnswers(false);
    }
  }, [attempt]);

  useEffect(() => {
    if (!attempt || !online) return;
    const sync = () => { void synchronize().catch(() => setSaveMessage('Chưa thể lưu. Hãy thử lại.')); };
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
    setSaveMessage('');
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
  const moveToQuestion = (position: number) => {
    setIndex(position);
    questionRef.current?.scrollIntoView({ block: 'start' });
  };
  const value = question ? draft.answers[question.id] ?? '' : '';
  const answered = questions.filter((entry) => draft.answers[entry.id]?.trim()).length;
  const readOnly = remaining <= 0 || submittingUi;
  const statusOf = (questionId: string) => {
    const current = draft.answers[questionId] ?? '';
    if (current !== (acceptedAnswers[questionId] ?? '')) return 'pending';
    return current.trim() ? 'saved' : 'empty';
  };
  const questionStatus = {
    pending: translateUI(!online ? 'Chờ kết nối để lưu' : savingAnswers ? 'Đang lưu' : 'Chờ đồng bộ'),
    saved: translateUI('Đã lưu'),
    empty: translateUI('Chưa trả lời'),
  };
  const pendingCount = questions.filter((entry) => statusOf(entry.id) === 'pending').length;
  const visibleQuestions = questions.map((entry, position) => ({ entry, position }))
    .filter(({ entry }) => !markedOnly || marked.has(entry.id));
  const options = question?.options?.map((option, index) => ({
    label: <QuestionOptionLabel type={question.type} index={index} text={option.text} />, value: option.id,
  })) ?? [];

  const candidate = sessionUser?.fullName;
  const examType = translateUI(studentAssessmentTypeLabel(assessment.type));

  return (
    <>
      <header className="velica-exam-toolbar">
        <div className="velica-exam-toolbar-inner">
          <img className="velica-exam-logo" src={logoImg} alt="Velica" width={36} height={36} />
          <div className="velica-exam-identity">
            <SystemTooltip title={assessment.title}><h1 className="velica-exam-title">{assessment.title}</h1></SystemTooltip>
            <div className="velica-exam-identity-meta">
              <span>{examType}</span>
              {candidate && <SystemTooltip title={candidate}>
                <span className="velica-exam-candidate">{candidate}</span>
              </SystemTooltip>}
            </div>
          </div>
          <div className="velica-exam-toolbar-actions">
            {questions.length > 0 && <Button className="velica-exam-nav-link" href="#exam-question-navigation">{translateUI('Câu hỏi')}</Button>}
            <TimerDisplay totalSeconds={remaining} size="md" />
            <Button type="primary" disabled={!online} loading={submittingUi} onClick={() => setConfirm(true)}>
              {remaining > 0 ? translateUI("Nộp bài") : translateUI("Lấy biên nhận")}
            </Button>
          </div>
        </div>
      </header>
      <main className="velica-student-taking">
      <Space direction="vertical" size="large" className="w-100">
        {!online && <Alert type="warning" message={translateUI("Mất kết nối. Giữ màn làm bài mở để đồng bộ khi có mạng.")} />}
        {error && <Alert type="error" message={translateUI(error)} />}
        {question && <Row gutter={[16, 16]}>
          <Col xs={24} lg={17}>
            <div ref={questionRef} className="velica-exam-question"><Card className="velica-reading-panel" title={translateUI('Câu {current} / {total} · {points} điểm', {
              current: index + 1, total: questions.length, points: question.points ?? 0,
            })} extra={<span className="velica-exam-save-indicator" data-state={statusOf(question.id)} role="status">
              {questionStatus[statusOf(question.id)]}
            </span>}>
              <Space direction="vertical" size="large" className="w-100">
                <QuestionPrompt content={question.content} imageUrl={question.imageUrl} imageAlt={question.imageAlt} />
                {question.type === QUESTION_TYPE.MULTI_CHOICE ? (
                  <Checkbox.Group className="velica-exam-options" options={options} value={answerSelection(value, question.type)}
                    disabled={readOnly} onChange={(values) => answerQuestion(question.id, values.length ? JSON.stringify(values) : '')} />
                ) : question.type === QUESTION_TYPE.ESSAY || question.type === QUESTION_TYPE.FILL_BLANK ? (
                  <Input.TextArea autoSize={{ minRows: question.type === QUESTION_TYPE.ESSAY ? 5 : 1 }}
                    aria-label={translateUI("Câu trả lời của bạn")} disabled={readOnly} value={value}
                    onChange={(event) => answerQuestion(question.id, event.target.value)} />
                ) : (
                  <Radio.Group className="velica-exam-options" options={options} value={value}
                    disabled={readOnly} onChange={(event) => answerQuestion(question.id, event.target.value)} />
                )}
                <div className="velica-exam-question-actions">
                  <Space wrap>
                  <Button disabled={index === 0 || !assessment.allowBackNavigation} onClick={() => moveToQuestion(index - 1)}>{translateUI("Câu trước")}</Button>
                  <Button type="primary" disabled={index >= questions.length - 1} onClick={() => moveToQuestion(index + 1)}>{translateUI('Câu tiếp theo')}</Button>
                  </Space>
                  {assessment.allowBackNavigation && <Button icon={<Bookmark size={16} />} disabled={readOnly}
                    aria-pressed={marked.has(question.id)} onClick={() => {
                      setMarked((current) => {
                        const next = new Set(current);
                        if (next.has(question.id)) next.delete(question.id);
                        else next.add(question.id);
                        return next;
                      });
                    }}>{translateUI(marked.has(question.id) ? 'Bỏ đánh dấu xem lại' : 'Đánh dấu xem lại')}</Button>}
                </div>
              </Space>
            </Card></div>
          </Col>
          <Col xs={24} lg={7} className="velica-exam-sidebar">
            <Card id="exam-question-navigation" className="velica-reading-panel" title={translateUI('Điều hướng câu hỏi')}>
              <div className="velica-exam-progress">
                <Typography.Text strong>{translateUI('Đã trả lời {answered}/{total}', { answered, total: questions.length })}</Typography.Text>
                <Progress percent={Math.round(answered / questions.length * 100)} showInfo={false} size="small" />
                {assessment.allowBackNavigation && <Button size="small" aria-pressed={markedOnly}
                  type={markedOnly ? 'primary' : 'default'} onClick={() => setMarkedOnly((current) => !current)}>
                  {translateUI('Câu đã đánh dấu ({count})', { count: marked.size })}
                </Button>}
              </div>
              <div className="velica-taking-question-index">
                {visibleQuestions.map(({ entry, position }) => (
                  <SystemTooltip key={entry.id} title={translateUI('Câu {number} · {status}', { number: position + 1, status: questionStatus[statusOf(entry.id)] })}><Button className="velica-exam-state" data-state={statusOf(entry.id)}
                    aria-label={translateUI('Câu {number} · {status}', { number: position + 1, status: questionStatus[statusOf(entry.id)] })
                      + (marked.has(entry.id) ? ' · ' + translateUI('Đã đánh dấu xem lại') : '')}
                    aria-current={position === index ? 'step' : undefined}
                    disabled={!assessment.allowBackNavigation && position !== index}
                    onClick={() => moveToQuestion(position)}>{position + 1}{marked.has(entry.id) && <Bookmark size={12} fill="currentColor" aria-hidden />}</Button></SystemTooltip>
                ))}
              </div>
              {!visibleQuestions.length && <Typography.Text type="secondary">{translateUI('Chưa có câu đánh dấu xem lại.')}</Typography.Text>}
              <div className="velica-exam-legend">
                {(['saved', 'pending', 'empty'] as const).map((state) => <span key={state} className="velica-exam-save-indicator" data-state={state}>{questionStatus[state]}</span>)}
              </div>
              {(pendingCount > 0 || acceptedAt) && <div className="velica-exam-save">
                <span role="status">{pendingCount > 0
                  ? translateUI(saveMessage || 'Chờ đồng bộ')
                  : acceptedAt && translateUI('Đã lưu lúc {time}', {
                    time: new Date(acceptedAt).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' }),
                  })}</span>
                {pendingCount > 0 && <Button type="link" size="small" loading={savingAnswers} disabled={!online || readOnly}
                  onClick={() => void synchronize().catch(() => setSaveMessage('Chưa thể lưu. Hãy thử lại.'))}>{translateUI('Lưu ngay')}</Button>}
              </div>}
            </Card>
          </Col>
        </Row>}
      </Space>
      <Modal open={confirm} title={translateUI("Xác nhận nộp bài")} okText={translateUI("Nộp bài")} cancelText={translateUI("Quay lại")}
        onCancel={() => setConfirm(false)} confirmLoading={submittingUi}
        onOk={async () => { await submit(); setConfirm(false); }}>
        {translateUI('Còn {count} câu chưa trả lời.', { count: questions.length - answered })}
        {marked.size > 0 && <div>{translateUI('Còn {count} câu đánh dấu xem lại.', { count: marked.size })}</div>}
        {pendingCount > 0 && <div>{translateUI(remaining > 0
          ? 'Hệ thống sẽ đồng bộ câu trả lời trước khi nộp.'
          : 'Đã hết giờ. Hệ thống chỉ chốt các câu trả lời đã nhận.')}</div>}
      </Modal>
      </main>
    </>
  );
};
