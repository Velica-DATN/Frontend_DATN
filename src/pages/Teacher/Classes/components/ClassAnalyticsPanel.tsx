import { SystemTooltip } from "../../../../components/velica/SystemTooltip";
import { useI18n, useLocalizedError } from "../../../../i18n/I18n";
import { LoadingState } from '../../../../components/velica/LoadingState';
import { RecordTable } from '../../../../components/velica/RecordTable';
import { useEffect, useState } from 'react';
import { Alert, Button, Card, Drawer, Empty, Input, List, Modal, Select, Space, Tabs, Tag, Typography, message } from 'antd';
import { Bar, BarChart, CartesianGrid, Cell, LabelList, Line, LineChart, ReferenceLine, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis, ZAxis } from 'recharts';
import { useSearchParams } from 'react-router-dom';
import { classService } from '../../../../api/services';
import { MathRenderer } from '../../../../components/velica/MathRenderer/MathRenderer';
import { downloadWorkbook } from '../../../../components/velica/downloadWorkbook';
import type { AnalyticsTier, ClassAnalyticsReport } from '../../../../domain/classAnalytics';
import './classAnalytics.css';

type Learner = ClassAnalyticsReport['students'][number];
type Exam = ClassAnalyticsReport['exams'][number];
const percent = (value: number | null) => value === null ? 'Chưa có dữ liệu' : `${(value * 100).toFixed(1)}%`;
const score = (value: number | null) => value === null ? 'Chưa có điểm' : `${value.toFixed(2)} / 10`;
const hasRisk = (learner: Learner) => Boolean(learner.lowGrades.length || learner.lowClo.length);
const riskEvidence = (learner: Learner) => [
  ...learner.lowGrades.map((exam) => `${exam.title} (${score(exam.score)})`),
  ...learner.lowClo.map((clo) => `${clo.code} (${percent(clo.attainment)}, ${clo.count} lượt câu)`),
];

export function ClassAnalyticsPanel({ classId, classCode, itemView, outcomeView }: {
  classId: string; classCode: string; itemView: boolean; outcomeView: boolean;
}) {
  const { t: translateUI, locale: uiLocale } = useI18n();
  const [report, setReport] = useState<ClassAnalyticsReport>();
  const [error, setError] = useLocalizedError();
  const [reload, setReload] = useState(0);
  useEffect(() => {
    let active = true;
    setReport(undefined);
    setError('');
    void classService.getResults(classId).then((result) => { if (active) setReport(result); })
      .catch((cause) => { if (active) setError(cause, "Không thể tải phân tích của lớp."); });
    return () => { active = false; };
  }, [classId, reload]);
  if (error) return <Alert type="error" message={error} action={<Button onClick={() => setReload((value) => value + 1)}>{translateUI("Thử lại")}</Button>} />;
  if (!report) return <LoadingState label={translateUI("Đang tải dữ liệu phân tích")} />;
  return itemView ? <ItemAnalysis key={classId} report={report} classCode={classCode} /> : <LearningAnalysis report={report} classCode={classCode} outcomeView={outcomeView} />;
}

const axisText = { fontSize: 12, fill: 'var(--velica-text-secondary)' };
const gridStroke = 'var(--velica-table-row-border)';
const plot = {
  blue: 'var(--velica-primary)', muted: 'var(--velica-info-border)', amber: 'var(--velica-warning)',
  gray: 'var(--velica-neutral-border)', green: 'var(--velica-success)', red: 'var(--velica-error)',
};
const tierColors: Record<AnalyticsTier, string> = { low: plot.amber, middle: plot.blue, high: plot.green, missing: plot.gray };

function DistributionChart({ data, selected, onSelect }: {
  data: { id: AnalyticsTier; label: string; count: number }[];
  selected?: AnalyticsTier;
  onSelect: (tier: AnalyticsTier) => void;
}) {
  const { t: translateUI, locale: uiLocale } = useI18n();
  const total = data.reduce((sum, item) => sum + item.count, 0);
  const axisMax = Math.max(1, ...data.map((entry) => entry.count));
  return <figure className="class-analytics-figure" aria-label={translateUI("Phổ điểm trung bình của sinh viên")}>
    <figcaption>{translateUI('Chọn cột để lọc danh sách sinh viên theo nhóm điểm.')}</figcaption>
    <div className="class-analytics-distribution">
      {data.map(({ id, label, count }) => <button key={id} type="button"
        className="class-analytics-tier" aria-pressed={id === selected}
        aria-label={translateUI('{group}, {count}/{total} sinh viên', { group: translateUI(label), count, total })}
        onClick={() => onSelect(id)}>
        <span className="class-analytics-tier-plot">
          <span className="class-analytics-tier-value" style={{ bottom: (count / axisMax * 100) + '%' }}>{count}</span>
          <span className="class-analytics-tier-bar" style={{ height: (count / axisMax * 100) + '%', background: tierColors[id] }} />
        </span>
        <span className="class-analytics-tier-label">{translateUI(label)}</span>
      </button>)}
    </div>
  </figure>;
}

type ExamSummary = Exam & { count: number; cohortAverage: number | null };

