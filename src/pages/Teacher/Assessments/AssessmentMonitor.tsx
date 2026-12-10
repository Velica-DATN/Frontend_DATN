import { LoadingState } from '../../../components/velica/LoadingState';
import { StatusBadge } from '../../../components/velica/StatusBadge/StatusBadge';
import { RecordTable } from '../../../components/velica/RecordTable';
import { RecordDrawer } from '../../../components/velica/RecordDrawer';
﻿import { useEffect, useState } from 'react';
import { Alert, Button, Card, Collapse, Descriptions, Form, Input, List, Modal, Popconfirm, Progress, Select, Space, Tabs, Typography, message } from 'antd';
import { useParams, useSearchParams } from 'react-router-dom';
import { assessmentService } from '../../../api/services';
import { downloadCsv } from '../../../components/velica/downloadCsv';
import { SubmittedPaper } from '../../../components/velica/QuestionView/SubmittedQuestion';
import { DetailHeading } from '../../../components/velica/DetailHeading';
import type { ExamOperationParticipant, ExamOperationsSnapshot } from '../../../interfaces/velica.interfaces';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';

const statuses = {
  NOT_STARTED: { label: 'Chưa vào thi' },
  IN_PROGRESS: { label: 'Đang làm bài' },
  SUBMITTED: { label: 'Đã nộp' },
};

const connections = {
  RECENT: { label: 'Có tín hiệu gần đây', status: 'ACTIVE' },
  STALE: { label: 'Tín hiệu đã cũ', status: 'PENDING' },
  UNKNOWN: { label: 'Chưa có tín hiệu', status: 'INACTIVE' },
};

const formatTime = (time?: string | null) => time ? new Date(time).toLocaleString('vi-VN') : '—';
type Queue = ExamOperationParticipant['status'] | 'attention';

const needsAttention = (entry: ExamOperationParticipant) => entry.observations.length > 0 ||
  (entry.status === 'IN_PROGRESS' && entry.connection !== 'RECENT');

const shortTime = (time?: string | null) => time
  ? new Date(time).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '—';

