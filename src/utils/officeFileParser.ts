/**
 * Lightweight browser-native parser for CSV, TXT, SpreadsheetML (.xls/.xml),
 * OOXML Excel (.xlsx) and OOXML Word (.docx) using ZIP + Web DecompressionStream.
 */

interface ZipEntry {
  name: string;
  compressionMethod: number;
  compressedSize: number;
  dataOffset: number;
}

const LOCAL_FILE_HEADER_SIG = 0x04034b50;

function readUint16LE(view: DataView, offset: number): number {
  return view.getUint16(offset, true);
}

function readUint32LE(view: DataView, offset: number): number {
  return view.getUint32(offset, true);
}

async function inflateRawBytes(compressed: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('Browser does not support DecompressionStream');
  }
  const stream = new Blob([compressed as unknown as BlobPart])
    .stream()
    .pipeThrough(new DecompressionStream('deflate-raw' as CompressionFormat));
  const buffer = await new Response(stream).arrayBuffer();
  return new Uint8Array(buffer);
}

function parseZipEntries(buffer: ArrayBuffer): Map<string, ZipEntry> {
  const view = new DataView(buffer);
  const decoder = new TextDecoder('utf-8');
  const entries = new Map<string, ZipEntry>();
  let offset = 0;

  while (offset + 30 <= buffer.byteLength) {
    const sig = readUint32LE(view, offset);
    if (sig !== LOCAL_FILE_HEADER_SIG) break;

    const flags = readUint16LE(view, offset + 6);
    const compressionMethod = readUint16LE(view, offset + 8);
    let compressedSize = readUint32LE(view, offset + 18);
    const fileNameLength = readUint16LE(view, offset + 26);
    const extraLength = readUint16LE(view, offset + 28);
    const fileNameStart = offset + 30;
    const dataOffset = fileNameStart + fileNameLength + extraLength;
    const name = decoder.decode(new Uint8Array(buffer, fileNameStart, fileNameLength));

    if ((flags & 0x08) !== 0 && compressedSize === 0) {
      // Data descriptor used (common in streamed Office zips): scan until next PK signature
      const bytes = new Uint8Array(buffer);
      let scan = dataOffset;
      while (scan + 4 <= bytes.length) {
        if (
          bytes[scan] === 0x50 &&
          bytes[scan + 1] === 0x4b &&
          ((bytes[scan + 2] === 0x03 && bytes[scan + 3] === 0x04) ||
            (bytes[scan + 2] === 0x01 && bytes[scan + 3] === 0x02) ||
            (bytes[scan + 2] === 0x07 && bytes[scan + 3] === 0x08))
        ) {
          compressedSize = scan - dataOffset;
          if (bytes[scan + 2] === 0x07 && bytes[scan + 3] === 0x08) {
            offset = scan + 16;
          } else {
            offset = scan;
          }
          break;
        }
        scan++;
      }
      if (compressedSize === 0) break;
      entries.set(name, { name, compressionMethod, compressedSize, dataOffset });
      continue;
    }

    entries.set(name, { name, compressionMethod, compressedSize, dataOffset });
    offset = dataOffset + compressedSize;
  }

  return entries;
}

async function readZipEntryText(buffer: ArrayBuffer, entry: ZipEntry): Promise<string> {
  const slice = new Uint8Array(buffer, entry.dataOffset, entry.compressedSize);
  let bytes: Uint8Array;
  if (entry.compressionMethod === 0) {
    bytes = slice;
  } else if (entry.compressionMethod === 8) {
    bytes = await inflateRawBytes(slice);
  } else {
    throw new Error(`Unsupported ZIP compression method: ${entry.compressionMethod}`);
  }
  return new TextDecoder('utf-8').decode(bytes);
}

function columnLettersToIndex(colRef: string): number {
  const letters = colRef.replace(/[^A-Z]/gi, '').toUpperCase();
  let idx = 0;
  for (let i = 0; i < letters.length; i++) {
    idx = idx * 26 + (letters.charCodeAt(i) - 64);
  }
  return Math.max(0, idx - 1);
}

