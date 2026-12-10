import { useI18n } from "../../../i18n/I18n";
import { LoadingState } from '../../../components/velica/LoadingState';
import { CircleCheck, Info } from 'lucide-react';
import { DetailHeading } from '../../../components/velica/DetailHeading';
import { useEffect, useState } from 'react';
import { Button, Card, Descriptions, Result } from 'antd';
import { useNavigate, useParams } from 'react-router-dom';
import { assessmentService, gradingService } from '../../../api/services';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';
import { Submission } from '../../../interfaces/velica.interfaces';

export const AssessmentSubmission = () => {
  const { t: translateUI, locale: uiLocale } = useI18n();
  const { id } = useParams();
  const navigate = useNavigate();
  const [submission, setSubmission] = useState<Submission | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [summary, setSummary] = useState<Awaited<ReturnType<typeof assessmentService.getMyProctoringSummary>>>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(false);
    Promise.all([gradingService.getMySubmissions(), id ? assessmentService.getMyProctoringSummary(id) : null])
      .then(([entries, observations]) => {
        if (cancelled) return;
        setSubmission(entries.find((entry) => entry.assessmentId === id) ?? null);
        setSummary(observations);
      })
      .catch(() => { if (!cancelled) setError(true); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [id]);

  if (loading) return <LoadingState label={translateUI("Đang tải biên nhận")} variant="page" />;

  return (
    <section className="velica-workspace">
      <DetailHeading title={translateUI("Biên nhận bài nộp")} parent={{ to: ROUTE_PATHS.STUDENT.ASSESSMENTS, label: 'Bài thi & kiểm tra' }} />
    <Card className="velica-submission-card">
      <Result
        status={submission && !error ? 'success' : 'info'}
        icon={submission && !error ? <CircleCheck size={46} className="text-success-color" aria-hidden />
          : <Info size={46} className="text-brand-color" aria-hidden />}
        title={error ? translateUI("Không thể tải biên nhận") : submission ? translateUI("Đã nhận bài nộp") : translateUI("Chưa có biên nhận")}
        subTitle={submission?.assessmentTitle}
        extra={[
          submission && !error && <Button key="results" type="primary" onClick={() =>
            navigate(ROUTE_PATHS.STUDENT.ASSESSMENT_REVIEW.replace(':id', submission.assessmentId), { state: { fromReceipt: true } })
          }>{translateUI("Xem kết quả")}</Button>,
        ]}
      />
      {submission && !error && (
        <Card size="small" title={translateUI("Tóm tắt giám sát")} className="mb-3">
          {summary === null ? translateUI("Tóm tắt sẽ có sau khi ca thi kết thúc.") : summary.length
            ? summary.map((item) => <div key={item.id}>{new Date(item.observedAt).toLocaleString(uiLocale)} · {item.label}</div>)
            : translateUI("Không có quan sát được công bố cho lượt thi này.")}
        </Card>
      )}
      {submission && !error && (
        <Descriptions column={1} items={[
          { key: 'receipt', label: translateUI("Mã biên nhận"), children: submission.id },
          { key: 'date', label: translateUI("Thời điểm nộp"), children: new Date(submission.submittedAt).toLocaleString(uiLocale) },
          { key: 'score', label: translateUI("Điểm"), children: submission.score === null ? 'Chưa công bố' : `${submission.score} / ${submission.maxScore}` },
        ]} />
      )}
    </Card>
    </section>
  );
};
