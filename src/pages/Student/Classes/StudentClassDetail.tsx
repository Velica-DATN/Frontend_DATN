import React, { useState, useEffect } from 'react';
import {
  Card,
  Row,
  Col,
  Typography,
  Button,
  Tag,
  Tabs,
  Table,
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
  ArrowLeft,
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
  Eye,
  Send,
  History,
  ShieldCheck,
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
  Lesson,
  GradeAuditLog,
} from '../../../interfaces/velica.interfaces';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';
import { StatusBadge } from '../../../components/velica/StatusBadge/StatusBadge';
import { SyllabusView } from '../../../components/velica/SyllabusView/SyllabusView';
import { GradeAppealModal } from '../../../components/velica/GradeAppealModal/GradeAppealModal';

const { Title, Text, Paragraph } = Typography;
const { TextArea } = Input;

export const StudentClassDetail: React.FC = () => {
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
  const defaultTab = searchParams.get('tab') || 'assessments';
  const [activeTab, setActiveTab] = useState(defaultTab);
  const [book, setBook] = useState<Awaited<ReturnType<typeof classService.getMyGradebook>>>(null);

  useEffect(() => {
    const loadClassData = async () => {
      setLoading(true);
      const [clsList, sylList, asmList, subList, lesList, memList] = await Promise.all([
        classService.getForStudent(),
        classService.getSyllabi(),
        assessmentService.getForStudent(),
        gradingService.getMySubmissions(),
        classService.getLessons(),
        id ? classService.getMembers(id) : [],
      ]);

      const foundCls = clsList.find((c) => c.id === id);
      setCurrentClass(foundCls ?? null);

      const foundSyl = sylList.find((s) => s.id === foundCls?.syllabusId);
      setSyllabus(foundSyl ?? null);

      setAssessments(asmList.filter((entry) => entry.classId === foundCls?.id));
      setSubmissions(subList.filter((entry) => asmList.some((assessment) =>
        assessment.id === entry.assessmentId && assessment.classId === foundCls?.id)));
      setLessons(lesList.filter((entry) => entry.syllabusId === foundSyl?.id));
      setMembers(foundCls ? memList : []);
      setGradeAudits([]);
      setBook(foundCls ? await classService.getMyGradebook(foundCls.id) : null);

      setLoading(false);
    };

    loadClassData();
  }, [id]);

  const handleOpenReview = (submission: Submission) => {
    navigate(`/student/assessments/${submission.assessmentId}/review`);
  };

  const handleOpenAppeal = () => {
    setAppealModalOpen(true);
  };

  // Assessment table columns
  const assessmentColumns = [
    {
      title: 'STT',
      key: 'stt',
      width: 60,
      align: 'center' as const,
      render: (_: unknown, __: unknown, idx: number) => (
        <span className="font-semibold text-xs text-secondary-color">#{idx + 1}</span>
      ),
    },
    {
      title: 'Tên bài kiểm tra / Đề thi',
      dataIndex: 'title',
      key: 'title',
      width: 270,
      ellipsis: true,
      render: (title: string, record: Assessment) => (
        <div style={{ maxWidth: 250 }}>
          <Tooltip title={title} placement="topLeft">
            <span className="velica-cell-title velica-table-cell-ellipsis">{title}</span>
          </Tooltip>
          <span className="velica-cell-desc-single text-xs">
            Trọng số: <strong>{record.weight}%</strong> • {record.totalQuestions} câu hỏi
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
        if (type === 'HOMEWORK') return <Tag color="purple">Bài tập về nhà</Tag>;
        if (type === 'QUIZ') return <Tag color="cyan">Trắc nghiệm</Tag>;
        if (type === 'MIDTERM') return <Tag color="blue">Giữa kỳ</Tag>;
        if (type === 'FINAL') return <Tag color="red">Cuối kỳ</Tag>;
        if (type === 'ASSIGNMENT') return <Tag color="orange">Bài tập lớn</Tag>;
        return <Tag color="geekblue">{type}</Tag>;
      },
    },
    {
      title: 'Thời gian thi',
      dataIndex: 'timeLimitMinutes',
      key: 'timeLimitMinutes',
      width: 110,
      render: (mins: number) => <span>{mins > 0 ? `${mins} phút` : 'Tự do'}</span>,
    },
    {
      title: 'Thời gian mở đề',
      dataIndex: 'startTime',
      key: 'startTime',
      width: 145,
      render: (startTime: string | null) => (
        <span className="text-xs text-secondary-color">
          {startTime
            ? new Date(startTime).toLocaleString('vi-VN', {
                day: '2-digit',
                month: '2-digit',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              })
            : 'Mở tự do'}
        </span>
      ),
    },
    {
      title: 'Hạn nộp (Deadline)',
      dataIndex: 'endTime',
      key: 'endTime',
      width: 150,
      render: (endTime: string | null) => {
        if (!endTime) {
          return <span className="text-xs text-secondary-color">Không giới hạn</span>;
        }
        const isPast = new Date(endTime).getTime() < Date.now();
        return (
          <span className={`text-xs font-semibold ${isPast ? 'text-muted-color' : 'text-primary-color'}`}>
            {new Date(endTime).toLocaleString('vi-VN', {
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
      title: 'Điểm số & Tình trạng',
      key: 'scoreStatus',
      width: 160,
      render: (_: unknown, record: Assessment) => {
        const sub = submissions.find((s) => s.assessmentId === record.id);
        if (sub) {
          return (
            <div>
              <div className={sub.score !== null ? 'velica-score-high' : 'text-warning-color font-semibold'}>
                {sub.score !== null ? `${sub.score} / ${sub.maxScore} đ` : 'Chưa công bố'}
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
      width: 140,
      fixed: 'right' as const,
      align: 'right' as const,
      render: (_: unknown, record: Assessment) => {
        const sub = submissions.find((s) => s.assessmentId === record.id);

        if (sub) {
          return (
            <Button
              size="small"
              icon={<Eye size={14} />}
              onClick={() => handleOpenReview(sub)}
              className="velica-btn-action"
            >
              Xem bài làm
            </Button>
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
              Vào thi ngay
            </Button>
          );
        }

        return <span className="text-xs text-muted-color">Chưa mở</span>;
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
      title: 'STT',
      key: 'index',
      width: 60,
      align: 'center' as const,
      render: (_: unknown, __: unknown, idx: number) => (
        <span className="font-semibold text-secondary-color">#{idx + 1}</span>
      ),
    },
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
      width: 140,
      render: () => (
        <Tag color="default" className="font-semibold">
          Sinh viên
        </Tag>
      ),
    },
    {
      title: 'Ngày tham gia',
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
          Quay lại danh sách lớp học
        </Button>
      </div>

      {/* 2. Hero Header Banner */}
      <div className="velica-page-header">
        <div className="velica-page-header-start">
          <div className="d-flex items-center gap-2 mb-1 flex-wrap">
            <Tag color="geekblue" className="font-bold">
              {currentClass?.code}
            </Tag>
          </div>
          <h2 className="velica-page-title">
            {currentClass?.name || 'Kiến Trúc Phần Mềm Hiện Đại'}
          </h2>
          <p className="velica-page-desc">
            Giảng viên phụ trách: <strong>{currentClass?.teacherName}</strong> • Đề cương: {currentClass?.syllabusName}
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
            label: (
              <span className="d-flex items-center gap-2">
                <FileCheck2 size={16} />
                <span>Bài thi & Kiểm tra ({assessments.length})</span>
              </span>
            ),
            children: (
              <div className="velica-table-container">
                <Table
                  dataSource={assessments}
                  columns={assessmentColumns}
                  rowKey="id"
                  loading={loading}
                  pagination={{
                    pageSize: 8,
                    showSizeChanger: true,
                    pageSizeOptions: ['8', '15', '25'],
                    showTotal: (total, range) => `Hiển thị ${range[0]}-${range[1]} / ${total} bài thi`,
                  }}
                  size="middle"
                  scroll={{ x: 1040 }}
                />
              </div>
            ),
          },
          {
            key: 'syllabus',
            label: (
              <span className="d-flex items-center gap-2">
                <BookOpen size={16} />
                <span>Đề cương & Chuẩn đầu ra (Syllabus)</span>
              </span>
            ),
            children: (
              <div>
                <SyllabusView syllabus={syllabus} classData={currentClass} />

                {/* Integrated CLO Topics List */}
                <Card
                  className="mt-4"
                  title={
                    <div className="d-flex items-center justify-between flex-wrap gap-2">
                      <div>
                        <div className="font-bold text-sm text-primary-color">
                          Danh mục Chủ đề kiến thức theo chuẩn đầu ra (CLO) ({lessons.length})
                        </div>
                        <div className="text-xs text-muted-color font-normal">
                          Các phân loại danh mục (category) kiến thức tương ứng với chuẩn đầu ra CLO để xây dựng ngân hàng câu hỏi và sinh đề thi.
                        </div>
                      </div>
                      <Tag color="blue" className="font-semibold">{lessons.length} chủ đề CLO</Tag>
                    </div>
                  }
                >
                  <List
                    itemLayout="horizontal"
                    dataSource={lessons}
                    renderItem={(item, index) => (
                      <List.Item>
                        <List.Item.Meta
                          avatar={
                            <div className="velica-task-item-icon velica-task-item-icon-blue">
                              <span className="font-bold text-xs text-brand-color">#{index + 1}</span>
                            </div>
                          }
                          title={
                            <div className="d-flex items-center gap-2 flex-wrap">
                              <span className="font-semibold text-primary-color">
                                Chủ đề {index + 1}: {item.title}
                              </span>
                              {(item.cloIds ?? []).map((clo) => (
                                <Tag key={clo} color="blue" className="text-xs font-semibold m-0">
                                  {clo}
                                </Tag>
                              ))}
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
            label: (
              <span className="d-flex items-center gap-2">
                <Award size={16} />
                <span>Bảng điểm môn học</span>
              </span>
            ),
            children: (
              <Card title={book?.total != null ? `Điểm tổng kết: ${book.total.toFixed(2)} / ${book.scale}` : 'Điểm tổng kết chưa công bố'}>
                <Table rowKey="no" dataSource={book?.marks ?? []} pagination={false}
                  locale={{ emptyText: 'Chưa có cột điểm công khai.' }}
                  columns={[
                    { title: 'Hạng mục', dataIndex: 'category' },
                    { title: 'Trọng số', dataIndex: 'weight', render: (value: number) => `${value}%` },
                    { title: 'Điểm', dataIndex: 'score', render: (value: number | null) => value?.toFixed(2) ?? 'Chưa có điểm' },
                  ]} />
                <Typography.Title level={5} className="mt-4">Tiến độ chuẩn đầu ra</Typography.Title>
                <List dataSource={book?.clo ?? []} locale={{ emptyText: 'Chưa có chuẩn đầu ra để theo dõi.' }}
                  renderItem={(clo) => <List.Item>
                    <List.Item.Meta title={clo.code} description={clo.count ? `${clo.count} lượt câu có điểm chính thức` : undefined} />
                    <Tag color={clo.attainment === null ? 'default' : clo.attainment >= CLO_MASTERY_THRESHOLD ? 'success' : 'warning'}>
                      {clo.attainment === null ? 'Chưa có dữ liệu' : `${(clo.attainment * 100).toFixed(1)}%`}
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
                <span>Thành viên lớp ({activeClassMembers.length})</span>
              </span>
            ),
            children: (
              <Card>
                <div className="d-flex items-center justify-between flex-wrap gap-2 mb-3">
                  <div className="d-flex items-center gap-2 flex-wrap">
                    <Input
                      prefix={<Search size={15} className="text-muted-color" />}
                      placeholder="Tìm bạn cùng lớp theo tên hoặc email..."
                      value={memberSearch}
                      onChange={(e) => setMemberSearch(e.target.value)}
                      style={{ width: 340 }}
                      allowClear
                    />
                  </div>
                  <div className="text-xs text-secondary-color">
                    Giảng viên phụ trách: <strong>{currentClass?.teacherName}</strong> • Tổng số: <strong>{activeClassMembers.length} thành viên</strong>
                  </div>
                </div>
                <div className="velica-table-container">
                  <Table
                    dataSource={filteredMembers}
                    columns={studentMemberColumns}
                    rowKey="id"
                    pagination={{ pageSize: 10, showSizeChanger: true }}
                    size="middle"
                    scroll={{ x: 750 }}
                  />
                </div>
              </Card>
            ),
          },
        ]}
      />

      {/* Student Transparent Grade Audit History Modal */}
      <Drawer
        title={
          <div className="d-flex items-center gap-2">
            <History size={18} className="text-purple" />
            <div>
              <div className="velica-drawer-title">Minh Bạch Lịch Sử Chỉnh Sửa Điểm Của Bạn</div>
              <div className="velica-drawer-subtitle">
                Mọi điều chỉnh điểm số thành phần của bạn đều được lưu vết minh bạch kèm lý do từ Giảng viên.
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
            Chưa có lần điều chỉnh điểm nào từ giảng viên cho môn học này.
          </div>
        ) : (
          <Table
            dataSource={gradeAudits}
            rowKey="id"
            pagination={{ pageSize: 8, showSizeChanger: true }}
            size="middle"
            columns={[
              {
                title: 'STT',
                key: 'stt',
                width: 55,
                align: 'center' as const,
                render: (_: unknown, __: unknown, idx: number) => (
                  <span className="font-semibold text-xs text-muted-color">#{idx + 1}</span>
                ),
              },
              {
                title: 'Thời gian',
                dataIndex: 'timestamp',
                key: 'timestamp',
                width: 130,
                render: (ts: string) => (
                  <div className="text-xs">
                    <div className="font-semibold text-dark">{new Date(ts).toLocaleDateString('vi-VN')}</div>
                    <div className="text-muted-color">{new Date(ts).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}</div>
                  </div>
                ),
              },
              {
                title: 'Hình thức',
                key: 'type',
                width: 130,
                render: (_: unknown, r: GradeAuditLog) => (
                  <div>
                    {r.type === 'APPEAL' ? (
                      <div>
                        <Tag color="purple" className="m-0 font-semibold text-2xs">
                          Phúc khảo
                        </Tag>
                        {r.appealId && (
                          <div className="font-mono text-2xs text-muted-color mt-0.5">
                            {r.appealId}
                          </div>
                        )}
                      </div>
                    ) : (
                      <Tag color="blue" className="m-0 font-semibold text-2xs">
                        Sửa trực tiếp
                      </Tag>
                    )}
                  </div>
                ),
              },
              {
                title: 'Thành phần điểm',
                dataIndex: 'componentName',
                key: 'componentName',
                width: 170,
                render: (comp: string) => <strong className="text-xs text-dark">{comp}</strong>,
              },
              {
                title: 'Biến động',
                key: 'change',
                width: 130,
                align: 'center' as const,
                render: (_: unknown, r: GradeAuditLog) => (
                  <div className="text-xs">
                    <del className="text-muted-color">{r.oldScore !== null ? `${r.oldScore}đ` : '—'}</del>
                    {' ➔ '}
                    <strong className="text-brand-color">{r.newScore}đ</strong>
                  </div>
                ),
              },
              {
                title: 'Giảng viên & Lý do điều chỉnh',
                key: 'reason',
                render: (_: unknown, r: GradeAuditLog) => (
                  <div className="text-xs">
                    <div className="text-2xs text-muted-color mb-0.5">
                      Giảng viên: <strong className="text-dark">{r.changedBy}</strong>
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