function ExamScoreChart({ exams, cohortSize, onReview }: {
  exams: ExamSummary[]; cohortSize: number; onReview: (id: string) => void;
}) {
  const { t: translateUI, locale: uiLocale } = useI18n();
  if (!exams.length) return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={translateUI("Chưa có bài đánh giá được công bố điểm.")} />;
  return <figure className="class-analytics-figure" aria-label={translateUI("Điểm trung bình theo từng bài đánh giá")}>
    <List className="class-analytics-exam-bars" dataSource={exams}
      pagination={exams.length > 5 ? { pageSize: 5, size: 'small', showSizeChanger: false } : false}
      renderItem={(exam) => <List.Item>
        <div className="class-analytics-exam-row">
          <div className="class-analytics-exam-heading">
            <SystemTooltip title={translateUI('Phân tích câu hỏi · {exam}', { exam: exam.title })}><Button className="class-analytics-exam-link" size="small" onClick={() => onReview(exam.id)}>{exam.title}</Button></SystemTooltip>
            <strong>{exam.cohortAverage === null ? '—' : exam.cohortAverage.toFixed(2) + '/10'}</strong>
          </div>
          <div className="class-analytics-exam-track" aria-hidden="true">
            {exam.cohortAverage !== null && <div style={{ width: (exam.cohortAverage * 10) + '%' }} />}
          </div>
          <Typography.Text type="secondary">{exam.cohortAverage === null ? translateUI('Chưa có điểm trong nhóm')
            : translateUI('{count}/{total} sinh viên có điểm', { count: exam.count, total: cohortSize })}</Typography.Text>
        </div>
      </List.Item>} />
  </figure>;
}

function OutcomeChart({ outcomes, size }: { outcomes: { code: string; mastered: number; below: number; missing: number }[]; size: number }) {
  const { t: translateUI, locale: uiLocale } = useI18n();
  return <figure className="class-analytics-figure" aria-label={translateUI("Số sinh viên đạt, chưa đạt hoặc chưa có dữ liệu theo từng chuẩn")}>
    <ResponsiveContainer width="100%" height={Math.max(160, outcomes.length * 34 + 46)}>
      <BarChart data={outcomes} layout="vertical" margin={{ top: 6, right: 12, bottom: 4, left: 0 }}>
        <CartesianGrid horizontal={false} stroke={gridStroke} />
        <XAxis type="number" domain={[0, Math.max(size, 1)]} allowDecimals={false} tickLine={false} axisLine={false} tick={axisText} />
        <YAxis type="category" dataKey="code" width={54} tickLine={false} axisLine={false} tick={axisText} />
        <Tooltip />
        <Bar dataKey="mastered" name={translateUI('Đạt')} stackId="clo" fill={plot.green} maxBarSize={24} isAnimationActive={false}><LabelList dataKey="mastered" position="center" fill="#fff" formatter={(value) => Number(value) > 0 ? value : ''} /></Bar>
        <Bar dataKey="below" name={translateUI('Chưa đạt')} stackId="clo" fill={plot.amber} maxBarSize={24} isAnimationActive={false}><LabelList dataKey="below" position="center" fill="#fff" formatter={(value) => Number(value) > 0 ? value : ''} /></Bar>
        <Bar dataKey="missing" name={translateUI('Chưa có dữ liệu')} stackId="clo" fill={plot.gray} maxBarSize={24} isAnimationActive={false}><LabelList dataKey="missing" position="center" fill="var(--velica-text-primary)" formatter={(value) => Number(value) > 0 ? value : ''} /></Bar>
      </BarChart>
    </ResponsiveContainer>
    <figcaption className="class-analytics-legend">
      <span style={{ borderColor: plot.green }}>{translateUI("Đạt")}</span><span style={{ borderColor: plot.amber }}>{translateUI("Chưa đạt")}</span>
      <span style={{ borderColor: plot.gray }}>{translateUI("Chưa có dữ liệu")}</span>
    </figcaption>
  </figure>;
}


