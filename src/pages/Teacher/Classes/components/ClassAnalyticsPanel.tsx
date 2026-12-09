import { useEffect, useState } from 'react';
import { Alert, Button, Card, Drawer, Empty, Input, List, Select, Space, Spin, Table, Tabs, Tag, Typography, message } from 'antd';
import { Bar, BarChart, CartesianGrid, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useSearchParams } from 'react-router-dom';
import { classService } from '../../../../api/services';
import { MathRenderer } from '../../../../components/velica/MathRenderer/MathRenderer';
import { downloadWorkbook } from '../../../../components/velica/downloadWorkbook';
import type { AnalyticsTier, ClassAnalyticsReport } from '../../../../domain/classAnalytics';
import { CLO_MASTERY_THRESHOLD } from '../../../../domain/classAnalytics';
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
  const [report, setReport] = useState<ClassAnalyticsReport>();
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  useEffect(() => {
    let active = true;
    setReport(undefined);
    setError('');
    void classService.getResults(classId).then((result) => { if (active) setReport(result); })
      .catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : 'Không thể tải phân tích của lớp.'); });
    return () => { active = false; };
  }, [classId, reload]);
  if (error) return <Alert type="error" showIcon message={error} action={<Button onClick={() => setReload((value) => value + 1)}>Thử lại</Button>} />;
  if (!report) return <Spin aria-label="Đang tải dữ liệu phân tích" />;
  return itemView ? <ItemAnalysis report={report} /> : <LearningAnalysis report={report} classCode={classCode} outcomeView={outcomeView} />;
}

const axisText = { fontSize: 12, fill: '#475569' };
const tierNames: Record<AnalyticsTier, string> = { low: '< 4', middle: '4 – < 7', high: '≥ 7', missing: 'Chưa có điểm' };
const plot = { blue: '#176b87', muted: '#a4becb', amber: '#a65a15', gray: '#cbd5e1', green: '#197252' };

function DistributionChart({ data, selected }: {
  data: { id: AnalyticsTier; label: string; count: number }[];
  selected?: AnalyticsTier;
}) {
  return <figure className="class-analytics-figure" aria-label="Số sinh viên theo nhóm điểm">
    <ResponsiveContainer width="100%" height={225}>
      <BarChart data={data} margin={{ top: 22, right: 8, bottom: 4, left: 0 }}>
        <CartesianGrid vertical={false} stroke="#e7edf2" />
        <XAxis dataKey="id" tickFormatter={(id: AnalyticsTier) => tierNames[id]} axisLine={false} tickLine={false} tick={axisText} />
        <YAxis allowDecimals={false} axisLine={false} tickLine={false} width={30} tick={axisText} />
        <Tooltip labelFormatter={(id) => data.find((entry) => entry.id === id)?.label ?? id}
          formatter={(value) => [value, 'Sinh viên']} />
        <Bar dataKey="count" radius={[5, 5, 0, 0]} maxBarSize={54} isAnimationActive={false}>
          {data.map(({ id }) => <Cell key={id} fill={selected && id !== selected ? plot.muted : id === 'missing' ? plot.gray : plot.blue} />)}
          <LabelList dataKey="count" position="top" fill="#334155" fontSize={12} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
    <figcaption>{data.map((entry) => entry.label + ' · ' + entry.count).join(' / ')}</figcaption>
  </figure>;
}

type ExamSummary = Exam & { count: number; cohortAverage: number | null };

