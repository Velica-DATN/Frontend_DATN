import { useI18n, useLocalizedError } from "../../../../i18n/I18n";
import { LoadingState } from '../../../../components/velica/LoadingState';
import { StatusBadge } from '../../../../components/velica/StatusBadge/StatusBadge';
import { RecordTable } from '../../../../components/velica/RecordTable';
import { ActionMenu } from '../../../../components/velica/ActionMenu';
import { SystemTooltip } from '../../../../components/velica/SystemTooltip';
import { useEffect, useState } from 'react';
import { Alert, Button, Checkbox, Form, Grid, Input, InputNumber, Modal, Select, Space, Switch, message } from 'antd';
import { classService } from '../../../../api/services';
import { ClassGradebookChange, ClassGradebookRow, ClassRoom } from '../../../../interfaces/velica.interfaces';

type Gradebook = Awaited<ReturnType<typeof classService.getGradebook>>;
type Edit = { type: 'MARK'; item: number; student: ClassGradebookRow } |
  { type: 'MAP'; item: number } | { type: 'LOCK' } | { type: 'REOPEN' };

interface GradebookForm {
  score: number | null;
  assessmentIds: string[];
  method: 'SINGLE' | 'MAX' | 'AVERAGE';
  reason: string;
  acknowledge: boolean;
}

const showMark = (value: number | null | undefined, uiLocale: string, emptyLabel: string) =>
  value != null ? Number(value.toFixed(2)).toLocaleString(uiLocale) : emptyLabel;

