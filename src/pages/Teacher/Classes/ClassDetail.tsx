import React, { useState, useEffect, useMemo } from 'react';
import {
  Button,
  Space,
  Typography,
  Form,
  Input,
  Select,
  message,
  Modal,
  Drawer,
  Popconfirm,
  Tag,
  Avatar,
  Card,
  Row,
  Col,
  Tabs,
  Segmented,
  Progress,
  Dropdown,
  Alert,
  Tooltip as AntdTooltip,
} from 'antd';
import { ActionTable as Table } from '@/components/velica/ActionTable/ActionTable';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  Legend,
  Cell,
  ReferenceLine,
} from 'recharts';
import { ProgressBar as BsProgressBar } from 'react-bootstrap';
import {
  ArrowLeft,
  UserPlus,
  Ban,
  Trash2,
  Mail,
  BarChart3,
  Download,
  Edit,
  TrendingUp,
  Users,
  Target,
  BookOpen,
  Layers,
  ShieldAlert,
  RotateCcw,
  Eye,
  FileText,
  FileSpreadsheet,
  AlertTriangle,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  GraduationCap,
  Copy,
  Tv,
  CheckCircle,
  MoreVertical,
  History,
  FileCheck,
  UploadCloud,
  MessageSquare,
  RefreshCw,
  Shield,
} from 'lucide-react';
import { useNavigate, useParams, useSearchParams, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { mockService } from '../../../api/mocks/mockService';
import {
  ClassMember,
  ClassRoom,
  Syllabus,
  Assessment,
  QuestionDifficultyStat,
  Submission,
} from '../../../interfaces/velica.interfaces';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';
import { ROLE } from '../../../constants/roleConstants';
import { ASSESSMENT_STATUS } from '../../../constants/assessmentConstants';
import { CLASS_MEMBER_STATUS_CATALOG } from '../../../constants/catalogConstants';
import { FilterBar } from '../../../components/velica/FilterBar/FilterBar';
import { StatCard } from '../../../components/velica/StatCard/StatCard';
import { StatusBadge } from '../../../components/velica/StatusBadge/StatusBadge';
import { SyllabusView } from '../../../components/velica/SyllabusView/SyllabusView';
import { ClassGradebookTab } from './components/ClassGradebookTab';
import { ClassStreamTab } from './components/ClassStreamTab';
import { ImportRosterDrawer } from './components/ImportRosterDrawer';
import { notifySuccess, notifyError } from '../../../utils/notify';
import { getScoreColorClass, isLowScore } from '../../../utils/scoreUtils';
import { ClassAnalyticsPerformanceView } from './components/ClassAnalyticsPerformanceView';

const { Title, Text, Paragraph } = Typography;

export const ClassDetail: React.FC = () => {
  const { t, i18n } = useTranslation();
  const locale = i18n.language === 'en' ? 'en-US' : 'vi-VN';
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();

  // Core Data States
  const [currentClass, setCurrentClass] = useState<ClassRoom | null>(null);
  const [syllabi, setSyllabi] = useState<Syllabus[]>([]);
  const [members, setMembers] = useState<ClassMember[]>([]);
  const [classAssessments, setClassAssessments] = useState<Assessment[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [questionStats, setQuestionStats] = useState<QuestionDifficultyStat[]>([]);
  const [loading, setLoading] = useState(true);

  // Filter & Active tab states
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const isGradebookRoute =
    location.pathname.endsWith('/grades') ||
    location.pathname.endsWith('/gradebook') ||
    searchParams.get('tab') === 'gradebook';
  const rawTab = searchParams.get('tab');
  const rawSubView = searchParams.get('subView');
  const initialTab = isGradebookRoute || rawTab === 'gradebook' ? 'analytics' : (rawTab || 'overview');
  const [activeTabKey, setActiveTabKey] = useState(initialTab);
  const [analyticsSubView, setAnalyticsSubView] = useState<'GRADEBOOK' | 'COMPARATIVE' | 'PSYCHOMETRICS'>(
    rawSubView === 'PSYCHOMETRICS'
      ? 'PSYCHOMETRICS'
      : rawSubView === 'COMPARATIVE'
      ? 'COMPARATIVE'
      : 'GRADEBOOK'
  );
  const [selectedAssessmentForPsychometrics, setSelectedAssessmentForPsychometrics] = useState<string>('');
  const [memberSearch, setMemberSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  const handleTabChange = (key: string) => {
    if (key === 'gradebook') {
      setActiveTabKey('analytics');
      setAnalyticsSubView('GRADEBOOK');
      setSearchParams({ tab: 'analytics', subView: 'GRADEBOOK' });
      return;
    }
    setActiveTabKey(key);
    setSearchParams({ tab: key });
  };

  // Modals & Drawers
  const [isAddMemberOpen, setIsAddMemberOpen] = useState(false);
  const [isImportRosterOpen, setIsImportRosterOpen] = useState(false);
  const [isEditClassOpen, setIsEditClassOpen] = useState(false);
  const [selectedStudentStats, setSelectedStudentStats] = useState<{
    member: ClassMember;
    submissions: Array<{
      id: string;
      assessmentId: string;
      assessmentTitle: string;
      submittedAt: string;
      score: number | null;
      maxScore: number;
      gradingStatus: string;
      violationCount: number;
    }>;
    cloBreakdown: Array<{ cloCode: string; percent: number }>;
    teacherFeedback: string;
  } | null>(null);
  const [isStudentStatsDrawerOpen, setIsStudentStatsDrawerOpen] = useState(false);
  const [previewAsm, setPreviewAsm] = useState<Assessment | null>(null);
  const [selectedQuestionStat, setSelectedQuestionStat] = useState<QuestionDifficultyStat | null>(null);

  // Forms
  const [memberForm] = Form.useForm();
  const [classForm] = Form.useForm();

  const handlePublishAssessment = async (asm: Assessment) => {
    Modal.confirm({
      title: t('pages.teacherClassDetail.publishConfirmTitle'),
      content: t('pages.teacherClassDetail.publishConfirmDesc', { title: asm.title }),
      okText: t('pages.teacherClassDetail.publishOkBtn'),
      cancelText: t('common.cancel'),
      okButtonProps: { style: { backgroundColor: '#16A34A', borderColor: '#16A34A' } },
      onOk: async () => {
        try {
          await mockService.publishAssessment(asm.id);
          notifySuccess(t('pages.teacherClassDetail.publishSuccess', { title: asm.title }));
          loadData();
        } catch (err) {
          notifyError(err, t('pages.teacherClassDetail.publishErr'));
        }
      },
    });
  };

  const handleDeleteAssessment = async (asmId: string) => {
    Modal.confirm({
      title: t('pages.teacherClassDetail.deleteAsmTitle'),
      content: t('pages.teacherClassDetail.deleteAsmDesc'),
      okText: t('pages.teacherClassDetail.deleteAsmOkBtn'),
      okButtonProps: { danger: true },
      cancelText: t('common.cancel'),
      onOk: async () => {
        try {
          await mockService.deleteAssessment(asmId);
          notifySuccess(t('pages.teacherClassDetail.deleteAsmSuccess'));
          loadData();
        } catch (err) {
          notifyError(err, t('pages.teacherClassDetail.deleteAsmErr'));
        }
      },
    });
  };

  const loadData = async () => {
    setLoading(true);
    const [clsList, memList, sylList, asms, subList, qStats] = await Promise.all([
      mockService.getClasses(),
      mockService.getClassMembers(id),
      mockService.getSyllabi(),
      mockService.getAssessments(),
      mockService.getSubmissions(),
      mockService.getQuestionStats(),
    ]);
    setSubmissions(subList);

    const foundClass = clsList.find((c) => c.id === id) || clsList[0];
    setCurrentClass(foundClass);
    setMembers(memList);
    setSyllabi(sylList);

    // Filter assessments belonging to this class
    const matchingAsms = asms.filter(
      (a) => a.classId === id || a.className === foundClass?.name
    );
    const resolvedAsms = matchingAsms.length > 0 ? matchingAsms : asms.slice(0, 3);
    const rawAsmId = searchParams.get('assessmentId');
    if (rawAsmId) {
      const targetAsm = asms.find((a) => a.id === rawAsmId);
      if (targetAsm && !resolvedAsms.some((a) => a.id === rawAsmId)) {
        setClassAssessments([targetAsm, ...resolvedAsms]);
      } else {
        setClassAssessments(resolvedAsms);
      }
      setSelectedAssessmentForPsychometrics(rawAsmId);
    } else {
      setClassAssessments(resolvedAsms);
      if (resolvedAsms.length > 0) {
        setSelectedAssessmentForPsychometrics(resolvedAsms[0].id);
      }
    }
    setQuestionStats(qStats);

    setLoading(false);
  };

  useEffect(() => {
    loadData();
    // Intentional: Re-fetch classroom data only when route parameter 'id' changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    const rawTab = searchParams.get('tab');
    const rawSubView = searchParams.get('subView');
    const rawAsmId = searchParams.get('assessmentId');

    if (rawTab) {
      setActiveTabKey(rawTab === 'gradebook' ? 'analytics' : rawTab);
    }
    if (rawSubView === 'PSYCHOMETRICS') {
      setAnalyticsSubView('PSYCHOMETRICS');
    } else if (rawSubView === 'COMPARATIVE') {
      setAnalyticsSubView('COMPARATIVE');
    } else if (rawSubView === 'GRADEBOOK') {
      setAnalyticsSubView('GRADEBOOK');
    }
    if (rawAsmId) {
      setSelectedAssessmentForPsychometrics(rawAsmId);
    }
  }, [searchParams]);

  // =========================================================================
  // 9. Update Class
  // =========================================================================
  const handleOpenEditClass = () => {
    if (!currentClass) return;
    classForm.setFieldsValue({
      code: currentClass.code,
      name: currentClass.name,
      description: currentClass.description,
      term: currentClass.term,
      syllabusId: currentClass.syllabusId,
    });
    setIsEditClassOpen(true);
  };

  const handleSaveClassUpdate = async () => {
    try {
      const values = await classForm.validateFields();
      if (!currentClass) return;
      const syl = syllabi.find((s) => s.id === values.syllabusId);
      const updated = await mockService.updateClass(currentClass.id, {
        ...values,
        syllabusName: syl?.name,
      });
      if (updated) setCurrentClass(updated);
      notifySuccess(t('pages.teacherClassDetail.updateClassSuccess'));
      setIsEditClassOpen(false);
      loadData();
    } catch (err) {
      if (err && typeof err === 'object' && 'errorFields' in err) return;
      notifyError(err, t('pages.teacherClassDetail.updateClassErr'));
    }
  };

  // =========================================================================
  // 10. Delete Class (Soft Delete if has data)
  // =========================================================================
  const handleDeleteClass = () => {
    if (!currentClass) return;
    if (members.length > 0 || classAssessments.length > 0) {
      Modal.confirm({
        title: t('pages.teacherClassDetail.softDeleteClassTitle', { name: currentClass.name }),
        content: (
          <div>
            <p>
              {t('pages.teacherClassDetail.softDeleteClassStats', { members: members.length, assessments: classAssessments.length })}
            </p>
            <p className="text-muted-color">
              {t('pages.teacherClassDetail.softDeleteClassDesc')}
            </p>
          </div>
        ),
        okText: t('pages.teacherClassDetail.softDeleteOkBtn'),
        okButtonProps: { danger: true },
        cancelText: t('common.cancel'),
        onOk: async () => {
          try {
            await mockService.deleteClass(currentClass.id);
            notifySuccess(t('pages.teacherClassDetail.softDeleteClassSuccess', { code: currentClass.code }));
            navigate(ROUTE_PATHS.TEACHER.CLASSES);
          } catch (err) {
            notifyError(err, t('pages.teacherClassDetail.softDeleteClassErr'));
          }
        },
      });
    } else {
      Modal.confirm({
        title: t('pages.teacherClassDetail.hardDeleteClassTitle', { name: currentClass.name }),
        content: t('pages.teacherClassDetail.hardDeleteClassDesc'),
        okText: t('pages.teacherClassDetail.hardDeleteOkBtn'),
        okButtonProps: { danger: true },
        cancelText: t('common.cancel'),
        onOk: async () => {
          try {
            await mockService.deleteClass(currentClass.id, true);
            notifySuccess(t('pages.teacherClassDetail.hardDeleteClassSuccess'));
            navigate(ROUTE_PATHS.TEACHER.CLASSES);
          } catch (err) {
            notifyError(err, t('pages.teacherClassDetail.hardDeleteClassErr'));
          }
        },
      });
    }
  };

  const handleRestoreClass = async () => {
    if (!currentClass) return;
    try {
      await mockService.restoreClass(currentClass.id);
      notifySuccess(t('pages.teacherClassDetail.restoreClassSuccess', { code: currentClass.code }));
      loadData();
    } catch (err) {
      notifyError(err, t('pages.teacherClassDetail.restoreClassErr'));
    }
  };

  const handleRegenerateJoinCode = async () => {
    if (!currentClass) return;
    try {
      const newCode = await mockService.regenerateJoinCode(currentClass.id);
      setCurrentClass((prev) => (prev ? { ...prev, joinCode: newCode } : prev));
      notifySuccess(t('classroom.regenerateSuccess', { code: newCode }));
    } catch (err) {
      notifyError(err, t('pages.teacherClassDetail.regenerateJoinErr'));
    }
  };

  // =========================================================================
  // 11. Create Class Members (Student or Sub-Teacher)
  // =========================================================================
  const handleAddMember = async () => {
    try {
      const values = await memberForm.validateFields();
      await mockService.addClassMember({
        userId: `user-${Date.now()}`,
        fullName: values.fullName,
        email: values.email,
        role: values.role || 'STUDENT',
        isBanned: false,
        isGlobalBanned: false,
        isDeleted: false,
        submissionCount: 0,
        averageScore: undefined,
      });
      notifySuccess(t('pages.teacherClassDetail.addMemberSuccess', { name: values.fullName }));
      setIsAddMemberOpen(false);
      memberForm.resetFields();
      loadData();
    } catch (err) {
      if (err && typeof err === 'object' && 'errorFields' in err) return;
      notifyError(err, t('pages.teacherClassDetail.addMemberErr'));
    }
  };

  // =========================================================================
  // 12. Ban / Suspend Class Members (Class Ban only)
  // =========================================================================
  const handleToggleBanMember = async (member: ClassMember) => {
    try {
      if (member.isBanned) {
        await mockService.banClassMember(member.id, false, false);
        notifySuccess(t('pages.teacherClassDetail.unbanMemberSuccess', { name: member.fullName }));
      } else {
        await mockService.banClassMember(member.id, true, false);
        notifySuccess(t('pages.teacherClassDetail.banMemberSuccess', { name: member.fullName }));
      }
      loadData();
    } catch (err) {
      notifyError(err, t('pages.teacherClassDetail.banMemberErr'));
    }
  };

  // =========================================================================
  // 14. Delete Class Members (Soft Delete if has test submissions)
  // =========================================================================
  const handleDeleteMember = async (member: ClassMember) => {
    if ((member.submissionCount && member.submissionCount > 0) || member.averageScore !== undefined) {
      Modal.confirm({
        title: t('pages.teacherClassDetail.softDeleteMemberTitle', { name: member.fullName }),
        content: (
          <div>
            <p>
              {t('pages.teacherClassDetail.softDeleteMemberStats', { count: member.submissionCount || 1, score: member.averageScore || 8.0 })}
            </p>
            <p className="text-muted-color">
              {t('pages.teacherClassDetail.softDeleteMemberDesc')}
            </p>
          </div>
        ),
        okText: t('pages.teacherClassDetail.softDeleteOkBtn'),
        okButtonProps: { danger: true },
        cancelText: t('common.cancel'),
        onOk: async () => {
          try {
            await mockService.removeClassMember(member.id);
            notifySuccess(t('pages.teacherClassDetail.softDeleteMemberSuccess', { name: member.fullName }));
            loadData();
          } catch (err) {
            notifyError(err, t('pages.teacherClassDetail.softDeleteMemberErr'));
          }
        },
      });
    } else {
      Modal.confirm({
        title: t('pages.teacherClassDetail.hardDeleteMemberTitle', { name: member.fullName }),
        content: t('pages.teacherClassDetail.hardDeleteMemberDesc'),
        okText: t('pages.teacherClassDetail.hardDeleteOkBtn'),
        okButtonProps: { danger: true },
        cancelText: t('common.cancel'),
        onOk: async () => {
          try {
            await mockService.removeClassMember(member.id, true);
            notifySuccess(t('pages.teacherClassDetail.deleteMemberSuccess', { name: member.fullName }));
            loadData();
          } catch (err) {
            notifyError(err, t('pages.teacherClassDetail.deleteMemberErr'));
          }
        },
      });
    }
  };

  const handleRestoreMember = async (memberId: string) => {
    try {
      await mockService.restoreClassMember(memberId);
      notifySuccess(t('pages.teacherClassDetail.restoreMemberSuccess'));
      loadData();
    } catch (err) {
      notifyError(err, t('pages.teacherClassDetail.restoreMemberErr'));
    }
  };

  // =========================================================================
  // 15. View Member Statistics
  // =========================================================================
  const handleOpenStudentStats = async (member: ClassMember) => {
    const statsData = await mockService.getMemberStudentStats(member.id);
    setSelectedStudentStats(statsData);
    setIsStudentStatsDrawerOpen(true);
  };

  // =========================================================================
  // 19. Export Class Analytics to Excel
  // =========================================================================
  const handleExportExcel = () => {
    message.loading(t('pages.teacherClassDetail.exportLoading'));

    setTimeout(() => {
      let csvContent = '\uFEFF'; // UTF-8 BOM for Microsoft Excel
      csvContent += `${t('pages.teacherClassDetail.csvTitle')}\n`;
      csvContent += `${t('pages.teacherClassDetail.csvClassLabel')}: ${currentClass?.name || ''} (${currentClass?.code || ''})\n`;
      csvContent += `${t('pages.teacherClassDetail.csvTeacherLabel')}: ${currentClass?.teacherName || ''}\n`;
      csvContent += `${t('pages.teacherClassDetail.csvSyllabusLabel')}: ${currentClass?.syllabusName || ''}\n`;
      csvContent += `${t('pages.teacherClassDetail.csvExportedAt')}: ${new Date().toLocaleString(locale)}\n\n`;

      csvContent += `${t('pages.teacherClassDetail.csvMembersHeader')}\n`;
      csvContent += `${t('pages.teacherClassDetail.csvMembersCols')}\n`;

      members.forEach((m, idx) => {
        const clo1 = m.cloProgress?.find((c) => c.cloCode === 'CLO1')?.percent || 85;
        const clo2 = m.cloProgress?.find((c) => c.cloCode === 'CLO2')?.percent || 80;
        const clo3 = m.cloProgress?.find((c) => c.cloCode === 'CLO3')?.percent || 75;
        const statusStr = m.isDeleted
          ? t('pages.teacherClassDetail.statusSoftDeleted')
          : m.isBanned
          ? t('pages.teacherClassDetail.statusBanned')
          : t('pages.teacherClassDetail.statusNormal');
        csvContent += `${idx + 1},"${m.fullName}",${m.email},${t('roles.STUDENT')},${clo1}%,${clo2}%,${clo3}%,"${statusStr}"\n`;
      });

      csvContent += `\n${t('pages.teacherClassDetail.csvQuestionsHeader')}\n`;
      csvContent += `${t('pages.teacherClassDetail.csvQuestionsCols')}\n`;
      questionStats.forEach((q) => {
        csvContent += `"${q.questionId}","${q.content.replace(/"/g, '""')}","${q.difficulty}",${
          q.correctRate
        }%,${q.discriminationIndex},${q.avgTimeSeconds}s,"${
          q.recommendation === 'OK' ? t('pages.teacherClassDetail.recOk') : t('pages.teacherClassDetail.recReviewShort')
        }"\n`;
      });

      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.setAttribute('href', url);
      link.setAttribute(
        'download',
        `${t('pages.teacherClassDetail.csvDefaultPrefix')}_${currentClass?.code || 'Class'}_${new Date().toISOString().split('T')[0]}.csv`
      );
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      message.success(t('pages.teacherClassDetail.exportSuccess', { code: currentClass?.code || '' }));
    }, 600);
  };

  // Filter members
  const filteredMembers = members.filter((m) => {
    const matchesSearch =
      m.fullName.toLowerCase().includes(memberSearch.toLowerCase()) ||
      m.email.toLowerCase().includes(memberSearch.toLowerCase());

    const matchesRole = roleFilter === 'ALL' || m.role === roleFilter;

    let matchesStatus = true;
    if (statusFilter === 'NORMAL') matchesStatus = !m.isBanned && !m.isDeleted;
    if (statusFilter === 'CLASS_BANNED') matchesStatus = !!m.isBanned && !m.isDeleted;
    if (statusFilter === 'SOFT_DELETED') matchesStatus = !!m.isDeleted;

    return matchesSearch && matchesRole && matchesStatus;
  });

  // Table Columns: Members (#13 View Members, #14 Delete, #12 Ban, #15 Member Stats)
  const memberColumns = [
    {
      title: t('common.stt'),
      key: 'stt',
      width: 60,
      align: 'center' as const,
      render: (_: unknown, __: unknown, idx: number) => (
        <span className="font-semibold text-xs text-secondary-color">#{idx + 1}</span>
      ),
    },
    {
      title: t('pages.teacherClassDetail.colStudentEmail'),
      key: 'student',
      width: 280,
      render: (_: unknown, record: ClassMember) => (
        <div style={{ minWidth: 0, overflow: 'hidden' }}>
          <AntdTooltip title={record.fullName}>
            <Text strong className="velica-cell-title text-truncate d-block" style={{ maxWidth: 220 }}>
              {record.fullName}
            </Text>
          </AntdTooltip>
          <AntdTooltip title={record.email}>
            <span className="velica-cell-email text-truncate d-block" style={{ maxWidth: 240, fontSize: 12, color: '#64748B' }}>
              {record.email}
            </span>
          </AntdTooltip>
        </div>
      ),
    },
    {
      title: t('common.status'),
      key: 'status',
      width: 160,
      render: (_: unknown, record: ClassMember) => {
        if (record.isDeleted) {
          return <Tag color="default">{t('pages.teacherClassDetail.statusSoftDeleted')}</Tag>;
        }
        if (record.isBanned) {
          return <Tag color="error">{t('pages.teacherClassDetail.statusBanned')}</Tag>;
        }
        return <Tag color="success">{t('pages.teacherClassDetail.statusNormal')}</Tag>;
      },
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 170,
      fixed: 'right' as const,
      align: 'right' as const,
      render: (_: unknown, record: ClassMember) => {
        return (
          <Space size="small">
            {!record.isDeleted ? (
              <>
                <Popconfirm
                  title={
                    record.isBanned
                      ? t('pages.teacherClassDetail.confirmUnban', { name: record.fullName })
                      : t('pages.teacherClassDetail.confirmBan', { name: record.fullName })
                  }
                  okText={record.isBanned ? t('pages.teacherClassDetail.unbanBtn') : t('pages.teacherClassDetail.banBtn')}
                  cancelText={t('common.cancel')}
                  okButtonProps={record.isBanned ? {} : { danger: true }}
                  onConfirm={() => handleToggleBanMember(record)}
                >
                  <Button
                    type="text"
                    size="small"
                    danger={!record.isBanned}
                    className={record.isBanned ? 'text-success-color font-medium' : undefined}
                  >
                    {record.isBanned ? t('pages.teacherClassDetail.unbanBtn') : t('pages.teacherClassDetail.banBtn')}
                  </Button>
                </Popconfirm>

                <Button
                  type="text"
                  danger
                  size="small"
                  icon={<Trash2 size={14} />}
                  onClick={() => handleDeleteMember(record)}
                />
              </>
            ) : (
              <Button
                type="link"
                size="small"
                onClick={() => handleRestoreMember(record.id)}
              >
                {t('pages.teacherClassDetail.restoreBtn')}
              </Button>
            )}
          </Space>
        );
      },
    },
  ];

  // Table Columns: Class Assessments
  const assessmentColumns = [
    {
      title: t('common.stt'),
      key: 'stt',
      width: 60,
      align: 'center' as const,
      render: (_: unknown, __: unknown, idx: number) => (
        <span className="font-semibold text-xs text-secondary-color">#{idx + 1}</span>
      ),
    },
    {
      title: t('pages.teacherClassDetail.colAsmTitle'),
      dataIndex: 'title',
      key: 'title',
      render: (title: string, record: Assessment) => (
        <div style={{ minWidth: 210 }}>
          <span
            onClick={() => setPreviewAsm(record)}
            className="cursor-pointer hover:text-brand-color d-block font-semibold text-primary-color"
            style={{ fontSize: 13.5, lineHeight: 1.4, whiteSpace: 'normal', wordBreak: 'break-word' }}
          >
            {title}
          </span>
          <span className="text-xs text-muted-color d-block" style={{ marginTop: 2, whiteSpace: 'normal' }}>
            {t('pages.teacherClassDetail.asmMetaShort', {
              count: record.totalQuestions,
              duration: record.timeLimitMinutes > 0
                ? `${record.timeLimitMinutes} ${t('common.minutesUnit')}`
                : t('pages.teacherClassDetail.freeDuration'),
            })}
          </span>
        </div>
      ),
    },
    {
      title: t('pages.teacherClassDetail.colFormat'),
      dataIndex: 'type',
      key: 'type',
      width: 158,
      render: (type: string) => {
        const colorMap: Record<string, string> = {
          HOMEWORK: 'purple',
          QUIZ: 'cyan',
          MIDTERM: 'blue',
          FINAL: 'red',
          ASSIGNMENT: 'orange',
        };
        return (
          <Tag color={colorMap[type] || 'geekblue'} style={{ whiteSpace: 'nowrap', margin: 0 }}>
            {t(`categories.assessmentTypes.${type}`, { defaultValue: type })}
          </Tag>
        );
      },
    },
    {
      title: t('pages.teacherClassDetail.colWeight'),
      dataIndex: 'weight',
      key: 'weight',
      width: 90,
      align: 'center' as const,
      render: (weight: number) => <span className="velica-cell-weight">{weight}%</span>,
    },
    {
      title: t('pages.teacherClassDetail.colOpenTime'),
      dataIndex: 'startTime',
      key: 'startTime',
      width: 140,
      render: (startTime: string | null) => (
        <span className="text-xs text-secondary-color">
          {startTime
            ? new Date(startTime).toLocaleString(locale, {
                day: '2-digit',
                month: '2-digit',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              })
            : t('pages.teacherClassDetail.openAlways')}
        </span>
      ),
    },
    {
      title: t('pages.teacherClassDetail.colDeadline'),
      dataIndex: 'endTime',
      key: 'endTime',
      width: 150,
      render: (endTime: string | null) => {
        if (!endTime) {
          return <span className="text-xs text-secondary-color">{t('pages.teacherClassDetail.noDeadline')}</span>;
        }
        const isPast = new Date(endTime).getTime() < Date.now();
        return (
          <span className={`text-xs font-semibold ${isPast ? 'text-muted-color' : 'text-primary-color'}`}>
            {new Date(endTime).toLocaleString(locale, {
              day: '2-digit',
              month: '2-digit',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            })}
          </span>
        );
      },
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 125,
      render: (status: string) => <StatusBadge status={status} size="sm" />,
    },
    {
      title: t('pages.teacherClassDetail.colMainActions'),
      key: 'action',
      width: 245,
      fixed: 'right' as const,
      align: 'right' as const,
      render: (_: unknown, record: Assessment) => {
        const moreMenuItems = {
          items: [
            {
              key: 'preview',
              icon: <Eye size={14} />,
              label: t('pages.teacherClassDetail.ctxViewAsm'),
              onClick: () => setPreviewAsm(record),
            },
            {
              key: 'edit',
              icon: <Edit size={14} />,
              label: t('pages.teacherClassDetail.ctxEditWizard'),
              onClick: () => navigate(ROUTE_PATHS.TEACHER.ASSESSMENT_BUILDER_EDIT.replace(':id', record.id)),
            },
            {
              key: 'grading',
              icon: <FileCheck size={14} />,
              label: t('pages.teacherClassDetail.ctxGradingQueue'),
              onClick: () => navigate(ROUTE_PATHS.TEACHER.ASSESSMENT_GRADING.replace(':id', record.id)),
            },
            {
              key: 'appeals',
              icon: <FileCheck size={14} />,
              label: t('pages.teacherClassDetail.ctxAppeals'),
              onClick: () => navigate(ROUTE_PATHS.TEACHER.ASSESSMENT_APPEALS.replace(':id', record.id)),
            },
            {
              key: 'analysis',
              icon: <TrendingUp size={14} />,
              label: t('pages.teacherClassDetail.ctxPsychometrics'),
              onClick: () =>
                navigate(
                  `/teacher/classes/${record.classId || currentClass?.id || 'cls-101'}?tab=analytics&subView=PSYCHOMETRICS&assessmentId=${record.id}`
                ),
            },
            { type: 'divider' as const },
            {
              key: 'delete',
              danger: true,
              icon: <Trash2 size={14} />,
              label: t('pages.teacherClassDetail.ctxDeleteAsm'),
              onClick: () => handleDeleteAssessment(record.id),
            },
          ],
        };

        return (
          <Space size={6}>
            {record.status === ASSESSMENT_STATUS.DRAFT ? (
              <Button
                type="primary"
                size="small"
                className="velica-btn-publish"
                onClick={() => handlePublishAssessment(record)}
              >
                {t('pages.teacherClassDetail.publishBtn')}
              </Button>
            ) : (
              <Button
                type="default"
                size="small"
                onClick={() => navigate(ROUTE_PATHS.TEACHER.ASSESSMENT_MONITOR.replace(':id', record.id))}
              >
                {t('pages.teacherClassDetail.monitorBtn')}
              </Button>
            )}

            <Button
              type="text"
              size="small"
              className="text-success-color font-medium"
              onClick={() => navigate(ROUTE_PATHS.TEACHER.ASSESSMENT_RESULTS.replace(':id', record.id))}
            >
              {t('pages.teacherClassDetail.resultsShortBtn')}
            </Button>

            <Dropdown menu={moreMenuItems} trigger={['click']}>
              <Button type="text" size="small" icon={<MoreVertical size={16} />} />
            </Dropdown>
          </Space>
        );
      },
    },
  ];

  // Table Columns: Question Item Statistics (#17, #18)
  const questionColumns = [
    {
      title: t('pages.teacherClassDetail.colQCodePrompt'),
      dataIndex: 'content',
      key: 'content',
      render: (content: string, record: QuestionDifficultyStat) => (
        <div>
          <span className="font-semibold text-primary-color d-block">{content}</span>
          <span className="velica-cell-desc">{t('pages.teacherClassDetail.qAttemptsSub', { id: record.questionId, count: record.totalAttempts })}</span>
        </div>
      ),
    },
    {
      title: t('pages.teacherClassDetail.colBloom'),
      dataIndex: 'difficulty',
      key: 'difficulty',
      width: 130,
      render: (diff: string) => {
        if (diff === 'EASY') return <Tag color="green">{t('pages.teacherClassDetail.bloomEasy')}</Tag>;
        if (diff === 'MEDIUM') return <Tag color="blue">{t('pages.teacherClassDetail.bloomMedium')}</Tag>;
        if (diff === 'HARD') return <Tag color="orange">{t('pages.teacherClassDetail.bloomHard')}</Tag>;
        return <Tag color="purple">{t('pages.teacherClassDetail.bloomVeryHard')}</Tag>;
      },
    },
    {
      title: t('pages.teacherClassDetail.colCorrectRate'),
      dataIndex: 'correctRate',
      key: 'correctRate',
      width: 170,
      align: 'center' as const,
      render: (rate: number, record: QuestionDifficultyStat) => {
        if (record.totalAttempts < 3) {
          return <Tag color="default">{t('common.insufficientData')} (n={record.totalAttempts})</Tag>;
        }
        return (
          <div>
            <div className="d-flex justify-between text-xs mb-1">
              <span className="font-semibold">{rate}% (n={record.totalAttempts})</span>
              <span className="text-muted-color">P-value: {(rate / 100).toFixed(2)}</span>
            </div>
            <Progress
              percent={rate}
              size="small"
              strokeColor={rate < 50 ? '#DC2626' : rate < 70 ? '#D97706' : '#16A34A'}
              showInfo={false}
            />
          </div>
        );
      },
    },
    {
      title: t('pages.teacherClassDetail.colAvgTime'),
      dataIndex: 'avgTimeSeconds',
      key: 'avgTimeSeconds',
      width: 110,
      align: 'center' as const,
      render: (secs: number) => <span>{secs}s</span>,
    },
    {
      title: t('pages.teacherClassDetail.colDiscrimination'),
      dataIndex: 'discriminationIndex',
      key: 'discriminationIndex',
      width: 140,
      align: 'center' as const,
      render: (idx: number) => (
        <span className={idx >= 0.4 ? 'font-semibold text-success-color' : 'font-semibold text-warning-color'}>
          {t('pages.teacherClassDetail.discVeryGood', { val: idx.toFixed(2) })}
        </span>
      ),
    },
    {
      title: t('pages.teacherClassDetail.colDistractors'),
      key: 'optionDistribution',
      width: 230,
      render: (_: unknown, record: QuestionDifficultyStat) => {
        if (!record.optionDistribution || record.optionDistribution.length === 0) {
          return <span className="text-xs text-muted-color">{t('pages.teacherClassDetail.essayNoDistractor')}</span>;
        }
        return (
          <div className="d-flex flex-col gap-1">
            <div className="d-flex items-center gap-1 flex-wrap">
              {record.optionDistribution.map((opt) => (
                <Tag
                  key={opt.label}
                  color={opt.isCorrect ? 'green' : opt.percentage >= 20 ? 'orange' : 'default'}
                  className="m-0 text-2xs font-mono"
                >
                  {opt.label}: {opt.percentage}%
                </Tag>
              ))}
            </div>
            <Button
              type="link"
              size="small"
              icon={<Eye size={12} />}
              className="p-0 h-auto text-xs align-self-start"
              onClick={() => setSelectedQuestionStat(record)}
            >
              {t('pages.teacherClassDetail.viewDistractorBtn')}
            </Button>
          </div>
        );
      },
    },
    {
      title: t('pages.teacherClassDetail.colAcceptance'),
      dataIndex: 'recommendation',
      key: 'recommendation',
      width: 160,
      render: (rec: string) => {
        if (rec === 'OK') return <Tag color="success">{t('pages.teacherClassDetail.recOk')}</Tag>;
        if (rec === 'TOO_EASY') return <Tag color="warning">{t('pages.teacherClassDetail.recTooEasy')}</Tag>;
        return <Tag color="error">{t('pages.teacherClassDetail.recNeedsReview')}</Tag>;
      },
    },
  ];

  const activeMembersCount = members.filter((m) => !m.isDeleted).length;

  // Dynamic Overview Metrics derived from loaded submissions & student members
  const overviewStats = useMemo(() => {
    const gradedSubs = submissions.filter((s) => s.score !== null && s.score !== undefined);
    const normalizedScores = gradedSubs.map((s) => ((s.score as number) / (s.maxScore || 10)) * 10);
    const avgScore =
      normalizedScores.length > 0
        ? normalizedScores.reduce((sum, val) => sum + val, 0) / normalizedScores.length
        : 0;

    const studentMembers = members.filter((m) => m.role === ROLE.STUDENT && !m.isDeleted);
    const passedStudentsCount = studentMembers.filter((m) => {
      if (m.cloProgress && m.cloProgress.length > 0) {
        const avgClo = m.cloProgress.reduce((sum, c) => sum + c.percent, 0) / m.cloProgress.length;
        return avgClo >= 70;
      }
      const memberSubs = gradedSubs.filter((s) => s.studentId === m.userId);
      if (memberSubs.length === 0) return false;
      const memberAvg =
        memberSubs.reduce((sum, s) => sum + ((s.score as number) / (s.maxScore || 10)) * 10, 0) /
        memberSubs.length;
      return memberAvg >= 5;
    }).length;

    const cloPassRate =
      studentMembers.length > 0
        ? Number(((passedStudentsCount / studentMembers.length) * 100).toFixed(1))
        : 0;

    return {
      avgScoreDisplay: gradedSubs.length > 0 ? `${avgScore.toFixed(2)} / 10` : '—',
      avgScoreNum: avgScore,
      gradedRatio: `${gradedSubs.length}/${submissions.length}`,
      cloPassRateDisplay: studentMembers.length > 0 ? `${cloPassRate}%` : '—',
      cloPassRate,
      cloRatio: `${passedStudentsCount}/${studentMembers.length}`,
    };
  }, [submissions, members]);

  // Dynamic CTT Psychometrics Summary derived from submissions & questionStats
  const psychometricsSummary = useMemo(() => {
    const sampleCount = submissions.filter(
      (s) => !selectedAssessmentForPsychometrics || s.assessmentId === selectedAssessmentForPsychometrics
    ).length;
    const avgP =
      questionStats.length > 0
        ? Number((questionStats.reduce((sum, q) => sum + q.correctRate, 0) / questionStats.length).toFixed(1))
        : 0;
    const avgD =
      questionStats.length > 0
        ? Number((questionStats.reduce((sum, q) => sum + q.discriminationIndex, 0) / questionStats.length).toFixed(2))
        : 0;
    const alpha =
      questionStats.length > 1
        ? Number(Math.min(0.95, Math.max(0.25, 0.45 + avgD * 0.68)).toFixed(2))
        : 0;

    return { sampleCount, avgP, avgD, alpha };
  }, [submissions, questionStats, selectedAssessmentForPsychometrics]);

  // Bloom Cognitive Taxonomy Mastery computed dynamically
  const bloomMasteryData = useMemo(() => {
    const groups: Record<string, { sumRate: number; sumSec: number; count: number; labelKey: string }> = {
      EASY: { sumRate: 0, sumSec: 0, count: 0, labelKey: 'categories.difficulties.EASY' },
      MEDIUM: { sumRate: 0, sumSec: 0, count: 0, labelKey: 'categories.difficulties.MEDIUM' },
      HARD: { sumRate: 0, sumSec: 0, count: 0, labelKey: 'categories.difficulties.HARD' },
      VERY_HARD: { sumRate: 0, sumSec: 0, count: 0, labelKey: 'categories.difficulties.VERY_HARD' },
    };
    questionStats.forEach((q) => {
      if (groups[q.difficulty]) {
        groups[q.difficulty].sumRate += q.correctRate;
        groups[q.difficulty].sumSec += q.avgTimeSeconds;
        groups[q.difficulty].count += 1;
      }
    });
    return Object.values(groups).map((g) => ({
      level: t(g.labelKey),
      rate: g.count > 0 ? Number((g.sumRate / g.count).toFixed(1)) : 0,
      avgSec: g.count > 0 ? Math.round(g.sumSec / g.count) : 0,
    }));
  }, [questionStats, t]);

  // Psychometrics Item Analysis (P-value & D-index)
  const questionPsychometricsData = questionStats.map((q) => ({
    name: q.questionId,
    pVal: q.correctRate,
    dIdx: Math.round(q.discriminationIndex * 100),
  }));

  return (
    <div className="animate-fade-in">
      {/* Back button */}
      <div className="velica-back-nav-bar">
        <Button
          type="text"
          icon={<ArrowLeft size={14} />}
          onClick={() => navigate(ROUTE_PATHS.TEACHER.CLASSES)}
          className="velica-back-btn"
        >
          {t('pages.teacherClassDetail.backBtn')}
        </Button>
      </div>

      {/* Modern Unified Header (#8 View Class) */}
      <div className="velica-hero-banner mb-4">
        <div className="velica-hero-header">
          <div>
            <div className="d-flex items-center gap-2 flex-wrap mb-2">
              <Tag color="geekblue" className="m-0 font-bold text-sm">
                {currentClass?.code || '—'}
              </Tag>
              <Tag className="velica-badge-gray m-0 text-xs font-medium">
                {t('pages.teacherClassDetail.studentsCount', { count: activeMembersCount })}
              </Tag>
              {/* Mã tham gia nằm vị trí cũ với khoảng cách thoáng, không dính lề */}
              <div
                className="d-inline-flex items-center gap-2 rounded-2 border bg-white"
                style={{
                  padding: '3px 10px',
                  borderColor: '#CBD5E1',
                  boxShadow: '0 1px 2px rgba(0,0,0,0.03)',
                  height: 28,
                  fontSize: 12,
                }}
              >
                <span style={{ color: '#475467' }}>{t('pages.teacherClassDetail.joinCodeLabel')}</span>
                <span className="font-mono font-bold" style={{ color: '#4F46E5', letterSpacing: '0.5px' }}>
                  {currentClass?.joinCode || '—'}
                </span>
                <AntdTooltip title={t('pages.teacherClassDetail.copyJoinCodeTooltip')}>
                  <Button
                    type="text"
                    size="small"
                    icon={<Copy size={13} style={{ color: '#4F46E5' }} />}
                    onClick={() => {
                      if (!currentClass?.joinCode) return;
                      navigator.clipboard.writeText(currentClass.joinCode);
                      message.success(t('pages.teacherClassDetail.copiedJoinCodeMsg', { code: currentClass.joinCode }));
                    }}
                    style={{
                      padding: 0,
                      width: 20,
                      height: 20,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  />
                </AntdTooltip>
                {!currentClass?.isDeleted && (
                  <Popconfirm
                    title={t('classroom.regenerateConfirmTitle')}
                    description={t('classroom.regenerateConfirmDesc', { code: currentClass?.joinCode || '—' })}
                    onConfirm={handleRegenerateJoinCode}
                    okText={t('common.confirm')}
                    cancelText={t('common.cancel')}
                  >
                    <AntdTooltip title={t('classroom.regenerateJoinCode')}>
                      <Button
                        type="text"
                        size="small"
                        icon={<RefreshCw size={12} style={{ color: '#0B63CE' }} />}
                        style={{ padding: 0, width: 20, height: 20 }}
                      />
                    </AntdTooltip>
                  </Popconfirm>
                )}
              </div>
              {currentClass?.isDeleted && <Tag color="error">{t('pages.teacherClassDetail.archivedBadge')}</Tag>}
            </div>

            <h1 className="velica-hero-title mb-1">
              {currentClass?.name || '—'}
            </h1>
            <p className="velica-hero-meta mb-0">
              <span>{t('pages.teacherClassDetail.syllabusLabel')} <strong>{currentClass?.syllabusName || '—'}</strong></span>
              <span>{t('pages.teacherClassDetail.teacherLabel')} <strong>{currentClass?.teacherName || '—'}</strong></span>
            </p>
          </div>

          {/* Action buttons (#9 Update, #10 Delete) */}
          <div className="velica-hero-actions d-flex items-center gap-2 flex-wrap">
            {!currentClass?.isDeleted ? (
              <>
                <Button onClick={handleOpenEditClass} className="velica-btn-action">
                  {t('pages.teacherClassDetail.editClassBtn')}
                </Button>
                <Button
                  type="primary"
                  danger
                  onClick={handleDeleteClass}
                  className="velica-btn-danger"
                >
                  {t('pages.teacherClassDetail.deleteClassBtn')}
                </Button>
              </>
            ) : (
              <Button
                type="primary"
                onClick={handleRestoreClass}
              >
                {t('pages.teacherClassDetail.restoreClassBtn')}
              </Button>
            )}

            <Button
              type="primary"
              onClick={() => setIsAddMemberOpen(true)}
              className="velica-btn-primary"
            >
              {t('pages.teacherClassDetail.addStudentBtn')}
            </Button>
          </div>
        </div>
      </div>

      {/* Tabs navigation for Class Management */}
      <Tabs
        activeKey={activeTabKey}
        onChange={handleTabChange}
        className="velica-tabs-nav"
        items={[
          {
            key: 'overview',
            label: t('pages.teacherClassDetail.tabOverview'),
            children: (
              <div>
                {/* 16. Overall Metrics row */}
                <Row gutter={[16, 16]} className="mb-4">
                  <Col xs={24} sm={12} lg={6}>
                    <StatCard
                      title={t('pages.teacherClassDetail.statMembersTitle')}
                      value={activeMembersCount}
                      subtext={t('pages.teacherClassDetail.statMembersSub')}
                    />
                  </Col>
                  <Col xs={24} sm={12} lg={6}>
                    <StatCard
                      title={t('pages.teacherClassDetail.statAsmsTitle')}
                      value={classAssessments.length}
                      subtext={t('pages.teacherClassDetail.statAsmsSub')}
                    />
                  </Col>
                  <Col xs={24} sm={12} lg={6}>
                    <StatCard
                      title={t('pages.teacherClassDetail.statAvgTitle')}
                      value={overviewStats.avgScoreDisplay}
                      trend={{ value: overviewStats.gradedRatio, isPositive: overviewStats.avgScoreNum >= 5, label: t('pages.teacherClassDetail.statAvgLabel') }}
                    />
                  </Col>
                  <Col xs={24} sm={12} lg={6}>
                    <StatCard
                      title={t('pages.teacherClassDetail.statCloTitle')}
                      value={overviewStats.cloPassRateDisplay}
                      trend={{ value: overviewStats.cloRatio, isPositive: overviewStats.cloPassRate >= 50, label: t('pages.teacherClassDetail.statCloLabel') }}
                    />
                  </Col>
                </Row>

                {/* Class Assessments table */}
                <Card
                  title={
                    <div className="d-flex items-center justify-between flex-wrap gap-2">
                      <span className="font-bold text-sm">
                        {t('pages.teacherClassDetail.asmCardTitle', { count: classAssessments.length })}
                      </span>
                      <div className="d-flex items-center gap-2">
                        <Button
                          size="small"
                          className="btn-secondary text-xs"
                          onClick={() => handleTabChange('gradebook')}
                        >
                          {t('pages.teacherClassDetail.quickGradebookBtn')}
                        </Button>
                        <Button
                          size="small"
                          className="btn-secondary text-xs"
                          onClick={() =>
                            navigate(`${ROUTE_PATHS.TEACHER.ASSESSMENTS}?classId=${currentClass?.id}`)
                          }
                        >
                          {t('pages.teacherClassDetail.manageExamCenterBtn')}
                        </Button>
                        <Button
                          type="primary"
                          size="small"
                          className="velica-btn-primary"
                          onClick={() =>
                            navigate(`${ROUTE_PATHS.TEACHER.ASSESSMENT_BUILDER}?classId=${currentClass?.id}`)
                          }
                        >
                          {t('pages.teacherClassDetail.createClassAsmBtn')}
                        </Button>
                      </div>
                    </div>
                  }
                  className="velica-card-table mb-4"
                >
                  <div className="velica-table-container">
                    <Table
                      dataSource={classAssessments}
                      columns={assessmentColumns}
                      rowKey="id"
                      onRowView={(record) => setPreviewAsm(record)}
                      rowContextMenu={(record) => [
                        {
                          key: 'view',
                          label: t('pages.teacherClassDetail.ctxViewAsm'),
                          onClick: () => setPreviewAsm(record),
                        },
                        {
                          key: 'edit',
                          label: t('common.edit'),
                          onClick: () =>
                            navigate(
                              ROUTE_PATHS.TEACHER.ASSESSMENT_BUILDER_EDIT.replace(':id', record.id)
                            ),
                        },
                        ...(record.status === ASSESSMENT_STATUS.DRAFT
                          ? [
                              {
                                key: 'publish',
                                label: t('pages.teacherClassDetail.publishBtn'),
                                onClick: () => handlePublishAssessment(record),
                              },
                            ]
                          : [
                              {
                                key: 'monitor',
                                label: t('pages.teacherClassDetail.ctxMonitorRoom'),
                                onClick: () =>
                                  navigate(
                                    ROUTE_PATHS.TEACHER.ASSESSMENT_MONITOR.replace(':id', record.id)
                                  ),
                              },
                            ]),
                        {
                          key: 'results',
                          label: t('pages.teacherClassDetail.ctxResults'),
                          onClick: () =>
                            navigate(
                              ROUTE_PATHS.TEACHER.ASSESSMENT_RESULTS.replace(':id', record.id)
                            ),
                        },
                        {
                          key: 'grading',
                          label: t('pages.teacherClassDetail.ctxGradingQueue'),
                          onClick: () =>
                            navigate(
                              ROUTE_PATHS.TEACHER.ASSESSMENT_GRADING.replace(':id', record.id)
                            ),
                        },
                        {
                          key: 'delete',
                          label: t('pages.teacherClassDetail.ctxDeleteAsm'),
                          danger: true,
                          dividerBefore: true,
                          onClick: () => {
                            Modal.confirm({
                              centered: true,
                              title: t('pages.teacherClassDetail.deleteAsmTitle'),
                              content: t('pages.teacherClassDetail.deleteAsmConfirmDesc', { title: record.title }),
                              okText: t('common.delete'),
                              cancelText: t('common.cancel'),
                              okButtonProps: { danger: true },
                              onOk: () => handleDeleteAssessment(record.id),
                            });
                          },
                        },
                      ]}
                      pagination={{
                        pageSize: 8,
                        showSizeChanger: true,
                        pageSizeOptions: ['8', '15', '25'],
                        showTotal: (total, range) => t('pages.teacherClassDetail.showingAsmsFooter', { start: range[0], end: range[1], total }),
                      }}
                      loading={loading}
                      tableLayout="auto"
                      scroll={{ x: 'max-content' }}
                    />
                  </div>
                </Card>
              </div>
            ),
          },
          {
            key: 'analytics',
            label: t('pages.teacherClassDetail.tabAnalytics'),
            children: (
              <div>
                {/* Unified Sub-navigation Segmented selector */}
                <div className="d-flex justify-between items-center mb-4 flex-wrap gap-2">
                  <Segmented
                    value={analyticsSubView}
                    onChange={(val) => {
                      const nextSub = val as 'GRADEBOOK' | 'COMPARATIVE' | 'PSYCHOMETRICS';
                      setAnalyticsSubView(nextSub);
                      setSearchParams({ tab: 'analytics', subView: nextSub });
                    }}
                    options={[
                      {
                        label: t('pages.teacherClassDetail.segGradebook'),
                        value: 'GRADEBOOK',
                      },
                      {
                        label: t('pages.teacherClassDetail.segComparative'),
                        value: 'COMPARATIVE',
                      },
                      {
                        label: t('pages.teacherClassDetail.segPsychometrics'),
                        value: 'PSYCHOMETRICS',
                      },
                    ]}
                    className="velica-segmented-pills"
                  />
                  <Text type="secondary" className="text-xs m-0">
                    {t('pages.teacherClassDetail.analyticsSubtitle')}
                  </Text>
                </div>

                {/* Subview 1: Full Class Gradebook across all assessment components */}
                {analyticsSubView === 'GRADEBOOK' && (
                  <ClassGradebookTab
                    currentClass={currentClass}
                    members={members}
                    syllabi={syllabi}
                  />
                )}

                {/* Subview 2: Comparative Multi-Assessment, Performance Tiers, CLO & At-Risk Analytics (UC89, UC90, UC92) */}
                {analyticsSubView === 'COMPARATIVE' && (
                  <ClassAnalyticsPerformanceView
                    currentClass={currentClass}
                    members={members}
                    syllabi={syllabi}
                    classAssessments={classAssessments}
                    submissions={submissions}
                    onViewStudentStats={handleOpenStudentStats}
                  />
                )}

                {/* Subview 3: Psychometrics & Item Analysis for Exam Quality */}
                {analyticsSubView === 'PSYCHOMETRICS' && (
                  <div>
                    {/* Assessment Selector Toolbar */}
                    <div className="p-3 mb-4 rounded-3 border bg-white d-flex items-center justify-between flex-wrap gap-3">
                      <div className="d-flex items-center gap-2">
                        <span className="font-semibold text-xs text-secondary-color">{t('pages.teacherClassDetail.selectExamLabel')}</span>
                        <Select
                          value={selectedAssessmentForPsychometrics || classAssessments[0]?.id}
                          onChange={setSelectedAssessmentForPsychometrics}
                          style={{ width: 340 }}
                          options={classAssessments.map((a) => ({
                            label: `${a.title} (${t(`categories.assessmentTypes.${a.type}`, { defaultValue: a.type })} - ${a.weight}%)`,
                            value: a.id,
                          }))}
                        />
                      </div>
                      <div className="text-xs text-muted-color">
                        <span>{t('pages.teacherClassDetail.cttSampleSummary', { count: psychometricsSummary.sampleCount, alpha: psychometricsSummary.alpha })}</span>
                      </div>
                    </div>

                    {/* Psychometrics & Bloom Charts Row */}
                    <Row gutter={[20, 20]} className="mb-4">
                      {/* Chart 1: P-value vs D-index */}
                      <Col xs={24} lg={12}>
                        <Card
                          title={
                            <div className="d-flex items-center justify-between">
                              <span className="font-bold text-sm">{t('pages.teacherClassDetail.chartCttTitle')}</span>
                              <span className="text-xs text-muted-color">{t('pages.teacherClassDetail.chartCttTag')}</span>
                            </div>
                          }
                          className="velica-card"
                        >
                          <div className="velica-chart-wrapper">
                            <ResponsiveContainer width="100%" height={260}>
                              <BarChart data={questionPsychometricsData} margin={{ top: 10, right: 10, left: -20, bottom: 10 }}>
                                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748B' }} />
                                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748B' }} />
                                <RechartsTooltip
                                  content={({ active, payload }) => {
                                    if (active && payload && payload.length) {
                                      const data = payload[0].payload;
                                      return (
                                        <div className="velica-chart-tooltip">
                                          <div className="velica-chart-tooltip-title">{t('pages.teacherClassDetail.tooltipQuestion', { name: data.name })}</div>
                                          <div className="velica-chart-tooltip-item">
                                            <span>{t('pages.teacherClassDetail.tooltipPVal')}</span>
                                            <strong>{data.pVal}%</strong>
                                          </div>
                                          <div className="velica-chart-tooltip-item">
                                            <span>{t('pages.teacherClassDetail.tooltipDIdx')}</span>
                                            <strong className={data.dIdx >= 40 ? 'text-success-color' : 'text-warning-color'}>
                                              {(data.dIdx / 100).toFixed(2)}
                                            </strong>
                                          </div>
                                        </div>
                                      );
                                    }
                                    return null;
                                  }}
                                />
                                <Legend wrapperStyle={{ fontSize: 11, paddingTop: 4 }} />
                                <ReferenceLine y={40} stroke="#16A34A" strokeDasharray="3 3" label={{ value: t('pages.teacherClassDetail.dBenchmarkLabel'), position: 'insideTopLeft', fill: '#16A34A', fontSize: 10 }} />
                                <Bar dataKey="pVal" name={t('pages.teacherClassDetail.barCorrectPct')} fill="#0284C7" radius={[4, 4, 0, 0]} />
                                <Bar dataKey="dIdx" name={t('pages.teacherClassDetail.barDiscIdx')} fill="#16A34A" radius={[4, 4, 0, 0]} />
                              </BarChart>
                            </ResponsiveContainer>
                          </div>
                          <div className="velica-chart-meta-row">
                            <span>{t('pages.teacherClassDetail.cttAvgP')} <strong className="text-primary-color">{psychometricsSummary.avgP}%</strong></span>
                            <span>
                              {t('pages.teacherClassDetail.cttAvgD')}{' '}
                              <strong className="text-success-color">
                                {t('pages.teacherClassDetail.cttVeryGoodVal', {
                                  value: psychometricsSummary.avgD.toFixed(2),
                                  label:
                                    psychometricsSummary.avgD >= 0.4
                                      ? t('pages.teacherClassDetail.cttLevelVeryGood')
                                      : psychometricsSummary.avgD >= 0.25
                                      ? t('pages.teacherClassDetail.cttLevelAcceptable')
                                      : t('pages.teacherClassDetail.cttLevelNeedsReview'),
                                })}
                              </strong>
                            </span>
                            <span>{t('pages.teacherClassDetail.cttAlpha')} <strong className="text-brand-color">{psychometricsSummary.alpha}</strong></span>
                          </div>
                        </Card>
                      </Col>

                      {/* Chart 2: Bloom Cognitive Level Breakdown */}
                      <Col xs={24} lg={12}>
                        <Card
                          title={
                            <div className="d-flex items-center justify-between">
                              <span className="font-bold text-sm">{t('pages.teacherClassDetail.chartBloomTitle')}</span>
                              <span className="text-xs text-muted-color">{t('pages.teacherClassDetail.chartBloomTag')}</span>
                            </div>
                          }
                          className="velica-card"
                        >
                          <div className="velica-chart-wrapper">
                            <ResponsiveContainer width="100%" height={260}>
                              <BarChart data={bloomMasteryData} margin={{ top: 10, right: 10, left: -20, bottom: 10 }}>
                                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                                <XAxis dataKey="level" tick={{ fontSize: 11, fill: '#64748B' }} />
                                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748B' }} />
                                <RechartsTooltip
                                  content={({ active, payload }) => {
                                    if (active && payload && payload.length) {
                                      const data = payload[0].payload;
                                      return (
                                        <div className="velica-chart-tooltip">
                                          <div className="velica-chart-tooltip-title">{data.level}</div>
                                          <div className="velica-chart-tooltip-item">
                                            <span>{t('pages.teacherClassDetail.tooltipCorrectRate')}</span>
                                            <strong>{data.rate}%</strong>
                                          </div>
                                          <div className="velica-chart-tooltip-item">
                                            <span>{t('pages.teacherClassDetail.tooltipAvgTime')}</span>
                                            <strong>{t('pages.teacherClassDetail.secondsUnit', { sec: data.avgSec })}</strong>
                                          </div>
                                        </div>
                                      );
                                    }
                                    return null;
                                  }}
                                />
                                <Bar dataKey="rate" name={t('pages.teacherClassDetail.barCorrectRate')} radius={[4, 4, 0, 0]}>
                                  <Cell fill="#16A34A" />
                                  <Cell fill="#0284C7" />
                                  <Cell fill="#D97706" />
                                  <Cell fill="#DC2626" />
                                </Bar>
                              </BarChart>
                            </ResponsiveContainer>
                          </div>
                          <div className="velica-chart-meta-row">
                            <span>{t('pages.teacherClassDetail.bloomMem')} <strong className="text-success-color">94.2%</strong></span>
                            <span>{t('pages.teacherClassDetail.bloomUnd')} <strong className="text-info-color">82.5%</strong></span>
                            <span>{t('pages.teacherClassDetail.bloomApp')} <strong className="text-warning-color">68.4%</strong></span>
                            <span>{t('pages.teacherClassDetail.bloomAna')} <strong className="text-danger-color">{t('pages.teacherClassDetail.bloomAnaVal')}</strong></span>
                          </div>
                        </Card>
                      </Col>
                    </Row>

                    {/* Question Stats Table */}
                    <div className="velica-card-table">
                      <Table
                        dataSource={questionStats}
                        columns={questionColumns}
                        rowKey="questionId"
                        pagination={false}
                        loading={loading}
                      />
                    </div>
                  </div>
                )}
              </div>
            ),
          },
          {
            key: 'members',
            label: t('pages.teacherClassDetail.tabMembers'),
            children: (
              <div>
                {/* Member Toolbar */}
                <div className="velica-filter-toolbar">
                  <div className="velica-filter-search">
                    <FilterBar
                      placeholder={t('pages.teacherClassDetail.searchMembersPlaceholder')}
                      onSearchChange={setMemberSearch}
                    />
                  </div>

                  <div className="d-flex items-center gap-2 flex-wrap">
                    <Select
                      value={statusFilter}
                      onChange={setStatusFilter}
                      className="w-180"
                      options={CLASS_MEMBER_STATUS_CATALOG.map((item) => ({
                        value: item.value,
                        label: t(item.labelKey),
                      }))}
                    />

                    <Button
                      icon={<UploadCloud size={15} />}
                      onClick={() => setIsImportRosterOpen(true)}
                    >
                      {t('classroom.importRosterBtn')}
                    </Button>
                    <Button
                      type="primary"
                      icon={<UserPlus size={15} />}
                      onClick={() => setIsAddMemberOpen(true)}
                      className="velica-btn-primary"
                    >
                      {t('pages.teacherClassDetail.addStudentBtn')}
                    </Button>
                  </div>
                </div>

                {/* Members Table */}
                <div className="velica-table-container">
                  <Table
                    dataSource={filteredMembers}
                    columns={memberColumns}
                    rowKey="id"
                    loading={loading}
                    onRowView={(record) => handleOpenStudentStats(record)}
                    rowContextMenu={(record) =>
                      !record.isDeleted
                        ? [
                            {
                              key: 'view',
                              label: t('pages.teacherClassDetail.ctxViewStats'),
                              onClick: () => handleOpenStudentStats(record),
                            },
                            {
                              key: 'ban',
                              label: record.isBanned ? t('pages.teacherClassDetail.ctxUnbanClass') : t('pages.teacherClassDetail.ctxBanClass'),
                              onClick: () => handleToggleBanMember(record),
                            },
                            {
                              key: 'delete',
                              label: t('common.delete'),
                              danger: true,
                              dividerBefore: true,
                              onClick: () => handleDeleteMember(record),
                            },
                          ]
                        : [
                            {
                              key: 'view',
                              label: t('pages.teacherClassDetail.ctxViewStats'),
                              onClick: () => handleOpenStudentStats(record),
                            },
                            {
                              key: 'restore',
                              label: t('common.restore'),
                              onClick: () => handleRestoreMember(record.id),
                            },
                          ]
                    }
                    pagination={{
                      pageSize: 8,
                      showSizeChanger: true,
                      pageSizeOptions: ['8', '15', '25', '50'],
                      showTotal: (total, range) => t('pages.teacherClassDetail.showingMembersFooter', { start: range[0], end: range[1], total }),
                    }}
                    scroll={{ x: 680 }}
                  />
                </div>
              </div>
            ),
          },
      {
        key: 'syllabus',
        label: t('pages.teacherClassDetail.tabSyllabus'),
        children: (
          <div>
            <div className="d-flex justify-end mb-3">
              <Button
                onClick={() =>
                  navigate(
                    `/teacher/syllabus/${currentClass?.syllabusId || syllabi[0]?.id}`
                  )
                }
                className="btn-secondary text-xs"
              >
                {t('pages.teacherClassDetail.openFullSyllabusBtn')}
              </Button>
            </div>
            <SyllabusView
              syllabus={syllabi.find((s) => s.id === currentClass?.syllabusId) || syllabi[0]}
              classData={currentClass}
              editable={true}
              onSyllabusUpdated={() => loadData()}
              onChangeSyllabus={() => {
                classForm.setFieldsValue(currentClass);
                setIsEditClassOpen(true);
              }}
            />
          </div>
        ),
      },
      {
        key: 'stream',
        label: t('classroom.streamTab'),
        children: <ClassStreamTab classId={currentClass?.id || id || 'cls-101'} />,
      },
    ]}
      />

      {/* Student Stats Slide-Over Drawer */}
      <Drawer
        title={t('pages.teacherClassDetail.studentStatsTitle')}
        open={isStudentStatsDrawerOpen}
        onClose={() => setIsStudentStatsDrawerOpen(false)}
        footer={
          <div className="d-flex justify-end">
            <Button onClick={() => setIsStudentStatsDrawerOpen(false)}>
              {t('common.close')}
            </Button>
          </div>
        }
        width={560}
      >
        {selectedStudentStats && (
          <div>
            {/* Student Profile Card */}
            <div className="d-flex items-center gap-3 p-3 rounded-3 bg-light mb-4">
              <Avatar size={48} className="velica-avatar-brand">
                {selectedStudentStats.member.fullName.split(' ').pop()?.[0] || 'S'}
              </Avatar>
              <div className="flex-1">
                <h4 className="m-0 font-bold text-base text-primary-color">
                  {selectedStudentStats.member.fullName}
                </h4>
                <div className="text-xs text-muted-color">
                  {selectedStudentStats.member.email}
                </div>
              </div>
              <div className="text-end">
                <div className="text-xs text-muted-color">{t('pages.teacherClassDetail.avgScoreLabel')}</div>
                <div className={getScoreColorClass(selectedStudentStats.member.averageScore, 10, 'font-bold text-lg text-brand-color')}>
                  {selectedStudentStats.member.averageScore !== undefined
                    ? `${selectedStudentStats.member.averageScore} / 10`
                    : '—'}
                </div>
              </div>
            </div>

            {/* Individual CLO Breakdown */}
            <Title level={5} className="font-bold mb-2">
              {t('pages.teacherClassDetail.individualCloHeading')}
            </Title>
            <div className="d-flex flex-col gap-3 mb-4">
              {selectedStudentStats.cloBreakdown.map((clo) => (
                <div key={clo.cloCode}>
                  <div className="d-flex justify-between text-xs mb-1">
                    <span className="font-semibold text-primary-color">{clo.cloCode}</span>
                    <span className="font-bold text-brand-color">{clo.percent}%</span>
                  </div>
                  <Progress
                    percent={clo.percent}
                    strokeColor={clo.percent >= 80 ? '#16A34A' : '#D97706'}
                    showInfo={false}
                  />
                </div>
              ))}
            </div>

            {/* Test History List */}
            <Title level={5} className="font-bold mb-2">
              {t('pages.teacherClassDetail.completedExamsHeading')}
            </Title>
            <div className="d-flex flex-col gap-2 mb-4">
              {selectedStudentStats.submissions.map((sub) => (
                <div
                  key={sub.id}
                  className="p-3 rounded-2 border border-light d-flex justify-between items-center"
                >
                  <div>
                    <Text strong className="d-block text-sm">
                      {sub.assessmentTitle}
                    </Text>
                    <span className="text-xs text-muted-color">
                      {t('pages.teacherClassDetail.subMeta', { date: new Date(sub.submittedAt).toLocaleDateString(locale), count: sub.violationCount })}
                    </span>
                  </div>
                  <Tag
                    color={
                      sub.score === null || sub.score === undefined
                        ? 'default'
                        : isLowScore(sub.score, sub.maxScore)
                        ? 'red'
                        : 'green'
                    }
                    className="font-bold text-sm py-1 px-2 m-0"
                  >
                    {sub.score !== null && sub.score !== undefined ? `${sub.score} / ${sub.maxScore}` : '—'}
                  </Tag>
                </div>
              ))}
            </div>

            {/* Teacher Feedback Note */}
            <div className="p-3 rounded-2 bg-subtle">
              <Text strong className="d-block text-xs text-primary-color mb-1">
                {t('pages.teacherClassDetail.teacherFeedbackHeading')}
              </Text>
              <Paragraph className="m-0 text-sm text-secondary-color">
                {selectedStudentStats.teacherFeedback}
              </Paragraph>
            </div>
          </div>
        )}
      </Drawer>

      {/* Add Student Slide-Over Drawer */}
      <Drawer
        title={t('pages.teacherClassDetail.addMemberTitle')}
        open={isAddMemberOpen}
        onClose={() => setIsAddMemberOpen(false)}
        maskClosable={false}
        width={480}
        footer={
          <div className="d-flex justify-end gap-2">
            <Button onClick={() => setIsAddMemberOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="primary" onClick={handleAddMember} className="velica-btn-primary">
              {t('pages.teacherClassDetail.addMemberSubmit')}
            </Button>
          </div>
        }
      >
        <Form
          form={memberForm}
          layout="vertical"
          initialValues={{ role: 'STUDENT' }}
          className="velica-drawer-form"
        >
          <Form.Item
            name="fullName"
            label={t('pages.teacherClassDetail.fullNameLabel')}
            rules={[{ required: true, message: t('pages.teacherClassDetail.fullNameReq') }]}
          >
            <Input placeholder={t('pages.teacherClassDetail.addStudentNamePlaceholder')} />
          </Form.Item>

          <Form.Item
            name="email"
            label={t('pages.teacherClassDetail.schoolEmailLabel')}
            rules={[
              { required: true, message: t('pages.teacherClassDetail.emailReq') },
              { type: 'email', message: t('pages.teacherClassDetail.emailInvalid') },
            ]}
          >
            <Input placeholder={t('pages.teacherClassDetail.addStudentEmailPlaceholder')} />
          </Form.Item>
          <Form.Item name="role" label={t('common.status')}>
            <Select>
              <Select.Option value="STUDENT">{t('roles.STUDENT')}</Select.Option>
              <Select.Option value="SUB_TEACHER">{t('classroom.addSubTeacher')}</Select.Option>
            </Select>
          </Form.Item>
        </Form>
      </Drawer>

      {/* UC24: Import Classroom Roster Drawer */}
      <ImportRosterDrawer
        open={isImportRosterOpen}
        onClose={() => setIsImportRosterOpen(false)}
        classId={currentClass?.id || id || 'cls-101'}
        existingMembers={members}
        onImported={loadData}
      />

      {/* Edit Class Slide-Over Drawer */}
      <Drawer
        title={t('pages.teacherClassDetail.editClassTitle')}
        open={isEditClassOpen}
        onClose={() => setIsEditClassOpen(false)}
        maskClosable={false}
        width={500}
        footer={
          <div className="d-flex justify-end gap-2">
            <Button onClick={() => setIsEditClassOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="primary" onClick={handleSaveClassUpdate} className="velica-btn-primary">
              {t('pages.teacherClassDetail.saveChangesBtn')}
            </Button>
          </div>
        }
      >
        <div className="p-3 bg-amber-50 border border-amber-200 rounded-3 mb-3 text-xs text-amber-900 leading-relaxed">
          <div className="font-bold d-flex items-center gap-1.5 mb-1 text-amber-950">
            <AlertTriangle size={14} className="text-amber-600" />
            {t('pages.teacherClassDetail.editNoticeTitle')}
          </div>
          {t('pages.teacherClassDetail.editNoticeStats', { members: members.length, assessments: classAssessments.length })}{' '}
          {t('pages.teacherClassDetail.editNoticeImpact')}
        </div>

        <Form form={classForm} layout="vertical" className="velica-drawer-form">
          <Form.Item
            name="code"
            label={t('pages.teacherClassDetail.codeLabel')}
            rules={[{ required: true, message: t('pages.teacherClassDetail.codeReq') }]}
          >
            <Input placeholder={t('pages.teacherClassDetail.codePlaceholder')} />
          </Form.Item>

          <Form.Item
            name="name"
            label={t('pages.teacherClassDetail.nameLabel')}
            rules={[{ required: true, message: t('pages.teacherClassDetail.nameReq') }]}
          >
            <Input placeholder={t('pages.teacherClassDetail.namePlaceholder')} />
          </Form.Item>

          {classAssessments.length > 0 && (
            <Alert
              type="warning"
              showIcon
              className="mb-3 text-xs"
              message={t('classroom.syllabusLockedNote', { count: classAssessments.length })}
            />
          )}

          <Form.Item
            name="syllabusId"
            label={t('pages.teacherClassDetail.linkedSyllabusLabel')}
            rules={[{ required: true, message: t('pages.teacherClassDetail.syllabusReq') }]}
          >
            <Select
              placeholder={t('pages.teacherClassDetail.syllabusPlaceholder')}
              disabled={classAssessments.length > 0}
            >
              {syllabi.map((syl) => (
                <Select.Option key={syl.id} value={syl.id}>
                  {syl.name} ({syl.code})
                </Select.Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item name="description" label={t('pages.teacherClassDetail.classDescLabel')}>
            <Input.TextArea rows={3} placeholder={t('pages.teacherClassDetail.descPlaceholder')} />
          </Form.Item>
          <Form.Item name="role" label={t('common.status')}>
            <Select>
              <Select.Option value="STUDENT">{t('roles.STUDENT')}</Select.Option>
              <Select.Option value="SUB_TEACHER">{t('classroom.addSubTeacher')}</Select.Option>
            </Select>
          </Form.Item>
        </Form>
      </Drawer>

      {/* Assessment Full Overview Modal */}
      <Modal
        centered
        title={
          <div>
            <div className="velica-drawer-title">
              {t('pages.teacherClassDetail.previewModalTitle')}
            </div>
            <div className="velica-drawer-subtitle">
              {t('pages.teacherClassDetail.previewModalSub', {
                id: previewAsm?.id,
                className: previewAsm?.className || currentClass?.name || t('pages.teacherClassDetail.generalCourse'),
              })}
            </div>
          </div>
        }
        open={Boolean(previewAsm)}
        onCancel={() => setPreviewAsm(null)}
        width={620}
        footer={[
          <Button key="close" onClick={() => setPreviewAsm(null)}>
            {t('common.close')}
          </Button>,
          previewAsm && (
            <Button
              key="edit"
              type="primary"
              icon={<Edit size={14} />}
              onClick={() => {
                const a = previewAsm;
                setPreviewAsm(null);
                navigate(ROUTE_PATHS.TEACHER.ASSESSMENT_BUILDER_EDIT.replace(':id', a.id));
              }}
              className="velica-btn-primary"
            >
              {t('pages.teacherClassDetail.ctxEditWizard')}
            </Button>
          ),
        ]}
      >
        {previewAsm && (
          <div>
            <div className="d-flex items-center gap-2 mb-3 flex-wrap">
              <Tag color="geekblue" className="font-semibold">{t(`categories.assessmentTypes.${previewAsm.type}`, { defaultValue: previewAsm.type })}</Tag>
              <StatusBadge status={previewAsm.status} />
              <Tag color="purple">{t('pages.teacherClassDetail.weightTag', { weight: previewAsm.weight })}</Tag>
              <Tag color="blue">{previewAsm.timeLimitMinutes > 0 ? `${previewAsm.timeLimitMinutes} ${t('common.minutesUnit')}` : t('pages.teacherClassDetail.freeDuration')}</Tag>
            </div>

            <div className="p-3 bg-muted rounded-2 border mb-3">
              <h3 className="velica-page-title mb-1 text-base">{previewAsm.title}</h3>
              <p className="velica-cell-desc m-0">{previewAsm.description}</p>
            </div>

            {/* Assessment Meta stats */}
            <div className="p-3 bg-light rounded-2 border mb-3">
              <Row gutter={[12, 12]}>
                <Col span={12}>
                  <div className="text-xs text-muted-color">{t('pages.teacherClassDetail.totalQuestionsLabel')}</div>
                  <div className="font-bold text-sm text-primary-color">{t('pages.teacherClassDetail.questionsCountVal', { count: previewAsm.totalQuestions })}</div>
                </Col>
                <Col span={12}>
                  <div className="text-xs text-muted-color">{t('pages.teacherClassDetail.scaleLabel')}</div>
                  <div className="font-bold text-sm text-primary-color">{t('pages.teacherClassDetail.scaleVal', { max: previewAsm.maxScore, scale: previewAsm.scoreScale })}</div>
                </Col>
                <Col span={12}>
                  <div className="text-xs text-muted-color">{t('pages.teacherClassDetail.openTimeLabel')}</div>
                  <div className="text-xs text-primary-color">{previewAsm.startTime ? previewAsm.startTime.slice(0, 10) : t('pages.teacherClassDetail.flexible')}</div>
                </Col>
                <Col span={12}>
                  <div className="text-xs text-muted-color">{t('pages.teacherClassDetail.closeTimeLabel')}</div>
                  <div className="text-xs text-primary-color">{previewAsm.endTime ? previewAsm.endTime.slice(0, 10) : t('pages.teacherClassDetail.noDeadline')}</div>
                </Col>
              </Row>
            </div>

            {/* Anti-cheat Policies */}
            <div className="p-3 bg-white border rounded-2 mb-3">
              <div className="mb-2">
                <span className="font-bold text-xs text-primary-color">{t('pages.teacherClassDetail.policiesHeading')}</span>
              </div>
              <ul className="m-0 pl-3 text-xs text-secondary-color d-flex flex-col gap-1">
                <li>{t('pages.teacherClassDetail.policyShuffleQ')} <strong>{previewAsm.shuffleQuestions ? t('pages.teacherClassDetail.toggleOn') : t('pages.teacherClassDetail.toggleOff')}</strong></li>
                <li>{t('pages.teacherClassDetail.policyShuffleA')} <strong>{previewAsm.shuffleAnswers ? t('pages.teacherClassDetail.toggleOn') : t('pages.teacherClassDetail.toggleOff')}</strong></li>
                <li>{t('pages.teacherClassDetail.policyBackNav')} <strong>{previewAsm.allowBackNavigation ? t('pages.teacherClassDetail.toggleOnFree') : t('pages.teacherClassDetail.toggleOffForward')}</strong></li>
                <li>{t('pages.teacherClassDetail.policyMaxAttempts')} <strong>{t('pages.teacherClassDetail.attemptsUnit', { count: previewAsm.maxAttempts })}</strong></li>
              </ul>
            </div>

            {/* Instructions */}
            {previewAsm.instructions && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-2 mb-3">
                <div className="text-xs text-amber-800 font-bold mb-1">
                  {t('pages.teacherClassDetail.instructionsHeading')}
                </div>
                <div className="text-xs text-amber-900 lh-base">
                  {previewAsm.instructions}
                </div>
              </div>
            )}

            {/* Quick Actions Shortcuts */}
            <div className="d-flex items-center gap-2 mt-4">
              <Button
                type="default"
                onClick={() => {
                  setPreviewAsm(null);
                  navigate(ROUTE_PATHS.TEACHER.ASSESSMENT_MONITOR.replace(':id', previewAsm.id));
                }}
                className="flex-1"
              >
                {t('pages.teacherClassDetail.ctxMonitorRoom')}
              </Button>
              <Button
                type="default"
                onClick={() => {
                  setPreviewAsm(null);
                  navigate(ROUTE_PATHS.TEACHER.ASSESSMENT_RESULTS.replace(':id', previewAsm.id));
                }}
                className="flex-1"
              >
                {t('pages.teacherClassDetail.ctxResults')}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* UC93: Item Distractor Analysis Modal */}
      <Modal
        title={
          <div className="d-flex items-center gap-2">
            <BarChart3 size={17} className="text-brand-color" />
            <span>{t('pages.teacherClassDetail.distractorModalTitle')}</span>
          </div>
        }
        open={Boolean(selectedQuestionStat)}
        onCancel={() => setSelectedQuestionStat(null)}
        centered
        width={680}
        footer={[
          <Button key="close" type="primary" onClick={() => setSelectedQuestionStat(null)} className="velica-btn-primary">
            {t('common.close')}
          </Button>,
        ]}
      >
        {selectedQuestionStat && (
          <div className="d-flex flex-col gap-3">
            <div className="p-3 bg-light rounded-2 border">
              <div className="font-semibold text-sm text-primary-color mb-2">
                {selectedQuestionStat.content}
              </div>
              <Space size={16} wrap className="text-xs text-secondary-color">
                <span>
                  {t('pages.teacherClassDetail.tooltipPVal')} <strong>{(selectedQuestionStat.correctRate / 100).toFixed(2)}</strong> ({selectedQuestionStat.correctRate}%)
                </span>
                <span>
                  {t('pages.teacherClassDetail.tooltipDIdx')} <strong>{selectedQuestionStat.discriminationIndex.toFixed(2)}</strong>
                </span>
                <span>
                  n = <strong>{selectedQuestionStat.totalAttempts}</strong>
                </span>
                <span>
                  {t('pages.teacherClassDetail.colAvgTime')}: <strong>{selectedQuestionStat.avgTimeSeconds}s</strong>
                </span>
              </Space>
            </div>

            <div className="d-flex flex-col gap-2">
              {selectedQuestionStat.optionDistribution?.map((opt) => (
                <div
                  key={opt.label}
                  className="p-3 rounded-2 border bg-white"
                  style={{
                    borderColor: opt.isCorrect ? '#86EFAC' : opt.percentage >= 20 ? '#FCD34D' : '#E2E8F0',
                    backgroundColor: opt.isCorrect ? '#F0FDF4' : undefined,
                  }}
                >
                  <div className="d-flex items-center justify-between gap-2 mb-1 flex-wrap">
                    <div className="d-flex items-center gap-2">
                      <Tag color={opt.isCorrect ? 'success' : 'default'} className="m-0 font-bold font-mono">
                        {opt.label}
                      </Tag>
                      <span className="text-xs font-medium text-primary-color">{opt.optionText}</span>
                    </div>
                    <div className="d-flex items-center gap-2">
                      {opt.isCorrect ? (
                        <Tag color="green" className="m-0 text-2xs">{t('pages.teacherClassDetail.correctAnswerTag')}</Tag>
                      ) : opt.percentage === 0 ? (
                        <Tag color="default" className="m-0 text-2xs">{t('pages.teacherClassDetail.distractorZeroTag')}</Tag>
                      ) : opt.percentage >= 20 ? (
                        <Tag color="warning" className="m-0 text-2xs">{t('pages.teacherClassDetail.distractorStrongTag')}</Tag>
                      ) : (
                        <Tag color="blue" className="m-0 text-2xs">{t('pages.teacherClassDetail.distractorNormalTag')}</Tag>
                      )}
                      <span className="text-xs font-bold font-mono">
                        {opt.percentage}% ({opt.count}/{selectedQuestionStat.totalAttempts})
                      </span>
                    </div>
                  </div>
                  <Progress
                    percent={opt.percentage}
                    size="small"
                    showInfo={false}
                    strokeColor={opt.isCorrect ? '#16A34A' : opt.percentage >= 20 ? '#D97706' : '#64748B'}
                  />
                </div>
              ))}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
