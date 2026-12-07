import React, { useState, useMemo } from 'react';
import { Card, Row, Col, Tag, Button, Alert, Typography, Space, message } from 'antd';
import { ActionTable as Table } from '@/components/velica/ActionTable/ActionTable';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  Legend,
  Cell,
  ReferenceLine,
} from 'recharts';
import { TrendingUp, Target, AlertTriangle, FileSpreadsheet, Eye } from 'lucide-react';
import { ProgressBar as BsProgressBar } from 'react-bootstrap';
import { useTranslation } from 'react-i18next';
import {
  Assessment,
  ClassMember,
  ClassRoom,
  Submission,
  Syllabus,
} from '../../../../interfaces/velica.interfaces';
import { PERFORMANCE_TIER_CATALOG } from '../../../../constants/catalogConstants';
import { getScoreColorClass } from '../../../../utils/scoreUtils';

const { Text } = Typography;

interface ClassAnalyticsPerformanceViewProps {
  currentClass: ClassRoom | null;
  members: ClassMember[];
  syllabi: Syllabus[];
  classAssessments: Assessment[];
  submissions: Submission[];
  onViewStudentStats: (member: ClassMember) => void;
}

export const ClassAnalyticsPerformanceView: React.FC<ClassAnalyticsPerformanceViewProps> = ({
  currentClass,
  members,
  syllabi,
  classAssessments,
  submissions,
  onViewStudentStats,
}) => {
  const { t } = useTranslation();
  const [selectedTierKey, setSelectedTierKey] = useState<string | null>(null);

  const activeStudents = useMemo(
    () => members.filter((m) => m.role === 'STUDENT' && !m.isDeleted),
    [members]
  );

  const linkedSyllabus = useMemo(() => {
    return syllabi.find((s) => s.id === currentClass?.syllabusId) || syllabi[0] || null;
  }, [syllabi, currentClass]);

  // Compute per-student score & CLO attainment dynamically
  const studentRows = useMemo(() => {
    return activeStudents.map((m) => {
      const stuSubs = submissions.filter(
        (s) => (s.studentId === m.userId || s.studentName === m.fullName) && s.score !== null
      );
      const avgScore =
        stuSubs.length > 0
          ? Number((stuSubs.reduce((sum, s) => sum + (s.score || 0), 0) / stuSubs.length).toFixed(2))
          : m.averageScore ?? null;

      const tier =
        avgScore !== null
          ? PERFORMANCE_TIER_CATALOG.find((pt) => avgScore >= pt.minScore && avgScore < pt.maxScore) ||
            PERFORMANCE_TIER_CATALOG[PERFORMANCE_TIER_CATALOG.length - 1]
          : null;

      const avgClo =
        m.cloProgress && m.cloProgress.length > 0
          ? Math.round(m.cloProgress.reduce((sum, c) => sum + c.percent, 0) / m.cloProgress.length)
          : null;

      const riskReasons: string[] = [];
      if (avgScore !== null && avgScore < 5.0) {
        riskReasons.push(t('analytics.riskScoreBelow', { score: avgScore }));
      }
      if (avgClo !== null && avgClo < 65) {
        riskReasons.push(t('analytics.riskCloBelow', { clo: avgClo }));
      }
      if (m.isBanned) {
        riskReasons.push(t('statuses.SUSPENDED'));
      }

      return {
        ...m,
        computedScore: avgScore,
        tierKey: tier?.key || null,
        avgClo,
        isAtRisk: riskReasons.length > 0,
        riskReasons,
      };
    });
  }, [activeStudents, submissions, t]);

  // Filter by clicked performance tier card (UC89 & UC90)
  const filteredStudents = useMemo(() => {
    if (!selectedTierKey) return studentRows;
    return studentRows.filter((s) => s.tierKey === selectedTierKey);
  }, [studentRows, selectedTierKey]);

  // Tier summary counts
  const tierCards = useMemo(() => {
    const total = studentRows.length || 1;
    return PERFORMANCE_TIER_CATALOG.map((tier) => {
      const count = studentRows.filter((s) => s.tierKey === tier.key).length;
      const pct = Number(((count / total) * 100).toFixed(1));
      return { ...tier, count, pct };
    });
  }, [studentRows]);

  // Dynamic Assessment Comparison Chart Data
  const assessmentComparisonData = useMemo(() => {
    return classAssessments.map((asm) => {
      const asmSubs = submissions.filter((s) => s.assessmentId === asm.id && s.score !== null);
      const scores = asmSubs.map((s) => s.score as number);
      const avgScore =
        scores.length > 0 ? Number((scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(2)) : 0;
      const passRate =
        scores.length > 0
          ? Number(((scores.filter((sc) => sc >= 4.0).length / scores.length) * 100).toFixed(1))
          : 0;
      return {
        name: asm.title,
        shortName: asm.title.length > 18 ? `${asm.title.slice(0, 18)}…` : asm.title,
        category: t(`categories.assessmentTypes.${asm.type}`),
        avgScore,
        passRate,
        highest: scores.length > 0 ? Math.max(...scores) : 0,
        lowest: scores.length > 0 ? Math.min(...scores) : 0,
        weight: asm.weight,
        sampleCount: scores.length,
      };
    });
  }, [classAssessments, submissions, t]);

  // Dynamic Score Distribution Data
  const scoreDistributionData = useMemo(() => {
    const total = studentRows.length || 1;
    return PERFORMANCE_TIER_CATALOG.map((tier) => {
      const count = studentRows.filter((s) => s.tierKey === tier.key).length;
      return {
        range: t(tier.labelKey),
        count,
        percentage: Number(((count / total) * 100).toFixed(1)),
        color: tier.color,
      };
    });
  }, [studentRows, t]);

  // Dynamic CLO Attainment synced with selectedTierKey (UC90)
  const cloAttainmentData = useMemo(() => {
    const objectives = linkedSyllabus?.learningObjectives || [];
    return objectives.map((obj) => {
      const values = filteredStudents
        .map((s) => s.cloProgress?.find((c) => c.cloCode === obj.code)?.percent)
        .filter((v): v is number => v !== undefined && v !== null);
      const hasData = values.length > 0;
      const attainment = hasData ? Number((values.reduce((a, b) => a + b, 0) / values.length).toFixed(1)) : 0;
      const benchmark = 70;
      return {
        clo: `${obj.code}: ${obj.description}`,
        code: obj.code,
        attainment,
        benchmark,
        hasData,
        status: !hasData
          ? t('common.insufficientData')
          : attainment >= benchmark
          ? t('statuses.PASSED')
          : t('statuses.FAILED'),
      };
    });
  }, [linkedSyllabus, filteredStudents, t]);

  const atRiskStudents = useMemo(() => studentRows.filter((s) => s.isAtRisk), [studentRows]);

  // UC92: Export Multi-Sheet Excel (SpreadsheetML XML)
  const handleExportMultiSheetExcel = () => {
    const esc = (val: unknown) =>
      String(val ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');

    const rowXml = (cells: Array<string | number>) =>
      `<Row>${cells
        .map((c) =>
          typeof c === 'number'
            ? `<Cell><Data ss:Type="Number">${c}</Data></Cell>`
            : `<Cell><Data ss:Type="String">${esc(c)}</Data></Cell>`
        )
        .join('')}</Row>`;

    const overviewRows = [
      rowXml(['Classroom Code', currentClass?.code || '']),
      rowXml(['Classroom Name', currentClass?.name || '']),
      rowXml(['Teacher', currentClass?.teacherName || '']),
      rowXml(['Active Students', activeStudents.length]),
      rowXml(['Assessments', classAssessments.length]),
      rowXml(['Exported At', new Date().toLocaleString()]),
    ].join('');

    const distRows = [
      rowXml(['Performance Tier', 'Student Count', 'Percentage (%)']),
      ...scoreDistributionData.map((d) => rowXml([d.range, d.count, d.percentage])),
    ].join('');

    const cloRows = [
      rowXml(['CLO', 'Attainment (%)', 'Benchmark (%)', 'Status']),
      ...cloAttainmentData.map((c) => rowXml([c.clo, c.attainment, c.benchmark, c.status])),
    ].join('');

    const riskRows = [
      rowXml(['Student Name', 'Email', 'Score', 'Avg CLO (%)', 'Risk Reasons']),
      ...atRiskStudents.map((s) =>
        rowXml([s.fullName, s.email, s.computedScore ?? '', s.avgClo ?? '', s.riskReasons.join('; ')])
      ),
    ].join('');

    const xml = `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Worksheet ss:Name="Overview"><Table>${overviewRows}</Table></Worksheet>
 <Worksheet ss:Name="Score_Distribution"><Table>${distRows}</Table></Worksheet>
 <Worksheet ss:Name="CLO_Attainment"><Table>${cloRows}</Table></Worksheet>
 <Worksheet ss:Name="At_Risk_Students"><Table>${riskRows}</Table></Worksheet>
</Workbook>`;

    const blob = new Blob([xml], { type: 'application/vnd.ms-excel;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Analytics_${currentClass?.code || 'Class'}_${new Date().toISOString().slice(0, 10)}.xls`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    message.success(t('analytics.exportMultiSheetSuccess'));
  };

  return (
    <div>
      <div className="d-flex justify-end mb-3">
        <Button
          type="primary"
          icon={<FileSpreadsheet size={15} />}
          onClick={handleExportMultiSheetExcel}
          className="velica-btn-primary"
        >
          {t('analytics.exportMultiSheetBtn')}
        </Button>
      </div>

      {/* Multi-Assessment Comparison Chart */}
      <Card
        title={
          <span className="font-bold text-sm text-primary-color">
            {t('nav.teacherAssessments')} ({assessmentComparisonData.length})
          </span>
        }
        className="velica-card mb-4"
      >
        <div className="velica-chart-wrapper">
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={assessmentComparisonData} margin={{ top: 15, right: 20, left: -10, bottom: 15 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
              <XAxis dataKey="shortName" tick={{ fontSize: 11, fill: '#475467' }} />
              <YAxis domain={[0, 10]} tick={{ fontSize: 11, fill: '#64748B' }} />
              <RechartsTooltip />
              <Legend />
              <ReferenceLine y={5.0} stroke="#D97706" strokeDasharray="3 3" />
              <Bar dataKey="avgScore" name={t('analytics.avgScoreBar')} fill="#4F46E5" radius={[4, 4, 0, 0]} barSize={36} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {/* Clickable Performance Tier Cards (UC89 & UC90) */}
      <Card
        title={
          <div className="d-flex items-center justify-between flex-wrap gap-2">
            <span className="font-bold text-sm text-primary-color">
              {t('analytics.studentListTitle')}
            </span>
            {selectedTierKey && (
              <Tag
                color="blue"
                closable
                onClose={() => setSelectedTierKey(null)}
                className="m-0 cursor-pointer"
              >
                {t('analytics.tierFilterActive', {
                  tier: t(`categories.performanceTiers.${selectedTierKey}`),
                  count: filteredStudents.length,
                })}
              </Tag>
            )}
          </div>
        }
        className="velica-card mb-4"
      >
        <Row gutter={[16, 16]} className="mb-4">
          {tierCards.map((tier) => {
            const isSelected = selectedTierKey === tier.key;
            return (
              <Col xs={24} sm={12} lg={6} key={tier.key}>
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => setSelectedTierKey(isSelected ? null : tier.key)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedTierKey(isSelected ? null : tier.key);
                    }
                  }}
                  className="p-3 rounded-3 border cursor-pointer transition-all"
                  style={{
                    backgroundColor: tier.bgColor,
                    borderColor: isSelected ? '#0B63CE' : tier.borderColor,
                    boxShadow: isSelected ? '0 0 0 2px rgba(23, 107, 135, 0.25)' : undefined,
                  }}
                >
                  <div className="d-flex justify-between items-center mb-1">
                    <span className="text-xs text-secondary-color font-semibold">{t(tier.labelKey)}</span>
                    <Tag color={tier.tagColor} className="m-0 font-bold">{tier.pct}%</Tag>
                  </div>
                  <div className="fs-18 font-bold" style={{ color: tier.color }}>
                    {tier.count}
                  </div>
                  <BsProgressBar now={tier.pct} className="velica-progress-bar-sm mt-2" />
                </div>
              </Col>
            );
          })}
        </Row>

        <Table
          size="small"
          dataSource={filteredStudents}
          rowKey="id"
          pagination={{ pageSize: 5, showSizeChanger: true }}
          onRowView={(record) => onViewStudentStats(record)}
          rowContextMenu={(record) => [
            {
              key: 'view',
              label: t('common.viewDetails'),
              onClick: () => onViewStudentStats(record),
            },
          ]}
          columns={[
            { title: t('roles.STUDENT'), dataIndex: 'fullName' },
            { title: t('common.email'), dataIndex: 'email' },
            {
              title: t('analytics.colScore'),
              dataIndex: 'computedScore',
              align: 'center' as const,
              render: (sc: number | null) =>
                sc !== null ? (
                  <strong className={getScoreColorClass(sc, 10, 'text-primary-color font-bold')}>
                    {sc} / 10
                  </strong>
                ) : (
                  <Text type="secondary">{t('common.insufficientData')}</Text>
                ),
            },
            {
              title: t('analytics.colCloAvg'),
              dataIndex: 'avgClo',
              align: 'center' as const,
              render: (clo: number | null) => (clo !== null ? `${clo}%` : t('common.insufficientData')),
            },
            {
              title: t('common.actions'),
              align: 'right' as const,
              render: (_: unknown, record: ClassMember) => (
                <Button size="small" onClick={() => onViewStudentStats(record)}>
                  {t('common.viewDetails')}
                </Button>
              ),
            },
          ]}
        />
      </Card>

      {/* Score Distribution & CLO Attainment */}
      <Row gutter={[20, 20]} className="mb-4">
        <Col xs={24} lg={12}>
          <Card title={t('categories.performanceTiers.EXCELLENT')} className="velica-card h-100">
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={scoreDistributionData} margin={{ top: 10, right: 10, left: -20, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="range" tick={{ fontSize: 10 }} />
                <YAxis allowDecimals={false} />
                <RechartsTooltip />
                <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                  {scoreDistributionData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </Card>
        </Col>

        <Col xs={24} lg={12}>
          <Card title={t('analytics.cloAttainmentChartTitle')} className="velica-card h-100">
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={cloAttainmentData} margin={{ top: 10, right: 10, left: -15, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="code" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 100]} />
                <RechartsTooltip />
                <Legend />
                <ReferenceLine y={70} stroke="#EF4444" strokeDasharray="4 4" />
                <Bar dataKey="attainment" name={t('analytics.attainmentPct')} fill="#4F46E5" radius={[4, 4, 0, 0]} />
                <Bar dataKey="benchmark" name={t('analytics.targetPct')} fill="#CBD5E1" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </Card>
        </Col>
      </Row>

      {/* At-Risk Student Alert List (UC89) */}
      <Card
        title={
          <span className="font-bold text-sm text-rose-600">
            {t('analytics.riskAlertsTitle')} ({atRiskStudents.length})
          </span>
        }
        className="velica-card"
      >
        {atRiskStudents.length === 0 ? (
          <Alert type="success" showIcon message={t('common.noData')} />
        ) : (
          <Table
            size="small"
            dataSource={atRiskStudents}
            rowKey="id"
            pagination={{ pageSize: 5 }}
            onRowView={(record) => onViewStudentStats(record)}
            rowContextMenu={(record) => [
              {
                key: 'view',
                label: t('common.viewDetails'),
                onClick: () => onViewStudentStats(record),
              },
            ]}
            columns={[
              { title: t('roles.STUDENT'), dataIndex: 'fullName' },
              { title: t('common.email'), dataIndex: 'email' },
              {
                title: t('common.reason'),
                render: (_: unknown, r: (typeof atRiskStudents)[number]) => (
                  <Space wrap>
                    {r.riskReasons.map((reason, idx) => (
                      <Tag key={idx} color="error" className="text-xs">
                        {reason}
                      </Tag>
                    ))}
                  </Space>
                ),
              },
              {
                title: t('common.actions'),
                align: 'right' as const,
                render: (_: unknown, r: (typeof atRiskStudents)[number]) => (
                  <Button size="small" onClick={() => onViewStudentStats(r)}>
                    {t('common.viewDetails')}
                  </Button>
                ),
              },
            ]}
          />
        )}
      </Card>
    </div>
  );
};
