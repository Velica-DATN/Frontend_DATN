import { RecordTable } from '../RecordTable';
import { useState } from 'react';
import { Alert, Button, Card, Col, InputNumber, Modal, Radio, Row, Select, Space, Typography } from 'antd';
import type { Question } from '../../../interfaces/velica.interfaces';
import { QUESTION_TYPE } from '../../../constants/assessmentConstants';
import { matchesExamQuota, type ExamGenerationPreview, type ExamQuestionScope, type QuestionQuota } from '../../../domain/examBlueprint';
import { questionService } from '../../../api/services';
import { allocateQuestionPoints } from '../../../domain/assessmentRules';
import { MathRenderer } from '../MathRenderer/MathRenderer';

export interface GeneratedExamResult {
  questions: Question[];
  scores: Record<string, number>;
  mode: 'append' | 'replace';
}

interface Props {
  open: boolean;
  onClose: () => void;
  scope: ExamQuestionScope;
  suggestion?: { examTitle: string; sample: number; levels: { level: string; attainment: number }[] } | null;
  existing: { questions: Question[]; scores: Record<string, number> };
  targetMaxScore: number;
  onApply: (result: GeneratedExamResult) => void;
}

const typeLabels: Record<string, string> = {
  [QUESTION_TYPE.MCQ]: 'Một đáp án',
  [QUESTION_TYPE.MULTI_CHOICE]: 'Nhiều đáp án',
  [QUESTION_TYPE.TRUE_FALSE]: 'Đúng / Sai',
  [QUESTION_TYPE.FILL_BLANK]: 'Điền khuyết',
  [QUESTION_TYPE.ESSAY]: 'Tự luận',
};

const quota = (): QuestionQuota => ({ id: crypto.randomUUID(), count: 1 });

