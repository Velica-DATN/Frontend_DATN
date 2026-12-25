import { useI18n, useLocalizedError } from "../../i18n/I18n";
import { TableValidationCell } from './TableValidationCell';
import { RecordTable } from './RecordTable';
import { useRef, useState, type ReactNode } from 'react';
import { Alert, Button, Checkbox, Modal, Space, Upload, message } from 'antd';
import * as XLSX from 'xlsx';
import JSZip from 'jszip';
import { downloadCsv } from './downloadCsv';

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

async function parseWordTable(file: File): Promise<string[][]> {
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const docXml = await zip.file('word/document.xml')?.async('string');
  if (!docXml) throw new Error('Không đọc được nội dung file Word (.docx).');
  const parser = new DOMParser();
  const xml = parser.parseFromString(docXml, 'application/xml');
  const W_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const tables = xml.getElementsByTagNameNS(W_NS, 'tbl');
  if (!tables.length) throw new Error('File Word cần chứa bảng có dòng tiêu đề hợp lệ.');
  const rows: string[][] = [];
  const trs = tables[0].getElementsByTagNameNS(W_NS, 'tr');
  for (let i = 0; i < trs.length; i += 1) {
    const tcs = trs[i].getElementsByTagNameNS(W_NS, 'tc');
    const row: string[] = [];
    for (let j = 0; j < tcs.length; j += 1) {
      const texts = tcs[j].getElementsByTagNameNS(W_NS, 't');
      let cellText = '';
      for (let k = 0; k < texts.length; k += 1) {
        cellText += texts[k].textContent ?? '';
      }
      row.push(cellText.trim());
    }
    rows.push(row);
  }
  return rows;
}

async function parseTabularFile(file: File): Promise<string[][]> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
    const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
    const firstSheet = wb.SheetNames[0];
    if (!firstSheet) return [];
    const sheet = wb.Sheets[firstSheet];
    const rawRows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });
    return rawRows.map((row) => row.map((cell) => String(cell ?? '').trim()));
  }
  if (lower.endsWith('.docx')) {
    return parseWordTable(file);
  }
  if (lower.endsWith('.doc')) {
    throw new Error('Vui lòng lưu file Word dưới định dạng .docx.');
  }
  return parseCsv(await file.text());
}

