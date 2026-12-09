import React, { useState, useEffect } from 'react';
import {
  Table,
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
  Tooltip as AntdTooltip,
} from 'antd';
import { ProgressBar as BsProgressBar } from 'react-bootstrap';
import {
  UserPlus,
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
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();

  // Core Data States
  const [currentClass, setCurrentClass] = useState<ClassRoom | null>(null);
  const [syllabi, setSyllabi] = useState<Syllabus[]>([]);
  const [members, setMembers] = useState<ClassMember[]>([]);
  const [rosterPreview, setRosterPreview] = useState<Awaited<ReturnType<typeof classService.previewRoster>>>();
  const [rosterBusy, setRosterBusy] = useState(false);
  const [classAssessments, setClassAssessments] = useState<Assessment[]>([]);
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
  const activeTabKey = rawTab === 'gradebook' || (!rawTab && isGradebookRoute) ? 'analytics' : (rawTab || 'overview');
  const analyticsSubView = rawSubView === 'COMPARATIVE' && searchParams.get('focus') === 'clo' ? 'CLO' :
    rawSubView ?? (isGradebookRoute ? 'GRADEBOOK' : 'COMPARATIVE');
  const [memberSearch, setMemberSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  const handleTabChange = (key: string) => setSearchParams((current) => {
    const next = new URLSearchParams(current);
    next.set('tab', key === 'gradebook' ? 'analytics' : key);
    if (key === 'gradebook') next.set('subView', 'GRADEBOOK');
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
      title: 'Xác nhận xóa Đề thi?',
      content: 'Bạn có chắc chắn muốn xóa đề thi này không? Dữ liệu bài làm chưa hoàn tất có thể bị ảnh hưởng.',
      okText: 'Xóa đề thi',
      okButtonProps: { danger: true },
      cancelText: 'Hủy',
      onOk: async () => {
        await assessmentService.delete(asmId);
        message.success('Đã xóa đề thi.');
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
      message.success('Cập nhật thông tin lớp học thành công!');
      setIsEditClassOpen(false);
      loadData();
    } catch {
      // validation error
    }
  };

  // =========================================================================
  // 10. Delete Class (Soft Delete if has data)
  // =========================================================================
  const handleDeleteClass = () => {
    if (!currentClass) return;
    Modal.confirm({
      title: `Lưu trữ lớp "${currentClass.name}"?`,
      content: 'Lớp sẽ giữ lịch sử học tập và có thể được khôi phục.',
      okText: 'Lưu trữ', cancelText: 'Hủy',
      onOk: async () => {
        try {
          await classService.deleteClass(currentClass.id);
          navigate(ROUTE_PATHS.TEACHER.CLASSES);
        } catch (cause) {
          message.error(cause instanceof Error ? cause.message : 'Không thể lưu trữ lớp.');
          throw cause;
        }
      },
    });
  };

  const handleRestoreClass = async () => {
    if (!currentClass) return;
    await classService.restoreClass(currentClass.id);
    message.success(`Đã khôi phục lớp học "${currentClass.code}" thành công!`);
    loadData();
  };

  // =========================================================================
  // 11. Create Class Members
  // =========================================================================
  const handleAddMember = async () => {
    try {
      const values = await memberForm.validateFields();
      if (!id) return;
      await classService.addMember({
        classId: id,
        userId: '',
        fullName: values.fullName,
        email: values.email,
        role: 'STUDENT',
        isBanned: false,
        isGlobalBanned: false,
        isDeleted: false,
        submissionCount: 0,
        averageScore: undefined,
      });
      message.success(`Đã thêm thành viên ${values.fullName} vào lớp học.`);
      setIsAddMemberOpen(false);
      memberForm.resetFields();
      loadData();
    } catch {
      // validation error
    }
  };

  // =========================================================================
  const handleDeleteMember = (member: ClassMember) => {
    Modal.confirm({
      title: `Ngừng tư cách thành viên của "${member.fullName}"?`,
      content: 'Lịch sử học tập và các bài nộp sẽ được giữ lại.',
      okText: 'Ngừng tư cách', cancelText: 'Hủy',
      onOk: async () => {
        try {
          await classService.removeMember(member.id);
          loadData();
        } catch (cause) {
          message.error(cause instanceof Error ? cause.message : 'Không thể ngừng tư cách thành viên.');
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
      message.error(cause instanceof Error ? cause.message : 'Không thể đọc danh sách lớp.');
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
      message.success(`Đã ghi danh ${count} sinh viên.`);
      await loadData();
    } catch (cause) {
      message.error(cause instanceof Error ? cause.message : 'Không thể ghi danh.');
    } finally {
      setRosterBusy(false);
    }
  };

  const handleRestoreMember = async (memberId: string) => {
    await classService.restoreMember(memberId);
    message.success('Đã khôi phục thành viên thành công!');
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
      message.error(cause instanceof Error ? cause.message : 'Không thể mở tiến độ sinh viên.');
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
      title: 'STT',
      key: 'stt',
      width: 60,
      align: 'center' as const,
      render: (_: unknown, __: unknown, idx: number) => (
        <span className="font-semibold text-xs text-secondary-color">#{idx + 1}</span>
      ),
    },
    {
      title: 'Sinh viên & Email',
      key: 'student',
      width: 280,
      render: (_: unknown, record: ClassMember) => (
        <div className="velica-cell-user">
          <Avatar className="velica-avatar-brand">
            {record.fullName.split(' ').pop()?.[0] || 'S'}
          </Avatar>
          <div style={{ minWidth: 0, overflow: 'hidden' }}>
            <div className="d-flex items-center gap-2">
              <AntdTooltip title={record.fullName}>
                <Text strong className="velica-cell-title text-truncate" style={{ maxWidth: 200 }}>
                  {record.fullName}
                </Text>
              </AntdTooltip>
            </div>
            <AntdTooltip title={record.email}>
              <span className="velica-cell-email text-truncate" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, maxWidth: 220, fontSize: 12, color: '#64748B' }}>
                <Mail size={12} /> {record.email}
              </span>
            </AntdTooltip>
          </div>
        </div>
      ),
    },
    {
      title: 'Trạng thái',
      key: 'status',
      width: 160,
      render: (_: unknown, record: ClassMember) => {
        if (record.isDeleted) {
          return <Tag color="default">Đã xóa mềm</Tag>;
        }
        if (record.isBanned) {
          return <Tag color="error">Đình chỉ lớp này</Tag>;
        }
        return <Tag color="success">Bình thường</Tag>;
      },
    },
    {
      title: 'Thao tác',
      key: 'action',
      width: 170,
      fixed: 'right' as const,
      align: 'right' as const,
      render: (_: unknown, record: ClassMember) => {
        return (
          <Space size="small">
            {!record.isDeleted ? (
              <>


                {/* Delete Member (#14 Soft delete if has test data) */}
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
                Khôi phục
              </Button>
            )}
          </Space>
        );
      },
    },
  ];

  // Table Columns: Class Assessments (#8 View Class Assessments - Optimized like AssessmentList)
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
      title: 'Tên đề thi & Bài kiểm tra',
      dataIndex: 'title',
      key: 'title',
      ellipsis: true,
      render: (title: string, record: Assessment) => (
        <div className="overflow-hidden min-w-0">
          <AntdTooltip title={`${title} (Bấm để xem chi tiết cấu hình và câu hỏi đề thi)`} placement="topLeft">
            <span
              onClick={() => navigate(assessmentDetailPath(record, true))}
              className="velica-cell-title velica-table-cell-ellipsis cursor-pointer hover:text-brand-color d-block truncate font-semibold"
            >
              {title}
            </span>
          </AntdTooltip>
          <span className="velica-cell-desc-single text-xs text-muted-color d-block truncate">
            {record.totalQuestions} câu hỏi • {record.timeLimitMinutes > 0 ? `${record.timeLimitMinutes} phút` : 'Tự do'}
          </span>
        </div>
      ),
    },
    {
      title: 'Hình thức',
      dataIndex: 'type',
      key: 'type',
      width: 120,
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
      title: 'Trọng số HP',
      dataIndex: 'weight',
      key: 'weight',
      width: 90,
      align: 'center' as const,
      render: (weight: number) => <span className="velica-cell-weight">{weight}%</span>,
    },
    {
      title: 'Thời gian mở đề',
      dataIndex: 'startTime',
      key: 'startTime',
      width: 140,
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
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      width: 125,
      render: (status: string) => <StatusBadge status={status} size="sm" />,
    },
    {
      title: 'Thao tác',
      key: 'action',
      width: 150,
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
          <span className="velica-cell-desc">Mã: {record.questionId} | {record.totalAttempts} sinh viên đã làm</span>
        </div>
      ),
    },
    {
      title: 'Mức độ Bloom',
      dataIndex: 'difficulty',
      key: 'difficulty',
      width: 130,
      render: (diff: string) => {
        if (diff === 'EASY') return <Tag color="green">Nhớ (Dễ)</Tag>;
        if (diff === 'MEDIUM') return <Tag color="blue">Hiểu (TB)</Tag>;
        if (diff === 'HARD') return <Tag color="orange">Vận dụng (Khó)</Tag>;
        return <Tag color="purple">Phân tích (Cực khó)</Tag>;
      },
    },
    {
      title: 'Tỷ lệ trả lời đúng',
      dataIndex: 'correctRate',
      key: 'correctRate',
      width: 160,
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
      width: 110,
      render: (secs: number) => <span>{secs}s</span>,
    },
    {
      title: 'Chỉ số phân biệt (D)',
      dataIndex: 'discriminationIndex',
      key: 'discriminationIndex',
      width: 140,
      render: (idx: number) => (
        <span className={idx >= 0.4 ? 'font-semibold text-success-color' : 'font-semibold text-warning-color'}>
          {idx.toFixed(2)} (Rất tốt)
        </span>
      ),
    },
    {
      title: 'Tỷ lệ chấp nhận (Acceptance)',
      dataIndex: 'recommendation',
      key: 'recommendation',
      width: 160,
      render: (rec: string) => {
        if (rec === 'OK') return <Tag color="success">Đạt chuẩn khảo thí</Tag>;
        if (rec === 'TOO_EASY') return <Tag color="warning">Quá dễ (P &gt; 0.90)</Tag>;
        return <Tag color="error">Cần xem lại phương án</Tag>;
      },
    },
  ];

  const activeMembersCount = members.filter((m) => !m.isDeleted).length;

  if (!currentClass) return <Alert type={loading ? 'info' : 'warning'} message={loading ? 'Đang tải lớp học…' : 'Không tìm thấy lớp học.'} />;

  return (
    <div className="animate-fade-in">
      <Modal title="Xem trước danh sách ghi danh" open={Boolean(rosterPreview)} onCancel={() => setRosterPreview(undefined)}
        onOk={() => void confirmRoster()} okText="Ghi danh" cancelText="Hủy" confirmLoading={rosterBusy}
        okButtonProps={{ disabled: !rosterPreview?.length || rosterPreview.some((row) => Boolean(row.error)) }}>
        <Table rowKey="line" size="small" dataSource={rosterPreview ?? []} columns={[
          { title: 'Dòng', dataIndex: 'line' }, { title: 'Email', dataIndex: 'email' },
          { title: 'Sinh viên', dataIndex: 'name' },
          { title: 'Kiểm tra', dataIndex: 'error', render: (error?: string) => error ?? 'Hợp lệ' },
        ]} />
      </Modal>
      {/* Back button */}
      <DetailHeading title={currentClass.name} backTo={ROUTE_PATHS.TEACHER.CLASSES} backLabel="Về danh sách lớp"
        metadata={<>
          <Tag color="blue">{currentClass.code}</Tag>
          <Text type="secondary">{activeMembersCount} sinh viên</Text>
          {currentClass.joinCode && <Text type="secondary">Mã tham gia <Text copyable code>{currentClass.joinCode}</Text></Text>}
          {currentClass.isDeleted && <Tag>Đã lưu trữ</Tag>}
        </>}
        actions={currentClass.isDeleted ? <Button type="primary" onClick={handleRestoreClass}>Khôi phục lớp</Button>
          : <ActionMenu label="Quản lý lớp" items={[
            { key: 'edit', label: 'Sửa lớp', onClick: handleOpenEditClass },
            { key: 'archive', label: 'Lưu trữ lớp', danger: true, onClick: handleDeleteClass },
          ]} />} />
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
                <BookOpen size={15} /> Bài đánh giá
              </span>
            ),
            children: (
              <div>
                <Card size="small" title={`Bài đánh giá · ${classAssessments.length}`} extra={!currentClass.isDeleted &&
                  <Button type="primary" size="small" onClick={() => navigate(ROUTE_PATHS.TEACHER.ASSESSMENT_BUILDER +
                    '?classId=' + encodeURIComponent(currentClass.id) + '&from=class')}>Tạo đề thi</Button>}>
                  <div className="velica-table-container">
                    <Table
                      dataSource={classAssessments}
                      columns={assessmentColumns}
                      rowKey="id"
                      pagination={{
                        pageSize: 8,
                        showSizeChanger: true,
                        pageSizeOptions: ['8', '15', '25'],
                        showTotal: (total, range) => `Hiển thị ${range[0]}-${range[1]} / ${total} bài kiểm tra`,
                      }}
                      loading={loading}
                      scroll={{ x: 1000 }}
                    />
                  </div>
                </Card>
              </div>
            ),
          },
          {
            key: 'analytics',
            label: (
              <span className="d-inline-flex items-center gap-1 font-semibold">
                <BarChart3 size={15} /> Phân tích & Sổ điểm
              </span>
            ),
            children: (
              <div>
                <div className="mb-3">
                  <Segmented value={analyticsSubView} onChange={(nextSub) => {
                    setSearchParams((current) => {
                      const next = new URLSearchParams(current);
                      next.set('tab', 'analytics');
                      next.set('subView', nextSub);
                      next.delete('focus');
                      return next;
                    });
                  }} options={[
                    { label: 'Tổng quan', value: 'COMPARATIVE' },
                    { label: 'Chuẩn đầu ra', value: 'CLO' },
                    { label: 'Câu hỏi', value: 'PSYCHOMETRICS' },
                    { label: 'Sổ điểm', value: 'GRADEBOOK' },
                  ]} />
                </div>
                {analyticsSubView === 'GRADEBOOK' && (
                  <ClassGradebookTab
                    currentClass={currentClass}
                  />
                )}

                {analyticsSubView !== 'GRADEBOOK' && <ClassAnalyticsPanel key={currentClass.id}
                  classId={currentClass.id} classCode={currentClass.code} itemView={analyticsSubView === 'PSYCHOMETRICS'} outcomeView={analyticsSubView === 'CLO'} />}
              </div>
            ),
          },
          {
            key: 'members',
            label: (
              <span className="d-inline-flex items-center gap-1 font-semibold">
                <Users size={15} /> Thành viên ({filteredMembers.length})
              </span>
            ),
            children: (
              <div>
                {/* Member Toolbar */}
                <div className="velica-filter-toolbar">
                  <div className="velica-filter-search">
                    <FilterBar
                      placeholder="Tìm theo tên hoặc email sinh viên..."
                      onSearchChange={setMemberSearch}
                    />
                  </div>

                  <div className="d-flex items-center gap-2 flex-wrap">
                    <Select
                      value={statusFilter}
                      onChange={setStatusFilter}
                      className="w-180"
                      options={[
                        { label: 'Tất cả trạng thái', value: 'ALL' },
                        { label: 'Bình thường', value: 'NORMAL' },
                        { label: 'Đình chỉ lớp này', value: 'CLASS_BANNED' },
                        { label: 'Đã xóa mềm', value: 'SOFT_DELETED' },
                      ]}
                    />

<Button type="primary" icon={<UserPlus size={15} />} disabled={currentClass.isDeleted} onClick={() => setIsAddMemberOpen(true)}>Thêm sinh viên</Button>
                  </div>
                </div>

                {/* Members Table */}
                <div className="velica-table-container">
                  <label className="btn btn-outline-secondary mb-3">
                    Nhập danh sách CSV
                    <input type="file" accept=".csv,text/csv" aria-label="Nhập danh sách sinh viên CSV"
                      className="visually-hidden" disabled={rosterBusy} onChange={(event) => {
                        const file = event.target.files?.[0];
                        event.target.value = '';
                        if (file) void readRosterFile(file);
                      }} />
                  </label>
                  <Table
                    dataSource={filteredMembers}
                    columns={memberColumns}
                    rowKey="id"
                    loading={loading}
                    pagination={{
                      pageSize: 8,
                      showSizeChanger: true,
                      pageSizeOptions: ['8', '15', '25', '50'],
                      showTotal: (total, range) => `Hiển thị ${range[0]}-${range[1]} / ${total} thành viên`,
                    }}
                    scroll={{ x: 680 }}
                  />
                </div>
              </div>
            ),
          },
      {
        key: 'syllabus',
        label: (
          <span className="d-inline-flex items-center gap-1 font-semibold">
            <BookOpen size={15} /> Đề cương
          </span>
        ),
        children: (
          <div>
            <SyllabusView
              syllabus={syllabi.find((s) => s.id === currentClass?.syllabusId) ?? null}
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
    ]}
      />

      {/* =====================================================================
          15. Drawer: Chi tiết Thống kê Học tập Cá nhân Sinh viên
          ===================================================================== */}
      <Drawer
        title={
          <div>
            <div className="velica-drawer-title">
              Hồ sơ Học tập & Thống kê CLO Cá nhân
            </div>
            <div className="velica-drawer-subtitle">
              {selectedStudentStats?.member.fullName}
            </div>
          </div>
        }
        open={isStudentStatsDrawerOpen}
        onClose={() => setIsStudentStatsDrawerOpen(false)}
        width={560}
      >
        {selectedStudentStats && <LearnerProgress learner={selectedStudentStats.progress} />}
      </Drawer>

      {/* =====================================================================
          11. Drawer: Thêm Sinh viên vào Lớp
          ===================================================================== */}
      <Drawer
        title={
          <div>
            <div className="velica-drawer-title">Thêm thành viên vào lớp học</div>
            <div className="velica-drawer-subtitle">
              Cấp quyền truy cập học phần và làm bài kiểm tra.
            </div>
          </div>
        }
        open={isAddMemberOpen}
        onClose={() => setIsAddMemberOpen(false)}
        width={460}
        extra={
          <Space>
            <Button onClick={() => setIsAddMemberOpen(false)}>Hủy</Button>
            <Button type="primary" onClick={handleAddMember} className="velica-btn-primary">
              Thêm vào lớp
            </Button>
          </Space>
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
            label="Họ và tên"
            rules={[{ required: true, message: 'Vui lòng nhập họ và tên' }]}
          >
            <Input placeholder="Vd: Nguyễn Văn Minh" />
          </Form.Item>

          <Form.Item
            name="email"
            label="Email trường (@velica.edu.vn)"
            rules={[
              { required: true, message: 'Vui lòng nhập email' },
              { type: 'email', message: 'Email không đúng định dạng' },
            ]}
          >
            <Input placeholder="Vd: minh.nv@velica.edu.vn" />
          </Form.Item>
        </Form>
      </Drawer>

      {/* =====================================================================
          9. Drawer: Chỉnh sửa thông tin Lớp học
          ===================================================================== */}
      <Drawer
        title={
          <div>
            <div className="velica-drawer-title">Chỉnh sửa thông tin lớp học</div>
            <div className="velica-drawer-subtitle">
              Cập nhật mã lớp và đề cương liên kết.
            </div>
          </div>
        }
        open={isEditClassOpen}
        onClose={() => setIsEditClassOpen(false)}
        width={460}
        extra={
          <Space>
            <Button onClick={() => setIsEditClassOpen(false)}>Hủy</Button>
            <Button type="primary" onClick={handleSaveClassUpdate} className="velica-btn-primary">
              Lưu thay đổi
            </Button>
          </Space>
        }
      >
        <div className="p-3 bg-amber-50 border border-amber-200 rounded-3 mb-3 text-xs text-amber-900 leading-relaxed">
          <div className="font-bold d-flex items-center gap-1.5 mb-1 text-amber-950">
            <AlertTriangle size={14} className="text-amber-600" />
            Lưu ý nghiệp vụ khảo thí khi điều chỉnh lớp học:
          </div>
          Lớp học hiện có <strong>{members.length} sinh viên</strong> và <strong>{classAssessments.length} bài kiểm tra</strong>.
          Việc thay đổi <em>Mã lớp</em> hoặc <em>Đề cương môn học (Syllabus)</em> sẽ tác động trực tiếp đến phân quyền làm bài của sinh viên và ma trận chuẩn đầu ra CLO đã thiết lập.
        </div>

        <Form form={classForm} layout="vertical" className="velica-drawer-form">
          <Form.Item
            name="code"
            label="Mã lớp học phần"
            rules={[{ required: true, message: 'Vui lòng nhập mã lớp' }]}
          >
            <Input placeholder="Vd: SE301.P01" />
          </Form.Item>

          <Form.Item
            name="name"
            label="Tên lớp học phần"
            rules={[{ required: true, message: 'Vui lòng nhập tên lớp' }]}
          >
            <Input placeholder="Vd: Kiến Trúc Phần Mềm - Nhóm 01" />
          </Form.Item>

          <Form.Item
            name="syllabusId"
            label="Đề cương môn học liên kết"
            rules={[{ required: true, message: 'Vui lòng chọn đề cương' }]}
          >
            <Select placeholder="Chọn đề cương môn học">
              {syllabi.map((syl) => (
                <Select.Option key={syl.id} value={syl.id}>
                  {syl.name} ({syl.code})
                </Select.Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item name="description" label="Mô tả lớp học">
            <Input.TextArea rows={3} placeholder="Mô tả mục tiêu và đối tượng của lớp học phần..." />
          </Form.Item>
        </Form>
      </Drawer>


    </div>
  );
};
