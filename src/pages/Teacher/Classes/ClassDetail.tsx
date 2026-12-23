import { SystemTooltip } from "../../../components/velica/SystemTooltip";
import { useI18n } from "../../../i18n/I18n";
import { LoadingState } from '../../../components/velica/LoadingState';
import { TableValidationCell } from '../../../components/velica/TableValidationCell';
import { AssessmentScheduleCell } from '../../../components/velica/AssessmentScheduleCell';
import { RecordTable } from '../../../components/velica/RecordTable';
import React, { useState, useEffect, useRef } from 'react';
import {
  Button,
  Space,
  Typography,
  Drawer,
  Form,
  Input,
  Select,
  message,
  Modal,
  Tag,
  Avatar,
  Card,
  Row,
  Col,
  Tabs,
  Segmented,
  Progress,
  Alert,

} from 'antd';
import { ProgressBar as BsProgressBar } from 'react-bootstrap';
import {
  Ban,
  Trash2,
  Mail,
  BarChart3,
  Download,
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
  Lightbulb,
  FileCheck,
} from 'lucide-react';
import { useNavigate, useParams, useSearchParams, useLocation } from 'react-router-dom';
import { assessmentService, classService } from '../../../api/services';
import { APP_CONFIG } from '../../../config/env';
import {
  ClassMember,
  ClassRoom,
  Syllabus,
  Assessment,
  QuestionDifficultyStat,
} from '../../../interfaces/velica.interfaces';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';
import { ASSESSMENT_STATUS } from '../../../constants/assessmentConstants';
import { FilterBar } from '../../../components/velica/FilterBar/FilterBar';
import { ActionMenu } from '../../../components/velica/ActionMenu';
import { DetailHeading } from '../../../components/velica/DetailHeading';
import { StatCard } from '../../../components/velica/StatCard/StatCard';
import { StatusBadge } from '../../../components/velica/StatusBadge/StatusBadge';
import { assessmentDetailPath, AssessmentRowActions } from '../Assessments/components/AssessmentRowActions';
import { SyllabusView } from '../../../components/velica/SyllabusView/SyllabusView';
import { ClassGradebookTab } from './components/ClassGradebookTab';
import { ClassAnalyticsPanel, LearnerProgress } from './components/ClassAnalyticsPanel';

const { Title, Text, Paragraph } = Typography;

