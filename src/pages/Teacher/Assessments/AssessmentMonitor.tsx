import React, { useState, useEffect } from 'react';
import {
  Button,
  Space,
  Typography,
  Card,
  Progress,
  Tag,
  Timeline,
  Badge,
  Row,
  Col,
  Tooltip,
  Alert,
  message,
  Popconfirm,
  Input,
  Select,
  Modal,
  Drawer,
  Form,
  List,
  Empty,
} from 'antd';
import { ActionTable as Table } from '@/components/velica/ActionTable/ActionTable';
import {
  ArrowLeft,
  Wifi,
  WifiOff,
  AlertTriangle,
  Eye,
  RefreshCw,
  ShieldAlert,
  CheckCircle2,
  Ban,
  Radio,
  MonitorX,
  Download,
  FileText,
  Plus,
  Edit,
  Trash2,
  Search,
} from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { mockService } from '../../../api/mocks/mockService';
import { notifySuccess, notifyError } from '../../../utils/notify';
import { proctoringSocket } from '../../../api/services/proctoringSocketService';
import { Assessment, SessionViolation, ExamSessionNote, Submission, StudentMonitorRecord } from '../../../interfaces/velica.interfaces';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';
import { StatusBadge } from '../../../components/velica/StatusBadge/StatusBadge';
import { StatCard } from '../../../components/velica/StatCard/StatCard';

const { Title, Text } = Typography;

