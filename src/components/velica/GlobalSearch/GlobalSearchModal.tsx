import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Modal, Input, Tag, Badge } from 'antd';
import {
  Search,
  BookOpen,
  FileCheck2,
  GraduationCap,
  ClipboardList,
  Layers,
  Compass,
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
import { useTranslation } from 'react-i18next';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';
import { mockService } from '../../../api/mocks/mockService';
import { UserRole } from '../../../constants/roleConstants';
import {
  Assessment,
  ClassRoom,
  Question,
  Rubric,
} from '../../../interfaces/velica.interfaces';

export interface GlobalSearchModalProps {
  open: boolean;
  onClose: () => void;
  activeRole: UserRole;
}

interface SearchItem {
  id: string;
  title: string;
  category: string;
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
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [classes, setClasses] = useState<ClassRoom[]>([]);
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [rubrics, setRubrics] = useState<Rubric[]>([]);
  const inputRef = useRef<any>(null);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setSelectedIndex(0);
    setTimeout(() => {
      inputRef.current?.focus();
    }, 100);

    let cancelled = false;
    Promise.all([
      mockService.getClasses(),
      mockService.getAssessments(),
      mockService.getQuestions(),
      mockService.getRubrics(),
    ]).then(([clsList, asmList, qList, rubList]) => {
      if (cancelled) return;
      setClasses(clsList);
      setAssessments(asmList);
      setQuestions(qList);
      setRubrics(rubList);
    });
    return () => {
      cancelled = true;
    };
  }, [open]);

  // Master Search Index
  const allItems: SearchItem[] = useMemo(() => {
    const catPages = t('components.globalSearch.catPages');
    const catClasses = t('components.globalSearch.catClasses');
    const catAssessments = t('components.globalSearch.catAssessments');
    const catQBank = t('components.globalSearch.catQBank');
    return [
      // Navigation / Pages
      {
        id: 'nav-teacher-dash',
        title: t('components.globalSearch.navTeacherDashTitle'),
        category: catPages,
        description: t('components.globalSearch.navTeacherDashDesc'),
        path: ROUTE_PATHS.TEACHER.CLASSES,
        icon: <GraduationCap size={16} className="text-brand-color" />,
        roles: ['TEACHER'],
      },
      {
        id: 'nav-student-classes',
        title: t('components.globalSearch.navStudentClassesTitle'),
        category: catPages,
        description: t('components.globalSearch.navStudentClassesDesc'),
        path: ROUTE_PATHS.STUDENT.CLASSES,
        icon: <BookOpen size={16} className="text-brand-color" />,
        roles: ['STUDENT'],
      },
      {
        id: 'nav-student-assessments',
        title: t('components.globalSearch.navStudentAsmTitle'),
        category: catPages,
        description: t('components.globalSearch.navStudentAsmDesc'),
        path: ROUTE_PATHS.STUDENT.ASSESSMENTS,
        badge: t('components.globalSearch.badgeExam'),
        badgeColor: 'blue',
        icon: <FileCheck2 size={16} className="text-brand-color" />,
        roles: ['STUDENT'],
      },
      {
        id: 'nav-student-mock',
        title: t('components.globalSearch.navStudentMockTitle'),
        category: catAssessments,
        description: t('components.globalSearch.navStudentMockDesc'),
        path: '/student/assessments/asm-practice/instructions',
        badge: t('components.globalSearch.badgePractice'),
        badgeColor: 'blue',
        icon: <Compass size={16} className="text-brand-color" />,
        roles: ['STUDENT'],
      },
      {
        id: 'nav-student-appeals',
        title: t('components.globalSearch.navStudentAppealsTitle'),
        category: catPages,
        description: t('components.globalSearch.navStudentAppealsDesc'),
        path: ROUTE_PATHS.STUDENT.GRADE_REVIEWS,
        icon: <ShieldCheck size={16} className="text-brand-color" />,
        roles: ['STUDENT'],
      },
      {
        id: 'nav-teacher-classes',
        title: t('components.globalSearch.navTeacherClassesTitle'),
        category: catPages,
        description: t('components.globalSearch.navTeacherClassesDesc'),
        path: ROUTE_PATHS.TEACHER.CLASSES,
        icon: <GraduationCap size={16} className="text-brand-color" />,
        roles: ['TEACHER'],
      },
      {
        id: 'nav-teacher-qbank',
        title: t('components.globalSearch.navTeacherQBankTitle'),
        category: catPages,
        description: t('components.globalSearch.navTeacherQBankDesc'),
        path: ROUTE_PATHS.TEACHER.QUESTION_BANK,
        badge: '162',
        badgeColor: 'cyan',
        icon: <ClipboardList size={16} className="text-brand-color" />,
        roles: ['TEACHER'],
      },
      {
        id: 'nav-teacher-rubrics',
        title: t('components.globalSearch.navTeacherRubricsTitle'),
        category: catPages,
        description: t('components.globalSearch.navTeacherRubricsDesc'),
        path: ROUTE_PATHS.TEACHER.RUBRICS,
        icon: <Award size={16} className="text-brand-color" />,
        roles: ['TEACHER'],
      },
      {
        id: 'nav-teacher-builder',
        title: t('components.globalSearch.navTeacherBuilderTitle'),
        category: catPages,
        description: t('components.globalSearch.navTeacherBuilderDesc'),
        path: ROUTE_PATHS.TEACHER.ASSESSMENT_BUILDER,
        badge: t('components.globalSearch.badgeCreate'),
        badgeColor: 'orange',
        icon: <FileCheck2 size={16} className="text-brand-color" />,
        roles: ['TEACHER'],
      },
      {
        id: 'nav-teacher-grading',
        title: t('components.globalSearch.navTeacherGradingTitle'),
        category: catPages,
        description: t('components.globalSearch.navTeacherGradingDesc'),
        path: ROUTE_PATHS.TEACHER.GRADING_QUEUE,
        badge: t('components.globalSearch.badgePending'),
        badgeColor: 'red',
        icon: <Award size={16} className="text-brand-color" />,
        roles: ['TEACHER'],
      },
      {
        id: 'nav-teacher-appeals',
        title: t('components.globalSearch.navTeacherAppealsTitle'),
        category: catPages,
        description: t('components.globalSearch.navTeacherAppealsDesc'),
        path: '/teacher/assessments/asm-1/appeals',
        icon: <ShieldCheck size={16} className="text-brand-color" />,
        roles: ['TEACHER'],
      },

      // Classes (from mockService)
      ...classes
        .filter((cls) => !cls.isDeleted)
        .map((cls) => ({
          id: cls.id,
          title: `${cls.code} — ${cls.name}`,
          category: catClasses,
          description: `${cls.teacherName} • ${cls.memberCount} ${t('common.studentsUnit')} • ${cls.term}`,
          path:
            activeRole === 'STUDENT'
              ? ROUTE_PATHS.STUDENT.CLASS_DETAIL.replace(':id', cls.id)
              : ROUTE_PATHS.TEACHER.CLASS_DETAIL.replace(':id', cls.id),
          badge: cls.code,
          badgeColor: 'blue',
          icon: <GraduationCap size={16} className="text-brand-color" />,
        })),

      // Assessments (from mockService)
      ...assessments
        .filter((asm) => activeRole !== 'STUDENT' || asm.status !== 'DRAFT')
        .map((asm) => ({
          id: asm.id,
          title: asm.title,
          category: catAssessments,
          description: `${asm.className || asm.classId} • ${asm.timeLimitMinutes} ${t('common.minutesUnit')} • ${asm.weight}%`,
          path:
            activeRole === 'STUDENT'
              ? ROUTE_PATHS.STUDENT.ASSESSMENT_INSTRUCTIONS.replace(':id', asm.id)
              : ROUTE_PATHS.TEACHER.ASSESSMENT_RESULTS.replace(':id', asm.id),
          badge: t(`categories.assessmentTypes.${asm.type}`, { defaultValue: asm.type }),
          badgeColor: 'geekblue',
          icon: <FileCheck2 size={16} className="text-brand-color" />,
        })),

      // Question Bank & Rubrics (from mockService, Teacher & Admin)
      ...questions.slice(0, 12).map((qItem) => ({
        id: qItem.id,
        title: qItem.content,
        category: catQBank,
        description: `${t(`categories.difficulties.${qItem.difficulty}`, { defaultValue: qItem.difficulty })} • ${qItem.cloId || 'CLO'} • ${qItem.points} ${t('common.pointsUnit')}`,
        path: ROUTE_PATHS.TEACHER.QUESTION_BANK,
        badge: qItem.cloId || t(`categories.questionTypes.${qItem.type}`, { defaultValue: qItem.type }),
        badgeColor: 'green',
        icon: <ClipboardList size={16} className="text-brand-color" />,
        roles: ['TEACHER', 'ADMIN'] as UserRole[],
      })),
      ...rubrics.map((rub) => ({
        id: rub.id,
        title: rub.title,
        category: catQBank,
        description: `${rub.totalMaxScore ? `${rub.totalMaxScore} ${t('common.pointsUnit')} • ` : ''}${rub.criteria?.length || 0} ${t('pages.rubrics.criteriaUnit')}`,
        path: ROUTE_PATHS.TEACHER.RUBRICS_DETAIL.replace(':id', rub.id),
        badge: 'Rubric',
        badgeColor: 'gold',
        icon: <Award size={16} className="text-brand-color" />,
        roles: ['TEACHER', 'ADMIN'] as UserRole[],
      })),
    ];
  }, [t, activeRole, classes, assessments, questions, rubrics]);

  // Filter items based on active search query and role compatibility
  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allItems.filter((item) => {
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
  }, [allItems, query, activeRole]);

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
            placeholder={t('components.globalSearch.placeholder')}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            className="p-0 text-sm font-medium w-100"
          />
          <span className="badge bg-light text-muted-color border font-monospace px-2 py-1 text-xs">
            {t('components.globalSearch.escHint')}
          </span>
        </div>

        {/* Results List */}
        <div className="velica-command-results-list max-h-460 overflow-y-auto p-2 bg-light">
          {filteredItems.length === 0 ? (
            <div className="text-center py-5 text-muted-color">
              <Search size={28} className="text-muted mb-2 opacity-50" />
              <div className="font-semibold text-sm">{t('components.globalSearch.emptyTitle')}</div>
              <div className="text-xs text-muted-color mt-1">
                {t('components.globalSearch.emptyHint')}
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
                      border: isSelected ? '1px solid #0B63CE' : '1px solid transparent',
                    }}
                  >
                    <div className="d-flex items-center gap-3 overflow-hidden flex-1">
                      <div
                        className="d-flex items-center justify-center rounded-2 flex-shrink-0"
                        style={{
                          width: 32,
                          height: 32,
                          backgroundColor: isSelected ? '#EBF3FF' : '#EFF3F8',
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
              <kbd className="border bg-light px-1 py-0.5 rounded">↓</kbd> {t('components.globalSearch.moveHint')}
            </span>
            <span>
              <kbd className="border bg-light px-1 py-0.5 rounded">↵</kbd> {t('components.globalSearch.selectHint')}
            </span>
          </div>
          <div>
            <span>{t('components.globalSearch.footerBrand')}</span>
          </div>
        </div>
      </div>
    </Modal>
  );
};
