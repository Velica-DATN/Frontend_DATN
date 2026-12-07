import React, { useState, useEffect } from 'react';
import {
  Card,
  Typography,
  Tag,
  Button,
  Descriptions,
  Space,
  Empty,
} from 'antd';
import { ActionTable as Table } from '@/components/velica/ActionTable/ActionTable';
import {
  BookOpen,
  Target,
  Award,
  Edit,
  ArrowRightLeft,
  CheckCircle2,
  AlertTriangle,
  Layers,
  ExternalLink,
} from 'lucide-react';
import {
  Syllabus,
  ClassRoom,
  SyllabusAssessmentItem,
  LearningObjective,
  Lesson,
} from '../../../interfaces/velica.interfaces';
import { mockService } from '../../../api/mocks/mockService';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';

const { Text } = Typography;

interface SyllabusViewProps {
  syllabus: Syllabus | null;
  classData?: ClassRoom | null;
  editable?: boolean;
  onSyllabusUpdated?: (updated: Syllabus) => void;
  onChangeSyllabus?: () => void;
}

export const SyllabusView: React.FC<SyllabusViewProps> = ({
  syllabus,
  classData,
  editable = false,
  onChangeSyllabus,
}) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [currentSyllabus, setCurrentSyllabus] = useState<Syllabus | null>(syllabus);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [loadingLessons, setLoadingLessons] = useState(false);

  useEffect(() => {
    setCurrentSyllabus(syllabus);
  }, [syllabus]);

  useEffect(() => {
    if (currentSyllabus?.id) {
      setLoadingLessons(true);
      mockService.getLessons(currentSyllabus.id).then((data) => {
        setLessons(data);
        setLoadingLessons(false);
      });
    }
  }, [currentSyllabus?.id]);

  if (!currentSyllabus) {
    return (
      <Card className="velica-card text-center py-5">
        <Text type="secondary">{t('components.syllabusView.notFound')}</Text>
      </Card>
    );
  }

  // Calculate total assessment weight
  const totalWeight = (currentSyllabus.assessments || []).reduce(
    (acc, curr) => acc + (Number(curr.weight) || 0),
    0
  );

  // CLO Table Columns (FLM Style)
  const cloColumns = [
    {
      title: t('common.stt'),
      dataIndex: 'index',
      key: 'index',
      width: 60,
      align: 'center' as const,
      render: (_: unknown, __: unknown, idx: number) => (
        <span className="font-semibold text-secondary-color">#{idx + 1}</span>
      ),
    },
    {
      title: t('components.syllabusView.cloCodeCol'),
      dataIndex: 'code',
      key: 'code',
      width: 120,
      render: (code: string) => (
        <Tag color="blue" className="font-mono font-bold text-xs m-0 px-2 py-0.5">
          {code}
        </Tag>
      ),
    },
    {
      title: t('components.syllabusView.cloDescCol'),
      dataIndex: 'description',
      key: 'description',
      render: (desc: string) => (
        <span className="text-sm text-primary-color leading-relaxed font-normal">
          {desc}
        </span>
      ),
    },
  ];

  // Assessment Scheme Columns (FLM Style)
  const assessmentColumns = [
    {
      title: t('common.stt'),
      dataIndex: 'no',
      key: 'no',
      width: 55,
      align: 'center' as const,
      render: (_: unknown, __: unknown, idx: number) => (
        <span className="font-semibold text-secondary-color">#{idx + 1}</span>
      ),
    },
    {
      title: t('components.syllabusView.categoryCol'),
      dataIndex: 'category',
      key: 'category',
      ellipsis: true,
      render: (cat: string) => (
        <Text strong className="text-primary-color">
          {cat}
        </Text>
      ),
    },
    {
      title: t('components.syllabusView.typeCol'),
      dataIndex: 'type',
      key: 'type',
      width: 110,
      render: (type: string) => (
        <Tag
          color={type === 'Final exam' ? 'volcano' : 'blue'}
          className="text-xs font-semibold m-0"
        >
          {type === 'Final exam' ? t('components.syllabusView.finalType') : t('components.syllabusView.ongoingType')}
        </Tag>
      ),
    },
    {
      title: t('components.syllabusView.weightCol'),
      dataIndex: 'weight',
      key: 'weight',
      width: 95,
      align: 'center' as const,
      render: (w: number) => (
        <span className="font-bold text-brand-color fs-14">
          {Number(w || 0).toFixed(1)}%
        </span>
      ),
    },
    {
      title: t('components.syllabusView.cloCol'),
      dataIndex: 'clo',
      key: 'clo',
      width: 150,
      render: (clo: string | string[]) => {
        const cloList = Array.isArray(clo)
          ? clo
          : typeof clo === 'string'
          ? clo.split(',').map((c) => c.trim()).filter(Boolean)
          : [];

        return (
          <div className="d-flex gap-1 flex-wrap">
            {cloList.length > 0 ? (
              cloList.map((c) => (
                <Tag key={c} color="blue" className="text-xs font-semibold m-0">
                  {c}
                </Tag>
              ))
            ) : (
              <span className="text-muted-color text-xs">—</span>
            )}
          </div>
        );
      },
    },
    {
      title: t('components.syllabusView.formatCol'),
      dataIndex: 'questionType',
      key: 'questionType',
      width: 170,
      ellipsis: true,
      render: (qType?: string) => (
        <Tag color="geekblue" className="text-xs font-medium m-0 text-truncate" style={{ maxWidth: 160 }}>
          {qType || t('components.syllabusView.defaultFormat')}
        </Tag>
      ),
    },
    {
      title: t('components.syllabusView.durationCol'),
      dataIndex: 'duration',
      key: 'duration',
      width: 105,
      render: (dur?: string) => (
        <span className="text-xs text-secondary-color font-medium">{dur || '—'}</span>
      ),
    },
    {
      title: t('components.syllabusView.criteriaCol'),
      dataIndex: 'completionCriteria',
      key: 'completionCriteria',
      width: 110,
      align: 'center' as const,
      render: (crit?: string) => (
        <Tag color="cyan" className="text-xs font-mono m-0">
          {crit || '> 0'}
        </Tag>
      ),
    },
    {
      title: t('components.syllabusView.guideCol'),
      dataIndex: 'gradingGuide',
      key: 'gradingGuide',
      ellipsis: true,
      render: (guide?: string) => (
        <span
          className={`text-xs ${
            guide?.startsWith('Theo Rubric')
              ? 'text-brand-color font-semibold'
              : 'text-secondary-color'
          }`}
        >
          {guide || t('components.syllabusView.defaultGuide')}
        </span>
      ),
    },
  ];

  // Topics & Lessons Table Columns
  const lessonColumns = [
    {
      title: t('components.syllabusView.orderCol'),
      dataIndex: 'orderIndex',
      key: 'orderIndex',
      width: 85,
      align: 'center' as const,
      render: (_: number, record: Lesson, i: number) => (
        <Tag color="geekblue" className="font-semibold text-xs m-0">
          {t('components.syllabusView.lessonPrefix', { num: record.orderIndex || i + 1 })}
        </Tag>
      ),
    },
    {
      title: t('components.syllabusView.topicCol'),
      dataIndex: 'title',
      key: 'title',
      render: (title: string, record: Lesson) => (
        <div style={{ maxWidth: 460 }}>
          <div
            className="font-semibold text-primary-color fs-14 cursor-pointer hover:text-brand-color transition-colors"
            onClick={() =>
              navigate(ROUTE_PATHS.TEACHER.LESSONS_DETAIL.replace(':id', record.id))
            }
          >
            {title}
          </div>
          {record.description && (
            <div className="text-xs text-secondary-color mt-1 leading-relaxed">
              {record.description}
            </div>
          )}
        </div>
      ),
    },
    {
      title: t('components.syllabusView.cloCol'),
      dataIndex: 'cloIds',
      key: 'cloIds',
      width: 150,
      render: (cloIds?: string[]) => {
        const list = cloIds && cloIds.length > 0 ? cloIds : ['CLO1'];
        return (
          <div className="d-flex gap-1 flex-wrap">
            {list.map((clo) => (
              <Tag key={clo} color="blue" className="text-xs font-semibold m-0">
                {clo}
              </Tag>
            ))}
          </div>
        );
      },
    },
    {
      title: t('components.syllabusView.qBankCol'),
      dataIndex: 'questionCount',
      key: 'questionCount',
      width: 150,
      align: 'center' as const,
      render: (count: number) => (
        <Tag color="purple" className="text-xs font-medium m-0 px-2 py-0.5">
          {t('components.syllabusView.qCount', { count: count || 0 })}
        </Tag>
      ),
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 150,
      align: 'right' as const,
      render: (_: unknown, record: Lesson) => (
        <Button
          type="link"
          size="small"
          icon={<ExternalLink size={13} />}
          onClick={() =>
            navigate(ROUTE_PATHS.TEACHER.LESSONS_DETAIL.replace(':id', record.id))
          }
          className="text-xs font-semibold p-0"
        >
          {t('components.syllabusView.viewQBtn')}
        </Button>
      ),
    },
  ];

  return (
    <div className="velica-syllabus-view">
      <Card className="velica-card mb-4 border shadow-xs">
        <div className="d-flex justify-between items-start flex-wrap gap-3">
          <div className="flex-1">
            <div className="d-flex items-center gap-2 flex-wrap mb-2">
              <span className="font-bold text-brand-color text-xs uppercase tracking-wider">
                {t('components.syllabusView.headerEyebrow')}
              </span>
              <Tag color="geekblue" className="font-bold text-xs m-0">
                {t('components.syllabusView.codeTag', { code: currentSyllabus.code })}
              </Tag>
              <Tag color="cyan" className="font-semibold text-xs m-0">
                {t('components.syllabusView.scaleTag', { scale: currentSyllabus.scoringScale || 10 })}
              </Tag>
              <Tag color="green" className="font-semibold text-xs m-0">
                {t('components.syllabusView.passMarkTag', { mark: currentSyllabus.minAvgMarkToPass || 4.0 })}
              </Tag>
              {classData && (
                <Tag color="purple" className="font-semibold text-xs m-0">
                  {t('components.syllabusView.classTag', { name: classData.code || classData.name })}
                </Tag>
              )}
            </div>

            <h1 className="fs-22 font-bold text-primary-color mb-1">
              {currentSyllabus.name}
            </h1>

            {currentSyllabus.courseNameEnglish && (
              <div className="text-xs text-secondary-color font-medium italic mb-2">
                {currentSyllabus.courseNameEnglish}
              </div>
            )}

            <p className="text-xs text-secondary-color mb-0 leading-relaxed max-w-840">
              {currentSyllabus.description || t('components.syllabusView.defaultDesc')}
            </p>
          </div>

          {/* Action buttons */}
          <div className="d-flex items-center gap-2 flex-wrap no-print">
            {editable && (
              <>
                {onChangeSyllabus && (
                  <Button
                    icon={<ArrowRightLeft size={14} />}
                    onClick={onChangeSyllabus}
                    className="velica-btn-action text-xs"
                  >
                    {t('components.syllabusView.changeSyllabusBtn')}
                  </Button>
                )}
                <Button
                  type="primary"
                  icon={<Edit size={14} />}
                  onClick={() =>
                    navigate(
                      ROUTE_PATHS.TEACHER.SYLLABUS_EDIT.replace(':id', currentSyllabus.id)
                    )
                  }
                  className="velica-btn-primary text-xs"
                >
                  {t('components.syllabusView.editSyllabusBtn')}
                </Button>
              </>
            )}
          </div>
        </div>
      </Card>

      <Card
        className="velica-card mb-4 border shadow-xs"
        title={
          <span className="font-bold text-sm text-primary-color">
            {t('components.syllabusView.sec1Title')}
          </span>
        }
      >
        <Descriptions
          bordered
          size="small"
          column={{ xs: 1, sm: 2, md: 2 }}
          className="velica-flm-descriptions"
        >
          <Descriptions.Item label={t('components.syllabusView.sec1Code')}>
            <span className="font-mono font-bold text-primary-color">
              {currentSyllabus.code}
            </span>
          </Descriptions.Item>

          <Descriptions.Item label={t('components.syllabusView.sec1Degree')}>
            <span className="font-medium">
              {currentSyllabus.degreeLevel || t('components.syllabusView.defaultDegree')}
            </span>
          </Descriptions.Item>

          <Descriptions.Item label={t('components.syllabusView.sec1NameVi')}>
            <strong className="text-primary-color">{currentSyllabus.name}</strong>
          </Descriptions.Item>

          <Descriptions.Item label={t('components.syllabusView.sec1NameEn')}>
            <span className="italic text-secondary-color">
              {currentSyllabus.courseNameEnglish || '—'}
            </span>
          </Descriptions.Item>

          <Descriptions.Item label={t('components.syllabusView.sec1Scale')}>
            <span>{t('components.syllabusView.scaleLabel', { scale: currentSyllabus.scoringScale || 10 })}</span>
          </Descriptions.Item>

          <Descriptions.Item label={t('components.syllabusView.sec1MinPass')}>
            <span className="font-semibold text-success-color">
              ≥ {currentSyllabus.minAvgMarkToPass || 4.0} / {currentSyllabus.scoringScale || 10} {t('common.pointsUnit')}
            </span>
          </Descriptions.Item>

          <Descriptions.Item label={t('components.syllabusView.sec1Prereq')}>
            {currentSyllabus.preRequisite ? (
              <Tag color="volcano" className="font-mono font-bold text-xs m-0">
                {currentSyllabus.preRequisite}
              </Tag>
            ) : (
              <span className="text-secondary-color">{t('components.syllabusView.noPrereq')}</span>
            )}
          </Descriptions.Item>

          <Descriptions.Item label={t('components.syllabusView.sec1Time')}>
            <span className="text-xs font-medium">
              {currentSyllabus.timeAllocation || t('components.syllabusView.defaultTime')}
            </span>
          </Descriptions.Item>

          <Descriptions.Item
            label={t('components.syllabusView.sec1Method')}
            span={2}
          >
            <span className="text-xs">
              {currentSyllabus.learningTeachingMethod || t('components.syllabusView.defaultMethod')}
            </span>
          </Descriptions.Item>

          <Descriptions.Item
            label={t('components.syllabusView.sec1Desc')}
            span={2}
          >
            <p className="text-xs text-secondary-color mb-0 leading-relaxed">
              {currentSyllabus.description || t('components.syllabusView.defaultCourseDesc')}
            </p>
          </Descriptions.Item>
        </Descriptions>
      </Card>

      <Card
        className="velica-card mb-4 border shadow-xs"
        title={
          <div className="d-flex items-center justify-between flex-wrap gap-2">
            <span className="font-bold text-sm text-primary-color">
              {t('components.syllabusView.sec2Title')}
            </span>
            <Tag color="blue" className="font-semibold text-xs m-0">
              {t('components.syllabusView.cloCountTag', { count: currentSyllabus.learningObjectives?.length || 0 })}
            </Tag>
          </div>
        }
      >
        <Table
          dataSource={currentSyllabus.learningObjectives || []}
          columns={cloColumns}
          rowKey={(r, idx) => r.code || r.id || String(idx)}
          pagination={false}
          size="middle"
          bordered
          className="velica-flm-table"
        />
      </Card>

      <Card
        className="velica-card mb-4 border shadow-xs"
        title={
          <div className="d-flex items-center justify-between flex-wrap gap-2">
            <span className="font-bold text-sm text-primary-color">
              {t('components.syllabusView.sec3Title')}
            </span>
            <Tag
              color={Math.round(totalWeight) === 100 ? 'green' : 'warning'}
              className="font-semibold text-xs m-0"
            >
              {Math.round(totalWeight) === 100
                ? t('components.syllabusView.weightOk', { total: totalWeight.toFixed(1) })
                : t('components.syllabusView.weightWarn', { total: totalWeight.toFixed(1) })}
            </Tag>
          </div>
        }
      >
        <Table
          dataSource={currentSyllabus.assessments || []}
          columns={assessmentColumns}
          rowKey={(r, idx) => `${r.category}-${idx}`}
          pagination={false}
          size="middle"
          bordered
          className="velica-flm-table"
          scroll={{ x: 'max-content' }}
          summary={() => (
            <Table.Summary.Row style={{ backgroundColor: '#F8FAFC' }}>
              <Table.Summary.Cell index={0} colSpan={3} align="right">
                <span className="font-bold text-xs uppercase tracking-wider text-primary-color">
                  {t('components.syllabusView.totalWeightRow')}
                </span>
              </Table.Summary.Cell>
              <Table.Summary.Cell index={1} align="center">
                <span className="font-bold text-brand-color fs-15">
                  {totalWeight.toFixed(1)}%
                </span>
              </Table.Summary.Cell>
              <Table.Summary.Cell index={2} colSpan={5}>
                <span className="text-xs text-secondary-color font-medium">
                  {Math.round(totalWeight) === 100
                    ? t('components.syllabusView.weightOkNote')
                    : t('components.syllabusView.weightWarnNote')}
                </span>
              </Table.Summary.Cell>
            </Table.Summary.Row>
          )}
        />
      </Card>

      <Card
        className="velica-card mb-4 border shadow-xs"
        title={
          <div className="d-flex items-center justify-between flex-wrap gap-2">
            <span className="font-bold text-sm text-primary-color">
              {t('components.syllabusView.sec4Title')}
            </span>
            <div className="d-flex items-center gap-2">
              <Tag color="geekblue" className="font-semibold text-xs m-0">
                {t('components.syllabusView.topicsCountTag', { count: lessons.length })}
              </Tag>
              {editable && (
                <Button
                  size="small"
                  type="primary"
                  onClick={() =>
                    navigate(`${ROUTE_PATHS.TEACHER.LESSONS}?syllabusId=${currentSyllabus.id}`)
                  }
                  className="velica-btn-primary text-xs"
                >
                  {t('components.syllabusView.manageTopicsBtn')}
                </Button>
              )}
            </div>
          </div>
        }
      >
        <div className="text-xs text-secondary-color mb-3">
          {t('components.syllabusView.topicsIntro')}
        </div>
        <Table
          dataSource={lessons}
          columns={lessonColumns}
          rowKey="id"
          loading={loadingLessons}
          pagination={false}
          size="middle"
          bordered
          className="velica-flm-table"
          onRowView={(record) =>
            navigate(ROUTE_PATHS.TEACHER.LESSONS_DETAIL.replace(':id', record.id))
          }
          rowContextMenu={(record) => [
            {
              key: 'view',
              label: t('common.viewDetails'),
              onClick: () =>
                navigate(ROUTE_PATHS.TEACHER.LESSONS_DETAIL.replace(':id', record.id)),
            },
          ]}
          locale={{
            emptyText: (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={t('components.syllabusView.emptyTopics')}
              >
                {editable && (
                  <Button
                    type="primary"
                    size="small"
                    onClick={() =>
                      navigate(`${ROUTE_PATHS.TEACHER.LESSONS}?syllabusId=${currentSyllabus.id}`)
                    }
                  >
                    {t('components.syllabusView.addTopicBtn')}
                  </Button>
                )}
              </Empty>
            ),
          }}
        />
      </Card>
    </div>
  );
};