export const ClassDetail: React.FC = () => {
  const { t: translateUI, tError } = useI18n();
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();

  // Core Data States
  const [currentClass, setCurrentClass] = useState<ClassRoom | null>(null);
  const [syllabi, setSyllabi] = useState<Syllabus[]>([]);
  const [members, setMembers] = useState<ClassMember[]>([]);
  const [rosterPreview, setRosterPreview] = useState<Awaited<ReturnType<typeof classService.previewRoster>>>();
  const [rosterBusy, setRosterBusy] = useState(false);
  const rosterInputRef = useRef<HTMLInputElement>(null);
  const [classAssessments, setClassAssessments] = useState<Assessment[]>([]);
  const [loading, setLoading] = useState(true);

  // Filter & Active tab states
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const resultsAssessmentId = searchParams.get('returnAssessment');
  const rawTab = searchParams.get('tab');
  const rawSubView = searchParams.get('subView');
  const isGradebookRoute = location.pathname.endsWith('/grades') || location.pathname.endsWith('/gradebook');
  const legacyGradebook = rawTab === 'analytics' && rawSubView === 'GRADEBOOK';
  const routeTab = isGradebookRoute ? 'gradebook' : location.pathname.endsWith('/members') ? 'members' : 'overview';
  const activeTabKey = legacyGradebook ? 'gradebook' : rawTab || routeTab;
  const analyticsSubView = rawSubView === 'COMPARATIVE' && searchParams.get('focus') === 'clo' ? 'CLO' :
    rawSubView === 'CLO' || rawSubView === 'PSYCHOMETRICS' ? rawSubView : 'COMPARATIVE';
  const [memberSearch, setMemberSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  const handleTabChange = (key: string) => setSearchParams((current) => {
    const next = new URLSearchParams(current);
    next.set('tab', key);
    if (next.get('subView') === 'GRADEBOOK') next.delete('subView');
    return next;
  });
  // Modals & Drawers
  const [isAddMemberOpen, setIsAddMemberOpen] = useState(false);
  const [isEditClassOpen, setIsEditClassOpen] = useState(false);
  const [selectedStudentStats, setSelectedStudentStats] = useState<Awaited<ReturnType<typeof classService.getMemberStudentStats>> | null>(null);
  const [isStudentStatsDrawerOpen, setIsStudentStatsDrawerOpen] = useState(false);

  // Forms
  const [memberForm] = Form.useForm();
  const [classForm] = Form.useForm();

  const handleDeleteAssessment = async (asmId: string) => {
    Modal.confirm({
      icon: null,
      title: translateUI("Xác nhận xóa Đề thi?"),
      content: translateUI("Bạn có chắc chắn muốn xóa đề thi này không? Dữ liệu bài làm chưa hoàn tất có thể bị ảnh hưởng."),
      okText: translateUI("Xóa đề thi"),
      okButtonProps: { danger: true },
      cancelText: translateUI("Hủy"),
      onOk: async () => {
        await assessmentService.delete(asmId);
        message.success(translateUI("Đã xóa đề thi."));
        loadData();
      },
    });
  };

  const loadData = async () => {
    setLoading(true);
    if (!id) {
      setCurrentClass(null);
      setLoading(false);
      return;
    }
    const [classroom, membership, syllabi, assessments] = await Promise.all([
      classService.getById(id),
      classService.getMembers(id),
      classService.getSyllabi(),
      assessmentService.getAll(id),
    ]);
    setCurrentClass(classroom);
    setMembers(membership);
    setSyllabi(syllabi);
    setClassAssessments(assessments);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
    // Intentional: Re-fetch classroom data only when route parameter 'id' changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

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
      const updated = await classService.updateClass(currentClass.id, {
        ...values,
        syllabusName: syl?.name,
      });
      if (updated) setCurrentClass(updated);
      message.success(translateUI("Cập nhật thông tin lớp học thành công!"));
      setIsEditClassOpen(false);
      loadData();
    } catch (cause) {
      if (cause && typeof cause === 'object' && 'errorFields' in cause) return;
      message.error(tError(cause, "Không thể cập nhật lớp học."));
    }
  };

  const handleRegenerateJoinCode = () => {
    if (!currentClass || currentClass.isDeleted) return;
    Modal.confirm({
      icon: null,
      centered: true,
      title: translateUI("Đổi mã tham gia lớp?"),
      content: (
        <div className="mt-2">
          <div className="mb-1">
            <Text strong>{currentClass.name}</Text> <Tag color="blue" className="ms-1">{currentClass.code}</Tag>
          </div>
          <Text type="secondary">
            {translateUI("Mã tham gia cũ sẽ ngừng hiệu lực ngay sau khi tạo mã mới. Sinh viên đã ghi danh không bị ảnh hưởng.")}
          </Text>
        </div>
      ),
      okText: translateUI("Tạo mã mới"),
      cancelText: translateUI("Hủy"),
      onOk: async () => {
        try {
          const updated = await classService.regenerateJoinCode(currentClass.id);
          setCurrentClass(updated);
          message.success(translateUI("Đã tạo mã tham gia mới."));
        } catch (cause) {
          message.error(tError(cause, "Không thể đổi mã tham gia."));
          throw cause;
        }
      },
    });
  };

  // =========================================================================
  // 10. Delete Class (Soft Delete if has data)
  // =========================================================================
  const handleDeleteClass = () => {
    if (!currentClass) return;
    Modal.confirm({
      icon: null,
      centered: true,
      title: translateUI("Lưu trữ lớp học phần?"),
      content: (
        <div className="mt-2">
          <div className="mb-1">
            <Text strong>{currentClass.name}</Text> <Tag color="blue" className="ms-1">{currentClass.code}</Tag>
          </div>
          <Text type="secondary">
            {translateUI("Lớp sẽ chuyển sang danh sách lưu trữ (chỉ xem) và vẫn giữ toàn bộ lịch sử học tập.")}
          </Text>
        </div>
      ),
      okText: translateUI("Lưu trữ"),
      okButtonProps: { danger: true },
      cancelText: translateUI("Hủy"),
      onOk: async () => {
        try {
          await classService.deleteClass(currentClass.id);
          navigate(ROUTE_PATHS.TEACHER.CLASSES);
        } catch (cause) {
          message.error(tError(cause, "Không thể lưu trữ lớp."));
          throw cause;
        }
      },
    });
  };

  const handleRestoreClass = async () => {
    if (!currentClass) return;
    await classService.restoreClass(currentClass.id);
    message.success(translateUI("Đã khôi phục lớp học \"{code}\" thành công!", { code: currentClass.code }));
    loadData();
  };

  // =========================================================================
  // 11. Create Class Members
  // =========================================================================
  const handleAddMember = async () => {
    try {
      const values = await memberForm.validateFields();
      if (!id) return;
      const created = await classService.addMember({
        classId: id,
        userId: '',
        fullName: '',
        email: String(values.email).trim(),
        role: 'STUDENT',
        isBanned: false,
        isGlobalBanned: false,
        isDeleted: false,
        submissionCount: 0,
        averageScore: undefined,
      });
      message.success(translateUI("Đã thêm thành viên {name} vào lớp học.", { name: created.fullName }));
      setIsAddMemberOpen(false);
      memberForm.resetFields();
      loadData();
    } catch (cause) {
      if (cause && typeof cause === 'object' && 'errorFields' in cause) return;
      message.error(tError(cause, "Không thể thêm thành viên vào lớp."));
    }
  };

  // =========================================================================
  const handleDeleteMember = (member: ClassMember) => {
    Modal.confirm({
      icon: null,
      centered: true,
      title: translateUI("Ngừng tư cách thành viên?"),
      content: (
        <div className="mt-2">
          <div className="mb-1">
            <Text strong>{member.fullName}</Text>{' '}
            <Text type="secondary">({member.email})</Text>
          </div>
          <Text type="secondary">
            {translateUI("Lịch sử học tập và các bài nộp sẽ được giữ lại.")}
          </Text>
        </div>
      ),
      okText: translateUI("Ngừng tư cách"),
      okButtonProps: { danger: true },
      cancelText: translateUI("Hủy"),
      onOk: async () => {
        try {
          await classService.removeMember(member.id);
          loadData();
        } catch (cause) {
          message.error(tError(cause, "Không thể ngừng tư cách thành viên."));
          throw cause;
        }
      },
    });
  };

  const readRosterFile = async (file: File) => {
    if (!id) return;
    setRosterBusy(true);
    try {
      const [header, ...lines] = (await file.text()).replace(/^\uFEFF/, '').split(/\r?\n/);
      if (header.trim().toLowerCase() !== 'email') throw new Error('CSV danh sách lớp cần có một cột email.');
      setRosterPreview(await classService.previewRoster(id, lines.filter((line) => line.trim())));
    } catch (cause) {
      message.error(tError(cause, "Không thể đọc danh sách lớp."));
    } finally {
      setRosterBusy(false);
    }
  };

  const confirmRoster = async () => {
    if (!id || !rosterPreview?.length) return;
    setRosterBusy(true);
    try {
      const count = await classService.confirmRoster(id, rosterPreview.map((row) => row.email));
      setRosterPreview(undefined);
      message.success(translateUI("Đã ghi danh {count} sinh viên.", { count: count }));
      await loadData();
    } catch (cause) {
      message.error(tError(cause, "Không thể ghi danh."));
    } finally {
      setRosterBusy(false);
    }
  };

  const handleRestoreMember = async (memberId: string) => {
    await classService.restoreMember(memberId);
    message.success(translateUI("Đã khôi phục thành viên thành công!"));
    loadData();
  };

  // =========================================================================
  // 15. View Member Statistics
  // =========================================================================
  const handleOpenStudentStats = async (member: ClassMember) => {
    try {
      setSelectedStudentStats(await classService.getMemberStudentStats(member.id));
      setIsStudentStatsDrawerOpen(true);
    } catch (cause) {
      message.error(tError(cause, "Không thể mở tiến độ sinh viên."));
    }
  };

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
      title: 'Sinh viên & Email',
      key: 'student',
      render: (_: unknown, record: ClassMember) => (
        <div className="velica-cell-user">
          <Avatar className="velica-avatar-brand">
            {record.fullName.split(' ').pop()?.[0] || 'S'}
          </Avatar>
          <div style={{ minWidth: 0, overflow: 'hidden' }}>
            <div className="d-flex items-center gap-2">
              <SystemTooltip title={record.fullName}>
                <Text strong className="velica-cell-title" style={{ maxWidth: 200 }}>
                  {record.fullName}
                </Text>
              </SystemTooltip>
            </div>
            <SystemTooltip title={record.email}>
              <span className="velica-cell-email text-truncate" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, maxWidth: 220, fontSize: 12, color: '#64748B' }}>
                <Mail size={12} /> {record.email}
              </span>
            </SystemTooltip>
          </div>
        </div>
      ),
    },
    {
      title: 'Trạng thái',
      key: 'status',
      width: 132,
      render: (_: unknown, record: ClassMember) => {
        if (record.isDeleted) {
          return <StatusBadge status="ARCHIVED" label={translateUI("Đã xóa mềm")} size="sm" />;
        }
        if (record.isBanned) {
          return <Tag color="error">{translateUI("Đình chỉ lớp này")}</Tag>;
        }
        return <Tag color="success">{translateUI("Bình thường")}</Tag>;
      },
    },
    {
      title: 'Thao tác',
      key: 'action',
      width: 144,
      fixed: 'right' as const,
      align: 'right' as const,
      render: (_: unknown, record: ClassMember) => {
        const readOnly = Boolean(currentClass?.isDeleted);
        return (
          <Space size="small">
            {!record.isDeleted ? (
              <>
                <SystemTooltip title={translateUI("Xem tiến độ sinh viên")}>
                  <Button
                    type="text"
                    size="small"
                    aria-label={translateUI("Xem tiến độ sinh viên")}
                    icon={<BarChart3 size={14} />}
                    onClick={() => void handleOpenStudentStats(record)}
                  />
                </SystemTooltip>
                <SystemTooltip title={translateUI("Ngừng tư cách thành viên")}>
                  <Button
                    type="text"
                    danger
                    size="small"
                    disabled={readOnly}
                    aria-label={translateUI("Ngừng tư cách thành viên")}
                    icon={<Trash2 size={14} />}
                    onClick={() => handleDeleteMember(record)}
                  />
                </SystemTooltip>
              </>
            ) : (
              <Button
                type="link"
                size="small"
                disabled={readOnly}
                onClick={() => handleRestoreMember(record.id)}
              >{translateUI("Khôi phục")}</Button>
            )}
          </Space>
        );
      },
    },
  ];

  // Table Columns: Class Assessments (#8 View Class Assessments - Optimized like AssessmentList)
  const assessmentColumns = [
    {
      title: 'Bài đánh giá',
      dataIndex: 'title',
      key: 'title',
      ellipsis: true,
      render: (title: string, record: Assessment) => (
        <div className="overflow-hidden min-w-0">
          <SystemTooltip title={translateUI("{name} (Bấm để xem chi tiết cấu hình và câu hỏi đề thi)", { name: title })}>
            <span
              onClick={() => navigate(assessmentDetailPath(record, true))}
              className="velica-cell-title cursor-pointer hover:text-brand-color font-semibold"
            >
              {title}
            </span>
          </SystemTooltip>
          <span className="velica-cell-desc-single text-xs text-muted-color d-block truncate">
            {record.totalQuestions} {translateUI("câu hỏi •")} {record.timeLimitMinutes > 0 ? translateUI("{minutes} phút", { minutes: record.timeLimitMinutes }) : translateUI("Tự do")}
          </span>
        </div>
      ),
    },
    {
      title: 'Hình thức',
      dataIndex: 'type',
      key: 'type',
      width: 106,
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
      title: 'Trọng số HP',
      dataIndex: 'weight',
      key: 'weight',
      width: 86,
      align: 'center' as const,
      render: (weight: number) => <span className="velica-cell-weight">{weight}%</span>,
    },
    {
      title: 'Lịch',
      key: 'schedule',
      width: 174,
      render: (_: unknown, record: Assessment) => <AssessmentScheduleCell {...record} />,
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      width: 132,
      render: (status: string) => <StatusBadge status={status} size="sm" />,
    },
    {
      title: 'Thao tác',
      key: 'action',
      width: 144,
      align: 'right' as const,
      render: (_: unknown, record: Assessment) => <AssessmentRowActions assessment={record}
        onDelete={() => void handleDeleteAssessment(record.id)} />,
    },
  ];

  // Table Columns: Question Item Statistics (#17, #18)
  const questionColumns = [
    {
      title: 'Mã & Câu hỏi',
      dataIndex: 'content',
      key: 'content',
      render: (content: string, record: QuestionDifficultyStat) => (
        <div>
          <span className="font-semibold text-primary-color d-block">{content}</span>
          <span className="velica-cell-desc">{translateUI("Mã:")} {record.questionId} | {record.totalAttempts} {translateUI("sinh viên đã làm")}</span>
        </div>
      ),
    },
    {
      title: 'Mức độ Bloom',
      dataIndex: 'difficulty',
      key: 'difficulty',
      width: 116,
      render: (diff: string) => {
        if (diff === 'EASY') return <Tag color="green">{translateUI("Nhớ (Dễ)")}</Tag>;
        if (diff === 'MEDIUM') return <Tag color="blue">{translateUI("Hiểu (TB)")}</Tag>;
        if (diff === 'HARD') return <Tag color="orange">{translateUI("Vận dụng (Khó)")}</Tag>;
        return <Tag color="purple">{translateUI("Phân tích (Cực khó)")}</Tag>;
      },
    },
    {
      title: 'Tỷ lệ trả lời đúng',
      dataIndex: 'correctRate',
      key: 'correctRate',
      width: 124,
      render: (rate: number) => (
        <div>
          <div className="d-flex justify-between text-xs mb-1">
            <span className="font-semibold">{rate}%</span>
            <span className="text-muted-color">P-value: {(rate / 100).toFixed(2)}</span>
          </div>
          <Progress
            percent={rate}
            size="small"
            strokeColor={rate < 50 ? '#DC2626' : rate < 70 ? '#D97706' : '#16A34A'}
            showInfo={false}
          />
        </div>
      ),
    },
    {
      title: 'Thời gian TB',
      dataIndex: 'avgTimeSeconds',
      key: 'avgTimeSeconds',
      width: 96,
      render: (secs: number) => <span>{secs}s</span>,
    },
    {
      title: 'Chỉ số phân biệt (D)',
      dataIndex: 'discriminationIndex',
      key: 'discriminationIndex',
      width: 122,
      render: (idx: number) => (
        <span className={idx >= 0.4 ? 'font-semibold text-success-color' : 'font-semibold text-warning-color'}>
          {idx.toFixed(2)} {translateUI("(Rất tốt)")}
        </span>
      ),
    },
    {
      title: 'Tỷ lệ chấp nhận (Acceptance)',
      dataIndex: 'recommendation',
      key: 'recommendation',
      width: 126,
      render: (rec: string) => {
        if (rec === 'OK') return <Tag color="success">{translateUI("Đạt chuẩn khảo thí")}</Tag>;
        if (rec === 'TOO_EASY') return <Tag color="warning">{translateUI("Quá dễ (P > 0.90)")}</Tag>;
        return <Tag color="error">{translateUI("Cần xem lại phương án")}</Tag>;
      },
    },
  ];

  const activeMembersCount = members.filter((m) => !m.isDeleted).length;

  if (!currentClass) return loading ? <LoadingState variant="page" label={translateUI("Đang tải lớp học")} />
    : <Alert type="warning" message={translateUI("Không tìm thấy lớp học.")} />;

  return (
    <div className="animate-fade-in">
      <Modal title={translateUI("Xem trước danh sách ghi danh")} width="min(760px, 95vw)" open={Boolean(rosterPreview)} onCancel={() => setRosterPreview(undefined)}
        onOk={() => void confirmRoster()} okText={translateUI("Ghi danh")} cancelText={translateUI("Hủy")} confirmLoading={rosterBusy}
        okButtonProps={{ disabled: !rosterPreview?.length || rosterPreview.some((row) => Boolean(row.error)) }}>
        <RecordTable embedded primaryColumn="Sinh viên" rowKey="line" size="small" scroll={{ x: 580 }} dataSource={rosterPreview ?? []} columns={[
          { title: 'Dòng', width: 64, dataIndex: 'line', align: 'center' }, { title: 'Email', width: 156, dataIndex: 'email' },
          { title: 'Sinh viên', dataIndex: 'name' },
          { title: 'Kiểm tra', width: 176, dataIndex: 'error', render: (error?: string) => <TableValidationCell errors={error ? [error] : []} /> },
        ]} />
      </Modal>
      {/* Back button */}
      <DetailHeading title={currentClass.name} parent={{ to: ROUTE_PATHS.TEACHER.CLASSES, label: 'Lớp học' }}
        returnTo={activeTabKey === 'analytics' && resultsAssessmentId && classAssessments.some((exam) => exam.id === resultsAssessmentId) ? {
          to: ROUTE_PATHS.TEACHER.ASSESSMENT_RESULTS.replace(':id', encodeURIComponent(resultsAssessmentId)),
          label: 'Về kết quả bài thi',
        } : undefined}
        metadata={<>
          <Tag color="blue">{currentClass.code}</Tag>
          <Text type="secondary">{activeMembersCount} {translateUI("sinh viên")}</Text>
          {currentClass.joinCode && <Space size={4}>
            <Text type="secondary">{translateUI("Mã tham gia") + " "}<Text copyable code>{currentClass.joinCode}</Text></Text>
            {!currentClass.isDeleted && <SystemTooltip title={translateUI("Đổi mã tham gia")}>
              <Button type="text" size="small" aria-label={translateUI("Đổi mã tham gia")}
                icon={<RotateCcw size={13} />} onClick={handleRegenerateJoinCode} />
            </SystemTooltip>}
          </Space>}
          {currentClass.isDeleted && <StatusBadge status="ARCHIVED" />}
        </>}
        actions={currentClass.isDeleted ? <Button type="primary" onClick={handleRestoreClass}>{translateUI("Khôi phục lớp")}</Button>
          : <ActionMenu label={translateUI("Quản lý lớp")} items={[
            { key: 'edit', label: translateUI("Sửa lớp"), onClick: handleOpenEditClass },
            { key: 'regenerate', label: translateUI("Đổi mã tham gia"), onClick: handleRegenerateJoinCode },
            { key: 'archive', label: translateUI("Lưu trữ lớp"), danger: true, onClick: handleDeleteClass },
          ]} />} />
      {currentClass.isDeleted && <Alert type="warning" showIcon className="mb-3"
        message={translateUI("Lớp đang ở trạng thái lưu trữ (chỉ xem).")}
        description={translateUI("Khôi phục lớp để chỉnh sửa thông tin, quản lý thành viên hoặc cập nhật sổ điểm.")} />}
      {/* Tabs navigation for Class Management */}
      <Tabs
        activeKey={activeTabKey}
        onChange={handleTabChange}
        className="velica-tabs-nav"
        items={[
          {
            key: 'overview',
            label: (
              <span className="d-inline-flex items-center gap-1 font-semibold">
                <BookOpen size={15} />{" " + translateUI("Bài đánh giá")}</span>
            ),
            children: (
              <div>
                <div className="velica-list-actions">{!currentClass.isDeleted &&
                  <Button type="primary" size="small" onClick={() => navigate(ROUTE_PATHS.TEACHER.ASSESSMENT_BUILDER +
                    '?classId=' + encodeURIComponent(currentClass.id) + '&from=class')}>{translateUI("Tạo đề thi")}</Button>}</div>
                  <RecordTable
                      dataSource={classAssessments}
                      columns={assessmentColumns}
                      rowKey="id"
                      pagination={{
                        defaultPageSize: 8,
                        showSizeChanger: true,
                        pageSizeOptions: ['8', '15', '25'],
                        showTotal: (total, [first, last]) => translateUI("Hiển thị {first}–{last} / {total} bài kiểm tra", { first, last, total }),
                      }}
                      loading={loading}
                      scroll={{ x: 815 }}
                    />
              </div>
            ),
          },
          {
            key: 'analytics',
            label: (
              <span className="d-inline-flex items-center gap-1 font-semibold">
                <BarChart3 size={15} /> {translateUI("Phân tích")}
              </span>
            ),
            children: (
              <div>
                <div className="class-analytics-nav">
                  <Segmented value={analyticsSubView} onChange={(nextSub) => {
                    setSearchParams((current) => {
                      const next = new URLSearchParams(current);
                      next.set('tab', 'analytics');
                      next.set('subView', nextSub);
                      next.delete('focus');
                      return next;
                    });
                  }} options={[
                    { label: translateUI("Kết quả lớp"), value: 'COMPARATIVE' },
                    { label: translateUI("Chuẩn đầu ra"), value: 'CLO' },
                    { label: translateUI("Chất lượng câu hỏi"), value: 'PSYCHOMETRICS' },
                  ]} />
                </div>
                <ClassAnalyticsPanel key={currentClass.id} classId={currentClass.id} classCode={currentClass.code}
                  itemView={analyticsSubView === 'PSYCHOMETRICS'} outcomeView={analyticsSubView === 'CLO'} />
              </div>
            ),
          },
          {
            key: 'gradebook',
            label: (
              <span className="d-inline-flex items-center gap-1 font-semibold">
                <FileSpreadsheet size={15} />{" " + translateUI("Sổ điểm")}
              </span>
            ),
            children: <ClassGradebookTab currentClass={currentClass} />,
          },
          {
            key: 'members',
            label: (
              <span className="d-inline-flex items-center gap-1 font-semibold">
                <Users size={15} />{" " + translateUI("Thành viên")}</span>
            ),
            children: (
              <div>
                {/* Member Toolbar */}
                <div className="velica-filter-toolbar">
                  <div className="velica-filter-search">
                    <FilterBar
                      placeholder={translateUI("Tìm theo tên hoặc email sinh viên...")}
                      onSearchChange={setMemberSearch}
                    />
                  </div>

                  <div className="d-flex items-center gap-2 flex-wrap">
                    <Select
                      value={statusFilter}
                      onChange={setStatusFilter}
                      className="w-180"
                      options={[
                        { label: translateUI("Tất cả trạng thái"), value: 'ALL' },
                        { label: translateUI("Bình thường"), value: 'NORMAL' },
                        { label: translateUI("Đình chỉ lớp này"), value: 'CLASS_BANNED' },
                        { label: translateUI("Đã xóa mềm"), value: 'SOFT_DELETED' },
                      ]}
                    />

                    {!currentClass.isDeleted && <>
                      <input
                        ref={rosterInputRef}
                        type="file"
                        accept=".csv,text/csv"
                        aria-label={translateUI("Nhập danh sách sinh viên CSV")}
                        className="visually-hidden"
                        disabled={rosterBusy}
                        onChange={(event) => {
                          const file = event.target.files?.[0];
                          event.target.value = '';
                          if (file) void readRosterFile(file);
                        }}
                      />
                      <Button loading={rosterBusy} onClick={() => rosterInputRef.current?.click()}>
                        {translateUI("Nhập danh sách CSV")}
                      </Button>
                    </>}
                    <Button type="primary" disabled={currentClass.isDeleted} onClick={() => setIsAddMemberOpen(true)}>{translateUI("Thêm sinh viên")}</Button>
                  </div>
                </div>

                {/* Members Table */}
                <div className="velica-table-container">
                  <RecordTable embedded
                    dataSource={filteredMembers}
                    columns={memberColumns}
                    rowKey="id"
                    loading={loading}
                    pagination={{
                      defaultPageSize: 8,
                      showSizeChanger: true,
                      pageSizeOptions: ['8', '15', '25', '50'],
                      showTotal: (total, [first, last]) => translateUI("Hiển thị {first}–{last} / {total} thành viên", { first, last, total }),
                    }}
                    scroll={{ x: 620 }}
                  />
                </div>
              </div>
            ),
          },
      {
        key: 'syllabus',
        label: (
          <span className="d-inline-flex items-center gap-1 font-semibold">
            <BookOpen size={15} />{" " + translateUI("Đề cương")}</span>
        ),
        children: (
          <div>
            <SyllabusView
              syllabus={syllabi.find((s) => s.id === currentClass?.syllabusId) ?? null}
              classData={currentClass}
              editable={!currentClass.isDeleted}
              canChangeSyllabus={classAssessments.length === 0}
              onSyllabusUpdated={() => loadData()}
              onChangeSyllabus={() => {
                classForm.setFieldsValue(currentClass);
                setIsEditClassOpen(true);
              }}
            />
          </div>
        ),
      },
    ]}
      />

      {/* =====================================================================
          15. Drawer: Chi tiết Thống kê Học tập Cá nhân Sinh viên
          ===================================================================== */}
      <Drawer
        title={
          <div>
            <div className="velica-drawer-title">
              {translateUI("Hồ sơ Học tập & Thống kê CLO Cá nhân")}
            </div>
            <div className="velica-drawer-subtitle">
              {selectedStudentStats?.member.fullName}
            </div>
          </div>
        }
        open={isStudentStatsDrawerOpen}
        onClose={() => setIsStudentStatsDrawerOpen(false)}
        width="min(560px, 100vw)"
      >
        {selectedStudentStats && <LearnerProgress learner={selectedStudentStats.progress} threshold={selectedStudentStats.cloThreshold} />}
      </Drawer>

      {/* =====================================================================
          11. Drawer: Thêm Sinh viên vào Lớp
          ===================================================================== */}
      <Drawer
        title={
          <div>
            <div className="velica-drawer-title">{translateUI("Thêm thành viên vào lớp học")}</div>
            <div className="velica-drawer-subtitle">
              {translateUI("Nhập email tài khoản sinh viên đã có sẵn để ghi danh vào lớp.")}
            </div>
          </div>
        }
        open={isAddMemberOpen} forceRender
        onClose={() => setIsAddMemberOpen(false)}
        width="min(460px, 100vw)"
        extra={
          <Space>
            <Button onClick={() => setIsAddMemberOpen(false)}>{translateUI("Hủy")}</Button>
            <Button type="primary" onClick={handleAddMember} className="velica-btn-primary">
              {translateUI("Thêm vào lớp")}
            </Button>
          </Space>
        }
      >
        <Alert
          type="info"
          showIcon
          className="mb-3"
          message={translateUI("Hệ thống tự động tra cứu họ tên từ tài khoản sinh viên đã đăng ký và không tự tạo tài khoản mới.")}
        />
        <Form
          form={memberForm}
          layout="vertical"
          initialValues={{ role: 'STUDENT' }}
          className="velica-drawer-form"
        >
          <Form.Item
            name="email"
            label={translateUI("Email tài khoản sinh viên (@{domain})", { domain: APP_CONFIG.schoolEmailDomain })}
            rules={[
              { required: true, message: translateUI("Vui lòng nhập email") },
              { type: 'email', message: translateUI("Email không đúng định dạng") },
            ]}
          >
            <Input placeholder={translateUI("Vd: minh.nv@{domain}", { domain: APP_CONFIG.schoolEmailDomain })} />
          </Form.Item>
        </Form>
      </Drawer>

      {/* =====================================================================
          9. Drawer: Chỉnh sửa thông tin Lớp học
          ===================================================================== */}
      <Drawer
        title={
          <div>
            <div className="velica-drawer-title">{translateUI("Chỉnh sửa thông tin lớp học")}</div>
            <div className="velica-drawer-subtitle">
              {translateUI("Cập nhật mã lớp và đề cương liên kết.")}
            </div>
          </div>
        }
        open={isEditClassOpen} forceRender
        onClose={() => setIsEditClassOpen(false)}
        width="min(460px, 100vw)"
        extra={
          <Space>
            <Button onClick={() => setIsEditClassOpen(false)}>{translateUI("Hủy")}</Button>
            <Button type="primary" onClick={handleSaveClassUpdate} className="velica-btn-primary">{translateUI("Lưu thay đổi")}</Button>
          </Space>
        }
      >
        <Alert
          type="warning"
          showIcon
          className="mb-3"
          message={translateUI("Lưu ý nghiệp vụ khảo thí khi điều chỉnh lớp học:")}
          description={
            <>
              {translateUI('Lớp có {students} sinh viên và {assessments} bài kiểm tra.', {
                students: members.length, assessments: classAssessments.length,
              })}{' '}
              {translateUI('Việc đổi Mã lớp hoặc Đề cương môn học (Syllabus) sẽ tác động trực tiếp đến phân quyền làm bài của sinh viên và ma trận chuẩn đầu ra CLO.')}
            </>
          }
        />

        <Form form={classForm} layout="vertical" className="velica-drawer-form">
          <Form.Item
            name="code"
            label={translateUI("Mã lớp học phần")}
            rules={[{ required: true, message: translateUI("Vui lòng nhập mã lớp") }]}
          >
            <Input placeholder="Vd: SE301.P01" maxLength={24} />
          </Form.Item>

          <Form.Item
            name="name"
            label={translateUI("Tên lớp học phần")}
            rules={[{ required: true, message: translateUI("Vui lòng nhập tên lớp") }]}
          >
            <Input placeholder={translateUI("Vd: Kiến Trúc Phần Mềm - Nhóm 01")} />
          </Form.Item>

          <Form.Item
            name="syllabusId"
            label={translateUI("Đề cương môn học liên kết")}
            rules={[{ required: true, message: translateUI("Vui lòng chọn đề cương") }]}
            extra={classAssessments.length > 0
              ? translateUI("Không thể đổi đề cương khi lớp đã có bài đánh giá.")
              : undefined}
          >
            <Select placeholder={translateUI("Chọn đề cương môn học")} disabled={classAssessments.length > 0}>
              {syllabi.map((syl) => (
                <Select.Option key={syl.id} value={syl.id}>
                  {syl.name} ({syl.code})
                </Select.Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item name="description" label={translateUI("Mô tả lớp học")}>
            <Input.TextArea rows={3} placeholder={translateUI("Mô tả mục tiêu và đối tượng của lớp học phần...")} />
          </Form.Item>
        </Form>
      </Drawer>


    </div>
  );
};
