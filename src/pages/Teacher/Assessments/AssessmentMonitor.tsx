import { useI18n, useLocalizedError } from "../../../i18n/I18n";
import { LoadingState } from '../../../components/velica/LoadingState';
import { StatusBadge } from '../../../components/velica/StatusBadge/StatusBadge';
import { RecordTable } from '../../../components/velica/RecordTable';
import { RecordDrawer } from '../../../components/velica/RecordDrawer';
import { useEffect, useState } from 'react';
import { Alert, Button, Card, Collapse, Descriptions, Form, Input, List, Modal, Popconfirm, Progress, Space, Tabs, Typography, message } from 'antd';
import { useParams, useSearchParams } from 'react-router-dom';
import { assessmentService } from '../../../api/services';
import { downloadCsv } from '../../../components/velica/downloadCsv';
import { SubmittedPaper } from '../../../components/velica/QuestionView/SubmittedQuestion';
import { DetailHeading } from '../../../components/velica/DetailHeading';
import type { ExamOperationParticipant, ExamOperationsSnapshot } from '../../../interfaces/velica.interfaces';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';
import { getExamPace } from '../../../domain/examPace';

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

type Queue = ExamOperationParticipant['status'] | 'attention';

const needsAttention = (entry: ExamOperationParticipant) => entry.observations.length > 0 ||
  (entry.status === 'IN_PROGRESS' && entry.connection !== 'RECENT');

