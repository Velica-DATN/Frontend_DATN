import { useI18n } from "../../../i18n/I18n";
import { LoadingState } from '../LoadingState';
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Modal, Input, Tag, Badge } from 'antd';
import {
  Search,
  BookOpen,
  FileCheck2,
  GraduationCap,
  ClipboardList,
  Layers,
  ArrowRight,
  ShieldCheck,
  Award,
  Users,
  Settings,
  HelpCircle,
  Clock,
  CheckCircle2,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';
import { assessmentService, classService, questionService } from '../../../api/services';
import { useCurrentUser } from '../../../context/AuthContext';
import { UserRole } from '../../../constants/roleConstants';

export interface GlobalSearchModalProps {
  open: boolean;
  onClose: () => void;
  activeRole: UserRole;
}

interface SearchItem {
  id: string;
  title: string;
  category: 'Trang & Chức năng' | 'Lớp học & Học phần' | 'Kỳ thi & Đánh giá' | 'Ngân hàng & Rubric';
  description?: string;
  path: string;
  badge?: string;
  badgeColor?: string;
  icon: React.ReactNode;
  roles?: UserRole[];
}

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({
  open,
  onClose,
  activeRole,
}) => {
  const { t: translateUI } = useI18n();
  const currentUser = useCurrentUser();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<any>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => {
        inputRef.current?.focus();
      }, 100);
    }
  }, [open]);

  const [records, setRecords] = useState<SearchItem[]>([]);
  const [recordStatus, setRecordStatus] = useState<'loading' | 'ready' | 'error'>('ready');

  useEffect(() => {
    if (!open) return;
    let active = true;
    setRecords([]);
    setRecordStatus('ready');
    if (activeRole !== 'TEACHER' && activeRole !== 'STUDENT') return;
    setRecordStatus('loading');
    const teacher = activeRole === 'TEACHER';
    void Promise.all([
      teacher ? classService.getAll() : classService.getForStudent(),
      teacher ? assessmentService.getAll() : assessmentService.getForStudent(),
      teacher ? questionService.getAll() : [],
      teacher ? questionService.getRubrics() : [],
    ]).then(([rooms, exams, questions, rubrics]) => {
      if (!active) return;
      const owned = teacher ? rooms.filter((room) => !room.isDeleted && room.teacherId === currentUser.id) : rooms;
      const classNames = new Map(owned.map((room) => [room.id, room.name]));
      setRecords([
        ...owned.map((room): SearchItem => ({
          id: 'class-' + room.id, title: room.code + ' · ' + room.name, category: 'Lớp học & Học phần',
          path: (teacher ? ROUTE_PATHS.TEACHER.CLASS_DETAIL : ROUTE_PATHS.STUDENT.CLASS_DETAIL).replace(':id', encodeURIComponent(room.id)),
          icon: <GraduationCap size={16} className="text-brand-color" />, roles: [activeRole],
        })),
        ...exams.filter((exam) => classNames.has(exam.classId)).map((exam): SearchItem => ({
          id: 'exam-' + exam.id, title: exam.title, category: 'Kỳ thi & Đánh giá', description: classNames.get(exam.classId),
          path: (teacher ? ROUTE_PATHS.TEACHER.ASSESSMENT_BUILDER_EDIT : ROUTE_PATHS.STUDENT.ASSESSMENT_INSTRUCTIONS).replace(':id', encodeURIComponent(exam.id)),
          icon: <FileCheck2 size={16} className="text-brand-color" />, roles: [activeRole],
        })),
        ...questions.map((question): SearchItem => ({
          id: 'question-' + question.id, title: question.content, category: 'Ngân hàng & Rubric', description: question.id,
          path: ROUTE_PATHS.TEACHER.QUESTION_BANK + '?q=' + encodeURIComponent(question.id),
          icon: <ClipboardList size={16} className="text-brand-color" />, roles: [activeRole],
        })),
        ...rubrics.map((rubric): SearchItem => ({
          id: 'rubric-' + rubric.id, title: rubric.title, category: 'Ngân hàng & Rubric', description: rubric.description,
          path: ROUTE_PATHS.TEACHER.RUBRICS_DETAIL.replace(':id', encodeURIComponent(rubric.id)),
          icon: <Award size={16} className="text-brand-color" />, roles: [activeRole],
        })),
      ]);
      setRecordStatus('ready');
    }).catch(() => { if (active) setRecordStatus('error'); });
    return () => { active = false; };
  }, [open, activeRole]);

  const allItems: SearchItem[] = useMemo(() => {
    return [
      // Navigation / Pages
      {
        id: 'nav-teacher-dash',
        title: 'Bảng điều khiển Giảng viên',
        category: 'Trang & Chức năng',
        description: 'Quản lý danh sách lớp học phần, sĩ số, bài thi và sinh viên',
        path: ROUTE_PATHS.TEACHER.CLASSES,
        icon: <GraduationCap size={16} className="text-brand-color" />,
        roles: ['TEACHER'],
      },
      {
        id: 'nav-student-classes',
        title: 'Lớp học phần của tôi',
        category: 'Trang & Chức năng',
        description: 'Danh sách lớp đăng ký, bảng điểm thành phần, đề cương học phần',
        path: ROUTE_PATHS.STUDENT.CLASSES,
        icon: <GraduationCap size={16} className="text-brand-color" />,
        roles: ['STUDENT'],
      },
      {
        id: 'nav-student-assessments',
        title: 'Bài thi & Kỳ kiểm tra',
        category: 'Trang & Chức năng',
        description: 'Danh sách bài kiểm tra trắc nghiệm, tự luận, thi thử nghiệm',
        path: ROUTE_PATHS.STUDENT.ASSESSMENTS,
        badge: 'Khảo thí',
        badgeColor: 'blue',
        icon: <FileCheck2 size={16} className="text-brand-color" />,
        roles: ['STUDENT'],
      },
      {
        id: 'nav-student-appeals',
        title: 'Lịch sử Đơn đề nghị Phúc khảo',
        category: 'Trang & Chức năng',
        description: 'Theo dõi tiến độ chấm lại và phản hồi từ giảng viên',
        path: ROUTE_PATHS.STUDENT.GRADE_REVIEWS,
        icon: <ShieldCheck size={16} className="text-brand-color" />,
        roles: ['STUDENT'],
      },
      {
        id: 'nav-teacher-classes',
        title: 'Quản lý Lớp học phần',
        category: 'Trang & Chức năng',
        description: 'Danh sách lớp phụ trách và thống kê chuẩn đầu ra',
        path: ROUTE_PATHS.TEACHER.CLASSES,
        icon: <GraduationCap size={16} className="text-brand-color" />,
        roles: ['TEACHER'],
      },
      {
        id: 'nav-teacher-qbank',
        title: 'Ngân hàng Câu hỏi Khảo thí',
        category: 'Trang & Chức năng',
        description: 'Câu hỏi phân loại theo thang đo nhận thức Bloom',
        path: ROUTE_PATHS.TEACHER.QUESTION_BANK,
        icon: <ClipboardList size={16} className="text-brand-color" />,
        roles: ['TEACHER'],
      },
      {
        id: 'nav-teacher-rubrics',
        title: 'Tiêu chí Rubric Chấm Tự luận',
        category: 'Trang & Chức năng',
        description: 'Khung ma trận đánh giá tự luận định lượng và mức độ đạt',
        path: ROUTE_PATHS.TEACHER.RUBRICS,
        icon: <Award size={16} className="text-brand-color" />,
        roles: ['TEACHER'],
      },
      {
        id: 'nav-teacher-builder',
        title: 'Soạn Đề thi Mới (Assessment Builder)',
        category: 'Trang & Chức năng',
        description: 'Thông tin và lịch, cấu trúc đề, rà soát',
        path: ROUTE_PATHS.TEACHER.ASSESSMENT_BUILDER,
        badge: 'Tạo mới',
        badgeColor: 'orange',
        icon: <FileCheck2 size={16} className="text-brand-color" />,
        roles: ['TEACHER'],
      },
      {
        id: 'nav-teacher-grading',
        title: 'Hàng đợi Chấm bài Tự luận',
        category: 'Trang & Chức năng',
        description: 'Chấm bài thi tự luận sinh viên theo khung tiêu chí Rubric',
        path: ROUTE_PATHS.TEACHER.GRADING_QUEUE,
        badge: 'Cần chấm',
        badgeColor: 'red',
        icon: <Award size={16} className="text-brand-color" />,
        roles: ['TEACHER'],
      },
      {
        id: 'nav-teacher-appeals',
        title: 'Xử lý Đơn Phúc khảo Điểm',
        category: 'Trang & Chức năng',
        description: 'Xem xét lý do khiếu nại điểm thi và điều chỉnh điểm số',
        path: ROUTE_PATHS.TEACHER.GRADE_APPEALS,
        icon: <ShieldCheck size={16} className="text-brand-color" />,
        roles: ['TEACHER'],
      },

    ];
  }, []);

  // Filter items based on active search query and role compatibility
  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...allItems, ...(q ? records : [])].filter((item) => {
      // Role filter if specified
      if (item.roles && !item.roles.includes(activeRole)) {
        return false;
      }

      if (!q) return true;

      const titleMatch = item.title.toLowerCase().includes(q);
      const descMatch = item.description?.toLowerCase().includes(q);
      const catMatch = item.category.toLowerCase().includes(q);
      return titleMatch || descMatch || catMatch;
    });
  }, [allItems, query, activeRole, records]);

  // Keyboard navigation inside modal
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev < filteredItems.length - 1 ? prev + 1 : prev));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev > 0 ? prev - 1 : 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filteredItems[selectedIndex]) {
        handleSelectItem(filteredItems[selectedIndex]);
      }
    } else if (e.key === 'Escape') {
      onClose();
    }
  };

  const handleSelectItem = (item: SearchItem) => {
    onClose();
    // Adapt path for student if clicking class
    if (activeRole === 'STUDENT' && item.path.startsWith('/teacher/classes/')) {
      const clsId = item.path.split('/').pop();
      navigate(`/student/classes/${clsId}`);
      return;
    }
    navigate(item.path);
  };

  return (
    <Modal
      open={open}
      onCancel={onClose}
      footer={null}
      closable={false}
      width={640}
      styles={{
        content: {
          padding: 0,
          borderRadius: '14px',
          overflow: 'hidden',
          boxShadow: '0 20px 48px -12px rgba(16, 24, 40, 0.25)',
        },
      }}
    >
      <div className="velica-command-search-box" onKeyDown={handleKeyDown}>
        {/* Search Input Bar */}
        <div className="d-flex items-center px-3 py-2 border-bottom bg-white gap-2">
          <Search size={18} className="text-muted-color flex-shrink-0" />
          <Input
            ref={inputRef}
            id="velica-spotlight-input"
            autoFocus
            variant="borderless"
            placeholder={translateUI("Tìm kiếm trang, lớp học, đề thi, ngân hàng câu hỏi...")}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            className="p-0 text-sm font-medium w-100"
          />
          <span className="badge bg-light text-muted-color border font-monospace px-2 py-1 text-xs">
            {translateUI("ESC để đóng")}
          </span>
        </div>

        {/* Results List */}
        <div className="velica-command-results-list max-h-460 overflow-y-auto p-2 bg-light">
          {filteredItems.length === 0 && recordStatus === 'loading' ? <LoadingState variant="inline" label={translateUI("Đang tải kết quả")} /> : filteredItems.length === 0 ? (
            <div className="text-center py-5 text-muted-color">
              <Search size={28} className="text-muted mb-2 opacity-50" />
              <div className="font-semibold text-sm">{translateUI("Không tìm thấy kết quả phù hợp")}</div>
              <div className="text-xs text-muted-color mt-1">
                {recordStatus === 'error'
                  ? translateUI("Không tải được dữ liệu. Hãy mở lại ô tìm kiếm.") : translateUI("Thử tên lớp, đề thi, câu hỏi hoặc rubric.")}
              </div>
            </div>
          ) : (
            <div className="d-flex flex-col gap-1">
              {filteredItems.map((item, idx) => {
                const isSelected = idx === selectedIndex;
                return (
                  <div
                    key={item.id}
                    onClick={() => handleSelectItem(item)}
                    onMouseEnter={() => setSelectedIndex(idx)}
                    className={`d-flex items-center justify-between p-2 rounded-2 cursor-pointer transition-all ${
                      isSelected
                        ? 'bg-white shadow-xs border-primary'
                        : 'hover-bg-white border-transparent'
                    }`}
                    style={{
                      border: isSelected ? '1px solid #176B87' : '1px solid transparent',
                    }}
                  >
                    <div className="d-flex items-center gap-3 overflow-hidden flex-1">
                      <div
                        className="d-flex items-center justify-center rounded-2 flex-shrink-0"
                        style={{
                          width: 32,
                          height: 32,
                          backgroundColor: isSelected ? '#EBF4F6' : '#F2F4F7',
                        }}
                      >
                        {item.icon}
                      </div>

                      <div className="overflow-hidden">
                        <div className="d-flex items-center gap-2">
                          <span className="font-semibold text-sm text-primary-color text-truncate">
                            {item.title}
                          </span>
                          {item.badge && (
                            <Tag
                              color={item.badgeColor || 'default'}
                              className="m-0 text-2xs py-0 px-1 font-semibold"
                            >
                              {item.badge}
                            </Tag>
                          )}
                        </div>
                        {item.description && (
                          <div className="text-xs text-muted-color text-truncate">
                            {item.description}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="d-flex items-center gap-2 flex-shrink-0 ms-2">
                      <span className="badge bg-light text-muted-color text-2xs">
                        {item.category}
                      </span>
                      {isSelected && (
                        <ArrowRight size={14} className="text-brand-color" />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Modal Footer Key Hints */}
        <div className="d-flex items-center justify-between px-3 py-2 border-top bg-white text-2xs text-muted-color">
          <div className="d-flex items-center gap-3">
            <span>
              <kbd className="border bg-light px-1 py-0.5 rounded">↑</kbd>{' '}
              <kbd className="border bg-light px-1 py-0.5 rounded">↓</kbd> {translateUI("để di chuyển")}
            </span>
            <span>
              <kbd className="border bg-light px-1 py-0.5 rounded">↵</kbd> {translateUI("để chọn")}
            </span>
          </div>
          <div>
            <span>Velica Academic Spotlight Search</span>
          </div>
        </div>
      </div>
    </Modal>
  );
};
