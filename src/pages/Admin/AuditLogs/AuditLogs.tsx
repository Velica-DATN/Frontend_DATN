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
  Tooltip,
  Alert,
  DatePicker,
  Modal,
} from 'antd';
import { ActionTable as Table } from '@/components/velica/ActionTable/ActionTable';
import { PageBackBar } from '../../../components/velica/PageBackBar/PageBackBar';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';
import { isLowScore } from '../../../utils/scoreUtils';
import dayjs, { Dayjs } from 'dayjs';
import { useTranslation } from 'react-i18next';
import {
  AUDIT_EVENT_TYPE_CATALOG,
  AUDIT_MODIFICATION_TYPE_CATALOG,
} from '../../../constants/catalogConstants';
import {
  Search,
  FileCheck,
  Edit3,
  Clock,
  User,
  GraduationCap,
  Eye,
  RefreshCw,
  Layers,
  Activity,
  History,
  FileSpreadsheet,
} from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { mockService } from '../../../api/mocks/mockService';
import { StatCard } from '../../../components/velica/StatCard/StatCard';
import {
  AuditLogItem,
  GradeAuditLog,
  GradeAppeal,
  ClassRoom,
} from '../../../interfaces/velica.interfaces';

const { Title, Text, Paragraph } = Typography;

