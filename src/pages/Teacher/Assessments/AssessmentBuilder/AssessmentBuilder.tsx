import { useI18n, useLocalizedError } from "../../../../i18n/I18n";
import { LoadingState } from '../../../../components/velica/LoadingState';
import { TableValidationCell } from '../../../../components/velica/TableValidationCell';
import { RecordTable } from '../../../../components/velica/RecordTable';
import { useEffect, useRef, useState } from 'react';
import { Alert, Button, Card, Checkbox, Descriptions, Form, Input, InputNumber, Modal, Segmented, Select, Space, Steps, Tag, Typography, message } from 'antd';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { assessmentService, classService, questionService } from '../../../../api/services';
import { useCurrentUser } from '../../../../context/AuthContext';
import { ASSESSMENT_STATUS, ASSESSMENT_TYPE, QUESTION_TYPE } from '../../../../constants/assessmentConstants';
import { allocateQuestionPoints } from '../../../../domain/assessmentRules';
import type { Assessment, DraftQuestionImportPreview, Question } from '../../../../interfaces/velica.interfaces';
import { MathRenderer } from '../../../../components/velica/MathRenderer/MathRenderer';
import { QuestionView } from '../../../../components/velica/QuestionView/QuestionView';
import { ActionMenu } from '../../../../components/velica/ActionMenu';
import { DetailHeading } from '../../../../components/velica/DetailHeading';
import { RandomExamGeneratorModal } from '../../../../components/velica/RandomExamGenerator/RandomExamGeneratorModal';
import { ROUTE_PATHS } from '../../../../router/constants/routePaths';

type Fields = Pick<Assessment, 'title' | 'classId' | 'type' | 'maxScore' | 'timeLimitMinutes' | 'description' | 'instructions'
  | 'examPin' | 'shuffleQuestions' | 'shuffleAnswers' | 'allowBackNavigation' | 'enableProctoring'>
  & { opens?: string; closes?: string; requirePin?: boolean; resultAccess?: 'score' | 'paper' | 'solutions' };

const resultOptions = [
  { value: 'score', label: 'Điểm và phản hồi' },
  { value: 'paper', label: 'Điểm, phản hồi và bài làm' },
  { value: 'solutions', label: 'Thêm đáp án và lời giải khi đủ điều kiện' },
];

const typeNames: Record<string, string> = {
  [QUESTION_TYPE.MCQ]: 'Một đáp án', [QUESTION_TYPE.MULTI_CHOICE]: 'Nhiều đáp án',
  [QUESTION_TYPE.TRUE_FALSE]: 'Đúng / Sai', [QUESTION_TYPE.FILL_BLANK]: 'Điền khuyết', [QUESTION_TYPE.ESSAY]: 'Tự luận',
};

const localDateTime = (value?: string | null) => {
  if (!value) return undefined;
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};
const toIso = (value?: string) => value && Number.isFinite(Date.parse(value)) ? new Date(value).toISOString() : null;

