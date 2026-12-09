import React, { useState, useEffect, useCallback, useMemo } from 'react';
import dayjs from 'dayjs';
import {
  Table,
  Button,
  Space,
  Typography,
  Tag,
  message,
  Modal,
  Drawer,
  Tooltip,
  Select,
} from 'antd';
import {
  Plus,
  Trash2,
  Award,
  History,
  TrendingUp,
  FileCheck,
  Clock,
  BookOpen,
} from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { assessmentService, classService } from '../../../api/services';
import { Assessment, ClassRoom, AuditLogItem } from '../../../interfaces/velica.interfaces';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';
import { StatusBadge } from '../../../components/velica/StatusBadge/StatusBadge';
import { assessmentDetailPath, AssessmentRowActions } from './components/AssessmentRowActions';
import { FilterBar } from '../../../components/velica/FilterBar/FilterBar';
import { ASSESSMENT_STATUS } from '../../../constants/assessmentConstants';

const { Title, Text } = Typography;

export const AssessmentList: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClassId = searchParams.get('classId');
  const queryAuditId = searchParams.get('auditAsmId');

  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [classes, setClasses] = useState<ClassRoom[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState<string | undefined>(queryClassId || undefined);
  const [statusFilter, setStatusFilter] = useState<string | undefined>(undefined);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(8);

  // Audit Trail Drawer State
  const [auditDrawerAsm, setAuditDrawerAsm] = useState<Assessment | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [loadingAudit, setLoadingAudit] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [asmData, clsData] = await Promise.all([
        assessmentService.getAll(),
        classService.getAll(),
      ]);
      setAssessments(asmData);
      setClasses(clsData);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (queryClassId) {
      setClassFilter(queryClassId);
    }
  }, [queryClassId]);

  const openAuditDrawer = useCallback(async (asm: Assessment) => {
    setAuditDrawerAsm(asm);
    setLoadingAudit(true);
    setAuditLogs([]);
    try {
      setAuditLogs(await assessmentService.getAuditTrail(asm.id));
    } catch (cause) {
      message.error(cause instanceof Error ? cause.message : 'Không thể tải nhật ký đề thi.');
    } finally {
      setLoadingAudit(false);
    }
  }, []);

  const handleCloseAuditDrawer = () => {
    setAuditDrawerAsm(null);
    if (searchParams.has('auditAsmId')) {
      searchParams.delete('auditAsmId');
      setSearchParams(searchParams, { replace: true });
    }
  };

  useEffect(() => {
    if (queryAuditId && assessments.length > 0) {
      const match = assessments.find((a) => a.id === queryAuditId);
      if (match) {
        openAuditDrawer(match);
      }
    }
  }, [queryAuditId, assessments, openAuditDrawer]);

  const handleDelete = (id: string) => Modal.confirm({
    title: 'Xóa đề nháp?', okText: 'Xóa đề nháp', cancelText: 'Hủy', okButtonProps: { danger: true },
    onOk: async () => {
      try {
        await assessmentService.delete(id);
        message.success('Đã xóa đề nháp.');
        await loadData();
      } catch (cause) { message.error(cause instanceof Error ? cause.message : 'Không thể xóa đề nháp.'); }
    },
  });

  const handleDuplicate = async (id: string) => {
    try { navigate(assessmentDetailPath(await assessmentService.duplicate(id))); }
    catch (cause) { message.error(cause instanceof Error ? cause.message : 'Không thể nhân bản đề.'); }
  };

  const filteredAssessments = useMemo(() => {
    return assessments.filter((a) => {
      const matchesSearch =
        a.title.toLowerCase().includes(search.toLowerCase()) ||
        (a.className && a.className.toLowerCase().includes(search.toLowerCase()));
      const matchesStatus = !statusFilter || a.status === statusFilter;
      const matchesClass =
        !classFilter || a.classId === classFilter || (a.className && a.className.includes(classFilter));
      return matchesSearch && matchesStatus && matchesClass;
    });
  }, [assessments, search, statusFilter, classFilter]);

  const columns = [
    {
      title: 'STT',
      key: 'stt',
      width: 60,
      align: 'center' as const,
      render: (_: unknown, __: unknown, idx: number) => (
        <span className="font-semibold text-xs text-secondary-color">
          #{(page - 1) * pageSize + idx + 1}
        </span>
      ),
    },
    {
      title: 'Tên đề thi & Bài kiểm tra',
      dataIndex: 'title',
      key: 'title',
      ellipsis: true,
      render: (title: string, record: Assessment) => (
        <div className="overflow-hidden min-w-0">
          <Tooltip title={`${title} (Bấm để xem chi tiết cấu hình và câu hỏi đề thi)`} placement="topLeft">
            <span
              onClick={() => navigate(assessmentDetailPath(record))}
              className="velica-cell-title velica-table-cell-ellipsis cursor-pointer hover:text-brand-color d-block truncate font-semibold"
            >
              {title}
            </span>
          </Tooltip>
          <span className="velica-cell-desc-single text-xs text-muted-color d-block truncate">
            {record.totalQuestions} câu hỏi • {record.timeLimitMinutes > 0 ? `${record.timeLimitMinutes} phút` : 'Tự do'}
          </span>
        </div>
      ),
    },
    {
      title: 'Lớp học phần',
      dataIndex: 'className',
      key: 'className',
      width: 140,
      ellipsis: true,
      render: (clsName: string, record: Assessment) => (
        <Tooltip title={`Bấm để mở Lớp ${clsName ?? 'Chưa có tên lớp'}`} placement="topLeft">
          <Tag
            color="blue"
            className="cursor-pointer font-semibold text-xs m-0 velica-table-cell-ellipsis hover:opacity-80"
            style={{ maxWidth: 125 }}
            onClick={() => navigate(`/teacher/classes/${record.classId}`)}
          >
            {clsName ?? 'Chưa có tên lớp'}
          </Tag>
        </Tooltip>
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
      title: 'Trọng số',
      dataIndex: 'weight',
      key: 'weight',
      width: 80,
      render: (w: number) => <span className="velica-cell-weight">{w}%</span>,
    },
    {
      title: 'Thời gian mở đề',
      dataIndex: 'startTime',
      key: 'startTime',
      width: 135,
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
      width: 145,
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
      width: 120,
      render: (status: string) => <StatusBadge status={status} />,
    },
    {
      title: 'Thao tác',
      key: 'action',
      width: 150,
      align: 'right' as const,
      render: (_: unknown, record: Assessment) => <AssessmentRowActions assessment={record}
        onAudit={() => void openAuditDrawer(record)} onDelete={() => handleDelete(record.id)} onDuplicate={() => void handleDuplicate(record.id)} />,
    },
  ];

  return (
    <div className="animate-fade-in">
      {/* Top Academic Modern SaaS Header */}
      <div className="velica-page-header">
        <div className="velica-page-header-start">
          <h2 className="velica-page-title">
            Đề thi và bài đánh giá
          </h2>
        </div>

        <div className="velica-page-header-end">
          <Button
            type="primary"
            icon={<Plus size={16} />}
            onClick={() => navigate(ROUTE_PATHS.TEACHER.ASSESSMENT_BUILDER)}
            className="velica-btn-primary"
          >
            Tạo đề thi
          </Button>
        </div>
      </div>

      <FilterBar
        placeholder="Tìm kiếm theo tiêu đề bài kiểm tra..."
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        hasActiveFilters={Boolean(classFilter || statusFilter)}
        onClearFilters={() => {
          setClassFilter(undefined);
          setStatusFilter(undefined);
          setSearchParams({});
          setPage(1);
        }}
      >
        <Select
          allowClear
          placeholder="Lọc theo Lớp học phần"
          className="w-240"
          value={classFilter}
          onChange={(val) => {
            setClassFilter(val);
            setPage(1);
            if (val) setSearchParams({ classId: val });
            else setSearchParams({});
          }}
        >
          {classes.map((cls) => (
            <Select.Option key={cls.id} value={cls.id}>
              {cls.code} - {cls.name}
            </Select.Option>
          ))}
        </Select>

        <Select
          allowClear
          placeholder="Lọc theo Trạng thái"
          className="w-180"
          value={statusFilter}
          onChange={(val) => {
            setStatusFilter(val);
            setPage(1);
          }}
        >
          <Select.Option value={ASSESSMENT_STATUS.PUBLISHED}>Đã xuất bản</Select.Option>
          <Select.Option value={ASSESSMENT_STATUS.DRAFT}>Bản nháp</Select.Option>
          <Select.Option value={ASSESSMENT_STATUS.CLOSED}>Đã kết thúc</Select.Option>
        </Select>
      </FilterBar>

      <div className="velica-table-container">
        <Table
          dataSource={filteredAssessments}
          columns={columns}
          rowKey="id"
          loading={loading}
          pagination={{
            current: page,
            pageSize: pageSize,
            showSizeChanger: true,
            pageSizeOptions: ['8', '15', '25', '50'],
            showTotal: (total, range) => `Hiển thị ${range[0]}-${range[1]} / ${total} đề thi`,
            onChange: (p, ps) => {
              setPage(p);
              setPageSize(ps);
            },
          }}
          scroll={{ x: 1080 }}
        />
      </div>

      {/* Slide-over Audit Trail Drawer */}
      <Drawer
        title={
          <div>
            <div className="d-flex items-center gap-2">
              <History size={18} className="text-brand-color" />
              <span className="font-bold text-base">Nhật ký Hoạt động Đề thi</span>
            </div>
            {auditDrawerAsm && (
              <div className="text-xs text-muted-color mt-0.5">
                {auditDrawerAsm.title} ({auditDrawerAsm.id})
              </div>
            )}
          </div>
        }
        open={Boolean(auditDrawerAsm)}
        onClose={handleCloseAuditDrawer}
        width={880}
        style={{ maxWidth: '96vw' }}
        destroyOnClose
      >
        {auditDrawerAsm && (
          <div>
            <div className="p-3 bg-slate-50 rounded-xl mb-3 border border-slate-200/80">
              <div className="text-xs text-slate-600 lh-base">
                Ghi nhận toàn bộ thao tác khởi tạo, chỉnh sửa cấu hình ma trận câu hỏi, thiết lập quy chế phòng thi và xuất bản đề thi nhằm bảo đảm tính minh bạch và toàn vẹn của kỳ thi.
              </div>
            </div>

            <Table
              dataSource={auditLogs}
              loading={loadingAudit}
              rowKey="id"
              pagination={{ pageSize: 8, showSizeChanger: true }}
              size="middle"
              scroll={{ x: 800 }}
              columns={[
                {
                  title: 'STT',
                  key: 'stt',
                  width: 55,
                  align: 'center' as const,
                  render: (_: unknown, __: unknown, idx: number) => (
                    <span className="font-semibold text-xs text-slate-400">#{idx + 1}</span>
                  ),
                },
                {
                  title: 'Thời gian',
                  dataIndex: 'timestamp',
                  key: 'timestamp',
                  width: 140,
                  render: (ts: string) => {
                    const d = dayjs(ts);
                    return (
                      <div>
                        <div className="font-medium text-xs text-slate-800">
                          {d.isValid() ? d.format('DD/MM/YYYY') : ts}
                        </div>
                        <div className="text-3xs text-slate-400 font-mono">
                          {d.isValid() ? d.format('HH:mm:ss') : ''}
                        </div>
                      </div>
                    );
                  },
                },
                {
                  title: 'Người thực hiện',
                  dataIndex: 'userName',
                  key: 'userName',
                  width: 160,
                  render: (name: string, record: AuditLogItem) => (
                    <div>
                      <span className="font-semibold text-xs text-slate-900 d-block">{name}</span>
                      <Tag color="default" className="text-3xs m-0 border-slate-200 bg-slate-100 text-slate-600 font-normal">
                        {record.userRole}
                      </Tag>
                    </div>
                  ),
                },
                {
                  title: 'Hành động',
                  dataIndex: 'action',
                  key: 'action',
                  width: 155,
                  render: (act: string) => {
                    const actionMap: Record<string, { label: string; color: string }> = {
                      PUBLISH_ASSESSMENT: { label: 'Xuất bản đề thi', color: 'success' },
                      UPDATE_ASSESSMENT: { label: 'Cập nhật đề nháp', color: 'processing' },
                      UPDATE_SETTINGS: { label: 'Cấu hình quy chế', color: 'processing' },
                      UPDATE_QUESTIONS: { label: 'Cập nhật câu hỏi', color: 'warning' },
                      CREATE_ASSESSMENT: { label: 'Khởi tạo đề thi', color: 'default' },
                      LOCK_ASSESSMENT: { label: 'Khóa đề thi', color: 'error' },
                    };
                    const mapped = actionMap[act] || { label: act, color: 'default' };
                    return (
                      <div>
                        <Tag color={mapped.color} className="text-xs font-medium m-0">
                          {mapped.label}
                        </Tag>
                        <div className="text-3xs text-slate-400 font-mono mt-0.5">{act}</div>
                      </div>
                    );
                  },
                },
                {
                  title: 'Nội dung chi tiết thay đổi',
                  dataIndex: 'details',
                  key: 'details',
                  render: (details: string) => (
                    <span className="text-xs text-slate-700 lh-base d-block" style={{ wordBreak: 'break-word', whiteSpace: 'normal' }}>
                      {details}
                    </span>
                  ),
                },
                {
                  title: 'Địa chỉ IP',
                  dataIndex: 'ipAddress',
                  key: 'ipAddress',
                  width: 110,
                  align: 'center' as const,
                  render: (ip: string) => <span className="font-mono text-2xs text-slate-400">{ip}</span>,
                },
              ]}
            />
          </div>
        )}
      </Drawer>

    </div>
  );
};