function LearningAnalysis({ report, classCode, outcomeView }: { report: ClassAnalyticsReport; classCode: string; outcomeView: boolean }) {
  const { t: translateUI, locale: uiLocale } = useI18n();
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState('');
  const [riskOnly, setRiskOnly] = useState(false);
  const [learner, setLearner] = useState<Learner>();
  const [exportOpen, setExportOpen] = useState(false);
  const [pagination, setPagination] = useState({ view: '', page: 1, size: 8 });
  const tier = report.policy.tiers.find((entry) => entry.id === params.get('tier'))?.id;
  const selectedClo = report.objectives.find((entry) => entry.code === params.get('clo'));
  const update = (name: string, value?: string) => setParams((current) => {
    const next = new URLSearchParams(current);
    if (value) next.set(name, value);
    else next.delete(name);
    return next;
  }, { replace: true });
  const pickTier = (value?: AnalyticsTier) => update('tier', tier === value ? undefined : value);
  const distribution = report.policy.tiers.map((entry) => ({
    ...entry, count: report.students.filter((student) => student.tier === entry.id).length,
  }));
  const cohort = report.students.filter((student) => !tier || student.tier === tier);
  const outcomes = report.objectives.map((objective) => {
    const data = cohort.flatMap((student) => student.clo.filter((clo) => clo.code === objective.code && clo.attainment !== null));
    const available = data.reduce((sum, entry) => sum + entry.available, 0);
    const attainment = available ? data.reduce((sum, entry) => sum + entry.earned, 0) / available : null;
    const mastered = data.filter((entry) => (entry.attainment ?? 0) >= report.policy.cloThreshold).length;
    return { ...objective, attainment, measured: data.length, mastered,
      below: data.length - mastered, missing: cohort.length - data.length };
  });
  const weakest = [...outcomes].filter((outcome) => outcome.attainment !== null && outcome.attainment < report.policy.cloThreshold)
    .sort((a, b) => (a.attainment ?? 0) - (b.attainment ?? 0) || a.code.localeCompare(b.code))[0];
  const lowestMeasured = [...outcomes].filter((outcome) => outcome.attainment !== null)
    .sort((a, b) => (a.attainment ?? 0) - (b.attainment ?? 0) || a.code.localeCompare(b.code))[0];
  const focusOutcome = weakest ?? lowestMeasured;
  const activeThreshold = percent(report.policy.cloThreshold);
  const alerts = cohort.filter(hasRisk);
  const examSummaries = report.exams.map((exam) => {
    const marks = cohort.flatMap((student) => student.history.filter((entry) => entry.id === exam.id).map((entry) => entry.score));
    return { ...exam, count: marks.length, cohortAverage: marks.length ? marks.reduce((sum, mark) => sum + mark, 0) / marks.length : null };
  });
  const needle = query.trim().toLocaleLowerCase(uiLocale);
  const visible = cohort.filter((entry) => (!riskOnly || hasRisk(entry)) &&
    (entry.name + ' ' + entry.email).toLocaleLowerCase(uiLocale).includes(needle));
  const scopeLabel = report.policy.tiers.find((entry) => entry.id === tier)?.label ?? 'Toàn lớp';
  const listView = JSON.stringify([outcomeView, tier, selectedClo?.code, riskOnly, query]);
  const measured = cohort.filter((student) => student.average !== null);
  const cohortAverage = measured.length ? measured.reduce((sum, student) => sum + (student.average ?? 0), 0) / measured.length : null;
  const selectedOutcome = outcomes.find((entry) => entry.code === selectedClo?.code);
  const relatedExams = selectedOutcome
    ? report.exams.filter((exam) => exam.items.some((item) => item.cloCodes.includes(selectedOutcome.code))) : [];

  const openItems = (assessmentId: string, clo?: string) => setParams((current) => {
    const next = new URLSearchParams(current);
    next.set('subView', 'PSYCHOMETRICS');
    next.set('assessmentId', assessmentId);
    if (clo) next.set('itemClo', clo);
    else next.delete('itemClo');
    return next;
  });

  const exportReport = () => {
    const scopedDistribution = distribution.filter((entry) => !tier || entry.id === tier);
    try {
      downloadWorkbook(classCode + '-phan-tich-hoc-tap.xml', [
        { name: translateUI('Tổng quan'), rows: [
          [translateUI('Lớp'), classCode], [translateUI('Nhóm điểm'), translateUI(scopeLabel)], [translateUI('Sinh viên trong phạm vi'), cohort.length],
          [translateUI('Sinh viên có điểm chính thức'), measured.length], [translateUI('Sinh viên có cảnh báo'), alerts.length],
          [translateUI('Điểm trung bình nhóm / 10'), cohortAverage ?? translateUI('Chưa có dữ liệu')],
          ['Bài đánh giá', 'Phiên bản đề', 'Có điểm chính thức', 'Điểm trung bình / 10'].map((label) => translateUI(label)),
          ...(examSummaries.length ? examSummaries.map((exam) =>
            [exam.title, exam.revision ?? translateUI('Chưa xác định'), exam.count + '/' + cohort.length, exam.cohortAverage ?? translateUI('Chưa có dữ liệu')])
            : [[translateUI('Chưa công bố điểm bài đánh giá nào.')]]),
        ] },
        { name: translateUI('Phổ điểm'), rows: [[translateUI('Nhóm'), translateUI('Số sinh viên')], ...scopedDistribution.map((entry) => [translateUI(entry.label), entry.count])] },
        { name: translateUI('Chuẩn đầu ra'), rows: [
          [translateUI('Ngưỡng đạt'), activeThreshold], ['CLO', 'Mô tả', 'Mức đạt', 'Có minh chứng', 'Đạt', 'Chưa đạt', 'Thiếu minh chứng'].map((label) => translateUI(label)),
          ...(outcomes.length ? outcomes.map((entry) =>
            [entry.code, entry.description, translateUI(percent(entry.attainment)), entry.measured, entry.mastered, entry.below, entry.missing])
            : [[translateUI('Lớp chưa có chuẩn đầu ra.')]]),
        ] },
        { name: translateUI('Cảnh báo'), rows: [
          ['Sinh viên', 'Email', 'Điểm trung bình / 10', 'Bằng chứng'].map((label) => translateUI(label)),
          ...(alerts.length ? alerts.map((student) => [student.name, student.email, student.average, riskEvidence(student).join(' · ')])
            : [[translateUI(measured.length ? 'Không có cảnh báo trong nhóm.' : 'Chưa có điểm chính thức để đánh giá cảnh báo.')]]),
        ] },
      ]);
      setExportOpen(false);
    } catch { message.error(translateUI("Không thể tạo báo cáo phân tích.")); }
  };

  return <div className="class-analytics">
    <div className="class-analytics-heading">
      <div>
        <Typography.Text type="secondary">{outcomeView
          ? translateUI("Mức đạt tính từ điểm từng câu đã công bố, theo trọng số gán cho CLO.")
          : translateUI("Phổ điểm dùng điểm trung bình các bài đã công bố, quy về thang 10.")}</Typography.Text>
      </div>
      <Button onClick={() => setExportOpen(true)}>{translateUI("Xuất Excel")}</Button>
    </div>
    {outcomeView && <div className="class-analytics-filters">
      <div className="class-analytics-filter-field"><label htmlFor="analytics-tier">{translateUI("Nhóm điểm")}</label>
      <Select<AnalyticsTier | 'all'> id="analytics-tier" aria-label={translateUI("Nhóm điểm")} value={tier ?? 'all'} onChange={(value) => pickTier(value === 'all' ? undefined : value)}
        options={[{ value: 'all', label: translateUI('Toàn lớp') }, ...report.policy.tiers.map(({ id, label }) => ({ value: id, label: translateUI(label) }))]} /></div>
      <div className="class-analytics-filter-field"><label htmlFor="analytics-outcome">{translateUI("Chuẩn đầu ra")}</label>
      <Select id="analytics-outcome" aria-label={translateUI("Chuẩn đầu ra")} placeholder={translateUI("Tất cả CLO")} allowClear value={selectedClo?.code}
        onChange={(value) => update('clo', value)} options={report.objectives.map(({ code }) => ({ value: code, label: code }))} /></div>
      <Typography.Text type="secondary" className="class-analytics-filter-total">{translateUI('{count} sinh viên trong nhóm', { count: cohort.length })}</Typography.Text>
    </div>}
    {!report.exams.length && <Alert type="info" message={translateUI("Lớp chưa công bố điểm bài đánh giá nào.")} />}

    {outcomeView ? <>
      <div className="class-analytics-grid">
        <Card size="small" className="velica-reading-panel" title={<h3>{translateUI("Mức đạt theo chuẩn đầu ra")}</h3>}>
          {outcomes.length ? <>
            <OutcomeChart outcomes={selectedOutcome ? [selectedOutcome] : outcomes} size={cohort.length} />
            <Typography.Text type="secondary">{translateUI("Đạt từ")} {activeThreshold}{translateUI(". Số liệu trong biểu đồ theo nhóm điểm đang chọn.")}</Typography.Text>
          </> : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={translateUI("Đề cương chưa có chuẩn đầu ra.")} />}
        </Card>
        <Card size="small" className="velica-reading-panel" title={<h3>{selectedOutcome?.code ?? (weakest ? translateUI('CLO cần ôn tập') : translateUI('CLO cần theo dõi thêm'))}</h3>}>
          {selectedOutcome ? <Space direction="vertical" size="small">
            <Typography.Text>{selectedOutcome.description}</Typography.Text>
            <Typography.Text strong>{translateUI("Mức đạt của nhóm ·")} {translateUI(percent(selectedOutcome.attainment))}</Typography.Text>
            <Typography.Text type="secondary">{selectedOutcome.mastered}/{selectedOutcome.measured} {translateUI("sinh viên có dữ liệu đạt ngưỡng")}</Typography.Text>
            {!!relatedExams.length && <Select aria-label={translateUI("Bài có câu hỏi gắn chuẩn đầu ra")} placeholder={translateUI("Xem câu hỏi theo bài")}
              options={relatedExams.map((exam) => ({ value: exam.id, label: exam.title }))}
              onChange={(examId) => openItems(examId, selectedOutcome.code)} className="class-analytics-related-exam" />}
          </Space> : focusOutcome ? <Space direction="vertical" size="small">
            <Space size={8} wrap>
              <Typography.Text strong>{focusOutcome.code} · {translateUI(percent(focusOutcome.attainment))}</Typography.Text>
              {!weakest && <Tag color="success" className="m-0">{translateUI("Đạt ngưỡng nhóm")}</Tag>}
            </Space>
            <Typography.Text>{focusOutcome.description}</Typography.Text>
            <Typography.Text type="secondary">
              {translateUI('{below}/{measured} sinh viên có dữ liệu chưa đạt ngưỡng', { below: focusOutcome.below, measured: focusOutcome.measured })}
            </Typography.Text>
            <Button onClick={() => update('clo', focusOutcome.code)}>{translateUI("Xem mức đạt của từng sinh viên")}</Button>
          </Space> : <Typography.Text type="secondary">{translateUI("Chưa có CLO đo được dưới ngưỡng trong nhóm này.")}</Typography.Text>}
        </Card>
      </div>
      <RecordTable embedded size="small" rowKey="code" dataSource={selectedOutcome ? [selectedOutcome] : outcomes}
        pagination={false} scroll={{ x: 560 }} locale={{ emptyText: translateUI('Chưa có chuẩn đầu ra.') }} columns={[
          { title: 'Chuẩn đầu ra', render: (_, row) => (
            <div className="d-flex items-start gap-2 min-w-0">
              <Button size="small" style={{ flexShrink: 0 }} onClick={() => update('clo', row.code)}>{row.code}</Button>
              {row.description && (
                <SystemTooltip title={row.description}>
                  <Typography.Text type="secondary" className="class-analytics-item-preview" style={{ fontSize: 12.5 }}>
                    {row.description}
                  </Typography.Text>
                </SystemTooltip>
              )}
            </div>
          ) },
          { title: 'Mức đạt của nhóm', width: 138, render: (_, row) => translateUI(percent(row.attainment)) },
          { title: 'Số sinh viên đạt', width: 136, render: (_, row) => row.measured
            ? translateUI('{mastered}/{measured} có dữ liệu', { mastered: row.mastered, measured: row.measured })
            : translateUI('Chưa có dữ liệu') },
          { title: 'Chưa có dữ liệu', width: 112, align: 'right', className: 'velica-table-number', dataIndex: 'missing' },
        ]} />
    </> : <>
      <div className="class-analytics-kpis">
        <div><strong>{measured.length}/{cohort.length}</strong><span>{translateUI("Có điểm chính thức")}</span></div>
        <div><strong>{cohortAverage === null ? '—' : cohortAverage.toFixed(2) + '/10'}</strong><span>{translateUI("Điểm trung bình nhóm")}</span></div>
        <Button type={riskOnly ? 'primary' : 'default'} onClick={() => setRiskOnly((value) => !value)} aria-pressed={riskOnly}
          disabled={!alerts.length && !riskOnly}><strong>{alerts.length}</strong><span>{riskOnly ? translateUI("Bỏ lọc cần hỗ trợ") : translateUI("Sinh viên cần hỗ trợ")}</span></Button>
      </div>
      <div className="class-analytics-grid class-analytics-grid--balanced">
        <Card size="small" className="velica-reading-panel" title={<h3>{translateUI("Phổ điểm toàn lớp")}</h3>}>
          {report.students.length ? <DistributionChart data={distribution} selected={tier} onSelect={pickTier} /> :
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={translateUI("Lớp chưa có sinh viên.")} />}
        </Card>
        <Card size="small" className="velica-reading-panel" title={<h3>{translateUI("Điểm trung bình theo bài")}</h3>}>
          <ExamScoreChart exams={examSummaries} cohortSize={cohort.length} onReview={(examId) => openItems(examId)} />
        </Card>
      </div>
    </>}

    <Card size="small" className="velica-reading-panel" title={<h3>{translateUI('Sinh viên')}</h3>} extra={<Tag className="m-0">{visible.length}</Tag>}>
      <div className="class-analytics-filters class-analytics-filters--plain">
        <Input.Search allowClear value={query} onChange={(event) => setQuery(event.target.value)}
          placeholder={translateUI("Tìm theo tên hoặc email")} aria-label={translateUI("Tìm sinh viên")} />
        {riskOnly && <Button onClick={() => setRiskOnly(false)}>{translateUI("Bỏ lọc cần hỗ trợ")}</Button>}
        {tier && <Tag>{scopeLabel}</Tag>}
        {outcomeView && selectedClo && <Tag>{selectedClo.code}</Tag>}
      </div>
      <RecordTable<Learner> embedded rowKey="id" dataSource={visible} size="small" scroll={{ x: 565 }}
        pagination={{ current: pagination.view === listView ? pagination.page : 1, pageSize: pagination.size,
          onChange: (page, size) => setPagination({ view: listView, page: size === pagination.size ? page : 1, size }) }}
        locale={{ emptyText: translateUI('Không có sinh viên khớp bộ lọc.') }} columns={[
          { title: 'Sinh viên', render: (_, entry) => <Button type="link" className="velica-inline-nav p-0" onClick={() => setLearner(entry)}>{entry.name}</Button> },
          { title: 'Điểm trung bình', width: 114, align: 'right', className: 'velica-table-number', render: (_, entry) => translateUI(score(entry.average)) },
          outcomeView ? { title: selectedClo?.code ?? 'Tiến độ CLO', render: (_, entry) => {
            const data = entry.clo.filter((clo) => !selectedClo || clo.code === selectedClo.code);
            return <Space wrap>{data.map((clo) => <Tag key={clo.code} color={clo.attainment === null ? 'default'
              : clo.attainment >= report.policy.cloThreshold ? 'success' : 'warning'}>{clo.code} · {translateUI(percent(clo.attainment))}</Tag>)}</Space>;
          } } : { title: 'Căn cứ cần hỗ trợ', render: (_, entry) => <Space wrap>
            {!!entry.lowGrades.length && <Tag color="warning">{translateUI("Hai bài liên tiếp dưới")} {report.policy.lowGrade}/10</Tag>}
            {entry.lowClo.map((clo) => <Tag key={clo.code} color="warning">{clo.code} · {translateUI(percent(clo.attainment))}</Tag>)}
            {!hasRisk(entry) && (entry.history.length ? '—' : translateUI("Chưa có điểm"))}
          </Space> },
        ]} />
    </Card>
    <Modal open={exportOpen} title={translateUI("Xuất báo cáo phân tích lớp")} okText={translateUI("Tải báo cáo")} cancelText={translateUI("Đóng")}
      onCancel={() => setExportOpen(false)} onOk={exportReport}>
      <Space direction="vertical">
        <Typography.Text><strong>{classCode}</strong> · {scopeLabel} · {cohort.length} {translateUI("sinh viên")}</Typography.Text>
        <Typography.Text>{translateUI("File Excel XML gồm bốn sheet: Tổng quan, Phổ điểm, Chuẩn đầu ra và Cảnh báo.")}</Typography.Text>
        <Typography.Text type="secondary">{translateUI("Báo cáo lấy toàn bộ sinh viên và chuẩn đầu ra thuộc nhóm điểm trên.")}</Typography.Text>
      </Space>
    </Modal>
    <Drawer width="min(620px, 100vw)" open={Boolean(learner)} onClose={() => setLearner(undefined)} title={learner?.name}>
      {learner && <ClassLearnerDetails key={learner.memberId} memberId={learner.memberId} outcomeView={outcomeView} />}
    </Drawer>
  </div>;
}

