import { SystemTooltip } from "../SystemTooltip";
import { useI18n } from "../../../i18n/I18n";
import { RecordTable } from '../RecordTable';
import React, { useState, useEffect } from 'react';
import {
  Card,
  Typography,
  Tag,
  Button,
  Alert,
  Descriptions,
  Empty,
  Space,
} from 'antd';
import { ArrowLeft } from 'lucide-react';
import {
  Syllabus,
  ClassRoom,
  SyllabusAssessmentItem,
  LearningObjective,
  Lesson,
} from '../../../interfaces/velica.interfaces';
import { classService } from '../../../api/services';
import { DetailHeading } from '../DetailHeading';
import { useNavigate } from 'react-router-dom';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';

const { Text } = Typography;

interface SyllabusViewProps {
  syllabus: Syllabus | null;
  classData?: ClassRoom | null;
  editable?: boolean;
  embedded?: boolean;
  backTo?: string;
  onSyllabusUpdated?: (updated: Syllabus) => void;
  onChangeSyllabus?: () => void;
}

export const SyllabusView: React.FC<SyllabusViewProps> = ({
  syllabus,
  classData,
  editable = false,
  embedded = false,
  backTo,
  onChangeSyllabus,
}) => {
  const { t: translateUI } = useI18n();
  const navigate = useNavigate();
  const [currentSyllabus, setCurrentSyllabus] = useState<Syllabus | null>(syllabus);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [loadingLessons, setLoadingLessons] = useState(false);

  useEffect(() => {
    setCurrentSyllabus(syllabus);
  }, [syllabus]);

  const [lessonError, setLessonError] = useState(false);
  const [lessonRetry, setLessonRetry] = useState(0);
  useEffect(() => {
    let active = true;
    setLessons([]);
    setLessonError(false);
    if (!currentSyllabus?.id) { setLoadingLessons(false); return; }
    setLoadingLessons(true);
    void classService.getLessons(currentSyllabus.id).then((data) => {
      if (active) setLessons(data);
    }).catch(() => {
      if (active) setLessonError(true);
    }).finally(() => {
      if (active) setLoadingLessons(false);
    });
    return () => { active = false; };
  }, [currentSyllabus?.id, lessonRetry]);

  if (!currentSyllabus) {
    return (
      <Card className="velica-card text-center py-5">
        <Text type="secondary">{translateUI("Chưa tìm thấy dữ liệu đề cương chi tiết cho học phần này.")}</Text>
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
      title: 'Mã CLO',
      dataIndex: 'code',
      key: 'code',
      width: 98,
      render: (code: string) => (
        <Tag color="blue" className="font-mono font-bold text-xs m-0 px-2 py-0.5">
          {code}
        </Tag>
      ),
    },
    {
      title: 'Mô tả chuẩn đầu ra',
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
      title: 'Hạng mục đánh giá',
      dataIndex: 'category',
      key: 'category',
      render: (cat: string) => (
        <Text strong className="text-primary-color" style={{ whiteSpace: 'normal' }}>
          {cat}
        </Text>
      ),
    },
    {
      title: 'Phân loại',
      dataIndex: 'type',
      key: 'type',
      width: 100,
      render: (type: string) => (
        <Tag
          color={type === 'Final exam' ? 'volcano' : 'blue'}
          className="text-xs font-semibold m-0"
        >
          {type === 'Final exam' ? translateUI("Thi Cuối Kỳ") : translateUI("Quá trình")}
        </Tag>
      ),
    },
    {
      title: 'Trọng số',
      dataIndex: 'weight',
      key: 'weight',
      width: 84,
      align: 'right' as const,
      className: 'velica-table-number',
      render: (w: number) => (
        <span className="font-bold text-brand-color fs-14">
          {Number(w || 0).toFixed(1)}%
        </span>
      ),
    },
    {
      title: 'Chuẩn CLO',
      dataIndex: 'clo',
      key: 'clo',
      width: 120,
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
      title: 'Hình thức',
      dataIndex: 'questionType',
      key: 'questionType',
      render: (qType?: string) => (
        <span className="text-xs text-primary-color" style={{ whiteSpace: 'normal' }}>
          {qType || translateUI('Tự luận / Đồ án')}
        </span>
      ),
    },
    {
      title: 'Thời lượng',
      dataIndex: 'duration',
      key: 'duration',
      width: 90,
      render: (dur?: string) => (
        <span className="text-xs text-secondary-color font-medium" style={{ whiteSpace: 'normal' }}>{dur || '—'}</span>
      ),
    },
    {
      title: 'Điều kiện đạt',
      dataIndex: 'completionCriteria',
      key: 'completionCriteria',
      width: 100,
      align: 'center' as const,
      render: (crit?: string) => (
        <span className="text-xs text-primary-color" style={{ whiteSpace: 'normal' }}>{crit || '> 0'}</span>
      ),
    },
    {
      title: 'Hướng dẫn chấm',
      dataIndex: 'gradingGuide',
      key: 'gradingGuide',
      render: (guide?: string) => (
        <span
          className={`text-xs ${
            guide?.startsWith('Theo Rubric')
              ? 'text-brand-color font-semibold'
              : 'text-secondary-color'
          }`}
          style={{ whiteSpace: 'normal' }}
        >
          {guide || translateUI('Theo quy chế khảo thí')}
        </span>
      ),
    },
  ];

  // Topics & Lessons Table Columns
  const lessonColumns = [
    {
      title: 'Thứ tự',
      dataIndex: 'orderIndex',
      key: 'orderIndex',
      width: 80,
      align: 'center' as const,
      render: (idx: number, record: Lesson, i: number) => (
        <Tag color="geekblue" className="font-semibold text-xs m-0">{translateUI("Bài") + " "}{record.orderIndex || i + 1}
        </Tag>
      ),
    },
    {
      title: 'Chủ đề',
      dataIndex: 'title',
      key: 'title',
      render: (title: string, record: Lesson) => (
        <div>
          <div
            className="font-semibold text-primary-color fs-14 cursor-pointer hover:text-brand-color transition-colors"
            style={{ whiteSpace: 'normal' }}
            onClick={() =>
              navigate(ROUTE_PATHS.TEACHER.LESSONS_DETAIL.replace(':id', record.id), {
                state: { fromSyllabusId: currentSyllabus.id },
              })
            }
          >
            {title}
          </div>
          {record.description && (
            <div className="text-xs text-secondary-color mt-1 leading-relaxed" style={{ whiteSpace: 'normal' }}>
              {record.description}
            </div>
          )}
        </div>
      ),
    },
    {
      title: 'Chuẩn CLO',
      dataIndex: 'cloIds',
      key: 'cloIds',
      width: 140,
      render: (cloIds?: string[]) => {
        const list = cloIds ?? [];
        if (!list.length) return <Text type="secondary">{translateUI("Chưa gắn")}</Text>;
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
      title: 'Câu hỏi',
      dataIndex: 'questionCount',
      key: 'questionCount',
      width: 110,
      align: 'center' as const,
      render: (count: number) => (
        <Tag color="purple" className="text-xs font-medium m-0 px-2 py-0.5">
          {count || 0} {translateUI("câu hỏi")}
        </Tag>
      ),
    },
    {
      title: 'Thao tác',
      key: 'action',
      width: 115,
      align: 'right' as const,
      render: (_: unknown, record: Lesson) => (
        <Button
          type="link"
          size="small"
          onClick={() =>
            navigate(ROUTE_PATHS.TEACHER.LESSONS_DETAIL.replace(':id', record.id), {
              state: { fromSyllabusId: currentSyllabus.id },
            })
          }
          className="text-xs font-semibold p-0"
        >{translateUI("Xem câu hỏi")}</Button>
      ),
    },
  ];

  return (
    <div className="velica-syllabus-view">
      {embedded ? <h2 className="velica-section-title">{currentSyllabus.name}</h2> :
      <DetailHeading title={currentSyllabus.name} parent={backTo ? { to: backTo, label: 'Đề cương' } : undefined}
        metadata={<>
          <Tag color="blue">{currentSyllabus.code}</Tag>
          {classData && <Tag>{classData.code || classData.name}</Tag>}
        </>}
        actions={<Space wrap>
          {backTo && <Button icon={<ArrowLeft size={15} aria-hidden />} onClick={() => navigate(backTo)}>{translateUI("Quay lại")}</Button>}
          {editable && <>
            {onChangeSyllabus && <Button onClick={onChangeSyllabus}>{translateUI("Đổi đề cương")}</Button>}
            <Button type="primary"
              onClick={() => navigate(ROUTE_PATHS.TEACHER.SYLLABUS_EDIT.replace(':id', currentSyllabus.id))}>{translateUI("Chỉnh sửa")}</Button>
          </>}
        </Space>} />}
      {(currentSyllabus.courseNameEnglish || currentSyllabus.description) && <Card size="small" title={<h2>{translateUI("Mô tả")}</h2>} className="velica-reading-panel">
        {currentSyllabus.courseNameEnglish && <Text type="secondary" className="d-block mb-2">{currentSyllabus.courseNameEnglish}</Text>}
        {currentSyllabus.description && <Typography.Paragraph className="mb-0">{currentSyllabus.description}</Typography.Paragraph>}
      </Card>}
      <Card size="small" className="velica-reading-panel" title={<h2>{translateUI("Thông tin học phần")}</h2>}
      >
        <Descriptions
          bordered
          layout="horizontal"
          size="small"
          column={{ xs: 1, sm: 1, md: 2, lg: 2 }}
          className="velica-flm-descriptions"
        >
          <Descriptions.Item label={translateUI("Mã học phần")}>
            <span className="font-mono font-bold text-primary-color">
              {currentSyllabus.code}
            </span>
          </Descriptions.Item>

          <Descriptions.Item label={translateUI("Trình độ đào tạo")}>
            <span className="font-medium">
              {currentSyllabus.degreeLevel || translateUI("Chưa cập nhật")}
            </span>
          </Descriptions.Item>

          <Descriptions.Item label={translateUI("Thang điểm đánh giá")}>
            <span>{currentSyllabus.scoringScale == null ? translateUI("Chưa cập nhật") : translateUI('{value} điểm', { value: currentSyllabus.scoringScale })}</span>
          </Descriptions.Item>

          <Descriptions.Item label={translateUI("Điểm đạt tối thiểu")}>
            <span className="font-semibold text-success-color">
              {currentSyllabus.minAvgMarkToPass == null ? translateUI("Chưa cập nhật") : translateUI('Từ {value} điểm', { value: currentSyllabus.minAvgMarkToPass })}
            </span>
          </Descriptions.Item>

          <Descriptions.Item label={translateUI("Học phần tiên quyết")}>
            {currentSyllabus.preRequisite ? (
              <span>{currentSyllabus.preRequisite}</span>
            ) : (
              <span className="text-secondary-color">{translateUI('Không yêu cầu')}</span>
            )}
          </Descriptions.Item>

          <Descriptions.Item label={translateUI("Phân bổ thời gian")}>
            <span>
              {currentSyllabus.timeAllocation || translateUI("Chưa cập nhật")}
            </span>
          </Descriptions.Item>

          <Descriptions.Item
            label={translateUI("Phương pháp giảng dạy")}
            span="filled"
          >
            <span>
              {currentSyllabus.learningTeachingMethod || translateUI("Chưa cập nhật")}
            </span>
          </Descriptions.Item>

        </Descriptions>
      </Card>

      <Card size="small" className="velica-reading-panel" title={<h2>{translateUI("Chuẩn đầu ra")}</h2>}
        extra={<Tag className="m-0">{currentSyllabus.learningObjectives?.length ?? 0}</Tag>}
      >
        <RecordTable embedded
          dataSource={currentSyllabus.learningObjectives || []}
          primaryColumn="Mô tả chuẩn đầu ra" scroll={{ x: 425 }} columns={cloColumns}
          rowKey={(objective) => objective.id || objective.code}
          pagination={false}
          size="middle"
        />
      </Card>

      <Card size="small" className="velica-reading-panel" title={<h2>{translateUI("Cấu trúc đánh giá")}</h2>}
      >
        <div className="velica-syllabus-weight">
          <span>{translateUI("Tổng trọng số")} <strong>{totalWeight.toFixed(1)}%</strong></span>
          {Math.round(totalWeight) !== 100 && <span className="velica-syllabus-weight-warning">{translateUI("Tổng trọng số chưa bằng 100%.")}</span>}
        </div>
        <RecordTable embedded
          dataSource={currentSyllabus.assessments || []}
          columns={assessmentColumns}
          rowKey="no"
          pagination={false}
          size="middle"
        />
      </Card>

      <Card size="small" className="velica-reading-panel" title={<h2>{translateUI("Chủ đề bài giảng")}</h2>}
        extra={editable && <Button size="small" onClick={() => navigate(`${ROUTE_PATHS.TEACHER.LESSONS}?syllabusId=${currentSyllabus.id}`)}>{translateUI('Quản lý chủ đề')}</Button>}
      >
        {lessonError ? <Alert type="error" message={translateUI("Không thể tải chủ đề bài giảng.")}
          action={<Button size="small" onClick={() => setLessonRetry((value) => value + 1)}>{translateUI("Thử lại")}</Button>} /> : <RecordTable embedded
          dataSource={lessons}
          columns={lessonColumns}
          rowKey="id"
          loading={loadingLessons}
          pagination={false}
          size="middle"
          locale={{
            emptyText: translateUI('Chưa có chủ đề bài giảng.'),
          }}
        />}
      </Card>
    </div>
  );
};
