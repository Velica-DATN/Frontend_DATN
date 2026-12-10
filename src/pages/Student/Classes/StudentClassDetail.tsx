import { useI18n } from "../../../i18n/I18n";
import { LoadingState } from '../../../components/velica/LoadingState';
import { AssessmentScheduleCell } from '../../../components/velica/AssessmentScheduleCell';
import { DetailHeading } from '../../../components/velica/DetailHeading';
import { RecordTable } from '../../../components/velica/RecordTable';
import React, { useState, useEffect } from 'react';
import {
  Alert,
  Card,
  Row,
  Col,
  Typography,
  Button,
  Tag,
  Tabs,
  Progress,
  List,
  Drawer,
  Form,
  Input,
  Select,
  message,
  Avatar,
  Tooltip,
} from 'antd';
import {
  BookOpen,
  Calendar,
  FileCheck2,
  GraduationCap,
  Layers,
  Award,
  Clock,
  CheckCircle2,
  AlertCircle,
  FileText,
  User,
  Users,
  Search,
  Mail,
  MessageSquarePlus,
  Send,
  History,
  ShieldCheck,
  ArrowRight,
} from 'lucide-react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { assessmentService, classService, gradingService } from '../../../api/services';
import { CLO_MASTERY_THRESHOLD } from '../../../domain/classAnalytics';
import {
  ClassRoom,
  ClassMember,
  Syllabus,
  Assessment,
  Submission,
  GradeAuditLog,
} from '../../../interfaces/velica.interfaces';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';
import { StatusBadge } from '../../../components/velica/StatusBadge/StatusBadge';
import { SyllabusView } from '../../../components/velica/SyllabusView/SyllabusView';
import { GradeAppealModal } from '../../../components/velica/GradeAppealModal/GradeAppealModal';

const { Title, Text, Paragraph } = Typography;
const { TextArea } = Input;