function ClassLearnerDetails({ memberId, outcomeView }: { memberId: string; outcomeView: boolean }) {
  const { t } = useI18n();
  const [details, setDetails] = useState<Awaited<ReturnType<typeof classService.getMemberStudentStats>>>();
  const [error, setError] = useLocalizedError();
  useEffect(() => {
    let active = true;
    void classService.getMemberStudentStats(memberId)
      .then((result) => { if (active) setDetails(result); })
      .catch((cause) => { if (active) setError(cause, "Không thể tải tiến độ sinh viên."); });
    return () => { active = false; };
  }, [memberId]);
  if (error) return <Alert type="error" message={error} />;
  if (!details) return <LoadingState label={t('Đang tải tiến độ sinh viên')} />;
  return <LearnerProgress learner={details.progress} threshold={details.cloThreshold} initialTab={outcomeView ? 'clo' : 'history'} />;
}

export function LearnerProgress({ learner, threshold, initialTab = 'history' }: { learner: Learner; threshold: number; initialTab?: 'history' | 'clo' }) {
  const { t: translateUI, locale: uiLocale } = useI18n();
  return <>
    {hasRisk(learner) && <Alert type="warning" message={translateUI("Căn cứ cần hỗ trợ")}
      description={<ul className="mb-0">{riskEvidence(learner).map((evidence) => <li key={evidence}>{evidence}</li>)}</ul>} />}
    <Tabs key={learner.id + initialTab} defaultActiveKey={initialTab} items={[
    { key: 'history', label: translateUI("Điểm đã công bố"), children: <>
      {learner.history.length > 1 && <LearnerScoreChart history={learner.history} />}
      <List dataSource={learner.history}
      locale={{ emptyText: translateUI('Sinh viên chưa có điểm chính thức trong lớp.') }} renderItem={(exam) => <List.Item>
        <List.Item.Meta title={exam.title} description={<>
          {new Date(exam.publishedAt).toLocaleDateString(uiLocale)}{exam.absent && <div>{translateUI("Vắng hoặc không nộp đã xác nhận")}</div>}
          {exam.feedback && <div>{exam.feedback}</div>}</>} />
        <Typography.Text strong>{exam.rawScore} / {exam.maxScore}</Typography.Text>
      </List.Item>} /></> },
    { key: 'clo', label: translateUI("Tiến độ CLO"), children: <List dataSource={learner.clo} locale={{ emptyText: translateUI('Chưa có chuẩn đầu ra.') }}
      renderItem={(clo) => <List.Item>
        <List.Item.Meta title={clo.code} description={clo.count ? translateUI('{count} lượt câu đã chấm · {earned}/{available} điểm quy đổi', {
          count: clo.count, earned: clo.earned.toFixed(2), available: clo.available.toFixed(2),
        }) : undefined} />
        <Tag color={clo.attainment === null ? 'default' : clo.attainment < threshold ? 'warning' : 'success'}>{translateUI(percent(clo.attainment))}</Tag>
      </List.Item>} /> },
    ]} />
  </>;
}