function ExamMonitor({ id }: { id: string }) {
  const [snapshot, setSnapshot] = useState<ExamOperationsSnapshot>();
  const [refreshKey, setRefreshKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [queue, setQueue] = useState<Queue>();
  const [activeTab, setActiveTab] = useState('attempts');
  const [selectedId, setSelectedId] = useState<string>();
  const [params, setParams] = useSearchParams();
  const paperStudent = params.get('paperStudent');
  const paperParentParams = new URLSearchParams(params);
  paperParentParams.delete('paperStudent');
  const monitorPath = ROUTE_PATHS.TEACHER.ASSESSMENT_MONITOR.replace(':id', id) +
    (paperParentParams.size ? '?' + paperParentParams.toString() : '');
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
  const paperOwner = participants.find((entry) => entry.studentId === paperStudent);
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
    if (!paperStudent) return;
    let active = true;
    setPaper(undefined);
    setPaperError('');
    void assessmentService.getFinalizedAnswers(id, paperStudent).then((result) => {
      if (active) setPaper(result);
    }).catch((cause) => {
      if (active) setPaperError(cause instanceof Error ? cause.message : 'Không thể mở bài đã chốt.');
    });
    return () => { active = false; };
  }, [id, paperStudent, paperRetry]);

  const openParticipant = (studentId: string) => setSelectedId(studentId);
  const openPaper = (studentId: string) => {
    setSelectedId(undefined);
    setPaper(undefined);
    setPaperError('');
    setParams((current) => {
      const next = new URLSearchParams(current);
      next.set('paperStudent', studentId);
      return next;
    });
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
  const queues = (Object.entries(statuses) as [ExamOperationParticipant['status'], { label: string }][]).map(([key, entry]) =>
    ({ key, label: entry.label, count: participants.filter((row) => row.status === key).length }));
  const attentionCount = participants.filter(needsAttention).length;
  const now = snapshot && Date.parse(snapshot.updatedAt);
  const sessionState = !snapshot || !now ? undefined : snapshot.exam.endTime && Date.parse(snapshot.exam.endTime) <= now
    ? { label: 'Đã đóng ca', status: 'CLOSED' } : snapshot.exam.startTime && Date.parse(snapshot.exam.startTime) > now
      ? { label: 'Chưa mở ca', status: 'NOT_STARTED' } : { label: 'Đang mở ca', status: 'IN_PROGRESS' };

  if (paperStudent) return <section className="velica-workspace submitted-paper-page">
    <DetailHeading title={paperOwner ? 'Bài làm của ' + paperOwner.studentName : 'Bài đã chốt'} currentLabel="Bài đã chốt"
      ancestor={{ to: ROUTE_PATHS.TEACHER.ASSESSMENTS, label: 'Đề thi' }}
      parent={{ to: monitorPath, label: 'Giám sát phòng thi' }}
      metadata={snapshot?.exam.title} />
    {paperError ? <Alert type="error" message={paperError}
      action={<Button onClick={() => setPaperRetry((key) => key + 1)}>Thử lại</Button>} />
      : paper ? <SubmittedPaper entries={paper} showScore={false} /> : <LoadingState label="Đang tải bản nộp" />}
  </section>;

  return (
    <Space direction="vertical" size="large" className="w-100">
      <DetailHeading title={snapshot?.exam.title ?? 'Giám sát phòng thi'} parent={{ to: ROUTE_PATHS.TEACHER.ASSESSMENTS, label: 'Đề thi' }}
        metadata={snapshot && <>{sessionState && <StatusBadge status={sessionState.status} label={sessionState.label} />}
          <Typography.Text type="secondary">{snapshot.className} · {formatTime(snapshot.exam.startTime)} – {formatTime(snapshot.exam.endTime)}</Typography.Text></>}
        actions={snapshot && <Button disabled={!participants.length && !snapshot.notes.length}
          onClick={() => void exportOperations()}>Xuất báo cáo</Button>} />
      {error && <Alert type={snapshot ? 'warning' : 'error'} message={error}
        description={snapshot ? 'Danh sách đang hiển thị dữ liệu từ lần tải thành công gần nhất.' : undefined}
        action={<Button size="small" onClick={refresh}>Thử lại</Button>} />}
      {(snapshot || !error) && <>
        <Card>
        <Tabs activeKey={activeTab} onChange={setActiveTab} items={[
          { key: 'attempts', label: `Lượt thi (${participants.length})`, children: <>
            <div className="d-flex gap-2 flex-wrap justify-content-between mb-3">
              <Space wrap>
                <Input.Search aria-label="Tìm sinh viên" placeholder="Tìm theo tên sinh viên" allowClear value={query}
                  onChange={(event) => setQuery(event.target.value)} />
                <Select<Queue | 'all'> aria-label="Lọc lượt thi" value={queue ?? 'all'}
                  onChange={(value) => setQueue(value === 'all' ? undefined : value)} options={[
                    { value: 'all', label: 'Tất cả lượt' },
                    { value: 'attention', label: 'Cần kiểm tra (' + attentionCount + ')' },
                    ...queues.map((entry) => ({ value: entry.key, label: entry.label + ' (' + entry.count + ')' })),
                  ]} />
              </Space>
              {snapshot && <Typography.Text type="secondary">{visible.length}/{participants.length} lượt · Cập nhật {shortTime(snapshot.updatedAt)}</Typography.Text>}
            </div>
            {queue === 'attention' && <Alert className="mb-3" type="info"
              message="Gồm lượt có tín hiệu giám sát hoặc đang làm bài nhưng thiếu tín hiệu kết nối mới." />}
            <RecordTable<ExamOperationParticipant> rowKey="studentId" loading={loading && !snapshot}
              dataSource={visible} scroll={{ x: 650 }}
              locale={{ emptyText: participants.length ? 'Không có lượt thi khớp bộ lọc.' : 'Chưa có sinh viên trong ca thi.' }}
              columns={[
                { title: 'Sinh viên', render: (_, entry) => <Button type="link" className="velica-inline-nav p-0" onClick={() => openParticipant(entry.studentId)}>{entry.studentName}</Button> },
                { title: 'Trạng thái', width: 130, render: (_, entry) => <StatusBadge status={entry.status} label={statuses[entry.status].label} /> },
                { title: 'Tiến độ', width: 108, render: (_, entry) => entry.status === 'NOT_STARTED' ? '—' : <div style={{ minWidth: 85 }}>
                  <Typography.Text>{entry.answeredCount}/{snapshot?.totalQuestions} câu</Typography.Text>
                  <Progress size="small" showInfo={false} percent={snapshot?.totalQuestions ? entry.answeredCount / snapshot.totalQuestions * 100 : 0} />
                </div> },
                { title: 'Kết nối / hoạt động', width: 154, render: (_, entry) => <div className="velica-status-stack">
                  {entry.status === 'IN_PROGRESS' && <StatusBadge status={connections[entry.connection].status} label={connections[entry.connection].label} />}
                  <Typography.Text type="secondary" className="velica-table-metadata">{entry.submittedAt ? 'Nộp ' + shortTime(entry.submittedAt) :
                    entry.acceptedAt ? 'Lưu ' + shortTime(entry.acceptedAt) : '—'}</Typography.Text>
                </div> },
                { title: 'Thao tác', width: 112, render: (_, entry) => entry.status === 'SUBMITTED' && !entry.observations.length
                  ? <Button size="small" onClick={() => openPaper(entry.studentId)}>Xem bài</Button>
                  : <Button size="small" type="default" onClick={() => openParticipant(entry.studentId)}>
                    {entry.observations.length ? `${entry.observations.length} tín hiệu` : needsAttention(entry) ? 'Kiểm tra' : 'Chi tiết'}
                  </Button> },
              ]} />
          </> },
          { key: 'notes', label: `Ghi chú (${snapshot?.notes.length ?? 0})`, children: <>
            <Button type="primary" className="mb-3" disabled={!snapshot || Boolean(error)} onClick={() => setNoteDraft({ text: '' })}>Thêm ghi chú</Button>
            <List dataSource={snapshot?.notes ?? []} locale={{ emptyText: 'Chưa có ghi chú cho ca thi này.' }}
              renderItem={(note) => <List.Item actions={[
                <Button key="edit" type="text" size="small" disabled={!readable} onClick={() => setNoteDraft({ id: note.id, text: note.text })}>Sửa</Button>,
                <Popconfirm icon={null} key="remove" title="Xóa ghi chú này?" okText="Xóa" cancelText="Hủy" onConfirm={async () => {
                  try { await assessmentService.deleteExamNote(id, note.id); refresh(); }
                  catch (cause) { message.error(cause instanceof Error ? cause.message : 'Không thể xóa ghi chú.'); }
                }}><Button danger type="text" size="small" disabled={!readable}>Xóa</Button></Popconfirm>,
              ]}><List.Item.Meta title={note.text} description={`${note.author} · ${formatTime(note.updatedAt)}`} /></List.Item>} />
          </> },
        ]} />
        </Card>
      </>}
      <RecordDrawer open={Boolean(selectedId)} title={selected?.studentName ?? 'Chi tiết lượt thi'}
        onClose={() => setSelectedId(undefined)}
        extra={selected?.status === 'IN_PROGRESS' && <Button danger disabled={Boolean(error)}
          onClick={() => { form.resetFields(); setTarget(selected); }}>Chốt hộ</Button>}>
        {selected && <>
          <StatusBadge status={selected.status} label={statuses[selected.status].label} />
          <Descriptions column={1} size="small" className="mt-3 mb-3" items={[
            { key: 'start', label: 'Bắt đầu', children: formatTime(selected.startedAt) },
            { key: 'save', label: 'Lưu bài gần nhất', children: formatTime(selected.acceptedAt) },
            { key: 'seen', label: 'Tín hiệu kết nối gần nhất', children: formatTime(selected.lastSeenAt) },
            { key: 'submit', label: 'Nộp bài', children: formatTime(selected.submittedAt) },
          ]} />
          <Space direction="vertical" size="middle" className="w-100">
            <Typography.Text strong>Tín hiệu giám sát ({selected.observations.length})</Typography.Text>
            {selected.observations.length ? <Collapse items={[...selected.observations].reverse().map((event) => ({
              key: event.id, label: event.label + ' · ' + formatTime(event.observedAt),
              children: event.detail || 'Chưa có mô tả chi tiết.',
            }))} /> : <Typography.Text>{snapshot?.exam.enableProctoring
              ? 'Chưa ghi nhận tín hiệu cho lượt này.' : 'Ca thi này chưa bật ghi nhận tín hiệu.'}</Typography.Text>}
            {selected.status === 'SUBMITTED' && <Button onClick={() => openPaper(selected.studentId)}>Xem bài đã chốt</Button>}
          </Space>
        </>}
        {!selected && <Alert type="warning" message="Lượt thi không còn trong danh sách ca này." />}
      </RecordDrawer>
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
  return id ? <ExamMonitor key={id} id={id} /> : <Alert type="error" message="Không tìm thấy mã ca thi." />;
};
