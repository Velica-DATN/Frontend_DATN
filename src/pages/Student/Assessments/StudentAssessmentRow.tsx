import { Button, Typography } from 'antd';
import { useNavigate } from 'react-router-dom';
import { StatusBadge } from '../../../components/velica/StatusBadge/StatusBadge';
import { useI18n } from '../../../i18n/I18n';
import type { Assessment, Submission } from '../../../interfaces/velica.interfaces';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';
import './studentAssessment.css';

type Props = { assessment: Assessment; submission?: Submission };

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
    ? <div className="velica-status-stack">
      <strong className="velica-score-high">{submission.score} / {submission.maxScore}</strong>
      <StatusBadge status="GRADES_RELEASED" size="sm" />
    </div>
    : <div className="velica-status-stack">
      <StatusBadge status="SUBMITTED" size="sm" />
      <Typography.Text type="secondary">{t('Chờ công bố điểm')}</Typography.Text>
    </div>;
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
