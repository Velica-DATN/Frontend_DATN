import { RecordTable } from '../../../components/velica/RecordTable';
import { ManualGrading } from './ManualGrading';
import { useEffect, useState } from 'react';
import { Alert, Button, Card, Descriptions, Form, Input, InputNumber, Segmented, Select, Space, Typography, message } from 'antd';
import { useParams, useSearchParams } from 'react-router-dom';
import { assessmentService, gradingService } from '../../../api/services';
import { StatusBadge } from '../../../components/velica/StatusBadge/StatusBadge';
import { APPEAL_STATUS } from '../../../constants/assessmentConstants';
import { Assessment, GradeAppeal } from '../../../interfaces/velica.interfaces';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';
import { DetailHeading } from '../../../components/velica/DetailHeading';

type Filter = 'ALL' | 'PENDING' | 'RESOLVED';
type Decision = typeof APPEAL_STATUS.APPROVED | typeof APPEAL_STATUS.REJECTED;

export const GradeAppeals = () => {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const [exams, setExams] = useState<Assessment[]>([]);
  const [entries, setEntries] = useState<GradeAppeal[]>([]);
  const [examId, setExamId] = useState(id);
  const [filter, setFilter] = useState<Filter>('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [decisionError, setDecisionError] = useState('');
  const [block, setBlock] = useState<string | null>();
  const [busy, setBusy] = useState(false);
  const [form] = Form.useForm<{ response: string; score?: number }>();
  const selected = entries.find((entry) => entry.id === params.get('appealId'));
  const canDecide = Boolean(selected && block === null);

  const refresh = async (assessmentId?: string) => {
    setLoading(true);
    setError('');
    try {
      const [appeals, assessments] = await Promise.all([gradingService.getAppeals(assessmentId), assessmentService.getAll()]);
      setEntries(appeals);
      setExams(assessments);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không thể tải danh sách phúc khảo.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { setExamId(id); void refresh(id); }, [id]);
  useEffect(() => {
    let active = true;
    setBlock(undefined);
    setDecisionError('');
    if (selected) {
      form.setFieldsValue({ score: selected.updatedScore ?? selected.currentScore, response: selected.teacherResponse ?? '' });
      void gradingService.getAppealDecisionState(selected.id)
        .then((reason) => { if (active) setBlock(reason); })
        .catch((cause) => { if (active) setBlock(cause instanceof Error ? cause.message : 'Không thể kiểm tra điều kiện xử lý.'); });
    }
    return () => { active = false; };
  }, [selected, form]);

  const decide = async (decision: Decision) => {
    if (!selected || !canDecide || busy) return;
    const fields = await form.validateFields(decision === APPEAL_STATUS.REJECTED ? ['response'] : undefined).catch(() => null);
    if (!fields) return;
    setBusy(true);
    setDecisionError('');
    try {
      const current = await gradingService.respondAppeal(selected.id, decision, fields.response,
        decision === APPEAL_STATUS.APPROVED && fields.score !== selected.currentScore ? fields.score : undefined);
      setEntries((items) => items.map((item) => item.id === current.id ? { ...current } : item));
      message.success('Đã lưu quyết định phúc khảo.');
    } catch (cause) {
      setDecisionError(cause instanceof Error ? cause.message : 'Không thể lưu quyết định.');
    } finally {
      setBusy(false);
    }
  };

  const rows = entries.filter((entry) => filter === 'ALL' ||
    (filter === 'PENDING' ? entry.status === APPEAL_STATUS.PENDING : entry.status !== APPEAL_STATUS.PENDING));

  if (selected) return <section className="velica-workspace">
    <DetailHeading title={'Phúc khảo · ' + selected.studentName}
      actions={<Button disabled={busy} onClick={() => setParams({})}>Về danh sách phúc khảo</Button>} />
    <div className="velica-appeal-workspace">
    <Card size="small" title="Đơn phúc khảo" className="velica-score-panel">
      <Space direction="vertical" size="middle" className="w-100">
          <Descriptions column={1} items={[
            { key: 'exam', label: 'Bài thi', children: selected.assessmentTitle },
            { key: 'score', label: 'Điểm khi gửi đơn', children: `${selected.currentScore} / ${selected.maxPoints}` },
            { key: 'status', label: 'Trạng thái', children: <StatusBadge status={selected.status} /> },
            ...(selected.updatedScore != null ? [{ key: 'new', label: 'Điểm sau quyết định', children: selected.updatedScore }] : []),
          ]} />
          <section className="velica-detail-section">
            <h3>Yêu cầu của sinh viên</h3>
            <Typography.Paragraph className="mb-0">{selected.reason}</Typography.Paragraph>
          </section>
          {block && <Alert type="info" showIcon message={block} />}
          {decisionError && <Alert type="error" showIcon message={decisionError} />}
          {canDecide ? <Form form={form} layout="vertical">
            <Form.Item name="score" label={`Điểm sau quyết định / ${selected.maxPoints}`} extra="Giữ nguyên nếu quyết định không làm đổi điểm."
              rules={[{ required: true }, { type: 'number', min: 0, max: selected.maxPoints }]}>
              <InputNumber min={0} max={selected.maxPoints} precision={2} />
            </Form.Item>
            <Form.Item name="response" label="Lý do quyết định" rules={[{ required: true, whitespace: true, message: 'Hãy nhập lý do quyết định.' }]}>
              <Input.TextArea rows={4} />
            </Form.Item>
          </Form> : selected.teacherResponse && <section className="velica-detail-section">
            <h3>Phản hồi của giảng viên</h3>
            <Typography.Paragraph className="mb-0">{selected.teacherResponse}</Typography.Paragraph>
          </section>}

      {canDecide && <div className="velica-page-header-end">
        <Button danger disabled={busy} onClick={() => void decide(APPEAL_STATUS.REJECTED)}>Từ chối đơn</Button>
        <Button type="primary" disabled={busy} onClick={() => void decide(APPEAL_STATUS.APPROVED)}>Chấp nhận đơn</Button>
      </div>}
      </Space>
    </Card>
    <section className="velica-appeal-evidence">
      <h2 className="velica-section-title">Bài làm và rubric</h2>
      <ManualGrading embeddedSubmissionId={selected.submissionId} />
    </section>
    </div>
  </section>;

  return (
    <Space direction="vertical" size="large" className="w-100">
      <DetailHeading title="Phúc khảo" backTo={id ? ROUTE_PATHS.TEACHER.ASSESSMENT_RESULTS.replace(':id', id) : undefined}
        backLabel="Về kết quả bài thi" />
      <Card size="small">
        <Space wrap>
          <Segmented<Filter> value={filter} onChange={setFilter} options={[
            { value: 'ALL', label: 'Tất cả' },
            { value: 'PENDING', label: `Chờ xử lý (${entries.filter((item) => item.status === APPEAL_STATUS.PENDING).length})` },
            { value: 'RESOLVED', label: 'Đã xử lý' },
          ]} />
          {!id && <Select aria-label="Lọc bài thi" allowClear placeholder="Tất cả bài thi" style={{ minWidth: 220 }}
            value={examId} options={exams.map((exam) => ({ label: exam.title, value: exam.id }))}
            onChange={(value) => { setExamId(value); void refresh(value); }} />}
        </Space>
      </Card>
      {error && <Alert type="error" showIcon message={error} action={<Button onClick={() => void refresh(examId)}>Thử lại</Button>} />}
      <RecordTable<GradeAppeal> rowKey="id" dataSource={rows} loading={loading} scroll={{ x: 700 }}
        locale={{ emptyText: 'Chưa có đơn phù hợp.' }} columns={[
          { title: 'Sinh viên', dataIndex: 'studentName' },
          { title: 'Bài thi', dataIndex: 'assessmentTitle' },
          { title: 'Ngày gửi', render: (_, entry) => new Date(entry.createdAt).toLocaleDateString('vi-VN') },
          { title: 'Trạng thái', render: (_, entry) => <StatusBadge status={entry.status} /> },
          { title: 'Thao tác', width: 150, render: (_, entry) => <Button type={entry.status === APPEAL_STATUS.PENDING ? 'primary' : 'default'}
            onClick={() => setParams({ appealId: entry.id })}>{entry.status === APPEAL_STATUS.PENDING ? 'Mở đơn' : 'Xem quyết định'}</Button> },
        ]} />
    </Space>
  );
};
