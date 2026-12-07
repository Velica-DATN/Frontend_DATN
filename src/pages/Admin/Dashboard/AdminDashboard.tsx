import React, { useState, useEffect, useMemo } from 'react';
import {
  Card,
  Row,
  Col,
  Typography,
  Button,
  Tag,
  Space,
  Alert,
  Progress,
  Select,
  Empty,
} from 'antd';
import { ActionTable as Table } from '@/components/velica/ActionTable/ActionTable';
import { Download } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  Legend,
} from 'recharts';
import { useNavigate } from 'react-router-dom';
import { mockService } from '../../../api/mocks/mockService';
import { StatCard } from '../../../components/velica/StatCard/StatCard';
import { PageBackBar } from '../../../components/velica/PageBackBar/PageBackBar';
import {
  User,
  ClassRoom,
  Syllabus,
  Question,
  Assessment,
  Submission,
  GradeAppeal,
  GradeAuditLog,
  AuditLogItem,
} from '../../../interfaces/velica.interfaces';
import { ROLE } from '../../../constants/roleConstants';
import { GRADING_STATUS, APPEAL_STATUS } from '../../../constants/assessmentConstants';
import {
  ASSESSMENT_TYPE_CATALOG,
  QUESTION_TYPE_CATALOG,
  QUESTION_DIFFICULTY_CATALOG,
  ROLE_CATALOG,
  TIME_RANGE_CATALOG,
} from '../../../constants/catalogConstants';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';
import { notifySuccess, notifyError } from '../../../utils/notify';

const { Text } = Typography;