export const ClassGradebookTab = ({ currentClass }: { currentClass: ClassRoom }) => {
  const { t: translateUI, tError, locale: uiLocale } = useI18n();
  const isDesktop = Boolean(Grid.useBreakpoint().md);
  const [book, setBook] = useState<Gradebook>();
  const [error, setError] = useLocalizedError();
  const [pending, setPending] = useState(false);
  const [audit, setAudit] = useState<Awaited<ReturnType<typeof classService.getGradebookAudit>>>();
  const openAudit = async () => {
    try { setAudit(await classService.getGradebookAudit(currentClass.id)); }
    catch (cause) { message.error(tError(cause, "Không thể tải lịch sử sổ điểm.")); }
  };
  const [edit, setEdit] = useState<Edit>();
  const [form] = Form.useForm<GradebookForm>();

  useEffect(() => {
    let cancelled = false;
    setBook(undefined);
    setError('');
    classService.getGradebook(currentClass.id).then((state) => {
      if (!cancelled) setBook(state);
    }).catch((cause: Error) => { if (!cancelled) setError(cause, "Không thể tải sổ điểm."); });
    return () => { cancelled = true; };
  }, [currentClass.id]);

  const commit = async (change: ClassGradebookChange) => {
    setPending(true);
    try {
      setBook(await classService.changeGradebook(currentClass.id, change));
      setEdit(undefined);
    } catch (cause) {
      message.error(tError(cause, "Không thể cập nhật sổ điểm."));
    } finally {
      setPending(false);
    }
  };

  const open = (action: Edit) => {
    form.resetFields();
    if (action.type === 'MARK') form.setFieldValue('score', action.student.marks[action.item]);
    if (action.type === 'MAP') {
      const mapping = book?.settings.mappings[action.item];
      form.setFieldsValue({ assessmentIds: mapping?.assessmentIds ?? [], method: mapping?.method ?? 'SINGLE' });
    }
    setEdit(action);
  };

  const confirm = async () => {
    if (!edit) return;
    const fields = await form.validateFields().catch(() => null);
    if (!fields) return;
    switch (edit.type) {
      case 'MARK': return commit({ type: edit.type, item: edit.item, studentId: edit.student.studentId, score: fields.score ?? null });
      case 'MAP': return commit({ type: edit.type, item: edit.item, assessmentIds: fields.assessmentIds ?? [], method: fields.method });
      case 'LOCK': return commit({ type: edit.type, acknowledgeOpenAppealWindow: Boolean(fields.acknowledge) });
      case 'REOPEN': return commit({ type: edit.type, reason: fields.reason });
    }
  };

  const exportCsv = () => {
    if (!book) return;
    const csvField = (value: string) => `"${value.replace(/"/g, '""')}"`;
    const records = [
      ['Sinh viên', ...book.gradeItems.map((item) => item.category), 'Tổng kết'],
      ...book.rows.map((row) => [
        row.studentName, ...book.gradeItems.map((item) => row.marks[item.no]?.toFixed(2) ?? ''), row.total?.toFixed(2) ?? '',
      ]),
    ];
    const blob = new Blob(['\uFEFF', records.map((row) => row.map(csvField).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${currentClass.code}-so-diem.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (!book) return error ? <Alert type="error" message={error} />
    : <LoadingState variant="table" label={translateUI("Đang tải sổ điểm")} />;
  const { gradeItems, rows, settings } = book;
  const archived = Boolean(currentClass.isDeleted);
  const title = edit?.type === 'MARK' ? translateUI('Nhập điểm · {name}', { name: edit.student.studentName }) :
    edit?.type === 'MAP' ? translateUI('Gán bài đánh giá') : edit?.type === 'LOCK' ? translateUI('Khóa sổ điểm') : translateUI('Mở lại sổ điểm');

  return (
    <Space direction="vertical" size="large" className="w-100">
      <Alert type="info" message={translateUI('Gán bài đánh giá vào cột điểm thành phần tại sổ điểm.')}
        description={translateUI('Cột điểm lấy kết quả chính thức của các bài đã gán. Quyền xem cột điểm và điểm tổng kết được thiết lập riêng tại đây.')} />
      <div className="velica-gradebook-toolbar">
        <div className="velica-gradebook-toolbar-group">
          <StatusBadge status={settings.locked ? 'LOCKED' : 'OPEN'} />
          <Button disabled={archived || pending} onClick={() => open({ type: settings.locked ? 'REOPEN' : 'LOCK' })}>
            {settings.locked ? translateUI("Mở lại sổ") : translateUI("Khóa sổ")}
          </Button>
          <span className="d-inline-flex items-center gap-2">
            <Switch checked={settings.publicTotal} disabled={archived || !settings.locked || pending}
              aria-label={translateUI("Công khai tổng kết")} onChange={(visible) => void commit({ type: 'VISIBILITY', visible })} />
            <span>{translateUI("Công khai tổng kết")}</span>
          </span>
        </div>
        <div className="velica-gradebook-toolbar-group">
          <Button onClick={exportCsv}>{translateUI("Xuất sổ điểm")}</Button>
          <Button onClick={() => void openAudit()}>{translateUI("Lịch sử sổ điểm")}</Button>
        </div>
      </div>
      <RecordTable<ClassGradebookRow> embedded rowKey="studentId" dataSource={rows} scroll={{ x: 'max-content' }}
        locale={{ emptyText: translateUI('Chưa có sinh viên trong sổ điểm.') }}
        columns={[
          { title: 'Sinh viên', width: isDesktop ? 190 : 150, dataIndex: 'studentName', fixed: isDesktop ? 'left' : undefined },
          ...gradeItems.map((item) => {
            const mapping = settings.mappings[item.no];
            const mappedCount = mapping?.assessmentIds.length ?? 0;
            const sourceLabel = mappedCount > 0
              ? translateUI('{count} bài · {method}', { count: mappedCount, method: mapping.method })
              : translateUI('Nhập tay');
            return {
            key: item.no,
            width: 210,
            align: 'right' as const,
            className: 'velica-table-number',
            title: <div className="velica-grade-column-head">
              <div className="velica-grade-column-info">
                <SystemTooltip title={item.category}>
                  <span className="velica-grade-column-title">{item.category}</span>
                </SystemTooltip>
                <span className="velica-grade-column-meta">{item.weight}% · {settings.publicItems.includes(item.no) ? translateUI("Công khai") : translateUI("Riêng tư")} · {sourceLabel}</span>
              </div>
              <ActionMenu compact label={translateUI("Thao tác hạng mục {name}", { name: item.category })} items={[
                { key: 'map', label: translateUI("Gán bài đánh giá"), disabled: archived || settings.locked || pending,
                  onClick: () => open({ type: 'MAP', item: item.no }) },
                { key: 'visibility', label: settings.publicItems.includes(item.no) ? translateUI('Chuyển sang riêng tư') : translateUI('Công khai hạng mục'),
                  disabled: archived || pending, onClick: () => void commit({ type: 'VISIBILITY', item: item.no, visible: !settings.publicItems.includes(item.no) }) },
              ]} />
            </div>,
            render: (_: unknown, row: ClassGradebookRow) => archived || settings.locked || mappedCount > 0
              ? showMark(row.marks[item.no], uiLocale, translateUI('Chưa đủ điểm'))
              : <Button type="link" onClick={() => open({ type: 'MARK', item: item.no, student: row })}>{showMark(row.marks[item.no], uiLocale, translateUI('Chưa đủ điểm'))}</Button>,
          };}),
          { title: translateUI('Tổng kết / {scale}', { scale: book.scale }), width: 136, dataIndex: 'total', align: 'right', className: 'velica-table-group-end velica-table-number', render: (value?: number | null) => showMark(value, uiLocale, translateUI('Chưa đủ điểm')) },
        ]} />
      <Modal title={translateUI("Lịch sử sổ điểm")} open={Boolean(audit)} footer={null} width="min(720px, 95vw)" onCancel={() => setAudit(undefined)}>
        <RecordTable embedded primaryColumn="Thay đổi" size="small" rowKey="id" dataSource={audit ?? []} scroll={{ x: 620 }}
          locale={{ emptyText: translateUI('Chưa có thay đổi sổ điểm.') }} columns={[
            { title: 'Thời điểm', width: 156, dataIndex: 'timestamp', render: (time: string) => new Date(time).toLocaleString(uiLocale) },
            { title: 'Thao tác', width: 112, dataIndex: 'action' },
            { title: 'Người thực hiện', width: 144, dataIndex: 'userName' },
            { title: 'Thay đổi', dataIndex: 'details', render: (value: string) => <details><summary>{translateUI("Xem thay đổi")}</summary><pre style={{ whiteSpace: 'pre-wrap' }}>{value}</pre></details> },
          ]} />
      </Modal>
      <Modal open={Boolean(edit)} forceRender title={title} confirmLoading={pending} onOk={() => void confirm()}
        onCancel={() => setEdit(undefined)} okText={translateUI("Xác nhận")} cancelText={translateUI("Hủy")}>
        <Form form={form} layout="vertical">
          {edit?.type === 'MARK' && <Form.Item name="score" label={translateUI("Điểm / {maximum}", { maximum: book.scale })}>
            <InputNumber min={0} max={book.scale} precision={2} />
          </Form.Item>}
          {edit?.type === 'MAP' && <>
            <Form.Item name="assessmentIds" label={translateUI("Bài đã công bố kết quả")}
              dependencies={['method']}
              rules={[({ getFieldValue }) => ({
                validator(_, value?: string[]) {
                  if (getFieldValue('method') === 'SINGLE' && (value?.length ?? 0) > 1) {
                    return Promise.reject(new Error(translateUI("Chế độ Một bài chỉ cho phép chọn tối đa 1 bài đánh giá.")));
                  }
                  return Promise.resolve();
                },
              })]}>
              <Select mode="multiple" options={book.exams.map((exam) => ({ value: exam.id, label: exam.title }))} />
            </Form.Item>
            <Form.Item name="method" label={translateUI("Cách tính")} rules={[{ required: true }]}>
              <Select options={[
                { value: 'SINGLE', label: translateUI("Một bài") }, { value: 'MAX', label: translateUI("Cao nhất") }, { value: 'AVERAGE', label: translateUI("Trung bình") },
              ]} />
            </Form.Item>
          </>}
          {edit?.type === 'LOCK' && <Form.Item name="acknowledge" valuePropName="checked">
            <Checkbox>{translateUI("Tôi đã kiểm tra và xác nhận khóa sổ nếu còn thời hạn phúc khảo.")}</Checkbox>
          </Form.Item>}
          {edit?.type === 'REOPEN' && <>
            <Alert type="warning" showIcon className="mb-3"
              message={translateUI("Mở lại sổ điểm sẽ tự động chuyển điểm tổng kết về trạng thái Riêng tư.")} />
            <Form.Item name="reason" label={translateUI("Lý do mở lại sổ")}
              rules={[{ required: true, whitespace: true, message: translateUI("Vui lòng nhập lý do mở lại sổ điểm.") }]}>
              <Input.TextArea rows={3} />
            </Form.Item>
          </>}
        </Form>
      </Modal>
    </Space>
  );
};
