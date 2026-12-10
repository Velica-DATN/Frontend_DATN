import { Button } from 'antd';
import { ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useI18n } from '../../../i18n/I18n';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';
import './studentAssessment.css';

export function AssessmentBackFooter({ receiptAssessmentId }: { receiptAssessmentId?: string }) {
  const navigate = useNavigate();
  const { t } = useI18n();
  const destination = receiptAssessmentId
    ? ROUTE_PATHS.STUDENT.ASSESSMENT_SUBMISSION.replace(':id', encodeURIComponent(receiptAssessmentId))
    : ROUTE_PATHS.STUDENT.ASSESSMENTS;

  return <footer className="velica-assessment-back-footer">
    <Button icon={<ArrowLeft size={16} aria-hidden />} onClick={() => navigate(destination)}>
      {t(receiptAssessmentId ? 'Về biên nhận' : 'Về danh sách bài thi')}
    </Button>
  </footer>;
}
