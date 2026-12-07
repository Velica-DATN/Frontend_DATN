import React, { useState, useEffect } from 'react';
import {
  Card,
  Row,
  Col,
  Typography,
  Button,
  Tag,
  Tabs,
  Progress,
  List,
  Modal,
  Form,
  Input,
  Select,
  message,
  Avatar,
} from 'antd';
import { ActionTable as Table } from '@/components/velica/ActionTable/ActionTable';
import {
  ArrowLeft,
  Calendar,
  FileCheck2,
  GraduationCap,
  Layers,
  Clock,
  CheckCircle2,
  AlertCircle,
  FileText,
  User,
  Users,
  Search,
  Mail,
  MessageSquarePlus,
  Eye,
  Send,
  History,
  Lock,
  MessageSquare,
  Target,
  BookOpen,
  Paperclip,
  Download,
} from 'lucide-react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { mockService } from '../../../api/mocks/mockService';
import {
  ClassRoom,
  ClassMember,
  Syllabus,
  Assessment,
  Submission,
  Lesson,
  GradeAuditLog,
  ClassroomGradebookConfig,
} from '../../../interfaces/velica.interfaces';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';
import { StatusBadge } from '../../../components/velica/StatusBadge/StatusBadge';
import { SyllabusView } from '../../../components/velica/SyllabusView/SyllabusView';
import { GradeAppealModal } from '../../../components/velica/GradeAppealModal/GradeAppealModal';
import { ClassStreamTab } from '../../Teacher/Classes/components/ClassStreamTab';
import { calculateStudentGrade, StudentGradeRecord } from '../../Teacher/Classes/components/ClassGradebookTab';
import { getAssessmentAvailability } from '../../../utils/assessmentAvailability';
import { getScoreColorClass } from '../../../utils/scoreUtils';

const { Title, Text, Paragraph } = Typography;
const { TextArea } = Input;

