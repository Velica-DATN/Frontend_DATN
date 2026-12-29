import { SystemTooltip } from "../../../components/velica/SystemTooltip";
import { useI18n, useLocalizedError } from "../../../i18n/I18n";
import { LoadingState } from '../../../components/velica/LoadingState';
import { useListViewState } from '../../../router/useListViewState';
import { DetailHeading } from '../../../components/velica/DetailHeading';
import { RecordTable } from '../../../components/velica/RecordTable';
import { MathRenderer } from '../../../components/velica/MathRenderer/MathRenderer';
import { useEffect, useMemo, useState } from 'react';
import { Alert, Button, Card, Checkbox, Col, Collapse, Descriptions, Form, Grid, Input, Modal, Radio, Row, Segmented, Select, Space, Tag, Typography, message } from 'antd';
import { ArrowLeft, Trash2 } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { classService, questionService } from '../../../api/services';
import { QUESTION_TYPE, QuestionType } from '../../../constants/assessmentConstants';
import { CsvImport } from '../../../components/velica/CsvImport';
import { ActionMenu } from '../../../components/velica/ActionMenu';
import { downloadCsv } from '../../../components/velica/downloadCsv';
import { ImageFileField, useImageFilePreview } from '../../../components/velica/ImageFileField';
import { optionLetter, QUESTION_TYPE_LABELS as labels, QuestionView } from '../../../components/velica/QuestionView/QuestionView';
import { MathFormulaToolbar } from '../../../components/velica/MathRenderer/MathFormulaToolbar';
import { Lesson, Question, QuestionLevel, Rubric, Syllabus } from '../../../interfaces/velica.interfaces';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';
import { validateQuestion } from '../../../domain/assessmentRules';
import './questionBank.css';

const typeOptions = Object.entries(labels).map(([value, label]) => ({ value, label }));
const makeOption = (text = '', isCorrect = false) => ({ id: crypto.randomUUID(), text, isCorrect });
type QuestionFields = Pick<Question, 'content' | 'type' | 'difficulty' | 'lessonId' | 'cloId' | 'rubricId' | 'options' | 'explanation' | 'fillBlankMatch' | 'imageAlt'>;

function initialOptions(type: QuestionType) {
  if (type === QUESTION_TYPE.ESSAY) return [];
  if (type === QUESTION_TYPE.FILL_BLANK) return [makeOption('', true)];
  if (type === QUESTION_TYPE.TRUE_FALSE) return [makeOption('Đúng'), makeOption('Sai')];
  return Array.from({ length: 4 }, () => makeOption());
}

