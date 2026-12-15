import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const UI_TXT = path.join(ROOT, 'src', 'i18n', 'ui.txt');
const SRC_DIR = path.join(ROOT, 'src');

const VI_RE = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđÀÁẠẢÃÂẦẤẬẨẪĂẰẮẶẲẴÈÉẸẺẼÊỀẾỆỂỄÌÍỊỈĨÒÓỌỎÕÔỒỐỘỔỖƠỜỚỢỞỠÙÚỤỦŨƯỪỨỰỬỮỲÝỴỶỸĐ]/;

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walk(full));
    } else if (entry.name.endsWith('.ts') || entry.name.endsWith('.tsx')) {
      out.push(full);
    }
  }
  return out;
}

const errors = [];

// 1. Validate ui.txt
const rawCatalog = fs.readFileSync(UI_TXT, 'utf8').replace(/^\uFEFF/, '');
const catalogLines = rawCatalog.split(/\r?\n/);
const uiKeys = new Map();

catalogLines.forEach((line, idx) => {
  if (!line.trim()) return;
  const lineNo = idx + 1;
  const pipe = line.indexOf('|');
  if (pipe === -1) {
    errors.push(`ui.txt:${lineNo}: malformed line (missing '|')`);
    return;
  }
  if (line.indexOf('|', pipe + 1) !== -1) {
    errors.push(`ui.txt:${lineNo}: extra '|' delimiter`);
    return;
  }
  const vi = line.slice(0, pipe);
  const en = line.slice(pipe + 1);
  if (uiKeys.has(vi)) {
    errors.push(`ui.txt:${lineNo}: duplicate key "${vi}"`);
  }
  uiKeys.set(vi, en);
  if (!en.trim()) {
    errors.push(`ui.txt:${lineNo}: empty English translation for "${vi}"`);
  }
  const viPh = [...vi.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');
  const enPh = [...en.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');
  if (viPh !== enPh) {
    errors.push(`ui.txt:${lineNo}: placeholder mismatch (${viPh} vs ${enPh}) for "${vi}"`);
  }
});

// 2-4. Scan src/ files
const callRe = /(?<![\w.])(?:t|translateUI)\(\s*(['"])((?:\\.|(?!\1).)*?)\1/g;
const jsxTextRe = /(?<![=<>!])>([^<>{}]+)</g;
const rawPropRe = /\b(okText|cancelText|extra|tooltip|subTitle|alt|emptyText|placeholder|aria-label)\s*[:=]\s*(['"])((?:\\.|(?!\2).)*?)\2/g;
const localeRe = /['"](?:vi-VN|en-US)['"]/g;

for (const file of walk(SRC_DIR)) {
  const rel = path.relative(ROOT, file).replace(/\\/g, '/');
  if (rel.startsWith('src/api/mocks/') || rel.startsWith('src/i18n/')) continue;

  const content = fs.readFileSync(file, 'utf8');
  const lines = content.split(/\r?\n/);

  // 2. Check static t()/translateUI() literals exist in ui.txt
  for (const m of content.matchAll(callRe)) {
    const literal = m[2].replace(/\\([\\'"n])/g, (_, ch) => (ch === 'n' ? '\n' : ch));
    if (!uiKeys.has(literal) && (VI_RE.test(literal) || literal.includes('{'))) {
      const lineNo = content.slice(0, m.index).split('\n').length;
      errors.push(`${rel}:${lineNo}: missing ui.txt entry for "${literal}"`);
    }
  }

  // 3. Untranslated JSX text & props (on .tsx files)
  if (rel.endsWith('.tsx')) {
    for (const m of content.matchAll(jsxTextRe)) {
      const txt = m[1].trim();
      if (
        txt &&
        !txt.startsWith('//') &&
        !/\b(?:translateUI|t)\s*\(/.test(txt) &&
        !/[?:=&|]{1,2}/.test(txt) &&
        VI_RE.test(txt)
      ) {
        const lineNo = content.slice(0, m.index).split('\n').length;
        errors.push(`${rel}:${lineNo}: untranslated JSX text "${txt.slice(0, 60)}"`);
      }
    }
    lines.forEach((line, idx) => {
      const stripped = line.trim();
      if (stripped.startsWith('//') || stripped.startsWith('*') || stripped.startsWith('/*')) return;
      for (const m of line.matchAll(rawPropRe)) {
        const val = m[3];
        if (VI_RE.test(val)) {
          errors.push(`${rel}:${idx + 1}: untranslated prop ${m[1]}="${val.slice(0, 60)}"`);
        }
      }
    });
  }

  // 4. Hardcoded locale strings
  lines.forEach((line, idx) => {
    if (localeRe.test(line)) {
      errors.push(`${rel}:${idx + 1}: hardcoded locale string (${line.trim().slice(0, 80)})`);
    }
    localeRe.lastIndex = 0;
  });
}

if (errors.length > 0) {
  console.error(`i18n check failed with ${errors.length} issue(s):`);
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

console.log(`i18n check passed: ${uiKeys.size} keys verified across src/.`);