function downloadExcelTemplate(filename: string, headers: string[]) {
  const ws = XLSX.utils.aoa_to_sheet([headers]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Template');
  XLSX.writeFile(wb, filename);
}

function escapeXml(value: string) {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

async function downloadWordTemplate(filename: string, headers: string[]) {
  const zip = new JSZip();
  zip.file(
    '[Content_Types].xml',
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
      '</Types>'
  );
  zip.folder('_rels')?.file(
    '.rels',
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
      '</Relationships>'
  );
  const cells = headers
    .map((h) => `<w:tc><w:p><w:r><w:t>${escapeXml(h)}</w:t></w:r></w:p></w:tc>`)
    .join('');
  zip.folder('word')?.file(
    'document.xml',
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
      `<w:body><w:tbl><w:tr>${cells}</w:tr></w:tbl><w:sectPr/></w:body>` +
      '</w:document>'
  );
  const blob = await zip.generateAsync({
    type: 'blob',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

interface CsvImportProps {
  title: string;
  header: string[];
  extendedHeader?: string[];
  extraControls?: ReactNode;
  preview: (fields: string[][]) => Promise<CsvPreviewRow[]>;
  confirm: (fields: string[][]) => Promise<number>;
  onComplete: () => void;
  renderTrigger?: (show: () => void) => ReactNode;
}

export const CsvImport = ({ title, header, extendedHeader, extraControls, preview, confirm, onComplete, renderTrigger }: CsvImportProps) => {
  const { t: translateUI } = useI18n();
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<CsvPreviewRow[]>([]);
  const [error, setError] = useLocalizedError();
  const [busy, setBusy] = useState(false);
  const [onlyErrors, setOnlyErrors] = useState(false);
  const inFlightRef = useRef(false);
  const invalid = rows.filter((row) => row.errors.length > 0);

  const read = async (file: File) => {
    setBusy(true);
    setRows([]);
    setOnlyErrors(false);
    setError('');
    try {
      const [columns, ...records] = await parseTabularFile(file);
      const formats = extendedHeader ? [header, extendedHeader] : [header];
      if (!columns || !formats.some((format) => columns.join(',').toLowerCase() === format.join(',').toLowerCase())) {
        throw new Error(`Tiêu đề tệp cần là ${header.join(',')}.`);
      }
      const result = records.filter((record) => record.some(Boolean));
      if (!result.length) throw new Error('Tệp chưa có dữ liệu.');
      setRows(await preview(result));
    } catch (cause) {
      setError(cause, "Không thể đọc tệp.");
    } finally {
      setBusy(false);
    }
  };

  const apply = async () => {
    if (inFlightRef.current || busy) return;
    inFlightRef.current = true;
    setBusy(true);
    setError('');
    try {
      const count = await confirm(rows.map((row) => row.fields));
      message.success(translateUI("Đã nhập {count} dòng.", { count: count }));
      setOpen(false);
      onComplete();
    } catch (cause) {
      setError(cause, "Không thể xác nhận nhập dữ liệu.");
    } finally {
      inFlightRef.current = false;
      setBusy(false);
    }
  };

  const show = () => { setRows([]); setOnlyErrors(false); setError(''); setOpen(true); };
  return <>
    {renderTrigger ? renderTrigger(show) : <Button onClick={show}>{title}</Button>}
    <Modal width="min(900px, calc(100vw - 32px))" open={open} title={title} onCancel={() => { if (!busy) setOpen(false); }} onOk={() => void apply()}
      confirmLoading={busy} okText={translateUI("Xác nhận nhập")} cancelText={translateUI("Hủy")}
      okButtonProps={{ disabled: !rows.length || invalid.length > 0 || busy }}>
      {extraControls && <div className="mb-3">{extraControls}</div>}
      <p>{translateUI("Tiêu đề file:")} <code>{header.join(',')}</code></p>
      {extendedHeader && <p>{translateUI("Để gắn bài học và CLO:")} <code>{extendedHeader.join(',')}</code></p>}
      <Space wrap>
        <Upload
          accept=".csv,.xlsx,.xls,.docx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          showUploadList={false}
          beforeUpload={(file) => { void read(file); return false; }}
        >
          <Button loading={busy}>{translateUI("Chọn tệp (CSV / Excel / Word)")}</Button>
        </Upload>
        <Button onClick={() => downloadCsv('mau-nhap.csv', [extendedHeader ?? header])}>
          {translateUI("Tải mẫu CSV")}
        </Button>
        <Button onClick={() => downloadExcelTemplate('mau-nhap.xlsx', extendedHeader ?? header)}>
          {translateUI("Tải mẫu Excel")}
        </Button>
        <Button onClick={() => void downloadWordTemplate('mau-nhap.docx', extendedHeader ?? header)}>
          {translateUI("Tải mẫu Word")}
        </Button>
      </Space>
      {error && <Alert className="mt-2" type="error" message={error} />}
      {rows.length > 0 && <div className="d-flex flex-wrap gap-3 mt-3">
        <span role="status">{rows.length - invalid.length}/{rows.length} {translateUI("dòng hợp lệ")}</span>
        {invalid.length > 0 && <Checkbox checked={onlyErrors} onChange={(event) => setOnlyErrors(event.target.checked)}>{translateUI("Chỉ xem") + " "}{invalid.length} {translateUI("dòng lỗi")}
        </Checkbox>}
      </div>}
      <RecordTable<CsvPreviewRow> embedded primaryColumn="Nội dung" className="mt-3" rowKey="line" size="small" key={String(onlyErrors)} dataSource={onlyErrors ? invalid : rows} scroll={{ x: 540 }} pagination={{ defaultPageSize: 8 }}
        locale={{ emptyText: translateUI('Chọn tệp CSV, Excel hoặc Word để xem trước.') }} columns={[
          { title: 'Dòng', dataIndex: 'line', align: 'center', width: 64 },
          { title: 'Nội dung', dataIndex: 'label' },
          { title: 'Kiểm tra', width: 190, dataIndex: 'errors', render: (errors: string[]) => <TableValidationCell errors={errors} /> },
        ]} />
    </Modal>
  </>;
};