export const QuestionList = () => {
  const { t: translateUI, tError } = useI18n();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const returnDraft = params.get('returnDraft');
  const classId = params.get('classId');
  const linkedLessonId = params.get('lessonId');
  const detailId = params.get('questionId');
  const wide = Grid.useBreakpoint().lg;
  const [questions, setQuestions] = useState<Question[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [syllabi, setSyllabi] = useState<Syllabus[]>([]);
  const [levels, setLevels] = useState<QuestionLevel[]>([]);
  const [rubrics, setRubrics] = useState<Rubric[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useLocalizedError();
  const [query, setQuery] = useListViewState('query', params.get('q') ?? '');
  const [typeFilter, setTypeFilter] = useListViewState<string | undefined>('typeFilter', undefined);
  const [levelFilter, setLevelFilter] = useListViewState<string | undefined>('levelFilter', undefined);
  const [syllabusFilter, setSyllabusFilter] = useListViewState<string | undefined>('syllabusFilter', undefined);
  const [classScope, setClassScope] = useState<Awaited<ReturnType<typeof questionService.getExamScope>>>();
  const [cloFilter, setCloFilter] = useListViewState<string | undefined>('cloFilter', undefined);
  const [editor, setEditor] = useState<Question | 'new'>();
  const [imageFile, setImageFile] = useState<File | null>();
  const [editorPane, setEditorPane] = useState<'edit' | 'preview'>('edit');
  const [showPreviewAnswers, setShowPreviewAnswers] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [importSyllabusId, setImportSyllabusId] = useState<string | undefined>();
  const [importLessonId, setImportLessonId] = useState<string | undefined>();
  const [importCloId, setImportCloId] = useState<string | undefined>();
  const [error, setError] = useLocalizedError();
  const [form] = Form.useForm<QuestionFields>();
  const type = Form.useWatch('type', form) ?? QUESTION_TYPE.MCQ;
  const lessonId = Form.useWatch('lessonId', form);
  const content = Form.useWatch('content', form);
  const imageAlt = Form.useWatch('imageAlt', form);
  const rubricId = Form.useWatch('rubricId', form);
  const explanation = Form.useWatch('explanation', form);
  const fillBlankMatch = Form.useWatch('fillBlankMatch', form);
  const options = Form.useWatch('options', form) ?? [];
  const chosenImage = useImageFilePreview(imageFile);
  const existingImage = editor && editor !== 'new' ? editor.imageUrl : undefined;
  const preview = classScope?.questions.find((question) => question.id === detailId)
    ?? questions.find((question) => question.id === detailId);
  const questionLocation = (id?: string) => {
    const next = new URLSearchParams(params);
    if (id) next.set('questionId', id);
    else next.delete('questionId');
    return ROUTE_PATHS.TEACHER.QUESTION_BANK + (next.size ? '?' + next.toString() : '');
  };
  const bankParent = { to: questionLocation(), label: 'Ngân hàng câu hỏi' };
  const returnTo = returnDraft
    ? { to: ROUTE_PATHS.TEACHER.ASSESSMENT_BUILDER_EDIT.replace(':id', encodeURIComponent(returnDraft)) + '?step=questions', label: 'Về đề nháp' }
    : linkedLessonId && lessons.some((lesson) => lesson.id === linkedLessonId)
      ? { to: ROUTE_PATHS.TEACHER.LESSONS_DETAIL.replace(':id', encodeURIComponent(linkedLessonId)), label: 'Về bài giảng' }
      : undefined;
  const rubricName = (id?: string) => rubrics.find((item) => item.id === id)?.title;
  const setDetail = (id?: string) => setParams((current) => {
    const next = new URLSearchParams(current);
    if (id) next.set('questionId', id);
    else next.delete('questionId');
    return next;
  }, { replace: true });
  const syllabus = syllabi.find((item) => item.id === lessons.find((item) => item.id === lessonId)?.syllabusId);
  const localizedTypeOptions = typeOptions.map((option) => ({ ...option, label: translateUI(option.label) }));
  const levelOptions = levels.map((level) => ({ value: level.levelKey, label: translateUI(level.name) }));
  const editorSyllabusId = classScope?.syllabus?.id ?? syllabusFilter;
  const displayClo = (question: Question) => classScope?.placements[question.id]?.clo ??
    syllabi.find((entry) => entry.id === lessons.find((lesson) => lesson.id === question.lessonId)?.syllabusId)
      ?.learningObjectives.find((clo) => clo.id === question.cloId)?.code ?? question.cloId;

  const load = async () => {
    setLoading(true);
    setLoadError('');
    try {
      const [bank, material, curricula, cognitiveLevels, scoringRubrics, scope] = await Promise.all([
        questionService.getAll(), classService.getLessons(), classService.getSyllabi(), questionService.getLevels(), questionService.getRubrics(),
        classId ? questionService.getExamScope(classId) : undefined,
      ]);
      setQuestions(bank);
      setLessons(material);
      setSyllabi(curricula);
      setClassScope(scope);
      if (scope) setSyllabusFilter((current) => current ?? scope.syllabus?.id);
      setLevels(cognitiveLevels);
      setRubrics(scoringRubrics);
    } catch (cause) {
      setLoadError(cause, "Không thể tải ngân hàng câu hỏi.");
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { void load(); }, [classId]);
  const routeQuery = params.get('q');
  useEffect(() => { if (routeQuery !== null) setQuery(routeQuery); }, [routeQuery]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const activeScope = classScope?.syllabus?.id === syllabusFilter ? classScope : undefined;
    return (activeScope?.questions ?? questions).filter((question) =>
      (!needle || [question.id, question.content].some((value) => value.toLowerCase().includes(needle))) &&
      (!linkedLessonId || question.lessonId === linkedLessonId) &&
      (!typeFilter || question.type === typeFilter) && (!levelFilter || question.difficulty === levelFilter) &&
      (!cloFilter || (activeScope?.placements[question.id]?.clo ??
        syllabi.find((entry) => entry.id === lessons.find((lesson) => lesson.id === question.lessonId)?.syllabusId)
          ?.learningObjectives.find((clo) => clo.id === question.cloId)?.code ?? question.cloId) === cloFilter) &&
      (activeScope || !syllabusFilter || lessons.find((item) => item.id === question.lessonId)?.syllabusId === syllabusFilter));
  }, [questions, query, typeFilter, levelFilter, cloFilter, syllabusFilter, lessons, syllabi, classScope, linkedLessonId]);

  const openEditor = (question: Question | 'new') => {
    setDirty(false);
    setError('');
    setImageFile(undefined);
    setEditorPane('edit');
    setShowPreviewAnswers(false);
    setEditor(question);
    form.resetFields();
    form.setFieldsValue(question === 'new'
      ? {
        type: QUESTION_TYPE.MCQ, difficulty: levels[0]?.levelKey,
        lessonId: linkedLessonId ?? (lessons.filter((lesson) => lesson.syllabusId === editorSyllabusId).length === 1
          ? lessons.find((lesson) => lesson.syllabusId === editorSyllabusId)?.id : undefined),
        options: initialOptions(QUESTION_TYPE.MCQ)
      }
      : { ...question, cloId: displayClo(question), rubricId: question.gradingConfig?.rubricId ?? question.rubricId, options: question.options ?? [] });
  };

  const closeEditor = (to?: string) => {
    if (saving) return;
    const close = () => {
      if (detailId && to === bankParent.to) setDetail();
      setEditor(undefined);
      setImageFile(undefined);
      setDirty(false);
    };
    if (!dirty && imageFile === undefined) { close(); return; }
    Modal.confirm({ icon: null, title: translateUI("Hủy thay đổi câu hỏi?"), okText: translateUI("Hủy thay đổi"), cancelText: translateUI("Tiếp tục sửa"), onOk: close });
  };

  const save = async () => {
    if (editorPane === 'preview' && !wide) setEditorPane('edit');
    const fields = await form.validateFields().catch(() => null);
    if (!fields || !editor) { setEditorPane('edit'); return; }
    setSaving(true);
    setError('');
    try {
      const item = {
        ...fields, content: fields.content.trim(),
        imageAlt: imageFile === null ? undefined : fields.imageAlt?.trim() || undefined,
        options: fields.type === QUESTION_TYPE.FILL_BLANK ? fields.options?.map((option) => ({ ...option, isCorrect: true })) : fields.options,
        rubricId: fields.type === QUESTION_TYPE.ESSAY ? fields.rubricId : undefined,
        fillBlankMatch: fields.type === QUESTION_TYPE.FILL_BLANK ? fields.fillBlankMatch ?? 'IGNORE_CASE' as const : undefined,
        gradingConfig: undefined,
      };
      validateQuestion(item);
      if (editor === 'new') await questionService.create(item, imageFile);
      else await questionService.update(editor.id, item, imageFile);
      setEditor(undefined);
      setImageFile(undefined);
      message.success(translateUI("Đã lưu câu hỏi."));
      await load();
    } catch (cause) {
      setError(cause, "Không thể lưu câu hỏi.");
      setEditorPane('edit');
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: string) => {
    try {
      await questionService.delete(id);
      if (detailId === id) setDetail();
      message.success(translateUI("Đã xóa câu hỏi."));
      await load();
    }
    catch (cause) { message.error(tError(cause, "Không thể xóa câu hỏi.")); }
  };

  const currentCloOptions = [...new Set(syllabi.filter((item) => !syllabusFilter || item.id === syllabusFilter)
    .flatMap((item) => item.learningObjectives.map((clo) => clo.code)))].map((code) => ({ label: code, value: code }));
  const typeOptionsCompatible = type === QUESTION_TYPE.MCQ || type === QUESTION_TYPE.MULTI_CHOICE;
  const updateOptionsType = (next: QuestionType) => {
    const compatible = typeOptionsCompatible && (next === QUESTION_TYPE.MCQ || next === QUESTION_TYPE.MULTI_CHOICE);
    const firstCorrect = options.findIndex((option) => option.isCorrect);
    form.setFieldValue('options', compatible && options.length
      ? options.map((option, index) => ({ ...option, isCorrect: next === QUESTION_TYPE.MCQ ? firstCorrect === index : option.isCorrect }))
      : initialOptions(next));
  };
  const selectAnswer = (index: number) => {
    setDirty(true);
    form.setFieldValue('options', options.map((option, current) => ({
      ...option, isCorrect: type === QUESTION_TYPE.MULTI_CHOICE
        ? current === index ? !option.isCorrect : option.isCorrect
        : current === index,
    })));
  };

  const enrichImportRows = (rows: string[][]) => {
    if (!importLessonId && !importCloId) return rows;
    return rows.map((row) => [
      row[0] ?? '',
      row[1] ?? '',
      row[2] ?? '',
      row[3] ?? '',
      row[4] ?? '',
      row[5]?.trim() || importLessonId || '',
      row[6]?.trim() || importCloId || '',
    ]);
  };

  const importLessons = lessons.filter((item) => !importSyllabusId || item.syllabusId === importSyllabusId);
  const importCloOptions = [...new Set(
    syllabi
      .filter((item) => !importSyllabusId || item.id === importSyllabusId)
      .flatMap((item) => item.learningObjectives.map((clo) => clo.code))
  )].map((code) => ({ label: code, value: code }));

  return <div className="animate-fade-in question-bank">
    <div hidden={Boolean(editor || detailId)}>
      <DetailHeading title={translateUI("Ngân hàng câu hỏi")} returnTo={returnTo} actions={<Space wrap>
        <CsvImport title={translateUI("Nhập câu hỏi từ tệp")} header={classId
          ? ['content', 'optionA', 'optionB', 'answer', 'difficulty', 'lessonId', 'cloId']
          : ['content', 'optionA', 'optionB', 'answer', 'difficulty']}
          extendedHeader={classId ? undefined : ['content', 'optionA', 'optionB', 'answer', 'difficulty', 'lessonId', 'cloId']}
          extraControls={!classId ? (
            <Space wrap>
              <Select
                allowClear
                placeholder={translateUI("Chọn đề cương (tùy chọn)")}
                style={{ minWidth: 190 }}
                value={importSyllabusId}
                options={syllabi.map((s) => ({ value: s.id, label: `${s.code} · ${s.name}` }))}
                onChange={(val) => {
                  setImportSyllabusId(val);
                  setImportLessonId(undefined);
                  setImportCloId(undefined);
                }}
              />
              <Select
                allowClear
                placeholder={translateUI("Chọn bài giảng (tùy chọn)")}
                style={{ minWidth: 190 }}
                value={importLessonId}
                options={importLessons.map((l) => ({ value: l.id, label: l.title }))}
                onChange={setImportLessonId}
              />
              <Select
                allowClear
                placeholder={translateUI("Chọn CLO (tùy chọn)")}
                style={{ minWidth: 130 }}
                value={importCloId}
                options={importCloOptions}
                onChange={setImportCloId}
              />
            </Space>
          ) : undefined}
          preview={(rows) => questionService.previewImport(enrichImportRows(rows), classId ?? undefined)}
          confirm={(rows) => questionService.confirmImport(enrichImportRows(rows), classId ?? undefined)} onComplete={() => void load()}
          renderTrigger={(show) => <ActionMenu label={translateUI('Tệp CSV')} items={[
            { key: 'import', label: translateUI("Nhập câu hỏi"), onClick: show },
            {
              key: 'export', label: translateUI("Xuất danh sách đang lọc"), disabled: !visible.length, onClick: () => downloadCsv('ngan-hang-cau-hoi.csv', [
                [translateUI('Mã'), translateUI('Nội dung'), translateUI('Loại'), 'Bloom', 'CLO'], ...visible.map((item) => [item.id, item.content, translateUI(labels[item.type]), item.difficulty, displayClo(item)]),
              ])
            },
          ]} />} />
        <Button type="primary" className="velica-btn-primary" disabled={loading || Boolean(loadError)}
          onClick={() => openEditor('new')}>{translateUI("Tạo câu hỏi")}</Button>
      </Space>} />
      {loadError && <Alert className="mb-3" type="error" message={loadError} action={<Button onClick={() => void load()}>{translateUI("Thử lại")}</Button>} />}
      {classScope?.syllabus && <Collapse className="mb-3" size="small" items={[{
        key: 'scope',
        label: [classScope.classroom.code, classScope.syllabus.name, 'v' + (classScope.syllabus.revision ?? 1)].join(' · '),
        children: classScope.lessons.length ? <Space direction="vertical">
          <Typography.Text type="secondary">{translateUI("Mã bài học dùng khi nhập CSV")}</Typography.Text>
          {classScope.lessons.map((lesson) => <Typography.Text key={lesson.id}>{lesson.title} · <Typography.Text code copyable>{lesson.id}</Typography.Text></Typography.Text>)}
        </Space> : <Typography.Text>{translateUI("Đề cương này chưa có bài học.")}</Typography.Text>,
      }]} />}
      {linkedLessonId && <Space wrap className="mb-3">
        <Tag>{lessons.find((lesson) => lesson.id === linkedLessonId)?.title ?? translateUI('Bài giảng đã chọn')}</Tag>
        <Button type="link" onClick={() => setParams((current) => {
          const next = new URLSearchParams(current); next.delete('lessonId'); return next;
        }, { replace: true })}>{translateUI("Bỏ lọc bài giảng")}</Button>
      </Space>}
      <div className="velica-filter-toolbar question-bank-filters">
        <div className="velica-filter-search">
          <Input.Search aria-label={translateUI("Tìm câu hỏi")} placeholder={translateUI("Tìm nội dung hoặc mã câu hỏi")} value={query} allowClear onChange={(event) => setQuery(event.target.value)} />
        </div>
        <Space wrap>
          <Select aria-label={translateUI("Loại câu")} placeholder={translateUI("Loại câu")} allowClear value={typeFilter} style={{ minWidth: 136 }} options={localizedTypeOptions} onChange={setTypeFilter} />
          <Select aria-label={translateUI("Mức Bloom")} placeholder={translateUI("Mức Bloom")} allowClear value={levelFilter} style={{ minWidth: 130 }} options={levelOptions} onChange={setLevelFilter} />
          <Select aria-label={translateUI("Đề cương")} placeholder={translateUI("Đề cương")} allowClear value={syllabusFilter} style={{ minWidth: 160, maxWidth: 260 }}
            options={syllabi.map((item) => ({ value: item.id, label: item.code + ' · ' + item.name }))}
            onChange={(value) => { setSyllabusFilter(value); setCloFilter(undefined); }} />
          <Select aria-label="CLO" placeholder="CLO" allowClear value={cloFilter} style={{ minWidth: 96 }} options={currentCloOptions} onChange={setCloFilter} />
        </Space>
      </div>
      <RecordTable<Question> key={[query, typeFilter, levelFilter, syllabusFilter, cloFilter, linkedLessonId].join('|')}
        dataSource={visible} rowKey="id" loading={loading}
        pagination={{
          hideOnSinglePage: false,
          showTotal: (total, [first, last]) => translateUI("Hiển thị {first}–{last} / {total} câu hỏi", { first, last, total }),
        }}
        locale={{ emptyText: translateUI('Không có câu hỏi phù hợp.') }} columns={[
          {
            title: 'Câu hỏi', render: (_, item) => <div className="question-bank-cell">
              <Link className="velica-cell-title question-bank-title" to={questionLocation(item.id)}>
                <MathRenderer content={item.content} />
              </Link>
              {item.imageUrl && <div className="velica-cell-desc question-bank-cell-meta">{translateUI("Có ảnh")}</div>}
            </div>
          },
          {
            title: 'Loại câu', width: 148, render: (_, item) => (
              <Tag className="m-0">{translateUI(labels[item.type])}</Tag>
            )
          },
          {
            title: 'Bloom / CLO', width: 156, render: (_, item) => (
              <div className="d-flex flex-column gap-1 align-items-start">
                <span className="text-sm font-medium">{levels.find((level) => level.levelKey === item.difficulty)?.name ?? item.difficulty}</span>
                {displayClo(item) && <Tag color="blue" className="text-xs font-semibold m-0">{displayClo(item)}</Tag>}
              </div>
            )
          },
          {
            title: 'Thao tác', width: 88, align: 'right', render: (_, item) =>
              <ActionMenu compact label={translateUI("Thao tác câu hỏi {name}", { name: item.id })} items={[
                { key: 'edit', label: translateUI("Sửa câu hỏi"), onClick: () => openEditor(item) },
                {
                  key: 'delete', label: translateUI("Xóa câu hỏi"), danger: true, onClick: () => Modal.confirm({
                    icon: null,
                    title: translateUI("Xóa câu hỏi?"), content: translateUI("Câu hỏi sẽ được gỡ khỏi ngân hàng."),
                    okText: translateUI("Xóa"), cancelText: translateUI("Hủy"), okButtonProps: { danger: true },
                    onOk: () => remove(item.id),
                  })
                },
              ]} />
          },
        ]} />

    </div>
    {detailId && !editor && <section className="question-bank-detail">
      <DetailHeading title={translateUI("Chi tiết câu hỏi")} parent={bankParent} returnTo={returnTo}
        metadata={preview && <><Tag color="cyan">{translateUI(labels[preview.type])}</Tag>
          <Tag>{levels.find((level) => level.levelKey === preview.difficulty)?.name ?? translateUI('Chưa xác định Bloom')}</Tag>
          {displayClo(preview) && <Tag color="blue">{displayClo(preview)}</Tag>}</>}
        actions={preview && <Space>
          <Button icon={<ArrowLeft size={15} aria-hidden />} onClick={() => navigate(returnTo?.to ?? bankParent.to)}>{translateUI("Quay lại")}</Button>
          <Button danger onClick={() => Modal.confirm({
            icon: null,
            title: translateUI("Xóa câu hỏi?"),
            content: translateUI("Câu hỏi sẽ được gỡ khỏi ngân hàng."),
            okText: translateUI("Xóa"),
            cancelText: translateUI("Hủy"),
            okButtonProps: { danger: true },
            onOk: () => remove(preview.id),
          })}>{translateUI("Xóa")}</Button>
          <Button type="primary" onClick={() => openEditor(preview)}>{translateUI("Chỉnh sửa")}</Button>
        </Space>} />
      {loading ? <LoadingState label={translateUI("Đang tải câu hỏi")} />
        : !preview ? <Alert type="warning" message={translateUI("Câu hỏi không còn khả dụng.")} />
          : <Row gutter={[20, 20]}>
            <Col xs={24} lg={16}>
              <Card size="small" title={<span className="font-bold text-sm">{translateUI("Nội dung")}</span>} className="velica-card">
                <QuestionView question={preview} showAnswers rubricName={rubricName(preview.gradingConfig?.rubricId ?? preview.rubricId)} />
              </Card>
            </Col>
            <Col xs={24} lg={8}>
              <Card size="small" title={<span className="font-bold text-sm">{translateUI("Phân loại")}</span>} className="velica-card">
                <Descriptions size="small" column={1} bordered items={[
                  {
                    key: 'type',
                    label: translateUI("Loại câu hỏi"),
                    children: <Tag color="cyan" className="m-0">{translateUI(labels[preview.type])}</Tag>,
                  },
                  {
                    key: 'bloom',
                    label: translateUI("Mức Bloom"),
                    children: levels.find((level) => level.levelKey === preview.difficulty)?.name ?? translateUI('Chưa xác định Bloom'),
                  },
                  {
                    key: 'clo',
                    label: translateUI("Chuẩn đầu ra"),
                    children: displayClo(preview)
                      ? <Tag color="blue" className="m-0">{displayClo(preview)}</Tag>
                      : <Typography.Text type="secondary">{translateUI('Chưa gắn')}</Typography.Text>,
                  },
                  {
                    key: 'lesson',
                    label: translateUI("Bài giảng"),
                    children: lessons.find((lesson) => lesson.id === preview.lessonId)?.title ?? translateUI('Chưa gắn'),
                  },
                  {
                    key: 'id',
                    label: translateUI("Mã tham chiếu"),
                    children: <Typography.Text code copyable>{preview.id}</Typography.Text>,
                  },
                ]} />
              </Card>
            </Col>
          </Row>}
    </section>}

    <section hidden={!editor} className="velica-workspace">
      {editor && <DetailHeading title={editor === 'new' ? translateUI("Tạo câu hỏi") : translateUI("Chỉnh sửa câu hỏi")}
        ancestor={detailId ? bankParent : undefined}
        parent={detailId ? { to: questionLocation(detailId), label: 'Chi tiết câu hỏi' } : bankParent}
        onParentClick={closeEditor}
        actions={<Space>
          <Button icon={<ArrowLeft size={15} aria-hidden />} onClick={() => closeEditor(detailId ? questionLocation(detailId) : bankParent.to)}>{translateUI("Quay lại")}</Button>
          <Button type="primary" loading={saving} onClick={() => void save()}>{translateUI("Lưu câu hỏi")}</Button>
        </Space>} />}
      {error && <Alert className="mb-3" type="error" message={error} />}
      {!wide && <Segmented className="mb-3" value={editorPane} onChange={setEditorPane}
        options={[{ label: translateUI("Chỉnh sửa"), value: 'edit' }, { label: translateUI("Xem trước"), value: 'preview' }]} />}
      <div className="question-editor-grid">
        <div hidden={!wide && editorPane !== 'edit'}>
          <Form form={form} layout="vertical" disabled={saving} onValuesChange={() => setDirty(true)} className="velica-drawer-form">
            <Card size="small" title={translateUI("Nội dung")} className="mb-3">
              <Row gutter={12}>
                <Col xs={24} sm={12}><Form.Item name="type" label={translateUI("Loại câu hỏi")} rules={[{ required: true }]}>
                  <Select options={localizedTypeOptions} onChange={updateOptionsType} />
                </Form.Item></Col>
                <Col xs={24} sm={12}><Form.Item name="difficulty" label={translateUI("Mức Bloom")} rules={[{ required: true }]}>
                  <Select options={levelOptions} />
                </Form.Item></Col>
              </Row>
              <Form.Item name="content" label={translateUI("Đề bài")} rules={[{ required: true, whitespace: true }]}>
                <Input.TextArea autoSize={{ minRows: 3 }} />
              </Form.Item>
              <details className="mb-3">
                <summary>{translateUI("Chèn công thức toán")}</summary>
                <MathFormulaToolbar onInsert={(latex) => form.setFieldValue('content', (content ?? '') + latex)} />
              </details>
              {editor && <ImageFileField label={translateUI("Ảnh minh họa")} value={imageFile} onChange={setImageFile} disabled={saving}
                current={existingImage ? { src: existingImage, name: editor !== 'new' ? editor.imageName : undefined } : undefined} />}
              {imageFile !== null && (chosenImage || existingImage) && <Form.Item name="imageAlt"
                label={translateUI("Mô tả nội dung ảnh")}
                rules={imageFile ? [{ required: true, whitespace: true, message: translateUI("Nhập mô tả để người dùng hiểu nội dung ảnh.") }] : []}>
                <Input maxLength={300} />
              </Form.Item>}

            </Card>
            <Card size="small" title={type === QUESTION_TYPE.ESSAY ? translateUI("Chấm tự luận") : type === QUESTION_TYPE.FILL_BLANK ? translateUI("Đáp án được chấp nhận") : translateUI("Các phương án")} className="mb-3">
              {type === QUESTION_TYPE.ESSAY ? <Form.Item name="rubricId" label={translateUI("Rubric chấm")} rules={[{ required: true }]}>
                <Select options={rubrics.map((item) => ({ label: item.title, value: item.id }))} />
              </Form.Item> : <>
                {type === QUESTION_TYPE.MULTI_CHOICE && <Typography.Paragraph type="secondary">{translateUI("Đánh dấu ít nhất hai phương án đúng.")}</Typography.Paragraph>}
                {type === QUESTION_TYPE.FILL_BLANK && <Form.Item label={translateUI("So khớp đáp án")} name="fillBlankMatch" initialValue="IGNORE_CASE"
                  extra={translateUI("Hệ thống bỏ khoảng trắng ở đầu và cuối câu trả lời.")}>
                  <Select options={[{ value: 'IGNORE_CASE', label: translateUI("Bỏ qua hoa/thường") }, { value: 'EXACT', label: translateUI("Phân biệt hoa/thường") }]} />
                </Form.Item>}
                <Form.List name="options">{(fields, { add, remove: removeOption }) => <>
                  {fields.map((field, index) => {
                    const marker = type === QUESTION_TYPE.TRUE_FALSE ? translateUI(options[index]?.text ?? (index === 0 ? 'Đúng' : 'Sai'))
                      : type === QUESTION_TYPE.FILL_BLANK ? String(index + 1) : optionLetter(index);
                    return <div key={field.key} className="question-editor-option" data-correct={options[index]?.isCorrect || undefined}>
                      {type === QUESTION_TYPE.MULTI_CHOICE && <Checkbox checked={Boolean(options[index]?.isCorrect)}
                        aria-label={translateUI('Chọn {option} là đáp án đúng', { option: marker })} onChange={() => selectAnswer(index)} />}
                      {(type === QUESTION_TYPE.MCQ || type === QUESTION_TYPE.TRUE_FALSE) && <Radio checked={Boolean(options[index]?.isCorrect)}
                        aria-label={translateUI('Chọn {option} là đáp án đúng', { option: marker })} onChange={() => selectAnswer(index)} />}
                      <span className="question-option-key">{marker}</span>
                      <Form.Item name={[field.name, 'text']} hidden={type === QUESTION_TYPE.TRUE_FALSE} className="question-editor-option-input"
                        rules={[{ required: true, whitespace: true }]}>
                        <Input aria-label={translateUI(type === QUESTION_TYPE.FILL_BLANK ? 'Đáp án {option}' : 'Phương án {option}', { option: marker })}
                          placeholder={type === QUESTION_TYPE.FILL_BLANK ? translateUI('Nhập đáp án') : translateUI('Nhập nội dung phương án {option}', { option: marker })} />
                      </Form.Item>
                      {type !== QUESTION_TYPE.TRUE_FALSE && <Button type="text" danger aria-label={translateUI('Gỡ phương án {option}', { option: marker })} icon={<Trash2 size={15} />}
                        disabled={fields.length <= (type === QUESTION_TYPE.FILL_BLANK ? 1 : 2)} onClick={() => removeOption(field.name)} />}
                    </div>;
                  })}
                  {type !== QUESTION_TYPE.TRUE_FALSE && <Button onClick={() => add(makeOption('', type === QUESTION_TYPE.FILL_BLANK))}>
                    {type === QUESTION_TYPE.FILL_BLANK ? translateUI("Thêm đáp án") : translateUI("Thêm phương án")}
                  </Button>}
                </>}</Form.List>
              </>}
              <Form.Item name="explanation" label={translateUI("Giải thích đáp án")} className="mt-3 mb-0"><Input.TextArea rows={2} /></Form.Item>
            </Card>
            <Card size="small" title={translateUI("Phân loại")}>
              <Form.Item name="lessonId" label={translateUI("Bài giảng")} rules={classId ? [{ required: true, message: translateUI("Chọn bài giảng thuộc đề cương của lớp.") }] : undefined}>
                <Select showSearch optionFilterProp="label" allowClear options={lessons
                  .filter((item) => editor !== 'new' || !classScope || item.syllabusId === classScope.syllabus?.id).map((item) => ({
                    value: item.id, label: (syllabi.find((entry) => entry.id === item.syllabusId)?.code ?? '') + ' · ' + item.title,
                  }))} onChange={() => form.setFieldValue('cloId', undefined)} />
              </Form.Item>
              <Form.Item name="cloId" label={translateUI("Chuẩn đầu ra")} className="mb-0">
                <Select allowClear disabled={!syllabus} options={syllabus?.learningObjectives.map((clo) => ({ value: clo.code, label: clo.code + ' · ' + clo.description }))} />
              </Form.Item>
            </Card>
          </Form>
        </div>
        <aside hidden={!wide && editorPane !== 'preview'}>
          {editor && <Card className="question-editor-preview" size="small" title={translateUI("Xem trước")}>
            <Segmented className="mb-3" value={showPreviewAnswers ? 'answers' : 'student'}
              onChange={(value) => setShowPreviewAnswers(value === 'answers')}
              options={[{ label: translateUI("Sinh viên thấy"), value: 'student' }, { label: translateUI("Kèm đáp án"), value: 'answers' }]} />
            <QuestionView question={{
              content: content ?? '', type, options, explanation, fillBlankMatch,
              imageUrl: imageFile === null ? undefined : chosenImage ?? existingImage, imageAlt
            }}
              showAnswers={showPreviewAnswers} rubricName={rubricName(rubricId)} />
          </Card>}
        </aside>
      </div>
    </section>
  </div>;
};