function ExamMonitor({ id }: { id: string }) {
  const { t: translateUI, tError, locale } = useI18n();
  const formatTime = (time?: string | null) => time ? new Date(time).toLocaleString(locale) : '—';
  const shortTime = (time?: string | null) => time
    ? new Date(time).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '—';
  const formatDuration = (seconds: number) => translateUI('{minutes} phút {seconds} giây', {
    minutes: Math.floor(seconds / 60), seconds: seconds % 60,
  });
  const [snapshot, setSnapshot] = useState<ExamOperationsSnapshot>();
  const [refreshKey, setRefreshKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useLocalizedError();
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
  const [paperError, setPaperError] = useLocalizedError();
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
        if (active) setError(cause, "Không thể tải dữ liệu ca thi.");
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
      if (active) setPaperError(cause, "Không thể mở bài đã chốt.");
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
      message.error(tError(cause, "Không thể lưu ghi chú."));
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
      message.success(translateUI("Đã chốt bài."));
      refresh();
    } catch (cause) {
      form.setFields([{ name: 'reason', errors: [tError(cause, 'Không thể chốt bài.')] }]);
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
      message.error(tError(cause, "Không thể xuất báo cáo."));
    }
  };

  const needle = query.trim().toLocaleLowerCase(locale);
  const visible = participants.filter((entry) =>
    (!queue || (queue === 'attention' ? needsAttention(entry) : entry.status === queue)) &&
    entry.studentName.toLocaleLowerCase(locale).includes(needle))
    .sort((a, b) => Number(needsAttention(b)) - Number(needsAttention(a)) ||
      Number(b.status === 'IN_PROGRESS') - Number(a.status === 'IN_PROGRESS') || a.studentName.localeCompare(b.studentName, locale));
  const readable = snapshot && !error;
  const queues = (Object.entries(statuses) as [ExamOperationParticipant['status'], { label: string }][]).map(([key, entry]) =>
    ({ key, label: entry.label, count: participants.filter((row) => row.status === key).length }));
  const attentionCount = participants.filter(needsAttention).length;
  const now = snapshot && Date.parse(snapshot.updatedAt);
  const sessionState = !snapshot || !now ? undefined : snapshot.exam.endTime && Date.parse(snapshot.exam.endTime) <= now
    ? { label: 'Đã đóng ca', status: 'CLOSED' } : snapshot.exam.startTime && Date.parse(snapshot.exam.startTime) > now
      ? { label: 'Chưa mở ca', status: 'NOT_STARTED' } : { label: 'Đang mở ca', status: 'IN_PROGRESS' };

  if (paperStudent) return <section className="velica-workspace submitted-paper-page">
    <DetailHeading title={paperOwner ? translateUI('Bài làm của {name}', { name: paperOwner.studentName }) : translateUI("Bài đã chốt")} currentLabel={translateUI("Bài đã chốt")}
      ancestor={{ to: ROUTE_PATHS.TEACHER.ASSESSMENTS, label: 'Đề thi' }}
      parent={{ to: monitorPath, label: 'Giám sát phòng thi' }}
      metadata={snapshot?.exam.title} />
    {paperError ? <Alert type="error" message={paperError}
      action={<Button onClick={() => setPaperRetry((key) => key + 1)}>{translateUI("Thử lại")}</Button>} />
      : paper ? <SubmittedPaper entries={paper} showScore={false} /> : <LoadingState label={translateUI("Đang tải bản nộp")} />}
  </section>;

  return (
    <Space direction="vertical" size="large" className="w-100">
      <DetailHeading title={snapshot?.exam.title ?? translateUI("Giám sát phòng thi")} parent={{ to: ROUTE_PATHS.TEACHER.ASSESSMENTS, label: 'Đề thi' }}
        metadata={snapshot && <>{sessionState && <StatusBadge status={sessionState.status} label={sessionState.label} />}
          <Typography.Text type="secondary">{snapshot.className} · {formatTime(snapshot.exam.startTime)} – {formatTime(snapshot.exam.endTime)}</Typography.Text></>}
        actions={snapshot && <Button disabled={!participants.length && !snapshot.notes.length}
          onClick={() => void exportOperations()}>{translateUI("Xuất báo cáo")}</Button>} />
      {error && <Alert type={snapshot ? 'warning' : 'error'} message={error}
        description={snapshot ? translateUI("Danh sách đang hiển thị dữ liệu từ lần tải thành công gần nhất.") : undefined}
        action={<Button size="small" onClick={refresh}>{translateUI("Thử lại")}</Button>} />}
      {loading && !snapshot && !error && <LoadingState variant="table" label={translateUI("Đang tải dữ liệu giám sát")} />}
      {snapshot && <>
        <Card>
        <Tabs activeKey={activeTab} onChange={setActiveTab} items={[
          { key: 'attempts', label: translateUI("Lượt thi ({count})", { count: participants.length }), children: <>
            <div className="d-flex gap-2 flex-wrap justify-content-between mb-3">
              <Space wrap>
                <Input.Search aria-label={translateUI("Tìm sinh viên")} placeholder={translateUI("Tìm theo tên sinh viên")} allowClear value={query}
                  onChange={(event) => setQuery(event.target.value)} />
              </Space>
              {snapshot && <Typography.Text type="secondary">{translateUI('{visible}/{total} lượt · Cập nhật {time}', {
                visible: visible.length, total: participants.length, time: shortTime(snapshot.updatedAt),
              })}</Typography.Text>}
            </div>
            {queue === 'attention' && <Alert className="mb-3" type="info"
              message={translateUI("Gồm lượt có tín hiệu giám sát hoặc đang làm bài nhưng thiếu tín hiệu kết nối mới.")} />}
            <Space wrap className="mb-3">
              <Button size="small" type={!queue ? 'primary' : 'default'} aria-pressed={!queue} onClick={() => setQueue(undefined)}>
                {translateUI('Tất cả lượt')} ({participants.length})
              </Button>
              {queues.map(({ key, label, count }) => <Button key={key} size="small" type={queue === key ? 'primary' : 'default'}
                aria-pressed={queue === key} onClick={() => setQueue(queue === key ? undefined : key)}>
                {translateUI(label)} ({count})
              </Button>)}
              <Button size="small" type={queue === 'attention' ? 'primary' : 'default'} aria-pressed={queue === 'attention'}
                onClick={() => setQueue(queue === 'attention' ? undefined : 'attention')}>
                {translateUI('Cần kiểm tra')} ({attentionCount})
              </Button>
            </Space>
            <RecordTable<ExamOperationParticipant> rowKey="studentId"
              dataSource={visible} scroll={{ x: 745 }}
              locale={{ emptyText: participants.length ? translateUI('Không có lượt thi khớp bộ lọc.') : translateUI('Chưa có sinh viên trong ca thi.') }}
              columns={[
                { title: 'Sinh viên', render: (_, entry) => <Button type="link" className="velica-inline-nav p-0" onClick={() => openParticipant(entry.studentId)}>{entry.studentName}</Button> },
                { title: 'Trạng thái', width: 130, render: (_, entry) => <StatusBadge status={entry.status} label={statuses[entry.status].label} /> },
                { title: 'Tiến độ', width: 108, render: (_, entry) => entry.status === 'NOT_STARTED' ? '—' : <div style={{ minWidth: 85 }}>
                  <Typography.Text>{entry.answeredCount}/{snapshot?.totalQuestions}{" " + translateUI("câu")}</Typography.Text>
                  <Progress size="small" showInfo={false} percent={snapshot?.totalQuestions ? entry.answeredCount / snapshot.totalQuestions * 100 : 0} />
                </div> },
                { title: 'Nhịp làm bài', width: 155, render: (_, entry) => {
                  const pace = getExamPace(entry, snapshot.updatedAt, snapshot.totalQuestions);
                  return pace ? <div className="velica-status-stack">
                    <Typography.Text>{pace.secondsPerAnswer == null ? '—' : translateUI('{seconds} giây/câu', { seconds: pace.secondsPerAnswer })}</Typography.Text>
                    <Typography.Text type="secondary" className="velica-table-metadata">
                      {pace.usedPercent == null ? formatDuration(pace.elapsedSeconds) : translateUI('Đã dùng {percent}% thời gian', { percent: pace.usedPercent })}
                    </Typography.Text>
                  </div> : '—';
                } },
                { title: 'Kết nối / hoạt động', width: 154, render: (_, entry) => <div className="velica-status-stack">
                  {entry.status === 'IN_PROGRESS' && <StatusBadge status={connections[entry.connection].status} label={connections[entry.connection].label} />}
                  <Typography.Text type="secondary" className="velica-table-metadata">{entry.submittedAt
                    ? translateUI('Nộp {time}', { time: shortTime(entry.submittedAt) })
                    : entry.acceptedAt ? translateUI('Lưu {time}', { time: shortTime(entry.acceptedAt) }) : '—'}</Typography.Text>
                </div> },
                { title: 'Tín hiệu giám sát', width: 124, render: (_, entry) => entry.observations.length
                  ? <Button size="small" onClick={() => openParticipant(entry.studentId)}>
                    {translateUI('{count} tín hiệu', { count: entry.observations.length })}
                  </Button> : snapshot.exam.enableProctoring ? '0' : '—' },
              ]} />
          </> },
          { key: 'notes', label: translateUI("Ghi chú ({count})", { count: snapshot?.notes.length ?? 0 }), children: <>
            <Button type="primary" className="mb-3" disabled={!snapshot || Boolean(error)} onClick={() => setNoteDraft({ text: '' })}>{translateUI("Thêm ghi chú")}</Button>
            <List dataSource={snapshot?.notes ?? []} locale={{ emptyText: translateUI('Chưa có ghi chú cho ca thi này.') }}
              renderItem={(note) => <List.Item actions={[
                <Button key="edit" type="text" size="small" disabled={!readable} onClick={() => setNoteDraft({ id: note.id, text: note.text })}>{translateUI("Sửa")}</Button>,
                <Popconfirm icon={null} key="remove" title={translateUI("Xóa ghi chú này?")} okText={translateUI("Xóa")} cancelText={translateUI("Hủy")} onConfirm={async () => {
                  try { await assessmentService.deleteExamNote(id, note.id); refresh(); }
                  catch (cause) { message.error(tError(cause, "Không thể xóa ghi chú.")); }
                }}><Button danger type="text" size="small" disabled={!readable}>{translateUI("Xóa")}</Button></Popconfirm>,
              ]}><List.Item.Meta title={note.text} description={`${note.author} · ${formatTime(note.updatedAt)}`} /></List.Item>} />
          </> },
        ]} />
        </Card>
      </>}
      <RecordDrawer open={Boolean(selectedId)} title={selected?.studentName ?? translateUI("Chi tiết lượt thi")}
        onClose={() => setSelectedId(undefined)}
        extra={selected?.status === 'IN_PROGRESS' && <Button danger disabled={Boolean(error)}
          onClick={() => { form.resetFields(); setTarget(selected); }}>{translateUI("Chốt hộ")}</Button>}>
        {selected && <>
          <StatusBadge status={selected.status} label={statuses[selected.status].label} />
          <Descriptions column={1} size="small" className="mt-3 mb-3" items={[
            { key: 'start', label: translateUI("Bắt đầu"), children: formatTime(selected.startedAt) },
            { key: 'cutoff', label: translateUI('Hết giờ của lượt thi'), children: formatTime(selected.cutoffAt) },
            { key: 'save', label: translateUI('Lưu bài gần nhất'), children: formatTime(selected.acceptedAt) },
            { key: 'seen', label: translateUI('Tín hiệu kết nối gần nhất'), children: formatTime(selected.lastSeenAt) },
            { key: 'submit', label: translateUI("Nộp bài"), children: formatTime(selected.submittedAt) },
          ]} />
          <Space direction="vertical" size="middle" className="w-100">
            <Typography.Text type="secondary">{translateUI('Nhịp làm bài là thời gian đã qua chia cho số câu đã trả lời. Tín hiệu giám sát chỉ dùng để đối chiếu, không tự trừ điểm hoặc chốt bài.')}</Typography.Text>
            <Typography.Text strong>{translateUI('Tín hiệu giám sát ({count})', { count: selected.observations.length })}</Typography.Text>
            {selected.observations.length ? <Collapse items={[...selected.observations].reverse().map((event) => ({
              key: event.id, label: translateUI(event.label) + ' · ' + formatTime(event.observedAt),
              children: event.detail || 'Chưa có mô tả chi tiết.',
            }))} /> : <Typography.Text>{snapshot?.exam.enableProctoring
              ? translateUI("Chưa ghi nhận tín hiệu cho lượt này.") : translateUI("Ca thi này chưa bật ghi nhận tín hiệu.")}</Typography.Text>}
            {selected.status === 'SUBMITTED' && <Button onClick={() => openPaper(selected.studentId)}>{translateUI("Xem bài đã chốt")}</Button>}
          </Space>
        </>}
        {!selected && <Alert type="warning" message={translateUI("Lượt thi không còn trong danh sách ca này.")} />}
      </RecordDrawer>
      <Modal title={noteDraft?.id ? translateUI("Sửa ghi chú ca thi") : translateUI("Thêm ghi chú ca thi")} open={Boolean(noteDraft)}
        onCancel={() => setNoteDraft(undefined)} onOk={() => void saveNote()} confirmLoading={noteBusy}
        okButtonProps={{ disabled: !noteDraft?.text.trim() }} okText={translateUI("Lưu")} cancelText={translateUI("Hủy")}>
        <Input.TextArea aria-label={translateUI("Nội dung ghi chú")} showCount maxLength={500} value={noteDraft?.text ?? ''}
          onChange={(event) => setNoteDraft((previous) => ({ ...previous, text: event.target.value }))} />
      </Modal>
      <Modal title={target ? translateUI("Chốt hộ · {name}", { name: target.studentName }) : translateUI("Chốt hộ")} open={Boolean(target)} forceRender
        onCancel={() => setTarget(undefined)} onOk={() => void finalize()} confirmLoading={saving} okText={translateUI("Chốt bài")} cancelText={translateUI("Hủy")}>
        <p>{translateUI('Lần lưu gần nhất {time}. Hệ thống sẽ chốt các câu trả lời đã nhận.', {
          time: formatTime(target?.acceptedAt),
        })}</p>
        <Form form={form} layout="vertical">
          <Form.Item name="reason" label={translateUI("Lý do chốt hộ")} rules={[{ required: true, whitespace: true }]}>
            <Input.TextArea rows={3} />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}

export const AssessmentMonitor = () => {
  const { t } = useI18n();
  const { id } = useParams();
  return id ? <ExamMonitor key={id} id={id} /> : <Alert type="error" message={t('Không tìm thấy mã ca thi.')} />;
};
