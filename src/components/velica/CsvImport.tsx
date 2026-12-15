import { useI18n, useLocalizedError } from "../../i18n/I18n";
import { TableValidationCell } from './TableValidationCell';
import { RecordTable } from './RecordTable';
import { useState, type ReactNode } from 'react';
import { Alert, Button, Checkbox, Modal, Upload, message } from 'antd';

export interface CsvPreviewRow {
  line: number;
  label: string;
  errors: string[];
  fields: string[];
}

function parseCsv(text: string) {
  const rows: string[][] = [];
  let row: string[] = [];
  let value = '';
  let quoted = false;
  const source = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  for (let index = 0; index < source.length; index += 1) {
    const character = source[index];
    if (character === '"') {
      if (quoted && source[index + 1] === '"') {
        value += '"';
        index += 1;
      } else if (quoted || !value) {
        quoted = !quoted;
      } else {
        throw new Error('Dấu ngoặc kép trong CSV không hợp lệ.');
      }
    } else if (!quoted && (character === ',' || character === '\n')) {
      row.push(value.trim());
      value = '';
      if (character === '\n') {
        rows.push(row);
        row = [];
      }
    } else {
      value += character;
    }
  }
  if (quoted) throw new Error('CSV còn một trường chưa đóng ngoặc kép.');
  if (value || row.length) rows.push([...row, value.trim()]);
  return rows;
}

interface CsvImportProps {
  title: string;
  header: string[];
  extendedHeader?: string[];
  preview: (fields: string[][]) => Promise<CsvPreviewRow[]>;
  confirm: (fields: string[][]) => Promise<number>;
  onComplete: () => void;
  renderTrigger?: (show: () => void) => ReactNode;
}

export const CsvImport = ({ title, header, extendedHeader, preview, confirm, onComplete, renderTrigger }: CsvImportProps) => {
  const { t: translateUI } = useI18n();
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<CsvPreviewRow[]>([]);
  const [error, setError] = useLocalizedError();
  const [busy, setBusy] = useState(false);
  const [onlyErrors, setOnlyErrors] = useState(false);
  const invalid = rows.filter((row) => row.errors.length > 0);

  const read = async (file: File) => {
    setBusy(true);
    setRows([]);
    setOnlyErrors(false);
    setError('');
    try {
      const [columns, ...records] = parseCsv(await file.text());
      const formats = extendedHeader ? [header, extendedHeader] : [header];
      if (!columns || !formats.some((format) => columns.join(',').toLowerCase() === format.join(',').toLowerCase())) {
        throw new Error(`Tiêu đề CSV cần là ${header.join(',')}.`);
      }
      const result = records.filter((record) => record.some(Boolean));
      if (!result.length) throw new Error('CSV chưa có dữ liệu.');
      setRows(await preview(result));
    } catch (cause) {
      setError(cause, "Không thể đọc CSV.");
    } finally {
      setBusy(false);
    }
  };

  const apply = async () => {
    setBusy(true);
    setError('');
    try {
      const count = await confirm(rows.map((row) => row.fields));
      message.success(translateUI("Đã nhập {count} dòng.", { count: count }));
      setOpen(false);
      onComplete();
    } catch (cause) {
      setError(cause, "Không thể xác nhận nhập CSV.");
    } finally {
      setBusy(false);
    }
  };

  const show = () => { setRows([]); setOnlyErrors(false); setError(''); setOpen(true); };
  return <>
    {renderTrigger ? renderTrigger(show) : <Button onClick={show}>{title}</Button>}
    <Modal width="min(900px, calc(100vw - 32px))" open={open} title={title} onCancel={() => { if (!busy) setOpen(false); }} onOk={() => void apply()}
      confirmLoading={busy} okText={translateUI("Xác nhận nhập")} cancelText={translateUI("Hủy")}
      okButtonProps={{ disabled: !rows.length || invalid.length > 0 }}>
      <p>{translateUI("Tiêu đề file:")} <code>{header.join(',')}</code></p>
      {extendedHeader && <p>{translateUI("Để gắn bài học và CLO:")} <code>{extendedHeader.join(',')}</code></p>}
      <Upload accept=".csv,text/csv" showUploadList={false} beforeUpload={(file) => { void read(file); return false; }}>
        <Button loading={busy}>{translateUI("Chọn CSV")}</Button>
      </Upload>
      {error && <Alert className="mt-2" type="error" message={error} />}
      {rows.length > 0 && <div className="d-flex flex-wrap gap-3 mt-3">
        <span role="status">{rows.length - invalid.length}/{rows.length} {translateUI("dòng hợp lệ")}</span>
        {invalid.length > 0 && <Checkbox checked={onlyErrors} onChange={(event) => setOnlyErrors(event.target.checked)}>{translateUI("Chỉ xem") + " "}{invalid.length} {translateUI("dòng lỗi")}
        </Checkbox>}
      </div>}
      <RecordTable<CsvPreviewRow> embedded primaryColumn="Nội dung" className="mt-3" rowKey="line" size="small" key={String(onlyErrors)} dataSource={onlyErrors ? invalid : rows} scroll={{ x: 540 }} pagination={{ defaultPageSize: 8 }}
        locale={{ emptyText: translateUI('Chọn CSV để xem trước.') }} columns={[
          { title: 'Dòng', dataIndex: 'line', align: 'center', width: 64 },
          { title: 'Nội dung', dataIndex: 'label' },
          { title: 'Kiểm tra', width: 190, dataIndex: 'errors', render: (errors: string[]) => <TableValidationCell errors={errors} /> },
        ]} />
    </Modal>
  </>;
};
