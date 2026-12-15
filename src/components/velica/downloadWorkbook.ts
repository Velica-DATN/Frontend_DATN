type Cell = string | number | null | undefined;
type Sheet = { name: string; rows: ReadonlyArray<ReadonlyArray<Cell>> };

function stripInvalidXmlControlChars(value: string): string {
  let out = '';
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (
      (code >= 0x00 && code <= 0x08) ||
      code === 0x0b ||
      code === 0x0c ||
      (code >= 0x0e && code <= 0x1f)
    ) {
      continue;
    }
    out += value[i];
  }
  return out;
}

export function downloadWorkbook(filename: string, sheets: Sheet[]) {
  const escape = (value: string) =>
    stripInvalidXmlControlChars(value).replace(
      /[<>&"']/g,
      (character) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[character]!,
    );
  const xml = sheets
    .map(
      ({ name, rows }) =>
        `<Worksheet ss:Name="${escape(name)}"><Table>${rows
          .map(
            (row) =>
              `<Row>${row
                .map((cell) =>
                  cell == null
                    ? '<Cell/>'
                    : `<Cell><Data ss:Type="${typeof cell === 'number' ? 'Number' : 'String'}">${escape(String(cell))}</Data></Cell>`,
                )
                .join('')}</Row>`,
          )
          .join('')}</Table></Worksheet>`,
    )
    .join('');
  const url = URL.createObjectURL(
    new Blob(
      [
        '<?xml version="1.0" encoding="UTF-8"?><?mso-application progid="Excel.Sheet"?>',
        '<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">',
        xml,
        '</Workbook>',
      ],
      { type: 'application/vnd.ms-excel;charset=utf-8' },
    ),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}
