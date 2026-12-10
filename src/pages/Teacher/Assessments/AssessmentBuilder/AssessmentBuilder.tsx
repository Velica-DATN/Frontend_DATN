import { LoadingState } from '../../../../components/velica/LoadingState';
import { TableValidationCell } from '../../../../components/velica/TableValidationCell';
import { RecordTable } from '../../../../components/velica/RecordTable';
import { useEffect, useRef, useState } from 'react';
import { Alert, Button, Card, Checkbox, Descriptions, Form, Input, InputNumber, Modal, Segmented, Select, Space, Steps, Tag, Typography, message } from 'antd';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { assessmentService, classService, questionService, userService } from '../../../../api/services';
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
  | 'examPin' | 'shuffleQuestions' | 'shuffleAnswers' | 'allowBackNavigation' | 'enableProctoring' | 'allowReview' | 'showCorrectAnswers'>
  & { opens?: string; closes?: string };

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
const formatSchedule = (value?: string) => value && Number.isFinite(Date.parse(value))
  ? new Date(value).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' }) : 'Chưa đặt';

export const AssessmentBuilder = () => {
  const { id } = useParams();
  const location = useLocation();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const initialClass = params.get('classId') ?? undefined;
  const [form] = Form.useForm<Fields>();
  const [step, setStep] = useState(() => params.get('step') === 'review' ? 2 : params.get('step') === 'questions' ? 1 : 0);
  const [classes, setClasses] = useState<Awaited<ReturnType<typeof classService.getAll>>>([]);
  const [loadedScope, setLoadedScope] = useState<Awaited<ReturnType<typeof questionService.getExamScope>>>();
  const [scopeError, setScopeError] = useState('');
  const [scopeRetry, setScopeRetry] = useState(0);
  const [rubrics, setRubrics] = useState<Awaited<ReturnType<typeof questionService.getRubrics>>>([]);
  const [suggestion, setSuggestion] = useState<Awaited<ReturnType<typeof questionService.getBlueprintSuggestion>>>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [points, setPoints] = useState<Record<string, number>>({});
  const [initializing, setInitializing] = useState(true);
  const [locked, setLocked] = useState(false);
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const [error, setError] = useState('');
  const [loadError, setLoadError] = useState('');
  const [picker, setPicker] = useState(false);
  const [generator, setGenerator] = useState(false);
  const [preview, setPreview] = useState(false);
  const [previewIndex, setPreviewIndex] = useState(0);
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
        (!room.isDeleted && room.teacherId === userService.getCurrentUser().id));
      setClasses(ownRooms);
      setRubrics(scales);
      setQuestions(items);
      setPoints(Object.fromEntries(items.map((item) => [item.id, exam?.questionPoints?.[item.id] ?? item.points ?? 0])));
      setLocked(Boolean(exam && exam.status !== ASSESSMENT_STATUS.DRAFT));
      form.setFieldsValue(exam ? { ...exam, opens: localDateTime(exam.startTime), closes: localDateTime(exam.endTime) } : {
        classId: ownRooms.some((room) => room.id === initialClass) ? initialClass : ownRooms.length === 1 ? ownRooms[0].id : undefined,
        type: ASSESSMENT_TYPE.QUIZ, maxScore: 10, timeLimitMinutes: 30, allowBackNavigation: true, allowReview: true,
        examPin: '', shuffleQuestions: false, shuffleAnswers: false, enableProctoring: true, showCorrectAnswers: false,
      });
    }).catch((cause) => { if (active) setLoadError(cause instanceof Error ? cause.message : 'Không thể tải trình soạn đề.'); })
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
        .catch((cause) => { if (active) setScopeError(cause instanceof Error ? cause.message : 'Không thể tải đề cương của lớp.'); });
      void questionService.getBlueprintSuggestion(classId).then((result) => { if (active) setSuggestion(result); }).catch(() => {});
    }
    return () => { active = false; };
  }, [classId, scopeRetry]);

  async function persist() {
    const values = form.getFieldsValue(true);
    if (!values.classId || !values.title?.trim()) throw new Error('Cần chọn lớp và nhập tên đề trước khi lưu nháp.');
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
      allowReview: values.allowReview ?? true, showCorrectAnswers: Boolean(values.showCorrectAnswers),
      examPin: values.examPin?.trim() || undefined,
      reviewTiming: 'AFTER_DEADLINE', createdBy: userService.getCurrentUser().id,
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
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Thao tác chưa hoàn tất.'); }
    finally { setBusy(false); pending.current = false; }
  };

  const save = (goToBank = false) => act(async () => {
    const saved = await persist();
    message.success('Đã lưu đề nháp.');
    navigate(goToBank ? `${ROUTE_PATHS.TEACHER.QUESTION_BANK}?returnDraft=${encodeURIComponent(saved.id)}&classId=${encodeURIComponent(saved.classId)}` :
      ROUTE_PATHS.TEACHER.ASSESSMENT_BUILDER_EDIT.replace(':id', saved.id), { replace: !goToBank });
  });

  const blockers = [
    form.getFieldValue('examPin') && !/^\d{6}$/.test(form.getFieldValue('examPin').trim()) ? 'Mã PIN phải có đúng 6 chữ số.' : '',
    ...(!classId ? ['Chưa chọn lớp học phần.'] : []),
    ...(!questions.length ? ['Chưa có câu hỏi.'] : []),
    ...(questions.some((question) => !(points[question.id] > 0)) ? ['Có câu chưa được gán điểm dương.'] : []),
    ...(Math.abs(total - maxScore) > 0.0001 ? [`Tổng điểm câu hỏi cần bằng ${maxScore}.`] : []),
    ...(questions.some((question) => question.type === QUESTION_TYPE.ESSAY && !(question.gradingConfig?.rubricId ?? question.rubricId))
      ? ['Có câu tự luận chưa chọn rubric.'] : []),
  ];

  const publish = () => act(async () => {
    const fields = form.getFieldsValue(true);
    if (!toIso(fields.opens) || !toIso(fields.closes) || Date.parse(fields.opens!) >= Date.parse(fields.closes!)) {
      setStep(0);
      throw new Error('Giờ đóng đề cần sau giờ mở đề.');
    }
    const saved = await persist();
    await assessmentService.publish(saved.id, saved.revision);
    message.success('Đã xuất bản đề thi.');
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
  const previewQuestion = questions[previewIndex];
  const previewPage = preview && <section className="velica-workspace">
      <DetailHeading title="Xem thử bài thi"
        parent={{ to: location.pathname + location.search, label: 'Trình soạn đề' }}
        onParentClick={() => setPreview(false)} />
      <Card size="small">
        <div className="velica-preview-toolbar">
          <Select value={previewIndex} aria-label="Chọn câu để xem" onChange={setPreviewIndex}
            options={questions.map((_, index) => ({ label: 'Câu ' + (index + 1), value: index }))} />
          <Button disabled={previewIndex === 0} onClick={() => setPreviewIndex((index) => index - 1)}>Câu trước</Button>
          <Button disabled={previewIndex >= questions.length - 1} onClick={() => setPreviewIndex((index) => index + 1)}>Câu sau</Button>
        </div>
        {previewQuestion ? <>
          <Typography.Title level={4}>Câu {previewIndex + 1} / {questions.length} · {points[previewQuestion.id] ?? 0} điểm</Typography.Title>
          <QuestionView question={previewQuestion} />
        </> : <Alert type="info" message="Đề chưa có câu hỏi." />}
      </Card>
    </section>;

  return <>
    {previewPage}
    <div hidden={preview}>
    <Space direction="vertical" size="large" className="w-100">
      <DetailHeading title={locked ? 'Chi tiết đề thi' : id ? 'Sửa đề nháp' : 'Tạo đề thi'}
        parent={builderParent} />
      {initializing && <LoadingState label="Đang tải trình soạn đề" />}
      {loadError && <Alert type="error" message={loadError} />}
      {error && <Alert type="error" message={error} />}
      {!initializing && !loadError && (locked
        ? <Segmented<number> aria-label="Nội dung chi tiết đề" value={step} onChange={setStep}
          options={[{ label: 'Tóm tắt', value: 2 }, { label: 'Câu hỏi', value: 1 }, { label: 'Cấu hình', value: 0 }]} />
        : <Steps size="small" current={step} onChange={setStep}
          items={[{ title: 'Thông tin và lịch' }, { title: 'Cấu trúc đề' }, { title: 'Rà soát' }]} />)}
      <Form form={form} layout="vertical" disabled={locked || busy || Boolean(loadError)} hidden={initializing || Boolean(loadError)}>
        <Card hidden={step !== 0}>
          <div className="row">
            <div className="col-md-6"><Form.Item name="title" label="Tên đề" rules={[{ required: true, whitespace: true }]}><Input /></Form.Item></div>
            <div className="col-md-6"><Form.Item name="classId" label="Lớp học phần" rules={[{ required: true }]}
              extra={questions.length ? 'Gỡ câu đã chọn trước khi đổi lớp.' : undefined}>
              <Select disabled={Boolean(questions.length)} options={classes.map((item) => ({ value: item.id, label: `${item.code} · ${item.name}` }))} />
            </Form.Item></div>
            <div className="col-md-4"><Form.Item name="type" label="Loại bài đánh giá"><Select options={[
              { value: ASSESSMENT_TYPE.QUIZ, label: 'Bài kiểm tra' }, { value: ASSESSMENT_TYPE.MIDTERM, label: 'Giữa kỳ' },
              { value: ASSESSMENT_TYPE.FINAL, label: 'Cuối kỳ' }, { value: ASSESSMENT_TYPE.ASSIGNMENT, label: 'Bài tập' },
              { value: ASSESSMENT_TYPE.HOMEWORK, label: 'Bài tập về nhà' },
            ]} /></Form.Item></div>
            <div className="col-md-4"><Form.Item name="maxScore" label="Thang điểm"><Select options={[{ value: 10 }, { value: 100 }]} /></Form.Item></div>
            <div className="col-md-4"><Form.Item name="timeLimitMinutes" label="Thời lượng (phút)"><InputNumber min={5} max={180} className="w-100" precision={0} /></Form.Item></div>
            <div className="col-md-6"><Form.Item name="opens" label="Mở đề"><Input type="datetime-local" /></Form.Item></div>
            <div className="col-md-6"><Form.Item name="closes" label="Đóng đề"><Input type="datetime-local" /></Form.Item></div>
            <div className="col-md-6"><Form.Item name="examPin" label="Mã PIN vào thi (tùy chọn)"
              extra="Để trống nếu ca thi không dùng PIN.">
              <Input.Password maxLength={6} inputMode="numeric" autoComplete="off" />
            </Form.Item></div>
          </div>
          <Form.Item name="instructions" label="Hướng dẫn cho sinh viên"><Input.TextArea rows={3} /></Form.Item>
          <Form.Item name="description" label="Mô tả"><Input.TextArea rows={2} /></Form.Item>
          <details><summary>Cài đặt phòng thi và hiển thị kết quả</summary><Space wrap className="mt-2">
            {([
              ['shuffleQuestions', 'Đảo thứ tự câu'], ['shuffleAnswers', 'Đảo phương án'],
              ['allowBackNavigation', 'Cho phép quay lại'], ['enableProctoring', 'Ghi nhận quan sát'],
              ['allowReview', 'Cho xem bài đã chấm'], ['showCorrectAnswers', 'Công bố đáp án sau ca thi'],
            ] as const).map(([field, label]) => <Form.Item key={field} name={field} valuePropName="checked" className="mb-2"><Checkbox>{label}</Checkbox></Form.Item>)}
          </Space></details>
        </Card>
      </Form>
      {step === 1 && !initializing && !loadError && <Card title={`${questions.length} câu · ${total.toFixed(2)} / ${maxScore} điểm`}>
        <div className="mb-3">
          {!classId ? <Alert type="info" message="Chọn lớp để lấy đề cương và ngân hàng câu hỏi."
            action={<Button size="small" onClick={() => setStep(0)}>Chọn lớp</Button>} /> :
            scopeError ? <Alert type="error" message={scopeError} action={<Button size="small" onClick={() => setScopeRetry((value) => value + 1)}>Tải lại</Button>} /> :
              !scope ? <LoadingState label="Đang tải phạm vi đề cương" variant="inline" /> :
                !syllabus ? <Alert type="warning" message={`Lớp ${scope.classroom.code} chưa được gán đề cương.`}
                  action={<Button size="small" onClick={() => setStep(0)}>Thông tin lớp</Button>} /> :
                  <Alert type={bank.length ? 'info' : 'warning'}
                    message={`${syllabus.code} · ${syllabus.name} (phiên bản ${syllabus.revision ?? 1})`}
                    description={`${scope.classroom.code} · ${scope.lessons.length} bài học · ${bank.length} câu khả dụng${bank.length ? '' : '. Hãy bổ sung câu hỏi gắn với bài học thuộc đề cương này.'}`} />}
        </div>
        {!locked && <Space wrap className="mb-3">
          <ActionMenu label="Thêm câu" items={[
            { key: 'bank', label: 'Chọn từ ngân hàng', disabled: !canChoose, onClick: () => showPicker() },
            { key: 'generate', label: 'Sinh theo ma trận', disabled: !canChoose, onClick: () => setGenerator(true) },
            { key: 'csv', label: 'Nhập mã câu từ CSV', disabled: !canChoose, onClick: () => csvInput.current?.click() },
            { key: 'open-bank', label: 'Lưu nháp và mở ngân hàng', disabled: !syllabus || busy, onClick: () => void save(true) },
          ]} />
          <input ref={csvInput} type="file" accept=".csv,text/csv" aria-label="Nhập mã câu từ CSV" hidden onChange={(event) => {
            const file = event.target.files?.[0]; event.target.value = ''; if (file) void readCsv(file);
          }} />
          {questions.length > 1 && <Button disabled={busy} onClick={() => {
            const allocation = allocateQuestionPoints(questions.map((item) => item.id), maxScore);
            if (allocation) setPoints(allocation);
          }}>Chia đều điểm</Button>}
        </Space>}
        <RecordTable<Question> embedded keepHorizontal rowKey="id" dataSource={questions} pagination={false} scroll={{ x: 720 }}
          locale={{ emptyText: 'Chưa chọn câu hỏi cho đề.' }} columns={[
            { title: 'Câu', render: (_, item) => <MathRenderer content={item.content} /> },
            { title: 'Phân loại', width: 116, render: (_, item) => <Space wrap><Tag>{typeNames[item.type]}</Tag>{getClo(item) && <Tag>{getClo(item)}</Tag>}</Space> },
            { title: 'Điểm', align: 'right', className: 'velica-table-number', width: 92, render: (_, item) => locked ? points[item.id] : (
              <InputNumber aria-label={`Điểm câu ${item.id}`} min={0} max={maxScore} precision={2} value={points[item.id] ?? 0}
                onChange={(value) => setPoints((current) => ({ ...current, [item.id]: value ?? 0 }))} />
            ) },
            { title: 'Rubric', width: 160, render: (_, item) => item.type === QUESTION_TYPE.ESSAY &&
              <Select aria-label={`Rubric câu ${item.id}`} placeholder="Chọn rubric" disabled={locked}
                value={item.gradingConfig?.rubricId ?? item.rubricId} style={{ width: '100%' }}
                options={rubrics.map((rubric) => ({ value: rubric.id, label: rubric.title }))}
                onChange={(rubricId) => setQuestions((current) => current.map((question) => question.id === item.id
                  ? { ...question, rubricId, gradingConfig: { evaluationType: 'RUBRIC', rubricId } } : question))} /> },
            ...(!locked ? [{
              title: 'Thao tác', width: 92, render: (_: unknown, item: Question, index: number) =>
                <ActionMenu compact label={'Thao tác câu ' + (index + 1)} items={[
                  { key: 'up', label: 'Đưa lên', disabled: index === 0, onClick: () => move(index, -1) },
                  { key: 'down', label: 'Đưa xuống', disabled: index === questions.length - 1, onClick: () => move(index, 1) },
                  { key: 'swap', label: 'Đổi câu hỏi', disabled: !canChoose, onClick: () => showPicker(item) },
                  { key: 'remove', label: 'Gỡ khỏi đề', danger: true,
                    onClick: () => setQuestions((current) => current.filter((question) => question.id !== item.id)) },
                ]} />,
            }] : []),
          ]} />
      </Card>}
      {step === 2 && !initializing && !loadError && <Card>
        <Descriptions column={1} items={[
          { key: 'class', label: 'Lớp', children: classroom?.name ?? 'Chưa chọn lớp' },
          { key: 'syllabus', label: 'Đề cương', children: syllabus ? `${syllabus.code} · ${syllabus.name} (v${syllabus.revision ?? 1})` : '—' },
          { key: 'exam', label: 'Tên đề', children: form.getFieldValue('title') || 'Chưa đặt tên' },
          { key: 'points', label: 'Số câu và điểm', children: `${questions.length} câu · ${total.toFixed(2)} / ${maxScore}` },
          { key: 'schedule', label: 'Lịch thi', children: `${formatSchedule(form.getFieldValue('opens'))} – ${formatSchedule(form.getFieldValue('closes'))}` },
        ]} />
        {!locked && blockers.length > 0 && <Alert type="warning" message="Cần kiểm tra trước khi xuất bản"
          description={<ul className="mb-0">{blockers.map((item) => <li key={item}>{item}</li>)}</ul>} />}
        <Button className="mt-3" disabled={!questions.length} onClick={() => { setPreviewIndex(0); setPreview(true); }}>Xem thử bài thi</Button>
      </Card>}
      {!initializing && !loadError && !locked && <Space wrap>
        {step > 0 && <Button onClick={() => setStep(step - 1)}>Bước trước</Button>}
        {!locked && <Button loading={busy} onClick={() => void save()}>Lưu nháp</Button>}
        {step < 2 && <Button type="primary" onClick={() => setStep(step + 1)}>Tiếp tục</Button>}
        {step === 2 && !locked && <Button type="primary" loading={busy} disabled={blockers.length > 0} onClick={() => Modal.confirm({
          icon: null,
          title: 'Xuất bản đề thi?', content: 'Nội dung đề, lịch và rubric sẽ được chốt cho ca thi.', okText: 'Xuất bản', cancelText: 'Quay lại', onOk: publish,
        })}>Xuất bản</Button>}
      </Space>}
      <Modal title={swap ? 'Đổi câu cùng tiêu chí' : 'Chọn câu hỏi từ ngân hàng'} open={picker} width={850}
        onCancel={() => setPicker(false)} onOk={applySelection} okText={swap ? 'Đổi câu' : `Thêm ${selected.length} câu`}
        cancelText="Hủy" okButtonProps={{ disabled: !selected.length }}>
        <Space wrap className="mb-3">
          <Input.Search aria-label="Tìm câu hỏi" placeholder="Tìm mã hoặc nội dung" value={query} onChange={(event) => setQuery(event.target.value)} />
          <Select aria-label="Bài học" placeholder="Bài học" allowClear disabled={Boolean(swap)} options={lessonOptions} value={lessonFilter} onChange={setLessonFilter} style={{ width: 170 }} />
          <Select aria-label="CLO" placeholder="CLO" allowClear disabled={Boolean(swap)} options={cloOptions} value={cloFilter} onChange={setCloFilter} style={{ width: 120 }} />
          <Select aria-label="Bloom" placeholder="Bloom" allowClear disabled={Boolean(swap)} options={levels.map((level) => ({ value: level.levelKey, label: level.name }))}
            value={levelFilter} onChange={setLevelFilter} style={{ width: 130 }} />
          <Select aria-label="Loại câu" placeholder="Loại câu" allowClear disabled={Boolean(swap)} options={Object.entries(typeNames).map(([value, label]) => ({ value, label }))}
            value={typeFilter} onChange={setTypeFilter} style={{ width: 130 }} />
        </Space>
        <RecordTable<Question> embedded rowKey="id" dataSource={filtered} scroll={{ x: 565 }} pagination={{ defaultPageSize: 7 }}
          rowSelection={{ type: swap ? 'radio' : 'checkbox', preserveSelectedRowKeys: true, selectedRowKeys: selected, onChange: (keys) => setSelected(keys.map(String)) }}
          locale={{ emptyText: 'Không tìm thấy câu phù hợp trong phạm vi lớp.' }} columns={[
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
      <Modal title="Xem trước CSV" open={Boolean(csv)} onCancel={() => setCsv(undefined)} onOk={() => void confirmCsv()}
        confirmLoading={busy} okText="Thêm vào đề" cancelText="Hủy"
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
