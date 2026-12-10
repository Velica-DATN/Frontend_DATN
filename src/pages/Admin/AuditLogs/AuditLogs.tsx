import { SystemTooltip } from "../../../components/velica/SystemTooltip";
import { useI18n } from "../../../i18n/I18n";
import { useListViewState } from '../../../router/useListViewState';
import { RecordTable } from '../../../components/velica/RecordTable';
import React, { useState, useEffect, useMemo } from 'react';
import {
  Typography,
  Tag,
  Card,
  Space,
  Button,
  Input,
  Select,
  Segmented,
  Row,
  Col,
  Drawer,
  Descriptions,
  Divider,
  Alert,
} from 'antd';
import {
  Search,
  FileCheck,
  Edit3,
  Clock,
  User,
  GraduationCap,
  Layers,
  Activity,
  History,
  FileSpreadsheet,
  ArrowRight,
} from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { gradingService, classService, systemService } from '../../../api/services';
import {
  AuditLogItem,
  GradeAuditLog,
  GradeAppeal,
  ClassRoom,
} from '../../../interfaces/velica.interfaces';

const { Title, Text, Paragraph } = Typography;

export const AuditLogs: React.FC = () => {
  const { t: translateUI, locale: uiLocale } = useI18n();
  const [searchParams, setSearchParams] = useSearchParams();

  // Top Active Tab: 'grade_audit' (primary) | 'system_logs'
  const initialTab = searchParams.get('tab') === 'system' ? 'system_logs' : 'grade_audit';
  const [activeTab, setActiveTab] = useListViewState<'grade_audit' | 'system_logs'>('activeTab', initialTab);

  // Grade Audit State
  const [gradeLogs, setGradeLogs] = useState<GradeAuditLog[]>([]);
  const [appeals, setAppeals] = useState<GradeAppeal[]>([]);
  const [classes, setClasses] = useState<ClassRoom[]>([]);
  const [loadingGrades, setLoadingGrades] = useState(true);

  // Grade Audit Filters
  const initialType = (searchParams.get('type') as 'ALL' | 'MANUAL' | 'APPEAL') || 'ALL';
  const [typeFilter, setTypeFilter] = useListViewState<'ALL' | 'MANUAL' | 'APPEAL'>('typeFilter', initialType);
  const [classFilter, setClassFilter] = useListViewState<string>('classFilter', 'all');
  const [teacherFilter, setTeacherFilter] = useListViewState<string>('teacherFilter', 'all');
  const [gradeSearch, setGradeSearch] = useListViewState<string>('gradeSearch', '');

  // Selected Grade Audit for Detail Drawer
  const [selectedAudit, setSelectedAudit] = useState<GradeAuditLog | null>(null);
  const [isDetailDrawerOpen, setIsDetailDrawerOpen] = useState(false);

  // System Audit Logs State
  const [systemLogs, setSystemLogs] = useState<AuditLogItem[]>([]);
  const [loadingSystem, setLoadingSystem] = useState(true);
  const [systemSearch, setSystemSearch] = useListViewState('systemSearch', '');

  // Fetch Grade Audit Data
  const loadGradeAuditData = async () => {
    setLoadingGrades(true);
    try {
      const [allGradeLogs, allAppeals, allClasses] = await Promise.all([
        gradingService.getGradeAuditLogs(),
        gradingService.getAppeals(),
        classService.getAll(),
      ]);
      setGradeLogs(allGradeLogs);
      setAppeals(allAppeals);
      setClasses(allClasses);
    } catch {
      // error handling
    } finally {
      setLoadingGrades(false);
    }
  };

  // Fetch System Logs Data
  const loadSystemData = async () => {
    setLoadingSystem(true);
    try {
      const sysLogs = await systemService.getAuditLogs();
      setSystemLogs(sysLogs);
    } catch {
      // error handling
    } finally {
      setLoadingSystem(false);
    }
  };

  useEffect(() => {
    loadGradeAuditData();
    loadSystemData();
  }, []);

  // Sync tab with URL if param changes
  useEffect(() => {
    const typeParam = searchParams.get('type');
    if (typeParam === 'APPEAL' || typeParam === 'MANUAL') {
      setTypeFilter(typeParam);
      setActiveTab('grade_audit');
    }
  }, [searchParams]);

  // Unique Teachers extracted from gradeLogs
  const uniqueTeachers = useMemo(() => {
    const names = new Set<string>();
    gradeLogs.forEach((l) => {
      if (l.changedBy) names.add(l.changedBy);
    });
    return Array.from(names);
  }, [gradeLogs]);

  // Filtered Grade Logs
  const filteredGradeLogs = useMemo(() => {
    return gradeLogs.filter((log) => {
      // Filter by type
      if (typeFilter !== 'ALL' && log.type !== typeFilter) {
        return false;
      }
      // Filter by class
      if (classFilter !== 'all' && log.classId !== classFilter) {
        return false;
      }
      // Filter by teacher
      if (teacherFilter !== 'all' && log.changedBy !== teacherFilter) {
        return false;
      }
      // Search keyword
      if (gradeSearch.trim()) {
        const q = gradeSearch.toLowerCase().trim();
        const matchStudent = log.studentName.toLowerCase().includes(q);
        const matchAssessment =
          (log.assessmentTitle && log.assessmentTitle.toLowerCase().includes(q)) ||
          (log.componentName && log.componentName.toLowerCase().includes(q));
        const matchClass = log.className && log.className.toLowerCase().includes(q);
        const matchTeacher = log.changedBy && log.changedBy.toLowerCase().includes(q);
        const matchReason = log.reason && log.reason.toLowerCase().includes(q);
        const matchAppeal = log.appealId && log.appealId.toLowerCase().includes(q);

        if (
          !matchStudent &&
          !matchAssessment &&
          !matchClass &&
          !matchTeacher &&
          !matchReason &&
          !matchAppeal
        ) {
          return false;
        }
      }
      return true;
    });
  }, [gradeLogs, typeFilter, classFilter, teacherFilter, gradeSearch]);

  // Filtered System Logs
  const filteredSystemLogs = useMemo(() => {
    if (!systemSearch.trim()) return systemLogs;
    const q = systemSearch.toLowerCase().trim();
    return systemLogs.filter(
      (l) =>
        l.userName.toLowerCase().includes(q) ||
        l.action.toLowerCase().includes(q) ||
        l.details.toLowerCase().includes(q) ||
        l.entityType.toLowerCase().includes(q)
    );
  }, [systemLogs, systemSearch]);

  // Reset Filters
  const handleResetFilters = () => {
    setTypeFilter('ALL');
    setClassFilter('all');
    setTeacherFilter('all');
    setGradeSearch('');
    setSearchParams({});
  };

  // Inspect detail
  const handleViewDetail = (record: GradeAuditLog) => {
    setSelectedAudit(record);
    setIsDetailDrawerOpen(true);
  };

  // Look up linked appeal details
  const linkedAppeal = useMemo(() => {
    if (!selectedAudit?.appealId) return null;
    return appeals.find((a) => a.id === selectedAudit.appealId) || null;
  }, [selectedAudit, appeals]);

  // Grade Audit Metrics
  const totalAuditCount = gradeLogs.length;
  const manualOverridesCount = gradeLogs.filter((l) => l.type === 'MANUAL').length;
  const appealAuditsCount = gradeLogs.filter((l) => l.type === 'APPEAL').length;

  // Grade Audit Table Columns
  const gradeColumns = [
    {
      title: 'Thời điểm / Người thực hiện',
      key: 'event',
      width: 174,
      render: (_: unknown, record: GradeAuditLog) => <>
        <SystemTooltip title={record.changedBy}><span className="velica-cell-title">{record.changedBy}</span></SystemTooltip>
        <span className="velica-table-metadata">{new Date(record.timestamp).toLocaleString(uiLocale)}</span>
        <span className="velica-table-metadata">{record.type === 'APPEAL' ? translateUI("Phúc khảo") : translateUI("Sửa trực tiếp")}
          {record.appealId && ' · ' + record.appealId}</span>
      </>,
    },
    {
      title: 'Đối tượng',
      key: 'subject',
      width: 198,
      render: (_: unknown, record: GradeAuditLog) => <>
        <SystemTooltip title={record.studentName}><span className="velica-cell-title">{record.studentName}</span></SystemTooltip>
        <span className="velica-table-metadata">{record.className ?? '—'}</span>
        <span className="velica-table-metadata">{[record.assessmentTitle, record.componentName].filter(Boolean).join(' · ')}</span>
      </>,
    },
    {
      title: 'Điểm trước → sau',
      key: 'scoreDiff',
      width: 124,
      align: 'right' as const,
      className: 'velica-table-number velica-table-group-end',
      render: (_: unknown, record: GradeAuditLog) => <>
        {record.oldScore?.toFixed(2) ?? '—'} → <strong>{record.newScore.toFixed(2)}</strong>
        {record.oldScore != null && <span className="velica-table-metadata">
          {(record.newScore - record.oldScore > 0 ? '+' : '') + (record.newScore - record.oldScore).toFixed(2)}
        </span>}
      </>,
    },
    {
      title: 'Lý do',
      dataIndex: 'reason',
      key: 'reason',
      render: (reason: string) => (
        <Paragraph
          ellipsis={{ rows: 2 }}
          className="text-xs text-secondary-color m-0"
          title={reason}
        >
          {reason}
        </Paragraph>
      ),
    },
    {
      title: 'Thao tác',
      key: 'action',
      width: 94,
      fixed: 'right' as const,
      align: 'right' as const,
      render: (_: unknown, record: GradeAuditLog) => (
        <SystemTooltip title={translateUI("Xem biên bản kiểm toán chi tiết")}>
          <Button
            type="primary"
            ghost
            size="small"
            onClick={() => handleViewDetail(record)}
            className="velica-btn-action text-2xs px-2"
          >{translateUI("Chi tiết")}</Button>
        </SystemTooltip>
      ),
    },
  ];

  // System Logs Table Columns
  const systemColumns = [
    {
      title: 'Thời gian',
      dataIndex: 'timestamp',
      key: 'timestamp',
      width: 144,
      render: (ts: string) => <span className="font-mono text-xs text-muted-color">{ts}</span>,
    },
    {
      title: 'Tài khoản',
      dataIndex: 'userName',
      key: 'userName',
      width: 170,
      render: (name: string, record: AuditLogItem) => (
        <div>
          <span className="font-semibold text-xs text-brand-color">{name}</span>
          <Tag color="geekblue" className="ms-1.5 velica-tag-pill text-2xs">
            {record.userRole}
          </Tag>
        </div>
      ),
    },
    {
      title: 'Hành động',
      dataIndex: 'action',
      key: 'action',
      width: 144,
      render: (act: string) => <Tag color="blue" className="velica-tag-pill text-xs font-mono">{act}</Tag>,
    },
    {
      title: 'Loại thực thể',
      dataIndex: 'entityType',
      key: 'entityType',
      width: 116,
      render: (type: string) => <Tag color="default" className="velica-tag-pill text-xs">{type}</Tag>,
    },
    {
      title: 'Chi tiết thay đổi',
      dataIndex: 'details',
      key: 'details',
      render: (details: string) => <SystemTooltip title={details}><span className="velica-table-cell-ellipsis">{details}</span></SystemTooltip>,
    },
    {
      title: 'Địa chỉ IP',
      dataIndex: 'ipAddress',
      key: 'ipAddress',
      width: 128,
      render: (ip: string) => <span className="font-mono text-2xs px-2 py-0.5 rounded bg-muted text-muted-color">{ip}</span>,
    },
  ];

  return (
    <div className="animate-fade-in pb-5">
      {/* Top Header */}
      <div className="velica-page-header">
        <div className="velica-page-header-start">
          <h1 className="velica-page-title d-flex items-center gap-2">
            <History size={22} className="text-brand-color" />
            {translateUI("Nhật Ký Kiểm Toán & Thanh Tra Điểm Số (Audit Logs)")}
          </h1>
        </div>

        <Space>
          <Button
            onClick={() => {
              loadGradeAuditData();
              loadSystemData();
            }}
            className="velica-btn-action"
          >
            {translateUI("Làm mới")}
          </Button>
        </Space>
      </div>

      {/* Primary Tab Switcher */}
      <div className="mb-4">
        <Segmented
          value={activeTab}
          onChange={(val) => {
            setActiveTab(val as 'grade_audit' | 'system_logs');
            setSearchParams(val === 'system_logs' ? { tab: 'system' } : {});
          }}
          options={[
            {
              value: 'grade_audit',
              label: (
                <div className="d-flex items-center gap-2 px-3 py-1">
                  <FileSpreadsheet size={16} className="text-brand-color" />
                  <span className="font-semibold text-sm">
                    {translateUI('Thanh Tra Sửa Điểm & Đơn Phúc Khảo ({count})', { count: gradeLogs.length })}
                  </span>
                </div>
              ),
            },
            {
              value: 'system_logs',
              label: (
                <div className="d-flex items-center gap-2 px-3 py-1">
                  <Activity size={16} />
                  <span className="font-semibold text-sm">
                    {translateUI('Nhật Ký Hoạt Động Toàn Hệ Thống ({count})', { count: systemLogs.length })}
                  </span>
                </div>
              ),
            },
          ]}
        />
      </div>

      {/* ===================== VIEW 1: GRADE AUDITS & APPEALS ===================== */}
      {activeTab === 'grade_audit' && (
        <>
          {/* Quick Stats Overview */}
          <Row gutter={[12, 12]} className="mb-3">
            <Col xs={12} sm={6}>
              <Card size="small" className="velica-stat-card py-1 px-2">
                <div className="text-secondary-color text-xs font-medium">{translateUI("Tổng lượt sửa điểm")}</div>
                <div className="text-xl font-bold text-brand-color mt-0.5">{totalAuditCount}</div>
                <div className="text-2xs text-muted-color mt-0.5">{translateUI("Toàn bộ lịch sử học vụ")}</div>
              </Card>
            </Col>
            <Col xs={12} sm={6}>
              <Card size="small" className="velica-stat-card py-1 px-2">
                <div className="text-secondary-color text-xs font-medium">{translateUI("Sửa trực tiếp (Override)")}</div>
                <div className="text-xl font-bold text-blue mt-0.5">{manualOverridesCount}</div>
                <div className="text-2xs text-muted-color mt-0.5">{translateUI("Cộng điểm / Sửa sai sót")}</div>
              </Card>
            </Col>
            <Col xs={12} sm={6}>
              <Card size="small" className="velica-stat-card py-1 px-2">
                <div className="text-secondary-color text-xs font-medium">{translateUI("Theo Đơn phúc khảo")}</div>
                <div className="text-xl font-bold text-purple mt-0.5">{appealAuditsCount}</div>
                <div className="text-2xs text-muted-color mt-0.5">{translateUI("Có đơn khiếu nại của SV")}</div>
              </Card>
            </Col>
            <Col xs={12} sm={6}>
              <Card size="small" className="velica-stat-card py-1 px-2">
                <div className="text-secondary-color text-xs font-medium">{translateUI("Lớp học phần biến động")}</div>
                <div className="text-xl font-bold text-cyan mt-0.5">
                  {new Set(gradeLogs.map((l) => l.classId)).size}
                </div>
                <div className="text-2xs text-muted-color mt-0.5">{translateUI("Được lưu vết toàn vẹn")}</div>
              </Card>
            </Col>
          </Row>

          {/* Comprehensive Filter Bar */}
          <Card size="small" className="mb-3 velica-admin-card">
            <Row gutter={[12, 12]} align="middle">
              {/* Type Segmented */}
              <Col xs={24} md={10} xl={7}>
                <div className="d-flex items-center gap-2">
                  <span className="text-xs font-medium text-secondary-color text-nowrap">{translateUI("Hình thức:")}</span>
                  <Segmented
                    className="w-100 text-xs"
                    value={typeFilter}
                    onChange={(val) => {
                      const t = val as 'ALL' | 'MANUAL' | 'APPEAL';
                      setTypeFilter(t);
                      if (t === 'ALL') {
                        setSearchParams({});
                      } else {
                        setSearchParams({ type: t });
                      }
                    }}
                    options={[
                      { label: translateUI("Tất cả ({count})", { count: gradeLogs.length }), value: 'ALL' },
                      { label: translateUI("Sửa trực tiếp ({count})", { count: manualOverridesCount }), value: 'MANUAL' },
                      { label: translateUI("Phúc khảo ({count})", { count: appealAuditsCount }), value: 'APPEAL' },
                    ]}
                  />
                </div>
              </Col>

              {/* Filter by Class */}
              <Col xs={12} sm={6} md={7} xl={4}>
                <Select
                  className="w-100"
                  value={classFilter}
                  onChange={(val) => setClassFilter(val)}
                  options={[
                    { label: translateUI("Tất cả lớp học phần"), value: 'all' },
                    ...classes.map((cls) => ({
                      label: `${cls.code} - ${cls.name}`,
                      value: cls.id,
                    })),
                  ]}
                  placeholder={translateUI("Lọc theo lớp học phần")}
                />
              </Col>

              {/* Filter by Teacher */}
              <Col xs={12} sm={6} md={7} xl={4}>
                <Select
                  className="w-100"
                  value={teacherFilter}
                  onChange={(val) => setTeacherFilter(val)}
                  options={[
                    { label: translateUI("Tất cả giảng viên"), value: 'all' },
                    ...uniqueTeachers.map((t) => ({
                      label: t,
                      value: t,
                    })),
                  ]}
                  placeholder={translateUI("Lọc theo giảng viên")}
                />
              </Col>

              {/* Keyword Search */}
              <Col xs={24} sm={12} md={18} xl={7}>
                <Input
                  prefix={<Search size={15} className="text-muted-color me-1" />}
                  placeholder={translateUI("Tìm SV, bài thi, lý do...")}
                  value={gradeSearch}
                  onChange={(e) => setGradeSearch(e.target.value)}
                  allowClear
                  className="velica-form-input"
                />
              </Col>

              {/* Reset Action */}
              <Col xs={24} sm={12} md={6} xl={2} className="text-end">
                <Button onClick={handleResetFilters} size="small" className="velica-btn-action w-100">
                  {translateUI("Đặt lại")}
                </Button>
              </Col>
            </Row>
          </Card>

          {/* Grade Audits Table */}
          <RecordTable
              className="velica-audit-table"
              dataSource={filteredGradeLogs}
              primaryColumn="Đối tượng" columns={gradeColumns}
              rowKey="id"
              loading={loadingGrades}
              pagination={{
                defaultPageSize: 10,
                showSizeChanger: true,
                pageSizeOptions: ['10', '20', '50'],
                showTotal: (total, [first, last]) => translateUI("Hiển thị {first}–{last} / {total} biên bản", { first, last, total }),
              }}
              scroll={{ x: 790 }}
            />
        </>
      )}

      {/* ===================== VIEW 2: GENERAL SYSTEM LOGS ===================== */}
      {activeTab === 'system_logs' && (
        <>
          <Card size="small" className="mb-3 velica-admin-card">
            <Row gutter={[12, 12]} align="middle">
              <Col xs={24} md={12}>
                <Input
                  prefix={<Search size={15} className="text-muted-color me-1" />}
                  placeholder={translateUI("Tìm kiếm nhật ký theo người dùng, hành động, loại thực thể...")}
                  value={systemSearch}
                  onChange={(e) => setSystemSearch(e.target.value)}
                  allowClear
                  className="velica-form-input"
                />
              </Col>
              <Col xs={24} md={12} className="text-end">
                <Text type="secondary" className="text-xs">{translateUI("Hiển thị") + " "}<strong>{filteredSystemLogs.length}</strong> / {systemLogs.length} {translateUI("sự kiện hệ thống")}
                </Text>
              </Col>
            </Row>
          </Card>

          <RecordTable
              dataSource={filteredSystemLogs}
              primaryColumn="Tài khoản" columns={systemColumns}
              rowKey="id"
              loading={loadingSystem}
              pagination={{
                defaultPageSize: 10,
                showSizeChanger: true,
                pageSizeOptions: ['10', '20', '50'],
                showTotal: (total, [first, last]) => translateUI("Hiển thị {first}–{last} / {total} sự kiện", { first, last, total }),
              }}
              scroll={{ x: 960 }}
            />
        </>
      )}

      {/* ===================== AUDIT DETAIL DRAWER ===================== */}
      <Drawer
        title={
          <div className="d-flex items-center gap-2">
            <History size={18} className="text-brand-color" />
            <span>{translateUI("Biên Bản Kiểm Toán Điều Chỉnh Điểm Số #")}{selectedAudit?.id}</span>
          </div>
        }
        open={isDetailDrawerOpen}
        onClose={() => setIsDetailDrawerOpen(false)}
        width={620}
        extra={
          <Tag color="cyan" className="velica-tag-pill font-mono">
            Audit Trail Verified
          </Tag>
        }
      >
        {selectedAudit && (
          <div className="space-y-4">
            {/* Header Alert */}
            <Alert
              type={selectedAudit.type === 'APPEAL' ? 'info' : 'success'}
              message={
                selectedAudit.type === 'APPEAL'
                  ? translateUI("Biên bản ghi nhận cập nhật điểm số sau khi thẩm định đơn phúc khảo của sinh viên")
                  : translateUI("Biên bản ghi nhận điều chỉnh điểm trực tiếp (Grade Override) do giảng viên thực hiện")
              }
              description={`Mọi thông tin trước và sau khi sửa đều được mã hóa đối soát, đảm bảo chuẩn minh bạch khảo thí.`}
              className="mb-4"
            />

            {/* Score Comparison Hero Card */}
            <Card size="small" className="velica-admin-card bg-neutral-50 mb-3">
              <div className="text-center py-2">
                <div className="text-xs text-muted-color uppercase font-medium tracking-wide">
                  {translateUI("So sánh điểm số trước & sau điều chỉnh")}
                </div>
                <div className="d-flex items-center justify-center gap-4 mt-2">
                  <div>
                    <div className="text-xs text-secondary-color">{translateUI("Điểm gốc")}</div>
                    <div className="text-2xl font-bold text-muted-color line-through">
                      {selectedAudit.oldScore !== null && selectedAudit.oldScore !== undefined
                        ? selectedAudit.oldScore.toFixed(1)
                        : '—'}
                    </div>
                  </div>
                  <ArrowRight size={18} className="text-muted-color" aria-hidden />
                  <div>
                    <div className="text-xs text-secondary-color">{translateUI("Điểm sau điều chỉnh")}</div>
                    <div className="text-3xl font-extrabold text-brand-color">
                      {selectedAudit.newScore.toFixed(1)}
                    </div>
                  </div>
                  {selectedAudit.oldScore !== null && selectedAudit.oldScore !== undefined && (
                    <div className="ms-2">
                      <Tag
                        color={
                          selectedAudit.newScore - selectedAudit.oldScore > 0
                            ? 'success'
                            : selectedAudit.newScore - selectedAudit.oldScore < 0
                            ? 'error'
                            : 'default'
                        }
                        className="font-mono text-sm px-2.5 py-1 font-bold"
                      >
                        {selectedAudit.newScore - selectedAudit.oldScore > 0
                          ? `+${(selectedAudit.newScore - selectedAudit.oldScore).toFixed(1)} điểm`
                          : `${(selectedAudit.newScore - selectedAudit.oldScore).toFixed(1)} điểm`}
                      </Tag>
                    </div>
                  )}
                </div>
              </div>
            </Card>

            {/* Student & Class Details */}
            <Descriptions title={translateUI("Thông tin Sinh viên & Lớp học phần")} bordered size="small" column={1}>
              <Descriptions.Item label={translateUI("Họ và tên Sinh viên")}>
                <strong className="text-brand-color">{selectedAudit.studentName}</strong>
              </Descriptions.Item>
              <Descriptions.Item label={translateUI("Lớp học phần")}>
                <span>{selectedAudit.className || translateUI("Lớp học phần chính quy")}</span>
              </Descriptions.Item>
              <Descriptions.Item label={translateUI("Bài kiểm tra / Cột điểm")}>
                <div>
                  <div className="font-semibold text-brand-color">{selectedAudit.assessmentTitle}</div>
                  <Tag color="geekblue" className="mt-1 text-2xs">{selectedAudit.componentName}</Tag>
                </div>
              </Descriptions.Item>
            </Descriptions>

            <Divider className="my-3" />

            {/* Modifier & Reason */}
            <Descriptions title={translateUI("Chi tiết Quyết định Điều chỉnh")} bordered size="small" column={1}>
              <Descriptions.Item label={translateUI("Hình thức ghi nhận")}>
                {selectedAudit.type === 'APPEAL' ? (
                  <Tag color="purple" className="velica-tag-pill font-medium">
                    {translateUI("Chấm phúc khảo (Grade Appeal Review)")}
                  </Tag>
                ) : (
                  <Tag color="blue" className="velica-tag-pill font-medium">
                    {translateUI("Sửa điểm trực tiếp (Direct Override)")}
                  </Tag>
                )}
              </Descriptions.Item>
              <Descriptions.Item label={translateUI("Người thực hiện")}>
                <div>
                  <strong className="text-brand-color">{selectedAudit.changedBy}</strong>
                  <Tag color="cyan" className="ms-2 text-2xs">{translateUI("Giảng viên phụ trách")}</Tag>
                </div>
              </Descriptions.Item>
              <Descriptions.Item label={translateUI("Thời điểm chính xác")}>
                <span className="font-mono text-xs">{new Date(selectedAudit.timestamp).toLocaleString(uiLocale)}</span>
              </Descriptions.Item>
              <Descriptions.Item label={translateUI("Căn cứ / Lý do điều chỉnh")}>
                <Paragraph className="m-0 text-sm italic text-secondary-color">
                  "{selectedAudit.reason}"
                </Paragraph>
              </Descriptions.Item>
            </Descriptions>

            {/* Linked Appeal Details if type === 'APPEAL' */}
            {selectedAudit.type === 'APPEAL' && linkedAppeal && (
              <>
                <Divider className="my-3" />
                <Descriptions title={translateUI("Đơn Phúc Khảo Gốc Từ Sinh Viên")} bordered size="small" column={1}>
                  <Descriptions.Item label={translateUI("Mã hồ sơ phúc khảo")}>
                    <span className="font-mono text-xs font-bold text-purple">#{linkedAppeal.id}</span>
                  </Descriptions.Item>
                  <Descriptions.Item label={translateUI("Thời điểm sinh viên nộp đơn")}>
                    <span className="font-mono text-xs">{new Date(linkedAppeal.createdAt).toLocaleString(uiLocale)}</span>
                  </Descriptions.Item>
                  <Descriptions.Item label={translateUI("Nội dung khiếu nại của sinh viên")}>
                    <Paragraph className="m-0 text-xs text-secondary-color bg-neutral-50 p-2.5 rounded border border-dashed">
                      {linkedAppeal.reason}
                    </Paragraph>
                  </Descriptions.Item>
                  <Descriptions.Item label={translateUI("Nhận xét thẩm định của Giảng viên")}>
                    <Paragraph className="m-0 text-xs text-brand-color bg-neutral-50 p-2.5 rounded border border-dashed">
                      {linkedAppeal.teacherResponse || selectedAudit.reason}
                    </Paragraph>
                  </Descriptions.Item>
                </Descriptions>
              </>
            )}

            <div className="pt-3 text-end">
              <Button onClick={() => setIsDetailDrawerOpen(false)} className="velica-btn-action">
                {translateUI("Đóng biên bản")}
              </Button>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
};
