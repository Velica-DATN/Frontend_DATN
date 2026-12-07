import React, { useState, useRef } from 'react';
import {
  Drawer,
  Button,
  Space,
  Tag,
  Alert,
  Input,
} from 'antd';
import { ActionTable as Table } from '@/components/velica/ActionTable/ActionTable';
import { UploadCloud, Download } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ClassMember, User } from '../../../../interfaces/velica.interfaces';
import { mockService } from '../../../../api/mocks/mockService';
import { ROLE } from '../../../../constants/roleConstants';
import { notifySuccess, notifyError } from '../../../../utils/notify';
import { extractTabularImportText } from '../../../../utils/officeFileParser';

interface ParsedRosterRow {
  key: string;
  rowNum: number;
  email: string;
  fullName: string;
  isValid: boolean;
  errorReason?: string;
}

interface ImportRosterDrawerProps {
  open: boolean;
  onClose: () => void;
  classId: string;
  existingMembers: ClassMember[];
  onImported: () => void;
}

export const ImportRosterDrawer: React.FC<ImportRosterDrawerProps> = ({
  open,
  onClose,
  classId,
  existingMembers,
  onImported,
}) => {
  const { t } = useTranslation();
  const [rawCsv, setRawCsv] = useState('');
  const [parsedRows, setParsedRows] = useState<ParsedRosterRow[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const validateCsvContent = async (text: string) => {
    setRawCsv(text);
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length === 0) {
      setParsedRows([]);
      return;
    }

    const allUsers: User[] = await mockService.getUsers();
    const seenEmails = new Set<string>();
    const existingEmailSet = new Set(
      existingMembers.filter((m) => !m.isDeleted).map((m) => m.email.toLowerCase())
    );

    const rows: ParsedRosterRow[] = [];
    lines.forEach((line, idx) => {
      // Skip header row if detected
      if (idx === 0 && line.toLowerCase().includes('email')) return;
      const parts = line.split(/[,;\t]/).map((p) => p.replace(/^"|"$/g, '').trim());
      const email = (parts[0] || '').toLowerCase();
      const fullName = parts[1] || '';

      let isValid = true;
      let errorReason = '';

      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        isValid = false;
        errorReason = t('classroom.errInvalidEmail');
      } else if (seenEmails.has(email)) {
        isValid = false;
        errorReason = t('classroom.errDuplicateEmail');
      } else if (existingEmailSet.has(email)) {
        isValid = false;
        errorReason = t('classroom.errAlreadyEnrolled');
      } else {
        const matchedUser = allUsers.find((u) => u.email.toLowerCase() === email);
        if (matchedUser && matchedUser.role !== ROLE.STUDENT) {
          isValid = false;
          errorReason = t('classroom.errWrongRole', { role: matchedUser.role });
        } else if (!matchedUser && !fullName) {
          isValid = false;
          errorReason = t('classroom.errMissingName');
        }
      }

      if (email) seenEmails.add(email);

      rows.push({
        key: `row-${idx}`,
        rowNum: idx + 1,
        email,
        fullName: fullName || allUsers.find((u) => u.email.toLowerCase() === email)?.fullName || '—',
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
      const text = await extractTabularImportText(file, ',');
      await validateCsvContent(text);
    } catch (err) {
      notifyError(err, t('common.error'));
    }
  };

  const handleDownloadTemplate = () => {
    const csv =
      '\uFEFFEmail,Full Name\n' +
      'sv.moi1@velica.edu.vn,Nguyen Minh Anh\n' +
      'sv.moi2@velica.edu.vn,Tran Quoc Bao\n';
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Velica_Roster_Template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const validRows = parsedRows.filter((r) => r.isValid);

  const handleConfirmImport = async () => {
    if (validRows.length === 0) return;
    setSubmitting(true);
    try {
      await mockService.importClassMembers(
        classId,
        validRows.map((r) => ({ email: r.email, fullName: r.fullName }))
      );
      notifySuccess(t('classroom.importRosterSuccess', { count: validRows.length }));
      setRawCsv('');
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
      title={t('classroom.importRosterTitle')}
      open={open}
      onClose={onClose}
      width={680}
      footer={
        <div className="d-flex justify-end gap-2">
          <Button onClick={onClose} className="velica-btn-action">
            {t('common.cancel')}
          </Button>
          <Button
            type="primary"
            disabled={validRows.length === 0}
            loading={submitting}
            onClick={handleConfirmImport}
            className="velica-btn-primary"
          >
            {t('classroom.importRosterConfirm', { count: validRows.length })}
          </Button>
        </div>
      }
    >

      <Space className="mb-3" wrap>
        <input
          type="file"
          ref={fileInputRef}
          accept=".csv,.txt,.xlsx,.xls"
          style={{ display: 'none' }}
          onChange={handleFileChange}
        />
        <Button icon={<UploadCloud size={15} />} onClick={() => fileInputRef.current?.click()}>
          {t('common.import')} (.CSV / .XLSX)
        </Button>
        <Button icon={<Download size={15} />} onClick={handleDownloadTemplate}>
          {t('common.downloadTemplate')}
        </Button>
      </Space>

      <Input.TextArea
        rows={5}
        value={rawCsv}
        onChange={(e) => validateCsvContent(e.target.value)}
        placeholder={'Email,Full Name\nsv1@velica.edu.vn,Nguyen Van A\nsv2@velica.edu.vn,Tran Thi B'}
        className="mb-3 font-mono text-xs"
      />

      {parsedRows.length > 0 && (
        <>
          <Alert
            type={parsedRows.some((r) => !r.isValid) ? 'warning' : 'success'}
            showIcon
            className="mb-3 text-xs"
            message={`${validRows.length}/${parsedRows.length} ${t('classroom.validRow')}`}
          />
          <Table
            size="small"
            dataSource={parsedRows}
            pagination={{ pageSize: 6 }}
            columns={[
              { title: '#', dataIndex: 'rowNum', width: 50, align: 'center' as const },
              { title: t('common.email'), dataIndex: 'email', ellipsis: true },
              { title: t('classroom.colFullName'), dataIndex: 'fullName', ellipsis: true },
              {
                title: t('common.status'),
                key: 'status',
                width: 210,
                render: (_: unknown, r: ParsedRosterRow) =>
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