export const StudentClassDetail: React.FC = () => {
  const { t: translateUI, locale: uiLocale } = useI18n();
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();

  const [currentClass, setCurrentClass] = useState<ClassRoom | null>(null);
  const [syllabus, setSyllabus] = useState<Syllabus | null>(null);
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [members, setMembers] = useState<ClassMember[]>([]);
  const [memberSearch, setMemberSearch] = useState('');
  const [gradeAudits, setGradeAudits] = useState<GradeAuditLog[]>([]);
  const [isAuditModalOpen, setIsAuditModalOpen] = useState(false);
  const [memberRoleFilter, setMemberRoleFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);

  // Submission review & Appeal modal states
  const [reviewDrawerOpen, setReviewDrawerOpen] = useState(false);
  const [selectedSub, setSelectedSub] = useState<Submission | null>(null);
  const [appealModalOpen, setAppealModalOpen] = useState(false);
  const [appealForm] = Form.useForm();
  const [isSubmittingAppeal, setIsSubmittingAppeal] = useState(false);

  // Active tab control
  const requestedTab = searchParams.get('tab');
  const activeTab = requestedTab && ['assessments', 'syllabus', 'gradebook', 'members'].includes(requestedTab)
    ? requestedTab : 'assessments';
  const [loadErrors, setLoadErrors] = useState<string[]>([]);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [book, setBook] = useState<Awaited<ReturnType<typeof classService.getMyGradebook>>>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadErrors([]);
    const loadClassData = async () => {
      const classroom = id ? await classService.getById(id) : null;
      if (!active) return;
      setCurrentClass(classroom);
      setSyllabus(null);
      setAssessments([]);
      setSubmissions([]);
      setMembers([]);
      setBook(null);
      setGradeAudits([]);
      if (!classroom) return;

      const results = await Promise.allSettled([
        classroom.syllabusId ? classService.getSyllabusById(classroom.syllabusId) : Promise.resolve(null),
        assessmentService.getForStudent(), gradingService.getMySubmissions(),
        classService.getMembers(classroom.id, false), classService.getMyGradebook(classroom.id),
      ] as const);
      if (!active) return;
      const [curriculum, exams, papers, roster, gradebook] = results;
      const scopedExams = exams.status === 'fulfilled' ? exams.value.filter((entry) => entry.classId === classroom.id) : [];
      const examIds = new Set(scopedExams.map((entry) => entry.id));
      if (curriculum.status === 'fulfilled') setSyllabus(curriculum.value);
      setAssessments(scopedExams);
      if (papers.status === 'fulfilled') setSubmissions(papers.value.filter((entry) => examIds.has(entry.assessmentId)));
      if (roster.status === 'fulfilled') setMembers(roster.value);
      if (gradebook.status === 'fulfilled') setBook(gradebook.value);
      const sections = ['đề cương', 'bài đánh giá', 'bài nộp', 'thành viên', 'sổ điểm'];
      setLoadErrors(sections.filter((_, index) => results[index].status === 'rejected'));
    };
    void loadClassData().catch(() => {
      if (active) setLoadErrors(['thông tin lớp']);
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [id, loadAttempt]);

  const handleOpenReview = (submission: Submission) => {
    navigate(`/student/assessments/${submission.assessmentId}/review`);
  };

  const handleOpenAppeal = () => {
    setAppealModalOpen(true);
  };

  // Assessment table columns
  const assessmentColumns = [
    {
      title: 'Bài đánh giá',
      dataIndex: 'title',
      key: 'title',
      ellipsis: true,
      render: (title: string, record: Assessment) => (
        <div style={{ maxWidth: 250 }}>
          <Tooltip title={title} placement="topLeft">
            <span className="velica-cell-title">{title}</span>
          </Tooltip>
          <span className="velica-cell-desc-single text-xs">
            {translateUI("Trọng số:")} <strong>{record.weight}%</strong> • {record.totalQuestions} {translateUI("câu hỏi")}
          </span>
        </div>
      ),
    },
    {
      title: 'Hình thức',
      dataIndex: 'type',
      key: 'type',
      width: 110,
      render: (type: string) => {
        if (type === 'HOMEWORK') return <span>{translateUI("Bài tập về nhà")}</span>;
        if (type === 'QUIZ') return <span>{translateUI("Trắc nghiệm")}</span>;
        if (type === 'MIDTERM') return <span>{translateUI("Giữa kỳ")}</span>;
        if (type === 'FINAL') return <span>{translateUI("Cuối kỳ")}</span>;
        if (type === 'ASSIGNMENT') return <span>{translateUI("Bài tập lớn")}</span>;
        return <span>{type}</span>;
      },
    },
    {
      title: 'Lịch',
      key: 'schedule',
      width: 174,
      render: (_: unknown, record: Assessment) => <AssessmentScheduleCell {...record} showDuration />,
    },
    {
      title: 'Điểm số & Tình trạng',
      key: 'scoreStatus',
      width: 146,
      render: (_: unknown, record: Assessment) => {
        const sub = submissions.find((s) => s.assessmentId === record.id);
        if (sub) {
          return (
            <div>
              <div className={sub.score !== null ? 'velica-score-high' : 'text-warning-color font-semibold'}>
                {sub.score !== null ? `${sub.score} / ${sub.maxScore} đ` : translateUI("Chưa công bố")}
              </div>
              <StatusBadge status={sub.gradingStatus} size="sm" />
            </div>
          );
        }
        return <StatusBadge status={record.status} size="sm" />;
      },
    },
    {
      title: 'Thao tác',
      key: 'action',
      width: 126,
      fixed: 'right' as const,
      align: 'right' as const,
      render: (_: unknown, record: Assessment) => {
        const sub = submissions.find((s) => s.assessmentId === record.id);

        if (sub) {
          return (
            <Button
              size="small"
              onClick={() => handleOpenReview(sub)}
              className="velica-btn-action"
            >{translateUI("Xem bài làm")}</Button>
          );
        }

        if (record.status === 'PUBLISHED') {
          return (
            <Button
              type="primary"
              size="small"
              onClick={() =>
                navigate(ROUTE_PATHS.STUDENT.ASSESSMENT_INSTRUCTIONS.replace(':id', record.id))
              }
              className="velica-btn-primary"
            >
              {translateUI("Vào thi ngay")}
            </Button>
          );
        }

        return <span className="text-xs text-muted-color">{translateUI("Chưa mở")}</span>;
      },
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
      title: 'Họ và tên thành viên',
      dataIndex: 'fullName',
      key: 'fullName',
      ellipsis: true,
      render: (name: string, record: ClassMember) => (
        <div className="d-flex items-center gap-2" style={{ maxWidth: 280 }}>
          <Avatar style={{ backgroundColor: '#0284C7' }}>
            {name.charAt(name.lastIndexOf(' ') + 1) || name.charAt(0)}
          </Avatar>
          <div className="overflow-hidden">
            <Tooltip title={name} placement="topLeft">
              <span className="font-semibold text-primary-color velica-table-cell-ellipsis">{name}</span>
            </Tooltip>
            <span className="text-xs text-muted-color velica-table-cell-ellipsis">{record.email}</span>
          </div>
        </div>
      ),
    },
    {
      title: 'Vai trò trong lớp',
      dataIndex: 'role',
      key: 'role',
      width: 124,
      render: () => (
        <Tag color="default" className="font-semibold">{translateUI("Sinh viên")}</Tag>
      ),
    },
    {
      title: 'Ngày tham gia',
      dataIndex: 'joinedAt',
      key: 'joinedAt',
      width: 118,
      render: (date: string) => <span className="text-xs text-muted-color">{date || '2026-08-20'}</span>,
    },
  ];

  return (
    <div className="animate-fade-in">
      {/* 1. Back button row */}
      <DetailHeading title={currentClass?.name ?? translateUI("Chi tiết lớp")}
        parent={{ to: ROUTE_PATHS.STUDENT.CLASSES, label: 'Lớp học' }}
        metadata={currentClass && <><Tag>{currentClass.code}</Tag><Text type="secondary">{currentClass.teacherName}</Text></>} />
      {loadErrors.length > 0 && <Alert type="error" className="mb-3"
        message={translateUI('Không thể tải {section}', { section: loadErrors.map((item) => translateUI(item)).join(', ') })}
        action={<Button size="small" onClick={() => setLoadAttempt((value) => value + 1)}>{translateUI("Thử lại")}</Button>} />}
      {!currentClass && !loading && !loadErrors.length && <Typography.Paragraph>{translateUI("Không tìm thấy lớp trong danh sách của bạn.")}</Typography.Paragraph>}

      {/* 3. Class Tabs */}
      {loading ? <LoadingState label={translateUI("Đang tải dữ liệu lớp học")} /> : currentClass && <Tabs
        activeKey={activeTab}
        onChange={(tab) => setSearchParams((current) => {
          const next = new URLSearchParams(current);
          next.set('tab', tab);
          return next;
        })}
        className="velica-tabs-nav"
        items={[
          {
            key: 'assessments',
            label: (
              <span className="d-flex items-center gap-2">
                <FileCheck2 size={16} />
                <span>{translateUI("Bài đánh giá")}</span>
              </span>
            ),
            children: (
              <RecordTable dataSource={assessments} columns={assessmentColumns}
                loading={loading} scroll={{ x: 790 }} />
            ),
          },
          {
            key: 'syllabus',
            label: (
              <span className="d-flex items-center gap-2">
                <BookOpen size={16} />
                <span>{translateUI("Đề cương")}</span>
              </span>
            ),
            children: <SyllabusView syllabus={syllabus} embedded />,
          },
          {
            key: 'gradebook',
            label: (
              <span className="d-flex items-center gap-2">
                <Award size={16} />
                <span>{translateUI("Bảng điểm môn học")}</span>
              </span>
            ),
            children: (
              <Card title={book?.total != null ? translateUI("Điểm tổng kết: {score} / {maximum}", { score: book.total.toFixed(2), maximum: book.scale }) : translateUI('Điểm tổng kết chưa công bố')}>
                <RecordTable embedded rowKey="no" scroll={{ x: 365 }} dataSource={book?.marks ?? []} pagination={false}
                  locale={{ emptyText: 'Chưa có cột điểm công khai.' }}
                  columns={[
                    { title: 'Hạng mục', dataIndex: 'category' },
                    { title: 'Trọng số', width: 88, align: 'right', className: 'velica-table-number', dataIndex: 'weight', render: (value: number) => `${value}%` },
                    { title: 'Điểm', width: 122, align: 'right', className: 'velica-table-number', dataIndex: 'score', render: (value: number | null) => value?.toFixed(2) ?? 'Chưa có điểm' },
                  ]} />
                <Typography.Title level={5} className="mt-4">{translateUI("Tiến độ chuẩn đầu ra")}</Typography.Title>
                <List dataSource={book?.clo ?? []} locale={{ emptyText: 'Chưa có chuẩn đầu ra để theo dõi.' }}
                  renderItem={(clo) => <List.Item>
                    <List.Item.Meta title={clo.code} description={clo.count ? translateUI("{count} lượt câu có điểm chính thức", { count: clo.count }) : undefined} />
                    <Tag color={clo.attainment === null ? 'default' : clo.attainment >= CLO_MASTERY_THRESHOLD ? 'success' : 'warning'}>
                      {clo.attainment === null ? translateUI("Chưa có dữ liệu") : `${(clo.attainment * 100).toFixed(1)}%`}
                    </Tag>
                  </List.Item>} />
              </Card>
            ),
          },
          {
            key: 'members',
            label: (
              <span className="d-flex items-center gap-2">
                <Users size={16} />
                <span>{translateUI('Thành viên lớp ({count})', { count: activeClassMembers.length })}</span>
              </span>
            ),
            children: (
              <Card>
                <div className="d-flex items-center justify-between flex-wrap gap-2 mb-3">
                  <div className="d-flex items-center gap-2 flex-wrap">
                    <Input
                      prefix={<Search size={15} className="text-muted-color" />}
                      placeholder={translateUI("Tìm bạn cùng lớp theo tên hoặc email...")}
                      value={memberSearch}
                      onChange={(e) => setMemberSearch(e.target.value)}
                      style={{ width: 340 }}
                      allowClear
                    />
                  </div>
                  <div className="text-xs text-secondary-color">
                    {translateUI("Giảng viên phụ trách:")} <strong>{currentClass?.teacherName}</strong> {translateUI("• Tổng số:")} <strong>{activeClassMembers.length} {translateUI("thành viên")}</strong>
                  </div>
                </div>
                <RecordTable embedded
                    dataSource={filteredMembers}
                    columns={studentMemberColumns}
                    rowKey="id"
                    pagination={{ defaultPageSize: 10, showSizeChanger: true }}
                    size="middle"
                    scroll={{ x: 610 }}
                  />
              </Card>
            ),
          },
        ]}
      />}

      {/* Student Transparent Grade Audit History Modal */}
      <Drawer
        title={
          <div className="d-flex items-center gap-2">
            <History size={18} className="text-purple" />
            <div>
              <div className="velica-drawer-title">{translateUI("Minh Bạch Lịch Sử Chỉnh Sửa Điểm Của Bạn")}</div>
              <div className="velica-drawer-subtitle">
                {translateUI("Mọi điều chỉnh điểm số thành phần của bạn đều được lưu vết minh bạch kèm lý do từ Giảng viên.")}
              </div>
            </div>
          </div>
        }
        open={isAuditModalOpen}
        onClose={() => setIsAuditModalOpen(false)}
        width={720}
      >
        {gradeAudits.length === 0 ? (
          <div className="py-5 text-center text-muted-color">
            {translateUI("Chưa có lần điều chỉnh điểm nào từ giảng viên cho môn học này.")}
          </div>
        ) : (
          <RecordTable embedded
            primaryColumn="Giảng viên & Lý do điều chỉnh" dataSource={gradeAudits} scroll={{ x: 660 }}
            rowKey="id"
            pagination={{ defaultPageSize: 8, showSizeChanger: true }}
            size="middle"
            columns={[
              {
                title: 'Thời gian',
                dataIndex: 'timestamp',
                key: 'timestamp',
                width: 124,
                render: (ts: string) => (
                  <div className="text-xs">
                    <div className="font-semibold text-dark">{new Date(ts).toLocaleDateString(uiLocale)}</div>
                    <div className="text-muted-color">{new Date(ts).toLocaleTimeString(uiLocale, { hour: '2-digit', minute: '2-digit' })}</div>
                  </div>
                ),
              },
              {
                title: 'Hình thức',
                key: 'type',
                width: 110,
                render: (_: unknown, r: GradeAuditLog) => (
                  <div>
                    {r.type === 'APPEAL' ? (
                      <div>
                        <Tag color="purple" className="m-0 font-semibold text-2xs">{translateUI("Phúc khảo")}</Tag>
                        {r.appealId && (
                          <div className="font-mono text-2xs text-muted-color mt-0.5">
                            {r.appealId}
                          </div>
                        )}
                      </div>
                    ) : (
                      <Tag color="blue" className="m-0 font-semibold text-2xs">{translateUI("Sửa trực tiếp")}</Tag>
                    )}
                  </div>
                ),
              },
              {
                title: 'Thành phần điểm',
                dataIndex: 'componentName',
                key: 'componentName',
                width: 146,
                render: (comp: string) => <strong className="text-xs text-dark">{comp}</strong>,
              },
              {
                title: 'Biến động',
                key: 'change',
                width: 112,
                align: 'center' as const,
                render: (_: unknown, r: GradeAuditLog) => (
                  <div className="text-xs">
                    <del className="text-muted-color">{r.oldScore !== null ? `${r.oldScore}đ` : '—'}</del>
                    <span className="visually-hidden"> {translateUI("thành")} </span>
                  <ArrowRight size={13} className="mx-1 text-muted-color" aria-hidden />
                    <strong className="text-brand-color">{r.newScore}{translateUI("đ")}</strong>
                  </div>
                ),
              },
              {
                title: 'Giảng viên & Lý do điều chỉnh',
                key: 'reason',
                render: (_: unknown, r: GradeAuditLog) => (
                  <div className="text-xs">
                    <div className="text-2xs text-muted-color mb-0.5">
                      {translateUI("Giảng viên:")} <strong className="text-dark">{r.changedBy}</strong>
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
      </Drawer>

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
