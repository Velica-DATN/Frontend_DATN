import { useI18n } from "../../../i18n/I18n";
import { LoadingState } from '../../../components/velica/LoadingState';
import { RecordTable } from '../../../components/velica/RecordTable';
import type { Dayjs } from 'dayjs';
import React, { useState, useEffect, useMemo } from 'react';
import {
  Card,
  DatePicker,
  Empty,
  Row,
  Col,
  Typography,
  Button,
  Tag,
  Space,
  Alert,
  Progress,

} from 'antd';
import {
  Users,
  ShieldCheck,
  Activity,
  ArrowRight,
  Settings,
  FileText,
  BookOpen,
  HelpCircle,
  Award,
  CheckCircle2,
  Clock,
  Layers,
  GraduationCap,
  PieChart as PieIcon,
  BarChart3,
  AlertTriangle,
} from 'lucide-react';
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
import { downloadCsv } from '../../../components/velica/downloadCsv';
import { systemService, userService, classService, questionService, assessmentService, gradingService } from '../../../api/services';
import { StatCard } from '../../../components/velica/StatCard/StatCard';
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
import {
  QUESTION_DIFFICULTY,
  QUESTION_TYPE,
  GRADING_STATUS,
  APPEAL_STATUS,
} from '../../../constants/assessmentConstants';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';

const { Title, Text, Paragraph } = Typography;

