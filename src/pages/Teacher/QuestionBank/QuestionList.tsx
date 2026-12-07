import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Button,
  Space,
  Select,
  message,
  Tag,
  Modal,
  Tooltip,
  Image,
  Dropdown,
} from 'antd';
import { ActionTable as Table } from '@/components/velica/ActionTable/ActionTable';
import type { ColumnsType } from 'antd/es/table';
import {
  Plus,
  Edit,
  FileSpreadsheet,
  Download,
  UploadCloud,
  FileText,
  Image as ImageIcon,
  Eye,
  EyeOff,
  Sliders,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { mockService } from '../../../api/mocks/mockService';
import { Question, Lesson, Syllabus } from '../../../interfaces/velica.interfaces';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';
import { PageBackBar } from '../../../components/velica/PageBackBar/PageBackBar';
import { FilterBar } from '../../../components/velica/FilterBar/FilterBar';
import { QUESTION_TYPE } from '../../../constants/assessmentConstants';
import {
  QUESTION_TYPE_CATALOG,
  QUESTION_DIFFICULTY_CATALOG,
} from '../../../constants/catalogConstants';
import { MathRenderer } from '../../../components/velica/MathRenderer/MathRenderer';
import { ImportQuestionsDrawer } from './ImportQuestionsDrawer';
import { QuestionFormDrawer } from './QuestionFormDrawer';

export const QuestionList: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [questions, setQuestions] = useState<Question[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [syllabi, setSyllabi] = useState<Syllabus[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState<string | undefined>(undefined);
  const [filterDiff, setFilterDiff] = useState<string | undefined>(undefined);
  const [filterClo, setFilterClo] = useState<string | undefined>(undefined);
  const [filterVisibility, setFilterVisibility] = useState<'ALL' | 'VISIBLE' | 'HIDDEN'>('ALL');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState<Question | null>(null);
  const [previewQuestion, setPreviewQuestion] = useState<Question | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(8);

  const loadData = async () => {
    setLoading(true);
    const [qList, lesList, sylList] = await Promise.all([
      mockService.getQuestions({ type: filterType, difficulty: filterDiff }),
      mockService.getLessons(),
      mockService.getSyllabi(),
    ]);
    setQuestions(qList);
    setLessons(lesList);
    setSyllabi(sylList);
    setLoading(false);
  };

  // Dynamic CLO catalog extracted from all syllabi
  const cloCatalog = useMemo(() => {
    const map = new Map<string, string>();
    syllabi.forEach((s) => {
      (s.learningObjectives || []).forEach((clo) => {
        if (!map.has(clo.code)) {
          map.set(clo.code, `${clo.code} — ${clo.description}`);
        }
      });
    });
    return Array.from(map.entries()).map(([code, label]) => ({ code, label }));
  }, [syllabi]);

  useEffect(() => {
    loadData();
    // Intentional: Re-fetch question bank when filters change; loadData is recreated on render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterType, filterDiff]);

  const handleOpenCreate = () => {
    setEditingQuestion(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (q: Question) => {
    setEditingQuestion(q);
    setIsModalOpen(true);
  };

  const handleDelete = useCallback(async (id: string) => {
    try {
      await mockService.deleteQuestion(id);
      message.success(t('common.success'));
      loadData();
    } catch (err: any) {
      message.error(err.message || t('common.error'));
    }
  }, [t]);

  const handleToggleVisibility = useCallback(async (q: Question) => {
    await mockService.toggleQuestionVisibility(q.id);
    message.success(t('common.success'));
    loadData();
  }, [t]);

  // UC41: Export Question Bank (CSV & Word .doc)
  const handleExportQuestions = () => {
    const csvContent =
      '\uFEFF' +
      'ID,Content,Type,Difficulty,CLO,Lesson,Hidden\n' +
      filteredQuestions
        .map(
          (q) =>
            `"${q.id}","${q.content.replace(/"/g, '""')}","${q.type}","${q.difficulty}","${q.cloId || ''}","${q.lessonTitle || ''}","${q.isHidden ? 'HIDDEN' : 'VISIBLE'}"`
        )
        .join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `Velica_Question_Bank_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    message.success(t('common.success'));
  };

  const handleExportWord = () => {
    const htmlRows = filteredQuestions
      .map(
        (q, idx) =>
          `<div style="margin-bottom:14px;">
            <p><b>${idx + 1}. [${q.type} | ${q.difficulty}${q.cloId ? ` | ${q.cloId}` : ''}]</b> ${q.content}</p>
            ${
              q.options
                ? `<ul>${q.options
                    .map((o, oi) => `<li>${String.fromCharCode(65 + oi)}. ${o.text}${o.isCorrect ? ' <b>(Correct)</b>' : ''}</li>`)
                    .join('')}</ul>`
                : ''
            }
          </div>`
      )
      .join('');
    const docHtml = `<html><head><meta charset="utf-8"><title>Velica Question Bank</title></head><body><h2>Velica Question Bank (${filteredQuestions.length})</h2>${htmlRows}</body></html>`;
    const blob = new Blob(['\ufeff', docHtml], { type: 'application/msword' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `Velica_Question_Bank_${new Date().toISOString().slice(0, 10)}.doc`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    message.success(t('common.success'));
  };

  const filteredQuestions = useMemo(() => {
    const query = search.trim().toLowerCase();
    return questions.filter((q) => {
      if (query && !q.content.toLowerCase().includes(query)) return false;
      if (filterClo && q.cloId !== filterClo) return false;
      if (filterVisibility === 'VISIBLE' && q.isHidden) return false;
      if (filterVisibility === 'HIDDEN' && !q.isHidden) return false;
      return true;
    });
  }, [questions, search, filterClo, filterVisibility]);

  const columns: ColumnsType<Question> = useMemo(
    () => [
      {
        title: '#',
        key: 'index',
        width: 55,
        align: 'center',
        render: (_: unknown, __: unknown, index: number) => (
          <span className="font-semibold text-xs text-muted-color">
            #{(page - 1) * pageSize + index + 1}
          </span>
        ),
      },
      {
        title: t('pages.questionBank.colContent'),
        dataIndex: 'content',
        key: 'content',
        ellipsis: true,
        render: (content: string, record: Question) => (
          <div className="d-flex items-center gap-2 overflow-hidden min-w-0" style={{ maxWidth: '100%' }}>
            {record.imageUrl && (
              <div className="flex-shrink-0">
                <Image
                  src={record.imageUrl}
                  width={36}
                  height={26}
                  className="rounded border object-cover shadow-xs"
                  fallback="https://placehold.co/100x70?text=Diagram"
                  preview={{ mask: <ImageIcon size={11} aria-hidden="true" /> }}
                  alt={t('pages.questionBank.imgAlt')}
                />
              </div>
            )}
            <div className="overflow-hidden flex-1 min-w-0">
              <button
                type="button"
                onClick={() => setPreviewQuestion(record)}
                className="velica-cell-title text-truncate d-block cursor-pointer hover:text-brand-color bg-transparent border-0 p-0 text-left font-medium w-full"
                aria-label={t('pages.questionBank.viewAria', { snippet: content.substring(0, 50) })}
                title={content}
              >
                <MathRenderer
                  content={content.length > 95 ? `${content.substring(0, 95)}...` : content}
                />
              </button>
              <div className="velica-cell-desc text-truncate mt-0 text-xs">
                <strong>{record.lessonTitle || t('pages.questionBank.generalLesson')}</strong>
                {record.cloId && (
                  <Tag color="geekblue" className="velica-tag-pill text-2xs py-0 px-1 ms-1">
                    {record.cloId}
                  </Tag>
                )}
                {record.isHidden && (
                  <Tag color="default" className="velica-tag-pill text-2xs py-0 px-1 ms-1">
                    {t('questionBank.hiddenTag')}
                  </Tag>
                )}
                {record.imageUrl && (
                  <Tag color="cyan" className="velica-tag-pill text-2xs py-0 px-1 ms-1">
                    {t('pages.questionBank.diagramTag')}
                  </Tag>
                )}
              </div>
            </div>
          </div>
        ),
      },
      {
        title: t('pages.questionBank.colType'),
        dataIndex: 'type',
        key: 'type',
        width: 145,
        render: (type: string) => {
          if (type === QUESTION_TYPE.MCQ) {
            return <Tag color="blue" className="velica-tag-pill font-medium">{t('categories.questionTypes.MCQ')}</Tag>;
          }
          if (type === QUESTION_TYPE.MULTI_CHOICE) {
            return <Tag color="purple" className="velica-tag-pill font-medium">{t('categories.questionTypes.MULTI_CHOICE')}</Tag>;
          }
          if (type === QUESTION_TYPE.TRUE_FALSE) {
            return <Tag color="cyan" className="velica-tag-pill font-medium">{t('categories.questionTypes.TRUE_FALSE')}</Tag>;
          }
          return <Tag color="orange" className="velica-tag-pill font-medium">{t('categories.questionTypes.ESSAY')}</Tag>;
        },
      },
      {
        title: t('pages.questionBank.colBloom'),
        dataIndex: 'difficulty',
        key: 'difficulty',
        width: 130,
        render: (diff: string) => {
          const colors: Record<string, string> = {
            EASY: 'green',
            MEDIUM: 'blue',
            HARD: 'orange',
            VERY_HARD: 'red',
          };
          const color = colors[diff] || 'default';
          const label = colors[diff] ? t(`categories.difficulties.${diff}`) : diff;
          const desc = colors[diff] ? t(`categories.difficultyDescs.${diff}`) : '';
          return (
            <Tooltip title={desc} placement="topLeft">
              <Tag color={color} className="velica-tag-pill cursor-pointer">
                {label}
              </Tag>
            </Tooltip>
          );
        },
      },
      {
        title: t('common.actions'),
        key: 'action',
        width: 100,
        fixed: 'right' as const,
        align: 'center' as const,
        render: (_: unknown, record: Question) => (
          <Button
            size="small"
            onClick={() => handleOpenEdit(record)}
            aria-label={`Edit ${record.id}`}
          >
            {t('common.edit')}
          </Button>
        ),
      },
    ],
    [t]
  );

  return (
    <div className="animate-fade-in">
      <PageBackBar
        fallbackTo={ROUTE_PATHS.TEACHER.LESSONS}
        extra={
          <Space wrap>
            <Button
              icon={<Sliders size={15} />}
              onClick={() => navigate(ROUTE_PATHS.TEACHER.QUESTION_LEVELS)}
            >
              {t('questionBank.manageLevelsBtn')}
            </Button>
            <Button
              icon={<UploadCloud size={15} />}
              onClick={() => setIsImportOpen(true)}
            >
              {t('questionBank.importBtn')}
            </Button>
            <Dropdown
              menu={{
                items: [
                  {
                    key: 'csv',
                    icon: <FileSpreadsheet size={14} />,
                    label: t('questionBank.exportCsvBtn'),
                    onClick: handleExportQuestions,
                  },
                  {
                    key: 'word',
                    icon: <FileText size={14} />,
                    label: t('questionBank.exportWordBtn'),
                    onClick: handleExportWord,
                  },
                ],
              }}
            >
              <Button icon={<Download size={15} />}>
                {t('common.export')}
              </Button>
            </Dropdown>
            <Button
              type="primary"
              icon={<Plus size={16} />}
              onClick={handleOpenCreate}
              className="velica-btn-primary"
            >
              {t('common.create')}
            </Button>
          </Space>
        }
      />

      <div className="velica-page-header">
        <div className="velica-page-header-start">
          <h1 className="velica-page-title">
            {t('pages.questionBank.title')}
          </h1>
        </div>
      </div>

      <FilterBar
        placeholder={t('common.search')}
        onSearchChange={setSearch}
        onClearFilters={() => {
          setFilterType(undefined);
          setFilterDiff(undefined);
          setFilterClo(undefined);
          setFilterVisibility('ALL');
        }}
        hasActiveFilters={Boolean(filterType || filterDiff || filterClo || filterVisibility !== 'ALL')}
      >
        <Select
          allowClear
          placeholder={t('common.filter')}
          style={{ minWidth: 160 }}
          value={filterType}
          onChange={setFilterType}
          popupMatchSelectWidth={false}
          options={QUESTION_TYPE_CATALOG.map((item) => ({
            value: item.value,
            label: t(item.labelKey),
          }))}
        />

        <Select
          allowClear
          placeholder={t('questionBank.manageLevelsBtn')}
          style={{ minWidth: 170 }}
          value={filterDiff}
          onChange={setFilterDiff}
          popupMatchSelectWidth={false}
          options={QUESTION_DIFFICULTY_CATALOG.map((item) => ({
            value: item.value,
            label: t(item.labelKey),
          }))}
        />

        <Select
          allowClear
          placeholder={t('questionBank.cloFilterPlaceholder')}
          style={{ minWidth: 140 }}
          value={filterClo}
          onChange={setFilterClo}
          popupMatchSelectWidth={false}
          options={cloCatalog.map((c) => ({
            value: c.code,
            label: c.code,
          }))}
        />

        <Select
          style={{ minWidth: 150 }}
          value={filterVisibility}
          onChange={(val) => setFilterVisibility(val)}
          options={[
            { value: 'ALL', label: t('common.all') },
            { value: 'VISIBLE', label: t('questionBank.visibleOnly') },
            { value: 'HIDDEN', label: t('questionBank.hiddenOnly') },
          ]}
        />
      </FilterBar>

      <div className="velica-table-container">
        <Table
          dataSource={filteredQuestions}
          columns={columns}
          rowKey="id"
          loading={loading}
          onRowView={(record) => setPreviewQuestion(record)}
          rowContextMenu={(record) => [
            {
              key: 'view',
              label: t('common.viewDetails'),
              onClick: () => setPreviewQuestion(record),
            },
            {
              key: 'edit',
              label: t('common.edit'),
              onClick: () => handleOpenEdit(record),
            },
            {
              key: 'visibility',
              label: record.isHidden
                ? t('questionBank.unhideQuestion')
                : t('questionBank.hideQuestion'),
              onClick: () => handleToggleVisibility(record),
            },
            {
              key: 'delete',
              label: t('common.delete'),
              danger: true,
              dividerBefore: true,
              onClick: () => {
                Modal.confirm({
                  centered: true,
                  title: t('common.delete'),
                  content: t('pages.questionBank.deleteConfirmContent'),
                  okText: t('common.confirm'),
                  cancelText: t('common.cancel'),
                  okButtonProps: { danger: true },
                  onOk: () => handleDelete(record.id),
                });
              },
            },
          ]}
          pagination={{
            current: page,
            pageSize: pageSize,
            showSizeChanger: true,
            pageSizeOptions: ['8', '15', '25', '50'],
            showTotal: (total, range) => t('pages.questionBank.showingFooter', { start: range[0], end: range[1], total }),
            onChange: (p, ps) => {
              setPage(p);
              setPageSize(ps);
            },
          }}
          scroll={{ x: 820 }}
        />
      </div>

      {/* Create / Edit Question Slide-Over Drawer */}
      <QuestionFormDrawer
        open={isModalOpen}
        editingQuestion={editingQuestion}
        lessons={lessons}
        cloCatalog={cloCatalog}
        onClose={() => setIsModalOpen(false)}
        onSaved={loadData}
      />

      {/* Full Question Preview Floating Modal */}
      <Modal
        title={
          <div>
            <div className="velica-drawer-title">
              {t('pages.questionBank.previewTitle')}
            </div>
            <div className="velica-drawer-subtitle">
              {t('pages.questionBank.previewMeta', { id: previewQuestion?.id, lesson: previewQuestion?.lessonTitle || t('pages.questionBank.generalLesson') })}
            </div>
          </div>
        }
        open={Boolean(previewQuestion)}
        onCancel={() => setPreviewQuestion(null)}
        centered
        width={680}
        footer={[
          <Button key="close" onClick={() => setPreviewQuestion(null)} className="velica-btn-action">
            {t('common.close')}
          </Button>,
          previewQuestion && (
            <Button
              key="edit"
              type="primary"
              icon={<Edit size={14} />}
              onClick={() => {
                const q = previewQuestion;
                setPreviewQuestion(null);
                handleOpenEdit(q);
              }}
              className="velica-btn-primary"
            >
              {t('common.edit')}
            </Button>
          ),
        ]}
      >
        {previewQuestion && (
          <div>
            <div className="d-flex items-center gap-2 mb-3 flex-wrap">
              <Tag
                color={
                  previewQuestion.type === QUESTION_TYPE.MCQ
                    ? 'blue'
                    : previewQuestion.type === QUESTION_TYPE.MULTI_CHOICE
                    ? 'purple'
                    : previewQuestion.type === QUESTION_TYPE.TRUE_FALSE
                    ? 'cyan'
                    : 'orange'
                }
                className="font-semibold"
              >
                {t(`categories.questionTypes.${previewQuestion.type}`, { defaultValue: previewQuestion.type })}
              </Tag>
              <Tag
                color={
                  previewQuestion.difficulty === 'EASY'
                    ? 'green'
                    : previewQuestion.difficulty === 'MEDIUM'
                    ? 'blue'
                    : previewQuestion.difficulty === 'HARD'
                    ? 'orange'
                    : 'red'
                }
              >
                {t(`categories.difficulties.${previewQuestion.difficulty}`, { defaultValue: previewQuestion.difficulty })}
              </Tag>
            </div>

            {/* Question Content with MathRenderer */}
            <div className="p-3 bg-muted rounded-2 border mb-3">
              <div className="text-xs text-muted-color font-semibold mb-1">{t('pages.questionBank.previewPromptHeading')}</div>
              <div className="text-sm font-semibold text-primary-color lh-base">
                <MathRenderer content={previewQuestion.content} />
              </div>
            </div>

            {/* Image attachment if exists */}
            {previewQuestion.imageUrl && (
              <div className="mb-3 p-2 bg-light border rounded-2 text-center">
                <Image
                  src={previewQuestion.imageUrl}
                  className="rounded max-h-240 object-contain shadow-xs"
                  fallback="https://placehold.co/400x200?text=Reference"
                />
                <div className="text-xs text-muted-color mt-1">{t('pages.questionBank.previewDiagramCaption')}</div>
              </div>
            )}

            {/* Options list with MathRenderer */}
            {previewQuestion.options && previewQuestion.options.length > 0 && (
              <div className="mb-4">
                <div className="text-xs font-bold text-primary-color mb-2">
                  {t('pages.questionBank.previewOptionsHeading')}
                </div>
                <div className="d-flex flex-col gap-1.5">
                  {previewQuestion.options.map((opt, i) => {
                    const isCorrect = opt.isCorrect;
                    return (
                      <div
                        key={opt.id}
                        className="p-2 rounded-2 border d-flex items-start gap-2 transition-all"
                        style={{
                          backgroundColor: isCorrect ? '#ecfdf5' : '#ffffff',
                          borderColor: isCorrect ? '#6ee7b7' : '#e2e8f0',
                          borderWidth: isCorrect ? '1.5px' : '1px',
                          borderStyle: 'solid',
                        }}
                      >
                        <span
                          style={{
                            width: 22,
                            height: 22,
                            minWidth: 22,
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            borderRadius: 4,
                            fontSize: 12,
                            fontWeight: 700,
                            backgroundColor: isCorrect ? '#059669' : '#f1f5f9',
                            color: isCorrect ? '#ffffff' : '#475569',
                            border: isCorrect ? '1px solid #047857' : '1px solid #cbd5e1',
                            flexShrink: 0,
                            lineHeight: 1,
                          }}
                        >
                          {String.fromCharCode(65 + i)}
                        </span>
                        <span
                          className="text-xs flex-1"
                          style={{
                            color: isCorrect ? '#064e3b' : 'var(--velica-text-primary, #1e293b)',
                            fontWeight: isCorrect ? 600 : 400,
                            paddingTop: 1,
                          }}
                        >
                          <MathRenderer content={opt.text} />
                        </span>
                        {isCorrect && (
                          <Tag
                            color="success"
                            className="m-0 font-semibold text-xs"
                            style={{
                              backgroundColor: '#d1fae5',
                              color: '#065f46',
                              borderColor: '#6ee7b7',
                              flexShrink: 0,
                            }}
                          >
                            {t('pages.questionBank.correctBadge')}
                          </Tag>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Explanation / Suggested Answer with MathRenderer */}
            {previewQuestion.explanation && (
              <div className="p-3 bg-sky-50 border border-sky-200 rounded-2 mb-3">
                <div className="text-xs text-sky-800 font-bold mb-1">
                  {t('pages.questionBank.previewExplanationHeading')}
                </div>
                <div className="text-xs text-sky-900 lh-base whitespace-pre-wrap">
                  <MathRenderer content={previewQuestion.explanation} />
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* UC38: Batch Import Questions Modal */}
      <ImportQuestionsDrawer
        open={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        onImported={loadData}
      />
    </div>
  );
};
