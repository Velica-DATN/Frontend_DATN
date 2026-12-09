export function downloadCsv(filename: string, rows: ReadonlyArray<ReadonlyArray<string | number | null | undefined>>) {
  const encode = (value: string | number | null | undefined) => {
    const quoted = String(value ?? '');
    const safe = typeof value === 'string' && /^[\s]*[=+@-]/.test(quoted) ? `'${quoted}` : quoted;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  const content = rows.map((row) => row.map(encode).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob(['\uFEFF', content], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
