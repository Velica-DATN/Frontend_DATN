import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  Card,
  Tag,
  Button,
  Input,
  Select,
  Row,
  Col,
  Space,
  Modal,
  Form,
  InputNumber,
  message,
  Tooltip,
  Alert,
  Drawer,
  Segmented,
  Empty,
  Popconfirm,
} from 'antd';
import { ActionTable as Table } from '@/components/velica/ActionTable/ActionTable';
import { notifySuccess, notifyError } from '@/utils/notify';
import { isLowScore } from '@/utils/scoreUtils';
import {
  Download,
  Search,
  CheckCircle2,
  AlertTriangle,
  Edit3,
  RotateCcw,
  History,
  ShieldAlert,
  Lock,
  Unlock,
  Eye,
  EyeOff,
  Link2,
} from 'lucide-react';
import {
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  Cell,
  PieChart,
  Pie,
} from 'recharts';
import { useTranslation } from 'react-i18next';
import {
  ClassRoom,
  ClassMember,
  Syllabus,
  SyllabusAssessmentItem,
  GradeAuditLog,
  Assessment,
  Submission,
  ClassroomGradebookConfig,
  GradeAggregationRule,
} from '../../../../interfaces/velica.interfaces';
import { mockService } from '../../../../api/mocks/mockService';
import { StatCard } from '../../../../components/velica/StatCard/StatCard';
import {
  AGGREGATION_RULE_CATALOG,
  AUDIT_MODIFICATION_TYPE_CATALOG,
} from '../../../../constants/catalogConstants';
import { ASSESSMENT_STATUS } from '../../../../constants/assessmentConstants';

interface ClassGradebookTabProps {
  currentClass: ClassRoom | null;
  members: ClassMember[];
  syllabi: Syllabus[];
  onViewStudentStats?: (member: ClassMember) => void;
}

export interface StudentGradeRecord {
  memberId: string;
  userId: string;
  fullName: string;
  email: string;
  scores: Record<string, number | null>;
  finalScore10: number;
  status: 'PASSED' | 'FAILED';
  note?: string;
}

export function calculateStudentGrade(
  scores: Record<string, number | null>,
  assessments: SyllabusAssessmentItem[]
): {
  finalScore10: number;
  status: 'PASSED' | 'FAILED';
} {
  let totalWeighted = 0;
  let totalWeight = 0;
  let finalExamFailed = false;

  assessments.forEach((asm, idx) => {
    const key = `asm_${asm.no || idx + 1}`;
    const score = scores[key] ?? null;
    const weight = asm.weight || 0;
    totalWeight += weight;

    if (score !== null && score !== undefined) {
      totalWeighted += score * weight;
    }

    if (asm.type === 'Final exam' && score !== null && score < 4.0) {
      finalExamFailed = true;
    }
  });

  const rawFinal10 = totalWeight > 0 ? totalWeighted / totalWeight : 0;
  const finalScore10 = Math.min(10, Math.max(0, Number(rawFinal10.toFixed(2))));
  const passed = finalScore10 >= 4.0 && !finalExamFailed;

  return {
    finalScore10,
    status: passed ? 'PASSED' : 'FAILED',
  };
}

