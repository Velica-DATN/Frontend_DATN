import { useEffect, useState } from 'react';
import { Alert, Button, Card, Col, Collapse, Descriptions, Drawer, Form, Input, List, Modal, Popconfirm, Progress, Row, Space, Table, Tabs, Tag, Typography, message } from 'antd';
import { useNavigate, useParams } from 'react-router-dom';
import { assessmentService } from '../../../api/services';
import { downloadCsv } from '../../../components/velica/downloadCsv';
import { MathRenderer } from '../../../components/velica/MathRenderer/MathRenderer';
import type { ExamOperationParticipant, ExamOperationsSnapshot } from '../../../interfaces/velica.interfaces';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';

const statuses = {
  NOT_STARTED: { label: 'Chưa vào thi', color: 'default' },
  IN_PROGRESS: { label: 'Đang làm bài', color: 'processing' },
  SUBMITTED: { label: 'Đã nộp', color: 'success' },
};

const connections = {
  RECENT: { label: 'Có tín hiệu gần đây', color: 'success' },
  STALE: { label: 'Tín hiệu đã cũ', color: 'warning' },
  UNKNOWN: { label: 'Chưa có tín hiệu', color: 'default' },
};

const formatTime = (time?: string | null) => time ? new Date(time).toLocaleString('vi-VN') : '—';
type Queue = ExamOperationParticipant['status'] | 'attention';

const needsAttention = (entry: ExamOperationParticipant) => entry.observations.length > 0 ||
  (entry.status === 'IN_PROGRESS' && entry.connection !== 'RECENT');

const shortTime = (time?: string | null) => time
  ? new Date(time).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '—';

