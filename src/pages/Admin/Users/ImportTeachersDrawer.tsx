import React, { useState, useRef } from 'react';
import { Drawer, Button, Space, Tag, Alert, Input } from 'antd';
import { ActionTable as Table } from '@/components/velica/ActionTable/ActionTable';
import { UploadCloud, Download } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { mockService } from '../../../api/mocks/mockService';
import { User } from '../../../interfaces/velica.interfaces';
import { notifySuccess, notifyError } from '../../../utils/notify';

interface ParsedTeacherRow {
  key: string;
  rowNum: number;
  fullName: string;
  email: string;
  department: string;
  academicTitle: string;
  phoneNumber: string;
  isValid: boolean;
  errorReason?: string;
}

interface ImportTeachersDrawerProps {
  open: boolean;
  onClose: () => void;
  existingUsers: User[];
  onImported: () => void;
}

export const ImportTeachersDrawer: React.FC<ImportTeachersDrawerProps> = ({
  open,
  onClose,
  existingUsers,
  onImported,
}) => {
  const { t } = useTranslation();
  const [rawCsv, setRawCsv] = useState('');
  const [rows, setRows] = useState<ParsedTeacherRow[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const validateCsv = (text: string) => {
    setRawCsv(text);
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length === 0) {
      setRows([]);
      return;
    }

    const existingEmails = new Set(existingUsers.map((u) => u.email.toLowerCase()));
    const seenEmails = new Set<string>();
    const parsed: ParsedTeacherRow[] = [];

    lines.forEach((line, idx) => {
      if (idx === 0 && line.toLowerCase().includes('email')) return;
      const parts = line.split(/[,;\t]/).map((p) => p.replace(/^"|"$/g, '').trim());
      const fullName = parts[0] || '';
      const email = (parts[1] || '').toLowerCase();
      const department = parts[2] || t('admin.importTeachers.defaultDept');
      const academicTitle = parts[3] || t('admin.importTeachers.defaultTitle');
      const phoneNumber = parts[4] || '';

      let isValid = true;
      let errorReason = '';

      if (!fullName || fullName.length < 2) {
        isValid = false;
        errorReason = t('admin.importTeachers.errMissingName');
      } else if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        isValid = false;
        errorReason = t('admin.importTeachers.errInvalidEmail');
      } else if (existingEmails.has(email)) {
        isValid = false;
        errorReason = t('admin.importTeachers.errExistsEmail');
      } else if (seenEmails.has(email)) {
        isValid = false;
        errorReason = t('admin.importTeachers.errDuplicateEmail');
      }

      if (email) seenEmails.add(email);

      parsed.push({
        key: `t-imp-${idx}`,
        rowNum: idx + 1,
        fullName,
        email,
        department,
        academicTitle,
        phoneNumber,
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
    reader.onload = (ev) => validateCsv(String(ev.target?.result || ''));
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleDownloadTemplate = () => {
    const csv =
      '\uFEFFFull Name,Email,Department,Academic Title,Phone\n' +
      'TS. Pham Minh Tuan,tuan.pm@velica.edu.vn,Khoa Cong Nghe Phan Mem,Tien si,0912345001\n' +
      'ThS. Le Thi Huong,huong.lt@velica.edu.vn,Khoa He Thong Thong Tin,Thac si,0912345002\n';
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Velica_Teachers_Import_Template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const invalidCount = rows.filter((r) => !r.isValid).length;

  const handleConfirmImport = async () => {
    if (rows.length === 0 || invalidCount > 0) return;
    setSubmitting(true);
    try {
      await mockService.batchImportTeachers(
        rows.map((r) => ({
          fullName: r.fullName,
          email: r.email,
          department: r.department,
          academicTitle: r.academicTitle,
          phoneNumber: r.phoneNumber,
        }))
      );
      notifySuccess(t('common.success'));
      setRawCsv('');
      setRows([]);
      onImported();
      onClose();
    } catch (err: unknown) {
      notifyError(err, t('common.error'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Drawer
      title={t('admin.importTeachersTitle')}
      open={open}
      onClose={onClose}
      width={720}
      footer={
        <div className="d-flex justify-end gap-2">
          <Button onClick={onClose} className="velica-btn-action">
            {t('common.cancel')}
          </Button>
          <Button
            type="primary"
            disabled={rows.length === 0 || invalidCount > 0}
            loading={submitting}
            onClick={handleConfirmImport}
            className="velica-btn-primary"
          >
            {t('common.confirm')} ({rows.length})
          </Button>
        </div>
      }
    >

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
        rows={5}
        value={rawCsv}
        onChange={(e) => validateCsv(e.target.value)}
        placeholder={'Full Name,Email,Department,Academic Title,Phone\nTS. Pham Tuan,tuan.pm@velica.edu.vn,SE,Tien si,0912345678'}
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
                : `${rows.length}/${rows.length} ${t('classroom.validRow')}`
            }
          />
          <Table
            size="small"
            dataSource={rows}
            pagination={{ pageSize: 6 }}
            columns={[
              { title: '#', dataIndex: 'rowNum', width: 45, align: 'center' as const },
              { title: t('admin.importTeachers.colFullName'), dataIndex: 'fullName', ellipsis: true },
              { title: t('admin.importTeachers.colEmail'), dataIndex: 'email', ellipsis: true },
              { title: t('admin.importTeachers.colDepartment'), dataIndex: 'department', ellipsis: true },
              {
                title: t('common.status'),
                width: 210,
                render: (_: unknown, r: ParsedTeacherRow) =>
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
