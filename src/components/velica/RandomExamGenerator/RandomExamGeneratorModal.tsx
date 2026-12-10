import { useI18n, useLocalizedError } from "../../../i18n/I18n";
import { RecordTable } from '../RecordTable';
import { useState } from 'react';
import { Alert, Button, Card, Checkbox, Col, InputNumber, Modal, Radio, Row, Select, Space, Typography } from 'antd';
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
  const { t: translateUI } = useI18n();
  const { classroom, syllabus, lessons, levels, questions: bankQuestions, placements } = scope;
  const [rows, setRows] = useState<QuestionQuota[]>(() => [quota()]);
  const [mode, setMode] = useState<GeneratedExamResult['mode']>('append');
  const [redistribute, setRedistribute] = useState(false);
  const [preview, setPreview] = useState<ExamGenerationPreview>();
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useLocalizedError();
  const existingIds = new Set(existing.questions.map((question) => question.id));
  const pool = bankQuestions.filter((question) => mode === 'replace' || !existingIds.has(question.id));
  const remaining = targetMaxScore - (mode === 'append'
    ? existing.questions.reduce((sum, question) => sum + (existing.scores[question.id] ?? question.points ?? 0), 0) : 0);
  const count = rows.reduce((sum, row) => sum + row.count, 0);
  const availability = rows.map((row) => pool.filter((question) =>
    matchesExamQuota(row, question, placements[question.id]?.clo, placements[question.id]?.lessonId)).length);
  const shareAcrossAll = mode === 'append' && redistribute && existing.questions.length > 0;
  const budget = shareAcrossAll ? targetMaxScore : remaining;
  const sampleIds = preview?.questions.map((question) => question.id) ?? [];
  const scoreIds = shareAcrossAll ? [...existingIds, ...sampleIds] : sampleIds;
  const scores = preview && allocateQuestionPoints(scoreIds, budget);
  const enoughPoints = Math.round(budget * 100) >= count + (shareAcrossAll ? existingIds.size : 0);
  const suggestionForFirst = suggestion?.levels.filter((item) =>
    pool.some((question) => matchesExamQuota({ ...rows[0], difficulty: item.level }, question,
      placements[question.id]?.clo, placements[question.id]?.lessonId)),
  ).sort((a, b) => a.attainment - b.attainment)[0];
  const levelName = (value?: string) => value ? translateUI(levels.find((level) => level.levelKey === value)?.name ?? value) : undefined;
  const lessonName = (id?: string) => lessons.find((lesson) => lesson.id === id)?.title;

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
      setError(cause, "Không thể sinh phương án đề.");
    } finally {
      setGenerating(false);
    }
  };

  return (
    <Space direction="vertical" size="middle" className="w-100">
      {syllabus && <Alert type="info" message={`${syllabus.code} · ${syllabus.name} (v${syllabus.revision ?? 1})`}
        description={translateUI("{scope} · {count} câu có thể lấy cho phương án này", { scope: classroom.code, count: pool.length })} />}
      {existing.questions.length > 0 && <>
        <Radio.Group aria-label={translateUI("Cách áp dụng câu hỏi")} value={mode} disabled={generating}
          onChange={(event) => { setMode(event.target.value); setPreview(undefined); setError(''); }}>
          <Radio.Button value="append">{translateUI("Thêm vào")} {existing.questions.length} {translateUI("câu hiện có")}</Radio.Button>
          <Radio.Button value="replace">{translateUI("Thay toàn bộ câu")}</Radio.Button>
        </Radio.Group>
        {mode === 'replace' ? <Alert type="warning" message={translateUI("Khi áp dụng, {count} câu hiện tại sẽ được thay thế.", { count: existing.questions.length })} />
          : <Checkbox checked={redistribute} disabled={generating}
            onChange={(event) => { setRedistribute(event.target.checked); setPreview(undefined); setError(''); }}>
            {translateUI("Chia đều lại điểm cho tất cả câu sau khi thêm")}
          </Checkbox>}
      </>}
      {!enoughPoints && <Alert type="warning" message={translateUI("Điểm còn lại không đủ để phân cho số câu đã chọn.")}
        description={mode === 'append' && existing.questions.length > 0
          ? translateUI("Bật chia đều lại điểm, giảm điểm các câu hiện có hoặc giảm số câu cần thêm.") : translateUI("Giảm số câu để mỗi câu có điểm lớn hơn 0.")} />}
      {suggestion ? <details className="velica-exam-settings">
        <summary>{translateUI("Gợi ý Bloom từ kết quả đã công bố của lớp")}</summary>
        <Typography.Paragraph type="secondary">
          {suggestion.examTitle} · {suggestion.sample} {translateUI("bài chấm ·")} {suggestion.levels.map((item) =>
            `${levelName(item.level)}: ${Math.round(item.attainment * 100)}%`).join(' · ')}
        </Typography.Paragraph>
        {suggestionForFirst ? <Button size="small" disabled={generating} onClick={() => updateRow(rows[0].id, { difficulty: suggestionForFirst.level })}>
          {translateUI("Dùng")} {levelName(suggestionForFirst.level)} {translateUI("cho nhóm đầu")}
        </Button> : <Typography.Text type="secondary">{translateUI("Nguồn câu hỏi hiện tại chưa có câu phù hợp với gợi ý.")}</Typography.Text>}
      </details> : <Typography.Text type="secondary">{translateUI("Lớp chưa có kết quả chính thức để gợi ý mức Bloom.")}</Typography.Text>}
      {rows.map((row, index) => <Card key={row.id} size="small" title={rows.length === 1 ? translateUI("Số câu cần lấy") : translateUI("Nhóm {number}", { number: index + 1 })}
        extra={rows.length > 1 && <Button type="text" danger disabled={generating}
          onClick={() => { setPreview(undefined); setRows((current) => current.filter((item) => item.id !== row.id)); }}>{translateUI("Gỡ nhóm")}</Button>}>
        <Space wrap>
          <InputNumber aria-label={translateUI("Số câu nhóm {number}", { number: index + 1 })} disabled={generating} value={row.count} min={1} max={200} precision={0}
            onChange={(value) => updateRow(row.id, { count: value ?? 1 })} />
          <Typography.Text type="secondary">{availability[index]} {translateUI("câu phù hợp")}</Typography.Text>
        </Space>
        <details className="velica-exam-settings">
          <summary>{[lessonName(row.lessonId), row.clo, levelName(row.difficulty), row.type && translateUI(typeLabels[row.type] ?? row.type)].filter(Boolean).join(' · ') || translateUI("Lọc theo bài học, CLO, Bloom hoặc loại câu")}</summary>
          <Row gutter={[12, 12]}>
          <Col xs={24} sm={12}>
            <label htmlFor={`lesson-${row.id}`}>{translateUI("Bài học")}</label>
            <Select id={`lesson-${row.id}`} className="w-100" disabled={generating} value={row.lessonId} allowClear showSearch
              optionFilterProp="label" placeholder={translateUI("Tất cả bài học")} options={lessons.map(({ id, title }) => ({ label: title, value: id }))}
              onChange={(lessonId) => updateRow(row.id, { lessonId })} />
          </Col>
          <Col xs={24} sm={12}>
            <label htmlFor={`clo-${row.id}`}>{translateUI("Chuẩn đầu ra")}</label>
            <Select id={`clo-${row.id}`} className="w-100" disabled={generating} value={row.clo} allowClear showSearch optionFilterProp="label" placeholder={translateUI("Tất cả CLO")}
              options={syllabus?.learningObjectives.map((clo) => ({ label: `${clo.code} · ${clo.description}`, value: clo.code }))}
              onChange={(clo) => updateRow(row.id, { clo })} />
          </Col>
          <Col xs={12} sm={9}>
            <label htmlFor={`bloom-${row.id}`}>Bloom</label>
            <Select id={`bloom-${row.id}`} className="w-100" disabled={generating} value={row.difficulty} allowClear placeholder={translateUI("Tất cả mức")}
              options={levels.map((level) => ({ label: translateUI(level.name), value: level.levelKey }))}
              onChange={(difficulty) => updateRow(row.id, { difficulty })} />
          </Col>
          <Col xs={12} sm={9}>
            <label htmlFor={`type-${row.id}`}>{translateUI("Loại câu")}</label>
            <Select id={`type-${row.id}`} className="w-100" disabled={generating} value={row.type} allowClear placeholder={translateUI("Tất cả loại")}
              options={Object.entries(typeLabels).map(([value, label]) => ({ label: translateUI(label), value }))}
              onChange={(type) => updateRow(row.id, { type })} />
          </Col>
          </Row>
        </details>
        {Boolean(preview?.missing[index] || row.count > availability[index]) && <Typography.Text type="danger">
          {translateUI("Thiếu")} {preview?.missing[index] ?? (row.count - availability[index])} {translateUI("câu cho nhóm này")}
        </Typography.Text>}
      </Card>)}
      <Space wrap>
        <Button disabled={generating || count >= 200} onClick={() => { setPreview(undefined); setRows((current) => [...current, quota()]); }}>{translateUI("Thêm nhóm")}</Button>
        <Button type={preview ? 'default' : 'primary'} onClick={() => void generate()} loading={generating}
          disabled={!pool.length || !enoughPoints || count > 200}>{preview ? translateUI("Lấy phương án khác") : `Xem trước ${count} câu`}</Button>
      </Space>
      {error && <Alert type="error" message={error} />}
      {count > 200 && <Alert type="warning" message={translateUI("Tổng số câu trong ma trận tối đa là 200.")} />}
      {!pool.length && <Alert type="info" message={translateUI("Chưa có câu hỏi khả dụng trong phạm vi này.")} />}
      {preview && (
        <>
          <div className="velica-exam-source">
            <Typography.Text strong>{preview.questions.length}/{count} {translateUI("câu trong phương án")}</Typography.Text>
            <Typography.Text type="secondary">{shareAcrossAll ? translateUI("Chia lại điểm toàn đề") : translateUI("Điểm dành cho các câu được lấy")} · {budget.toFixed(2)}{" " + translateUI("điểm")}</Typography.Text>
            {preview.missing.some(Boolean) && <Typography.Text type="danger">{translateUI("Chỉnh tiêu chí hoặc giảm số câu ở nhóm thiếu trước khi áp dụng.")}</Typography.Text>}
          </div>
          <RecordTable<Question> embedded size="small" rowKey="id" scroll={{ x: 520 }} dataSource={preview.questions} pagination={{ defaultPageSize: 8 }} columns={[
            { title: 'Câu hỏi', render: (_, question) => <div>
              <MathRenderer className="velica-table-cell-clamp2" content={question.content} />
              <Typography.Text type="secondary">
                {rows.length > 1 && `Nhóm ${rows.findIndex((row) => row.id === preview.groupByQuestionId[question.id]) + 1} · `}
                {translateUI(typeLabels[question.type] ?? question.type)} · {levelName(question.difficulty)}
              </Typography.Text>
            </div> },
            { title: 'Bài học / CLO', render: (_, question) => {
              const placement = placements[question.id];
              return [lessons.find((lesson) => lesson.id === placement?.lessonId)?.title, placement?.clo].filter(Boolean).join(' · ') || '—';
            } },
            { title: 'Điểm', width: 74, align: 'right', className: 'velica-table-number', render: (_, question) => scores?.[question.id] ?? '—' },
          ]} />
          <Button type="primary" disabled={!scores || preview.missing.some(Boolean)}
            onClick={() => {
              if (!scores) return;
              onApply({ mode, questions: preview.questions, scores });
              onClose();
            }}>{mode === 'replace' ? translateUI("Xác nhận thay câu trong đề") : translateUI("Thêm câu vào đề")}</Button>
        </>
      )}
    </Space>
  );
}

export const RandomExamGeneratorModal = (props: Props) => {
  const { t } = useI18n();
  return <Modal title={t('Sinh câu theo ma trận')} width={900} open={props.open} onCancel={props.onClose} footer={null}>
    {props.open && <Generator {...props} />}
  </Modal>;
};