export const AdminDashboard: React.FC = () => {
  const { t: translateUI, locale: uiLocale } = useI18n();
  const navigate = useNavigate();
  const [usersSource, setUsers] = useState<User[]>([]);
  const [classesSource, setClasses] = useState<ClassRoom[]>([]);
  const [syllabiSource, setSyllabi] = useState<Syllabus[]>([]);
  const [questionsSource, setQuestions] = useState<Question[]>([]);
  const [assessmentsSource, setAssessments] = useState<Assessment[]>([]);
  const [submissionsSource, setSubmissions] = useState<Submission[]>([]);
  const [appealsSource, setAppeals] = useState<GradeAppeal[]>([]);
  const [gradeAuditsSource, setGradeAudits] = useState<GradeAuditLog[]>([]);
  const [auditLogsSource, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [period, setPeriod] = useState<[Dayjs, Dayjs] | null>(null);
  const [loadedAt, setLoadedAt] = useState<Date>();
  const [loadError, setLoadError] = useState(false);
  const periodStart = period?.[0].startOf('day').valueOf();
  const periodEnd = period?.[1].endOf('day').valueOf();
  const inPeriod = (date: string) => {
    if (periodStart == null || periodEnd == null) return true;
    const time = Date.parse(date);
    return time >= periodStart && time <= periodEnd;
  };
  const users = useMemo(() => usersSource.filter((item) => inPeriod(item.createdAt)), [usersSource, periodStart, periodEnd]);
  const classes = useMemo(() => classesSource.filter((item) => inPeriod(item.createdAt)), [classesSource, periodStart, periodEnd]);
  const syllabi = useMemo(() => syllabiSource.filter((item) => inPeriod(item.createdAt)), [syllabiSource, periodStart, periodEnd]);
  const questions = useMemo(() => questionsSource.filter((item) => inPeriod(item.createdAt)), [questionsSource, periodStart, periodEnd]);
  const assessments = useMemo(() => assessmentsSource.filter((item) => inPeriod(item.createdAt)), [assessmentsSource, periodStart, periodEnd]);
  const submissions = useMemo(() => submissionsSource.filter((item) => inPeriod(item.submittedAt)), [submissionsSource, periodStart, periodEnd]);
  const appeals = useMemo(() => appealsSource.filter((item) => inPeriod(item.createdAt)), [appealsSource, periodStart, periodEnd]);
  const gradeAudits = useMemo(() => gradeAuditsSource.filter((item) => inPeriod(item.timestamp)), [gradeAuditsSource, periodStart, periodEnd]);
  const auditLogs = useMemo(() => auditLogsSource.filter((item) => inPeriod(item.timestamp)), [auditLogsSource, periodStart, periodEnd]);
  const hasData = [users, classes, syllabi, questions, assessments, submissions, appeals, gradeAudits, auditLogs]
    .some((items) => items.length > 0);
  const activeExams = assessments.filter((item) =>
    item.status === 'PUBLISHED' && item.startTime && item.endTime && loadedAt &&
    Date.parse(item.startTime) <= loadedAt.getTime() && Date.parse(item.endTime) > loadedAt.getTime()).length;

  const [isMaintenance, setIsMaintenance] = useState(false);

  const loadData = async () => {
    setLoading(true);
    setLoadError(false);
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
        maintenanceEnabled,
      ] = await Promise.all([
        userService.getAll(),
        classService.getAll(),
        classService.getSyllabi(),
        questionService.getAll(),
        assessmentService.getAll(),
        gradingService.getSubmissions(),
        gradingService.getAppeals(),
        gradingService.getGradeAuditLogs(),
        systemService.getAuditLogs(),
        systemService.isMaintenanceMode(),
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
      setIsMaintenance(maintenanceEnabled);
      setLoadedAt(new Date());
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // 1. Bloom Cognitive Difficulty Distribution (Real Question Bank Data)
  const bloomDifficultyData = useMemo(() => {
    const counts = {
      [QUESTION_DIFFICULTY.EASY]: 0,
      [QUESTION_DIFFICULTY.MEDIUM]: 0,
      [QUESTION_DIFFICULTY.HARD]: 0,
      [QUESTION_DIFFICULTY.VERY_HARD]: 0,
    };
    questions.forEach((q) => {
      if (counts[q.difficulty] !== undefined) {
        counts[q.difficulty]++;
      }
    });
    const total = questions.length || 1;
    return [
      {
        level: translateUI('Nhận biết'),
        code: 'EASY',
        count: counts[QUESTION_DIFFICULTY.EASY],
        percentage: Math.round((counts[QUESTION_DIFFICULTY.EASY] / total) * 100),
        color: '#10B981',
      },
      {
        level: translateUI('Thông hiểu'),
        code: 'MEDIUM',
        count: counts[QUESTION_DIFFICULTY.MEDIUM],
        percentage: Math.round((counts[QUESTION_DIFFICULTY.MEDIUM] / total) * 100),
        color: '#3B82F6',
      },
      {
        level: translateUI('Vận dụng'),
        code: 'HARD',
        count: counts[QUESTION_DIFFICULTY.HARD],
        percentage: Math.round((counts[QUESTION_DIFFICULTY.HARD] / total) * 100),
        color: '#F59E0B',
      },
      {
        level: translateUI('Vận dụng cao'),
        code: 'VERY_HARD',
        count: counts[QUESTION_DIFFICULTY.VERY_HARD],
        percentage: Math.round((counts[QUESTION_DIFFICULTY.VERY_HARD] / total) * 100),
        color: '#EF4444',
      },
    ];
  }, [questions, translateUI]);

  // 2. Question Types Breakdown (Real Question Bank Data)
  const questionTypeData = useMemo(() => {
    const typeCounts: Record<string, number> = {
      [QUESTION_TYPE.MCQ]: 0,
      [QUESTION_TYPE.MULTI_CHOICE]: 0,
      [QUESTION_TYPE.TRUE_FALSE]: 0,
      [QUESTION_TYPE.ESSAY]: 0,
      [QUESTION_TYPE.FILL_BLANK]: 0,
    };
    questions.forEach((q) => {
      if (typeCounts[q.type] !== undefined) {
        typeCounts[q.type]++;
      } else {
        typeCounts[q.type] = 1;
      }
    });
    const total = questions.length || 1;
    const colorMap: Record<string, string> = {
      [QUESTION_TYPE.MCQ]: '#4F46E5',
      [QUESTION_TYPE.MULTI_CHOICE]: '#06B6D4',
      [QUESTION_TYPE.TRUE_FALSE]: '#10B981',
      [QUESTION_TYPE.ESSAY]: '#F59E0B',
      [QUESTION_TYPE.FILL_BLANK]: '#8B5CF6',
    };
    const nameMap: Record<string, string> = {
      [QUESTION_TYPE.MCQ]: translateUI('Trắc nghiệm đơn'),
      [QUESTION_TYPE.MULTI_CHOICE]: translateUI('Nhiều đáp án'),
      [QUESTION_TYPE.TRUE_FALSE]: translateUI('Đúng / Sai'),
      [QUESTION_TYPE.ESSAY]: translateUI('Tự luận chuyên sâu'),
      [QUESTION_TYPE.FILL_BLANK]: translateUI('Điền khuyết'),
    };

    return Object.keys(typeCounts)
      .map((k) => ({
        typeKey: k,
        name: nameMap[k] || k,
        value: typeCounts[k] || 0,
        percentage: Math.round(((typeCounts[k] || 0) / total) * 100),
        color: colorMap[k] || '#64748B',
      }))
      .filter((item) => item.value > 0);
  }, [questions, translateUI]);

  // 3. Assessment Breakdown by Type & Publication Status
  const assessmentTypeData = useMemo(() => {
    const types: Record<string, { published: number; draft: number; closed: number; total: number }> = {
      QUIZ: { published: 0, draft: 0, closed: 0, total: 0 },
      MIDTERM: { published: 0, draft: 0, closed: 0, total: 0 },
      FINAL: { published: 0, draft: 0, closed: 0, total: 0 },
      ASSIGNMENT: { published: 0, draft: 0, closed: 0, total: 0 },
    };

    assessments.forEach((asm) => {
      const t = asm.type || 'QUIZ';
      if (!types[t]) types[t] = { published: 0, draft: 0, closed: 0, total: 0 };
      types[t].total++;
      if (asm.status === 'PUBLISHED') types[t].published++;
      else if (asm.status === 'DRAFT') types[t].draft++;
      else types[t].closed++;
    });

    const labelMap: Record<string, string> = {
      QUIZ: 'Mini Quiz thường kỳ',
      MIDTERM: 'Kiểm tra Giữa kỳ',
      FINAL: 'Thi Cuối kỳ',
      ASSIGNMENT: 'Bài tập lớn / Đồ án',
    };

    return Object.keys(types).map((key) => ({
      key,
      name: labelMap[key] || key,
      published: types[key].published,
      draft: types[key].draft,
      closed: types[key].closed,
      total: types[key].total,
    }));
  }, [assessments]);

  // 4. Submissions & Grading Progress
  const submissionStatus = useMemo(() => {
    const total = submissions.length;
    const graded = submissions.filter((s) => s.gradingStatus === GRADING_STATUS.GRADED).length;
    const pendingManual = submissions.filter(
      (s) => s.gradingStatus === GRADING_STATUS.PENDING_MANUAL
    ).length;
    const onTime = submissions.filter((s) => !s.isLate).length;
    const late = submissions.filter((s) => s.isLate).length;
    const violations = submissions.filter((s) => (s.violationCount || 0) > 0).length;

    return {
      total,
      graded,
      pendingManual,
      onTime,
      late,
      violations,
      gradedPercent: total > 0 ? Math.round((graded / total) * 100) : 0,
      onTimePercent: total > 0 ? Math.round((onTime / total) * 100) : 0,
    };
  }, [submissions]);

  // 5. User Role Breakdown
  const userRoleData = useMemo(() => {
    const students = users.filter((u) => u.role === ROLE.STUDENT).length;
    const teachers = users.filter((u) => u.role === ROLE.TEACHER).length;
    const admins = users.filter((u) => u.role === ROLE.ADMIN).length;
    const activeCount = users.filter((u) => u.isActive).length;
    const total = users.length || 1;

    return {
      total: users.length,
      activeCount,
      activePercent: Math.round((activeCount / total) * 100),
      items: [
        { name: 'Sinh viên', value: students, percentage: Math.round((students / total) * 100), color: '#4F46E5' },
        { name: 'Giảng viên', value: teachers, percentage: Math.round((teachers / total) * 100), color: '#06B6D4' },
        { name: 'Quản trị viên', value: admins, percentage: Math.round((admins / total) * 100), color: '#F59E0B' },
      ],
    };
  }, [users]);

  // 6. Grade Governance (Manual Overrides & Appeals)
  const governanceStats = useMemo(() => {
    const manualAudits = gradeAudits.filter((a) => (a.type || 'MANUAL') === 'MANUAL').length;
    const appealAudits = gradeAudits.filter((a) => a.type === 'APPEAL').length;
    const pendingAppeals = appeals.filter((a) => a.status === APPEAL_STATUS.PENDING).length;
    const approvedAppeals = appeals.filter((a) => a.status === APPEAL_STATUS.APPROVED).length;
    const rejectedAppeals = appeals.filter((a) => a.status === APPEAL_STATUS.REJECTED).length;

    return {
      totalAudits: gradeAudits.length,
      manualAudits,
      appealAudits,
      totalAppeals: appeals.length,
      pendingAppeals,
      approvedAppeals,
      rejectedAppeals,
    };
  }, [gradeAudits, appeals]);

  const auditColumns = [
    {
      title: 'Thời gian',
      dataIndex: 'timestamp',
      key: 'timestamp',
      width: 148,
      render: (ts: string) => (
        <span className="font-mono text-xs text-muted-color">
          {new Date(ts).toLocaleString(uiLocale, {
            day: '2-digit',
            month: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
          })}
        </span>
      ),
    },
    {
      title: 'Tài khoản & Vai trò',
      dataIndex: 'userName',
      key: 'userName',
      width: 180,
      render: (name: string, record: AuditLogItem) => (
        <div>
          <Text strong className="velica-cell-title text-xs">{name}</Text>
          <div>
            <Tag color="geekblue" className="velica-tag-pill text-2xs mt-0.5">{record.userRole}</Tag>
          </div>
        </div>
      ),
    },
    {
      title: 'Hành động',
      dataIndex: 'action',
      key: 'action',
      width: 140,
      render: (act: string) => {
        let color = 'blue';
        if (act.includes('OVERRIDE') || act.includes('GRADE')) color = 'purple';
        if (act.includes('POLICY') || act.includes('SECURITY')) color = 'orange';
        if (act.includes('PUBLISH')) color = 'green';
        return <Tag color={color} className="font-semibold text-2xs">{act}</Tag>;
      },
    },
    {
      title: 'Chi tiết nghiệp vụ',
      dataIndex: 'details',
      key: 'details',
      render: (d: string) => <span className="text-xs text-secondary-color">{d}</span>,
    },
  ];

  return (
    <div className="animate-fade-in">
      {/* 1. Page Header */}
      <div className="velica-page-header">
        <div>
          <h1 className="velica-page-title mb-0">{translateUI("Tổng quan hệ thống")}</h1>
        </div>

        <Space wrap>
          <Button loading={loading} onClick={() => void loadData()}>{translateUI("Tải lại")}</Button>
          <Button disabled={loading || loadError || !hasData} onClick={() => downloadCsv('thong-ke-van-hanh.csv', [
            ['Phạm vi', period ? period[0].format('DD/MM/YYYY') + ' – ' + period[1].format('DD/MM/YYYY') : 'Toàn bộ'],
            ['Cập nhật', loadedAt?.toLocaleString(uiLocale) ?? ''],
            ['Chỉ số', 'Số lượng'],
            ['Tài khoản', users.length], ['Lớp học', classes.length],
            ['Đề thi', assessments.length], ['Bài nộp', submissions.length],
            ['Câu hỏi', questions.length], ['Phúc khảo', appeals.length],
          ])}>{translateUI("Xuất thống kê")}</Button>
        </Space>
      </div>

      <Space wrap className="mb-3">
        <DatePicker.RangePicker aria-label={translateUI("Khoảng thời gian thống kê")} format="DD/MM/YYYY"
          placeholder={[translateUI('Từ ngày'), translateUI('Đến ngày')]} value={period}
          onChange={(dates) => setPeriod(dates?.[0] && dates[1] ? [dates[0], dates[1]] : null)} />
        {loadedAt && <Text type="secondary">{translateUI("Cập nhật") + " "}{loadedAt.toLocaleString(uiLocale)}</Text>}
      </Space>
      {loadError && <Alert type="error" className="mb-3" message={translateUI("Không thể tải thống kê vận hành.")}
        description={loadedAt ? translateUI("Đang hiển thị bản dữ liệu tải thành công gần nhất.") : undefined} />}
      {!loading && !loadError && !hasData && <Empty description={translateUI("Không có dữ liệu trong khoảng đã chọn.")} />}

      {isMaintenance && (
        <Alert
          message={translateUI("Hệ thống đang bật Chế độ Bảo trì (Maintenance Mode)")}
          description={translateUI("Người dùng không thuộc nhóm Quản trị viên sẽ thấy thông báo tạm dừng dịch vụ.")}
          type="error"
          className="mb-4 rounded-3"
        />
      )}

      {loading && !loadedAt && <LoadingState label={translateUI("Đang tải thống kê vận hành")} />}
      {loadedAt && hasData && <>
      {/* 2. Core Operational Metrics (Real System Data) */}
      <Row gutter={[12, 12]} className="mb-4">
        <Col xs={24} sm={12} lg={6}>
          <StatCard
            title={translateUI("Tài khoản Người dùng")}
            value={userRoleData.total}
            subtext={`${userRoleData.items.find((i) => i.name === 'Sinh viên')?.value || 0} SV • ${userRoleData.items.find((i) => i.name === 'Giảng viên')?.value || 0} GV • ${userRoleData.items.find((i) => i.name === 'Quản trị viên')?.value || 0} Admin`}
            onClick={() => navigate(ROUTE_PATHS.ADMIN.USERS)}
          />
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <StatCard
            title={translateUI("Lớp học phần & Đề cương")}
            value={`${classes.length} Lớp`}
            subtext={`${syllabi.length} Đề cương môn học đã ban hành`}
          />
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <StatCard
            title={translateUI("Ngân hàng Câu hỏi")}
            value={`${questions.length} Câu`}
            subtext={`${bloomDifficultyData.length} Mức độ nhận thức chuẩn Bloom`}
          />
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <StatCard
            title={translateUI("Đề thi & Kiểm tra")}
            value={`${assessments.length} Đề`}
            subtext={`${assessments.filter((a) => a.status === 'PUBLISHED').length} Đã công bố • ${assessments.filter((a) => a.status === 'DRAFT').length} Bản nháp`}
          />
        </Col>
      </Row>

      {/* 3. Charts Row 1: Bloom Cognitive Levels & Question Types */}
      <Row gutter={[16, 16]} className="mb-4">
        {/* Chart 1: Bloom Cognitive Levels */}
        <Col xs={24} lg={14}>
          <Card
            title={
              <div className="d-flex items-center justify-between flex-wrap gap-2">
                <div className="d-flex items-center gap-2">
                  <Layers size={18} className="text-brand-color" />
                  <div>
                    <span className="font-bold text-sm text-primary-color">
                      {translateUI("Cơ Cấu Ngân Hàng Câu Hỏi Theo Thang Đo Bloom")}
                    </span>
                    <div className="text-2xs text-muted-color font-normal">
                      {translateUI("Thống kê độ khó câu hỏi phục vụ tự động hóa sinh đề thi")}
                    </div>
                  </div>
                </div>
                <Tag color="purple" className="m-0 font-semibold text-2xs">
                  {questions.length}{" " + translateUI("Câu hỏi")}</Tag>
              </div>
            }
            className="velica-card h-100"
          >
            <div style={{ height: 260 }} className="w-100 pt-2">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={bloomDifficultyData} margin={{ top: 15, right: 20, left: -10, bottom: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                  <XAxis dataKey="code" tick={{ fontSize: 13, fill: '#475467', fontWeight: 600 }} />
                  <YAxis tick={{ fontSize: 13, fill: '#64748B' }} allowDecimals={false} />
                  <RechartsTooltip
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        const data = payload[0].payload;
                        return (
                          <div className="velica-chart-tooltip bg-white p-2.5 border rounded shadow-sm text-xs">
                            <div className="font-bold text-dark">{data.level}</div>
                            <div className="text-muted-color mt-1">
                              {translateUI("Số lượng:")} <strong>{data.count}{" " + translateUI("câu")}</strong>
                            </div>
                            <div className="text-brand-color">
                              {translateUI("Tỷ trọng:")} <strong>{data.percentage}%</strong> {translateUI("ngân hàng")}
                            </div>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Bar dataKey="count" name="Số lượng câu hỏi" radius={[4, 4, 0, 0]}>
                    {bloomDifficultyData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="velica-chart-meta-row mt-2 pt-2 border-top d-flex justify-between flex-wrap text-2xs text-secondary-color">
              <span>{translateUI("Nhận biết (Easy):")} <strong>{bloomDifficultyData[0]?.count || 0}{" " + translateUI("câu")}</strong></span>
              <span>{translateUI("Thông hiểu (Medium):")} <strong>{bloomDifficultyData[1]?.count || 0}{" " + translateUI("câu")}</strong></span>
              <span>{translateUI("Vận dụng (Hard):")} <strong>{bloomDifficultyData[2]?.count || 0}{" " + translateUI("câu")}</strong></span>
              <span>{translateUI("Vận dụng cao (Very Hard):")} <strong>{bloomDifficultyData[3]?.count || 0}{" " + translateUI("câu")}</strong></span>
            </div>
          </Card>
        </Col>

        {/* Chart 2: Question Types (Pie Chart) */}
        <Col xs={24} lg={10}>
          <Card
            title={
              <div className="d-flex items-center justify-between">
                <div className="d-flex items-center gap-2">
                  <PieIcon size={18} className="text-cyan" />
                  <div>
                    <span className="font-bold text-sm text-primary-color">
                      {translateUI("Phân Bổ Theo Dạng Câu Hỏi")}
                    </span>
                    <div className="text-2xs text-muted-color font-normal">
                      {translateUI("Tỷ lệ các hình thức trắc nghiệm và tự luận")}
                    </div>
                  </div>
                </div>
              </div>
            }
            className="velica-card h-100"
          >
            <div style={{ height: 200 }} className="w-100 d-flex items-center justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={questionTypeData}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={80}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {questionTypeData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <RechartsTooltip
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        const data = payload[0].payload;
                        return (
                          <div className="velica-chart-tooltip bg-white p-2 border rounded shadow-sm text-xs">
                            <div className="font-bold" style={{ color: data.color }}>{data.name}</div>
                            <div>{translateUI("Số lượng:")} <strong>{data.value}{" " + translateUI("câu")}</strong></div>
                            <div>{translateUI("Tỷ trọng:")} <strong>{data.percentage}%</strong></div>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>

            {/* Custom Legend */}
            <div className="d-flex flex-col gap-1 mt-1">
              {questionTypeData.map((item, idx) => (
                <div key={idx} className="d-flex items-center justify-between text-xs py-0.5 border-bottom-subtle">
                  <div className="d-flex items-center gap-2">
                    <span className="rounded-circle d-inline-block" style={{ width: 8, height: 8, backgroundColor: item.color }} />
                    <span className="text-secondary-color">{item.name}</span>
                  </div>
                  <div>
                    <strong className="text-dark me-2">{item.value}</strong>
                    <span className="text-muted-color text-2xs">({item.percentage}%)</span>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </Col>
      </Row>

      {/* 4. Charts Row 2: Assessment Types & Submissions / Grading Progress */}
      <Row gutter={[16, 16]} className="mb-4">
        {/* Chart 3: Assessment Breakdown by Type */}
        <Col xs={24} lg={14}>
          <Card
            title={
              <div className="d-flex items-center justify-between flex-wrap gap-2">
                <div className="d-flex items-center gap-2">
                  <BarChart3 size={18} className="text-brand-color" />
                  <div>
                    <span className="font-bold text-sm text-primary-color">
                      {translateUI("Cơ Cấu Đề Thi Theo Hình Thức & Trạng Thái")}
                    </span>
                    <div className="text-2xs text-muted-color font-normal">
                      {translateUI("Phân bổ bài thi định kỳ, giữa kỳ, cuối kỳ và bài tập lớn")}
                    </div>
                  </div>
                </div>
                <Tag color="blue" className="m-0 font-semibold text-2xs">
                  {assessments.length}{" " + translateUI("Bài thi")}</Tag>
              </div>
            }
            className="velica-card h-100"
          >
            <div style={{ height: 260 }} className="w-100 pt-2">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={assessmentTypeData} margin={{ top: 15, right: 15, left: -20, bottom: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 13, fill: '#475467' }} />
                  <YAxis tick={{ fontSize: 13, fill: '#64748B' }} allowDecimals={false} />
                  <RechartsTooltip
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        const data = payload[0].payload;
                        return (
                          <div className="velica-chart-tooltip bg-white p-2.5 border rounded shadow-sm text-xs">
                            <div className="font-bold text-dark">{data.name}</div>
                            <div className="text-muted-color mb-1">{translateUI("Tổng cộng:")} {data.total} {translateUI("bài")}</div>
                            <div className="text-success">{translateUI("● Đã công bố:")} <strong>{data.published}</strong></div>
                            <div className="text-secondary-color">{translateUI("● Bản nháp:")} <strong>{data.draft}</strong></div>
                            <div className="text-muted-color">{translateUI("● Đã đóng:")} <strong>{data.closed}</strong></div>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 13, paddingTop: 4 }} />
                  <Bar dataKey="published" name="Đã công bố" fill="#10B981" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="draft" name="Bản nháp" fill="#64748B" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="closed" name="Đã đóng" fill="#94A3B8" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="velica-chart-meta-row mt-2 pt-2 border-top d-flex justify-between flex-wrap text-2xs text-secondary-color">
              <span>{translateUI("Đang mở thi:")} <strong className="text-success">{activeExams} {translateUI("bài")}</strong></span>
              <span>{translateUI("Đang soạn thảo:")} <strong>{assessments.filter((a) => a.status === 'DRAFT').length} {translateUI("bài")}</strong></span>
              <span>{translateUI("Hình thức phổ biến nhất:")} <strong className="text-brand-color">{translateUI("Kiểm tra giữa kỳ & Quizzes")}</strong></span>
            </div>
          </Card>
        </Col>

        {/* Chart 4: Submissions & Grading Progress */}
        <Col xs={24} lg={10}>
          <Card
            title={
              <div className="d-flex items-center justify-between">
                <div className="d-flex items-center gap-2">
                  <CheckCircle2 size={18} className="text-success" />
                  <div>
                    <span className="font-bold text-sm text-primary-color">
                      {translateUI("Tiến Độ Chấm Điểm & Nộp Bài")}
                    </span>
                    <div className="text-2xs text-muted-color font-normal">
                      {translateUI("Tỷ lệ hoàn tất chấm bài và tuân thủ thời hạn")}
                    </div>
                  </div>
                </div>
                <Tag color="cyan" className="m-0 font-semibold text-2xs">
                  {submissionStatus.total}{" " + translateUI("Bài nộp")}</Tag>
              </div>
            }
            className="velica-card h-100"
          >
            <div className="d-flex flex-col gap-3 py-2">
              <div>
                <div className="d-flex justify-between text-xs mb-1">
                  <span className="text-secondary-color">{translateUI("Tỷ lệ bài thi đã chấm hoàn tất:")}</span>
                  <strong className="text-success">{submissionStatus.gradedPercent}% ({submissionStatus.graded}/{submissionStatus.total})</strong>
                </div>
                <Progress percent={submissionStatus.gradedPercent} strokeColor="#10B981" size="small" />
              </div>

              <div>
                <div className="d-flex justify-between text-xs mb-1">
                  <span className="text-secondary-color">{translateUI("Tỷ lệ nộp bài đúng thời hạn:")}</span>
                  <strong className="text-brand-color">{submissionStatus.onTimePercent}% ({submissionStatus.onTime}/{submissionStatus.total})</strong>
                </div>
                <Progress percent={submissionStatus.onTimePercent} strokeColor="#4F46E5" size="small" />
              </div>

              <div className="p-2.5 bg-light rounded-2 border d-flex flex-col gap-1.5 text-xs mt-1">
                <div className="d-flex justify-between">
                  <span className="text-secondary-color">{translateUI("• Bài thi tự luận chờ chấm:")}</span>
                  <strong className={submissionStatus.pendingManual > 0 ? 'text-warning' : 'text-dark'}>
                    {submissionStatus.pendingManual} {translateUI("bài")}
                  </strong>
                </div>
                <div className="d-flex justify-between">
                  <span className="text-secondary-color">{translateUI("• Số bài nộp muộn (sau hạn nộp):")}</span>
                  <strong className={submissionStatus.late > 0 ? 'text-danger' : 'text-dark'}>
                    {submissionStatus.late} {translateUI("bài")}
                  </strong>
                </div>
                <div className="d-flex justify-between">
                  <span className="text-secondary-color">{translateUI("• Bài thi có ghi nhận cảnh báo vi phạm:")}</span>
                  <strong className={submissionStatus.violations > 0 ? 'text-warning' : 'text-dark'}>
                    {submissionStatus.violations} {translateUI("bài")}
                  </strong>
                </div>
              </div>
            </div>
          </Card>
        </Col>
      </Row>

      {/* 5. Governance Row: Grade Modifications, Appeals & User Accounts */}
      <Row gutter={[16, 16]} className="mb-4">
        {/* Card 1: Grade Modifications & Appeals (Unified Domain Logic) */}
        <Col xs={24} md={12}>
          <Card
            title={
              <div className="d-flex items-center justify-between">
                <div className="d-flex items-center gap-2">
                  <ShieldCheck size={18} className="text-purple" />
                  <span className="font-bold text-sm text-primary-color">
                    {translateUI("Giám Sát Sửa Điểm & Phúc Khảo Bài Thi")}
                  </span>
                </div>
                <Tag color="purple" className="m-0 text-2xs">Audit Trail</Tag>
              </div>
            }
            className="velica-card h-100"
          >
            <div className="d-flex flex-col gap-3">
              <div className="p-3 bg-light rounded-2 border">
                <div className="d-flex justify-between items-center text-xs mb-1">
                  <span className="text-secondary-color">{translateUI("Tổng số lần điều chỉnh điểm số:")}</span>
                  <strong className="text-dark fs-15">{governanceStats.totalAudits} {translateUI("lượt")}</strong>
                </div>
                <div className="d-flex justify-between text-2xs text-muted-color">
                  <span>{translateUI("Sửa trực tiếp (`MANUAL`):")} <strong>{governanceStats.manualAudits}</strong></span>
                  <span>{translateUI("Chấm lại phúc khảo (`APPEAL`):")} <strong>{governanceStats.appealAudits}</strong></span>
                </div>
              </div>

              <div className="d-flex flex-col gap-2 text-xs">
                <div className="d-flex justify-between">
                  <span className="text-secondary-color">{translateUI("• Tổng số đơn đề nghị phúc khảo:")}</span>
                  <strong className="text-dark">{governanceStats.totalAppeals} {translateUI("đơn")}</strong>
                </div>
                <div className="d-flex justify-between">
                  <span className="text-secondary-color">{translateUI("• Đơn đã chấp thuận và sửa điểm mới:")}</span>
                  <strong className="text-success">{governanceStats.approvedAppeals} {translateUI("đơn")}</strong>
                </div>
                <div className="d-flex justify-between">
                  <span className="text-secondary-color">{translateUI("• Đơn giữ nguyên điểm ban đầu:")}</span>
                  <strong className="text-secondary-color">{governanceStats.rejectedAppeals} {translateUI("đơn")}</strong>
                </div>
                <div className="d-flex justify-between">
                  <span className="text-secondary-color">{translateUI("• Đơn đang chờ giảng viên thẩm định:")}</span>
                  <strong className="text-warning">{governanceStats.pendingAppeals} {translateUI("đơn")}</strong>
                </div>
              </div>

              <div className="mt-1 pt-2 border-top d-flex items-center justify-between">
                <span className="text-2xs text-muted-color">
                  {translateUI("Mọi lần sửa điểm và phúc khảo đều được lưu vết minh bạch.")}
                </span>
                <Button
                  size="small"
                  type="link"
                  className="p-0 text-brand-color text-xs"
                  onClick={() => navigate(`${ROUTE_PATHS.ADMIN.AUDIT_LOGS}?type=APPEAL`)}
                >
                  {translateUI("Xem thanh tra phúc khảo")} <ArrowRight size={12} className="inline ms-0.5" />
                </Button>
              </div>
            </div>
          </Card>
        </Col>

        {/* Card 2: User Accounts & Roles Structure */}
        <Col xs={24} md={12}>
          <Card
            title={
              <div className="d-flex items-center justify-between">
                <div className="d-flex items-center gap-2">
                  <Users size={18} className="text-brand-color" />
                  <span className="font-bold text-sm text-primary-color">
                    {translateUI("Cơ Cấu Tài Khoản & Vai Trò")}
                  </span>
                </div>
                <Tag color="cyan" className="m-0 text-2xs">
                  {userRoleData.activePercent}{translateUI("% Hoạt động")}
                </Tag>
              </div>
            }
            className="velica-card h-100"
          >
            <div className="d-flex flex-col gap-3">
              <div className="p-3 bg-light rounded-2 border">
                <div className="d-flex justify-between items-center text-xs mb-1">
                  <span className="text-secondary-color">{translateUI("Tài khoản đang kích hoạt:")}</span>
                  <strong className="text-success fs-15">{userRoleData.activeCount} / {userRoleData.total} {translateUI("tài khoản")}</strong>
                </div>
                <Progress percent={userRoleData.activePercent} strokeColor="#06B6D4" size="small" showInfo={false} />
              </div>

              <div className="d-flex flex-col gap-2 text-xs">
                {userRoleData.items.map((item, idx) => (
                  <div key={idx} className="d-flex justify-between items-center">
                    <div className="d-flex items-center gap-2">
                      <span className="rounded-circle d-inline-block" style={{ width: 8, height: 8, backgroundColor: item.color }} />
                      <span className="text-secondary-color">{item.name}:</span>
                    </div>
                    <div>
                      <strong className="text-dark me-2">{item.value}</strong>
                      <span className="text-muted-color text-2xs">({item.percentage}%)</span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-1 pt-2 border-top d-flex items-center justify-between">
                <span className="text-2xs text-muted-color">
                  {translateUI("Phân quyền vai trò nghiêm ngặt theo chuẩn bảo mật.")}
                </span>
                <Button
                  size="small"
                  type="link"
                  className="p-0 text-brand-color text-xs"
                  onClick={() => navigate(ROUTE_PATHS.ADMIN.USERS)}
                >
                  {translateUI("Quản lý tài khoản")} <ArrowRight size={12} className="inline ms-0.5" />
                </Button>
              </div>
            </div>
          </Card>
        </Col>
      </Row>

      {/* 6. Operational Quick Actions */}
      <Row gutter={[12, 12]} className="mb-4">
        <Col xs={24} md={8}>
          <div
            onClick={() => navigate(ROUTE_PATHS.ADMIN.USERS)}
            className="velica-quick-action-card cursor-pointer"
          >
            <div className="velica-quick-action-icon text-brand-color">
              <Users size={18} />
            </div>
            <div className="flex-1">
              <span className="velica-cell-title">{translateUI("Quản lý người dùng")}</span>
              <span className="velica-cell-desc">{translateUI("Cấp tài khoản, quản lý trạng thái truy cập")}</span>
            </div>
            <ArrowRight size={14} className="text-muted-color" />
          </div>
        </Col>

        <Col xs={24} md={8}>
          <div
            onClick={() => navigate(ROUTE_PATHS.ADMIN.AUDIT_LOGS)}
            className="velica-quick-action-card cursor-pointer"
          >
            <div className="velica-quick-action-icon text-info">
              <FileText size={18} />
            </div>
            <div className="flex-1">
              <span className="velica-cell-title">{translateUI("Nhật ký Hệ thống (Audit Trail)")}</span>
              <span className="velica-cell-desc">{translateUI("Theo dõi kiểm toán an toàn dữ liệu khảo thí")}</span>
            </div>
            <ArrowRight size={14} className="text-muted-color" />
          </div>
        </Col>

      </Row>

      {/* 7. Recent System Audit Trail Preview Table */}
      <Card
        title={
          <div className="d-flex items-center justify-between">
            <span className="font-semibold text-primary-color">
              {translateUI("Nhật Ký Vận Hành Gần Nhất (System Audit Trail)")}
            </span>
            <Button
              type="link"
              onClick={() => navigate(ROUTE_PATHS.ADMIN.AUDIT_LOGS)}
              className="p-0 font-medium text-brand-color"
            >
              {translateUI("Xem tất cả nhật ký")} <ArrowRight size={13} className="ml-1 inline" />
            </Button>
          </div>
        }
        className="velica-card"
      >
        <RecordTable embedded
          dataSource={auditLogs.slice(0, 5)}
          primaryColumn="Tài khoản & Vai trò" columns={auditColumns}
          rowKey="id"
          pagination={false}
          scroll={{ x: 720 }}
          size="middle"
        />
      </Card>
      </>}
    </div>
  );
};