export const ClassGradebookTab: React.FC<ClassGradebookTabProps> = ({
  currentClass,
  members,
  syllabi,
}) => {
  const { t } = useTranslation();
  const classId = currentClass?.id || 'cls-101';

  const linkedSyllabus = useMemo(() => {
    if (!currentClass?.syllabusId) return syllabi[0] || null;
    return syllabi.find((s) => s.id === currentClass.syllabusId) || syllabi[0] || null;
  }, [currentClass, syllabi]);

  // Dynamically read from Syllabus — no hardcoded assessment category array
  const syllabusItems: SyllabusAssessmentItem[] = useMemo(() => {
    return linkedSyllabus?.assessments || [];
  }, [linkedSyllabus]);

  const studentMembers = useMemo(() => {
    return members.filter((m) => m.role === 'STUDENT' && !m.isDeleted);
  }, [members]);

  const storageKey = `velica_mock_gradebook_${classId}`;

  const [gradeRecords, setGradeRecords] = useState<StudentGradeRecord[]>([]);
  const [gradebookConfig, setGradebookConfig] = useState<ClassroomGradebookConfig>({
    classId,
    isLocked: false,
    columnVisibility: { FINAL: 'PRIVATE' },
    mappings: {},
  });
  const [classAssessments, setClassAssessments] = useState<Assessment[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);

  const [searchText, setSearchText] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PASSED' | 'FAILED'>('ALL');
  const [scoreRankFilter, setScoreRankFilter] = useState<string>('ALL');

  // Edit Offline Marks Drawer
  const [editingStudent, setEditingStudent] = useState<StudentGradeRecord | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editForm] = Form.useForm();
  const [previewScore, setPreviewScore] = useState<{
    finalScore10: number;
    status: 'PASSED' | 'FAILED';
  } | null>(null);

  // Mapping Drawer (UC80)
  const [mappingDrawerOpen, setMappingDrawerOpen] = useState(false);
  const [mappingForm] = Form.useForm();

  // Unlock Modal (UC86)
  const [unlockModalOpen, setUnlockModalOpen] = useState(false);
  const [unlockReason, setUnlockReason] = useState('');

  // Grade Audit Drawer (UC87)
  const [classAudits, setClassAudits] = useState<GradeAuditLog[]>([]);
  const [isAuditDrawerOpen, setIsAuditDrawerOpen] = useState(false);
  const [selectedStudentForAudit, setSelectedStudentForAudit] = useState<StudentGradeRecord | null>(null);
  const [auditSearchText, setAuditSearchText] = useState('');
  const [auditTypeFilter, setAuditTypeFilter] = useState<'ALL' | 'MANUAL' | 'APPEAL'>('ALL');

  const loadGradebookMeta = useCallback(async () => {
    const [cfg, allAsms, allSubs, audits] = await Promise.all([
      mockService.getGradebookConfig(classId),
      mockService.getAssessments(),
      mockService.getSubmissions(),
      mockService.getGradeAuditLogs({ classId }),
    ]);
    setGradebookConfig(cfg);
    setClassAssessments(
      allAsms.filter((a) => (a.classId === classId || !a.classId) && a.status === ASSESSMENT_STATUS.PUBLISHED)
    );
    setSubmissions(allSubs);
    setClassAudits(audits);
  }, [classId]);

  useEffect(() => {
    loadGradebookMeta();
  }, [loadGradebookMeta]);

  // Resolve mapped score for a student and grade item using SINGLE / MAX / AVERAGE (UC80)
  const resolveMappedScore = useCallback(
    (student: ClassMember, itemKey: string): number | null => {
      const mapping = gradebookConfig.mappings?.[itemKey];
      if (!mapping || mapping.assessmentIds.length === 0) return null;

      const matchedScores = mapping.assessmentIds
        .map((asmId) => {
          const sub = submissions.find(
            (s) =>
              s.assessmentId === asmId &&
              (s.studentId === student.userId || s.studentName === student.fullName)
          );
          return sub?.score ?? null;
        })
        .filter((s): s is number => s !== null && s !== undefined);

      if (matchedScores.length === 0) return null;
      if (mapping.rule === 'MAX') return Math.max(...matchedScores);
      if (mapping.rule === 'AVERAGE') {
        return Number((matchedScores.reduce((a, b) => a + b, 0) / matchedScores.length).toFixed(2));
      }
      return matchedScores[0];
    },
    [gradebookConfig.mappings, submissions]
  );

  useEffect(() => {
    let savedMap: Record<string, Record<string, number | null>> = {};
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          parsed.forEach((rec: StudentGradeRecord) => {
            savedMap[rec.memberId] = rec.scores || {};
          });
        }
      }
    } catch {
      // ignore
    }

    const records: StudentGradeRecord[] = studentMembers.map((m, idx) => {
      const existingScores = savedMap[m.id] || {};
      const scores: Record<string, number | null> = {};

      syllabusItems.forEach((asm, aIdx) => {
        const key = `asm_${asm.no || aIdx + 1}`;
        const mapping = gradebookConfig.mappings?.[key];
        if (mapping && mapping.assessmentIds.length > 0) {
          scores[key] = resolveMappedScore(m, key);
        } else if (key in existingScores) {
          scores[key] = existingScores[key];
        } else {
          // Seed deterministic initial scores if no saved record yet
          const baseAvg = m.averageScore ?? 7.5;
          const variance = (((idx * 7 + aIdx * 11) % 9) - 4) * 0.2;
          scores[key] = m.isBanned
            ? 0
            : Math.min(10, Math.max(2.5, Number((baseAvg + variance).toFixed(1))));
        }
      });

      const calc = calculateStudentGrade(scores, syllabusItems);
      return {
        memberId: m.id,
        userId: m.userId,
        fullName: m.fullName,
        email: m.email,
        scores,
        finalScore10: calc.finalScore10,
        status: calc.status,
        note: m.isBanned ? t('statuses.SUSPENDED') : undefined,
      };
    });

    setGradeRecords(records);
  }, [studentMembers, syllabusItems, storageKey, gradebookConfig.mappings, resolveMappedScore, t]);

  const saveRecords = (newRecords: StudentGradeRecord[]) => {
    setGradeRecords(newRecords);
    localStorage.setItem(storageKey, JSON.stringify(newRecords));
  };

  const filteredRecords = useMemo(() => {
    return gradeRecords.filter((rec) => {
      const matchesSearch =
        rec.fullName.toLowerCase().includes(searchText.toLowerCase()) ||
        rec.email.toLowerCase().includes(searchText.toLowerCase());
      const matchesStatus = statusFilter === 'ALL' || rec.status === statusFilter;
      let matchesRank = true;
      if (scoreRankFilter === 'EXCELLENT') matchesRank = rec.finalScore10 >= 8.5;
      else if (scoreRankFilter === 'GOOD') matchesRank = rec.finalScore10 >= 7.0 && rec.finalScore10 < 8.5;
      else if (scoreRankFilter === 'AVERAGE') matchesRank = rec.finalScore10 >= 5.5 && rec.finalScore10 < 7.0;
      else if (scoreRankFilter === 'BELOW_AVERAGE') matchesRank = rec.finalScore10 >= 4.0 && rec.finalScore10 < 5.5;
      else if (scoreRankFilter === 'FAILED') matchesRank = rec.finalScore10 < 4.0;
      return matchesSearch && matchesStatus && matchesRank;
    });
  }, [gradeRecords, searchText, statusFilter, scoreRankFilter]);

  const stats = useMemo(() => {
    if (gradeRecords.length === 0) {
      return { total: 0, avg10: 0, passedCount: 0, passedRate: 0, excellentCount: 0, failedCount: 0, highestScore: 0, lowestScore: 0 };
    }
    const total = gradeRecords.length;
    const sum10 = gradeRecords.reduce((acc, r) => acc + r.finalScore10, 0);
    const passedCount = gradeRecords.filter((r) => r.status === 'PASSED').length;
    const excellentCount = gradeRecords.filter((r) => r.finalScore10 >= 8.5).length;
    const failedCount = gradeRecords.filter((r) => r.status === 'FAILED').length;
    return {
      total,
      avg10: Number((sum10 / total).toFixed(2)),
      passedCount,
      passedRate: Number(((passedCount / total) * 100).toFixed(1)),
      excellentCount,
      failedCount,
      highestScore: Math.max(...gradeRecords.map((r) => r.finalScore10)),
      lowestScore: Math.min(...gradeRecords.map((r) => r.finalScore10)),
    };
  }, [gradeRecords]);

  const distributionData = useMemo(() => {
    const buckets = [
      { band: '8.5 - 10.0', name: t('categories.performanceTiers.EXCELLENT'), count: 0, color: '#10B981' },
      { band: '7.0 - 8.4', name: t('categories.performanceTiers.GOOD'), count: 0, color: '#06B6D4' },
      { band: '5.5 - 6.9', name: t('categories.performanceTiers.AVERAGE'), count: 0, color: '#3B82F6' },
      { band: '< 5.5', name: t('categories.performanceTiers.AT_RISK'), count: 0, color: '#EF4444' },
    ];
    gradeRecords.forEach((r) => {
      const s = r.finalScore10;
      if (s >= 8.5) buckets[0].count++;
      else if (s >= 7.0) buckets[1].count++;
      else if (s >= 5.5) buckets[2].count++;
      else buckets[3].count++;
    });
    return buckets;
  }, [gradeRecords, t]);

  // Toggle column visibility (UC82)
  const handleToggleVisibility = async (colKey: string, colName: string) => {
    const currentVis = gradebookConfig.columnVisibility?.[colKey] || 'PRIVATE';
    const nextVis = currentVis === 'PUBLIC' ? 'PRIVATE' : 'PUBLIC';
    try {
      const updated = await mockService.setGradebookVisibility(classId, colKey, colName, nextVis);
      setGradebookConfig(updated);
      await loadGradebookMeta();
      notifySuccess(
        t('gradebook.toggleVisibilitySuccess', {
          col: colName,
          mode: t(`statuses.${nextVis}`),
        })
      );
    } catch (err: any) {
      notifyError(err, t('gradebook.toggleVisibilityErr'));
    }
  };

  // Lock / Unlock Gradebook (UC85, UC86)
  const handleLockGradebook = async () => {
    try {
      const updated = await mockService.lockGradebook(classId);
      setGradebookConfig(updated);
      await loadGradebookMeta();
      notifySuccess(t('gradebook.lockSuccess'));
    } catch (err: any) {
      notifyError(err, t('gradebook.lockErr'));
    }
  };

  const handleConfirmUnlock = async () => {
    if (!unlockReason.trim()) {
      notifyError(t('gradebook.unlockReasonLabel'));
      return;
    }
    try {
      const updated = await mockService.unlockGradebook(classId, unlockReason);
      setGradebookConfig(updated);
      setUnlockModalOpen(false);
      setUnlockReason('');
      await loadGradebookMeta();
      notifySuccess(t('gradebook.unlockSuccess'));
    } catch (err: any) {
      notifyError(err, t('gradebook.unlockErr'));
    }
  };

  // Save Assessment Mapping (UC80)
  const handleSaveMapping = async () => {
    try {
      const values = await mappingForm.validateFields();
      if (values.rule === 'SINGLE' && (values.assessmentIds || []).length > 1) {
        notifyError(t('gradebook.singleRuleErr'));
        return;
      }
      const item = syllabusItems.find((a, idx) => `asm_${a.no || idx + 1}` === values.itemKey);
      const updated = await mockService.mapAssessmentsToGradeItem(
        classId,
        values.itemKey,
        item?.category || values.itemKey,
        values.assessmentIds || [],
        values.rule as GradeAggregationRule
      );
      setGradebookConfig(updated);
      setMappingDrawerOpen(false);
      await loadGradebookMeta();
      notifySuccess(t('gradebook.mappingSuccess'));
    } catch (err: any) {
      if (err && typeof err === 'object' && 'errorFields' in err) return;
      notifyError(err, t('gradebook.mappingErr'));
    }
  };

  // Open Edit Offline Marks (UC83)
  const handleOpenEdit = (student: StudentGradeRecord) => {
    if (gradebookConfig.isLocked) {
      message.warning(t('gradebook.lockedBanner'));
      return;
    }
    setEditingStudent(student);
    const initialValues: Record<string, number | null | string> = {};
    syllabusItems.forEach((asm, idx) => {
      const key = `asm_${asm.no || idx + 1}`;
      initialValues[key] = student.scores[key] ?? null;
    });
    initialValues['reason'] = '';
    editForm.setFieldsValue(initialValues);
    setPreviewScore({ finalScore10: student.finalScore10, status: student.status });
    setIsEditModalOpen(true);
  };

  const handleFormValuesChange = () => {
    const currentValues = editForm.getFieldsValue();
    setPreviewScore(calculateStudentGrade(currentValues, syllabusItems));
  };

  const handleSaveStudentScore = async () => {
    if (!editingStudent) return;
    try {
      const values = await editForm.validateFields();
      const reason = values.reason?.trim();
      if (!reason || reason.length < 5) {
        message.error(t('gradebook.unlockReasonLabel'));
        return;
      }

      const scoreValues: Record<string, number | null> = {};
      syllabusItems.forEach((asm, idx) => {
        const key = `asm_${asm.no || idx + 1}`;
        const isMapped = (gradebookConfig.mappings?.[key]?.assessmentIds?.length || 0) > 0;
        if (isMapped) {
          scoreValues[key] = editingStudent.scores[key] ?? null;
        } else {
          scoreValues[key] = values[key] === undefined ? null : values[key];
        }
      });

      const calc = calculateStudentGrade(scoreValues, syllabusItems);

      for (let i = 0; i < syllabusItems.length; i++) {
        const asm = syllabusItems[i];
        const key = `asm_${asm.no || i + 1}`;
        const isMapped = (gradebookConfig.mappings?.[key]?.assessmentIds?.length || 0) > 0;
        if (isMapped) continue;

        const oldVal = editingStudent.scores[key] ?? null;
        const newVal = scoreValues[key] ?? null;
        if (oldVal !== newVal) {
          await mockService.recordGradeAudit({
            type: 'MANUAL',
            classId,
            className: currentClass?.name || classId,
            studentId: editingStudent.memberId,
            studentName: editingStudent.fullName,
            componentName: asm.category || asm.type,
            oldScore: oldVal,
            newScore: newVal ?? 0,
            reason: newVal === null ? `${t('gradebook.clearManualPrefix')} ${reason}` : reason,
          });
        }
      }

      const updatedRecords = gradeRecords.map((r) =>
        r.memberId === editingStudent.memberId
          ? { ...r, scores: scoreValues, finalScore10: calc.finalScore10, status: calc.status }
          : r
      );

      saveRecords(updatedRecords);
      await loadGradebookMeta();
      notifySuccess(t('gradebook.updateStudentSuccess', { name: editingStudent.fullName }));
      setIsEditModalOpen(false);
      setEditingStudent(null);
    } catch (err) {
      if (err && typeof err === 'object' && 'errorFields' in err) return;
      notifyError(err, t('gradebook.updateStudentErr'));
    }
  };

  // Export Gradebook CSV UTF-8 BOM (UC84: distinguish blank vs 0)
  const handleExportExcel = () => {
    let csv = '\uFEFF';
    csv += `GRADEBOOK REPORT - ${currentClass?.name || classId} (${currentClass?.code || ''})\n`;
    csv += `Status: ${gradebookConfig.isLocked ? 'LOCKED' : 'OPEN'} | Exported: ${new Date().toLocaleString()}\n\n`;

    const headers = [
      t('common.stt'),
      'Full Name',
      'Email',
      ...syllabusItems.map((a) => `"${a.category} (${a.weight}%)"`),
      'Final Score (10)',
      'Result',
    ];
    csv += headers.join(',') + '\n';

    gradeRecords.forEach((rec, idx) => {
      const compScores = syllabusItems.map((a, aIdx) => {
        const key = `asm_${a.no || aIdx + 1}`;
        const val = rec.scores[key];
        // Distinguish explicit 0 from blank/null
        return val !== null && val !== undefined ? Number(val).toFixed(1) : '';
      });

      csv += [
        idx + 1,
        `"${rec.fullName}"`,
        `"${rec.email}"`,
        ...compScores,
        rec.finalScore10.toFixed(2),
        `"${rec.status === 'PASSED' ? t('statuses.PASSED') : t('statuses.FAILED')}"`,
      ].join(',') + '\n';
    });

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `Gradebook_${currentClass?.code || classId}_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    message.success(t('common.success'));
  };

  const tableColumns = useMemo(() => {
    const baseColumns: any[] = [
      {
        title: t('common.stt'),
        key: 'index',
        width: 55,
        align: 'center' as const,
        render: (_: unknown, __: unknown, idx: number) => (
          <span className="font-semibold text-secondary-color">#{idx + 1}</span>
        ),
      },
      {
        title: t('roles.STUDENT'),
        dataIndex: 'fullName',
        key: 'fullName',
        width: 200,
        ellipsis: true,
        render: (name: string, record: StudentGradeRecord) => (
          <div style={{ maxWidth: 185 }}>
            <div className="font-semibold text-primary-color text-truncate">{name}</div>
            <div className="text-xs text-muted-color text-truncate">{record.email}</div>
          </div>
        ),
      },
    ];

    syllabusItems.forEach((asm, aIdx) => {
      const key = `asm_${asm.no || aIdx + 1}`;
      const mapping = gradebookConfig.mappings?.[key];
      const isMapped = Boolean(mapping && mapping.assessmentIds.length > 0);
      const visibility = gradebookConfig.columnVisibility?.[key] || 'PRIVATE';

      baseColumns.push({
        title: (
          <div className="text-center">
            <div className="font-semibold text-xs leading-tight">{asm.category}</div>
            <div className="d-flex items-center justify-center gap-1 mt-1 flex-wrap">
              <Tag color={asm.type === 'Final exam' ? 'volcano' : 'blue'} className="text-2xs m-0 px-1 py-0">
                {asm.weight}%
              </Tag>
              {isMapped && (
                <Tooltip title={`${t('gradebook.sourceMapped')} (${mapping?.rule})`}>
                  <Tag color="cyan" className="text-2xs m-0 px-1 py-0">
                    {mapping?.rule}
                  </Tag>
                </Tooltip>
              )}
              <Tooltip title={t('gradebook.visibilityCol')}>
                <Tag
                  color={visibility === 'PUBLIC' ? 'green' : 'default'}
                  className="text-2xs m-0 px-1 py-0 cursor-pointer"
                  onClick={() => handleToggleVisibility(key, asm.category)}
                >
                  {visibility === 'PUBLIC' ? t('statuses.PUBLIC') : t('statuses.PRIVATE')}
                </Tag>
              </Tooltip>
            </div>
          </div>
        ),
        key,
        width: 145,
        align: 'center' as const,
        render: (_: unknown, record: StudentGradeRecord) => {
          const score = record.scores[key];
          if (score === null || score === undefined) {
            return <span className="text-muted-color">—</span>;
          }
          const scoreColorClass =
            score >= 8.5 ? 'text-success-color font-bold' : score < 4.0 ? 'text-danger-color font-bold' : 'text-primary-color font-semibold';
          return (
            <div className="d-flex flex-column items-center">
              <span className={`fs-14 ${scoreColorClass}`}>{Number(score).toFixed(1)}</span>
              <span className="text-2xs text-muted-color">
                {isMapped ? t('gradebook.sourceMapped') : t('gradebook.sourceOffline')}
              </span>
            </div>
          );
        },
      });
    });

    const finalVisibility = gradebookConfig.columnVisibility?.FINAL || 'PRIVATE';

    baseColumns.push(
      {
        title: (
          <div className="text-center font-bold text-brand-color">
            <div>Final (10)</div>
            <Tooltip title={t('gradebook.finalVisibilityHint')}>
              <Tag
                color={finalVisibility === 'PUBLIC' ? 'green' : 'default'}
                className="text-2xs m-0 mt-1 cursor-pointer"
                onClick={() => handleToggleVisibility('FINAL', 'Final Score')}
              >
                {finalVisibility === 'PUBLIC' ? t('statuses.PUBLIC') : t('statuses.PRIVATE')}
              </Tag>
            </Tooltip>
          </div>
        ),
        dataIndex: 'finalScore10',
        key: 'finalScore10',
        width: 120,
        align: 'center' as const,
        render: (score: number) => {
          const badgeColor = score >= 8.5 ? 'green' : score >= 7.0 ? 'cyan' : score >= 4.0 ? 'orange' : 'red';
          return (
            <Tag color={badgeColor} className="font-bold fs-14 px-2 py-0.5 m-0">
              {score.toFixed(2)}
            </Tag>
          );
        },
      },
      {
        title: t('common.status'),
        dataIndex: 'status',
        key: 'status',
        width: 110,
        align: 'center' as const,
        render: (status: 'PASSED' | 'FAILED') =>
          status === 'PASSED' ? (
            <Tag color="success" className="font-semibold m-0">
              {t('statuses.PASSED')}
            </Tag>
          ) : (
            <Tag color="error" className="font-semibold m-0">
              {t('statuses.FAILED')}
            </Tag>
          ),
      },
      {
        title: t('common.actions'),
        key: 'action',
        width: 185,
        align: 'center' as const,
        fixed: 'right' as const,
        render: (_: unknown, record: StudentGradeRecord) => (
          <Space size={6}>
            <Button
              type="primary"
              size="small"
              disabled={gradebookConfig.isLocked}
              onClick={() => handleOpenEdit(record)}
              className="text-xs velica-btn-primary"
            >
              {t('common.edit')}
            </Button>
            <Button
              size="small"
              onClick={() => {
                setSelectedStudentForAudit(record);
                setIsAuditDrawerOpen(true);
              }}
              className="text-xs"
            >
              Audit
            </Button>
          </Space>
        ),
      }
    );

    return baseColumns;
  }, [syllabusItems, gradebookConfig, t]);

  if (syllabusItems.length === 0) {
    return (
      <Card className="velica-card">
        <Empty description={t('common.noData')} />
      </Card>
    );
  }

  return (
    <div className="velica-gradebook-container">
      {gradebookConfig.isLocked && (
        <Alert
          type="warning"
          showIcon
          icon={<Lock size={16} />}
          message={t('gradebook.lockedBanner')}
          description={
            gradebookConfig.lockedAt
              ? `${gradebookConfig.lockedBy || ''} — ${new Date(gradebookConfig.lockedAt).toLocaleString()}`
              : undefined
          }
          className="mb-4 rounded-3"
        />
      )}

      {/* Top KPI + Donut */}
      <Row gutter={[16, 16]} className="mb-4" align="stretch">
        <Col xs={24} lg={9}>
          <Row gutter={[10, 10]} style={{ height: '100%' }}>
            <Col xs={24} sm={12}>
              <StatCard title={t('roles.STUDENT')} value={stats.total} />
            </Col>
            <Col xs={24} sm={12}>
              <StatCard title="Avg (10)" value={`${stats.avg10} / 10`} />
            </Col>
            <Col xs={24} sm={12}>
              <StatCard
                title={t('statuses.PASSED')}
                value={`${stats.passedRate}%`}
                trend={{ value: `${stats.passedCount}/${stats.total}`, isPositive: stats.passedRate >= 80 }}
              />
            </Col>
            <Col xs={24} sm={12}>
              <StatCard
                title={t('categories.performanceTiers.EXCELLENT')}
                value={`${stats.excellentCount}`}
                subtext={`${t('statuses.FAILED')}: ${stats.failedCount}`}
              />
            </Col>
          </Row>
        </Col>

        <Col xs={24} lg={15}>
          <Card className="velica-card h-100" size="small">
            <div className="d-flex items-center justify-between gap-3 flex-wrap" style={{ minHeight: 155 }}>
              <div style={{ flex: '0 0 38%', height: 155 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={distributionData.filter((d) => d.count > 0)}
                      cx="50%"
                      cy="50%"
                      innerRadius={42}
                      outerRadius={66}
                      paddingAngle={3}
                      dataKey="count"
                      nameKey="name"
                    >
                      {distributionData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <RechartsTooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div style={{ flex: '1 1 58%', minWidth: 240 }} className="d-flex flex-col gap-1.5">
                {distributionData.map((item) => (
                  <div key={item.band} className="d-flex items-center justify-between text-xs">
                    <div className="d-flex items-center gap-2">
                      <span style={{ width: 10, height: 10, borderRadius: '50%', backgroundColor: item.color }} />
                      <span>{item.name}</span>
                    </div>
                    <strong>{item.count}</strong>
                  </div>
                ))}
              </div>
            </div>
          </Card>
        </Col>
      </Row>

      {/* Toolbar */}
      <div className="velica-filter-toolbar">
        <div className="velica-filter-search">
          <Input
            prefix={<Search size={16} className="text-muted-color" />}
            placeholder={t('common.search')}
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            allowClear
          />
        </div>

        <div className="d-flex items-center gap-2 flex-wrap">
          <Select
            value={statusFilter}
            onChange={setStatusFilter}
            className="w-160"
            options={[
              { label: t('common.all'), value: 'ALL' },
              { label: t('statuses.PASSED'), value: 'PASSED' },
              { label: t('statuses.FAILED'), value: 'FAILED' },
            ]}
          />

          <Button
            icon={<Link2 size={14} />}
            disabled={gradebookConfig.isLocked}
            onClick={() => {
              const firstKey = `asm_${syllabusItems[0]?.no || 1}`;
              const existing = gradebookConfig.mappings?.[firstKey];
              mappingForm.setFieldsValue({
                itemKey: firstKey,
                assessmentIds: existing?.assessmentIds || [],
                rule: existing?.rule || 'SINGLE',
              });
              setMappingDrawerOpen(true);
            }}
          >
            {t('gradebook.mappingBtn')}
          </Button>

          <Button icon={<Download size={14} />} onClick={handleExportExcel}>
            {t('common.export')}
          </Button>

          <Button
            icon={<History size={14} />}
            onClick={() => {
              setSelectedStudentForAudit(null);
              setIsAuditDrawerOpen(true);
            }}
          >
            Audit ({classAudits.length})
          </Button>

          {!gradebookConfig.isLocked ? (
            <Popconfirm
              title={t('gradebook.lockTitle')}
              description={t('gradebook.lockConfirmDesc')}
              onConfirm={handleLockGradebook}
              okText={t('common.confirm')}
              cancelText={t('common.cancel')}
            >
              <Button type="primary" icon={<Lock size={14} />} className="velica-btn-primary">
                {t('gradebook.lockGradebookBtn')}
              </Button>
            </Popconfirm>
          ) : (
            <Button
              danger
              icon={<Unlock size={14} />}
              onClick={() => setUnlockModalOpen(true)}
            >
              {t('gradebook.unlockGradebookBtn')}
            </Button>
          )}

          <Button
            icon={<RotateCcw size={14} />}
            onClick={() => {
              localStorage.removeItem(storageKey);
              window.location.reload();
            }}
          >
            {t('common.reset')}
          </Button>
        </div>
      </div>

      {/* Gradebook Table */}
      <div className="velica-table-container mb-4">
        <Table
          dataSource={filteredRecords}
          columns={tableColumns}
          rowKey="memberId"
          pagination={{ pageSize: 10, showSizeChanger: true }}
          scroll={{ x: 1200 }}
          bordered
          size="middle"
          onRowView={(record) => {
            if (!gradebookConfig.isLocked) {
              handleOpenEdit(record);
            } else {
              setSelectedStudentForAudit(record);
              setIsAuditDrawerOpen(true);
            }
          }}
          rowContextMenu={(record) => [
            {
              key: 'audit',
              label: t('common.viewDetails'),
              onClick: () => {
                setSelectedStudentForAudit(record);
                setIsAuditDrawerOpen(true);
              },
            },
            {
              key: 'edit',
              label: t('common.edit'),
              disabled: gradebookConfig.isLocked,
              onClick: () => handleOpenEdit(record),
            },
          ]}
        />
      </div>

      {/* Edit Offline Student Grade Modal (UC83) */}
      <Modal
        centered
        title={
          <div className="d-flex items-center gap-2">
            <Edit3 size={18} className="text-brand-color" />
            <span>{editingStudent?.fullName}</span>
          </div>
        }
        open={isEditModalOpen}
        onCancel={() => {
          setIsEditModalOpen(false);
          setEditingStudent(null);
        }}
        footer={[
          <Button
            key="cancel"
            onClick={() => {
              setIsEditModalOpen(false);
              setEditingStudent(null);
            }}
          >
            {t('common.cancel')}
          </Button>,
          <Button key="save" type="primary" onClick={handleSaveStudentScore} className="velica-btn-primary">
            {t('common.save')}
          </Button>,
        ]}
        width={600}
        destroyOnClose
      >
        {editingStudent && (
          <Form form={editForm} layout="vertical" onValuesChange={handleFormValuesChange}>
            <Row gutter={12}>
              {syllabusItems.map((asm, idx) => {
                const key = `asm_${asm.no || idx + 1}`;
                const isMapped = (gradebookConfig.mappings?.[key]?.assessmentIds?.length || 0) > 0;
                return (
                  <Col span={12} key={key}>
                    <Form.Item
                      name={key}
                      label={
                        <Space size={4}>
                          <span className="text-xs font-semibold">{asm.category} ({asm.weight}%)</span>
                          {isMapped && <Tag color="cyan" className="m-0 text-2xs">{t('gradebook.sourceMapped')}</Tag>}
                        </Space>
                      }
                    >
                      <InputNumber
                        min={0}
                        max={10}
                        step={0.1}
                        disabled={isMapped}
                        className="w-100"
                        placeholder={t('pages.teacherClassDetail.gradeScorePlaceholder')}
                      />
                    </Form.Item>
                  </Col>
                );
              })}
            </Row>

            <Form.Item
              name="reason"
              label={
                <span className="text-xs font-semibold text-brand-color">
                  <ShieldAlert size={13} className="inline me-1" />
                  {t('common.reason')}
                </span>
              }
              rules={[{ required: true }, { min: 5 }]}
            >
              <Input.TextArea rows={2} />
            </Form.Item>

            {previewScore && (
              <Alert
                type={previewScore.status === 'PASSED' ? 'success' : 'error'}
                message={`Final: ${previewScore.finalScore10.toFixed(2)} — ${t(`statuses.${previewScore.status}`)}`}
              />
            )}
          </Form>
        )}
      </Modal>

      {/* Map Assessments Drawer (UC80) */}
      <Drawer
        title={t('gradebook.mappingTitle')}
        open={mappingDrawerOpen}
        onClose={() => setMappingDrawerOpen(false)}
        width={500}
        footer={
          <div className="d-flex justify-end gap-2">
            <Button onClick={() => setMappingDrawerOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="primary" onClick={handleSaveMapping} className="velica-btn-primary">
              {t('common.save')}
            </Button>
          </div>
        }
      >
        <Form form={mappingForm} layout="vertical">
          <Form.Item name="itemKey" label="Syllabus Grade Item" rules={[{ required: true }]}>
            <Select
              onChange={(key) => {
                const existing = gradebookConfig.mappings?.[key];
                mappingForm.setFieldsValue({
                  assessmentIds: existing?.assessmentIds || [],
                  rule: existing?.rule || 'SINGLE',
                });
              }}
              options={syllabusItems.map((a, idx) => ({
                value: `asm_${a.no || idx + 1}`,
                label: `${a.category} (${a.weight}%)`,
              }))}
            />
          </Form.Item>

          <Form.Item name="rule" label={t('gradebook.aggregationRule')} rules={[{ required: true }]}>
            <Select
              options={AGGREGATION_RULE_CATALOG.map((r) => ({
                value: r.value,
                label: t(r.labelKey),
              }))}
            />
          </Form.Item>

          <Form.Item name="assessmentIds" label={t('gradebook.mappedAssessments')}>
            <Select
              mode="multiple"
              allowClear
              options={classAssessments.map((a) => ({
                value: a.id,
                label: `${a.title} (${t(`categories.assessmentTypes.${a.type}`)})`,
              }))}
            />
          </Form.Item>
        </Form>
      </Drawer>

      {/* Unlock Gradebook Modal (UC86) */}
      <Modal
        centered
        title={t('gradebook.unlockTitle')}
        open={unlockModalOpen}
        onCancel={() => setUnlockModalOpen(false)}
        onOk={handleConfirmUnlock}
        okText={t('common.confirm')}
        cancelText={t('common.cancel')}
      >
        <Alert type="warning" showIcon message={t('gradebook.unlockNote')} className="mb-3 text-xs" />
        <Input.TextArea
          rows={3}
          value={unlockReason}
          onChange={(e) => setUnlockReason(e.target.value)}
          placeholder={t('gradebook.unlockReasonLabel')}
        />
      </Modal>

      {/* Grade Audit Drawer (UC87) */}
      <Drawer
        title={selectedStudentForAudit ? `Audit: ${selectedStudentForAudit.fullName}` : 'Gradebook Audit Trail'}
        open={isAuditDrawerOpen}
        onClose={() => {
          setIsAuditDrawerOpen(false);
          setSelectedStudentForAudit(null);
        }}
        footer={
          <div className="d-flex justify-end">
            <Button
              onClick={() => {
                setIsAuditDrawerOpen(false);
                setSelectedStudentForAudit(null);
              }}
            >
              {t('common.close')}
            </Button>
          </div>
        }
        width={740}
      >
        <div className="mb-3 d-flex items-center justify-between flex-wrap gap-2">
          <Input
            prefix={<Search size={14} />}
            placeholder={t('common.search')}
            value={auditSearchText}
            onChange={(e) => setAuditSearchText(e.target.value)}
            style={{ width: 260 }}
            allowClear
          />
          <Segmented
            value={auditTypeFilter}
            onChange={(val) => setAuditTypeFilter(val as 'ALL' | 'MANUAL' | 'APPEAL')}
            options={AUDIT_MODIFICATION_TYPE_CATALOG.map((item) => ({
              value: item.value,
              label: t(item.labelKey),
            }))}
          />
        </div>

        <Table
          dataSource={classAudits.filter((log) => {
            if (selectedStudentForAudit && log.studentId !== selectedStudentForAudit.memberId) return false;
            if (auditTypeFilter !== 'ALL' && (log.type || 'MANUAL') !== auditTypeFilter) return false;
            if (!auditSearchText) return true;
            const q = auditSearchText.toLowerCase();
            return (
              log.studentName.toLowerCase().includes(q) ||
              log.componentName.toLowerCase().includes(q) ||
              log.reason.toLowerCase().includes(q)
            );
          })}
          rowKey="id"
          pagination={{ pageSize: 8 }}
          size="small"
          columns={[
            { title: t('common.createdAt'), dataIndex: 'timestamp', render: (ts: string) => new Date(ts).toLocaleString(), width: 150 },
            { title: t('roles.STUDENT'), dataIndex: 'studentName', width: 140 },
            { title: t('pages.studentClassDetail.colComponent'), dataIndex: 'componentName', width: 140 },
            {
              title: t('pages.studentClassDetail.colScore'),
              render: (_: unknown, r: GradeAuditLog) => (
                <span>
                  <span className={isLowScore(r.oldScore) ? 'velica-score-low' : 'text-muted-color'}>
                    {r.oldScore ?? '—'}
                  </span>
                  {' → '}
                  <span className={isLowScore(r.newScore) ? 'velica-score-low' : 'font-semibold text-success-color'}>
                    {r.newScore}
                  </span>
                </span>
              ),
              width: 100,
              align: 'center' as const,
            },
            { title: t('common.reason'), dataIndex: 'reason' },
          ]}
        />
      </Drawer>
    </div>
  );
};