export const AdminDashboard: React.FC = () => {
  const { t, i18n } = useTranslation();
  const locale = i18n.language === 'en' ? 'en-US' : 'vi-VN';
  const navigate = useNavigate();
  const [timeRange, setTimeRange] = useState<'7D' | '30D' | 'ALL'>('ALL');
  const [selectedClassId, setSelectedClassId] = useState<string>('ALL');

  const [users, setUsers] = useState<User[]>([]);
  const [classes, setClasses] = useState<ClassRoom[]>([]);
  const [syllabi, setSyllabi] = useState<Syllabus[]>([]);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [appeals, setAppeals] = useState<GradeAppeal[]>([]);
  const [gradeAudits, setGradeAudits] = useState<GradeAuditLog[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [loading, setLoading] = useState(true);

  const isMaintenance = mockService.isMaintenanceMode();

  const loadData = async () => {
    setLoading(true);
    try {
      const [
        uList,
        cList,
        sList,
        qList,
        aList,
        subList,
        applList,
        gAuditList,
        sysLogs,
      ] = await Promise.all([
        mockService.getUsers(),
        mockService.getClasses(),
        mockService.getSyllabi(),
        mockService.getQuestions(),
        mockService.getAssessments(),
        mockService.getSubmissions(),
        mockService.getAppeals(),
        mockService.getGradeAuditLogs(),
        mockService.getAuditLogs(),
      ]);

      setUsers(uList);
      setClasses(cList);
      setSyllabi(sList);
      setQuestions(qList);
      setAssessments(aList);
      setSubmissions(subList);
      setAppeals(applList);
      setGradeAudits(gAuditList);
      setAuditLogs(sysLogs);
    } catch (err) {
      notifyError(err, t('dashboard.loadError'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeClasses = useMemo(() => classes.filter((c) => !c.isDeleted), [classes]);

  const scopedAssessments = useMemo(() => {
    if (selectedClassId === 'ALL') return assessments;
    return assessments.filter((a) => a.classId === selectedClassId);
  }, [assessments, selectedClassId]);

  const scopedAssessmentIds = useMemo(
    () => new Set(scopedAssessments.map((a) => a.id)),
    [scopedAssessments]
  );

  const scopedSubmissions = useMemo(() => {
    if (selectedClassId === 'ALL') return submissions;
    return submissions.filter(
      (s) => s.classId === selectedClassId || scopedAssessmentIds.has(s.assessmentId)
    );
  }, [submissions, selectedClassId, scopedAssessmentIds]);

  const scopedAppeals = useMemo(() => {
    if (selectedClassId === 'ALL') return appeals;
    return appeals.filter((a) => scopedAssessmentIds.has(a.assessmentId));
  }, [appeals, selectedClassId, scopedAssessmentIds]);

  const scopedGradeAudits = useMemo(() => {
    if (selectedClassId === 'ALL') return gradeAudits;
    return gradeAudits.filter((g) => g.classId === selectedClassId);
  }, [gradeAudits, selectedClassId]);

  const scopedQuestions = useMemo(() => {
    if (selectedClassId === 'ALL') return questions;
    const usedIds = new Set<string>();
    scopedAssessments.forEach((a) => (a.questionIds || []).forEach((qId) => usedIds.add(qId)));
    return usedIds.size > 0 ? questions.filter((q) => usedIds.has(q.id)) : questions;
  }, [questions, selectedClassId, scopedAssessments]);

  // 1. Bloom Cognitive Difficulty (catalog-driven)
  const bloomDifficultyData = useMemo(() => {
    const counts: Record<string, number> = {};
    scopedQuestions.forEach((q) => {
      counts[q.difficulty] = (counts[q.difficulty] || 0) + 1;
    });
    const total = scopedQuestions.length || 1;
    return QUESTION_DIFFICULTY_CATALOG.map((item) => {
      const count = counts[item.value] || 0;
      return {
        level: t(item.labelKey),
        count,
        percentage: Math.round((count / total) * 100),
        color: item.color || '#0B63CE',
      };
    });
  }, [scopedQuestions, t]);

  // 2. Question Types (catalog-driven)
  const questionTypeData = useMemo(() => {
    const counts: Record<string, number> = {};
    scopedQuestions.forEach((q) => {
      counts[q.type] = (counts[q.type] || 0) + 1;
    });
    const total = scopedQuestions.length || 1;
    return QUESTION_TYPE_CATALOG.map((item) => {
      const value = counts[item.value] || 0;
      return {
        name: t(item.labelKey),
        value,
        percentage: Math.round((value / total) * 100),
        color: item.color || '#64748B',
      };
    }).filter((item) => item.value > 0);
  }, [scopedQuestions, t]);

  // 3. Assessment Breakdown (catalog-driven)
  const assessmentTypeData = useMemo(() => {
    const baseTypes = ASSESSMENT_TYPE_CATALOG.slice(0, 4);
    const buckets: Record<string, { published: number; draft: number; closed: number; total: number }> = {};
    baseTypes.forEach((b) => {
      buckets[b.value] = { published: 0, draft: 0, closed: 0, total: 0 };
    });

    scopedAssessments.forEach((asm) => {
      const tKey = buckets[asm.type] ? asm.type : baseTypes[0].value;
      buckets[tKey].total++;
      if (asm.status === 'PUBLISHED') buckets[tKey].published++;
      else if (asm.status === 'DRAFT') buckets[tKey].draft++;
      else buckets[tKey].closed++;
    });

    return baseTypes.map((item) => ({
      name: t(item.labelKey),
      published: buckets[item.value].published,
      draft: buckets[item.value].draft,
      closed: buckets[item.value].closed,
      total: buckets[item.value].total,
    }));
  }, [scopedAssessments, t]);

  // 4. Submissions & Grading Progress
  const submissionStatus = useMemo(() => {
    const total = scopedSubmissions.length;
    const graded = scopedSubmissions.filter((s) => s.gradingStatus === GRADING_STATUS.GRADED).length;
    const pendingManual = scopedSubmissions.filter(
      (s) => s.gradingStatus === GRADING_STATUS.PENDING_MANUAL
    ).length;
    const onTime = scopedSubmissions.filter((s) => !s.isLate).length;
    const late = scopedSubmissions.filter((s) => s.isLate).length;
    const violations = scopedSubmissions.filter((s) => (s.violationCount || 0) > 0).length;

    const pieItems = [
      { name: t('dashboard.legendGraded'), value: graded, color: '#10B981' },
      { name: t('dashboard.legendPendingManual'), value: pendingManual, color: '#F59E0B' },
    ].filter((i) => i.value > 0);

    return {
      total,
      graded,
      pendingManual,
      onTime,
      late,
      violations,
      gradedPercent: total > 0 ? Math.round((graded / total) * 100) : 0,
      onTimePercent: total > 0 ? Math.round((onTime / total) * 100) : 0,
      pieItems,
    };
  }, [scopedSubmissions, t]);

  // 5. Classroom Scale
  const classScaleData = useMemo(() => {
    const list =
      selectedClassId === 'ALL'
        ? activeClasses.slice(0, 8)
        : activeClasses.filter((c) => c.id === selectedClassId);

    return list.map((cls) => {
      const clsAsms = assessments.filter((a) => a.classId === cls.id);
      const clsSubs = submissions.filter(
        (s) => s.classId === cls.id || clsAsms.some((a) => a.id === s.assessmentId)
      );
      return {
        code: cls.code,
        name: cls.name,
        members: cls.memberCount || 0,
        assessments: clsAsms.length || cls.assessmentCount || 0,
        submissions: clsSubs.length,
      };
    });
  }, [activeClasses, assessments, submissions, selectedClassId]);

  // 6. Grade Governance & Appeals
  const governanceStats = useMemo(() => {
    const manualAudits = scopedGradeAudits.filter((a) => (a.type || 'MANUAL') === 'MANUAL').length;
    const appealAudits = scopedGradeAudits.filter((a) => a.type === 'APPEAL').length;
    const pendingAppeals = scopedAppeals.filter((a) => a.status === APPEAL_STATUS.PENDING).length;
    const approvedAppeals = scopedAppeals.filter((a) => a.status === APPEAL_STATUS.APPROVED).length;
    const rejectedAppeals = scopedAppeals.filter((a) => a.status === APPEAL_STATUS.REJECTED).length;

    const appealPie = [
      { name: t('dashboard.legendApproved'), value: approvedAppeals, color: '#10B981' },
      { name: t('dashboard.legendPending'), value: pendingAppeals, color: '#F59E0B' },
      { name: t('dashboard.legendRejected'), value: rejectedAppeals, color: '#64748B' },
    ].filter((i) => i.value > 0);

    return {
      totalAudits: scopedGradeAudits.length,
      manualAudits,
      appealAudits,
      totalAppeals: scopedAppeals.length,
      pendingAppeals,
      appealPie,
    };
  }, [scopedGradeAudits, scopedAppeals, t]);

  // 7. User Roles (catalog-driven)
  const userRoleData = useMemo(() => {
    const activeCount = users.filter((u) => u.isActive).length;
    const total = users.length || 1;

    const items = ROLE_CATALOG.map((r) => {
      const val = users.filter((u) => u.role === r.value).length;
      return {
        role: r.value,
        name: t(r.labelKey),
        value: val,
        percentage: Math.round((val / total) * 100),
        color: r.color || '#0B63CE',
      };
    });

    return {
      total: users.length,
      activeCount,
      activePercent: Math.round((activeCount / total) * 100),
      studentCount: users.filter((u) => u.role === ROLE.STUDENT).length,
      teacherCount: users.filter((u) => u.role === ROLE.TEACHER).length,
      adminCount: users.filter((u) => u.role === ROLE.ADMIN).length,
      items,
    };
  }, [users, t]);

  const handleExportSystemStats = () => {
    try {
      let csv = '\uFEFF';
      csv += `VELICA SYSTEM STATISTICS REPORT (${timeRange} | Class: ${selectedClassId})\n\n`;
      csv += 'Metric,Value\n';
      csv += `Total Users,${users.length}\n`;
      csv += `Active Users,${userRoleData.activeCount}\n`;
      csv += `Classrooms,${activeClasses.length}\n`;
      csv += `Syllabi,${syllabi.length}\n`;
      csv += `Question Bank,${scopedQuestions.length}\n`;
      csv += `Assessments,${scopedAssessments.length}\n`;
      csv += `Submissions,${scopedSubmissions.length}\n`;
      csv += `Grade Appeals,${scopedAppeals.length}\n`;
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `Velica_System_Stats_${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      notifySuccess(t('dashboard.exportSuccess'));
    } catch (err) {
      notifyError(err, t('dashboard.exportError'));
    }
  };

  const auditColumns = [
    {
      title: t('dashboard.auditColTime'),
      dataIndex: 'timestamp',
      key: 'timestamp',
      width: 130,
      render: (ts: string) => (
        <span className="font-mono text-xs text-muted-color">
          {new Date(ts).toLocaleString(locale, {
            day: '2-digit',
            month: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
          })}
        </span>
      ),
    },
    {
      title: t('dashboard.auditColAccount'),
      dataIndex: 'userName',
      key: 'userName',
      width: 170,
      render: (name: string, record: AuditLogItem) => (
        <Space size={6}>
          <Text strong className="text-xs">{name}</Text>
          <Tag color="geekblue" className="m-0 text-2xs">{record.userRole}</Tag>
        </Space>
      ),
    },
    {
      title: t('dashboard.auditColAction'),
      dataIndex: 'action',
      key: 'action',
      width: 150,
      render: (act: string) => <Tag color="blue" className="m-0 text-2xs font-semibold">{act}</Tag>,
    },
    {
      title: t('dashboard.auditColDetails'),
      dataIndex: 'details',
      key: 'details',
      ellipsis: true,
      render: (d: string) => <span className="text-xs text-secondary-color">{d}</span>,
    },
  ];

  const renderSectionHeading = (title: string, actionText: string, onAction: () => void) => (
    <div className="velica-dash-section-heading">
      <span>{title}</span>
      <Button type="link" size="small" onClick={onAction} className="p-0 text-xs font-semibold text-brand-color">
        {actionText} →
      </Button>
    </div>
  );

  return (
    <div className="animate-fade-in">
      <PageBackBar fallbackTo={ROUTE_PATHS.ADMIN.DASHBOARD} />

      {/* Page Header */}
      <div className="velica-page-header">
        <div>
          <h2 className="velica-page-title mb-0">{t('dashboard.pageTitle')}</h2>
        </div>

        <Space wrap>
          <Select
            style={{ minWidth: 220 }}
            value={selectedClassId}
            onChange={(val) => setSelectedClassId(val)}
            options={[
              { value: 'ALL', label: t('dashboard.allClassesOption') },
              ...activeClasses.map((c) => ({
                value: c.id,
                label: `${c.code} — ${c.name}`,
              })),
            ]}
          />
          <Select
            size="middle"
            value={timeRange}
            onChange={(val) => {
              setTimeRange(val);
              loadData();
            }}
            options={TIME_RANGE_CATALOG.map((item) => ({
              value: item.value,
              label: t(item.labelKey),
            }))}
          />
          <Button
            icon={<Download size={15} />}
            onClick={handleExportSystemStats}
            className="velica-btn-action"
          >
            {t('admin.exportStatsBtn')}
          </Button>
        </Space>
      </div>

      {isMaintenance && (
        <Alert
          message={t('dashboard.maintenanceAlert')}
          type="error"
          showIcon
          className="mb-4 rounded-3"
        />
      )}

      {/* Top KPI Cards */}
      <Row gutter={[12, 12]} className="mb-4">
        <Col xs={24} sm={12} lg={6}>
          <StatCard
            title={t('dashboard.kpiAssessmentsTitle')}
            value={scopedAssessments.length}
            accent="orange"
            subtext={t('dashboard.kpiAssessmentsSub', {
              published: scopedAssessments.filter((a) => a.status === 'PUBLISHED').length,
              pending: submissionStatus.pendingManual,
            })}
            onClick={() => navigate(ROUTE_PATHS.TEACHER.ASSESSMENTS)}
          />
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <StatCard
            title={t('dashboard.kpiQuestionsTitle')}
            value={scopedQuestions.length}
            accent="purple"
            subtext={t('dashboard.kpiQuestionsSub', {
              types: questionTypeData.length,
              levels: QUESTION_DIFFICULTY_CATALOG.length,
            })}
            onClick={() => navigate(ROUTE_PATHS.TEACHER.QUESTION_BANK)}
          />
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <StatCard
            title={t('dashboard.kpiClassesTitle')}
            value={activeClasses.length}
            accent="green"
            subtext={t('dashboard.kpiClassesSub', {
              syllabi: syllabi.length,
              appeals: governanceStats.pendingAppeals,
            })}
            onClick={() => navigate(ROUTE_PATHS.TEACHER.CLASSES)}
          />
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <StatCard
            title={t('dashboard.kpiUsersTitle')}
            value={userRoleData.total}
            accent="blue"
            subtext={t('dashboard.kpiUsersSub', {
              students: userRoleData.studentCount,
              teachers: userRoleData.teacherCount,
              admins: userRoleData.adminCount,
            })}
            onClick={() => navigate(ROUTE_PATHS.ADMIN.USERS)}
          />
        </Col>
      </Row>

      {/* SECTION 1 */}
      {renderSectionHeading(t('dashboard.section1Title'), t('dashboard.section1Action'), () =>
        navigate(ROUTE_PATHS.TEACHER.ASSESSMENTS)
      )}
      <Row gutter={[16, 16]} className="mb-4">
        <Col xs={24} lg={14}>
          <Card
            loading={loading}
            title={t('dashboard.chartAssessmentStructure')}
            className="velica-card h-100"
          >
            <div style={{ height: 275 }} className="w-100">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={assessmentTypeData} margin={{ top: 12, right: 16, left: -14, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#475467', fontWeight: 500 }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748B' }} allowDecimals={false} />
                  <RechartsTooltip />
                  <Legend wrapperStyle={{ fontSize: 12, paddingTop: 4 }} />
                  <Bar dataKey="published" name={t('statuses.PUBLISHED')} fill="#10B981" radius={[4, 4, 0, 0]} maxBarSize={34} />
                  <Bar dataKey="draft" name={t('statuses.DRAFT')} fill="#64748B" radius={[4, 4, 0, 0]} maxBarSize={34} />
                  <Bar dataKey="closed" name={t('statuses.CLOSED')} fill="#CBD5E1" radius={[4, 4, 0, 0]} maxBarSize={34} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </Col>

        <Col xs={24} lg={10}>
          <Card
            loading={loading}
            title={t('dashboard.chartGradingProgress', { count: submissionStatus.total })}
            className="velica-card h-100"
          >
            {submissionStatus.pieItems.length > 0 ? (
              <div style={{ height: 170 }} className="w-100">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={submissionStatus.pieItems}
                      cx="50%"
                      cy="50%"
                      innerRadius={44}
                      outerRadius={68}
                      paddingAngle={3}
                      dataKey="value"
                    >
                      {submissionStatus.pieItems.map((entry, idx) => (
                        <Cell key={idx} fill={entry.color} />
                      ))}
                    </Pie>
                    <RechartsTooltip />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <Empty description={t('dashboard.emptySubmissions')} className="py-4" />
            )}

            <div className="d-flex flex-col gap-2.5 mt-2">
              <div>
                <div className="d-flex justify-between text-xs mb-1">
                  <span className="text-secondary-color">{t('dashboard.metricGradedComplete')}</span>
                  <strong className="text-success">{submissionStatus.gradedPercent}% ({submissionStatus.graded}/{submissionStatus.total})</strong>
                </div>
                <Progress percent={submissionStatus.gradedPercent} strokeColor="#10B981" size="small" showInfo={false} />
              </div>

              <div>
                <div className="d-flex justify-between text-xs mb-1">
                  <span className="text-secondary-color">{t('dashboard.metricOnTime')}</span>
                  <strong className="text-brand-color">{submissionStatus.onTimePercent}% ({submissionStatus.onTime}/{submissionStatus.total})</strong>
                </div>
                <Progress percent={submissionStatus.onTimePercent} strokeColor="#0B63CE" size="small" showInfo={false} />
              </div>

              <div className="d-flex justify-between text-xs pt-1 text-muted-color">
                <span>{t('dashboard.metricPendingManual')}: <strong className="text-warning">{submissionStatus.pendingManual}</strong></span>
                <span>{t('dashboard.metricLate')}: <strong className="text-danger">{submissionStatus.late}</strong></span>
                <span>{t('dashboard.metricViolations')}: <strong>{submissionStatus.violations}</strong></span>
              </div>
            </div>
          </Card>
        </Col>
      </Row>

      {/* SECTION 2 */}
      {renderSectionHeading(t('dashboard.section2Title'), t('dashboard.section2Action'), () =>
        navigate(ROUTE_PATHS.TEACHER.QUESTION_BANK)
      )}
      <Row gutter={[16, 16]} className="mb-4">
        <Col xs={24} lg={14}>
          <Card
            loading={loading}
            title={t('dashboard.chartBloomDist')}
            className="velica-card h-100"
          >
            <div style={{ height: 275 }} className="w-100">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={bloomDifficultyData} margin={{ top: 12, right: 16, left: -14, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                  <XAxis dataKey="level" tick={{ fontSize: 12, fill: '#475467', fontWeight: 500 }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748B' }} allowDecimals={false} />
                  <RechartsTooltip
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        const d = payload[0].payload;
                        return (
                          <div className="velica-chart-tooltip bg-white p-2 border rounded shadow-sm text-xs">
                            <div className="font-bold">{d.level}</div>
                            <div><strong>{d.count} {t('dashboard.tooltipCountUnit')} ({d.percentage}%)</strong></div>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Bar dataKey="count" name={t('common.questionsUnit')} radius={[5, 5, 0, 0]} maxBarSize={52}>
                    {bloomDifficultyData.map((entry, idx) => (
                      <Cell key={idx} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </Col>

        <Col xs={24} lg={10}>
          <Card
            loading={loading}
            title={t('dashboard.chartQuestionTypeDist')}
            className="velica-card h-100"
          >
            {questionTypeData.length > 0 ? (
              <div style={{ height: 185 }} className="w-100">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={questionTypeData}
                      cx="50%"
                      cy="50%"
                      innerRadius={48}
                      outerRadius={76}
                      paddingAngle={3}
                      dataKey="value"
                    >
                      {questionTypeData.map((entry, idx) => (
                        <Cell key={idx} fill={entry.color} />
                      ))}
                    </Pie>
                    <RechartsTooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <Empty description={t('dashboard.emptyQuestions')} className="py-4" />
            )}

            <div className="d-flex flex-col gap-1.5 mt-2">
              {questionTypeData.map((item, idx) => (
                <div key={idx} className="d-flex items-center justify-between text-xs py-0.5">
                  <div className="d-flex items-center gap-2">
                    <span className="rounded-circle d-inline-block" style={{ width: 8, height: 8, backgroundColor: item.color }} />
                    <span className="text-secondary-color">{item.name}</span>
                  </div>
                  <span className="font-semibold text-dark">
                    {item.value} <span className="text-muted-color font-normal">({item.percentage}%)</span>
                  </span>
                </div>
              ))}
            </div>
          </Card>
        </Col>
      </Row>

      {/* SECTION 3 */}
      {renderSectionHeading(t('dashboard.section3Title'), t('dashboard.section3Action'), () =>
        navigate(ROUTE_PATHS.TEACHER.CLASSES)
      )}
      <Row gutter={[16, 16]} className="mb-4">
        <Col xs={24} lg={14}>
          <Card
            loading={loading}
            title={t('dashboard.chartClassScale')}
            className="velica-card h-100"
          >
            {classScaleData.length > 0 ? (
              <div style={{ height: 275 }} className="w-100">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={classScaleData} margin={{ top: 12, right: 16, left: -14, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                    <XAxis dataKey="code" tick={{ fontSize: 11, fill: '#475467', fontWeight: 600 }} />
                    <YAxis tick={{ fontSize: 11, fill: '#64748B' }} allowDecimals={false} />
                    <RechartsTooltip />
                    <Legend wrapperStyle={{ fontSize: 12, paddingTop: 4 }} />
                    <Bar dataKey="members" name={t('dashboard.legendMembers')} fill="#0B63CE" radius={[4, 4, 0, 0]} maxBarSize={26} />
                    <Bar dataKey="assessments" name={t('dashboard.legendAssessments')} fill="#10B981" radius={[4, 4, 0, 0]} maxBarSize={26} />
                    <Bar dataKey="submissions" name={t('dashboard.legendSubmissions')} fill="#F59E0B" radius={[4, 4, 0, 0]} maxBarSize={26} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <Empty description={t('dashboard.emptyClasses')} className="py-4" />
            )}
          </Card>
        </Col>

        <Col xs={24} lg={10}>
          <Card
            loading={loading}
            title={t('dashboard.chartAppealsGovernance', { count: governanceStats.totalAppeals })}
            className="velica-card h-100"
          >
            {governanceStats.appealPie.length > 0 ? (
              <div style={{ height: 180 }} className="w-100">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={governanceStats.appealPie}
                      cx="50%"
                      cy="50%"
                      innerRadius={44}
                      outerRadius={68}
                      paddingAngle={3}
                      dataKey="value"
                    >
                      {governanceStats.appealPie.map((entry, idx) => (
                        <Cell key={idx} fill={entry.color} />
                      ))}
                    </Pie>
                    <RechartsTooltip />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <Empty description={t('dashboard.emptyAppeals')} className="py-4" />
            )}

            <div className="d-flex justify-between text-xs pt-3 mt-2 border-top text-secondary-color">
              <span>{t('dashboard.metricTotalOverrides')}: <strong className="text-dark">{governanceStats.totalAudits}</strong></span>
              <span>{t('dashboard.metricManualOverrides')}: <strong>{governanceStats.manualAudits}</strong></span>
              <span>{t('dashboard.metricAppealOverrides')}: <strong>{governanceStats.appealAudits}</strong></span>
            </div>
          </Card>
        </Col>
      </Row>

      {/* SECTION 4 */}
      {renderSectionHeading(t('dashboard.section4Title'), t('dashboard.section4Action'), () =>
        navigate(ROUTE_PATHS.ADMIN.AUDIT_LOGS)
      )}
      <Row gutter={[16, 16]}>
        <Col xs={24} lg={9}>
          <Card
            loading={loading}
            title={t('dashboard.chartUserRoles', { percent: userRoleData.activePercent })}
            className="velica-card h-100"
          >
            <div style={{ height: 175 }} className="w-100">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={userRoleData.items.filter((i) => i.value > 0)}
                    cx="50%"
                    cy="50%"
                    innerRadius={44}
                    outerRadius={70}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {userRoleData.items.map((entry, idx) => (
                      <Cell key={idx} fill={entry.color} />
                    ))}
                  </Pie>
                  <RechartsTooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="d-flex flex-col gap-1.5 mt-2">
              {userRoleData.items.map((item, idx) => (
                <div key={idx} className="d-flex items-center justify-between text-xs">
                  <div className="d-flex items-center gap-2">
                    <span className="rounded-circle d-inline-block" style={{ width: 8, height: 8, backgroundColor: item.color }} />
                    <span className="text-secondary-color">{item.name}</span>
                  </div>
                  <span className="font-semibold text-dark">
                    {item.value} <span className="text-muted-color font-normal">({item.percentage}%)</span>
                  </span>
                </div>
              ))}
            </div>
          </Card>
        </Col>

        <Col xs={24} lg={15}>
          <Card
            loading={loading}
            title={t('dashboard.recentAuditTitle')}
            className="velica-card h-100"
          >
            <Table
              dataSource={auditLogs.slice(0, 5)}
              columns={auditColumns}
              rowKey="id"
              pagination={false}
              scroll={{ x: 'max-content' }}
              size="small"
              onRowView={() => navigate(`${ROUTE_PATHS.ADMIN.AUDIT_LOGS}?tab=system`)}
              rowContextMenu={() => [
                {
                  key: 'view',
                  label: t('common.viewDetails'),
                  onClick: () => navigate(`${ROUTE_PATHS.ADMIN.AUDIT_LOGS}?tab=system`),
                },
              ]}
            />
          </Card>
        </Col>
      </Row>
    </div>
  );
};
