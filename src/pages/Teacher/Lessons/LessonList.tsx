import { SystemTooltip } from "../../../components/velica/SystemTooltip";
import { useI18n } from "../../../i18n/I18n";
import { useListViewState } from '../../../router/useListViewState';
import { ActionMenu } from '../../../components/velica/ActionMenu';
import { RecordTable } from '../../../components/velica/RecordTable';
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Alert, Button, message, Modal, Tag, Select } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { BookOpen, ExternalLink, Layers } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { classService } from '../../../api/services';
import { Lesson, Syllabus } from '../../../interfaces/velica.interfaces';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';
import { FilterBar } from '../../../components/velica/FilterBar/FilterBar';
import { LessonFormDrawer, LessonFormValues } from './components/LessonFormDrawer';

export const LessonList: React.FC = () => {
  const { t: translateUI } = useI18n();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  // Single Source of Truth: derive directly from searchParams
  const selectedSyllabus = searchParams.get('syllabusId') || undefined;

  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [syllabi, setSyllabi] = useState<Syllabus[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState(false);
  const [search, setSearch] = useListViewState<string>('search', '');
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingLesson, setEditingLesson] = useState<Lesson | null>(null);

  // Load data callback memoized on selectedSyllabus
  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const [lesList, sylList] = await Promise.all([
        classService.getLessons(),
        classService.getSyllabi(),
      ]);
      setLessons(lesList);
      setSyllabi(sylList);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSyllabusFilterChange = useCallback(
    (val: string | undefined) => {
      if (val) {
        setSearchParams({ syllabusId: val });
      } else {
        setSearchParams({});
      }
    },
    [setSearchParams]
  );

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
      const payload = {
        ...values,
        content: values.content ?? editingLesson?.content ?? '',
      };
      if (editingLesson) {
        await classService.updateLesson(editingLesson.id, payload);
        message.success(translateUI("Cập nhật chủ đề theo đề cương thành công!"));
      } else {
        await classService.createLesson(payload);
        message.success(translateUI("Tạo chủ đề mới cho đề cương thành công!"));
      }
      setIsModalOpen(false);
      loadData();
    },
    [editingLesson, loadData]
  );

  const handleDelete = useCallback(
    async (id: string) => {
      await classService.deleteLesson(id);
      message.success(translateUI("Đã xóa chủ đề khỏi đề cương."));
      loadData();
    },
    [loadData]
  );

  // Filter lessons with useMemo to avoid re-calculating on unrelated renders
  const filteredLessons = useMemo(() => {
    const query = search.trim().toLowerCase();
    return lessons.filter((lesson) =>
      (!selectedSyllabus || lesson.syllabusId === selectedSyllabus) &&
      (!query || [lesson.title, lesson.description].some((value) => value.toLowerCase().includes(query))));
  }, [lessons, search, selectedSyllabus]);

  const nextOrderBySyllabus = useMemo(() => {
    const positions = new Map<string, number>();
    for (const lesson of lessons) {
      positions.set(lesson.syllabusId, Math.max(positions.get(lesson.syllabusId) ?? 1, lesson.orderIndex + 1));
    }
    return positions;
  }, [lessons]);

  const activeSyllabus = useMemo(
    () => syllabi.find((s) => s.id === selectedSyllabus),
    [syllabi, selectedSyllabus]
  );

  // Table Columns strictly typed with ColumnsType<Lesson> and memoized
  const columns: ColumnsType<Lesson> = useMemo(
    () => [
      {
        title: 'Tên Chủ đề & Phạm vi Kiến thức',
        dataIndex: 'title',
        key: 'title',
        ellipsis: true,
        render: (title: string, record: Lesson) => (
          <div className="overflow-hidden min-w-0">
            <button
              type="button"
              className="velica-cell-title text-left bg-transparent border-0 p-0 cursor-pointer hover:text-brand-color transition-colors font-semibold w-full"
              onClick={() => navigate(ROUTE_PATHS.TEACHER.LESSONS_DETAIL.replace(':id', record.id), { state: { syllabusId: selectedSyllabus } })}
              title={title}
              aria-label={translateUI("Xem chi tiết chủ đề: {name}", { name: title })}
            >
              {title}
            </button>
            <SystemTooltip title={record.description}><span
              className="velica-cell-desc text-muted-color d-block truncate"
            >
              {record.description}
            </span></SystemTooltip>
          </div>
        ),
      },
      {
        title: 'Thuộc Đề cương Môn học',
        dataIndex: 'syllabusName',
        key: 'syllabusName',
        width: 190,
        render: (name: string, record: Lesson) => (
          <button
            type="button"
            className="cursor-pointer d-inline-flex items-center gap-1.5 text-brand-color font-semibold hover:underline max-w-full bg-transparent border-0 p-0 text-left min-w-0"
            onClick={() =>
              navigate(ROUTE_PATHS.TEACHER.SYLLABUS_DETAIL.replace(':id', record.syllabusId))
            }
            title={translateUI("Bấm để xem chi tiết Đề cương học phần này")}
            aria-label={translateUI("Mở đề cương môn học {name}", { name: name || 'liên kết' })}
          >
            <BookOpen size={14} className="flex-shrink-0" aria-hidden="true" />
            <span className="truncate">{name || translateUI("Xem đề cương")}</span>
            <ExternalLink size={12} className="flex-shrink-0 text-muted-color" aria-hidden="true" />
          </button>
        ),
      },
      {
        title: 'Chuẩn CLO',
        dataIndex: 'cloIds',
        key: 'cloIds',
        width: 118,
        render: (cloIds: string[] | undefined) => {
          const list = cloIds ?? [];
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
        title: 'Ngân hàng câu hỏi',
        dataIndex: 'questionCount',
        key: 'questionCount',
        width: 110,
        align: 'center',
        render: (count: number) => (
          <Tag color="purple" className="text-xs font-medium m-0 px-2 py-0.5">
            {count || 0} {translateUI("câu hỏi")}
          </Tag>
        ),
      },
      {
        title: 'Thao tác',
        key: 'action',
        width: 84,
        align: 'right' as const,
        render: (_: unknown, record: Lesson) => (
          <ActionMenu compact label={translateUI("Thao tác chủ đề {name}", { name: record.title })} items={[
            { key: 'view', label: translateUI("Xem câu hỏi"), onClick: () => navigate(ROUTE_PATHS.TEACHER.LESSONS_DETAIL.replace(':id', record.id), { state: { syllabusId: selectedSyllabus } }) },
            { key: 'edit', label: translateUI("Chỉnh sửa"), onClick: () => handleOpenEdit(record) },
            { key: 'delete', label: translateUI("Xóa chủ đề"), danger: true, onClick: () => Modal.confirm({
              icon: null,
              title: 'Xóa chủ đề ' + record.title + '?', content: translateUI("Chủ đề sẽ bị xóa khỏi đề cương."),
              okText: translateUI("Xóa"), cancelText: translateUI("Hủy"), okButtonProps: { danger: true }, onOk: () => handleDelete(record.id),
            }) },
          ]} />
        ),
      },
    ],
    [navigate, handleOpenEdit, handleDelete]
  );

  return (
    <div className="animate-fade-in">
      {/* Modern Header */}
      <header className="velica-page-header">
        <div className="velica-page-header-start">
          <h1 className="velica-page-title">{translateUI("Chủ đề bài giảng")}</h1>
        </div>

        <div className="velica-page-header-end">
          <Button
            type="primary"
            onClick={handleOpenCreate}
            className="velica-btn-primary"
            aria-label={translateUI("Tạo chủ đề mới cho đề cương")}
          >
            {translateUI("Tạo chủ đề mới")}
          </Button>
        </div>
      </header>

      {/* Prominent Syllabus Context Banner if selected */}
      {activeSyllabus && (
        <section
          aria-label={translateUI('Thông tin đề cương đang lọc')}
          className="velica-card mb-3 p-3 bg-white border rounded-3 shadow-xs d-flex justify-between items-center flex-wrap gap-3"
        >
          <div className="d-flex items-center gap-3">
            <div
              className="p-2 bg-indigo-50 text-brand-color rounded-2 d-flex items-center justify-center"
              style={{ width: 42, height: 42 }}
              aria-hidden="true"
            >
              <Layers size={22} />
            </div>
            <div>
              <div className="d-flex items-center gap-2 flex-wrap">
                <Tag color="geekblue" className="font-bold text-xs m-0">
                  {activeSyllabus.code}
                </Tag>
                <span className="font-bold text-primary-color fs-15">{activeSyllabus.name}</span>
              </div>
              <div className="text-xs text-secondary-color mt-0.5">
                {translateUI("Đang hiển thị")} {filteredLessons.length} {translateUI("chủ đề bài giảng thuộc đề cương này •")}{' '}
                {activeSyllabus.learningObjectives?.length || 0} {translateUI("chuẩn đầu ra CLO • Thang điểm")}{' '}
                {activeSyllabus.scoringScale || 10}
              </div>
            </div>
          </div>
          <div className="d-flex items-center gap-2">
            <Button
              onClick={() =>
                navigate(ROUTE_PATHS.TEACHER.SYLLABUS_DETAIL.replace(':id', activeSyllabus.id))
              }
              className="velica-btn-action text-xs"
              aria-label={translateUI("Xem chi tiết đề cương {name}", { name: activeSyllabus.name })}
            >
              {translateUI("Xem chi tiết Đề cương này ↗")}
            </Button>
          </div>
        </section>
      )}

      {/* Search & Filter Toolbar */}
      <FilterBar initialSearch={search}
        placeholder={translateUI("Tìm kiếm theo tiêu đề chủ đề hoặc mô tả...")}
        onSearchChange={setSearch}
        onClearFilters={() => handleSyllabusFilterChange(undefined)}
        hasActiveFilters={Boolean(selectedSyllabus)}
      >
        <Select
          allowClear
          placeholder={translateUI("Lọc theo Đề cương môn học")}
          className="velica-form-col-fixed-lg"
          value={selectedSyllabus}
          onChange={handleSyllabusFilterChange}
          aria-label={translateUI('Lọc theo đề cương môn học')}
        >
          {syllabi.map((s) => (
            <Select.Option key={s.id} value={s.id}>
              {s.code} - {s.name}
            </Select.Option>
          ))}
        </Select>
      </FilterBar>

      {/* Main Table */}
      {loadError && <Alert type="error" className="mb-3" message={translateUI("Không thể tải chủ đề bài giảng.")}
        action={<Button size="small" onClick={() => void loadData()}>{translateUI("Thử lại")}</Button>} />}
      <RecordTable
          dataSource={filteredLessons}
          columns={columns}
          rowKey="id"
          loading={loading}
          scroll={{ x: 720 }}
        />

      {/* Create / Edit Lesson Drawer Component */}
      <LessonFormDrawer
        open={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSubmit={handleFormSubmit}
        editingLesson={editingLesson}
        syllabi={syllabi}
        defaultSyllabusId={selectedSyllabus}
        nextOrderBySyllabus={nextOrderBySyllabus}
      />
    </div>
  );
};
