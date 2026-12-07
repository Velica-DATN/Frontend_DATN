import React, { useState, useRef } from 'react';
import { Modal, Button, Space, Tag, Alert, Input, Typography } from 'antd';
import { ActionTable as Table } from '@/components/velica/ActionTable/ActionTable';
import { UploadCloud, Download, CheckCircle2, XCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Question } from '../../../../interfaces/velica.interfaces';

const { Paragraph } = Typography;

export interface DraftCsvRow {
  key: string;
  rowNum: number;
  questionId: string;
  order: number;
  points: number;
  matchedQuestion?: Question;
  isValid: boolean;
  errorReason?: string;
}

interface ImportDraftCsvModalProps {
  open: boolean;
  onClose: () => void;
  bankQuestions: Question[];
  existingQuestionIds: string[];
  onConfirmAppend: (items: Array<{ question: Question; points: number; order: number }>) => void;
}

export const ImportDraftCsvModal: React.FC<ImportDraftCsvModalProps> = ({
  open,
  onClose,
  bankQuestions,
  existingQuestionIds,
  onConfirmAppend,
}) => {
  const { t } = useTranslation();
  const [rawCsv, setRawCsv] = useState('');
  const [rows, setRows] = useState<DraftCsvRow[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const parseAndValidate = (text: string) => {
    setRawCsv(text);
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length === 0) {
      setRows([]);
      return;
    }

    const existingSet = new Set(existingQuestionIds);
    const seenIds = new Set<string>();
    const parsed: DraftCsvRow[] = [];

    lines.forEach((line, idx) => {
      if (idx === 0 && line.toLowerCase().includes('questionid')) return;
      const parts = line.split(/[,;\t]/).map((p) => p.replace(/^"|"$/g, '').trim());
      const questionId = parts[0] || '';
      const order = Number(parts[1] || parsed.length + 1);
      const points = Number(parts[2] || 1);

      const matched = bankQuestions.find((q) => q.id === questionId && !q.isHidden);
      let isValid = true;
      let errorReason = '';

      if (!questionId) {
        isValid = false;
        errorReason = t('assessmentBuilder.errMissingId');
      } else if (!matched) {
        isValid = false;
        errorReason = t('assessmentBuilder.errNotFound');
      } else if (existingSet.has(questionId)) {
        isValid = false;
        errorReason = t('assessmentBuilder.errAlreadyDraft');
      } else if (seenIds.has(questionId)) {
        isValid = false;
        errorReason = t('assessmentBuilder.errDuplicateId');
      } else if (isNaN(points) || points <= 0 || points > 100) {
        isValid = false;
        errorReason = t('assessmentBuilder.errInvalidPoints');
      }

      if (questionId) seenIds.add(questionId);

      parsed.push({
        key: `draft-csv-${idx}`,
        rowNum: idx + 1,
        questionId,
        order: isNaN(order) ? parsed.length + 1 : order,
        points: isNaN(points) ? 1 : points,
        matchedQuestion: matched,
        isValid,
        errorReason,
      });
    });

    setRows(parsed);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => parseAndValidate(String(ev.target?.result || ''));
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleDownloadTemplate = () => {
    const sampleIds = bankQuestions
      .filter((q) => !q.isHidden && !existingQuestionIds.includes(q.id))
      .slice(0, 3);
    const csv =
      '\uFEFFquestionId,order,points\n' +
      (sampleIds.length > 0
        ? sampleIds.map((q, idx) => `${q.id},${idx + 1},${q.points || 1.5}`).join('\n')
        : 'q-1,1,1.5\nq-2,2,2.0\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Velica_Draft_Questions_CSV.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const validRows = rows.filter((r) => r.isValid && r.matchedQuestion);
  const invalidCount = rows.filter((r) => !r.isValid).length;

  const handleConfirm = () => {
    if (validRows.length === 0 || invalidCount > 0) return;
    const sorted = [...validRows].sort((a, b) => a.order - b.order);
    onConfirmAppend(
      sorted.map((r) => ({
        question: r.matchedQuestion!,
        points: r.points,
        order: r.order,
      }))
    );
    setRawCsv('');
    setRows([]);
    onClose();
  };

  return (
    <Modal
      title={t('assessmentBuilder.importCsvDraftTitle')}
      open={open}
      onCancel={onClose}
      centered
      width={720}
      footer={[
        <Button key="cancel" onClick={onClose}>
          {t('common.cancel')}
        </Button>,
        <Button
          key="confirm"
          type="primary"
          disabled={validRows.length === 0 || invalidCount > 0}
          onClick={handleConfirm}
          className="velica-btn-primary"
        >
          {t('assessmentBuilder.importCsvDraftConfirm', { count: validRows.length })}
        </Button>,
      ]}
    >
      <Paragraph className="text-xs text-secondary-color mb-3">
        {t('assessmentBuilder.importCsvDraftDesc')}
      </Paragraph>

      <Space className="mb-3" wrap>
        <input
          type="file"
          ref={fileInputRef}
          accept=".csv,.txt"
          style={{ display: 'none' }}
          onChange={handleFileChange}
        />
        <Button icon={<UploadCloud size={15} />} onClick={() => fileInputRef.current?.click()}>
          {t('common.import')} (.CSV)
        </Button>
        <Button icon={<Download size={15} />} onClick={handleDownloadTemplate}>
          {t('common.downloadTemplate')}
        </Button>
      </Space>

      <Input.TextArea
        rows={4}
        value={rawCsv}
        onChange={(e) => parseAndValidate(e.target.value)}
        placeholder={'questionId,order,points\nq-1,1,1.5\nq-2,2,2.0'}
        className="mb-3 font-mono text-xs"
      />

      {rows.length > 0 && (
        <>
          <Alert
            type={invalidCount > 0 ? 'error' : 'success'}
            showIcon
            className="mb-3 text-xs"
            message={
              invalidCount > 0
                ? t('questionBank.importHasErrors', { count: invalidCount })
                : `${validRows.length}/${rows.length} ${t('classroom.validRow')}`
            }
          />
          <Table
            size="small"
            dataSource={rows}
            pagination={{ pageSize: 5 }}
            columns={[
              { title: t('assessmentBuilder.colOrder'), dataIndex: 'order', width: 65, align: 'center' as const },
              { title: t('assessmentBuilder.colQuestionId'), dataIndex: 'questionId', width: 110 },
              {
                title: t('assessmentBuilder.colContentPreview'),
                render: (_: unknown, r: DraftCsvRow) => r.matchedQuestion?.content || '—',
                ellipsis: true,
              },
              { title: t('assessmentBuilder.colPoints'), dataIndex: 'points', width: 70, align: 'center' as const },
              {
                title: t('common.status'),
                width: 190,
                render: (_: unknown, r: DraftCsvRow) =>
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
    </Modal>
  );
};