function LearnerScoreChart({ history }: { history: Learner['history'] }) {
  const { t: translateUI, locale: uiLocale } = useI18n();
  const chronological = [...history].reverse();
  const data = chronological.map((exam, index) => ({ ...exam, order: index + 1 }));
  return <figure className="class-analytics-figure" aria-label={translateUI('Biểu đồ tiến độ điểm của sinh viên')}>
    <figcaption>{translateUI("Điểm chính thức theo thứ tự công bố · thang 10")}</figcaption>
    <ResponsiveContainer width="100%" height={190}>
      <LineChart data={data} margin={{ top: 12, right: 18, bottom: 4, left: 0 }}>
        <CartesianGrid vertical={false} stroke={gridStroke} />
        <XAxis dataKey="order" tickFormatter={(value) => translateUI('Lần') + ' ' + value} axisLine={false} tickLine={false} tick={axisText} />
        <YAxis domain={[0, 10]} ticks={[0, 2, 4, 6, 8, 10]} width={28} axisLine={false} tickLine={false} tick={axisText} />
        <Tooltip labelFormatter={(order) => data.find((point) => point.order === Number(order))?.title ?? String(order)}
          formatter={(value) => [Number(value).toFixed(2) + '/10', translateUI('Điểm chính thức')]} />
        <Line dataKey="score" stroke={plot.blue} strokeWidth={3} dot={{ r: 4, fill: plot.blue }}
          activeDot={{ r: 6 }} isAnimationActive={false} />
      </LineChart>
    </ResponsiveContainer>
  </figure>;
}

