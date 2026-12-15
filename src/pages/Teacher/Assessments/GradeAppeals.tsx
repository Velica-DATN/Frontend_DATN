import { useI18n, useLocalizedError } from "../../../i18n/I18n";
import { getErrorTemplate } from "../../../i18n/errorMessages";
import { useListViewState } from '../../../router/useListViewState';
import { RecordTable } from '../../../components/velica/RecordTable';
import { ManualGrading } from './ManualGrading';
import { useEffect, useState } from 'react';
import { Alert, Button, Card, Descriptions, Form, Input, InputNumber, Segmented, Select, Space, Typography, message } from 'antd';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { assessmentService, gradingService } from '../../../api/services';
import { StatusBadge } from '../../../components/velica/StatusBadge/StatusBadge';
import { APPEAL_STATUS } from '../../../constants/assessmentConstants';
import { Assessment, GradeAppeal } from '../../../interfaces/velica.interfaces';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';
import { DetailHeading } from '../../../components/velica/DetailHeading';
import { LoadingState } from '../../../components/velica/LoadingState';

type Filter = 'ALL' | 'PENDING' | 'RESOLVED';
type Decision = typeof APPEAL_STATUS.APPROVED | typeof APPEAL_STATUS.REJECTED;

export const GradeAppeals = () => {
  const { t: translateUI, locale: uiLocale, language } = useI18n();
  const { id } = useParams();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [exams, setExams] = useState<Assessment[]>([]);
  const [entries, setEntries] = useState<GradeAppeal[]>([]);
  const [examId, setExamId] = useListViewState('examId', id);
  const [filter, setFilter] = useListViewState<Filter>('filter', 'ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useLocalizedError();
  const [decisionError, setDecisionError] = useLocalizedError();
  const [decisionState, setDecisionState] = useState<Awaited<ReturnType<typeof gradingService.getAppealDecisionState>>>();
  const [decisionCheckError, setDecisionCheckError] = useLocalizedError();
  const [decisionRetry, setDecisionRetry] = useState(0);
  const [busy, setBusy] = useState(false);
  const [form] = Form.useForm<{ response: string; score?: number }>();
  const selected = entries.find((entry) => entry.id === params.get('appealId'));
  const isPending = selected?.status === APPEAL_STATUS.PENDING;
  const canDecide = isPending && decisionState?.status === 'READY';

  const refresh = async (assessmentId?: string) => {
    setLoading(true);
    setError('');
    try {
      const [appeals, assessments] = await Promise.all([gradingService.getAppeals(assessmentId), assessmentService.getAll()]);
      setEntries(appeals);
      setExams(assessments);
    } catch (cause) {
      setError(cause, "Không thể tải danh sách phúc khảo.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void refresh(examId); }, [id]);
  useEffect(() => {
    let active = true;
    setDecisionState(undefined);
    setDecisionError('');
    setDecisionCheckError('');
    if (selected?.status === APPEAL_STATUS.PENDING) {
      form.setFieldsValue({ score: selected.updatedScore ?? selected.currentScore, response: selected.teacherResponse ?? '' });
      void gradingService.getAppealDecisionState(selected.id)
        .then((state) => { if (active) setDecisionState(state); })
        .catch((cause) => { if (active) setDecisionCheckError(cause, "Không thể kiểm tra điều kiện xử lý."); });
    }
    return () => { active = false; };
  }, [selected, form, decisionRetry]);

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
      message.success(translateUI("Đã lưu quyết định phúc khảo."));
    } catch (cause) {
      setDecisionError(cause, "Không thể lưu quyết định.");
    } finally {
      setBusy(false);
    }
  };

  const rows = entries.filter((entry) => filter === 'ALL' ||
    (filter === 'PENDING' ? entry.status === APPEAL_STATUS.PENDING : entry.status !== APPEAL_STATUS.PENDING));

  if (selected) return <section className="velica-workspace">
    <DetailHeading title={translateUI('Phúc khảo · {title}', { title: selected.studentName })}
      parent={{ to: id ? ROUTE_PATHS.TEACHER.ASSESSMENT_APPEALS.replace(':id', id) : ROUTE_PATHS.TEACHER.GRADE_APPEALS, label: 'Phúc khảo' }}
      ancestor={id ? { to: ROUTE_PATHS.TEACHER.ASSESSMENT_RESULTS.replace(':id', id), label: 'Kết quả bài thi' } : undefined}
      currentLabel={translateUI("Chi tiết đơn")} onParentClick={(to) => { if (!busy) navigate(to); }} />
    <div className="velica-appeal-workspace">
    <Card size="small" title={<h2>{translateUI("Đơn phúc khảo")}</h2>} className="velica-score-panel velica-reading-panel">
      <Space direction="vertical" size="middle" className="w-100">
          <Descriptions column={1} items={[
            { key: 'exam', label: translateUI("Bài thi"), children: selected.assessmentTitle },
            { key: 'score', label: translateUI("Điểm khi gửi đơn"), children: `${selected.currentScore} / ${selected.maxPoints}` },
            { key: 'status', label: translateUI("Trạng thái"), children: <StatusBadge status={selected.status} /> },
            ...(selected.updatedScore != null ? [{ key: 'new', label: translateUI("Điểm sau quyết định"), children: selected.updatedScore }] : []),
          ]} />
          {isPending && !decisionState && !decisionCheckError &&
            <LoadingState variant="inline" label={translateUI("Đang kiểm tra điều kiện điều chỉnh điểm")} />}
          {decisionCheckError && <Alert type="error" message={decisionCheckError}
            action={<Button size="small" onClick={() => setDecisionRetry((value) => value + 1)}>{translateUI("Thử lại")}</Button>} />}
          {decisionState?.status === 'LOCKED' && <Alert type="warning" message={getErrorTemplate(decisionState.reasonCode, language) ?? translateUI('Sổ điểm đang khóa.')}
            action={<Button size="small" onClick={() => navigate(
              ROUTE_PATHS.TEACHER.CLASS_DETAIL.replace(':id', encodeURIComponent(decisionState.classId)) + '?tab=gradebook',
            )}>{translateUI("Mở sổ điểm")}</Button>} />}
          {decisionState?.status === 'UNPUBLISHED' && <Alert type="info" message={getErrorTemplate(decisionState.reasonCode, language) ?? translateUI('Kết quả bài thi chưa được công bố.')}
            action={<Button size="small" onClick={() => navigate(
              ROUTE_PATHS.TEACHER.ASSESSMENT_RESULTS.replace(':id', encodeURIComponent(selected.assessmentId)),
            )}>{translateUI("Xem kết quả")}</Button>} />}
          {decisionError && <Alert type="error" message={decisionError} />}
          {isPending ? <Form form={form} layout="vertical" disabled={!canDecide || busy}>
            <Form.Item name="score" label={translateUI("Điểm sau phúc khảo")} extra={translateUI("Thang điểm {points}. Điểm chỉ cập nhật khi chấp nhận đơn.", { points: selected.maxPoints })}
              rules={[{ required: true, message: translateUI("Nhập điểm sau phúc khảo.") },
                { type: 'number', min: 0, max: selected.maxPoints, message: translateUI("Điểm phải từ 0 đến {maximum}.", { maximum: selected.maxPoints }) }]}>
              <InputNumber className="w-100" min={0} max={selected.maxPoints} precision={2} />
            </Form.Item>
            <Form.Item name="response" label={translateUI("Lý do quyết định")} rules={[{ required: true, whitespace: true, message: translateUI("Hãy nhập lý do quyết định.") }]}>
              <Input.TextArea rows={4} />
            </Form.Item>
          </Form> : selected.teacherResponse && <section className="velica-detail-section">
            <h3>{translateUI("Phản hồi của giảng viên")}</h3>
            <Typography.Paragraph className="mb-0">{selected.teacherResponse}</Typography.Paragraph>
          </section>}

      {canDecide && <div className="velica-page-header-end">
        <Button danger disabled={busy} onClick={() => void decide(APPEAL_STATUS.REJECTED)}>{translateUI("Từ chối đơn")}</Button>
        <Button type="primary" disabled={busy} onClick={() => void decide(APPEAL_STATUS.APPROVED)}>{translateUI("Chấp nhận đơn")}</Button>
      </div>}
          <section className="velica-detail-section">
            <h3>{translateUI("Yêu cầu của sinh viên")}</h3>
            <Typography.Paragraph className="mb-0">{selected.reason}</Typography.Paragraph>
          </section>
      </Space>
    </Card>
    <section className="velica-appeal-evidence">
      <h2 className="velica-section-title">{translateUI("Bài làm và rubric")}</h2>
      <ManualGrading embeddedSubmissionId={selected.submissionId} />
    </section>
    </div>
  </section>;

  return (
    <Space direction="vertical" size="large" className="w-100">
      <DetailHeading title={translateUI("Phúc khảo")} parent={id ? { to: ROUTE_PATHS.TEACHER.ASSESSMENT_RESULTS.replace(':id', id), label: 'Kết quả bài thi' } : undefined}
         />
      <Card size="small">
        <Space wrap>
          <Segmented<Filter> value={filter} onChange={setFilter} options={[
            { value: 'ALL', label: translateUI("Tất cả") },
            { value: 'PENDING', label: translateUI("Chờ xử lý ({count})", { count: entries.filter((item) => item.status === APPEAL_STATUS.PENDING).length }) },
            { value: 'RESOLVED', label: translateUI("Đã xử lý") },
          ]} />
          {!id && <Select aria-label={translateUI("Lọc bài thi")} allowClear placeholder={translateUI("Tất cả bài thi")} style={{ minWidth: 220 }}
            value={examId} options={exams.map((exam) => ({ label: exam.title, value: exam.id }))}
            onChange={(value) => { setExamId(value); void refresh(value); }} />}
        </Space>
      </Card>
      {error && <Alert type="error" message={error} action={<Button onClick={() => void refresh(examId)}>{translateUI("Thử lại")}</Button>} />}
      <RecordTable<GradeAppeal> primaryColumn="Bài thi" rowKey="id" dataSource={rows} loading={loading} scroll={{ x: 720 }}
        locale={{ emptyText: translateUI("Chưa có đơn phù hợp.") }} columns={[
          { title: 'Sinh viên', dataIndex: 'studentName' },
          { title: 'Bài thi', dataIndex: 'assessmentTitle' },
          { title: 'Ngày gửi', width: 106, render: (_, entry) => new Date(entry.createdAt).toLocaleDateString(uiLocale) },
          { title: 'Trạng thái', width: 116, render: (_, entry) => <StatusBadge status={entry.status} /> },
          { title: 'Thao tác', width: 134, render: (_, entry) => <Button size="small" type={entry.status === APPEAL_STATUS.PENDING ? 'primary' : 'default'}
            onClick={() => setParams({ appealId: entry.id })}>{entry.status === APPEAL_STATUS.PENDING ? translateUI("Mở đơn") : translateUI("Xem quyết định")}</Button> },
        ]} />
    </Space>
  );
};