export async function parseXlsxToDelimitedLines(
  file: File,
  separator: string = ','
): Promise<string> {
  const buffer = await file.arrayBuffer();
  const entries = parseZipEntries(buffer);
  const parser = new DOMParser();

  // Shared strings table (optional)
  const sharedStrings: string[] = [];
  const sharedEntry = entries.get('xl/sharedStrings.xml');
  if (sharedEntry) {
    const sharedXml = await readZipEntryText(buffer, sharedEntry);
    const doc = parser.parseFromString(sharedXml, 'application/xml');
    doc.querySelectorAll('si').forEach((si) => {
      const textParts: string[] = [];
      si.querySelectorAll('t').forEach((tNode) => {
        textParts.push(tNode.textContent || '');
      });
      sharedStrings.push(textParts.join(''));
    });
  }

  const sheetKey =
    Array.from(entries.keys()).find((k) => /^xl\/worksheets\/sheet1\.xml$/i.test(k)) ||
    Array.from(entries.keys()).find((k) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(k));

  if (!sheetKey) {
    throw new Error('Could not find worksheet data inside .xlsx file');
  }

  const sheetXml = await readZipEntryText(buffer, entries.get(sheetKey)!);
  const sheetDoc = parser.parseFromString(sheetXml, 'application/xml');
  const lines: string[] = [];

  sheetDoc.querySelectorAll('sheetData > row').forEach((rowEl) => {
    const rowValues: string[] = [];
    rowEl.querySelectorAll('c').forEach((cellEl) => {
      const ref = cellEl.getAttribute('r') || '';
      const colIdx = ref ? columnLettersToIndex(ref) : rowValues.length;
      const cellType = cellEl.getAttribute('t') || '';

      let value = '';
      if (cellType === 'inlineStr') {
        value = cellEl.querySelector('is t')?.textContent || '';
      } else {
        const rawVal = cellEl.querySelector('v')?.textContent || '';
        if (cellType === 's') {
          const sIdx = Number(rawVal);
          value = Number.isFinite(sIdx) && sharedStrings[sIdx] !== undefined ? sharedStrings[sIdx] : rawVal;
        } else {
          value = rawVal;
        }
      }

      while (rowValues.length < colIdx) rowValues.push('');
      rowValues[colIdx] = value.trim();
    });

    if (rowValues.some((v) => v !== '')) {
      lines.push(rowValues.join(separator));
    }
  });

  return lines.join('\n');
}

export async function parseDocxToLines(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const entries = parseZipEntries(buffer);
  const docEntry = entries.get('word/document.xml');
  if (!docEntry) {
    throw new Error('Could not find word/document.xml inside .docx file');
  }
  const xml = await readZipEntryText(buffer, docEntry);
  const parser = new DOMParser();
  const doc = parser.parseFromString(xml, 'application/xml');
  const lines: string[] = [];

  doc.querySelectorAll('p').forEach((pEl) => {
    const texts: string[] = [];
    pEl.querySelectorAll('t').forEach((tEl) => {
      texts.push(tEl.textContent || '');
    });
    const line = texts.join('').trim();
    if (line) lines.push(line);
  });

  return lines.join('\n');
}

export async function extractTabularImportText(
  file: File,
  separator: string = ','
): Promise<string> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.xlsx')) {
    return parseXlsxToDelimitedLines(file, separator);
  }
  if (lower.endsWith('.docx')) {
    return parseDocxToLines(file);
  }

  const rawText = await file.text();
  if (lower.endsWith('.xls') || rawText.trimStart().startsWith('<?xml') || rawText.includes('<Workbook')) {
    const parser = new DOMParser();
    const xmlDoc = parser.parseFromString(rawText, 'application/xml');
    const rowNodes = xmlDoc.querySelectorAll('Row');
    if (rowNodes.length > 0) {
      const lines: string[] = [];
      rowNodes.forEach((rowNode) => {
        const vals: string[] = [];
        rowNode.querySelectorAll('Cell > Data').forEach((dataNode) => {
          vals.push((dataNode.textContent || '').trim());
        });
        if (vals.some(Boolean)) lines.push(vals.join(separator));
      });
      if (lines.length > 0) return lines.join('\n');
    }
  }

  return rawText;
}