type AnalyzedItem = Exam['items'][number];
type ItemPoint = { p: number; d: number; count: number; items: AnalyzedItem[] };

function ItemQualityChart({ items, onSelect }: { items: AnalyzedItem[]; onSelect: (point: ItemPoint) => void }) {
  const { t: translateUI, locale: uiLocale } = useI18n();
  const groups = new Map<string, ItemPoint>();
  for (const item of items) {
    const { difficulty, discrimination } = item;
    if (difficulty === null || discrimination === null) continue;
    const key = difficulty + ':' + discrimination;
    const point = groups.get(key);
    if (point) {
      point.items.push(item);
      point.count += 1;
    } else groups.set(key, { p: difficulty, d: discrimination, count: 1, items: [item] });
  }
  const points = [...groups.values()];
  return <Card size="small" className="velica-reading-panel" title={<h3>{translateUI("Độ khó và độ phân biệt của câu hỏi")}</h3>}>
    {points.length ? <figure className="class-analytics-figure" aria-label={translateUI("Biểu đồ phân tán P và D theo câu hỏi")}>
      <figcaption><strong>P</strong> {translateUI("cao nghĩa là câu dễ hơn.")} <strong>D</strong> {translateUI("âm là dấu hiệu nên rà soát câu. Một điểm có thể đại diện cho nhiều câu cùng chỉ số.")}</figcaption>
      <ResponsiveContainer width="100%" height={316}>
        <ScatterChart margin={{ top: 20, right: 28, bottom: 28, left: 16 }}>
          <CartesianGrid stroke={gridStroke} />
          <XAxis type="number" dataKey="p" name={translateUI('Độ khó (P)')} domain={[0, 1]} ticks={[0, 0.25, 0.5, 0.75, 1]}
            padding={{ left: 12, right: 12 }}
            tick={axisText} label={{ value: translateUI("Độ khó (P)"), position: 'bottom', offset: 8, fill: axisText.fill }} />
          <YAxis type="number" dataKey="d" name={translateUI('Độ phân biệt (D)')} domain={[-1, 1]} ticks={[-1, -0.5, 0, 0.5, 1]}
            padding={{ top: 12, bottom: 12 }}
            width={72} tick={axisText} label={{ value: translateUI("Độ phân biệt (D)"), angle: -90, position: 'insideLeft', offset: 0, style: { textAnchor: 'middle' }, fill: axisText.fill }} />
          <ZAxis dataKey="count" range={[86, 200]} />
          <ReferenceLine y={0} stroke="var(--velica-text-muted)" strokeDasharray="5 4" />
          <Tooltip content={({ active, payload }) => {
            const point = payload?.[0]?.payload as ItemPoint | undefined;
            return active && point ? <div className="class-analytics-tooltip">
              <strong>{point.items.map((item) => 'Câu ' + item.number).join(', ')}</strong>
              <span>P {point.p.toFixed(2)} · D {point.d.toFixed(2)}</span>
              <span>{point.items[0].sampleSize} {translateUI("bài đủ điều kiện")}</span>
            </div> : null;
          }} />
          <Scatter data={points} name={translateUI('Câu hỏi')} isAnimationActive={false} onClick={(point) => onSelect(point.payload as ItemPoint)}
            className="class-analytics-scatter">
            {points.map((point) => <Cell key={point.p + ':' + point.d} fill={point.d < 0 ? plot.red : plot.blue}
              stroke="var(--velica-bg-surface)" strokeWidth={1.5} />)}
          </Scatter>
        </ScatterChart>
      </ResponsiveContainer>
      <div className="class-analytics-legend">
        <span style={{ borderColor: plot.blue }}>{translateUI("D từ 0 trở lên")}</span>
        <span style={{ borderColor: plot.red }}>{translateUI("D âm · cần rà soát")}</span>
      </div>
    </figure> : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE}
      description={items.length ? translateUI("Các câu trong phạm vi này chưa có đủ mẫu để vẽ P và D.") : translateUI("Không có câu hỏi khớp bộ lọc.")} />}
  </Card>;
}

