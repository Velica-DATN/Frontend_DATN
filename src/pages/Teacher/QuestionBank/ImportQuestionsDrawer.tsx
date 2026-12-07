import React, { useState, useRef } from 'react';
import { Drawer, Button, Space, Tag, Alert, Input } from 'antd';
import { ActionTable as Table } from '@/components/velica/ActionTable/ActionTable';
import { UploadCloud, Download } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Question } from '../../../interfaces/velica.interfaces';
import {
  QUESTION_TYPE,
  QUESTION_DIFFICULTY,
  QuestionType,
  QuestionDifficulty,
} from '../../../constants/assessmentConstants';
import { mockService } from '../../../api/mocks/mockService';
import { notifySuccess, notifyError } from '../../../utils/notify';
import { extractTabularImportText } from '../../../utils/officeFileParser';

interface ParsedQuestionRow {
  key: string;
  rowNum: number;
  content: string;
  type: QuestionType;
  difficulty: QuestionDifficulty;
  cloId: string;
  optionsRaw: string;
  correctIndex: number;
  isValid: boolean;
  errorReason?: string;
}

interface ImportQuestionsDrawerProps {
  open: boolean;
  onClose: () => void;
  onImported: () => void;
}

export const ImportQuestionsDrawer: React.FC<ImportQuestionsDrawerProps> = ({
  open,
  onClose,
  onImported,
}) => {
  const { t } = useTranslation();
  const [rawText, setRawText] = useState('');
  const [parsedRows, setParsedRows] = useState<ParsedQuestionRow[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const validateImportText = (text: string) => {
    setRawText(text);
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length === 0) {
      setParsedRows([]);
      return;
    }

    const validTypes = new Set<string>(Object.values(QUESTION_TYPE));
    const validDiffs = new Set<string>(Object.values(QUESTION_DIFFICULTY));
    const seenContents = new Set<string>();
    const rows: ParsedQuestionRow[] = [];

    lines.forEach((line, idx) => {
      if (idx === 0 && line.toLowerCase().includes('content')) return;
      const parts = line.split(/[|,\t;]/).map((p) => p.replace(/^"|"$/g, '').trim());
      const content = parts[0] || '';
      const type = (parts[1] || QUESTION_TYPE.MCQ).toUpperCase() as QuestionType;
      const difficulty = (parts[2] || QUESTION_DIFFICULTY.MEDIUM).toUpperCase() as QuestionDifficulty;
      const cloId = (parts[3] || 'CLO1').toUpperCase();
      const optionsRaw = parts[4] || '';
      const correctIndex = Number(parts[5] || 1);

      let isValid = true;
      let errorReason = '';

      if (!content || content.length < 5) {
        isValid = false;
        errorReason = t('questionBank.errTooShort');
      } else if (seenContents.has(content.toLowerCase())) {
        isValid = false;
        errorReason = t('questionBank.errDuplicate');
      } else if (!validTypes.has(type)) {
        isValid = false;
        errorReason = t('questionBank.errInvalidType', { type });
      } else if (!validDiffs.has(difficulty)) {
        isValid = false;
        errorReason = t('questionBank.errInvalidDiff', { difficulty });
      } else if (type !== QUESTION_TYPE.ESSAY && optionsRaw.split('/').filter(Boolean).length < 2) {
        isValid = false;
        errorReason = t('questionBank.errNeedOptions');
      }

      if (content) seenContents.add(content.toLowerCase());

      rows.push({
        key: `q-imp-row-${idx}`,
        rowNum: idx + 1,
        content,
        type,
        difficulty,
        cloId,
        optionsRaw,
        correctIndex: isNaN(correctIndex) ? 1 : correctIndex,
        isValid,
        errorReason,
      });
    });

    setParsedRows(rows);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await extractTabularImportText(file, '|');
      validateImportText(text);
    } catch (err) {
      notifyError(err, t('common.error'));
    }
  };

  const handleDownloadTemplate = () => {
    const csv =
      '\uFEFFContent|Type|Difficulty|CLO|Options (slash separated)|CorrectOptionIndex\n' +
      'What is Dependency Inversion Principle?|MCQ|EASY|CLO1|High-level modules depend on abstractions/Low-level modules own UI/No interfaces needed/Use global state|1\n' +
      'Explain Event Sourcing trade-offs.|ESSAY|HARD|CLO3||1\n';
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Velica_Questions_Template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const invalidCount = parsedRows.filter((r) => !r.isValid).length;

  const handleConfirmImport = async () => {
    if (parsedRows.length === 0 || invalidCount > 0) return;
    setSubmitting(true);
    try {
      const payload: Array<Omit<Question, 'id' | 'createdAt' | 'updatedAt'>> = parsedRows.map((r) => {
        const optTexts = r.optionsRaw
          .split('/')
          .map((s) => s.trim())
          .filter(Boolean);
        return {
          content: r.content,
          type: r.type,
          difficulty: r.difficulty,
          cloId: r.cloId,
          options:
            r.type === QUESTION_TYPE.ESSAY
              ? undefined
              : optTexts.map((txt, idx) => ({
                  id: `opt-${Date.now()}-${idx + 1}`,
                  text: txt,
                  isCorrect: idx + 1 === r.correctIndex,
                })),
        };
      });
      await mockService.batchImportQuestions(payload);
      notifySuccess(t('questionBank.importSuccess', { count: payload.length }));
      setRawText('');
      setParsedRows([]);
      onImported();
      onClose();
    } catch (err) {
      notifyError(err, t('common.error'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Drawer
      title={t('questionBank.importTitle')}
      open={open}
      onClose={onClose}
      width={760}
      footer={
        <div className="d-flex justify-end gap-2">
          <Button onClick={onClose} className="velica-btn-action">
            {t('common.cancel')}
          </Button>
          <Button
            type="primary"
            disabled={parsedRows.length === 0 || invalidCount > 0}
            loading={submitting}
            onClick={handleConfirmImport}
            className="velica-btn-primary"
          >
            {t('questionBank.importCommit', { count: parsedRows.length })}
          </Button>
        </div>
      }
    >

      <Space className="mb-3" wrap>
        <input
          type="file"
          ref={fileInputRef}
          accept=".csv,.txt,.xlsx,.xls,.doc,.docx"
          style={{ display: 'none' }}
          onChange={handleFileChange}
        />
        <Button icon={<UploadCloud size={15} />} onClick={() => fileInputRef.current?.click()}>
          {t('common.import')} (.CSV / .XLSX / .DOCX)
        </Button>
        <Button icon={<Download size={15} />} onClick={handleDownloadTemplate}>
          {t('common.downloadTemplate')}
        </Button>
      </Space>

      <Input.TextArea
        rows={5}
        value={rawText}
        onChange={(e) => validateImportText(e.target.value)}
        placeholder={'Content|Type|Difficulty|CLO|OptA/OptB/OptC/OptD|CorrectIndex\nSample question?|MCQ|MEDIUM|CLO1|A/B/C/D|1'}
        className="mb-3 font-mono text-xs"
      />

      {parsedRows.length > 0 && (
        <>
          <Alert
            type={invalidCount > 0 ? 'error' : 'success'}
            showIcon
            className="mb-3 text-xs"
            message={
              invalidCount > 0
                ? t('questionBank.importHasErrors', { count: invalidCount })
                : `${parsedRows.length}/${parsedRows.length} ${t('classroom.validRow')}`
            }
          />
          <Table
            size="small"
            dataSource={parsedRows}
            pagination={{ pageSize: 6 }}
            columns={[
              { title: '#', dataIndex: 'rowNum', width: 45, align: 'center' as const },
              { title: t('questionBank.colContent'), dataIndex: 'content', ellipsis: true },
              { title: t('questionBank.colType'), dataIndex: 'type', width: 100 },
              { title: t('questionBank.colDifficulty'), dataIndex: 'difficulty', width: 100 },
              { title: 'CLO', dataIndex: 'cloId', width: 70 },
              {
                title: t('common.status'),
                key: 'status',
                width: 220,
                render: (_: unknown, r: ParsedQuestionRow) =>
                  r.isValid ? (
                    <Tag color="success">
                      {t('classroom.validRow')}
                    </Tag>
                  ) : (
                    <Tag color="error">
                      {r.errorReason}
                    </Tag>
                  ),
              },
            ]}
          />
        </>
      )}
    </Drawer>
  );
};
