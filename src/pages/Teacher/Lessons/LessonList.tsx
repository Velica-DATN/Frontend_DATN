import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Button, Tag, Modal } from 'antd';
import { ActionTable as Table } from '@/components/velica/ActionTable/ActionTable';
import type { ColumnsType } from 'antd/es/table';
import { Plus, BookOpen } from 'lucide-react';
import { PageBackBar } from '../../../components/velica/PageBackBar/PageBackBar';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { mockService } from '../../../api/mocks/mockService';
import { notifySuccess, notifyError } from '../../../utils/notify';
import { Lesson, Syllabus } from '../../../interfaces/velica.interfaces';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';
import { LessonFormDrawer, LessonFormValues } from './components/LessonFormDrawer';

export const LessonList: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  // Single Source of Truth: derive directly from searchParams
  const selectedSyllabus = searchParams.get('syllabusId') || undefined;

  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [syllabi, setSyllabi] = useState<Syllabus[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingLesson, setEditingLesson] = useState<Lesson | null>(null);

  // Load data callback memoized on selectedSyllabus
  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [lesList, sylList] = await Promise.all([
        mockService.getLessons(selectedSyllabus),
        mockService.getSyllabi(),
      ]);
      setLessons(lesList);
      setSyllabi(sylList);
    } catch (err) {
      notifyError(err, t('pages.teacherLessons.loadErr'));
    } finally {
      setLoading(false);
    }
  }, [selectedSyllabus]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleOpenCreate = useCallback(() => {
    setEditingLesson(null);
    setIsModalOpen(true);
  }, []);

  const handleOpenEdit = useCallback((les: Lesson) => {
    setEditingLesson(les);
    setIsModalOpen(true);
  }, []);

  const handleFormSubmit = useCallback(
    async (values: LessonFormValues) => {
      try {
        const payload = {
          ...values,
          content: values.content || values.description || '',
        };
        if (editingLesson) {
          await mockService.updateLesson(editingLesson.id, payload);
          notifySuccess(t('pages.teacherLessons.updateSuccess'));
        } else {
          await mockService.createLesson(payload);
          notifySuccess(t('pages.teacherLessons.createSuccess'));
        }
        setIsModalOpen(false);
        loadData();
      } catch (err) {
        notifyError(err, t('pages.teacherLessons.saveErr'));
      }
    },
    [editingLesson, loadData, t]
  );

  const handleDelete = useCallback(
    async (id: string) => {
      try {
        await mockService.deleteLesson(id);
        notifySuccess(t('pages.teacherLessons.deleteSuccess'));
        loadData();
      } catch (err) {
        notifyError(err, t('pages.teacherLessons.deleteErr'));
      }
    },
    [loadData, t]
  );

  // Active selected syllabus object memoized
  const activeSyllabus = useMemo(
    () => syllabi.find((s) => s.id === selectedSyllabus),
    [syllabi, selectedSyllabus]
  );

  // Table Columns strictly typed with ColumnsType<Lesson> and memoized
  const columns: ColumnsType<Lesson> = useMemo(
    () => [
      {
        title: t('common.stt'),
        dataIndex: 'orderIndex',
        key: 'orderIndex',
        width: 75,
        align: 'center',
        render: (orderIndex: number) => (
          <Tag color="geekblue" className="m-0 font-semibold text-xs">
            {t('pages.teacherLessons.lessonBadge', { index: orderIndex })}
          </Tag>
        ),
      },
      {
        title: t('pages.teacherLessons.colTopic'),
        dataIndex: 'title',
        key: 'title',
        ellipsis: true,
        render: (title: string, record: Lesson) => (
          <div className="overflow-hidden min-w-0">
            <button
              type="button"
              className="velica-cell-title text-left bg-transparent border-0 p-0 cursor-pointer hover:text-brand-color transition-colors d-block truncate font-semibold w-full"
              onClick={() => navigate(ROUTE_PATHS.TEACHER.LESSONS_DETAIL.replace(':id', record.id))}
              title={title}
              aria-label={t('pages.teacherLessons.viewTopicAria', { title })}
            >
              {title}
            </button>
            <span
              className="velica-cell-desc text-muted-color d-block truncate"
              title={record.description}
            >
              {record.description}
            </span>
          </div>
        ),
      },
      {
        title: t('pages.teacherLessons.colSyllabus'),
        dataIndex: 'syllabusName',
        key: 'syllabusName',
        width: 260,
        render: (name: string, record: Lesson) => (
          <button
            type="button"
            className="cursor-pointer text-brand-color font-semibold hover:underline max-w-full bg-transparent border-0 p-0 text-left min-w-0"
            onClick={() =>
              navigate(ROUTE_PATHS.TEACHER.SYLLABUS_DETAIL.replace(':id', record.syllabusId))
            }
            title={t('pages.teacherLessons.viewSyllabusTooltip')}
            aria-label={t('pages.teacherLessons.openSyllabusAria', { name: name || t('pages.teacherLessons.linkedWord') })}
          >
            <span className="truncate d-block">{name || t('pages.teacherLessons.viewSyllabusFallback')}</span>
          </button>
        ),
      },
      {
        title: t('pages.teacherLessons.colClo'),
        dataIndex: 'cloIds',
        key: 'cloIds',
        width: 135,
        render: (cloIds: string[] | undefined) => {
          const list = cloIds && cloIds.length > 0 ? cloIds : ['CLO1'];
          return (
            <div className="d-flex gap-1 flex-wrap">
              {list.map((clo) => (
                <Tag key={clo} color="blue" className="text-xs font-semibold m-0">
                  {clo}
                </Tag>
              ))}
            </div>
          );
        },
      },
      {
        title: t('pages.teacherLessons.colQBank'),
        dataIndex: 'questionCount',
        key: 'questionCount',
        width: 135,
        align: 'center',
        render: (count: number) => (
          <Tag color="purple" className="text-xs font-medium m-0 px-2 py-0.5">
            {t('pages.teacherLessons.qBankCount', { count: count || 0 })}
          </Tag>
        ),
      },
      {
        title: t('common.actions'),
        key: 'action',
        width: 175,
        fixed: 'right' as const,
        align: 'right' as const,
        render: (_: unknown, record: Lesson) => (
          <Button
            size="small"
            onClick={() => handleOpenEdit(record)}
            aria-label={t('pages.teacherLessons.editTopicAria', { title: record.title })}
          >
            {t('common.edit')}
          </Button>
        ),
      },
    ],
    [handleOpenEdit, t]
  );

  return (
    <div className="animate-fade-in">
      <PageBackBar
        fallbackTo={ROUTE_PATHS.TEACHER.SYLLABUS}
        extra={
          <Button
            type="primary"
            icon={<Plus size={16} aria-hidden="true" />}
            onClick={handleOpenCreate}
            className="velica-btn-primary"
            aria-label={t('pages.teacherLessons.createBtn')}
          >
            {t('pages.teacherLessons.createBtn')}
          </Button>
        }
      />

      <header className="velica-page-header">
        <div className="velica-page-header-start">
          <h1 className="velica-page-title">
            {t('pages.teacherLessons.title')}
          </h1>
        </div>
      </header>

      {/* Prominent Syllabus Context Banner if selected */}
      {activeSyllabus && (
        <section
          aria-label={t('pages.teacherLessons.activeSyllabusAria')}
          className="velica-card mb-3 p-3 bg-white border rounded-2 d-flex justify-between items-center flex-wrap gap-3"
        >
          <div>
            <div className="d-flex items-center gap-2 flex-wrap">
              <Tag color="geekblue" className="font-bold text-xs m-0">
                {activeSyllabus.code}
              </Tag>
              <span className="font-bold text-primary-color fs-15">{activeSyllabus.name}</span>
            </div>
            <div className="text-xs text-secondary-color mt-0.5">
              {t('pages.teacherLessons.activeSyllabusStats', {
                lessons: lessons.length,
                clos: activeSyllabus.learningObjectives?.length || 0,
                scale: activeSyllabus.scoringScale || 10,
              })}
            </div>
          </div>
          <div className="d-flex items-center gap-2">
            <Button
              icon={<BookOpen size={14} aria-hidden="true" />}
              onClick={() =>
                navigate(ROUTE_PATHS.TEACHER.SYLLABUS_DETAIL.replace(':id', activeSyllabus.id))
              }
              className="velica-btn-action text-xs"
              aria-label={t('pages.teacherLessons.viewActiveSyllabusAria', { name: activeSyllabus.name })}
            >
              {t('pages.teacherLessons.viewActiveSyllabusBtn')}
            </Button>
            <Button
              type="primary"
              icon={<Plus size={14} aria-hidden="true" />}
              onClick={handleOpenCreate}
              className="velica-btn-primary text-xs"
              aria-label={t('pages.teacherLessons.addTopicToSyllabusAria')}
            >
              {t('pages.teacherLessons.addTopicToSyllabusBtn')}
            </Button>
          </div>
        </section>
      )}

      {/* Main Table */}
      <main className="velica-table-container">
        <Table
          dataSource={lessons}
          columns={columns}
          rowKey="id"
          loading={loading}
          onRowView={(record) =>
            navigate(ROUTE_PATHS.TEACHER.LESSONS_DETAIL.replace(':id', record.id))
          }
          rowContextMenu={(record) => [
            {
              key: 'view',
              label: t('pages.teacherLessons.ctxViewQuestions'),
              onClick: () =>
                navigate(ROUTE_PATHS.TEACHER.LESSONS_DETAIL.replace(':id', record.id)),
            },
            {
              key: 'edit',
              label: t('common.edit'),
              onClick: () => handleOpenEdit(record),
            },
            ...(record.syllabusId
              ? [
                  {
                    key: 'syllabus',
                    label: t('pages.teacherLessons.ctxViewSyllabus'),
                    onClick: () =>
                      navigate(
                        ROUTE_PATHS.TEACHER.SYLLABUS_DETAIL.replace(':id', record.syllabusId)
                      ),
                  },
                ]
              : []),
            {
              key: 'delete',
              label: t('common.delete'),
              danger: true,
              dividerBefore: true,
              onClick: () => {
                Modal.confirm({
                  centered: true,
                  title: t('pages.teacherLessons.deleteConfirmTitle'),
                  content: t('pages.teacherLessons.deleteConfirmDesc'),
                  okText: t('common.delete'),
                  cancelText: t('common.cancel'),
                  okButtonProps: { danger: true },
                  onOk: () => handleDelete(record.id),
                });
              },
            },
          ]}
          pagination={{
            pageSize: 8,
            showSizeChanger: true,
            pageSizeOptions: ['8', '15', '25'],
            showTotal: (total, range) => t('pages.teacherLessons.showingFooter', { start: range[0], end: range[1], total }),
          }}
          scroll={{ x: 960 }}
        />
      </main>

      {/* Create / Edit Lesson Drawer Component */}
      <LessonFormDrawer
        open={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSubmit={handleFormSubmit}
        editingLesson={editingLesson}
        syllabi={syllabi}
        defaultSyllabusId={selectedSyllabus}
        defaultOrderIndex={lessons.length + 1}
      />
    </div>
  );
};
