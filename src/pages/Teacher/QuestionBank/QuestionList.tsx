import { LoadingState } from '../../../components/velica/LoadingState';
import { useListViewState } from '../../../router/useListViewState';
import { DetailHeading } from '../../../components/velica/DetailHeading';
import { RecordTable } from '../../../components/velica/RecordTable';
import { MathRenderer } from '../../../components/velica/MathRenderer/MathRenderer';
import { useEffect, useMemo, useState } from 'react';
import { Alert, Button, Card, Checkbox, Col, Collapse, Descriptions, Form, Grid, Input, Modal, Radio, Row, Segmented, Select, Space, Tag, Typography, message } from 'antd';
import { Eye, Trash2 } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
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
  const [loadError, setLoadError] = useState('');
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
  const [error, setError] = useState('');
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
  const rubricName = (id?: string) => rubrics.find((item) => item.id === id)?.title;
  const setDetail = (id?: string) => setParams((current) => {
    const next = new URLSearchParams(current);
    if (id) next.set('questionId', id);
    else next.delete('questionId');
    return next;
  }, { replace: true });
  const syllabus = syllabi.find((item) => item.id === lessons.find((item) => item.id === lessonId)?.syllabusId);
  const levelOptions = levels.map((level) => ({ value: level.levelKey, label: level.name }));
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
      setLoadError(cause instanceof Error ? cause.message : 'Không thể tải ngân hàng câu hỏi.');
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
      ? { type: QUESTION_TYPE.MCQ, difficulty: levels[0]?.levelKey,
        lessonId: linkedLessonId ?? (lessons.filter((lesson) => lesson.syllabusId === editorSyllabusId).length === 1
          ? lessons.find((lesson) => lesson.syllabusId === editorSyllabusId)?.id : undefined),
        options: initialOptions(QUESTION_TYPE.MCQ) }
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
    Modal.confirm({ icon: null, title: 'Hủy thay đổi câu hỏi?', okText: 'Hủy thay đổi', cancelText: 'Tiếp tục sửa', onOk: close });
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
      message.success('Đã lưu câu hỏi.');
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không thể lưu câu hỏi.');
      setEditorPane('edit');
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: string) => {
    try {
      await questionService.delete(id);
      if (detailId === id) setDetail();
      message.success('Đã xóa câu hỏi.');
      await load();
    }
    catch (cause) { message.error(cause instanceof Error ? cause.message : 'Không thể xóa câu hỏi.'); }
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

  return <div className="animate-fade-in question-bank">
    <div hidden={Boolean(editor || detailId)}>
    <div className="velica-page-header">
      <h1 className="velica-page-title">Ngân hàng câu hỏi</h1>
      <Space wrap>
        {returnDraft && <Link to={ROUTE_PATHS.TEACHER.ASSESSMENT_BUILDER_EDIT.replace(':id', encodeURIComponent(returnDraft)) + '?step=questions'}>Về đề nháp</Link>}
        <CsvImport title="Nhập CSV" header={classId
          ? ['content', 'optionA', 'optionB', 'answer', 'difficulty', 'lessonId', 'cloId']
          : ['content', 'optionA', 'optionB', 'answer', 'difficulty']}
          extendedHeader={classId ? undefined : ['content', 'optionA', 'optionB', 'answer', 'difficulty', 'lessonId', 'cloId']}
          preview={(rows) => questionService.previewImport(rows, classId ?? undefined)}
          confirm={(rows) => questionService.confirmImport(rows, classId ?? undefined)} onComplete={() => void load()}
          renderTrigger={(show) => <ActionMenu label="Tệp CSV" items={[
            { key: 'import', label: 'Nhập câu hỏi', onClick: show },
            { key: 'export', label: 'Xuất danh sách đang lọc', disabled: !visible.length, onClick: () => downloadCsv('ngan-hang-cau-hoi.csv', [
              ['Mã', 'Nội dung', 'Loại', 'Bloom', 'CLO'], ...visible.map((item) => [item.id, item.content, labels[item.type], item.difficulty, displayClo(item)]),
            ]) },
          ]} />} />
        <Button type="primary" className="velica-btn-primary" disabled={loading || Boolean(loadError)}
          onClick={() => openEditor('new')}>Tạo câu hỏi</Button>
      </Space>
    </div>
    {loadError && <Alert className="mb-3" type="error" message={loadError} action={<Button onClick={() => void load()}>Thử lại</Button>} />}
    {classScope?.syllabus && <Collapse className="mb-3" size="small" items={[{ key: 'scope',
      label: [classScope.classroom.code, classScope.syllabus.name, 'v' + (classScope.syllabus.revision ?? 1)].join(' · '),
      children: classScope.lessons.length ? <Space direction="vertical">
        <Typography.Text type="secondary">Mã bài học dùng khi nhập CSV</Typography.Text>
        {classScope.lessons.map((lesson) => <Typography.Text key={lesson.id}>{lesson.title} · <Typography.Text code copyable>{lesson.id}</Typography.Text></Typography.Text>)}
      </Space> : <Typography.Text>Đề cương này chưa có bài học.</Typography.Text>,
    }]} />}
    {linkedLessonId && <Space wrap className="mb-3">
      <Tag>{lessons.find((lesson) => lesson.id === linkedLessonId)?.title ?? 'Bài giảng đã chọn'}</Tag>
      <Button type="link" onClick={() => setParams((current) => {
        const next = new URLSearchParams(current); next.delete('lessonId'); return next;
      }, { replace: true })}>Bỏ lọc bài giảng</Button>
    </Space>}
    <div className="velica-filter-toolbar question-bank-filters">
      <div className="velica-filter-search">
        <Input.Search aria-label="Tìm câu hỏi" placeholder="Tìm nội dung hoặc mã câu hỏi" value={query} allowClear onChange={(event) => setQuery(event.target.value)} />
      </div>
      <Space wrap>
        <Select aria-label="Loại câu" placeholder="Loại câu" allowClear value={typeFilter} style={{ minWidth: 126 }} options={typeOptions} onChange={setTypeFilter} />
        <Select aria-label="Mức Bloom" placeholder="Bloom" allowClear value={levelFilter} style={{ minWidth: 122 }} options={levelOptions} onChange={setLevelFilter} />
        <Select aria-label="Đề cương" placeholder="Đề cương" allowClear value={syllabusFilter} style={{ minWidth: 135, maxWidth: 260 }}
          options={syllabi.map((item) => ({ value: item.id, label: item.code + ' · ' + item.name }))}
          onChange={(value) => { setSyllabusFilter(value); setCloFilter(undefined); }} />
        <Select aria-label="CLO" placeholder="CLO" allowClear value={cloFilter} style={{ minWidth: 90 }} options={currentCloOptions} onChange={setCloFilter} />
      </Space>
    </div>
    <RecordTable<Question> key={[query, typeFilter, levelFilter, syllabusFilter, cloFilter, linkedLessonId].join('|')}
        dataSource={visible} rowKey="id" loading={loading} tableLayout="fixed" scroll={{ x: 565 }}
        pagination={{ defaultPageSize: 8, showSizeChanger: true, pageSizeOptions: [8, 15, 25],
          showTotal: (total, range) => range[0] + '–' + range[1] + ' / ' + total + ' câu hỏi' }}
        locale={{ emptyText: 'Không có câu hỏi phù hợp.' }} columns={[
          { title: 'Câu hỏi', render: (_, item) => <div className="question-bank-cell">
            <Link className="velica-cell-title question-bank-title" to={questionLocation(item.id)} title={item.content}>
              <MathRenderer content={item.content} />
            </Link>
            {item.imageUrl && <div className="velica-cell-desc question-bank-cell-meta">Có ảnh</div>}
          </div> },
          { title: 'Loại câu', width: 112, render: (_, item) => labels[item.type] },
          { title: 'Bloom / CLO', width: 132, render: (_, item) => <>
            {levels.find((level) => level.levelKey === item.difficulty)?.name ?? item.difficulty}
            {displayClo(item) && <span className="velica-table-metadata">{displayClo(item)}</span>}
          </> },
          { title: 'Thao tác', width: 88, align: 'right', render: (_, item) =>
            <ActionMenu compact label={'Thao tác câu hỏi ' + item.id} items={[
              { key: 'edit', label: 'Sửa câu hỏi', onClick: () => openEditor(item) },
              { key: 'delete', label: 'Xóa câu hỏi', danger: true, onClick: () => Modal.confirm({
                icon: null,
                title: 'Xóa câu hỏi?', content: 'Câu hỏi sẽ được gỡ khỏi ngân hàng.',
                okText: 'Xóa', cancelText: 'Hủy', okButtonProps: { danger: true },
                onOk: () => remove(item.id),
              }) },
            ]} /> },
        ]} />

    </div>
    {detailId && !editor && <section className="submitted-paper-page question-bank-detail">
      <DetailHeading title="Chi tiết câu hỏi" parent={bankParent}
        metadata={preview && <><Tag color="cyan">{labels[preview.type]}</Tag>
          <Tag>{levels.find((level) => level.levelKey === preview.difficulty)?.name ?? 'Chưa xác định Bloom'}</Tag>
          {displayClo(preview) && <Tag>{displayClo(preview)}</Tag>}</>}
        actions={preview && <Button type="primary" onClick={() => openEditor(preview)}>Chỉnh sửa</Button>} />
      {loading ? <LoadingState label="Đang tải câu hỏi" />
        : !preview ? <Alert type="warning" message="Câu hỏi không còn khả dụng." />
        : <>
          <div className="submitted-question submitted-question-body">
            <QuestionView question={preview} showAnswers rubricName={rubricName(preview.gradingConfig?.rubricId ?? preview.rubricId)} />
          </div>
          <Descriptions size="small" column={1} items={[{
            key: 'lesson', label: 'Bài giảng', children: lessons.find((lesson) => lesson.id === preview.lessonId)?.title ?? 'Chưa gắn',
          }]} />
          <details className="question-bank-reference">
            <summary>Mã tham chiếu</summary>
            <Typography.Text code copyable>{preview.id}</Typography.Text>
          </details>
        </>}
    </section>}

    <section hidden={!editor} className="velica-workspace">
      {editor && <DetailHeading title={editor === 'new' ? 'Tạo câu hỏi' : 'Chỉnh sửa câu hỏi'}
        ancestor={detailId ? bankParent : undefined}
        parent={detailId ? { to: questionLocation(detailId), label: 'Chi tiết câu hỏi' } : bankParent}
        onParentClick={closeEditor}
        actions={<Button type="primary" loading={saving} onClick={() => void save()}>Lưu câu hỏi</Button>} />}
      {error && <Alert className="mb-3" type="error" message={error} />}
      {!wide && <Segmented className="mb-3" value={editorPane} onChange={setEditorPane}
        options={[{ label: 'Chỉnh sửa', value: 'edit' }, { label: 'Xem trước', value: 'preview' }]} />}
      <div className="question-editor-grid">
        <div hidden={!wide && editorPane !== 'edit'}>
          <Form form={form} layout="vertical" disabled={saving} onValuesChange={() => setDirty(true)} className="velica-drawer-form">
            <Card size="small" title="Nội dung" className="mb-3">
              <Row gutter={12}>
                <Col xs={24} sm={12}><Form.Item name="type" label="Loại câu hỏi" rules={[{ required: true }]}>
                  <Select options={typeOptions} onChange={updateOptionsType} />
                </Form.Item></Col>
                <Col xs={24} sm={12}><Form.Item name="difficulty" label="Mức Bloom" rules={[{ required: true }]}>
                  <Select options={levelOptions} />
                </Form.Item></Col>
              </Row>
              <Form.Item name="content" label="Đề bài" rules={[{ required: true, whitespace: true }]}>
                <Input.TextArea autoSize={{ minRows: 3 }} />
              </Form.Item>
              <details className="mb-3">
                <summary>Chèn công thức toán</summary>
                <MathFormulaToolbar onInsert={(latex) => form.setFieldValue('content', (content ?? '') + latex)} />
              </details>
              {editor && <ImageFileField label="Ảnh minh họa" value={imageFile} onChange={setImageFile} disabled={saving}
                current={existingImage ? { src: existingImage, name: editor !== 'new' ? editor.imageName : undefined } : undefined} />}
              {imageFile !== null && (chosenImage || existingImage) && <Form.Item name="imageAlt"
                label="Mô tả nội dung ảnh"
                rules={imageFile ? [{ required: true, whitespace: true, message: 'Nhập mô tả để người dùng hiểu nội dung ảnh.' }] : []}>
                <Input maxLength={300} />
              </Form.Item>}

            </Card>
            <Card size="small" title={type === QUESTION_TYPE.ESSAY ? 'Chấm tự luận' : type === QUESTION_TYPE.FILL_BLANK ? 'Đáp án được chấp nhận' : 'Các phương án'} className="mb-3">
              {type === QUESTION_TYPE.ESSAY ? <Form.Item name="rubricId" label="Rubric chấm" rules={[{ required: true }]}>
                <Select options={rubrics.map((item) => ({ label: item.title, value: item.id }))} />
              </Form.Item> : <>
                {type === QUESTION_TYPE.MULTI_CHOICE && <Typography.Paragraph type="secondary">Đánh dấu ít nhất hai phương án đúng.</Typography.Paragraph>}
                {type === QUESTION_TYPE.FILL_BLANK && <Form.Item label="So khớp đáp án" name="fillBlankMatch" initialValue="IGNORE_CASE"
                  extra="Hệ thống bỏ khoảng trắng ở đầu và cuối câu trả lời.">
                  <Select options={[{ value: 'IGNORE_CASE', label: 'Bỏ qua hoa/thường' }, { value: 'EXACT', label: 'Phân biệt hoa/thường' }]} />
                </Form.Item>}
                <Form.List name="options">{(fields, { add, remove: removeOption }) => <>
                  {fields.map((field, index) => {
                    const marker = type === QUESTION_TYPE.TRUE_FALSE ? options[index]?.text ?? (index === 0 ? 'Đúng' : 'Sai')
                      : type === QUESTION_TYPE.FILL_BLANK ? String(index + 1) : optionLetter(index);
                    return <div key={field.key} className="question-editor-option" data-correct={options[index]?.isCorrect || undefined}>
                      {type === QUESTION_TYPE.MULTI_CHOICE && <Checkbox checked={Boolean(options[index]?.isCorrect)}
                        aria-label={'Chọn ' + marker + ' là đáp án đúng'} onChange={() => selectAnswer(index)} />}
                      {(type === QUESTION_TYPE.MCQ || type === QUESTION_TYPE.TRUE_FALSE) && <Radio checked={Boolean(options[index]?.isCorrect)}
                        aria-label={'Chọn ' + marker + ' là đáp án đúng'} onChange={() => selectAnswer(index)} />}
                      <span className="question-option-key">{marker}</span>
                      <Form.Item name={[field.name, 'text']} hidden={type === QUESTION_TYPE.TRUE_FALSE} className="question-editor-option-input"
                        rules={[{ required: true, whitespace: true }]}>
                        <Input aria-label={type === QUESTION_TYPE.FILL_BLANK ? 'Đáp án ' + marker : 'Phương án ' + marker}
                          placeholder={type === QUESTION_TYPE.FILL_BLANK ? 'Nhập đáp án' : 'Nhập nội dung phương án ' + marker} />
                      </Form.Item>
                      {type !== QUESTION_TYPE.TRUE_FALSE && <Button type="text" danger aria-label={'Gỡ phương án ' + marker} icon={<Trash2 size={15} />}
                        disabled={fields.length <= (type === QUESTION_TYPE.FILL_BLANK ? 1 : 2)} onClick={() => removeOption(field.name)} />}
                    </div>;
                  })}
                  {type !== QUESTION_TYPE.TRUE_FALSE && <Button onClick={() => add(makeOption('', type === QUESTION_TYPE.FILL_BLANK))}>
                    {type === QUESTION_TYPE.FILL_BLANK ? 'Thêm đáp án' : 'Thêm phương án'}
                  </Button>}
                </>}</Form.List>
              </>}
              <Form.Item name="explanation" label="Giải thích đáp án" className="mt-3 mb-0"><Input.TextArea rows={2} /></Form.Item>
            </Card>
            <Card size="small" title="Phân loại">
              <Form.Item name="lessonId" label="Bài giảng" rules={classId ? [{ required: true, message: 'Chọn bài giảng thuộc đề cương của lớp.' }] : undefined}>
                <Select showSearch optionFilterProp="label" allowClear options={lessons
                  .filter((item) => editor !== 'new' || !classScope || item.syllabusId === classScope.syllabus?.id).map((item) => ({
                    value: item.id, label: (syllabi.find((entry) => entry.id === item.syllabusId)?.code ?? '') + ' · ' + item.title,
                  }))} onChange={() => form.setFieldValue('cloId', undefined)} />
              </Form.Item>
              <Form.Item name="cloId" label="Chuẩn đầu ra" className="mb-0">
                <Select allowClear disabled={!syllabus} options={syllabus?.learningObjectives.map((clo) => ({ value: clo.code, label: clo.code + ' · ' + clo.description }))} />
              </Form.Item>
            </Card>
          </Form>
        </div>
        <aside hidden={!wide && editorPane !== 'preview'}>
          {editor && <Card className="question-editor-preview" size="small" title="Xem trước">
            <Segmented className="mb-3" value={showPreviewAnswers ? 'answers' : 'student'}
              onChange={(value) => setShowPreviewAnswers(value === 'answers')}
              options={[{ label: 'Sinh viên thấy', value: 'student' }, { label: 'Kèm đáp án', value: 'answers' }]} />
            <QuestionView question={{ content: content ?? '', type, options, explanation, fillBlankMatch,
              imageUrl: imageFile === null ? undefined : chosenImage ?? existingImage, imageAlt }}
              showAnswers={showPreviewAnswers} rubricName={rubricName(rubricId)} />
          </Card>}
        </aside>
      </div>
    </section>
  </div>;
};