function ExamMonitor({ id }: { id: string }) {
  const navigate = useNavigate();
  const [snapshot, setSnapshot] = useState<ExamOperationsSnapshot>();
  const [refreshKey, setRefreshKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [queue, setQueue] = useState<Queue>();
  const [activeTab, setActiveTab] = useState('attempts');
  const [selectedId, setSelectedId] = useState<string>();
  const [detailTab, setDetailTab] = useState('observations');
  const [noteDraft, setNoteDraft] = useState<{ id?: string; text: string }>();
  const [noteBusy, setNoteBusy] = useState(false);
  const [target, setTarget] = useState<ExamOperationParticipant>();
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm<{ reason: string }>();
  const [paper, setPaper] = useState<Awaited<ReturnType<typeof assessmentService.getFinalizedAnswers>>>();
  const [paperError, setPaperError] = useState('');
  const [paperRetry, setPaperRetry] = useState(0);
  const participants = snapshot?.participants ?? [];
  const selected = participants.find((entry) => entry.studentId === selectedId);
  const refresh = () => { setLoading(true); setRefreshKey((key) => key + 1); };

  useEffect(() => {
    let active = true;
    let timer: number | undefined;
    let next: number | undefined;
    const load = async () => {
      try {
        const result = await assessmentService.getOperations(id);
        next = result.refreshAfterMs;
        if (!active) return;
        setSnapshot(result);
        setError('');
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : 'Không thể tải dữ liệu ca thi.');
      } finally {
        if (active) {
          setLoading(false);
          if (next) timer = window.setTimeout(() => void load(), next);
        }
      }
    };
    void load();
    return () => { active = false; window.clearTimeout(timer); };
  }, [id, refreshKey]);

  useEffect(() => {
    if (!selectedId || detailTab !== 'paper') return;
    let active = true;
    setPaper(undefined);
    setPaperError('');
    void assessmentService.getFinalizedAnswers(id, selectedId).then((result) => {
      if (active) setPaper(result);
    }).catch((cause) => {
      if (active) setPaperError(cause instanceof Error ? cause.message : 'Không thể mở bài đã chốt.');
    });
    return () => { active = false; };
  }, [id, selectedId, detailTab, paperRetry]);

  const openParticipant = (studentId: string, tab = 'observations') => {
    setPaper(undefined);
    setPaperError('');
    setDetailTab(tab);
    setSelectedId(studentId);
  };

  const saveNote = async () => {
    if (!noteDraft) return;
    setNoteBusy(true);
    try {
      await assessmentService.saveExamNote(id, noteDraft.text, noteDraft.id);
      setNoteDraft(undefined);
      refresh();
    } catch (cause) {
      message.error(cause instanceof Error ? cause.message : 'Không thể lưu ghi chú.');
    } finally {
      setNoteBusy(false);
    }
  };

  const finalize = async () => {
    if (!target) return;
    const fields = await form.validateFields().catch(() => null);
    if (!fields) return;
    setSaving(true);
    try {
      await assessmentService.finalizeStudentAttempt(id, target.studentId, fields.reason);
      setTarget(undefined);
      message.success('Đã chốt bài.');
      refresh();
    } catch (cause) {
      form.setFields([{ name: 'reason', errors: [cause instanceof Error ? cause.message : 'Không thể chốt bài.'] }]);
    } finally {
      setSaving(false);
    }
  };

  const exportOperations = async () => {
    try {
      const latest = await assessmentService.getOperations(id);
      downloadCsv('van-hanh-ca-thi.csv', [
        ['Ca thi', latest.exam.title], ['Lớp', latest.className], ['Cập nhật', latest.updatedAt], [],
        ['Sinh viên', 'Trạng thái', 'Bắt đầu', 'Lưu gần nhất', 'Nộp bài', 'Câu đã trả lời', 'Số tín hiệu'],
        ...latest.participants.map((row) => [row.studentName, statuses[row.status].label, row.startedAt, row.acceptedAt,
          row.submittedAt, row.answeredCount, row.observations.length]),
        [], ['Ghi chú ca thi', 'Người ghi', 'Cập nhật'],
        ...latest.notes.map((note) => [note.text, note.author, note.updatedAt]),
      ]);
    } catch (cause) {
      message.error(cause instanceof Error ? cause.message : 'Không thể xuất báo cáo.');
    }
  };

  const needle = query.trim().toLocaleLowerCase('vi-VN');
  const visible = participants.filter((entry) =>
    (!queue || (queue === 'attention' ? needsAttention(entry) : entry.status === queue)) &&
    entry.studentName.toLocaleLowerCase('vi-VN').includes(needle))
    .sort((a, b) => Number(needsAttention(b)) - Number(needsAttention(a)) ||
      Number(b.status === 'IN_PROGRESS') - Number(a.status === 'IN_PROGRESS') || a.studentName.localeCompare(b.studentName, 'vi'));
  const readable = snapshot && !error;
  const queues = (Object.entries(statuses) as [ExamOperationParticipant['status'], { label: string; color: string }][]).map(([key, entry]) =>
    ({ key, label: entry.label, count: participants.filter((row) => row.status === key).length }));
  const attentionCount = participants.filter(needsAttention).length;
  const now = snapshot && Date.parse(snapshot.updatedAt);
  const sessionState = !snapshot || !now ? undefined : snapshot.exam.endTime && Date.parse(snapshot.exam.endTime) <= now
    ? { label: 'Đã đóng ca', color: 'default' } : snapshot.exam.startTime && Date.parse(snapshot.exam.startTime) > now
      ? { label: 'Chưa mở ca', color: 'default' } : { label: 'Đang mở ca', color: 'processing' };

  return (
    <Space direction="vertical" size="large" className="w-100">
      <div>
        <Button type="link" className="px-0" onClick={() => navigate(ROUTE_PATHS.TEACHER.ASSESSMENTS)}>Về danh sách đề thi</Button>
        <div className="d-flex justify-content-between flex-wrap gap-3 align-items-start">
          <div>
            <Typography.Text type="secondary">Giám sát phòng thi</Typography.Text>
            <Typography.Title level={3} className="mb-1">{snapshot?.exam.title ?? 'Ca thi'}</Typography.Title>
            {snapshot && <Typography.Text type="secondary">{snapshot.className} · {formatTime(snapshot.exam.startTime)} → {formatTime(snapshot.exam.endTime)}</Typography.Text>}
          </div>
          <Space wrap>
            {sessionState && <Tag color={sessionState.color}>{sessionState.label}</Tag>}
            <Button loading={loading} onClick={refresh}>Cập nhật</Button>
            <Button disabled={!snapshot || (!participants.length && !snapshot.notes.length)} onClick={() => void exportOperations()}>Xuất báo cáo ca thi</Button>
          </Space>
        </div>
      </div>
      {error && <Alert type={snapshot ? 'warning' : 'error'} showIcon message={error}
        description={snapshot ? 'Danh sách đang hiển thị dữ liệu từ lần tải thành công gần nhất.' : undefined}
        action={<Button size="small" onClick={refresh}>Thử lại</Button>} />}
      {(snapshot || !error) && <>
        <Row gutter={[10, 10]}>
          {[{ key: 'attention' as const, label: 'Cần kiểm tra', count: attentionCount }, ...queues].map((entry) =>
            <Col xs={12} lg={6} key={entry.key}>
              <Button type={queue === entry.key ? 'primary' : 'default'} block aria-pressed={queue === entry.key}
                style={{ height: 'auto', textAlign: 'left', padding: '8px 14px', display: 'block' }}
                onClick={() => { setActiveTab('attempts'); setQueue((current) => current === entry.key ? undefined : entry.key); }}>
                <span className="d-block fs-4 fw-semibold">{snapshot ? entry.count : '—'}</span>
                <span>{entry.label}</span>
              </Button>
            </Col>)}
        </Row>
        <Card>
        <Tabs activeKey={activeTab} onChange={setActiveTab} items={[
          { key: 'attempts', label: `Lượt thi (${participants.length})`, children: <>
            <div className="d-flex gap-2 flex-wrap justify-content-between mb-3">
              <Space wrap>
                <Input.Search aria-label="Tìm sinh viên" placeholder="Tìm theo tên sinh viên" allowClear value={query}
                  onChange={(event) => setQuery(event.target.value)} />
                {queue && <Button onClick={() => setQueue(undefined)}>Xem tất cả lượt</Button>}
              </Space>
              {snapshot && <Typography.Text type="secondary">{visible.length}/{participants.length} lượt · Cập nhật {shortTime(snapshot.updatedAt)}</Typography.Text>}
            </div>
            {queue === 'attention' && <Alert className="mb-3" type="info" showIcon
              message="Gồm lượt có tín hiệu giám sát hoặc đang làm bài nhưng thiếu tín hiệu kết nối mới." />}
            <Table<ExamOperationParticipant> rowKey="studentId" loading={loading && !snapshot}
              dataSource={visible} scroll={{ x: 760 }} pagination={{ pageSize: 10 }}
              locale={{ emptyText: participants.length ? 'Không có lượt thi khớp bộ lọc.' : 'Chưa có sinh viên trong ca thi.' }}
              columns={[
                { title: 'Sinh viên', render: (_, entry) => <Button type="link" className="p-0" onClick={() => openParticipant(entry.studentId)}>{entry.studentName}</Button> },
                { title: 'Trạng thái', render: (_, entry) => <Tag color={statuses[entry.status].color}>{statuses[entry.status].label}</Tag> },
                { title: 'Tiến độ', render: (_, entry) => entry.status === 'NOT_STARTED' ? '—' : <div style={{ minWidth: 85 }}>
                  <Typography.Text>{entry.answeredCount}/{snapshot?.totalQuestions} câu</Typography.Text>
                  <Progress size="small" showInfo={false} percent={snapshot?.totalQuestions ? entry.answeredCount / snapshot.totalQuestions * 100 : 0} />
                </div> },
                { title: 'Kết nối', render: (_, entry) => entry.status === 'IN_PROGRESS'
                  ? <Tag color={connections[entry.connection].color}>{connections[entry.connection].label}</Tag> : '—' },
                { title: 'Gần nhất', render: (_, entry) => entry.submittedAt ? <span title={formatTime(entry.submittedAt)}>Nộp {shortTime(entry.submittedAt)}</span>
                  : entry.acceptedAt ? <span title={formatTime(entry.acceptedAt)}>Lưu {shortTime(entry.acceptedAt)}</span> : '—' },
                { title: 'Thao tác', render: (_, entry) => entry.status === 'SUBMITTED' && !entry.observations.length
                  ? <Button size="small" onClick={() => openParticipant(entry.studentId, 'paper')}>Xem bài</Button>
                  : <Button size="small" type={needsAttention(entry) ? 'primary' : 'default'} onClick={() => openParticipant(entry.studentId)}>
                    {entry.observations.length ? `${entry.observations.length} tín hiệu` : needsAttention(entry) ? 'Kiểm tra' : 'Chi tiết'}
                  </Button> },
              ]} />
          </> },
          { key: 'notes', label: `Ghi chú (${snapshot?.notes.length ?? 0})`, children: <>
            <Button type="primary" className="mb-3" disabled={!snapshot || Boolean(error)} onClick={() => setNoteDraft({ text: '' })}>Thêm ghi chú</Button>
            <List dataSource={snapshot?.notes ?? []} locale={{ emptyText: 'Chưa có ghi chú cho ca thi này.' }}
              renderItem={(note) => <List.Item actions={[
                <Button key="edit" type="link" disabled={!readable} onClick={() => setNoteDraft({ id: note.id, text: note.text })}>Sửa</Button>,
                <Popconfirm key="remove" title="Xóa ghi chú này?" okText="Xóa" cancelText="Hủy" onConfirm={async () => {
                  try { await assessmentService.deleteExamNote(id, note.id); refresh(); }
                  catch (cause) { message.error(cause instanceof Error ? cause.message : 'Không thể xóa ghi chú.'); }
                }}><Button danger type="link" disabled={!readable}>Xóa</Button></Popconfirm>,
              ]}><List.Item.Meta title={note.text} description={`${note.author} · ${formatTime(note.updatedAt)}`} /></List.Item>} />
          </> },
        ]} />
        </Card>
      </>}
      <Drawer open={Boolean(selectedId)} title={selected?.studentName ?? 'Chi tiết lượt thi'} width="min(580px, 100vw)"
        onClose={() => setSelectedId(undefined)}
        extra={selected?.status === 'IN_PROGRESS' && <Button danger disabled={Boolean(error)}
          onClick={() => { form.resetFields(); setTarget(selected); }}>Chốt hộ</Button>}>
        {selected && <>
          <Tag color={statuses[selected.status].color}>{statuses[selected.status].label}</Tag>
          <Descriptions column={1} size="small" className="mt-3 mb-3" items={[
            { key: 'start', label: 'Bắt đầu', children: formatTime(selected.startedAt) },
            { key: 'save', label: 'Lưu bài gần nhất', children: formatTime(selected.acceptedAt) },
            { key: 'seen', label: 'Tín hiệu kết nối gần nhất', children: formatTime(selected.lastSeenAt) },
            { key: 'submit', label: 'Nộp bài', children: formatTime(selected.submittedAt) },
          ]} />
          <Tabs activeKey={detailTab} onChange={setDetailTab} items={[
            { key: 'observations', label: `Tín hiệu (${selected.observations.length})`, children: <Space direction="vertical" className="w-100">
              <Typography.Text type="secondary">{snapshot?.exam.enableProctoring ? 'Dùng các tín hiệu để đối chiếu khi xem xét lượt thi.' : 'Ca thi này chưa bật ghi nhận tín hiệu giám sát.'}</Typography.Text>
              {selected.observations.length ? <Collapse items={[...selected.observations].reverse().map((event) => ({
                key: event.id, label: `${event.label} · ${formatTime(event.observedAt)}`, children: event.detail || 'Chưa có mô tả chi tiết.',
              }))} /> : <Typography.Text>Chưa ghi nhận tín hiệu cho lượt này.</Typography.Text>}
            </Space> },
            ...(selected.status === 'SUBMITTED' ? [{ key: 'paper', label: 'Bài đã chốt', children: paperError
              ? <Alert type="error" showIcon message={paperError} action={<Button onClick={() => setPaperRetry((key) => key + 1)}>Thử lại</Button>} />
              : <List loading={!paper && detailTab === 'paper'} dataSource={paper ?? []} renderItem={(answer, index) => <List.Item>
                <List.Item.Meta title={<><MathRenderer content={`Câu ${index + 1} · ${answer.questionContent}`} />
                  {answer.imageUrl && <img className="d-block" src={answer.imageUrl} alt="Ảnh minh họa câu hỏi"
                    style={{ maxWidth: '100%', maxHeight: 300, objectFit: 'contain' }} />}</>}
                  description={<MathRenderer content={answer.studentAnswer || 'Chưa trả lời'} />} />
              </List.Item>} /> }] : []),
          ]} />
        </>}
        {!selected && <Alert type="warning" showIcon message="Lượt thi không còn trong danh sách ca này." />}
      </Drawer>
      <Modal title={noteDraft?.id ? 'Sửa ghi chú ca thi' : 'Thêm ghi chú ca thi'} open={Boolean(noteDraft)}
        onCancel={() => setNoteDraft(undefined)} onOk={() => void saveNote()} confirmLoading={noteBusy}
        okButtonProps={{ disabled: !noteDraft?.text.trim() }} okText="Lưu" cancelText="Hủy">
        <Input.TextArea aria-label="Nội dung ghi chú" showCount maxLength={500} value={noteDraft?.text ?? ''}
          onChange={(event) => setNoteDraft((previous) => ({ ...previous, text: event.target.value }))} />
      </Modal>
      <Modal title={target ? `Chốt hộ · ${target.studentName}` : 'Chốt hộ'} open={Boolean(target)}
        onCancel={() => setTarget(undefined)} onOk={() => void finalize()} confirmLoading={saving} okText="Chốt bài" cancelText="Hủy">
        <p>Lần lưu gần nhất {formatTime(target?.acceptedAt)}. Hệ thống sẽ chốt các câu trả lời đã nhận.</p>
        <Form form={form} layout="vertical">
          <Form.Item name="reason" label="Lý do chốt hộ" rules={[{ required: true, whitespace: true }]}>
            <Input.TextArea rows={3} />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}

export const AssessmentMonitor = () => {
  const { id } = useParams();
  return id ? <ExamMonitor key={id} id={id} /> : <Alert type="error" showIcon message="Không tìm thấy mã ca thi." />;
};