export const AuditLogs: React.FC = () => {
  const { t, i18n } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();

  // Top Active Tab: 'grade_audit' (primary) | 'system_logs'
  const initialTab = searchParams.get('tab') === 'system' ? 'system_logs' : 'grade_audit';
  const [activeTab, setActiveTab] = useState<'grade_audit' | 'system_logs'>(initialTab);

  // Grade Audit State
  const [gradeLogs, setGradeLogs] = useState<GradeAuditLog[]>([]);
  const [appeals, setAppeals] = useState<GradeAppeal[]>([]);
  const [classes, setClasses] = useState<ClassRoom[]>([]);
  const [loadingGrades, setLoadingGrades] = useState(true);

  // Grade Audit Filters
  const initialType = (searchParams.get('type') as 'ALL' | 'MANUAL' | 'APPEAL') || 'ALL';
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'MANUAL' | 'APPEAL'>(initialType);
  const [classFilter, setClassFilter] = useState<string>('all');
  const [teacherFilter, setTeacherFilter] = useState<string>('all');
  const [gradeSearch, setGradeSearch] = useState<string>('');

  // Selected Grade Audit for Detail Drawer
  const [selectedAudit, setSelectedAudit] = useState<GradeAuditLog | null>(null);
  const [isDetailDrawerOpen, setIsDetailDrawerOpen] = useState(false);

  // System Audit Logs State
  const [systemLogs, setSystemLogs] = useState<AuditLogItem[]>([]);
  const [loadingSystem, setLoadingSystem] = useState(true);
  const [systemSearch, setSystemSearch] = useState('');
  const [systemEventType, setSystemEventType] = useState<string>('ALL');
  const [systemDateRange, setSystemDateRange] = useState<[Dayjs | null, Dayjs | null] | null>(null);

  // Fetch Grade Audit Data
  const loadGradeAuditData = async () => {
    setLoadingGrades(true);
    try {
      const [allGradeLogs, allAppeals, allClasses] = await Promise.all([
        mockService.getGradeAuditLogs(),
        mockService.getAppeals(),
        mockService.getClasses(),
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
      const sysLogs = await mockService.getAuditLogs();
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

  // Filtered System Logs (UC104: event type, entity, date range, search)
  const filteredSystemLogs = useMemo(() => {
    const q = systemSearch.toLowerCase().trim();
    return systemLogs.filter((l) => {
      if (systemEventType !== 'ALL' && l.entityType !== systemEventType) {
        return false;
      }
      if (systemDateRange && systemDateRange[0] && systemDateRange[1]) {
        const ts = dayjs(l.timestamp);
        if (ts.isBefore(systemDateRange[0].startOf('day')) || ts.isAfter(systemDateRange[1].endOf('day'))) {
          return false;
        }
      }
      if (!q) return true;
      return (
        l.userName.toLowerCase().includes(q) ||
        l.action.toLowerCase().includes(q) ||
        l.details.toLowerCase().includes(q) ||
        l.entityType.toLowerCase().includes(q)
      );
    });
  }, [systemLogs, systemSearch, systemEventType, systemDateRange]);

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
      title: 'STT',
      key: 'stt',
      width: 58,
      align: 'center' as const,
      render: (_: unknown, __: unknown, idx: number) => (
        <span className="font-semibold text-xs text-secondary-color">{idx + 1}</span>
      ),
    },
    {
      title: t('pages.auditLogs.colTime'),
      dataIndex: 'timestamp',
      key: 'timestamp',
      width: 105,
      render: (ts: string) => {
        const d = new Date(ts);
        const locale = i18n.language === 'en' ? 'en-US' : 'vi-VN';
        const dateStr = d.toLocaleDateString(locale);
        const timeStr = d.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
        return (
          <div>
            <span className="font-mono text-xs font-semibold text-brand-color">{dateStr}</span>
            <div className="font-mono text-2xs text-muted-color">{timeStr}</div>
          </div>
        );
      },
    },
    {
      title: t('pages.auditLogs.colType'),
      dataIndex: 'type',
      key: 'type',
      width: 115,
      render: (type: 'MANUAL' | 'APPEAL', record: GradeAuditLog) => (
        <div>
          {type === 'APPEAL' ? (
            <Tag color="purple" className="velica-tag-pill font-medium text-2xs m-0">
              {t('pages.auditLogs.typeAppeal')}
            </Tag>
          ) : (
            <Tag color="blue" className="velica-tag-pill font-medium text-2xs m-0">
              {t('pages.auditLogs.typeManual')}
            </Tag>
          )}
          {record.appealId && (
            <span className="font-mono text-2xs text-muted-color d-block mt-0.5">
              #{record.appealId}
            </span>
          )}
        </div>
      ),
    },
    {
      title: t('pages.auditLogs.colStudent'),
      key: 'student',
      width: 135,
      render: (_: unknown, record: GradeAuditLog) => (
        <div>
          <span className="font-semibold text-xs text-brand-color d-block truncate" title={record.studentName}>
            {record.studentName}
          </span>
        </div>
      ),
    },
    {
      title: t('pages.auditLogs.colClass'),
      dataIndex: 'className',
      key: 'className',
      width: 145,
      render: (className: string) => (
        <span className="text-xs font-medium text-secondary-color line-clamp-2" title={className}>
          {className || t('pages.auditLogs.defaultClass')}
        </span>
      ),
    },
    {
      title: t('pages.auditLogs.colAssessment'),
      key: 'assessment',
      width: 165,
      render: (_: unknown, record: GradeAuditLog) => (
        <div>
          <div className="text-xs font-semibold text-brand-color line-clamp-1" title={record.assessmentTitle}>
            {record.assessmentTitle || t('pages.auditLogs.defaultAssessment')}
          </div>
          <Tag color="default" className="text-2xs font-normal mt-0.5 max-w-full truncate m-0">
            {record.componentName}
          </Tag>
        </div>
      ),
    },
    {
      title: t('pages.auditLogs.colScoreChange'),
      key: 'scoreDiff',
      width: 120,
      align: 'center' as const,
      render: (_: unknown, record: GradeAuditLog) => {
        const oldScore = record.oldScore;
        const newScore = record.newScore;
        const diff = oldScore !== null && oldScore !== undefined ? newScore - oldScore : 0;
        return (
          <div className="d-flex items-center justify-center gap-1">
            <span className="text-xs text-muted-color line-through">
              {oldScore !== null && oldScore !== undefined ? oldScore.toFixed(1) : '—'}
            </span>
            <span className="text-2xs text-muted-color">➔</span>
            <span className={isLowScore(newScore) ? 'velica-score-low text-xs' : 'font-bold text-xs text-brand-color'}>
              {newScore.toFixed(1)}
            </span>
            {oldScore !== null && oldScore !== undefined && (
              <Tag
                color={diff > 0 ? 'success' : diff < 0 ? 'error' : 'default'}
                className="font-mono text-2xs font-semibold px-1 py-0 m-0"
              >
                {diff > 0 ? `+${diff.toFixed(1)}` : diff < 0 ? `${diff.toFixed(1)}` : '0'}
              </Tag>
            )}
          </div>
        );
      },
    },
    {
      title: t('pages.auditLogs.colTeacher'),
      dataIndex: 'changedBy',
      key: 'changedBy',
      width: 120,
      render: (changedBy: string) => (
        <div>
          <span className="text-xs font-semibold text-brand-color d-block truncate" title={changedBy}>{changedBy}</span>
          <Tag color="cyan" className="velica-tag-pill text-2xs font-medium mt-0.5 m-0">
            {t('pages.auditLogs.teacherTag')}
          </Tag>
        </div>
      ),
    },
    {
      title: t('pages.auditLogs.colReason'),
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
      title: t('common.actions'),
      key: 'action',
      width: 115,
      fixed: 'right' as const,
      align: 'right' as const,
      render: (_: unknown, record: GradeAuditLog) => (
        <Tooltip title={t('pages.auditLogs.viewTooltip')}>
          <Button
            type="primary"
            ghost
            size="small"
            onClick={() => handleViewDetail(record)}
            className="velica-btn-action text-2xs px-2"
          >
            {t('common.details')}
          </Button>
        </Tooltip>
      ),
    },
  ];

  // System Logs Table Columns
  const systemColumns = [
    {
      title: t('common.stt'),
      key: 'stt',
      width: 58,
      align: 'center' as const,
      render: (_: unknown, __: unknown, idx: number) => (
        <span className="font-semibold text-xs text-secondary-color">{idx + 1}</span>
      ),
    },
    {
      title: t('pages.auditLogs.colTime'),
      dataIndex: 'timestamp',
      key: 'timestamp',
      width: 165,
      render: (ts: string) => <span className="font-mono text-xs text-muted-color">{ts}</span>,
    },
    {
      title: t('pages.auditLogs.sysColAccount'),
      dataIndex: 'userName',
      key: 'userName',
      width: 180,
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
      title: t('pages.auditLogs.sysColAction'),
      dataIndex: 'action',
      key: 'action',
      width: 170,
      render: (act: string) => <Tag color="blue" className="velica-tag-pill text-xs font-mono">{act}</Tag>,
    },
    {
      title: t('pages.auditLogs.sysColEntityType'),
      dataIndex: 'entityType',
      key: 'entityType',
      width: 140,
      render: (type: string) => <Tag color="default" className="velica-tag-pill text-xs">{type}</Tag>,
    },
    {
      title: t('pages.auditLogs.sysColDetails'),
      dataIndex: 'details',
      key: 'details',
      render: (details: string) => <span className="text-xs text-secondary-color">{details}</span>,
    },
    {
      title: t('pages.auditLogs.sysColIp'),
      dataIndex: 'ipAddress',
      key: 'ipAddress',
      width: 120,
      render: (ip: string) => <span className="font-mono text-2xs px-2 py-0.5 rounded bg-muted text-muted-color">{ip}</span>,
    },
  ];

  return (
    <div className="animate-fade-in pb-5">
      <PageBackBar
        fallbackTo={ROUTE_PATHS.ADMIN.DASHBOARD}
        extra={
          <Button
            icon={<RefreshCw size={15} />}
            onClick={() => {
              loadGradeAuditData();
              loadSystemData();
            }}
            className="velica-btn-action"
          >
            {t('pages.auditLogs.refreshBtn')}
          </Button>
        }
      />

      {/* Top Header */}
      <div className="velica-page-header">
        <div className="velica-page-header-start">
          <Title level={4} className="velica-page-title">
            {t('pages.auditLogs.title')}
          </Title>
        </div>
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
                <div className="px-3 py-1">
                  <span className="font-semibold text-sm">
                    {t('auditLogsPage.tabGradeAudit')}
                  </span>
                </div>
              ),
            },
            {
              value: 'system_logs',
              label: (
                <div className="px-3 py-1">
                  <span className="font-semibold text-sm">
                    {t('auditLogsPage.tabSystemLogs')}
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
              <StatCard
                title={t('pages.auditLogs.statTotalTitle')}
                value={totalAuditCount}
                accent="blue"
                subtext={t('pages.auditLogs.statTotalSub')}
              />
            </Col>
            <Col xs={12} sm={6}>
              <StatCard
                title={t('pages.auditLogs.statManualTitle')}
                value={manualOverridesCount}
                accent="orange"
                subtext={t('pages.auditLogs.statManualSub')}
              />
            </Col>
            <Col xs={12} sm={6}>
              <StatCard
                title={t('pages.auditLogs.statAppealTitle')}
                value={appealAuditsCount}
                accent="purple"
                subtext={t('pages.auditLogs.statAppealSub')}
              />
            </Col>
            <Col xs={12} sm={6}>
              <StatCard
                title={t('pages.auditLogs.statClassesTitle')}
                value={new Set(gradeLogs.map((l) => l.classId)).size}
                accent="green"
                subtext={t('pages.auditLogs.statClassesSub')}
              />
            </Col>
          </Row>

          {/* Comprehensive Filter Bar */}
          <div className="velica-filter-toolbar mb-3">
            <Row gutter={[12, 12]} align="middle" className="w-100">
              {/* Type Segmented */}
              <Col xs={24} md={10} xl={7}>
                <div className="d-flex items-center gap-2">
                  <span className="text-xs font-medium text-secondary-color text-nowrap">{t('pages.auditLogs.typeFilterLabel')}</span>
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
                    options={AUDIT_MODIFICATION_TYPE_CATALOG.map((item) => ({
                      value: item.value,
                      label: t(item.labelKey),
                    }))}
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
                    { label: t('auditLogsPage.allClasses'), value: 'all' },
                    ...classes.map((cls) => ({
                      label: `${cls.code} - ${cls.name}`,
                      value: cls.id,
                    })),
                  ]}
                  placeholder={t('auditLogsPage.filterByClass')}
                />
              </Col>

              {/* Filter by Teacher */}
              <Col xs={12} sm={6} md={7} xl={4}>
                <Select
                  className="w-100"
                  value={teacherFilter}
                  onChange={(val) => setTeacherFilter(val)}
                  options={[
                    { label: t('auditLogsPage.allTeachers'), value: 'all' },
                    ...uniqueTeachers.map((teacher) => ({
                      label: teacher,
                      value: teacher,
                    })),
                  ]}
                  placeholder={t('auditLogsPage.filterByTeacher')}
                />
              </Col>

              {/* Keyword Search */}
              <Col xs={24} sm={12} md={18} xl={7}>
                <Input
                  prefix={<Search size={15} className="text-muted-color me-1" />}
                  placeholder={t('pages.auditLogs.searchGradeAuditPlaceholder')}
                  value={gradeSearch}
                  onChange={(e) => setGradeSearch(e.target.value)}
                  allowClear
                  className="velica-form-input"
                />
              </Col>

              {/* Reset Action */}
              <Col xs={24} sm={12} md={6} xl={2} className="text-end">
                <Button onClick={handleResetFilters} size="small" className="velica-btn-action w-100">
                  {t('common.reset')}
                </Button>
              </Col>
            </Row>
          </div>

          {/* Grade Audits Table */}
          <div className="velica-table-container">
            <Table
              className="velica-audit-table"
              dataSource={filteredGradeLogs}
              columns={gradeColumns}
              rowKey="id"
              loading={loadingGrades}
              onRowView={(record) => handleViewDetail(record)}
              rowContextMenu={(record) => [
                {
                  key: 'view',
                  label: t('common.viewDetails'),
                  onClick: () => handleViewDetail(record),
                },
              ]}
              pagination={{
                pageSize: 10,
                showSizeChanger: true,
                pageSizeOptions: ['10', '20', '50'],
                showTotal: (total, range) => t('pages.auditLogs.gradeTotal', { start: range[0], end: range[1], total }),
              }}
              scroll={{ x: 1140 }}
            />
          </div>
        </>
      )}

      {/* ===================== VIEW 2: GENERAL SYSTEM LOGS ===================== */}
      {activeTab === 'system_logs' && (
        <>
          <div className="velica-filter-toolbar mb-3">
            <Row gutter={[12, 12]} align="middle" className="w-100">
              <Col xs={24} md={8}>
                <Input
                  prefix={<Search size={15} className="text-muted-color me-1" />}
                  placeholder={t('common.search')}
                  value={systemSearch}
                  onChange={(e) => setSystemSearch(e.target.value)}
                  allowClear
                  className="velica-form-input"
                />
              </Col>
              <Col xs={24} sm={12} md={5}>
                <Select
                  value={systemEventType}
                  onChange={setSystemEventType}
                  className="w-100"
                  options={AUDIT_EVENT_TYPE_CATALOG.map((item) => ({
                    value: item.value,
                    label: t(item.labelKey),
                  }))}
                />
              </Col>
              <Col xs={24} sm={12} md={7}>
                <DatePicker.RangePicker
                  value={systemDateRange}
                  onChange={(vals) => setSystemDateRange(vals)}
                  className="w-100"
                />
              </Col>
              <Col xs={24} md={4} className="text-end">
                <Text type="secondary" className="text-xs">
                  <strong>{filteredSystemLogs.length}</strong> / {systemLogs.length}
                </Text>
              </Col>
            </Row>
          </div>

          <div className="velica-table-container">
            <Table
              dataSource={filteredSystemLogs}
              columns={systemColumns}
              rowKey="id"
              loading={loadingSystem}
              pagination={{
                pageSize: 10,
                showSizeChanger: true,
                pageSizeOptions: ['10', '20', '50'],
                showTotal: (total, range) => t('pages.auditLogs.eventsTotal', { start: range[0], end: range[1], total }),
              }}
              scroll={{ x: 1060 }}
            />
          </div>
        </>
      )}

      {/* ===================== AUDIT DETAIL DRAWER ===================== */}
      <Drawer
        title={
          <div className="d-flex items-center gap-2">
            <span>{t('pages.auditLogs.modalTitle', { id: selectedAudit?.id || '' })}</span>
            <Tag color="cyan" className="velica-tag-pill font-mono ms-1 m-0">
              {t('pages.auditLogs.verifiedTag')}
            </Tag>
          </div>
        }
        open={isDetailDrawerOpen}
        onClose={() => setIsDetailDrawerOpen(false)}
        width={620}
        footer={
          <div className="d-flex justify-end">
            <Button onClick={() => setIsDetailDrawerOpen(false)} className="velica-btn-action">
              {t('pages.auditLogs.closeModalBtn')}
            </Button>
          </div>
        }
      >
        {selectedAudit && (
          <div className="space-y-4">

            <Card size="small" className="velica-admin-card bg-neutral-50 mb-3">
              <div className="text-center py-2">
                <div className="text-xs text-muted-color uppercase font-medium tracking-wide">
                  {t('pages.auditLogs.heroCompareTitle')}
                </div>
                <div className="d-flex items-center justify-center gap-4 mt-2">
                  <div>
                    <div className="text-xs text-secondary-color">{t('pages.auditLogs.originalScore')}</div>
                    <div className="text-2xl font-bold text-muted-color line-through">
                      {selectedAudit.oldScore !== null && selectedAudit.oldScore !== undefined
                        ? selectedAudit.oldScore.toFixed(1)
                        : '—'}
                    </div>
                  </div>
                  <div className="text-xl text-muted-color font-light">➔</div>
                  <div>
                    <div className="text-xs text-secondary-color">{t('pages.auditLogs.adjustedScore')}</div>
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
                          ? `+${(selectedAudit.newScore - selectedAudit.oldScore).toFixed(1)} ${t('pages.auditLogs.pointsSuffix')}`
                          : `${(selectedAudit.newScore - selectedAudit.oldScore).toFixed(1)} ${t('pages.auditLogs.pointsSuffix')}`}
                      </Tag>
                    </div>
                  )}
                </div>
              </div>
            </Card>

            <Descriptions title={t('pages.auditLogs.studentSecTitle')} bordered size="small" column={1}>
              <Descriptions.Item label={t('pages.auditLogs.studentNameLabel')}>
                <strong className="text-brand-color">{selectedAudit.studentName}</strong>
              </Descriptions.Item>
              <Descriptions.Item label={t('pages.auditLogs.classLabel')}>
                <span>{selectedAudit.className || t('pages.auditLogs.regularClassDefault')}</span>
              </Descriptions.Item>
              <Descriptions.Item label={t('pages.auditLogs.assessmentLabel')}>
                <div>
                  <div className="font-semibold text-brand-color">{selectedAudit.assessmentTitle}</div>
                  <Tag color="geekblue" className="mt-1 text-2xs">{selectedAudit.componentName}</Tag>
                </div>
              </Descriptions.Item>
            </Descriptions>

            <Divider className="my-3" />

            <Descriptions title={t('pages.auditLogs.decisionSecTitle')} bordered size="small" column={1}>
              <Descriptions.Item label={t('pages.auditLogs.methodLabel')}>
                {selectedAudit.type === 'APPEAL' ? (
                  <Tag color="purple" className="velica-tag-pill font-medium">
                    {t('pages.auditLogs.methodAppeal')}
                  </Tag>
                ) : (
                  <Tag color="blue" className="velica-tag-pill font-medium">
                    {t('pages.auditLogs.methodManual')}
                  </Tag>
                )}
              </Descriptions.Item>
              <Descriptions.Item label={t('pages.auditLogs.actorLabel')}>
                <div>
                  <strong className="text-brand-color">{selectedAudit.changedBy}</strong>
                  <Tag color="cyan" className="ms-2 text-2xs">{t('pages.auditLogs.responsibleTeacher')}</Tag>
                </div>
              </Descriptions.Item>
              <Descriptions.Item label={t('pages.auditLogs.exactTimeLabel')}>
                <span className="font-mono text-xs">{new Date(selectedAudit.timestamp).toLocaleString(i18n.language === 'en' ? 'en-US' : 'vi-VN')}</span>
              </Descriptions.Item>
              <Descriptions.Item label={t('pages.auditLogs.basisLabel')}>
                <Paragraph className="m-0 text-sm italic text-secondary-color">
                  "{selectedAudit.reason}"
                </Paragraph>
              </Descriptions.Item>
            </Descriptions>

            {selectedAudit.type === 'APPEAL' && linkedAppeal && (
              <>
                <Divider className="my-3" />
                <Descriptions title={t('pages.auditLogs.appealSecTitle')} bordered size="small" column={1}>
                  <Descriptions.Item label={t('pages.auditLogs.appealCodeLabel')}>
                    <span className="font-mono text-xs font-bold text-purple">#{linkedAppeal.id}</span>
                  </Descriptions.Item>
                  <Descriptions.Item label={t('pages.auditLogs.appealTimeLabel')}>
                    <span className="font-mono text-xs">{new Date(linkedAppeal.createdAt).toLocaleString(i18n.language === 'en' ? 'en-US' : 'vi-VN')}</span>
                  </Descriptions.Item>
                  <Descriptions.Item label={t('pages.auditLogs.appealContentLabel')}>
                    <Paragraph className="m-0 text-xs text-secondary-color bg-neutral-50 p-2.5 rounded border border-dashed">
                      {linkedAppeal.reason}
                    </Paragraph>
                  </Descriptions.Item>
                  <Descriptions.Item label={t('pages.auditLogs.appealResponseLabel')}>
                    <Paragraph className="m-0 text-xs text-brand-color bg-neutral-50 p-2.5 rounded border border-dashed">
                      {linkedAppeal.teacherResponse || selectedAudit.reason}
                    </Paragraph>
                  </Descriptions.Item>
                </Descriptions>
              </>
            )}
          </div>
        )}
      </Drawer>
    </div>
  );
};