export const AssessmentMonitor: React.FC = () => {
  const { t, i18n } = useTranslation();
  const locale = i18n.language === 'en' ? 'en-US' : 'vi-VN';
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const assessmentId = id || 'asm-1';
  const [assessment, setAssessment] = useState<Assessment | null>(null);
  const [selectedStudent, setSelectedStudent] = useState<StudentMonitorRecord | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedViolation, setSelectedViolation] = useState<SessionViolation | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(8);
  const [searchText, setSearchText] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  // UC59: Finalize Attempt with Reason
  const [finalizeTarget, setFinalizeTarget] = useState<StudentMonitorRecord | null>(null);
  const [finalizeReason, setFinalizeReason] = useState('');

  // UC65: View Finalized Student Submission
  const [submissionDrawerOpen, setSubmissionDrawerOpen] = useState(false);
  const [inspectedSubmission, setInspectedSubmission] = useState<Submission | null>(null);
  const [inspectedStudentName, setInspectedStudentName] = useState('');

  // UC66-UC69: Exam Session Operational Notes
  const [notesDrawerOpen, setNotesDrawerOpen] = useState(false);
  const [sessionNotes, setSessionNotes] = useState<ExamSessionNote[]>([]);
  const [editingNote, setEditingNote] = useState<ExamSessionNote | null>(null);
  const [noteForm] = Form.useForm();

  // Live student monitoring list hydrated from mockService
  const [students, setStudents] = useState<StudentMonitorRecord[]>([]);

  const loadNotes = async () => {
    const notes = await mockService.getExamSessionNotes(assessmentId);
    setSessionNotes(notes);
  };

  useEffect(() => {
    const fetchMonitorData = async () => {
      const [asmData, monitorList] = await Promise.all([
        mockService.getAssessmentById(assessmentId),
        mockService.getMonitorCandidates(assessmentId),
      ]);
      setAssessment(asmData);
      setStudents(monitorList);
    };
    fetchMonitorData();
    loadNotes();
  }, [assessmentId]);

  // Listen for real-time WebSocket events from student exams
  useEffect(() => {
    const handleRemoteEvent = (event: any) => {
      if (!event || !event.type) return;

      if (event.type === 'STUDENT_JOIN') {
        setStudents((prev) => {
          const exists = prev.find((s) => s.id === event.studentId);
          if (exists) {
            return prev.map((s) =>
              s.id === event.studentId ? { ...s, connection: 'ONLINE', status: 'IN_PROGRESS' } : s
            );
          }
          const newStudent: StudentMonitorRecord = {
            id: event.studentId,
            studentName: event.studentName || t('pages.assessmentMonitor.newCandidateFallback'),
            studentEmail: event.studentEmail || 'student@velica.edu.vn',
            status: 'IN_PROGRESS',
            answeredCount: 0,
            totalQuestions: 6,
            connection: 'ONLINE',
            lastActivity: event.timestamp || new Date().toLocaleTimeString(locale),
            timeRemainingMinutes: 45,
            violations: [],
          };
          return [newStudent, ...prev];
        });
        message.info(t('pages.assessmentMonitor.wsJoinMsg', { name: event.studentName || '' }));
      } else if (event.type === 'HEARTBEAT') {
        setStudents((prev) =>
          prev.map((s) => {
            if (s.id === event.studentId) {
              return {
                ...s,
                connection: 'ONLINE',
                lastActivity: event.timestamp || new Date().toLocaleTimeString(locale),
                answeredCount:
                  typeof event.payload?.answersCount === 'number'
                    ? (event.payload.answersCount as number)
                    : s.answeredCount,
              };
            }
            return s;
          })
        );
      } else if (
        event.type === 'TAB_SWITCH' ||
        event.type === 'FULLSCREEN_EXIT' ||
        event.type === 'DEVTOOLS_DETECTED' ||
        event.type === 'DOM_TAMPER_DETECTED'
      ) {
        const violationType = event.type as SessionViolation['type'];
        const violationDesc =
          (event.payload?.reason as string) ||
          (event.type === 'TAB_SWITCH'
            ? t('pages.assessmentMonitor.tabSwitchReason')
            : event.type === 'DEVTOOLS_DETECTED'
            ? t('pages.assessmentMonitor.devtoolsReason')
            : event.type === 'DOM_TAMPER_DETECTED'
            ? t('pages.assessmentMonitor.domTamperReason')
            : t('pages.assessmentMonitor.fullscreenExitReason'));

        const newViolation: SessionViolation = {
          id: `v-live-${Date.now()}`,
          type: violationType,
          timestamp: event.timestamp || new Date().toLocaleTimeString(locale),
          description: t('pages.assessmentMonitor.violationCountSuffix', {
            desc: violationDesc,
            count: event.payload?.violationCount || 1,
          }),
          deviceInfo: t('pages.assessmentMonitor.telemetryDeviceInfo'),
        };

        setStudents((prev) =>
          prev.map((s) => {
            if (s.id === event.studentId || (!event.studentId && s.id === 'stud-2')) {
              const updatedViolations = [newViolation, ...(s.violations || [])];
              return {
                ...s,
                lastActivity: event.timestamp || new Date().toLocaleTimeString(locale),
                violations: updatedViolations,
              };
            }
            return s;
          })
        );

        setSelectedStudent((prevSelected) => {
          if (
            prevSelected &&
            (prevSelected.id === event.studentId || (!event.studentId && prevSelected.id === 'stud-2'))
          ) {
            return {
              ...prevSelected,
              lastActivity: event.timestamp || new Date().toLocaleTimeString(locale),
              violations: [newViolation, ...(prevSelected.violations || [])],
            };
          }
          return prevSelected;
        });

        if (event.type === 'DEVTOOLS_DETECTED' || event.type === 'DOM_TAMPER_DETECTED') {
          message.error({
            content: t('pages.assessmentMonitor.redAlertMsg', {
              name: event.studentName || t('pages.assessmentMonitor.candidateFallback'),
              desc: violationDesc,
            }),
            duration: 6,
          });
        } else {
          message.warning({
            content: t('pages.assessmentMonitor.liveWarningMsg', {
              name: event.studentName || t('pages.assessmentMonitor.candidateFallback'),
              desc: violationDesc,
            }),
            duration: 5,
          });
        }
      } else if (event.type === 'SUBMIT_EXAM') {
        setStudents((prev) =>
          prev.map((s) =>
            s.id === event.studentId
              ? {
                  ...s,
                  status: 'SUBMITTED',
                  lastActivity: event.timestamp || new Date().toLocaleTimeString(locale),
                  answeredCount: s.totalQuestions,
                }
              : s
          )
        );
        message.success(t('pages.assessmentMonitor.wsSubmitMsg', { name: event.studentName || '' }));
      }
    };

    proctoringSocket.on('*', handleRemoteEvent);
    return () => proctoringSocket.off('*', handleRemoteEvent);
  }, []);

  const handleForceSubmit = (studentId: string, studentName: string) => {
    proctoringSocket.emit({
      type: 'FORCE_SUBMIT',
      assessmentId: id || 'asm-1',
      timestamp: new Date().toLocaleTimeString(locale),
      payload: {
        targetStudentId: studentId,
        reason: t('pages.assessmentMonitor.forceSubmitAuditReason'),
      },
    });

    setStudents((prev) =>
      prev.map((s) =>
        s.id === studentId
          ? { ...s, status: 'SUBMITTED', lastActivity: new Date().toLocaleTimeString(locale) }
          : s
      )
    );
    message.warning(t('pages.assessmentMonitor.forceSubmitToast', { name: studentName }));
    setDrawerOpen(false);
  };

  const handleOpenViolationDrawer = (record: StudentMonitorRecord) => {
    setSelectedStudent(record);
    setDrawerOpen(true);
  };

  const handleApproveDeviceSwitch = (studentId: string) => {
    setStudents((prev) =>
      prev.map((s) => {
        if (s.id === studentId) {
          return {
            ...s,
            connection: 'ONLINE' as const,
            violations: s.violations.map((v) =>
              v.type === 'DEVICE_TAKEOVER_REQUEST'
                ? {
                    ...v,
                    description: t('pages.assessmentMonitor.deviceApprovedDesc', { time: new Date().toLocaleTimeString(locale) }),
                  }
                : v
            ),
          };
        }
        return s;
      })
    );
    message.success(t('pages.assessmentMonitor.deviceApprovedToast'));
    setDrawerOpen(false);
  };

  const handleSuspendExam = (studentId: string) => {
    setStudents((prev) =>
      prev.map((s) =>
        s.id === studentId ? { ...s, status: 'TIMED_OUT' as const, connection: 'OFFLINE' as const } : s
      )
    );
    message.error(t('pages.assessmentMonitor.examSuspendedToast'));
    setDrawerOpen(false);
  };

  const handleSendWarning = (studentName: string) => {
    message.info(t('pages.assessmentMonitor.warningSentToast', { name: studentName }));
  };

  // UC59: Confirm Finalize Student Exam Attempt with reason & receipt
  const handleConfirmFinalizeAttempt = async () => {
    if (!finalizeTarget) return;
    if (!finalizeReason.trim()) {
      notifyError(t('monitor.finalizeReasonLabel'));
      return;
    }
    try {
      proctoringSocket.emit({
        type: 'FORCE_SUBMIT',
        assessmentId,
        timestamp: new Date().toLocaleTimeString(locale),
        payload: {
          targetStudentId: finalizeTarget.id,
          reason: finalizeReason.trim(),
        },
      });
      setStudents((prev) =>
        prev.map((s) =>
          s.id === finalizeTarget.id
            ? { ...s, status: 'SUBMITTED', lastActivity: new Date().toLocaleTimeString(locale) }
            : s
        )
      );
      mockService.addAuditLog({
        action: 'FINALIZE_ATTEMPT',
        entityType: 'SUBMISSION',
        entityId: finalizeTarget.id,
        details: t('pages.assessmentMonitor.finalizeAuditDetails', {
          name: finalizeTarget.studentName,
          answered: finalizeTarget.answeredCount,
          total: finalizeTarget.totalQuestions,
          reason: finalizeReason.trim(),
        }),
      });
      notifySuccess(t('monitor.finalizeSuccess', { name: finalizeTarget.studentName }));
      setFinalizeTarget(null);
      setFinalizeReason('');
      setDrawerOpen(false);
    } catch (err) {
      notifyError(err, t('pages.assessmentMonitor.finalizeErr'));
    }
  };

  // UC65: View Finalized Student Exam Submission (read-only)
  const handleInspectSubmission = async (student: StudentMonitorRecord) => {
    const allSubs = await mockService.getSubmissions(assessmentId);
    const matched = allSubs.find(
      (s) => s.studentName === student.studentName || s.studentId === student.id
    );
    setInspectedStudentName(student.studentName);
    setInspectedSubmission(matched || null);
    setSubmissionDrawerOpen(true);
  };

  // UC64: Export Exam Operations Report (Strictly excludes answers & grades)
  const handleExportOperationsReport = () => {
    let csv = '\uFEFF';
    csv += `${t('pages.assessmentMonitor.csvTitle')} - ${assessment?.title || assessmentId}\n`;
    csv += `${t('pages.assessmentMonitor.csvExportedAt')}: ${new Date().toLocaleString(locale)}\n\n`;
    csv += `${t('pages.assessmentMonitor.csvStudentCols')}\n`;
    students.forEach((s) => {
      csv += `"${s.studentName}","${s.studentEmail}","${s.status}","${s.answeredCount}/${s.totalQuestions}","${s.connection}","${s.lastActivity}",${s.violations.length}\n`;
    });
    csv += `\n${t('pages.assessmentMonitor.csvNotesHeader')}\n`;
    csv += `${t('pages.assessmentMonitor.csvNotesCols')}\n`;
    sessionNotes.forEach((n) => {
      csv += `"${n.incidentTime}","${n.affectedScope.replace(/"/g, '""')}","${n.content.replace(/"/g, '""')}","${n.createdBy}"\n`;
    });
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Ops_Report_${assessmentId}_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    message.success(t('monitor.exportOpsSuccess'));
  };

  // UC66-UC69: Save / Delete Session Notes
  const handleSaveSessionNote = async () => {
    try {
      const values = await noteForm.validateFields();
      const currentUser = mockService.getCurrentUser();
      if (editingNote) {
        await mockService.updateExamSessionNote(editingNote.id, {
          content: values.content.trim(),
          affectedScope: values.affectedScope.trim(),
          incidentTime: values.incidentTime.trim(),
        });
      } else {
        await mockService.createExamSessionNote({
          assessmentId,
          content: values.content.trim(),
          affectedScope: values.affectedScope.trim(),
          incidentTime: values.incidentTime.trim() || new Date().toISOString(),
          createdBy: currentUser.fullName,
        });
      }
      setEditingNote(null);
      noteForm.resetFields();
      await loadNotes();
      notifySuccess(t('common.success'));
    } catch (err) {
      if (err && typeof err === 'object' && 'errorFields' in err) return;
      notifyError(err, t('pages.assessmentMonitor.saveNoteErr'));
    }
  };

  const handleDeleteSessionNote = async (noteId: string) => {
    try {
      await mockService.deleteExamSessionNote(noteId);
      await loadNotes();
      notifySuccess(t('common.success'));
    } catch (err) {
      notifyError(err, t('pages.assessmentMonitor.deleteNoteErr'));
    }
  };

  const filteredStudents = students.filter((s) => {
    const q = searchText.trim().toLowerCase();
    const matchesSearch =
      !q || s.studentName.toLowerCase().includes(q) || s.studentEmail.toLowerCase().includes(q);
    const matchesStatus = statusFilter === 'ALL' || s.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const columns = [
    {
      title: t('common.stt'),
      key: 'stt',
      width: 56,
      align: 'center' as const,
      render: (_: unknown, __: unknown, idx: number) => (
        <span className="font-semibold text-xs text-muted-color">
          {(page - 1) * pageSize + idx + 1}
        </span>
      ),
    },
    {
      title: t('pages.assessmentMonitor.colStudent'),
      dataIndex: 'studentName',
      key: 'studentName',
      width: 210,
      render: (name: string, record: StudentMonitorRecord) => (
        <div className="min-w-0">
          <Tooltip title={name} placement="topLeft">
            <Text strong className="velica-cell-title d-block truncate">{name}</Text>
          </Tooltip>
          <Tooltip title={record.studentEmail} placement="topLeft">
            <Text type="secondary" className="velica-cell-desc d-block truncate">{record.studentEmail}</Text>
          </Tooltip>
        </div>
      ),
    },
    {
      title: t('pages.assessmentMonitor.colProgress'),
      key: 'progress',
      width: 175,
      align: 'center' as const,
      render: (_: unknown, record: StudentMonitorRecord) => {
        const percent = Math.round((record.answeredCount / record.totalQuestions) * 100);
        return (
          <div style={{ width: '100%', maxWidth: 140, margin: '0 auto' }}>
            <div className="d-flex justify-between items-center gap-2 text-xs mb-1">
              <span className="text-secondary-color">{t('pages.assessmentMonitor.progressUnit', { answered: record.answeredCount, total: record.totalQuestions })}</span>
              <span className="font-semibold text-primary-color">{percent}%</span>
            </div>
            <Progress
              percent={percent}
              size="small"
              strokeColor="#0B63CE"
              showInfo={false}
            />
          </div>
        );
      },
    },
    {
      title: t('pages.assessmentMonitor.colStatus'),
      dataIndex: 'status',
      key: 'status',
      width: 135,
      align: 'center' as const,
      render: (status: string) => <StatusBadge status={status} size="sm" />,
    },
    {
      title: t('pages.assessmentMonitor.colConnection'),
      dataIndex: 'connection',
      key: 'connection',
      width: 145,
      align: 'center' as const,
      render: (conn: string) => {
        if (conn === 'ONLINE') {
          return (
            <Tag color="success" className="rounded-2 m-0">
              {t('pages.assessmentMonitor.connOnline')}
            </Tag>
          );
        }
        if (conn === 'RECONNECTING') {
          return (
            <Tag color="warning" className="rounded-2 m-0">
              {t('pages.assessmentMonitor.connReconnecting')}
            </Tag>
          );
        }
        return (
          <Tag color="error" className="rounded-2 m-0">
            {t('pages.assessmentMonitor.connOffline')}
          </Tag>
        );
      },
    },
    {
      title: t('pages.assessmentMonitor.colTimeRemaining'),
      dataIndex: 'timeRemainingMinutes',
      key: 'timeRemainingMinutes',
      width: 130,
      align: 'center' as const,
      render: (mins: number, record: StudentMonitorRecord) =>
        record.status === 'SUBMITTED' ? (
          <span className="text-muted-color">{t('pages.assessmentMonitor.completedText')}</span>
        ) : (
          <span className={mins < 10 ? 'font-semibold text-danger-color' : 'font-semibold text-primary-color'}>
            {t('pages.assessmentMonitor.minutesLeft', { mins })}
          </span>
        ),
    },
    {
      title: t('pages.assessmentMonitor.colViolations'),
      key: 'violations',
      width: 140,
      align: 'center' as const,
      render: (_: unknown, record: StudentMonitorRecord) => {
        const count = record.violations.length;
        if (count === 0) {
          return <Tag color="green" className="rounded-2 m-0">{t('pages.assessmentMonitor.safeTag')}</Tag>;
        }
        return (
          <Button
            size="small"
            danger
            onClick={() => handleOpenViolationDrawer(record)}
            className="rounded-2 text-xs"
          >
            {t('pages.assessmentMonitor.violationsViewBtn', { count })}
          </Button>
        );
      },
    },
    {
      title: t('common.actions'),
      key: 'actions',
      width: 125,
      align: 'center' as const,
      render: (_: unknown, record: StudentMonitorRecord) => (
        <Space size="small">
          <Button
            size="small"
            onClick={() => handleOpenViolationDrawer(record)}
            className="rounded-2 text-xs"
          >
            {t('common.details')}
          </Button>
          {(record.status === 'SUBMITTED' || record.status === 'TIMED_OUT') && (
            <Tooltip title={t('monitor.viewSubmissionBtn')}>
              <Button
                size="small"
                icon={<FileText size={13} />}
                onClick={() => handleInspectSubmission(record)}
                className="rounded-2 text-xs"
              />
            </Tooltip>
          )}
          {record.status === 'IN_PROGRESS' && (
            <Tooltip title={t('monitor.finalizeAttemptBtn')}>
              <Button
                size="small"
                danger
                icon={<MonitorX size={13} />}
                onClick={() => {
                  setFinalizeTarget(record);
                  setFinalizeReason('');
                }}
              />
            </Tooltip>
          )}
        </Space>
      ),
    },
  ];

  return (
    <div className="animate-fade-in">
      <div className="velica-back-nav-bar">
        <Button
          type="text"
          icon={<ArrowLeft size={14} />}
          onClick={() => navigate(ROUTE_PATHS.TEACHER.ASSESSMENTS)}
          className="velica-back-btn"
        >
          {t('pages.assessmentMonitor.backBtn')}
        </Button>

        <Space wrap size="small">
          <Button
            icon={<FileText size={15} />}
            onClick={() => setNotesDrawerOpen(true)}
            className="velica-btn-action"
          >
            {t('monitor.sessionNotesBtn', { count: sessionNotes.length })}
          </Button>
          <Button
            icon={<Download size={15} />}
            onClick={handleExportOperationsReport}
            className="velica-btn-action"
          >
            {t('monitor.exportOpsReportBtn')}
          </Button>
          <Button
            icon={<RefreshCw size={15} />}
            onClick={() => {
              setStudents([...students]);
            }}
            className="velica-btn-action"
          >
            {t('common.refresh')}
          </Button>
        </Space>
      </div>

      {/* Clean Exam Monitor Header */}
      <div className="velica-page-header">
        <div className="velica-page-header-start">
          <div className="d-flex items-center gap-2.5 flex-wrap">
            <h1 className="velica-page-title">
              {assessment?.title || t('pages.assessmentMonitor.defaultTitle')}
            </h1>
            <Tag color="green" className="velica-tag-pill m-0">
              {t('pages.assessmentMonitor.liveBadge')}
            </Tag>
          </div>
        </div>
      </div>

      {/* Monitor Metrics Row */}
      <Row gutter={[16, 16]} className="mb-4">
        <Col xs={24} sm={8}>
          <StatCard
            title={t('pages.assessmentMonitor.statInProgressTitle')}
            value={students.filter((s) => s.status === 'IN_PROGRESS').length}
            accent="blue"
            trend={{ value: t('pages.assessmentMonitor.statCandidatesTrend', { count: students.filter((s) => s.status === 'IN_PROGRESS').length }), isPositive: true }}
          />
        </Col>
        <Col xs={24} sm={8}>
          <StatCard
            title={t('pages.assessmentMonitor.statSubmittedTitle')}
            value={students.filter((s) => s.status === 'SUBMITTED').length}
            accent="green"
            trend={{ value: t('pages.assessmentMonitor.statCandidatesTrend', { count: students.filter((s) => s.status === 'SUBMITTED').length }), isPositive: true }}
          />
        </Col>
        <Col xs={24} sm={8}>
          <StatCard
            title={t('pages.assessmentMonitor.statViolatedTitle')}
            value={students.filter((s) => s.violations.length > 0).length}
            accent="red"
            trend={{ value: t('pages.assessmentMonitor.statNeedsAttention'), isPositive: false }}
          />
        </Col>
      </Row>

      {/* Filter Toolbar (UC61) */}
      <div className="velica-filter-toolbar mb-3">
        <div className="velica-filter-search">
          <Input
            prefix={<Search size={15} className="text-muted-color" />}
            placeholder={t('monitor.searchPlaceholder')}
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            allowClear
          />
        </div>
        <Select
          value={statusFilter}
          onChange={setStatusFilter}
          className="w-180"
          options={[
            { label: t('common.all'), value: 'ALL' },
            { label: t('statuses.IN_PROGRESS'), value: 'IN_PROGRESS' },
            { label: t('statuses.SUBMITTED'), value: 'SUBMITTED' },
            { label: t('statuses.TIMED_OUT'), value: 'TIMED_OUT' },
          ]}
        />
      </div>

      {/* Real-time Student Table */}
      <div className="velica-table-container">
        <Table
          dataSource={filteredStudents}
          columns={columns}
          rowKey="id"
          onRowView={(record) => handleOpenViolationDrawer(record)}
          rowContextMenu={(record) => [
            {
              key: 'details',
              label: t('common.details'),
              onClick: () => handleOpenViolationDrawer(record),
            },
            ...(record.status === 'SUBMITTED' || record.status === 'TIMED_OUT'
              ? [
                  {
                    key: 'submission',
                    label: t('monitor.viewSubmissionBtn'),
                    onClick: () => handleInspectSubmission(record),
                  },
                ]
              : []),
            ...(record.status === 'IN_PROGRESS'
              ? [
                  {
                    key: 'finalize',
                    label: t('monitor.finalizeAttemptBtn'),
                    danger: true,
                    dividerBefore: true,
                    onClick: () => {
                      setFinalizeTarget(record);
                      setFinalizeReason('');
                    },
                  },
                ]
              : []),
          ]}
          pagination={{
            current: page,
            pageSize,
            showSizeChanger: true,
            pageSizeOptions: ['8', '15', '25', '50'],
            showTotal: (total, range) => t('pages.assessmentMonitor.showingFooter', { start: range[0], end: range[1], total }),
            onChange: (p, ps) => {
              setPage(p);
              setPageSize(ps);
            },
          }}
          tableLayout="auto"
          scroll={{ x: 960 }}
        />
      </div>

      {/* Violation Detail Slide-Over Drawer */}
      <Drawer
        title={t('pages.assessmentMonitor.drawerTitle', { name: selectedStudent?.studentName })}
        width={540}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        footer={
          <div className="d-flex justify-end">
            <Button onClick={() => setDrawerOpen(false)} className="velica-btn-action">
              {t('common.close')}
            </Button>
          </div>
        }
      >
        <div className="mb-3 p-3 bg-light rounded-3 border">
          <div className="d-flex justify-between items-center mb-1">
            <Text strong className="fs-6 text-dark">{selectedStudent?.studentName}</Text>
            <StatusBadge status={selectedStudent?.status || 'IN_PROGRESS'} size="sm" />
          </div>
          <div className="text-xs text-muted-color">
            Email: <span className="font-mono">{selectedStudent?.studentEmail}</span>
          </div>
          <div className="text-xs text-muted-color mt-1 d-flex items-center gap-3 flex-wrap">
            <span>{t('pages.assessmentMonitor.drawerMeta')} <strong>{t('pages.assessmentMonitor.progressUnit', { answered: selectedStudent?.answeredCount, total: selectedStudent?.totalQuestions })}</strong></span>
            <span>{t('pages.assessmentMonitor.drawerTimeRemaining')} <strong>{t('pages.assessmentMonitor.minutesLeft', { mins: selectedStudent?.timeRemainingMinutes })}</strong></span>
          </div>
        </div>

        {/* Special Actions if Device Takeover or Concurrent Login is detected */}
        {selectedStudent?.violations.some((v) => v.type === 'DEVICE_TAKEOVER_REQUEST') && (
          <Alert
            message={t('pages.assessmentMonitor.takeoverAlertTitle')}
            description={
              <div className="mt-1">
                <div className="text-xs mb-2">
                  {t('pages.assessmentMonitor.takeoverAlertDesc')}
                </div>
                <Space size="small">
                  <Button
                    type="primary"
                    size="small"
                    className="velica-btn-primary"
                    icon={<CheckCircle2 size={13} />}
                    onClick={() => handleApproveDeviceSwitch(selectedStudent.id)}
                  >
                    {t('pages.assessmentMonitor.approveTakeoverBtn')}
                  </Button>
                </Space>
              </div>
            }
            type="warning"
            showIcon
            className="mb-3 rounded-2"
          />
        )}

        {selectedStudent?.violations.some((v) => v.type === 'CONCURRENT_LOGIN_ATTEMPT' || v.type === 'REMOTE_CONTROL_SUSPECTED') && (
          <Alert
            message={t('pages.assessmentMonitor.fraudAlertTitle')}
            description={
              <div className="mt-1">
                <div className="text-xs mb-2">
                  {t('pages.assessmentMonitor.fraudAlertDesc')}
                </div>
                <Space size="small">
                  <Popconfirm
                    title={t('pages.assessmentMonitor.suspendConfirmTitle')}
                    description={t('pages.assessmentMonitor.suspendConfirmDesc')}
                    onConfirm={() => handleSuspendExam(selectedStudent.id)}
                    okText={t('pages.assessmentMonitor.suspendOkBtn')}
                    cancelText={t('common.cancel')}
                    okButtonProps={{ danger: true }}
                  >
                    <Button danger size="small" icon={<Ban size={13} />}>
                      {t('pages.assessmentMonitor.suspendBtn')}
                    </Button>
                  </Popconfirm>
                  <Button
                    size="small"
                    icon={<Radio size={13} />}
                    onClick={() => handleSendWarning(selectedStudent.studentName)}
                  >
                    {t('pages.assessmentMonitor.sendRedWarningBtn')}
                  </Button>
                </Space>
              </div>
            }
            type="error"
            showIcon
            className="mb-3 rounded-2"
          />
        )}

        {selectedStudent?.status === 'IN_PROGRESS' && (
          <div className="mb-3 p-2 bg-light rounded-2 border d-flex items-center justify-between">
            <span className="text-xs text-secondary">{t('pages.assessmentMonitor.roomActionsLabel')}</span>
            <Space size="small">
              <Button
                size="small"
                icon={<Radio size={13} />}
                onClick={() => selectedStudent && handleSendWarning(selectedStudent.studentName)}
              >
                {t('pages.assessmentMonitor.sendWarningBtn')}
              </Button>
              <Popconfirm
                title={t('pages.assessmentMonitor.forceSubmitConfirmTitle', { name: selectedStudent?.studentName })}
                description={t('pages.assessmentMonitor.forceSubmitConfirmDesc')}
                onConfirm={() => selectedStudent && handleForceSubmit(selectedStudent.id, selectedStudent.studentName)}
                okText={t('pages.assessmentMonitor.forceSubmitOkBtn')}
                cancelText={t('common.cancel')}
                okButtonProps={{ danger: true }}
              >
                <Button danger size="small" icon={<MonitorX size={13} />}>
                  {t('pages.assessmentMonitor.forceSubmitBtn')}
                </Button>
              </Popconfirm>
            </Space>
          </div>
        )}

        <div className="fw-semibold text-xs text-secondary-color mb-2 text-uppercase tracking-wider">
          {t('pages.assessmentMonitor.violationLogHeading', { count: selectedStudent?.violations.length || 0 })}
        </div>

        <Timeline
          items={selectedStudent?.violations.map((v) => {
            const isCritical =
              v.type === 'CONCURRENT_LOGIN_ATTEMPT' ||
              v.type === 'REMOTE_CONTROL_SUSPECTED' ||
              v.type === 'DEVICE_TAKEOVER_REQUEST' ||
              v.type === 'DEVTOOLS_DETECTED' ||
              v.type === 'DOM_TAMPER_DETECTED';

            const tagColor =
              v.type === 'CONCURRENT_LOGIN_ATTEMPT'
                ? 'red'
                : v.type === 'DEVTOOLS_DETECTED'
                ? 'magenta'
                : v.type === 'DOM_TAMPER_DETECTED'
                ? 'purple'
                : v.type === 'DEVICE_TAKEOVER_REQUEST'
                ? 'gold'
                : v.type === 'REMOTE_CONTROL_SUSPECTED'
                ? 'volcano'
                : 'orange';

            return {
              color: isCritical ? 'red' : 'orange',
              children: (
                <div
                  className="mb-2 p-2 rounded-2 border border-transparent hover:border-slate-200 hover:bg-slate-50 cursor-pointer transition-colors"
                  onClick={() => setSelectedViolation(v)}
                >
                  <div className="d-flex items-center justify-between gap-1 mb-1">
                    <Tag color={tagColor} className="m-0 font-semibold text-2xs">
                      {v.type === 'CONCURRENT_LOGIN_ATTEMPT'
                        ? t('pages.assessmentMonitor.typeConcurrent')
                        : v.type === 'DEVICE_TAKEOVER_REQUEST'
                        ? t('pages.assessmentMonitor.typeTakeover')
                        : v.type === 'REMOTE_CONTROL_SUSPECTED'
                        ? t('pages.assessmentMonitor.typeRemote')
                        : v.type === 'DEVTOOLS_DETECTED'
                        ? t('pages.assessmentMonitor.typeDevtools')
                        : v.type === 'DOM_TAMPER_DETECTED'
                        ? t('pages.assessmentMonitor.typeDomTamper')
                        : v.type}
                    </Tag>
                    <Space size={6}>
                      <span className="text-2xs text-muted-color">{v.timestamp}</span>
                      <Button
                        type="link"
                        size="small"
                        className="p-0 h-auto text-2xs"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedViolation(v);
                        }}
                      >
                        {t('common.viewDetails')}
                      </Button>
                    </Space>
                  </div>
                  <div className="text-xs text-dark leading-snug">{v.description}</div>
                  {v.deviceInfo && (
                    <div className="text-2xs text-muted-color mt-1 font-mono bg-white p-1 rounded border">
                      {v.deviceInfo}
                    </div>
                  )}
                  {v.ipAddress && (
                    <div className="text-2xs text-secondary-color mt-0.5">
                      {t('pages.assessmentMonitor.sourceIpPrefix')} <span className="font-mono fw-semibold">{v.ipAddress}</span>
                    </div>
                  )}
                </div>
              ),
            };
          })}
        />
      </Drawer>

      {/* UC63: Student Violation Event Detail Modal */}
      <Modal
        title={
          <div className="d-flex items-center gap-2">
            <ShieldAlert size={17} className="text-danger" />
            <span>{t('pages.assessmentMonitor.violationDetailTitle')}</span>
          </div>
        }
        open={Boolean(selectedViolation)}
        onCancel={() => setSelectedViolation(null)}
        centered
        width={520}
        footer={[
          <Button key="close" type="primary" onClick={() => setSelectedViolation(null)} className="velica-btn-primary">
            {t('common.close')}
          </Button>,
        ]}
      >
        {selectedViolation && (
          <div className="d-flex flex-col gap-3">
            <div className="p-3 bg-light rounded-2 border">
              <div className="d-flex items-center justify-between gap-2 mb-1">
                <Text strong>{selectedStudent?.studentName || '—'}</Text>
                <Tag color="red" className="m-0 font-semibold">{selectedViolation.type}</Tag>
              </div>
              <div className="text-xs text-muted-color">
                {selectedStudent?.studentEmail || '—'} • {t('pages.assessmentMonitor.violationTimeLabel')}:{' '}
                <strong className="font-mono">{selectedViolation.timestamp}</strong>
              </div>
            </div>

            <div>
              <Text type="secondary" className="text-xs d-block mb-1 font-semibold">
                {t('pages.assessmentMonitor.violationSignalDescLabel')}
              </Text>
              <div className="p-3 bg-white border rounded-2 text-sm text-primary-color">
                {selectedViolation.description}
              </div>
            </div>

            <Row gutter={[12, 12]}>
              <Col span={12}>
                <div className="p-2.5 bg-light rounded-2 border">
                  <div className="text-2xs text-muted-color">{t('pages.assessmentMonitor.violationDeviceLabel')}</div>
                  <div className="text-xs font-mono fw-semibold mt-0.5">{selectedViolation.deviceInfo || '—'}</div>
                </div>
              </Col>
              <Col span={12}>
                <div className="p-2.5 bg-light rounded-2 border">
                  <div className="text-2xs text-muted-color">{t('pages.assessmentMonitor.sourceIpPrefix')}</div>
                  <div className="text-xs font-mono fw-semibold mt-0.5">{selectedViolation.ipAddress || '—'}</div>
                </div>
              </Col>
            </Row>
          </div>
        )}
      </Modal>

      {/* UC59: Finalize Student Exam Attempt Modal */}
      <Modal
        title={t('monitor.finalizeModalTitle')}
        open={Boolean(finalizeTarget)}
        onCancel={() => setFinalizeTarget(null)}
        onOk={handleConfirmFinalizeAttempt}
        centered
        okText={t('common.confirm')}
        cancelText={t('common.cancel')}
        okButtonProps={{ danger: true }}
      >
        {finalizeTarget && (
          <div className="space-y-3">
            <p className="text-xs text-secondary-color">
              {t('monitor.finalizeModalDesc', {
                name: finalizeTarget.studentName,
                answered: finalizeTarget.answeredCount,
                total: finalizeTarget.totalQuestions,
              })}
            </p>
            <Input.TextArea
              rows={3}
              value={finalizeReason}
              onChange={(e) => setFinalizeReason(e.target.value)}
              placeholder={t('monitor.finalizeReasonLabel')}
            />
          </div>
        )}
      </Modal>

      {/* UC65: View Finalized Student Exam Submission Modal */}
      <Modal
        title={t('monitor.submissionDrawerTitle', { name: inspectedStudentName })}
        open={submissionDrawerOpen}
        onCancel={() => setSubmissionDrawerOpen(false)}
        centered
        width={680}
        footer={[
          <Button key="close" onClick={() => setSubmissionDrawerOpen(false)} className="velica-btn-action">
            {t('common.close')}
          </Button>,
        ]}
      >
        {!inspectedSubmission ? (
          <Empty description={t('common.noData')} />
        ) : (
          <List
            dataSource={inspectedSubmission.answers}
            renderItem={(ans, idx) => (
              <List.Item className="d-block p-3 mb-2 rounded-3 border bg-light">
                <div className="font-semibold text-xs text-brand-color mb-1">
                  #{idx + 1} [{ans.questionType}] — {ans.questionContent}
                </div>
                <div className="text-xs text-primary-color">
                  <strong>{t('pages.assessmentMonitor.answerPrefix')}</strong>{' '}
                  {ans.studentAnswer && ans.studentAnswer.trim() ? (
                    ans.studentAnswer
                  ) : (
                    <Tag color="warning">{t('pages.assessmentMonitor.unansweredTag')}</Tag>
                  )}
                </div>
              </List.Item>
            )}
          />
        )}
      </Modal>

      {/* UC66-UC69: Exam Session Operational Notes Modal */}
      <Modal
        title={t('monitor.sessionNotesTitle')}
        open={notesDrawerOpen}
        onCancel={() => {
          setNotesDrawerOpen(false);
          setEditingNote(null);
          noteForm.resetFields();
        }}
        centered
        width={640}
        footer={[
          <Button
            key="close"
            onClick={() => {
              setNotesDrawerOpen(false);
              setEditingNote(null);
              noteForm.resetFields();
            }}
            className="velica-btn-action"
          >
            {t('common.close')}
          </Button>,
        ]}
      >
        <Form form={noteForm} layout="vertical" className="p-3 bg-light rounded-3 border mb-4">
          <Form.Item name="affectedScope" label={t('monitor.noteScope')} rules={[{ required: true }]}>
            <Input placeholder={t('pages.assessmentMonitor.noteScopePlaceholder')} />
          </Form.Item>
          <Form.Item name="incidentTime" label={t('pages.assessmentMonitor.incidentTimeLabel')} initialValue={new Date().toISOString().slice(0, 16)}>
            <Input />
          </Form.Item>
          <Form.Item name="content" label={t('monitor.noteContent')} rules={[{ required: true }]}>
            <Input.TextArea rows={3} />
          </Form.Item>
          <Space>
            <Button type="primary" icon={<Plus size={14} />} onClick={handleSaveSessionNote} className="velica-btn-primary">
              {editingNote ? t('common.save') : t('monitor.addSessionNote')}
            </Button>
            {editingNote && (
              <Button
                onClick={() => {
                  setEditingNote(null);
                  noteForm.resetFields();
                }}
              >
                {t('common.cancel')}
              </Button>
            )}
          </Space>
        </Form>

        {sessionNotes.length === 0 ? (
          <Empty description={t('common.noData')} />
        ) : (
          <List
            dataSource={sessionNotes}
            renderItem={(note) => (
              <List.Item className="d-block p-3 mb-2 rounded-3 border bg-white">
                <div className="d-flex items-start justify-between gap-2 mb-1">
                  <Tag color="blue" className="m-0 text-xs">{note.affectedScope}</Tag>
                  <Space size={4}>
                    <Button
                      type="text"
                      size="small"
                      icon={<Edit size={13} />}
                      onClick={() => {
                        setEditingNote(note);
                        noteForm.setFieldsValue({
                          affectedScope: note.affectedScope,
                          incidentTime: note.incidentTime,
                          content: note.content,
                        });
                      }}
                    />
                    <Popconfirm
                      title={t('common.delete')}
                      onConfirm={() => handleDeleteSessionNote(note.id)}
                      okText={t('common.confirm')}
                      cancelText={t('common.cancel')}
                    >
                      <Button type="text" size="small" danger icon={<Trash2 size={13} />} />
                    </Popconfirm>
                  </Space>
                </div>
                <div className="text-xs text-primary-color mb-1">{note.content}</div>
                <div className="text-2xs text-muted-color">
                  {note.incidentTime} — {note.createdBy}
                </div>
              </List.Item>
            )}
          />
        )}
      </Modal>
    </div>
  );
};