export const StudentClassDetail: React.FC = () => {
  const { t, i18n } = useTranslation();
  const locale = i18n.language === 'en' ? 'en-US' : 'vi-VN';
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();

  const [currentClass, setCurrentClass] = useState<ClassRoom | null>(null);
  const [syllabus, setSyllabus] = useState<Syllabus | null>(null);
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [members, setMembers] = useState<ClassMember[]>([]);
  const [memberSearch, setMemberSearch] = useState('');
  const [gradeAudits, setGradeAudits] = useState<GradeAuditLog[]>([]);
  const [gradebookConfig, setGradebookConfig] = useState<ClassroomGradebookConfig | null>(null);
  const [isAuditModalOpen, setIsAuditModalOpen] = useState(false);
  const [memberRoleFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);

  // Submission review & Appeal modal states
  const [reviewDrawerOpen, setReviewDrawerOpen] = useState(false);
  const [selectedSub, setSelectedSub] = useState<Submission | null>(null);
  const [selectedLesson, setSelectedLesson] = useState<Lesson | null>(null);
  const [appealModalOpen, setAppealModalOpen] = useState(false);
  const [appealForm] = Form.useForm();
  const [isSubmittingAppeal, setIsSubmittingAppeal] = useState(false);

  // Active tab control
  const defaultTab = searchParams.get('tab') || 'assessments';
  const [activeTab, setActiveTab] = useState(defaultTab);

  useEffect(() => {
    const loadClassData = async () => {
      setLoading(true);
      const classId = id || 'cls-101';
      const [clsList, sylList, asmList, subList, lesList, memList, gbCfg] = await Promise.all([
        mockService.getClasses(),
        mockService.getSyllabi(),
        mockService.getAssessments(),
        mockService.getSubmissions(),
        mockService.getLessons(),
        mockService.getClassMembers(id),
        mockService.getGradebookConfig(classId),
      ]);
      setGradebookConfig(gbCfg);

      const foundCls = clsList.find((c) => c.id === id) || clsList[0];
      setCurrentClass(foundCls);

      const foundSyl = sylList.find((s) => s.id === foundCls?.syllabusId) || sylList[0];
      setSyllabus(foundSyl);

      // Assessments for this class
      const classAsms = asmList.filter(
        (a) => a.classId === id || a.className === foundCls?.name
      );
      setAssessments(classAsms.length > 0 ? classAsms : asmList);

      setSubmissions(subList);
      setLessons(lesList);
      setMembers(memList);

      const currentUser = mockService.getCurrentUser();
      const audits = await mockService.getGradeAuditLogs({
        classId: id || 'cls-101',
        studentId: currentUser.id,
      });
      setGradeAudits(audits);
      setLoading(false);
    };

    loadClassData();
  }, [id]);

  const handleOpenReview = (submission: Submission) => {
    navigate(`${ROUTE_PATHS.STUDENT.ASSESSMENT_REVIEW.replace(':id', submission.assessmentId)}?subId=${submission.id}`);
  };

  const notifyUnavailableAssessment = (record: Assessment, availability: 'NOT_OPEN' | 'CLOSED') => {
    if (availability === 'CLOSED') {
      message.warning(t('pages.studentAssessments.closedNotify'));
      return;
    }
    if (record.startTime) {
      const timeStr = new Date(record.startTime).toLocaleString(locale, {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
      message.warning(t('pages.studentAssessments.notOpenNotifyWithTime', { time: timeStr }));
      return;
    }
    message.warning(t('pages.studentAssessments.notOpenNotify'));
  };

  const handleOpenAppeal = () => {
    setAppealModalOpen(true);
  };

  // Assessment table columns
  const assessmentColumns = [
    {
      title: 'STT',
      key: 'stt',
      width: 56,
      align: 'center' as const,
      render: (_: unknown, __: unknown, idx: number) => (
        <span className="font-semibold text-xs text-secondary-color">#{idx + 1}</span>
      ),
    },
    {
      title: t('pages.studentAssessments.colTitle'),
      dataIndex: 'title',
      key: 'title',
      render: (title: string, record: Assessment) => (
        <div style={{ minWidth: 220 }}>
          <span
            className="font-semibold text-primary-color d-block"
            style={{ fontSize: 13.5, lineHeight: 1.4, whiteSpace: 'normal', wordBreak: 'break-word' }}
          >
            {title}
          </span>
          <span className="text-xs text-muted-color d-block" style={{ marginTop: 2, whiteSpace: 'normal' }}>
            {t('pages.studentAssessments.weightPrefix')} <strong>{record.weight}%</strong> ({record.totalQuestions} {t('common.questionsUnit')})
          </span>
        </div>
      ),
    },
    {
      title: t('pages.studentAssessments.colFormat'),
      dataIndex: 'type',
      key: 'type',
      width: 158,
      render: (type: string) => {
        const colors: Record<string, string> = {
          HOMEWORK: 'purple',
          QUIZ: 'cyan',
          MIDTERM: 'blue',
          FINAL: 'red',
          ASSIGNMENT: 'orange',
        };
        return (
          <Tag color={colors[type] || 'geekblue'} style={{ whiteSpace: 'nowrap', margin: 0 }}>
            {t(`categories.assessmentTypes.${type}`, type)}
          </Tag>
        );
      },
    },
    {
      title: t('pages.studentAssessments.colDuration'),
      dataIndex: 'timeLimitMinutes',
      key: 'timeLimitMinutes',
      width: 96,
      align: 'center' as const,
      render: (mins: number) => (
        <span style={{ whiteSpace: 'nowrap' }}>
          {mins > 0 ? `${mins} ${t('common.minutesUnit')}` : t('pages.studentAssessments.durationFree')}
        </span>
      ),
    },
    {
      title: t('pages.studentAssessments.colOpenTime'),
      dataIndex: 'startTime',
      key: 'startTime',
      width: 136,
      render: (startTime: string | null) => (
        <span className="text-xs text-secondary-color" style={{ whiteSpace: 'nowrap' }}>
          {startTime
            ? new Date(startTime).toLocaleString(locale, {
                day: '2-digit',
                month: '2-digit',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              })
            : t('pages.studentAssessments.openFree')}
        </span>
      ),
    },
    {
      title: t('pages.studentAssessments.colDeadline'),
      dataIndex: 'endTime',
      key: 'endTime',
      width: 136,
      render: (endTime: string | null) => {
        if (!endTime) {
          return (
            <span className="text-xs text-secondary-color" style={{ whiteSpace: 'nowrap' }}>
              {t('pages.studentAssessments.unlimited')}
            </span>
          );
        }
        const isPast = new Date(endTime).getTime() < Date.now();
        return (
          <span
            className={`text-xs font-semibold ${isPast ? 'text-muted-color' : 'text-primary-color'}`}
            style={{ whiteSpace: 'nowrap' }}
          >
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
      title: t('pages.studentAssessments.colScoreStatus'),
      key: 'scoreStatus',
      width: 152,
      align: 'center' as const,
      render: (_: unknown, record: Assessment) => {
        const sub = submissions.find((s) => s.assessmentId === record.id);
        if (sub) {
          if (sub.score !== null && sub.score !== undefined) {
            return (
              <span className={getScoreColorClass(sub.score, sub.maxScore)} style={{ whiteSpace: 'nowrap' }}>
                {sub.score} / {sub.maxScore} {t('common.pointsUnit')}
              </span>
            );
          }
          return <StatusBadge status={sub.gradingStatus} size="sm" />;
        }
        const availability = getAssessmentAvailability(record);
        if (availability === 'NOT_OPEN') {
          return (
            <StatusBadge
              status="SCHEDULED"
              label={t('pages.studentAssessments.notOpenTag')}
              size="sm"
            />
          );
        }
        if (availability === 'CLOSED') {
          return <StatusBadge status="CLOSED" size="sm" />;
        }
        return (
          <StatusBadge
            status="PUBLISHED"
            label={t('pages.studentAssessments.statusOpen')}
            size="sm"
          />
        );
      },
    },
  ];

  // UC88: Dynamic gradebook components respecting Public/Private & Locked Final Grade
  const currentUser = mockService.getCurrentUser();
  const myMemberProfile = members.find(
    (m) => m.userId === currentUser.id || m.email === currentUser.email
  ) || members[0];

  const dynamicGradeData = React.useMemo(() => {
    const sylItems = syllabus?.assessments || [];
    const classId = currentClass?.id || id || 'cls-101';
    let savedScores: Record<string, number | null> = {};
    try {
      const raw = localStorage.getItem(`velica_mock_gradebook_${classId}`);
      if (raw) {
        const parsed: StudentGradeRecord[] = JSON.parse(raw);
        const match = parsed.find(
          (r) => r.email === currentUser.email || r.memberId === myMemberProfile?.id
        );
        if (match?.scores) savedScores = match.scores;
      }
    } catch {
      // ignore
    }

    const rows = sylItems.map((item, idx) => {
      const key = `asm_${item.no || idx + 1}`;
      const visibility = gradebookConfig?.columnVisibility?.[key] || 'PRIVATE';
      const rawScore = savedScores[key] ?? (myMemberProfile?.averageScore ?? 8.5);
      const isPublic = visibility === 'PUBLIC';
      const weighted = isPublic && rawScore !== null ? ((rawScore * item.weight) / 100).toFixed(2) : '—';

      return {
        key,
        name: item.category,
        weight: `${item.weight}%`,
        isPublic,
        rawScore: isPublic ? rawScore : null,
        score: isPublic ? (rawScore !== null ? `${Number(rawScore).toFixed(1)} / 10` : '—') : t('statuses.PRIVATE'),
        weighted,
        audit: gradeAudits.find((a) =>
          a.componentName.toLowerCase().includes((item.category || '').toLowerCase().slice(0, 8))
        ),
      };
    });

    const isFinalVisible =
      Boolean(gradebookConfig?.isLocked) && gradebookConfig?.columnVisibility?.FINAL === 'PUBLIC';
    const computedFinal = calculateStudentGrade(
      sylItems.reduce((acc, item, idx) => {
        const k = `asm_${item.no || idx + 1}`;
        acc[k] = savedScores[k] ?? (myMemberProfile?.averageScore ?? 8.5);
        return acc;
      }, {} as Record<string, number | null>),
      sylItems
    );

    return {
      rows,
      isFinalVisible,
      finalScore10: computedFinal.finalScore10,
      finalStatus: computedFinal.status,
    };
  }, [syllabus, currentClass?.id, id, currentUser.email, myMemberProfile, gradebookConfig, gradeAudits, t]);

  const gradeColumns = [
    {
      title: t('common.stt'),
      key: 'stt',
      width: 55,
      align: 'center' as const,
      render: (_: unknown, __: unknown, idx: number) => (
        <span className="font-semibold text-xs text-muted-color">#{idx + 1}</span>
      ),
    },
    {
      title: t('pages.studentClassDetail.colComponent'),
      dataIndex: 'name',
      key: 'name',
      render: (n: string) => <Text strong style={{ whiteSpace: 'normal' }}>{n}</Text>,
    },
    { title: t('pages.studentClassDetail.colWeight'), dataIndex: 'weight', key: 'weight', width: 100, align: 'center' as const, render: (w: string) => <Tag color="blue">{w}</Tag> },
    {
      title: t('gradebook.visibilityCol'),
      dataIndex: 'isPublic',
      key: 'isPublic',
      width: 130,
      align: 'center' as const,
      render: (isPub: boolean) => (
        <Tag color={isPub ? 'green' : 'default'}>
          {isPub ? t('statuses.PUBLIC') : t('statuses.PRIVATE')}
        </Tag>
      ),
    },
    {
      title: t('pages.studentClassDetail.colScore'),
      dataIndex: 'score',
      key: 'score',
      width: 140,
      align: 'center' as const,
      render: (s: string, record: { isPublic?: boolean; rawScore?: number | null }) => (
        <span className={record.isPublic ? getScoreColorClass(record.rawScore, 10) : 'text-muted-color font-medium'}>
          {s}
        </span>
      ),
    },
    { title: t('pages.studentClassDetail.colWeighted'), dataIndex: 'weighted', key: 'weighted', width: 120, align: 'center' as const, render: (w: string) => <span className="font-bold">{w}</span> },
    {
      title: t('pages.studentClassDetail.colAudit'),
      key: 'audit',
      width: 150,
      render: (_: unknown, record: { audit?: GradeAuditLog }) =>
        record.audit ? (
          <Tag color="purple" className="cursor-pointer font-semibold" onClick={() => setIsAuditModalOpen(true)}>
            {record.audit.type}
          </Tag>
        ) : (
          <Tag color="default">{t('pages.studentClassDetail.auditOriginal')}</Tag>
        ),
    },
  ];

  const activeClassMembers = members.filter((m) => !m.isDeleted);
  const filteredMembers = activeClassMembers.filter((m) => {
    const matchesSearch =
      m.fullName.toLowerCase().includes(memberSearch.toLowerCase()) ||
      m.email.toLowerCase().includes(memberSearch.toLowerCase());
    const matchesRole =
      memberRoleFilter === 'ALL' || m.role === memberRoleFilter;
    return matchesSearch && matchesRole;
  });

  const studentMemberColumns = [
    {
      title: 'STT',
      key: 'index',
      width: 60,
      align: 'center' as const,
      render: (_: unknown, __: unknown, idx: number) => (
        <span className="font-semibold text-secondary-color">#{idx + 1}</span>
      ),
    },
    {
      title: t('pages.studentClassDetail.colMemberName'),
      dataIndex: 'fullName',
      key: 'fullName',
      render: (name: string, record: ClassMember) => (
        <div>
          <span className="font-semibold text-primary-color d-block" style={{ whiteSpace: 'normal' }}>{name}</span>
          <span className="text-xs text-muted-color d-block" style={{ whiteSpace: 'normal' }}>{record.email}</span>
        </div>
      ),
    },
    {
      title: t('pages.studentClassDetail.colClassRole'),
      dataIndex: 'role',
      key: 'role',
      width: 140,
      render: () => (
        <Tag color="default" className="font-semibold">
          {t('roles.STUDENT')}
        </Tag>
      ),
    },
    {
      title: t('pages.studentClassDetail.colJoinedAt'),
      dataIndex: 'joinedAt',
      key: 'joinedAt',
      width: 140,
      render: (date: string) => <span className="text-xs text-muted-color">{date || '2026-08-20'}</span>,
    },
  ];

  return (
    <div className="animate-fade-in">
      {/* 1. Back button row */}
      <div className="velica-back-nav-bar">
        <Button
          type="text"
          icon={<ArrowLeft size={14} />}
          onClick={() => navigate(ROUTE_PATHS.STUDENT.CLASSES)}
          className="velica-back-btn"
        >
          {t('pages.studentClassDetail.backBtn')}
        </Button>
      </div>

      {/* 2. Hero Header Banner */}
      <div className="velica-page-header">
        <div className="velica-page-header-start">
          <div className="d-flex items-center gap-2 mb-1 flex-wrap">
            <Tag color="geekblue" className="font-bold">
              {currentClass?.code || '—'}
            </Tag>
          </div>
          <h2 className="velica-page-title">
            {currentClass?.name || '—'}
          </h2>
          <p className="velica-page-desc">
            {t('pages.studentClassDetail.teacherLabel')} <strong>{currentClass?.teacherName || '—'}</strong> — {t('pages.studentClassDetail.syllabusLabel')} {currentClass?.syllabusName || '—'}
          </p>
        </div>
      </div>

      {/* 3. Class Tabs */}
      <Tabs
        activeKey={activeTab}
        onChange={setActiveTab}
        type="card"
        className="velica-detail-tabs"
        items={[
          {
            key: 'assessments',
            label: t('pages.studentClassDetail.tabAssessments'),
            children: (
              <div className="velica-table-container">
                <Table
                  dataSource={assessments}
                  columns={assessmentColumns}
                  rowKey="id"
                  loading={loading}
                  onRowView={(record) => {
                    const sub = submissions.find((s) => s.assessmentId === record.id);
                    if (sub) {
                      handleOpenReview(sub);
                      return;
                    }
                    const availability = getAssessmentAvailability(record);
                    if (availability === 'OPEN') {
                      navigate(
                        ROUTE_PATHS.STUDENT.ASSESSMENT_INSTRUCTIONS.replace(':id', record.id)
                      );
                    } else {
                      notifyUnavailableAssessment(record, availability);
                    }
                  }}
                  rowContextMenu={(record) => {
                    const sub = submissions.find((s) => s.assessmentId === record.id);
                    if (sub) {
                      return [
                        {
                          key: 'review',
                          label: t('pages.studentAssessments.reviewWorkBtn'),
                          onClick: () => handleOpenReview(sub),
                        },
                      ];
                    }
                    const availability = getAssessmentAvailability(record);
                    if (availability === 'OPEN') {
                      return [
                        {
                          key: 'start',
                          label: t('pages.studentAssessments.startExamBtn'),
                          onClick: () =>
                            navigate(
                              ROUTE_PATHS.STUDENT.ASSESSMENT_INSTRUCTIONS.replace(':id', record.id)
                            ),
                        },
                      ];
                    }
                    return [
                      {
                        key: 'statusInfo',
                        label:
                          availability === 'NOT_OPEN'
                            ? t('pages.studentAssessments.notOpenTag')
                            : t('statuses.CLOSED'),
                        onClick: () => notifyUnavailableAssessment(record, availability),
                      },
                    ];
                  }}
                  pagination={{
                    pageSize: 8,
                    showSizeChanger: true,
                    pageSizeOptions: ['8', '15', '25'],
                    showTotal: (total, range) => t('pages.studentAssessments.showingFooter', { start: range[0], end: range[1], total }),
                  }}
                  size="middle"
                  tableLayout="auto"
                  scroll={{ x: 'max-content' }}
                />
              </div>
            ),
          },
          {
            key: 'syllabus',
            label: t('pages.studentClassDetail.tabSyllabus'),
            children: (
              <div>
                <SyllabusView syllabus={syllabus} classData={currentClass} />

                {/* Integrated CLO Topics List */}
                <Card
                  className="velica-card mt-4"
                  title={
                    <div className="d-flex items-center justify-between flex-wrap gap-2">
                      <span className="font-bold text-sm text-primary-color">
                        {t('pages.studentClassDetail.topicsCardTitle', { count: lessons.length })}
                      </span>
                      <Tag color="blue" className="font-semibold m-0">{t('pages.studentClassDetail.topicsCountBadge', { count: lessons.length })}</Tag>
                    </div>
                  }
                >
                  <List
                    itemLayout="horizontal"
                    dataSource={lessons}
                    renderItem={(item, index) => (
                      <List.Item
                        className="cursor-pointer hover:bg-slate-50 px-2 rounded-2 transition-colors"
                        onClick={() => setSelectedLesson(item)}
                        actions={[
                          <Button
                            key="view-lesson"
                            type="link"
                            size="small"
                            icon={<Eye size={14} />}
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedLesson(item);
                            }}
                          >
                            {t('pages.studentClassDetail.viewLessonDetailBtn')}
                          </Button>,
                        ]}
                      >
                        <List.Item.Meta
                          avatar={
                            <div className="velica-task-item-icon velica-task-item-icon-blue">
                              <span className="font-bold text-xs text-brand-color">#{index + 1}</span>
                            </div>
                          }
                          title={
                            <div className="d-flex items-center gap-2 flex-wrap">
                              <span className="font-semibold text-primary-color">
                                {t('pages.studentClassDetail.topicPrefix', { num: index + 1, title: item.title })}
                              </span>
                              {(item.cloIds && item.cloIds.length > 0 ? item.cloIds : ['CLO1']).map((clo) => (
                                <Tag key={clo} color="blue" className="text-xs font-semibold m-0">
                                  {clo}
                                </Tag>
                              ))}
                              {item.attachments && item.attachments.length > 0 && (
                                <Tag color="cyan" className="text-xs m-0 d-inline-flex items-center gap-1">
                                  <Paperclip size={11} />
                                  {item.attachments.length}
                                </Tag>
                              )}
                            </div>
                          }
                          description={item.description}
                        />
                      </List.Item>
                    )}
                  />
                </Card>
              </div>
            ),
          },
          {
            key: 'gradebook',
            label: t('pages.studentClassDetail.tabGradebook'),
            children: (
              <div>
                <Card className="mb-4" title={t('gradebook.studentPerformanceTitle')}>
                  <div className="d-flex items-center justify-between flex-wrap gap-3 mb-3">
                    <div>
                      <h3 className="velica-page-title mb-1">
                        {dynamicGradeData.isFinalVisible ? (
                          <span className={getScoreColorClass(dynamicGradeData.finalScore10, 10)}>
                            {dynamicGradeData.finalScore10.toFixed(2)} / 10
                          </span>
                        ) : (
                          <Tag color="default">
                            {t('statuses.PRIVATE')}
                          </Tag>
                        )}
                      </h3>
                      {!dynamicGradeData.isFinalVisible && (
                        <p className="text-xs text-muted-color m-0">
                          {t('gradebook.studentLockedFinalNote')}
                        </p>
                      )}
                    </div>
                    <div className="d-flex items-center gap-2">
                      <Button
                        icon={<History size={14} className="text-purple" />}
                        onClick={() => setIsAuditModalOpen(true)}
                        className="velica-btn-action text-xs"
                      >
                        Audit ({gradeAudits.length})
                      </Button>
                      {dynamicGradeData.isFinalVisible && (
                        <Tag color={dynamicGradeData.finalStatus === 'PASSED' ? 'success' : 'error'}>
                          {t(`statuses.${dynamicGradeData.finalStatus}`)}
                        </Tag>
                      )}
                    </div>
                  </div>
                  <div className="velica-table-container mb-4">
                    <Table
                      dataSource={dynamicGradeData.rows}
                      columns={gradeColumns}
                      pagination={false}
                      size="middle"
                      tableLayout="auto"
                      scroll={{ x: 'max-content' }}
                    />
                  </div>

                  {/* Personal CLO Attainment Progress (UC88) */}
                  <div className="p-3 bg-light rounded-3 border">
                    <div className="font-bold text-xs text-primary-color mb-2">
                      CLO Progress
                    </div>
                    <Row gutter={[12, 12]}>
                      {(myMemberProfile?.cloProgress || []).map((clo) => (
                        <Col xs={24} md={8} key={clo.cloCode}>
                          <div className="d-flex justify-between text-xs mb-1">
                            <strong>{clo.cloCode}</strong>
                            <span>{clo.percent}%</span>
                          </div>
                          <Progress
                            percent={clo.percent}
                            size="small"
                            strokeColor={clo.percent >= 70 ? '#12B76A' : '#F79009'}
                          />
                        </Col>
                      ))}
                    </Row>
                  </div>
                </Card>
              </div>
            ),
          },
          {
            key: 'stream',
            label: t('classroom.streamTab'),
            children: <ClassStreamTab classId={currentClass?.id || id || 'cls-101'} />,
          },
          {
            key: 'members',
            label: t('pages.studentClassDetail.tabMembers'),
            children: (
              <Card>
                <div className="d-flex items-center justify-between flex-wrap gap-2 mb-3">
                  <div className="d-flex items-center gap-2 flex-wrap">
                    <Input
                      prefix={<Search size={15} className="text-muted-color" />}
                      placeholder={t('pages.studentClassDetail.searchPeersPlaceholder')}
                      value={memberSearch}
                      onChange={(e) => setMemberSearch(e.target.value)}
                      style={{ width: 340 }}
                      allowClear
                    />
                  </div>
                  <div className="text-xs text-secondary-color">
                    {t('pages.studentClassDetail.membersSummaryPrefix')} <strong>{currentClass?.teacherName || '—'}</strong> — {t('pages.studentClassDetail.membersTotalPrefix')} <strong>{t('pages.studentClassDetail.membersUnit', { count: activeClassMembers.length })}</strong>
                  </div>
                </div>
                <div className="velica-table-container">
                  <Table
                    dataSource={filteredMembers}
                    columns={studentMemberColumns}
                    rowKey="id"
                    pagination={{ pageSize: 10, showSizeChanger: true }}
                    size="middle"
                    tableLayout="auto"
                    scroll={{ x: 'max-content' }}
                  />
                </div>
              </Card>
            ),
          },
        ]}
      />

      {/* Student Transparent Grade Audit History Modal */}
      <Modal
        title={
          <div>
            <div className="velica-drawer-title">{t('pages.studentClassDetail.auditTitle')}</div>
            <div className="velica-drawer-subtitle">
              {t('pages.studentClassDetail.auditSub')}
            </div>
          </div>
        }
        open={isAuditModalOpen}
        onCancel={() => setIsAuditModalOpen(false)}
        centered
        width={760}
        footer={[
          <Button key="close" onClick={() => setIsAuditModalOpen(false)} className="velica-btn-action">
            {t('common.close')}
          </Button>,
        ]}
      >
        {gradeAudits.length === 0 ? (
          <div className="py-5 text-center text-muted-color">
            {t('pages.studentClassDetail.auditEmpty')}
          </div>
        ) : (
          <Table
            dataSource={gradeAudits}
            rowKey="id"
            pagination={{ pageSize: 8, showSizeChanger: true }}
            size="middle"
            columns={[
              {
                title: t('common.stt'),
                key: 'stt',
                width: 55,
                align: 'center' as const,
                render: (_: unknown, __: unknown, idx: number) => (
                  <span className="font-semibold text-xs text-muted-color">#{idx + 1}</span>
                ),
              },
              {
                title: t('pages.auditLogs.colTime'),
                dataIndex: 'timestamp',
                key: 'timestamp',
                width: 130,
                render: (ts: string) => (
                  <div className="text-xs">
                    <div className="font-semibold text-dark">{new Date(ts).toLocaleDateString(locale)}</div>
                    <div className="text-muted-color">{new Date(ts).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })}</div>
                  </div>
                ),
              },
              {
                title: t('pages.auditLogs.colType'),
                key: 'type',
                width: 130,
                render: (_: unknown, r: GradeAuditLog) => (
                  <div>
                    {r.type === 'APPEAL' ? (
                      <div>
                        <Tag color="purple" className="m-0 font-semibold text-2xs">
                          {t('pages.auditLogs.typeAppeal')}
                        </Tag>
                        {r.appealId && (
                          <div className="font-mono text-2xs text-muted-color mt-0.5">
                            {r.appealId}
                          </div>
                        )}
                      </div>
                    ) : (
                      <Tag color="blue" className="m-0 font-semibold text-2xs">
                        {t('pages.auditLogs.typeManual')}
                      </Tag>
                    )}
                  </div>
                ),
              },
              {
                title: t('pages.studentClassDetail.auditColComp'),
                dataIndex: 'componentName',
                key: 'componentName',
                width: 170,
                render: (comp: string) => <strong className="text-xs text-dark">{comp}</strong>,
              },
              {
                title: t('pages.auditLogs.colScoreChange'),
                key: 'change',
                width: 130,
                align: 'center' as const,
                render: (_: unknown, r: GradeAuditLog) => (
                  <div className="text-xs">
                    <del className="text-muted-color">{r.oldScore !== null ? `${r.oldScore}${t('common.pointsUnit')}` : '—'}</del>
                    {' ➔ '}
                    <strong className="text-brand-color">{r.newScore}{t('common.pointsUnit')}</strong>
                  </div>
                ),
              },
              {
                title: t('pages.studentClassDetail.auditColReason'),
                key: 'reason',
                render: (_: unknown, r: GradeAuditLog) => (
                  <div className="text-xs">
                    <div className="text-2xs text-muted-color mb-0.5">
                      {t('pages.studentClassDetail.teacherPrefix')} <strong className="text-dark">{r.changedBy}</strong>
                    </div>
                    <div className="text-secondary-color">
                      <em>"{r.reason}"</em>
                    </div>
                  </div>
                ),
              },
            ]}
          />
        )}
      </Modal>

      {/* UC28: Student View Lesson Material Details Modal */}
      <Modal
        title={
          <div className="d-flex items-center gap-2">
            <BookOpen size={17} className="text-brand-color" />
            <span>{selectedLesson?.title || t('pages.studentClassDetail.lessonModalTitle')}</span>
          </div>
        }
        open={Boolean(selectedLesson)}
        onCancel={() => setSelectedLesson(null)}
        centered
        width={680}
        footer={[
          <Button key="close" type="primary" onClick={() => setSelectedLesson(null)} className="velica-btn-primary">
            {t('common.close')}
          </Button>,
        ]}
      >
        {selectedLesson && (
          <div className="d-flex flex-col gap-3">
            <div className="d-flex items-center gap-2 flex-wrap">
              <Tag color="indigo" className="m-0">
                #{selectedLesson.orderIndex}
              </Tag>
              {(selectedLesson.cloIds && selectedLesson.cloIds.length > 0 ? selectedLesson.cloIds : ['CLO1']).map((clo) => (
                <Tag key={clo} color="blue" className="m-0">
                  {clo}
                </Tag>
              ))}
            </div>

            {selectedLesson.description && (
              <div className="p-3 bg-light rounded-2 border">
                <Text type="secondary" className="text-xs d-block mb-1 font-semibold">
                  {t('pages.studentClassDetail.lessonSummaryLabel')}
                </Text>
                <div className="text-sm text-primary-color">{selectedLesson.description}</div>
              </div>
            )}

            <div>
              <Text type="secondary" className="text-xs d-block mb-1 font-semibold">
                {t('pages.studentClassDetail.lessonContentLabel')}
              </Text>
              <div
                className="p-3 bg-white border rounded-2 text-sm lh-base text-primary-color"
                dangerouslySetInnerHTML={{
                  __html: selectedLesson.content || `<p>${selectedLesson.description}</p>`,
                }}
              />
            </div>

            <div>
              <Text type="secondary" className="text-xs d-block mb-2 font-semibold">
                {t('pages.studentClassDetail.lessonAttachmentsLabel', {
                  count: selectedLesson.attachments?.length || 0,
                })}
              </Text>
              {!selectedLesson.attachments || selectedLesson.attachments.length === 0 ? (
                <Text type="secondary" className="text-xs">
                  {t('pages.studentClassDetail.lessonNoAttachments')}
                </Text>
              ) : (
                <List
                  size="small"
                  bordered
                  dataSource={selectedLesson.attachments}
                  renderItem={(att) => (
                    <List.Item
                      actions={[
                        <Button
                          key="dl"
                          type="link"
                          size="small"
                          icon={<Download size={13} />}
                          onClick={() =>
                            message.success(t('pages.studentClassDetail.lessonDownloadToast', { name: att.name }))
                          }
                        >
                          {t('common.export')}
                        </Button>,
                      ]}
                    >
                      <List.Item.Meta
                        avatar={<Paperclip size={15} className="text-brand-color mt-1" />}
                        title={<span className="text-xs font-semibold text-primary-color">{att.name}</span>}
                        description={
                          <span className="text-2xs text-muted-color">
                            {att.type || 'FILE'} {att.size ? `• ${att.size}` : ''}
                          </span>
                        }
                      />
                    </List.Item>
                  )}
                />
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Grade Appeal Modal */}
      <GradeAppealModal
        open={appealModalOpen}
        onClose={() => setAppealModalOpen(false)}
        preselectedAssessmentId={selectedSub?.assessmentId}
        onSuccess={() => {
          setAppealModalOpen(false);
          navigate(ROUTE_PATHS.STUDENT.GRADE_REVIEWS);
        }}
      />
    </div>
  );
};