function ExamScoreChart({ exams, onReview }: { exams: ExamSummary[]; onReview: (id: string) => void }) {
  const [selected, setSelected] = useState<string>();
  const visibleExams = exams.filter((exam) => exam.cohortAverage !== null).slice(0, 5);
  const bars = visibleExams.map((exam, index) => ({
    ...exam, label: 'Bài ' + (index + 1), displayScore: exam.cohortAverage?.toFixed(2),
  }));
  return <>
    {bars.length ? <figure className="class-analytics-figure" aria-label="Điểm trung bình theo bài đánh giá">
      <ResponsiveContainer width="100%" height={225}>
        <BarChart data={bars} layout="vertical" margin={{ top: 4, right: 32, left: 2, bottom: 4 }}>
          <CartesianGrid horizontal={false} stroke="#e7edf2" />
          <XAxis type="number" domain={[0, 10]} ticks={[0, 2, 4, 6, 8, 10]} axisLine={false} tickLine={false} tick={axisText} />
          <YAxis type="category" width={52} dataKey="label" axisLine={false} tickLine={false} tick={axisText} />
          <Tooltip labelFormatter={(label) => {
            const exam = bars.find((entry) => entry.label === label);
            return exam ? exam.title + ' · ' + exam.count + ' có điểm' : label;
          }} formatter={(value) => [Number(value).toFixed(2) + '/10', 'Trung bình']} />
          <Bar dataKey="cohortAverage" fill={plot.blue} radius={[0, 5, 5, 0]} maxBarSize={30} isAnimationActive={false}>
            <LabelList dataKey="displayScore" position="right" fill="#334155" fontSize={12} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
      <figcaption>{bars.map((exam) => <div key={exam.id}><strong>{exam.label}</strong> {exam.title} · {exam.count} có điểm</div>)}</figcaption>
    </figure> : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Nhóm này chưa có điểm bài đánh giá." />}
    {!!exams.length && <Space wrap className="mt-2">
      <Select aria-label="Chọn bài để xem câu hỏi" placeholder="Chọn bài để xem câu hỏi" value={selected}
        onChange={setSelected} options={exams.map((exam) => ({ value: exam.id, label: exam.title }))} />
      <Button disabled={!selected} onClick={() => { if (selected) onReview(selected); }}>Xem câu hỏi</Button>
    </Space>}
  </>;
}

function OutcomeChart({ outcomes, size }: { outcomes: { code: string; mastered: number; below: number; missing: number }[]; size: number }) {
  return <figure className="class-analytics-figure" aria-label="Số sinh viên đạt, chưa đạt hoặc chưa có dữ liệu theo từng chuẩn">
    <ResponsiveContainer width="100%" height={Math.max(160, outcomes.length * 34 + 46)}>
      <BarChart data={outcomes} layout="vertical" margin={{ top: 6, right: 12, bottom: 4, left: 0 }}>
        <CartesianGrid horizontal={false} stroke="#e7edf2" />
        <XAxis type="number" domain={[0, Math.max(size, 1)]} allowDecimals={false} tickLine={false} axisLine={false} tick={axisText} />
        <YAxis type="category" dataKey="code" width={54} tickLine={false} axisLine={false} tick={axisText} />
        <Tooltip />
        <Bar dataKey="mastered" name="Đạt" stackId="clo" fill={plot.green} isAnimationActive={false} />
        <Bar dataKey="below" name="Chưa đạt" stackId="clo" fill={plot.amber} isAnimationActive={false} />
        <Bar dataKey="missing" name="Chưa có dữ liệu" stackId="clo" fill={plot.gray} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
    <figcaption className="class-analytics-legend">
      <span style={{ borderColor: plot.green }}>Đạt</span><span style={{ borderColor: plot.amber }}>Chưa đạt</span>
      <span style={{ borderColor: plot.gray }}>Chưa có dữ liệu</span>
    </figcaption>
  </figure>;
}


function LearningAnalysis({ report, classCode, outcomeView }: { report: ClassAnalyticsReport; classCode: string; outcomeView: boolean }) {
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState('');
  const [riskOnly, setRiskOnly] = useState(false);
  const [learner, setLearner] = useState<Learner>();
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
  const activeThreshold = percent(report.policy.cloThreshold);
  const alerts = cohort.filter(hasRisk);
  const examSummaries = report.exams.map((exam) => {
    const marks = cohort.flatMap((student) => student.history.filter((entry) => entry.id === exam.id).map((entry) => entry.score));
    return { ...exam, count: marks.length, cohortAverage: marks.length ? marks.reduce((sum, mark) => sum + mark, 0) / marks.length : null };
  });
  const needle = query.trim().toLocaleLowerCase('vi-VN');
  const visible = cohort.filter((entry) => (!riskOnly || hasRisk(entry)) &&
    (entry.name + ' ' + entry.email).toLocaleLowerCase('vi-VN').includes(needle));
  const scopeLabel = report.policy.tiers.find((entry) => entry.id === tier)?.label ?? 'Toàn lớp';
  const measured = cohort.filter((student) => student.average !== null);
  const cohortAverage = measured.length ? measured.reduce((sum, student) => sum + (student.average ?? 0), 0) / measured.length : null;
  const selectedOutcome = outcomes.find((entry) => entry.code === selectedClo?.code);
  const relatedExam = selectedOutcome && report.exams.find((exam) => exam.items.some((item) => item.cloCodes.includes(selectedOutcome.code)));

  const openItems = (assessmentId: string, clo?: string) => setParams((current) => {
    const next = new URLSearchParams(current);
    next.set('subView', 'PSYCHOMETRICS');
    next.set('assessmentId', assessmentId);
    if (clo) next.set('itemClo', clo);
    else next.delete('itemClo');
    return next;
  });

  const exportReport = () => {
    try {
      downloadWorkbook(classCode + '-phan-tich-hoc-tap.xml', [
        { name: 'Tổng quan', rows: [['Lớp', classCode], ['Phạm vi', scopeLabel], ['Sinh viên', cohort.length],
          ['Sinh viên có cảnh báo', alerts.length], ['Bài đã công bố', report.exams.length],
          ['Bài đánh giá', 'Có điểm chính thức', 'Điểm trung bình / 10'],
          ...examSummaries.map((exam) => [exam.title, exam.count + '/' + cohort.length, exam.cohortAverage ?? 'Chưa có dữ liệu'])] },
        { name: 'Phổ điểm', rows: [['Nhóm', 'Số sinh viên'], ...distribution.filter((entry) => !tier || entry.id === tier).map((entry) => [entry.label, entry.count])] },
        { name: 'Chuẩn đầu ra', rows: [['CLO', 'Mô tả', 'Mức đạt', 'Có dữ liệu', 'Số đạt'],
          ...outcomes.map((entry) => [entry.code, entry.description, percent(entry.attainment), entry.measured, entry.mastered])] },
        { name: 'Cảnh báo', rows: [['Sinh viên', 'Email', 'Điểm trung bình / 10', 'Bằng chứng'],
          ...alerts.map((student) => [student.name, student.email, student.average, riskEvidence(student).join(' · ')])] },
      ]);
    } catch { message.error('Không thể tạo báo cáo phân tích.'); }
  };

  return <div className="class-analytics">
    <div className="class-analytics-heading">
      <div>
        <Typography.Title level={4}>{outcomeView ? 'Chuẩn đầu ra' : 'Kết quả học tập'}</Typography.Title>
        <Typography.Text type="secondary">{outcomeView
          ? 'Mức đạt tính từ điểm từng câu đã công bố, theo trọng số gán cho CLO.'
          : 'Phổ điểm dùng điểm trung bình các bài đã công bố, quy về thang 10.'}</Typography.Text>
      </div>
      <Button onClick={exportReport}>Xuất báo cáo</Button>
    </div>
    <div className="class-analytics-filters">
      <label htmlFor="analytics-tier">Nhóm điểm</label>
      <Select<AnalyticsTier | 'all'> id="analytics-tier" aria-label="Nhóm điểm" value={tier ?? 'all'} onChange={(value) => pickTier(value === 'all' ? undefined : value)}
        options={[{ value: 'all', label: 'Toàn lớp' }, ...report.policy.tiers.map(({ id, label }) => ({ value: id, label }))]} />
      {outcomeView && <>
        <label htmlFor="analytics-outcome">Chuẩn đầu ra</label>
        <Select id="analytics-outcome" aria-label="Chuẩn đầu ra" placeholder="Tất cả CLO" allowClear value={selectedClo?.code}
          onChange={(value) => update('clo', value)} options={report.objectives.map(({ code }) => ({ value: code, label: code }))} />
      </>}
      <Typography.Text type="secondary">{cohort.length} sinh viên trong nhóm</Typography.Text>
    </div>
    {!report.exams.length && <Alert showIcon type="info" message="Lớp chưa công bố điểm bài đánh giá nào." />}

    {outcomeView ? <>
      <div className="class-analytics-grid">
        <Card size="small" title="Số sinh viên theo mức đạt">
          {outcomes.length ? <>
            <OutcomeChart outcomes={outcomes} size={cohort.length} />
            <Typography.Text type="secondary">Đạt từ {activeThreshold}. Số liệu trong biểu đồ theo nhóm điểm đang chọn.</Typography.Text>
          </> : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Đề cương chưa có chuẩn đầu ra." />}
        </Card>
        <Card size="small" title={selectedOutcome ? selectedOutcome.code : 'CLO cần ôn tập'}>
          {selectedOutcome ? <Space direction="vertical" size="small">
            <Typography.Text>{selectedOutcome.description}</Typography.Text>
            <Typography.Text strong>Mức đạt của nhóm · {percent(selectedOutcome.attainment)}</Typography.Text>
            <Typography.Text type="secondary">{selectedOutcome.mastered}/{selectedOutcome.measured} sinh viên có dữ liệu đạt ngưỡng</Typography.Text>
            {relatedExam && <Button onClick={() => openItems(relatedExam.id, selectedOutcome.code)}>Xem câu hỏi tương ứng</Button>}
          </Space> : weakest ? <Space direction="vertical" size="small">
            <Typography.Text strong>{weakest.code} · {percent(weakest.attainment)}</Typography.Text>
            <Typography.Text>{weakest.description}</Typography.Text>
            <Button onClick={() => update('clo', weakest.code)}>Xem mức đạt của từng sinh viên</Button>
          </Space> : <Typography.Text type="secondary">Chưa có CLO đo được dưới ngưỡng trong nhóm này.</Typography.Text>}
        </Card>
      </div>
      <Table size="small" rowKey="code" dataSource={selectedOutcome ? [selectedOutcome] : outcomes}
        pagination={false} scroll={{ x: 570 }} locale={{ emptyText: 'Chưa có chuẩn đầu ra.' }} columns={[
          { title: 'Chuẩn đầu ra', render: (_, row) => <Button type="link" className="p-0" onClick={() => update('clo', row.code)}>{row.code}</Button> },
          { title: 'Mức đạt từ điểm từng câu', render: (_, row) => percent(row.attainment) },
          { title: 'Số sinh viên đạt', render: (_, row) => row.measured ? row.mastered + '/' + row.measured + ' có dữ liệu' : 'Chưa có dữ liệu' },
          { title: 'Chưa có dữ liệu', dataIndex: 'missing' },
        ]} />
    </> : <>
      <div className="class-analytics-kpis">
        <div><strong>{measured.length}/{cohort.length}</strong><span>Có điểm chính thức</span></div>
        <div><strong>{cohortAverage === null ? '—' : cohortAverage.toFixed(2) + '/10'}</strong><span>Điểm trung bình nhóm</span></div>
        <Button type={riskOnly ? 'primary' : 'default'} onClick={() => setRiskOnly((value) => !value)} aria-pressed={riskOnly}
          disabled={!alerts.length && !riskOnly}><strong>{alerts.length}</strong><span>{riskOnly ? 'Bỏ lọc cần hỗ trợ' : 'Sinh viên cần hỗ trợ'}</span></Button>
      </div>
      <div className="class-analytics-grid class-analytics-grid--balanced">
        <Card size="small" title="Phổ điểm toàn lớp">
          {report.students.length ? <DistributionChart data={distribution} selected={tier} /> :
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Lớp chưa có sinh viên." />}
        </Card>
        <Card size="small" title="Điểm theo bài đánh giá">
          <ExamScoreChart exams={examSummaries} onReview={(examId) => openItems(examId)} />
        </Card>
      </div>
    </>}

    <Card size="small" title={'Sinh viên · ' + visible.length}>
      <div className="class-analytics-filters class-analytics-filters--plain">
        <Input.Search allowClear value={query} onChange={(event) => setQuery(event.target.value)}
          placeholder="Tìm theo tên hoặc email" aria-label="Tìm sinh viên" />
        {riskOnly && <Button onClick={() => setRiskOnly(false)}>Bỏ lọc cần hỗ trợ</Button>}
        {outcomeView && selectedClo && <Tag>{selectedClo.code}</Tag>}
      </div>
      <Table<Learner> key={String(outcomeView) + tier + selectedClo?.code + riskOnly + query} rowKey="id" dataSource={visible} size="small"
        scroll={{ x: 560 }} pagination={{ pageSize: 8 }} locale={{ emptyText: 'Không có sinh viên khớp bộ lọc.' }} columns={[
          { title: 'Sinh viên', render: (_, entry) => <Button type="link" className="p-0" onClick={() => setLearner(entry)}>{entry.name}</Button> },
          { title: 'Điểm trung bình', render: (_, entry) => score(entry.average) },
          outcomeView ? { title: selectedClo?.code ?? 'Tiến độ CLO', render: (_, entry) => {
            const data = entry.clo.filter((clo) => !selectedClo || clo.code === selectedClo.code);
            return <Space wrap>{data.map((clo) => <Tag key={clo.code} color={clo.attainment === null ? 'default'
              : clo.attainment >= report.policy.cloThreshold ? 'success' : 'warning'}>{clo.code} · {percent(clo.attainment)}</Tag>)}</Space>;
          } } : { title: 'Căn cứ cần hỗ trợ', render: (_, entry) => <Space wrap>
            {!!entry.lowGrades.length && <Tag color="warning">Hai bài liên tiếp dưới {report.policy.lowGrade}/10</Tag>}
            {entry.lowClo.map((clo) => <Tag key={clo.code} color="warning">{clo.code} · {percent(clo.attainment)}</Tag>)}
            {!hasRisk(entry) && (entry.history.length ? '—' : 'Chưa có điểm')}
          </Space> },
        ]} />
    </Card>
    <Drawer width="min(620px, 100vw)" open={Boolean(learner)} onClose={() => setLearner(undefined)} title={learner?.name}>
      {learner && <LearnerProgress learner={learner} initialTab={outcomeView ? 'clo' : 'history'} />}
    </Drawer>
  </div>;
}

export function LearnerProgress({ learner, initialTab = 'history' }: { learner: Learner; initialTab?: 'history' | 'clo' }) {
  return <>
    {hasRisk(learner) && <Alert type="warning" showIcon message="Căn cứ cần hỗ trợ"
      description={<ul className="mb-0">{riskEvidence(learner).map((evidence) => <li key={evidence}>{evidence}</li>)}</ul>} />}
    <Tabs key={learner.id + initialTab} defaultActiveKey={initialTab} items={[
    { key: 'history', label: 'Điểm đã công bố', children: <List dataSource={learner.history}
      locale={{ emptyText: 'Sinh viên chưa có điểm chính thức trong lớp.' }} renderItem={(exam) => <List.Item>
        <List.Item.Meta title={exam.title} description={<>
          {new Date(exam.publishedAt).toLocaleDateString('vi-VN')}{exam.absent && <div>Vắng hoặc không nộp đã xác nhận</div>}
          {exam.feedback && <div>{exam.feedback}</div>}</>} />
        <Typography.Text strong>{exam.rawScore} / {exam.maxScore}</Typography.Text>
      </List.Item>} /> },
    { key: 'clo', label: 'Tiến độ CLO', children: <List dataSource={learner.clo} locale={{ emptyText: 'Chưa có chuẩn đầu ra.' }}
      renderItem={(clo) => <List.Item>
        <List.Item.Meta title={clo.code} description={clo.count ? clo.count + ' lượt câu đã chấm · ' + clo.earned.toFixed(2) + '/' + clo.available.toFixed(2) + ' điểm quy đổi' : undefined} />
        <Tag color={clo.attainment === null ? 'default' : clo.attainment < CLO_MASTERY_THRESHOLD ? 'warning' : 'success'}>{percent(clo.attainment)}</Tag>
      </List.Item>} /> },
    ]} />
  </>;
}

function ItemAnalysis({ report }: { report: ClassAnalyticsReport }) {
  const [params, setParams] = useSearchParams();
  const requested = params.get('assessmentId');
  const selected = requested ? report.exams.find((exam) => exam.id === requested) : report.exams[0];
  const clo = params.get('itemClo');
  const [filter, setFilter] = useState('all');
  const [item, setItem] = useState<Exam['items'][number]>();
  const items = (selected?.items ?? []).filter((row) => (!clo || row.cloCodes.includes(clo)) &&
    (filter === 'all' || (filter === 'review' ? (row.discrimination !== null && row.discrimination < 0) : row.difficulty === null)));
  return <Space direction="vertical" size="middle" className="w-100">
    <div><Typography.Title level={4} className="mb-1">Chất lượng câu hỏi</Typography.Title>
      <Typography.Text type="secondary">P cao cho thấy câu dễ hơn. D âm cho thấy nhóm điểm thấp làm tốt hơn nhóm điểm cao.</Typography.Text></div>
    <Space wrap>
      <Select aria-label="Bài đánh giá" placeholder="Chọn bài đã công bố" value={selected?.id} style={{ width: 'min(100%, 340px)', minWidth: 230 }}
        options={report.exams.map((exam) => ({ value: exam.id, label: exam.title }))} onChange={(value) => setParams((current) => {
          const next = new URLSearchParams(current); next.set('assessmentId', value); return next;
        })} />
      <Select aria-label="Lọc câu hỏi" value={filter} onChange={setFilter} options={[
        { value: 'all', label: 'Tất cả câu' }, { value: 'review', label: 'Độ phân biệt âm' }, { value: 'missing', label: 'Thiếu cỡ mẫu' },
      ]} />
      {clo && <Button size="small" onClick={() => setParams((current) => {
        const next = new URLSearchParams(current); next.delete('itemClo'); return next;
      }, { replace: true })}>Bỏ lọc {clo}</Button>}
    </Space>
    {!selected ? <Empty description={requested ? 'Bài này chưa có điểm chính thức hoặc nằm ngoài lớp.' : 'Chưa có bài đánh giá được công bố điểm.'} /> : <>
      <Alert type="info" showIcon message={`Công bố ngày ${new Date(selected.publishedAt).toLocaleDateString('vi-VN')}${selected.revision === undefined ? '' : ` · Phiên bản đề ${selected.revision}`}`}
        description={`P và D cần ít nhất ${report.policy.minimumItemSample} bài chấm đầy đủ. Cỡ mẫu hiển thị là số bài đủ điều kiện.`} />
      <Table key={selected.id} rowKey="id" size="small" dataSource={items} pagination={{ pageSize: 8 }} scroll={{ x: 620 }}
        locale={{ emptyText: 'Không có câu hỏi khớp bộ lọc.' }} columns={[
          { title: 'Câu hỏi', render: (_, row) => <div style={{ minWidth: 210, maxWidth: 440 }}>
            <Button type="link" className="d-block p-0" onClick={() => setItem(row)}>Câu {row.number}</Button>
            <MathRenderer content={row.content} />
          </div> },
          { title: 'CLO', render: (_, row) => row.cloCodes.join(', ') || 'Chưa gắn' },
          { title: 'Cỡ mẫu', dataIndex: 'sampleSize' },
          { title: 'Độ khó (P)', render: (_, row) => row.difficulty?.toFixed(2) ?? 'Thiếu mẫu' },
          { title: 'Độ phân biệt (D)', render: (_, row) => row.discrimination === null ? 'Thiếu mẫu' :
            <Tag color={row.discrimination < 0 ? 'warning' : 'default'}>{row.discrimination.toFixed(2)}</Tag> },
        ]} />
    </>}
    <Drawer open={Boolean(item)} onClose={() => setItem(undefined)} width="min(650px, 100vw)" title={`Câu ${item?.number ?? ''}`}>
      {item && <Space direction="vertical" className="w-100">
        <MathRenderer content={item.content} />
        {item.imageUrl && <img src={item.imageUrl} alt="Ảnh minh họa câu hỏi" style={{ maxWidth: '100%', maxHeight: 360, objectFit: 'contain' }} />}
        <Typography.Text>{item.sampleSize} bài đủ điều kiện · {item.cloCodes.join(', ') || 'Chưa gắn CLO'}</Typography.Text>
        {item.discrimination !== null && item.discrimination < 0 && <Alert type="warning" showIcon message="Rà soát cách diễn đạt, đáp án và phương án nhiễu của câu này." />}
        {item.choices.length > 0 && item.sampleSize > 0 && <>
          <figure className="class-analytics-figure w-100" aria-label="Biểu đồ tỷ lệ chọn phương án">
            <ResponsiveContainer width="100%" height={Math.max(155, item.choices.length * 29 + 30)}>
              <BarChart data={item.choices.map((choice, index) => ({ ...choice, label: String.fromCharCode(65 + index),
                rate: Math.round(choice.count / item.sampleSize * 100) }))} layout="vertical" margin={{ right: 12 }}>
                <CartesianGrid horizontal={false} stroke="#e7edf2" />
                <XAxis type="number" domain={[0, 100]} tickFormatter={(value) => value + '%'} tick={axisText} />
                <YAxis type="category" dataKey="label" tick={axisText} width={28} />
                <Tooltip formatter={(value) => [value + '%', 'Tỷ lệ chọn']} />
                <Bar dataKey="rate" maxBarSize={20} isAnimationActive={false}>
                  {item.choices.map((choice) => <Cell key={choice.id} fill={choice.correct ? plot.green : plot.muted} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </figure>
          <List header="Tỷ lệ chọn phương án" dataSource={item.choices} renderItem={(choice, index) => <List.Item>
            <List.Item.Meta title={<MathRenderer content={String.fromCharCode(65 + index) + '. ' + choice.text} />} description={choice.correct ? 'Đáp án đúng' : 'Phương án nhiễu'} />
            <Typography.Text>{choice.count}/{item.sampleSize} · {percent(choice.count / item.sampleSize)}</Typography.Text>
          </List.Item>} />
          <Typography.Text type="secondary">Không chọn hoặc không xác định · {item.unansweredCount}/{item.sampleSize}</Typography.Text>
        </>}
      </Space>}
    </Drawer>
  </Space>;
}
