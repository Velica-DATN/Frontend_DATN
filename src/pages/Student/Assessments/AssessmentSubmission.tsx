import { useI18n } from "../../../i18n/I18n";
import { LoadingState } from '../../../components/velica/LoadingState';
import { DetailHeading } from '../../../components/velica/DetailHeading';
import { StatusBadge } from '../../../components/velica/StatusBadge/StatusBadge';
import { useEffect, useState } from 'react';
import { Alert, Button, Card, Descriptions, Typography } from 'antd';
import { useNavigate, useParams } from 'react-router-dom';
import { assessmentService, gradingService } from '../../../api/services';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';
import { Submission } from '../../../interfaces/velica.interfaces';
import { AssessmentBackFooter } from './AssessmentBackFooter';
import { studentAssessmentTypeLabel } from './StudentAssessmentRow';
import './studentAssessment.css';

export const AssessmentSubmission = () => {
  const { t: translateUI, locale: uiLocale } = useI18n();
  const { id } = useParams();
  const navigate = useNavigate();
  const [submission, setSubmission] = useState<Submission | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [assessment, setAssessment] = useState<Awaited<ReturnType<typeof assessmentService.getStudentDetails>> | null>(null);
  const released = Boolean(assessment?.gradesPublishedAt);
  const [summary, setSummary] = useState<Awaited<ReturnType<typeof assessmentService.getMyProctoringSummary>> | undefined>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(false);
    Promise.all([gradingService.getMySubmissions(), id ? assessmentService.getMyProctoringSummary(id).catch(() => undefined) : null,
      id ? assessmentService.getStudentDetails(id).catch(() => null) : null])
      .then(([entries, observations, assessment]) => {
        if (cancelled) return;
        setSubmission(entries.find((entry) => entry.assessmentId === id) ?? null);
        setSummary(observations);
        setAssessment(assessment);
      })
      .catch(() => { if (!cancelled) setError(true); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [id, retry]);

  if (loading) return <LoadingState label={translateUI("Đang tải biên nhận")} variant="page" />;

  return (
    <section className="velica-workspace velica-student-receipt">
      <DetailHeading title={submission?.assessmentTitle ?? translateUI('Biên nhận bài nộp')} currentLabel={translateUI('Biên nhận bài nộp')}
        parent={{ to: ROUTE_PATHS.STUDENT.ASSESSMENTS, label: 'Bài thi & kiểm tra' }}
        metadata={submission && !error && <StatusBadge status="SUBMITTED" />}
        actions={submission && !error && released && <Button type="primary" onClick={() =>
          navigate(ROUTE_PATHS.STUDENT.ASSESSMENT_REVIEW.replace(':id', submission.assessmentId), { state: { fromReceipt: true } })
        }>{translateUI('Xem kết quả')}</Button>} />
      {error ? <Alert type="error" message={translateUI('Không thể tải biên nhận')}
        action={<Button size="small" onClick={() => setRetry((value) => value + 1)}>{translateUI('Thử lại')}</Button>} />
        : !submission ? <Alert type="info" message={translateUI('Chưa có biên nhận')} />
        : <div className="velica-exam-summary-grid">
          <Card size="small" className="velica-reading-panel" title={<h2>{translateUI('Đã nhận bài nộp')}</h2>}>
            <Descriptions column={{ xs: 1, md: 2 }} layout="vertical" size="small" items={[
              { key: 'candidate', label: translateUI('Họ và tên sinh viên'), children: submission.studentName },
              { key: 'type', label: translateUI('Loại bài thi'), children: assessment
                ? translateUI(studentAssessmentTypeLabel(assessment.type)) : '—' },
              { key: 'date', label: translateUI('Thời điểm nộp'), children: new Date(submission.submittedAt).toLocaleString(uiLocale) },
              { key: 'score', label: translateUI('Điểm'), children: released && submission.score != null
                ? <strong>{submission.score} / {submission.maxScore}</strong> : <StatusBadge status="UNPUBLISHED" /> },
              { key: 'receipt', label: translateUI('Mã biên nhận'), span: 'filled',
                children: <Typography.Text copyable className="velica-exam-receipt-id">{submission.id}</Typography.Text> },
            ]} />
            {!released && <Alert className="mt-3" type="info" message={translateUI('Điểm sẽ hiển thị sau khi giảng viên công bố.')} />}
          </Card>
          <Card size="small" className="velica-reading-panel" title={<h2>{translateUI('Tóm tắt giám sát')}</h2>}>
            {assessment?.enableProctoring === false ? translateUI('Ca thi này không bật giám sát.')
              : summary === undefined ? translateUI('Không thể tải tóm tắt giám sát.')
              : summary === null ? translateUI('Tóm tắt sẽ có sau khi ca thi kết thúc.')
              : <>
                <div className="velica-exam-observation-count">
                  <strong>{summary.length.toLocaleString(uiLocale)}</strong>
                  <span>{translateUI('Tín hiệu giám sát đã công bố')}</span>
                </div>
                {summary.length > 0 && <ul className="mt-3 mb-0">{summary.map((item) =>
                  <li key={item.id}>{new Date(item.observedAt).toLocaleString(uiLocale)} · {translateUI(item.label)}</li>
                )}</ul>}
              </>}
          </Card>
        </div>}
      <AssessmentBackFooter />
    </section>
  );
};