export const AssessmentBuilder = () => {
  const { t: translateUI, locale } = useI18n();
  const currentUser = useCurrentUser();
  const formatSchedule = (value?: string) => value && Number.isFinite(Date.parse(value))
    ? new Date(value).toLocaleString(locale, { dateStyle: 'short', timeStyle: 'short' })
    : translateUI('Chưa đặt');
  const { id } = useParams();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const initialClass = params.get('classId') ?? undefined;
  const [form] = Form.useForm<Fields>();
  const step = params.get('step') === 'review' ? 3 : params.get('step') === 'session' ? 2 : params.get('step') === 'questions' ? 1 : 0;
  const setStep = (next: number) => setParams((current) => {
    const updated = new URLSearchParams(current);
    if (next === 0) updated.delete('step');
    else updated.set('step', next === 1 ? 'questions' : next === 2 ? 'session' : 'review');
    return updated;
  }, { replace: true });
  const [classes, setClasses] = useState<Awaited<ReturnType<typeof classService.getAll>>>([]);
  const [loadedScope, setLoadedScope] = useState<Awaited<ReturnType<typeof questionService.getExamScope>>>();
  const [scopeError, setScopeError] = useLocalizedError();
  const [scopeRetry, setScopeRetry] = useState(0);
  const [rubrics, setRubrics] = useState<Awaited<ReturnType<typeof questionService.getRubrics>>>([]);
  const [suggestion, setSuggestion] = useState<Awaited<ReturnType<typeof questionService.getBlueprintSuggestion>>>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [points, setPoints] = useState<Record<string, number>>({});
  const [initializing, setInitializing] = useState(true);
  const [locked, setLocked] = useState(false);
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const [error, setError] = useLocalizedError();
  const [loadError, setLoadError] = useLocalizedError();
  const [picker, setPicker] = useState(false);
  const [generator, setGenerator] = useState(false);
  const [preview, setPreview] = useState(false);
  const [previewIndex, setPreviewIndex] = useState(0);
  const [reviewedVersion, setReviewedVersion] = useState<string>();
  const [swap, setSwap] = useState<Question>();
  const [query, setQuery] = useState('');
  const [cloFilter, setCloFilter] = useState<string>();
  const [lessonFilter, setLessonFilter] = useState<string>();
  const [levelFilter, setLevelFilter] = useState<string>();
  const [typeFilter, setTypeFilter] = useState<string>();
  const [selected, setSelected] = useState<string[]>([]);
  const [csv, setCsv] = useState<DraftQuestionImportPreview>();
  const draftId = useRef(id);
  const draftRevision = useRef<number>();
  const csvInput = useRef<HTMLInputElement>(null);
  const classId = Form.useWatch('classId', { form, preserve: true });
  const maxScore = Form.useWatch('maxScore', { form, preserve: true }) ?? 10;
  const title = Form.useWatch('title', { form, preserve: true });
  const opens = Form.useWatch('opens', { form, preserve: true });
  const closes = Form.useWatch('closes', { form, preserve: true });
  const examPin = Form.useWatch('examPin', { form, preserve: true });
  const requirePin = Form.useWatch('requirePin', { form, preserve: true });
  const resultAccess = Form.useWatch('resultAccess', { form, preserve: true });
  const duration = Form.useWatch('timeLimitMinutes', { form, preserve: true });
  const classroom = classes.find((item) => item.id === classId);
  const scope = loadedScope?.classroom.id === classId ? loadedScope : undefined;
  const syllabus = scope?.syllabus;
  const bank = scope?.questions ?? [];
  const levels = scope?.levels ?? [];
  const lessonOptions = scope?.lessons.map((lesson) => ({ value: lesson.id, label: lesson.title })) ?? [];
  const canChoose = Boolean(syllabus && bank.length && !busy);
  const cloOptions = syllabus?.learningObjectives.map((clo) => ({ value: clo.code, label: `${clo.code} · ${clo.description}` })) ?? [];
  const getClo = (item: Question) => scope?.placements[item.id]?.clo ?? item.cloId ?? '';
  const getLesson = (item: Question) => scope?.placements[item.id]?.lessonId;
  const total = questions.reduce((sum, item) => sum + (points[item.id] ?? 0), 0);

  useEffect(() => {
    let active = true;
    setInitializing(true);
    setLoadError('');
    draftId.current = id;
    Promise.all([classService.getAll(), questionService.getRubrics(),
      id ? assessmentService.getById(id) : null, id ? assessmentService.getAuthoringQuestions(id) : []]).then(([rooms, scales, exam, items]) => {
      if (!active) return;
      if (id && !exam) { setLoadError('Đề thi không khả dụng.'); return; }
      draftRevision.current = exam?.revision ?? 0;
      const ownRooms = rooms.filter((room) => room.id === exam?.classId ||
        (!room.isDeleted && room.teacherId === currentUser.id));
      setClasses(ownRooms);
      setRubrics(scales);
      setQuestions(items);
      setPoints(Object.fromEntries(items.map((item) => [item.id, exam?.questionPoints?.[item.id] ?? item.points ?? 0])));
      setLocked(Boolean(exam && exam.status !== ASSESSMENT_STATUS.DRAFT));
      form.setFieldsValue(exam ? { ...exam, opens: localDateTime(exam.startTime), closes: localDateTime(exam.endTime), requirePin: Boolean(exam.examPin),
        resultAccess: exam.allowReview === false || exam.reviewTiming === 'NEVER' ? 'score' : exam.showCorrectAnswers ? 'solutions' : 'paper' } : {
        classId: ownRooms.some((room) => room.id === initialClass) ? initialClass : ownRooms.length === 1 ? ownRooms[0].id : undefined,
        type: ASSESSMENT_TYPE.QUIZ, maxScore: 10, timeLimitMinutes: 30, allowBackNavigation: true, resultAccess: 'paper', requirePin: false,
        examPin: '', shuffleQuestions: false, shuffleAnswers: false, enableProctoring: true,
      });
    }).catch((cause) => { if (active) setLoadError(cause, "Không thể tải trình soạn đề."); })
      .finally(() => { if (active) setInitializing(false); });
    return () => { active = false; };
  }, [id, initialClass, form]);

  useEffect(() => {
    let active = true;
    setLoadedScope(undefined);
    setScopeError('');
    setSuggestion(null);
    if (classId) {
      void questionService.getExamScope(classId).then((result) => { if (active) setLoadedScope(result); })
        .catch((cause) => { if (active) setScopeError(cause, "Không thể tải đề cương của lớp."); });
      void questionService.getBlueprintSuggestion(classId).then((result) => { if (active) setSuggestion(result); }).catch(() => {});
    }
    return () => { active = false; };
  }, [classId, scopeRetry]);

  async function persist() {
    const values = form.getFieldsValue(true);
    if (!values.classId || !values.title?.trim()) throw new Error('Cần chọn lớp và nhập tên đề trước khi lưu nháp.');
    if (values.requirePin && !/^\d{6}$/.test(values.examPin?.trim() ?? '')) throw new Error('Nhập đúng 6 chữ số cho mã PIN.');
    const payload: Omit<Assessment, 'id' | 'createdAt'> = {
      classId: values.classId, className: classes.find((item) => item.id === values.classId)?.name,
      title: values.title.trim(), type: values.type, weight: 0,
      status: ASSESSMENT_STATUS.DRAFT, description: values.description ?? '', instructions: values.instructions ?? '',
      totalQuestions: questions.length, questionIds: questions.map((question) => question.id),
      questionPoints: Object.fromEntries(questions.map((question) => [question.id, points[question.id] ?? 0])),
      questionRubrics: Object.fromEntries(questions.flatMap((question) => {
        const rubricId = question.gradingConfig?.rubricId ?? question.rubricId;
        return rubricId ? [[question.id, rubricId]] : [];
      })),
      maxScore: values.maxScore, scoreScale: values.maxScore, timeLimitMinutes: values.timeLimitMinutes,
      startTime: toIso(values.opens), endTime: toIso(values.closes), maxAttempts: 1,
      shuffleQuestions: Boolean(values.shuffleQuestions), shuffleAnswers: Boolean(values.shuffleAnswers),
      allowBackNavigation: values.allowBackNavigation ?? true, enableProctoring: values.enableProctoring ?? true,
      allowReview: values.resultAccess !== 'score', showCorrectAnswers: values.resultAccess === 'solutions',
      examPin: values.requirePin ? values.examPin?.trim() : undefined,
      reviewTiming: values.resultAccess === 'score' ? 'NEVER' : 'AFTER_DEADLINE', createdBy: currentUser.id,
    };
    const saved = draftId.current ? await assessmentService.update(draftId.current, payload, draftRevision.current) : await assessmentService.create(payload);
    if (!saved) throw new Error('Đề nháp không còn khả dụng.');
    draftId.current = saved.id;
    draftRevision.current = saved.revision ?? 0;
    return saved;
  }

  const act = async (work: () => Promise<void>) => {
    if (pending.current) return;
    pending.current = true;
    setBusy(true); setError('');
    try { await work(); }
    catch (cause) { setError(cause, "Thao tác chưa hoàn tất."); }
    finally { setBusy(false); pending.current = false; }
  };

  const save = (goToBank = false) => act(async () => {
    const saved = await persist();
    message.success(translateUI("Đã lưu đề nháp."));
    const editPath = ROUTE_PATHS.TEACHER.ASSESSMENT_BUILDER_EDIT.replace(':id', saved.id);
    navigate(goToBank ? `${ROUTE_PATHS.TEACHER.QUESTION_BANK}?returnDraft=${encodeURIComponent(saved.id)}&classId=${encodeURIComponent(saved.classId)}` :
      editPath + location.search, { replace: !goToBank });
  });

  const selectStep = async (next: number) => {
    if (busy) return;
    if (next > step && !locked) {
      const valid = await form.validateFields(['title', 'classId']).catch(() => null);
      if (!valid) { setStep(0); return; }
    }
    setStep(next);
  };

  const validSchedule = Boolean(toIso(opens) && toIso(closes) && Date.parse(opens!) < Date.parse(closes!));
  const reviewVersion = JSON.stringify([form.getFieldsValue(true), syllabus?.revision,
    questions.map(({ id, rubricId, gradingConfig }) => [id, points[id], gradingConfig?.rubricId ?? rubricId])]);
  const blockers = [
    ...(!classId || !title?.trim() ? [{ step: 0, text: 'Chọn lớp và đặt tên đề.' }] : []),
    ...(!validSchedule ? [{ step: 2, text: 'Nhập giờ mở và giờ đóng ca thi hợp lệ.' }] : []),
    ...(!Number.isInteger(duration) || duration < 5 || duration > 180 ? [{ step: 2, text: 'Đặt thời lượng từ 5 đến 180 phút.' }] : []),
    ...(requirePin && !/^\d{6}$/.test(examPin?.trim() ?? '') ? [{ step: 2, text: 'Mã PIN phải có đúng 6 chữ số.' }] : []),
    ...(classId && !syllabus ? [{ step: 0, text: scopeError || (scope ? 'Lớp chưa có đề cương.' : 'Đang tải đề cương của lớp.') }] : []),
    ...(!questions.length ? [{ step: 1, text: 'Thêm câu hỏi vào đề.' }] : []),
    ...(syllabus && questions.some((question) => !bank.some((item) => item.id === question.id))
      ? [{ step: 1, text: 'Đổi hoặc gỡ câu nằm ngoài ngân hàng của đề cương.' }] : []),
    ...(questions.some((question) => !(points[question.id] > 0)) ? [{ step: 1, text: 'Gán điểm lớn hơn 0 cho từng câu.' }] : []),
    ...(questions.length > 0 && Math.abs(total - maxScore) > 0.0001
      ? [{ step: 1, text: `Chỉnh tổng điểm câu hỏi thành ${maxScore}.` }] : []),
    ...(questions.some((question) => question.type === QUESTION_TYPE.ESSAY && !(question.gradingConfig?.rubricId ?? question.rubricId))
      ? [{ step: 1, text: 'Chọn rubric cho câu tự luận còn thiếu.' }] : []),
  ];

  const publish = () => act(async () => {
    if (blockers.length || reviewedVersion !== reviewVersion) throw new Error('Kiểm tra và xem thử bản đề hiện tại trước khi xuất bản.');
    const fields = form.getFieldsValue(true);
    if (!toIso(fields.opens) || !toIso(fields.closes) || Date.parse(fields.opens!) >= Date.parse(fields.closes!)) {
      setStep(2);
      throw new Error('Giờ đóng đề cần sau giờ mở đề.');
    }
    const saved = await persist();
    await assessmentService.publish(saved.id, saved.revision);
    message.success(translateUI("Đã xuất bản đề thi."));
    navigate(ROUTE_PATHS.TEACHER.ASSESSMENTS);
  });

  const showPicker = (replacement?: Question) => {
    setSwap(replacement); setSelected([]); setQuery('');
    setLessonFilter(replacement ? getLesson(replacement) : undefined);
    setCloFilter(replacement ? getClo(replacement) || undefined : undefined);
    setLevelFilter(replacement?.difficulty); setTypeFilter(replacement?.type);
    setPicker(true);
  };
  const chosenIds = new Set(questions.map((item) => item.id));
  const filtered = bank.filter((item) => !chosenIds.has(item.id)
    && (!swap || (item.type === swap.type && item.difficulty === swap.difficulty && getClo(item) === getClo(swap) && getLesson(item) === getLesson(swap)))
    && (!lessonFilter || getLesson(item) === lessonFilter)
    && (!cloFilter || getClo(item) === cloFilter) && (!levelFilter || item.difficulty === levelFilter)
    && (!typeFilter || item.type === typeFilter)
    && (!query.trim() || `${item.id} ${item.content}`.toLowerCase().includes(query.trim().toLowerCase())));
  const applySelection = () => {
    const items = bank.filter((item) => selected.includes(item.id) && !chosenIds.has(item.id));
    if (swap && items[0]) {
      setQuestions((current) => current.map((item) => item.id === swap.id ? items[0] : item));
      setPoints((current) => ({ ...current, [items[0].id]: current[swap.id] ?? 0 }));
    } else if (!swap) {
      setQuestions((current) => [...current, ...items]);
      setPoints((current) => ({ ...current, ...Object.fromEntries(items.map((item) => [item.id, item.points ?? 0])) }));
    }
    setPicker(false);
  };
  const move = (index: number, delta: number) => {
    const next = [...questions];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    setQuestions(next);
  };

  const readCsv = (file: File) => act(async () => {
    const [header, ...rows] = (await file.text()).replace(/^\uFEFF/, '').split(/\r?\n/);
    if (header.trim().toLowerCase() !== 'questionid,points') throw new Error('CSV cần hai cột questionId,points.');
    const records = rows.flatMap((row, index) => {
      if (!row.trim()) return [];
      const [questionId, points, ...extra] = row.split(',');
      return [{ line: index + 2, questionId: questionId.trim(), points: extra.length ? NaN : Number(points) }];
    });
    const saved = await persist();
    setCsv(await assessmentService.previewDraftImport(saved.id, records));
  });
  const confirmCsv = () => act(async () => {
    if (!csv) return;
    const updated = await assessmentService.confirmDraftImport(csv);
    draftRevision.current = updated.revision ?? 0;
    setQuestions(await assessmentService.getAuthoringQuestions(updated.id));
    setPoints(updated.questionPoints ?? {});
    setCsv(undefined);
  });

  const builderParent = params.get('from') === 'class' && classId
    ? { to: ROUTE_PATHS.TEACHER.CLASS_DETAIL.replace(':id', encodeURIComponent(classId)) + '?tab=overview', label: 'Lớp học' }
    : { to: ROUTE_PATHS.TEACHER.ASSESSMENTS, label: 'Đề thi' };
  const sourceSummary = !classId ? null : scopeError
    ? <Alert type="error" message={scopeError} action={<Button size="small" onClick={() => setScopeRetry((value) => value + 1)}>{translateUI("Tải lại")}</Button>} />
    : !scope ? <LoadingState label={translateUI("Đang tải nguồn câu hỏi của lớp")} variant="inline" />
    : !syllabus ? <Alert type="warning" message={translateUI("Lớp chưa có đề cương")}
      description={translateUI("Gán đề cương cho lớp để chọn hoặc sinh câu hỏi.")} action={<Button size="small" onClick={() => navigate(
        ROUTE_PATHS.TEACHER.CLASS_DETAIL.replace(':id', encodeURIComponent(classId)) + '?tab=syllabus',
      )}>{translateUI("Mở lớp học")}</Button>} />
    : <div className="velica-exam-source">
      <Typography.Text type="secondary">{translateUI("Nguồn câu hỏi của")} {scope.classroom.code}</Typography.Text>
      <Typography.Text strong>{syllabus.code} · {syllabus.name}</Typography.Text>
      <Typography.Text type="secondary">{translateUI("Phiên bản")} {syllabus.revision ?? 1} · {scope.lessons.length} {translateUI("bài học ·")} {bank.length} {translateUI("câu khả dụng")}</Typography.Text>
    </div>;
  const showPreview = () => {
    setPreviewIndex(0);
    setReviewedVersion(reviewVersion);
    setPreview(true);
  };
  const previewQuestion = questions[previewIndex];
  const previewPage = preview && <section className="velica-workspace">
      <DetailHeading title={translateUI("Xem thử bài thi")}
        parent={{ to: location.pathname + location.search, label: 'Trình soạn đề' }}
        onParentClick={() => setPreview(false)} />
      <Card size="small">
        <div className="velica-preview-toolbar">
          <Select value={previewIndex} aria-label={translateUI("Chọn câu để xem")} onChange={setPreviewIndex}
            options={questions.map((_, index) => ({ label: 'Câu ' + (index + 1), value: index }))} />
          <Button disabled={previewIndex === 0} onClick={() => setPreviewIndex((index) => index - 1)}>{translateUI("Câu trước")}</Button>
          <Button disabled={previewIndex >= questions.length - 1} onClick={() => setPreviewIndex((index) => index + 1)}>{translateUI("Câu sau")}</Button>
          <Button type="primary" onClick={() => setPreview(false)}>{translateUI("Quay lại trình soạn đề")}</Button>
        </div>
        {previewQuestion ? <>
          <Typography.Title level={4}>{translateUI("Câu") + " "}{previewIndex + 1} / {questions.length} · {points[previewQuestion.id] ?? 0}{" " + translateUI("điểm")}</Typography.Title>
          <QuestionView question={previewQuestion} />
        </> : <Alert type="info" message={translateUI("Đề chưa có câu hỏi.")} />}
      </Card>
    </section>;

  return <>
    {previewPage}
    <div hidden={preview}>
    <Space direction="vertical" size="large" className="w-100">
      <DetailHeading title={locked ? translateUI("Chi tiết đề thi") : id ? translateUI("Sửa đề nháp") : translateUI("Tạo đề thi")}
        parent={builderParent} />
      {initializing && <LoadingState label={translateUI("Đang tải trình soạn đề")} />}
      {loadError && <Alert type="error" message={loadError} />}
      {error && <Alert type="error" message={error} />}
      {!initializing && !loadError && (locked
        ? <Segmented<number> aria-label={translateUI("Nội dung chi tiết đề")} value={step} onChange={setStep}
          options={[{ label: translateUI("Tóm tắt"), value: 3 }, { label: translateUI("Câu hỏi"), value: 1 }, { label: translateUI("Thông tin"), value: 0 }, { label: translateUI("Ca thi"), value: 2 }]} />
        : <Steps size="small" current={step} onChange={(next) => void selectStep(next)}
          items={[{ title: translateUI("Chọn lớp và tạo nháp") }, { title: translateUI("Soạn câu hỏi") }, { title: translateUI("Tổ chức ca thi") }, { title: translateUI("Kiểm tra và xuất bản") }]} />)}
      <Form form={form} layout="vertical" disabled={locked || busy || Boolean(loadError)} hidden={initializing || Boolean(loadError)}>
        <Card title={translateUI("Lớp và thông tin đề")} hidden={step !== 0}>
          <Form.Item name="classId" label={translateUI("Lớp học phần")} rules={[{ required: true, message: translateUI("Chọn lớp học phần.") }]}
            extra={questions.length ? 'Gỡ toàn bộ câu đã chọn trước khi đổi lớp.' : undefined}>
            <Select placeholder={translateUI("Chọn lớp bạn phụ trách")} disabled={Boolean(questions.length)} options={classes.map((item) => ({ value: item.id, label: `${item.code} · ${item.name}` }))} />
          </Form.Item>
          {sourceSummary && <div className="mb-3">{sourceSummary}</div>}
          <Form.Item name="title" label={translateUI("Tên đề")} rules={[{ required: true, whitespace: true, message: translateUI("Nhập tên đề.") }]}>
            <Input placeholder={translateUI("Ví dụ: Kiểm tra kiến thức tuần 3")} />
          </Form.Item>
          <div className="row">
            <div className="col-md-4"><Form.Item name="type" label={translateUI("Loại bài đánh giá")}><Select options={[
              { value: ASSESSMENT_TYPE.QUIZ, label: translateUI("Bài kiểm tra") }, { value: ASSESSMENT_TYPE.MIDTERM, label: translateUI("Giữa kỳ") },
              { value: ASSESSMENT_TYPE.FINAL, label: translateUI("Cuối kỳ") }, { value: ASSESSMENT_TYPE.ASSIGNMENT, label: translateUI("Bài tập") },
              { value: ASSESSMENT_TYPE.HOMEWORK, label: translateUI("Bài tập về nhà") }, { value: ASSESSMENT_TYPE.PRACTICE, label: translateUI("Luyện tập") },
            ]} /></Form.Item></div>
            <div className="col-md-4"><Form.Item name="maxScore" label={translateUI("Thang điểm")}><Select options={[{ value: 10 }, { value: 100 }]} /></Form.Item></div>
          </div>
          <Form.Item name="description" label={translateUI("Mô tả")}><Input.TextArea rows={2} /></Form.Item>
        </Card>
        <Card title={translateUI("Tổ chức ca thi")} hidden={step !== 2}>
          <Space direction="vertical" size="large" className="w-100">
            <section>
              <Typography.Title level={5}>{translateUI("Lịch và hướng dẫn")}</Typography.Title>
              <div className="row">
                <div className="col-lg-4"><Form.Item name="opens" label={translateUI("Giờ mở đề")}><Input type="datetime-local" /></Form.Item></div>
                <div className="col-lg-4"><Form.Item name="closes" label={translateUI("Giờ đóng đề")}><Input type="datetime-local" /></Form.Item></div>
                <div className="col-lg-4"><Form.Item name="timeLimitMinutes" label={translateUI("Thời lượng (phút)")}>
                  <InputNumber min={5} max={180} className="w-100" precision={0} />
                </Form.Item></div>
              </div>
              <Form.Item name="instructions" label={translateUI("Hướng dẫn cho sinh viên")}
                extra={translateUI("Sinh viên đọc hướng dẫn trước khi bắt đầu. Ca thi kết thúc ở mốc đến trước giữa hết thời lượng và giờ đóng đề.")}>
                <Input.TextArea rows={3} />
              </Form.Item>
            </section>
            <section>
              <Typography.Title level={5}>{translateUI("Điều kiện vào thi")}</Typography.Title>
              <Form.Item name="requirePin" valuePropName="checked">
                <Checkbox>{translateUI("Yêu cầu PIN khi bắt đầu lượt thi")}</Checkbox>
              </Form.Item>
              {requirePin && <Form.Item name="examPin" label={translateUI("Mã PIN")} extra={translateUI("Nhập đúng 6 chữ số và cung cấp mã cho sinh viên dự thi.")}>
                <Input.Password maxLength={6} inputMode="numeric" autoComplete="off" />
              </Form.Item>}
            </section>
            <section>
              <Typography.Title level={5}>{translateUI("Trong khi làm bài")}</Typography.Title>
              {([
                ['shuffleQuestions', 'Đảo thứ tự câu hỏi'],
                ['shuffleAnswers', 'Đảo thứ tự phương án'],
                ['allowBackNavigation', 'Cho phép quay lại câu trước'],
                ['enableProctoring', 'Ghi nhận tín hiệu chuyển tab'],
              ] as const).map(([field, label]) => <Form.Item key={field} name={field} valuePropName="checked" className="mb-2">
                <Checkbox>{translateUI(label)}</Checkbox>
              </Form.Item>)}
              <Typography.Text type="secondary">{translateUI("Tín hiệu chuyển tab dùng để giảng viên đối chiếu và không tự trừ điểm.")}</Typography.Text>
            </section>
            <section>
              <Typography.Title level={5}>{translateUI("Kết quả và quyền xem")}</Typography.Title>
              <Typography.Paragraph type="secondary">
                {translateUI('Sau khi ca thi đóng và chấm xong, giảng viên công bố điểm thủ công từ trang Kết quả.')}
              </Typography.Paragraph>
              <Form.Item name="resultAccess" label={translateUI("Sinh viên được xem")}
                extra={translateUI('Đáp án và lời giải chỉ mở khi kết quả đã công bố và các ca dùng chung phiên bản đề đã đóng.')}>
                <Select options={resultOptions.map((option) => ({ ...option, label: translateUI(option.label) }))} />
              </Form.Item>
            </section>
          </Space>
        </Card>
      </Form>
      {step === 1 && !initializing && !loadError && <Card title={translateUI("{count} câu · {points} / {maximum} điểm", { count: questions.length, points: total.toFixed(2), maximum: maxScore })}>
        {!locked && <div className="mb-3">{sourceSummary ??
          <Alert type="info" message={translateUI("Chọn lớp để xác định ngân hàng câu hỏi.")}
            action={<Button size="small" onClick={() => setStep(0)}>{translateUI("Chọn lớp")}</Button>} />}</div>}
        {!locked && <Space wrap className="mb-3">
          <Button type={questions.length ? 'default' : 'primary'} disabled={!canChoose} onClick={() => showPicker()}>{translateUI("Chọn từ ngân hàng")}</Button>
          <Button disabled={!canChoose} onClick={() => setGenerator(true)}>{translateUI("Sinh theo ma trận")}</Button>
          <ActionMenu label={translateUI("Thêm cách khác")} items={[
            { key: 'csv', label: translateUI("Lưu nháp và nhập CSV"), disabled: !canChoose, onClick: () => csvInput.current?.click() },
            { key: 'open-bank', label: translateUI("Lưu nháp và mở ngân hàng"), disabled: !syllabus || busy, onClick: () => void save(true) },
          ]} />
          <input ref={csvInput} type="file" accept=".csv,text/csv" aria-label={translateUI("Nhập mã câu từ CSV")} hidden onChange={(event) => {
            const file = event.target.files?.[0]; event.target.value = ''; if (file) void readCsv(file);
          }} />
          {questions.length > 0 && <Button disabled={busy} onClick={() => {
            const allocation = allocateQuestionPoints(questions.map((item) => item.id), maxScore);
            if (allocation) setPoints(allocation);
          }}>{translateUI("Chia đều điểm")}</Button>}
        </Space>}
        {!locked && questions.length > 0 && Math.abs(total - maxScore) > 0.0001 &&
          <Alert className="mb-3" type="warning" message={translateUI("Đã phân {points}/{maximum} điểm", { points: total.toFixed(2), maximum: maxScore })}
            description={translateUI("Chỉnh điểm từng câu hoặc dùng Chia đều điểm để khớp thang điểm của đề.")} />}
        <RecordTable<Question> embedded keepHorizontal rowKey="id" dataSource={questions} pagination={false} scroll={{ x: 720 }}
          locale={{ emptyText: translateUI("Chưa chọn câu hỏi cho đề.") }} columns={[
            { title: 'Câu', render: (_, item) => <MathRenderer content={item.content} /> },
            { title: 'Phân loại', width: 116, render: (_, item) => <Space wrap><Tag>{typeNames[item.type]}</Tag>{getClo(item) && <Tag>{getClo(item)}</Tag>}</Space> },
            { title: 'Điểm', align: 'right', className: 'velica-table-number', width: 92, render: (_, item) => locked ? points[item.id] : (
              <InputNumber aria-label={translateUI("Điểm câu {number}", { number: item.id })} min={0} max={maxScore} precision={2} value={points[item.id] ?? 0}
                onChange={(value) => setPoints((current) => ({ ...current, [item.id]: value ?? 0 }))} />
            ) },
            { title: 'Rubric', width: 160, render: (_, item) => item.type === QUESTION_TYPE.ESSAY &&
              <Select aria-label={translateUI("Rubric câu {number}", { number: item.id })} placeholder={translateUI("Chọn rubric")} disabled={locked}
                value={item.gradingConfig?.rubricId ?? item.rubricId} style={{ width: '100%' }}
                options={rubrics.map((rubric) => ({ value: rubric.id, label: rubric.title }))}
                onChange={(rubricId) => setQuestions((current) => current.map((question) => question.id === item.id
                  ? { ...question, rubricId, gradingConfig: { evaluationType: 'RUBRIC', rubricId } } : question))} /> },
            ...(!locked ? [{
              title: 'Thao tác', width: 92, render: (_: unknown, item: Question, index: number) =>
                <ActionMenu compact label={translateUI("Thao tác câu {name}", { name: (index + 1) })} items={[
                  { key: 'up', label: translateUI("Đưa lên"), disabled: index === 0, onClick: () => move(index, -1) },
                  { key: 'down', label: translateUI("Đưa xuống"), disabled: index === questions.length - 1, onClick: () => move(index, 1) },
                  { key: 'swap', label: translateUI("Đổi câu hỏi"), disabled: !canChoose, onClick: () => showPicker(item) },
                  { key: 'remove', label: translateUI("Gỡ khỏi đề"), danger: true,
                    onClick: () => setQuestions((current) => current.filter((question) => question.id !== item.id)) },
                ]} />,
            }] : []),
          ]} />
      </Card>}
      {step === 3 && !initializing && !loadError && <Card>
        <Descriptions column={1} items={[
          { key: 'class', label: translateUI("Lớp"), children: classroom?.name ?? 'Chưa chọn lớp' },
          { key: 'syllabus', label: translateUI("Đề cương"), children: syllabus ? `${syllabus.code} · ${syllabus.name} (v${syllabus.revision ?? 1})` : '—' },
          { key: 'exam', label: translateUI("Tên đề"), children: title || 'Chưa đặt tên' },
          { key: 'points', label: translateUI("Số câu và điểm"), children: translateUI("{count} câu · {points} / {maximum}", { count: questions.length, points: total.toFixed(2), maximum: maxScore }) },
          { key: 'schedule', label: translateUI('Lịch thi'), children: translateUI('{start} – {end} · {minutes} phút', {
            start: formatSchedule(opens), end: formatSchedule(closes), minutes: duration,
          }) },
          { key: 'pin', label: translateUI("Vào thi"), children: requirePin ? 'Yêu cầu PIN' : 'Không yêu cầu PIN' },
          { key: 'policy', label: translateUI("Trong khi làm bài"), children: [
            form.getFieldValue('shuffleQuestions') ? 'Đảo câu' : 'Giữ thứ tự câu',
            form.getFieldValue('shuffleAnswers') ? 'Đảo phương án' : 'Giữ thứ tự phương án',
            form.getFieldValue('allowBackNavigation') ? 'Được quay lại câu trước' : 'Không quay lại câu trước',
            form.getFieldValue('enableProctoring') ? 'Có ghi nhận chuyển tab' : 'Không ghi nhận chuyển tab',
          ].join(' · ') },
          { key: 'results', label: translateUI("Sau khi công bố điểm"), children: translateUI(resultOptions.find((option) => option.value === resultAccess)?.label ?? '') },
          { key: 'instructions', label: translateUI("Hướng dẫn"), children: form.getFieldValue('instructions')?.trim() || 'Chưa có hướng dẫn riêng' },
        ]} />
        {!locked && blockers.length > 0 && <Alert type="warning" message={translateUI("Cần kiểm tra trước khi xuất bản")}
          description={<ul className="mb-0">{blockers.map(({ step: target, text }) => <li key={text}>
            {text}{target !== step && <Button type="link" size="small" onClick={() => setStep(target)}>
              {target === 0 ? translateUI("Mở thông tin đề") : target === 1 ? translateUI("Mở danh sách câu") : translateUI("Mở cấu hình ca thi")}
            </Button>}
          </li>)}</ul>} />}
        <Space wrap className="mt-3">
          <Button type={!locked && reviewedVersion !== reviewVersion ? 'primary' : 'default'} disabled={!questions.length} onClick={showPreview}>{translateUI("Xem thử bài thi")}</Button>
          {!locked && questions.length > 0 && reviewedVersion !== reviewVersion &&
            <Typography.Text type="secondary">{translateUI("Xem thử đề hiện tại trước khi xuất bản.")}</Typography.Text>}
        </Space>
      </Card>}
      {!initializing && !loadError && !locked && <Space wrap>
        {step > 0 && <Button onClick={() => setStep(step - 1)}>{translateUI("Bước trước")}</Button>}
        {!locked && <Button loading={busy} onClick={() => void save()}>{translateUI("Lưu nháp")}</Button>}
        {step < 3 && <Button type="primary" disabled={busy} onClick={() => void selectStep(step + 1)}>{step === 0 ? translateUI("Soạn câu hỏi") : step === 1 ? translateUI("Tổ chức ca thi") : translateUI("Kiểm tra đề")}</Button>}
        {step === 3 && !locked && <Button type="primary" loading={busy} disabled={blockers.length > 0 || reviewedVersion !== reviewVersion} onClick={() => Modal.confirm({
          icon: null,
          title: translateUI("Xuất bản đề thi?"), content: translateUI("Nội dung đề, lịch và rubric sẽ được chốt cho ca thi."), okText: translateUI("Xuất bản"), cancelText: translateUI("Hủy"), onOk: publish,
        })}>{translateUI("Xuất bản")}</Button>}
      </Space>}
      <Modal title={swap ? translateUI("Đổi câu cùng tiêu chí") : translateUI("Chọn câu hỏi từ ngân hàng")} open={picker} width={850}
        onCancel={() => setPicker(false)} onOk={applySelection} okText={swap ? translateUI("Đổi câu") : `Thêm ${selected.length} câu`}
        cancelText={translateUI("Hủy")} okButtonProps={{ disabled: !selected.length }}>
        <Space wrap className="mb-3">
          <Input.Search aria-label={translateUI("Tìm câu hỏi")} placeholder={translateUI("Tìm mã hoặc nội dung")} value={query} onChange={(event) => setQuery(event.target.value)} />
          <Select aria-label={translateUI("Bài học")} placeholder={translateUI("Bài học")} allowClear disabled={Boolean(swap)} options={lessonOptions} value={lessonFilter} onChange={setLessonFilter} style={{ width: 170 }} />
          <Select aria-label="CLO" placeholder="CLO" allowClear disabled={Boolean(swap)} options={cloOptions} value={cloFilter} onChange={setCloFilter} style={{ width: 120 }} />
          <Select aria-label="Bloom" placeholder="Bloom" allowClear disabled={Boolean(swap)} options={levels.map((level) => ({ value: level.levelKey, label: level.name }))}
            value={levelFilter} onChange={setLevelFilter} style={{ width: 130 }} />
          <Select aria-label={translateUI("Loại câu")} placeholder={translateUI("Loại câu")} allowClear disabled={Boolean(swap)} options={Object.entries(typeNames).map(([value, label]) => ({ value, label }))}
            value={typeFilter} onChange={setTypeFilter} style={{ width: 130 }} />
        </Space>
        <RecordTable<Question> embedded rowKey="id" dataSource={filtered} scroll={{ x: 565 }} pagination={{ defaultPageSize: 7 }}
          rowSelection={{ type: swap ? 'radio' : 'checkbox', preserveSelectedRowKeys: true, selectedRowKeys: selected, onChange: (keys) => setSelected(keys.map(String)) }}
          locale={{ emptyText: translateUI("Không tìm thấy câu phù hợp trong phạm vi lớp.") }} columns={[
            { title: 'Câu hỏi', render: (_, item) => <MathRenderer content={item.content} /> },
            { title: 'Loại', width: 120, render: (_, item) => typeNames[item.type] }, { title: 'CLO', width: 104, render: (_, item) => getClo(item) || '—' },
          ]} />
      </Modal>
      {scope?.syllabus && <RandomExamGeneratorModal key={scope.syllabus.id} open={generator} onClose={() => setGenerator(false)} scope={scope}
        suggestion={suggestion} existing={{ questions, scores: points }} targetMaxScore={maxScore}
        onApply={(result) => {
          setQuestions(result.mode === 'append' ? [...questions, ...result.questions] : result.questions);
          setPoints(result.mode === 'append' ? { ...points, ...result.scores } : result.scores);
        }} />}
      <Modal title={translateUI("Xem trước CSV")} open={Boolean(csv)} onCancel={() => setCsv(undefined)} onOk={() => void confirmCsv()}
        confirmLoading={busy} okText={translateUI("Thêm vào đề")} cancelText={translateUI("Hủy")}
        okButtonProps={{ disabled: !csv?.rows.length || csv.rows.some((row) => Boolean(row.error)) }}>
        <RecordTable embedded primaryColumn="Mã câu" rowKey="line" size="small" scroll={{ x: 535 }} dataSource={csv?.rows ?? []} pagination={false} columns={[
          { title: 'Dòng', width: 64, dataIndex: 'line', align: 'center' }, { title: 'Mã câu', width: 116, dataIndex: 'questionId' }, { title: 'Điểm', width: 92, align: 'right', className: 'velica-table-number', dataIndex: 'points' },
          { title: 'Kiểm tra', dataIndex: 'error', render: (value?: string) => <TableValidationCell errors={value ? [value] : []} /> },
        ]} />
        {error && <Alert type="error" message={error} />}
      </Modal>
    </Space>
    </div>
  </>;
};
