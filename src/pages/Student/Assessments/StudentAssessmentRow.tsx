import { Button } from 'antd';
import { useNavigate } from 'react-router-dom';
import { StatusBadge } from '../../../components/velica/StatusBadge/StatusBadge';
import { SystemTooltip } from '../../../components/velica/SystemTooltip';
import { useI18n } from '../../../i18n/I18n';
import type { Assessment, Submission } from '../../../interfaces/velica.interfaces';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';
import './studentAssessment.css';

type Props = { assessment: Assessment; submission?: Submission };

const assessmentTypes: Record<string, string> = {
  HOMEWORK: 'Bài tập về nhà', QUIZ: 'Bài kiểm tra', MIDTERM: 'Giữa kỳ',
  FINAL: 'Cuối kỳ', ASSIGNMENT: 'Bài tập lớn', PRACTICE: 'Luyện tập',
};

export const studentAssessmentTypeLabel = (type: Assessment['type']) => assessmentTypes[type] ?? type;

export function StudentAssessmentName({ assessment, showClass }: { assessment: Assessment; showClass?: boolean }) {
  const { t } = useI18n();
  const type = t(studentAssessmentTypeLabel(assessment.type));
  const className = showClass ? assessment.className : undefined;
  return <SystemTooltip title={<div>
    <strong>{assessment.title}</strong>
    {className && <div>{className}</div>}
    <div>{type} · {t('Trọng số')}: {assessment.weight}% · {assessment.totalQuestions} {t('câu hỏi')}</div>
  </div>}>
    <div className="velica-student-assessment-name" tabIndex={0}>
      <span className="velica-cell-title">{assessment.title}</span>
      <span className="velica-cell-desc-single">{[className, type].filter(Boolean).join(' · ')}</span>
    </div>
  </SystemTooltip>;
}

function getWindowStatus(assessment: Assessment) {
  const now = Date.now();
  if (assessment.status === 'CLOSED' || assessment.endTime && Date.parse(assessment.endTime) <= now) return 'CLOSED';
  if (assessment.startTime && Date.parse(assessment.startTime) > now) return 'SCHEDULED';
  return 'OPEN';
}

export function StudentAssessmentStatus({ assessment, submission }: Props) {
  const { t } = useI18n();
  if (!submission) return <StatusBadge status={getWindowStatus(assessment)} size="sm" />;
  return assessment.gradesPublishedAt && submission.score != null
    ? <strong className="velica-score-high">{submission.score} / {submission.maxScore}</strong>
    : <StatusBadge status="UNPUBLISHED" label={t('Chờ công bố điểm')} size="sm" />;
}

export function StudentAssessmentAction({ assessment, submission }: Props) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const state = getWindowStatus(assessment);
  const routes = ROUTE_PATHS.STUDENT;
  const path = !submission ? routes.ASSESSMENT_INSTRUCTIONS
    : assessment.gradesPublishedAt ? routes.ASSESSMENT_REVIEW : routes.ASSESSMENT_SUBMISSION;
  const label = submission ? assessment.gradesPublishedAt ? 'Xem kết quả' : 'Xem biên nhận'
    : state === 'OPEN' ? 'Mở bài thi' : state === 'SCHEDULED' ? 'Xem lịch thi' : 'Xem chi tiết';
  return <Button className="velica-student-assessment-action" size="small" type={!submission && state === 'OPEN' ? 'primary' : 'default'}
    onClick={() => navigate(path.replace(':id', encodeURIComponent(assessment.id)))}>{t(label)}</Button>;
}