function Generator({ scope, suggestion, existing, targetMaxScore, onApply, onClose }: Props) {
  const { classroom, syllabus, lessons, levels, questions: bankQuestions, placements } = scope;
  const [rows, setRows] = useState<QuestionQuota[]>(() => [quota()]);
  const [mode, setMode] = useState<GeneratedExamResult['mode']>('append');
  const [preview, setPreview] = useState<ExamGenerationPreview>();
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const existingIds = new Set(existing.questions.map((question) => question.id));
  const pool = bankQuestions.filter((question) => mode === 'replace' || !existingIds.has(question.id));
  const remaining = targetMaxScore - (mode === 'append'
    ? existing.questions.reduce((sum, question) => sum + (existing.scores[question.id] ?? question.points ?? 0), 0) : 0);
  const count = rows.reduce((sum, row) => sum + row.count, 0);
  const availability = rows.map((row) => pool.filter((question) =>
    matchesExamQuota(row, question, placements[question.id]?.clo, placements[question.id]?.lessonId)).length);
  const scores = preview && allocateQuestionPoints(preview.questions.map((item) => item.id), remaining);

  const updateRow = (id: string, changes: Partial<QuestionQuota>) => {
    setPreview(undefined);
    setError('');
    setRows((current) => current.map((row) => row.id === id ? { ...row, ...changes } : row));
  };

  const generate = async () => {
    if (!syllabus) return;
    setGenerating(true);
    setError('');
    setPreview(undefined);
    try {
      setPreview(await questionService.generateExamPreview({
        classId: classroom.id, syllabusId: syllabus.id, quotas: rows,
        excludedQuestionIds: mode === 'append' ? [...existingIds] : [],
      }));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không thể sinh phương án đề.');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <Space direction="vertical" size="middle" className="w-100">
      {syllabus && <Alert type="info" message={`${syllabus.code} · ${syllabus.name} (v${syllabus.revision ?? 1})`}
        description={`${classroom.code} · ${pool.length} câu có thể lấy cho phương án này`} />}
      <Radio.Group aria-label="Cách áp dụng câu hỏi" value={mode} disabled={generating} onChange={(event) => { setMode(event.target.value); setPreview(undefined); setError(''); }}>
        <Radio.Button value="append">Giữ {existing.questions.length} câu và thêm</Radio.Button>
        <Radio.Button value="replace">Thay toàn bộ đề</Radio.Button>
      </Radio.Group>
      {mode === 'replace' && existing.questions.length > 0 &&
        <Alert type="warning" message={`Áp dụng sẽ thay ${existing.questions.length} câu và phân bổ lại điểm.`} />}
      {remaining <= 0 && <Alert type="warning" message="Hãy giảm điểm các câu đã chọn trước khi thêm câu." />}
      {suggestion ? <Alert type="info"
        message={`Kết quả chính thức của lớp · ${suggestion.examTitle} (${suggestion.sample} bài)`}
        description={suggestion.levels.map((item) => `${levels.find((level) => level.levelKey === item.level)?.name ?? item.level}: ${Math.round(item.attainment * 100)}%`).join(' · ')}
        action={<Button size="small" disabled={generating} onClick={() => {
          const weakest = [...suggestion.levels].sort((a, b) => a.attainment - b.attainment)[0];
          if (weakest) { setPreview(undefined); setRows([{ ...quota(), difficulty: weakest.level, count }]); }
        }}>Ôn mức đạt thấp nhất</Button>} /> :
        <Typography.Text type="secondary">Lớp chưa có kết quả chính thức để gợi ý mức Bloom.</Typography.Text>}
      {rows.map((row, index) => <Card key={row.id} size="small" title={`Nhóm ${index + 1} · ${availability[index]} câu khả dụng`}
        extra={rows.length > 1 && <Button type="text" danger disabled={generating}
          onClick={() => { setPreview(undefined); setRows((current) => current.filter((item) => item.id !== row.id)); }}>Gỡ nhóm</Button>}>
        <Row gutter={[12, 12]}>
          <Col xs={24} sm={12}>
            <label htmlFor={`lesson-${row.id}`}>Bài học</label>
            <Select id={`lesson-${row.id}`} className="w-100" disabled={generating} value={row.lessonId} allowClear showSearch
              optionFilterProp="label" placeholder="Tất cả bài học" options={lessons.map(({ id, title }) => ({ label: title, value: id }))}
              onChange={(lessonId) => updateRow(row.id, { lessonId })} />
          </Col>
          <Col xs={24} sm={12}>
            <label htmlFor={`clo-${row.id}`}>Chuẩn đầu ra</label>
            <Select id={`clo-${row.id}`} className="w-100" disabled={generating} value={row.clo} allowClear showSearch optionFilterProp="label" placeholder="Tất cả CLO"
              options={syllabus?.learningObjectives.map((clo) => ({ label: `${clo.code} · ${clo.description}`, value: clo.code }))}
              onChange={(clo) => updateRow(row.id, { clo })} />
          </Col>
          <Col xs={12} sm={9}>
            <label htmlFor={`bloom-${row.id}`}>Bloom</label>
            <Select id={`bloom-${row.id}`} className="w-100" disabled={generating} value={row.difficulty} allowClear placeholder="Tất cả mức"
              options={levels.map((level) => ({ label: level.name, value: level.levelKey }))}
              onChange={(difficulty) => updateRow(row.id, { difficulty })} />
          </Col>
          <Col xs={12} sm={9}>
            <label htmlFor={`type-${row.id}`}>Loại câu</label>
            <Select id={`type-${row.id}`} className="w-100" disabled={generating} value={row.type} allowClear placeholder="Tất cả loại"
              options={Object.entries(typeLabels).map(([value, label]) => ({ label, value }))}
              onChange={(type) => updateRow(row.id, { type })} />
          </Col>
          <Col xs={12} sm={6}>
            <label htmlFor={`count-${row.id}`}>Số câu</label>
            <InputNumber id={`count-${row.id}`} className="w-100" disabled={generating} value={row.count} min={1} max={200} precision={0}
              onChange={(value) => updateRow(row.id, { count: value ?? 1 })} />
          </Col>
        </Row>
        {Boolean(preview?.missing[index] || row.count > availability[index]) && <Typography.Text type="danger">
          Thiếu {preview?.missing[index] ?? (row.count - availability[index])} câu cho nhóm này
        </Typography.Text>}
      </Card>)}
      <Space wrap>
        <Button disabled={generating || count >= 200} onClick={() => { setPreview(undefined); setRows((current) => [...current, quota()]); }}>Thêm nhóm</Button>
        <Button onClick={() => void generate()} loading={generating} disabled={!pool.length || remaining <= 0 || count > 200}>Xem trước {count} câu</Button>
        <Button type="primary" disabled={!preview || !scores || preview.missing.some(Boolean)}
          onClick={() => { if (preview && scores) { onApply({ mode, questions: preview.questions, scores }); onClose(); } }}>
          {mode === 'replace' ? 'Xác nhận thay đề' : 'Thêm câu vào đề'}
        </Button>
      </Space>
      {error && <Alert type="error" message={error} />}
      {count > 200 && <Alert type="warning" message="Tổng số câu trong ma trận tối đa là 200." />}
      {!pool.length && <Alert type="info" message="Chưa có câu hỏi khả dụng trong phạm vi này." />}
      {preview && (
        <>
          <Typography.Text strong>{preview.questions.length}/{count} câu · Điểm phân bổ: {remaining.toFixed(2)}</Typography.Text>
          <RecordTable<Question> embedded size="small" rowKey="id" scroll={{ x: 520 }} dataSource={preview.questions} pagination={{ defaultPageSize: 8 }} columns={[
            { title: 'Câu hỏi', render: (_, question) => <MathRenderer content={question.content} /> },
            { title: 'Bài học / CLO', render: (_, question) => {
              const placement = placements[question.id];
              return [lessons.find((lesson) => lesson.id === placement?.lessonId)?.title, placement?.clo].filter(Boolean).join(' · ') || '—';
            } },
            { title: 'Điểm', width: 74, align: 'right', className: 'velica-table-number', render: (_, question) => scores?.[question.id] ?? '—' },
          ]} />
        </>
      )}
    </Space>
  );
}

export const RandomExamGeneratorModal = (props: Props) => (
  <Modal title="Sinh câu theo ma trận" width={900} open={props.open} onCancel={props.onClose} footer={null}>
    {props.open && <Generator {...props} />}
  </Modal>
);