function ItemAnalysis({ report, classCode }: { report: ClassAnalyticsReport; classCode: string }) {
  const { t: translateUI, locale: uiLocale } = useI18n();
  const [params, setParams] = useSearchParams();
  const requested = params.get('assessmentId');
  const selected = requested ? report.exams.find((exam) => exam.id === requested) : report.exams[0];
  const clo = params.get('itemClo');
  const [filter, setFilter] = useState('all');
  const [item, setItem] = useState<AnalyzedItem>();
  const [point, setPoint] = useState<ItemPoint>();
  const items = (selected?.items ?? []).filter((row) => (!clo || row.cloCodes.includes(clo)) &&
    (filter === 'all' || (filter === 'review' ? (row.discrimination !== null && row.discrimination < 0) : row.difficulty === null)));
  const pointItems = point ? items.filter((row) => point.items.some((entry) => row.id === entry.id)) : [];
  const negative = items.filter((row) => row.discrimination !== null && row.discrimination < 0).length;
  const missing = items.filter((row) => row.difficulty === null).length;
  return <Space direction="vertical" size="middle" className="w-100 class-analytics-item">
    <Space wrap>
      <Select aria-label={translateUI("Bài đánh giá")} placeholder={translateUI("Chọn bài đã công bố")} value={selected?.id} style={{ width: 'min(100%, 340px)', minWidth: 'min(230px, 100%)' }}
        options={report.exams.map((exam) => ({ value: exam.id, label: exam.title }))} onChange={(value) => {
          setItem(undefined); setPoint(undefined);
          setParams((current) => {
            const next = new URLSearchParams(current);
            next.set('assessmentId', value);
            next.delete('itemClo');
            return next;
          });
        }} />
      <Select aria-label={translateUI("Lọc câu hỏi")} value={filter} onChange={(value) => { setFilter(value); setPoint(undefined); }} options={[
        { value: 'all', label: translateUI("Tất cả câu") }, { value: 'review', label: translateUI("Độ phân biệt âm") }, { value: 'missing', label: translateUI("Thiếu cỡ mẫu") },
      ]} />
      {clo && <Button size="small" onClick={() => setParams((current) => {
        const next = new URLSearchParams(current); next.delete('itemClo'); return next;
      }, { replace: true })}>{translateUI("Bỏ lọc")} {clo}</Button>}
    </Space>
    {!selected ? <Empty description={requested ? translateUI("Bài này chưa có điểm chính thức hoặc nằm ngoài lớp.") : translateUI("Chưa có bài đánh giá được công bố điểm.")} /> : <>
      <Alert type="info" message={translateUI("{name} · Công bố ngày {date}{version}", { name: classCode, date: new Date(selected.publishedAt).toLocaleDateString(uiLocale), version: selected.revision === undefined ? '' : translateUI(' · Phiên bản đề {version}', { version: selected.revision }) })}
        description={translateUI("P và D dùng toàn bộ bài chấm đủ điều kiện của lớp cho đề đã chọn, tối thiểu {count} bài. P là tỷ lệ đúng cho câu chấm đúng/sai hoặc điểm chuẩn hóa trung bình cho câu chấm theo mức điểm.", { count: report.policy.minimumItemSample })} />
      <div className="class-analytics-kpis">
        <div><strong>{items.length - missing}/{items.length}</strong><span>{translateUI("Có chỉ số P và D")}</span></div>
        <div><strong>{negative}</strong><span>{translateUI("Câu có độ phân biệt âm")}</span></div>
        <div><strong>{missing}</strong><span>{translateUI("Câu thiếu mẫu")}</span></div>
      </div>
      <ItemQualityChart items={items} onSelect={(selectedPoint) => {
        if (selectedPoint.items.length === 1) { setPoint(undefined); setItem(selectedPoint.items[0]); }
        else setPoint(selectedPoint);
      }} />
      {pointItems.length > 1 && <div className="class-analytics-point-actions">
        <Typography.Text strong>{translateUI("Các câu tại P")} {point?.p.toFixed(2)} · D {point?.d.toFixed(2)}</Typography.Text>
        <Space wrap>{pointItems.map((row) => <Button size="small" key={row.id} onClick={() => setItem(row)}>{translateUI("Câu") + " "}{row.number}</Button>)}
          <Button type="text" size="small" onClick={() => setPoint(undefined)}>{translateUI("Đóng nhóm câu")}</Button>
        </Space>
      </div>}
      <RecordTable embedded key={selected.id} rowKey="id" size="small" dataSource={items} pagination={{ defaultPageSize: 8 }} scroll={{ x: 660 }}
        locale={{ emptyText: translateUI('Không có câu hỏi khớp bộ lọc.') }} columns={[
          { title: 'Câu hỏi', render: (_, row) => <div className="class-analytics-item-cell">
            <Button type="link" size="small" className="velica-inline-nav d-block p-0" onClick={() => setItem(row)}>{translateUI("Câu") + " "}{row.number}</Button>
            <div className="class-analytics-item-preview"><MathRenderer content={row.content} /></div>
          </div> },
          { title: 'CLO', width: 92, render: (_, row) => row.cloCodes.join(', ') || translateUI('Chưa gắn') },
          { title: 'Cỡ mẫu', width: 76, align: 'right', className: 'velica-table-number', dataIndex: 'sampleSize' },
          { title: 'Độ khó (P)', key: 'difficulty', width: 96, align: 'right', render: (_, row) => row.difficulty?.toFixed(2) ?? translateUI('Thiếu mẫu') },
          { title: 'Độ phân biệt (D)', key: 'discrimination', width: 122, align: 'right', render: (_, row) => row.discrimination === null ? translateUI('Thiếu mẫu') :
            <Tag color={row.discrimination < 0 ? 'warning' : 'default'}>{row.discrimination.toFixed(2)}</Tag> },
        ]} />
    </>}
    <Drawer open={Boolean(item)} onClose={() => setItem(undefined)} width="min(650px, 100vw)" title={translateUI("Câu {number}", { number: item?.number ?? '' })}>
      {item && <Space direction="vertical" className="w-100">
        <MathRenderer content={item.content} />
        {item.imageUrl && <img src={item.imageUrl} alt={translateUI('Ảnh minh họa câu hỏi')} style={{ maxWidth: '100%', maxHeight: 360, objectFit: 'contain' }} />}
        <Space wrap>
          <Tag>{item.sampleSize} {translateUI("bài đủ điều kiện")}</Tag>
          <Tag>{item.cloCodes.join(', ') || translateUI("Chưa gắn CLO")}</Tag>
          <Tag>P {item.difficulty?.toFixed(2) ?? translateUI('Thiếu mẫu')}</Tag>
          <Tag color={item.discrimination !== null && item.discrimination < 0 ? 'warning' : 'default'}>D {item.discrimination?.toFixed(2) ?? translateUI('Thiếu mẫu')}</Tag>
        </Space>
        {item.discrimination !== null && item.discrimination < 0 && <Alert type="warning" message={translateUI("Rà soát cách diễn đạt, đáp án và phương án nhiễu của câu này.")} />}
        {item.choices.length > 0 && item.sampleSize > 0 && <>
          <figure className="class-analytics-figure w-100" aria-label={translateUI("Biểu đồ tỷ lệ chọn phương án")}>
            <ResponsiveContainer width="100%" height={Math.max(155, item.choices.length * 29 + 30)}>
              <BarChart data={item.choices.map((choice, index) => ({ ...choice, label: String.fromCharCode(65 + index),
                rate: Math.round(choice.count / item.sampleSize * 100) }))} layout="vertical" margin={{ right: 12 }}>
                <CartesianGrid horizontal={false} stroke={gridStroke} />
                <XAxis type="number" domain={[0, 100]} tickFormatter={(value) => value + '%'} tick={axisText} />
                <YAxis type="category" dataKey="label" tick={axisText} width={28} />
                <Tooltip formatter={(value) => [value + '%', translateUI('Tỷ lệ chọn')]} />
                <Bar dataKey="rate" maxBarSize={20} isAnimationActive={false}>
                  {item.choices.map((choice) => <Cell key={choice.id} fill={choice.correct ? plot.green : plot.muted} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </figure>
          <List header={translateUI("Tỷ lệ chọn phương án")} dataSource={item.choices} renderItem={(choice, index) => <List.Item>
            <List.Item.Meta title={<MathRenderer content={String.fromCharCode(65 + index) + '. ' + choice.text} />} description={choice.correct ? translateUI("Đáp án đúng") : translateUI("Phương án nhiễu")} />
            <Typography.Text>{choice.count}/{item.sampleSize} · {translateUI(percent(choice.count / item.sampleSize))}</Typography.Text>
          </List.Item>} />
          <Typography.Text type="secondary">{translateUI("Không chọn hoặc không xác định ·")} {item.unansweredCount}/{item.sampleSize}</Typography.Text>
        </>}
      </Space>}
    </Drawer>
  </Space>;
}
