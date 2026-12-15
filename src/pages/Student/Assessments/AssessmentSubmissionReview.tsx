import { useI18n } from "../../../i18n/I18n";
import { getErrorTemplate } from "../../../i18n/errorMessages";
import { LoadingState } from '../../../components/velica/LoadingState';
import { DetailHeading } from '../../../components/velica/DetailHeading';
import { StatusBadge } from '../../../components/velica/StatusBadge/StatusBadge';
import './studentAssessment.css';
import React, { useState, useEffect } from 'react';
import {
  Card,
  Button,
  Tag,
  Typography,
  Space,
  Row,
  Col,
  Alert,
  Badge,
  message,
} from 'antd';
import {
  CheckCircle2,
  XCircle,
  HelpCircle,
  Award,
  Clock,
  BookOpen,
  ChevronRight,
  FileText,
  Lightbulb,
  ShieldCheck,
  History,
} from 'lucide-react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { assessmentService, gradingService } from '../../../api/services';
import { Submission, Assessment, Question } from '../../../interfaces/velica.interfaces';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';
import { QUESTION_TYPE } from '../../../constants/assessmentConstants';
import { SubmittedPaper } from '../../../components/velica/QuestionView/SubmittedQuestion';
import { AssessmentBackFooter } from './AssessmentBackFooter';
import { GradeAppealModal } from '../../../components/velica/GradeAppealModal/GradeAppealModal';

const { Title, Text, Paragraph } = Typography;

export const AssessmentSubmissionReview: React.FC = () => {
  const { t: translateUI, locale: uiLocale, language } = useI18n();
  const navigate = useNavigate();
  const fromReceipt = (useLocation().state as { fromReceipt?: boolean } | null)?.fromReceipt;
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const subIdParam = searchParams.get('subId');

  const [submission, setSubmission] = useState<Submission | null>(null);
  const [assessment, setAssessment] = useState<Assessment | null>(null);
  const [questionsMap, setQuestionsMap] = useState<Record<string, Question>>({});
  const [loading, setLoading] = useState(true);

  // Grade Appeal Modal
  const [appealModalOpen, setAppealModalOpen] = useState(false);
  const [appealState, setAppealState] = useState<Awaited<ReturnType<typeof gradingService.getMyAppealState>>>();

  useEffect(() => {
    const loadReviewData = async () => {
      setLoading(true);
      try {
        const submissions = await gradingService.getMySubmissions();
        const entry = submissions.find((item) => (item.assessmentId === id || item.id === id) &&
          (!subIdParam || item.id === subIdParam));
        setSubmission(entry ?? null);
        setAppealState(entry ? await gradingService.getMyAppealState(entry.id) : undefined);
        setAssessment(entry ? await assessmentService.getStudentDetails(entry.assessmentId) : null);
        const questions = entry ? await assessmentService.getReleasedQuestions(entry.assessmentId) : [];
        setQuestionsMap(Object.fromEntries(questions.map((question) => [question.id, question])));
      } catch {
        setSubmission(null);
      }
      setLoading(false);
    };

    loadReviewData();
  }, [id, subIdParam]);

  if (loading) return <LoadingState label={translateUI("Đang tải chi tiết bài làm")} variant="page" />;

  if (submission && !assessment?.gradesPublishedAt) {
    return (
      <section className="velica-workspace">
        <DetailHeading title={submission.assessmentTitle} currentLabel={translateUI('Kết quả')}
          parent={{ to: ROUTE_PATHS.STUDENT.ASSESSMENTS, label: 'Bài thi & kiểm tra' }}
          metadata={<><StatusBadge status="SUBMITTED" />{submission.className && <Tag>{submission.className}</Tag>}</>}
          actions={<Button type="primary" onClick={() => navigate(ROUTE_PATHS.STUDENT.ASSESSMENT_SUBMISSION.replace(':id', submission.assessmentId))}>
            {translateUI('Xem biên nhận')}
          </Button>} />
        <Card size="small" className="velica-reading-panel velica-exam-result-panel"
          title={<h2>{translateUI('Điểm bài thi chưa được công bố')}</h2>}>
          <Typography.Paragraph>{translateUI('Điểm sẽ hiển thị sau khi giảng viên công bố.')}</Typography.Paragraph>
          <Typography.Text type="secondary">{translateUI('Nộp lúc')} {new Date(submission.submittedAt).toLocaleString(uiLocale)}</Typography.Text>
        </Card>
        <AssessmentBackFooter />
      </section>
    );
  }

  if (!submission) {
    return (
      <div className="animate-fade-in">
        <DetailHeading title={translateUI("Xem bài làm")} parent={{ to: ROUTE_PATHS.STUDENT.ASSESSMENTS, label: 'Bài thi & kiểm tra' }} />
        <Card className="velica-card max-w-560 mx-auto py-5 mt-3 text-center">
          <FileText size={48} className="text-muted-color mx-auto mb-3 opacity-50" />
          <Title level={4}>{translateUI("Không tìm thấy bài làm")}</Title>
          <Paragraph type="secondary">
            {translateUI("Bài kiểm tra chưa có bài nộp hoặc bạn chưa hoàn thành bài thi này.")}
          </Paragraph>
        </Card>
      </div>
    );
  }

  const totalQuestions = submission.answers.length;
  const fullCreditCount = submission.answers.filter(
    (a) => a.maxPoints > 0 && a.pointsAwarded === a.maxPoints
  ).length;

  return (
    <div className="animate-fade-in submitted-paper-page velica-student-review">
      <div className="mb-3">
        <DetailHeading title={submission.assessmentTitle} currentLabel={translateUI("Xem bài làm")} parent={{ to: ROUTE_PATHS.STUDENT.ASSESSMENTS, label: 'Bài thi & kiểm tra' }}
          returnTo={{
            to: ROUTE_PATHS.STUDENT.ASSESSMENT_SUBMISSION.replace(':id', encodeURIComponent(submission.assessmentId)),
            label: fromReceipt ? 'Về biên nhận' : 'Xem biên nhận',
          }}

          metadata={<>
            {submission.className && <Tag>{submission.className}</Tag>}
            {submission.submittedAt && <Typography.Text type="secondary">{translateUI("Nộp lúc") + " "}{new Date(submission.submittedAt).toLocaleString(uiLocale)}
            </Typography.Text>}
          </>}
          actions={appealState?.existingId
            ? <Button onClick={() => navigate(ROUTE_PATHS.STUDENT.GRADE_REVIEWS)}>{translateUI("Theo dõi đơn")}</Button>
            : !appealState?.reasonCode && appealState
              ? <Button type="primary" onClick={() => setAppealModalOpen(true)}>{translateUI("Gửi phúc khảo")}</Button>
              : undefined} />
      </div>
      <Card size="small" className="mb-3 velica-reading-panel velica-score-panel velica-exam-result-panel" title={<h2>{translateUI("Điểm chính thức")}</h2>}>
        <Typography.Text strong className="text-xl">{submission.score == null
          ? translateUI("Chờ chấm") : submission.score + ' / ' + submission.maxScore}</Typography.Text>
        {totalQuestions > 0 && assessment?.allowReview !== false && <Typography.Paragraph type="secondary" className="mb-0 mt-1">
          {translateUI('{count}/{total} câu đạt điểm tối đa', { count: fullCreditCount, total: totalQuestions })}
        </Typography.Paragraph>}
      </Card>
      {submission.overallFeedback?.trim() && <Card size="small" className="mb-3" title={translateUI("Phản hồi của giảng viên")}>
        <Typography.Paragraph className="mb-0">{submission.overallFeedback}</Typography.Paragraph>
      </Card>}
      {appealState?.reasonCode && !appealState.existingId ? (
        <Alert className="mb-3" type="info" message={getErrorTemplate(appealState.reasonCode, language) ?? translateUI('Không thể gửi đơn phúc khảo.')} />
      )
        : appealState?.deadline && !appealState.existingId && <Typography.Paragraph type="secondary">
          {translateUI("Hạn gửi phúc khảo:")} {new Date(appealState.deadline).toLocaleString(uiLocale)}
        </Typography.Paragraph>}

      {/* Grade Override / Audit Transparency Alert Banner */}
      {(submission.isOverridden || submission.overrideReason) && (
        <Alert
          type="info"
          icon={<ShieldCheck size={20} className={submission.overrideType === 'APPEAL' ? 'text-purple' : 'text-brand-color'} />}
          className={submission.overrideType === 'APPEAL' ? 'mb-4 border-purple' : 'mb-4 border-brand'}
          message={
            <div className="d-flex items-center justify-between flex-wrap gap-2">
              <span className="font-bold text-dark">
                {submission.overrideType === 'APPEAL'
                  ? translateUI("Điểm bài thi đã được cập nhật sau Phúc khảo")
                  : translateUI("Điểm bài thi đã được Giảng viên điều chỉnh trực tiếp")}
              </span>
              <div className="d-flex items-center gap-1.5 flex-wrap">
                <Tag color={submission.overrideType === 'APPEAL' ? 'purple' : 'blue'} className="m-0 font-semibold text-xs">
                  {submission.overrideType === 'APPEAL' ? translateUI("Phúc khảo thành công") : translateUI("Sửa trực tiếp")}
                </Tag>
                {submission.appealId && (
                  <Tag className="m-0 font-mono text-2xs">
                    {translateUI("Mã đơn:")} {submission.appealId}
                  </Tag>
                )}
              </div>
            </div>
          }
          description={
            <div className="mt-1">
              <div className="d-flex items-center gap-2 flex-wrap mb-1">
                <span>{translateUI("Điểm ban đầu:")} <del className="text-muted-color">{submission.originalScore !== null && submission.originalScore !== undefined ? translateUI("{score}đ", { score: submission.originalScore }) : '—'}</del></span>

                <span>{translateUI("• Người thực hiện:")} <strong className="text-dark">{submission.overriddenBy ?? translateUI("Chưa có thông tin")}</strong></span>
                {submission.overriddenAt && <span>{translateUI("• Thời gian:")} {new Date(submission.overriddenAt).toLocaleString(uiLocale)}</span>}
              </div>
              <div className="text-secondary-color">
                {submission.overrideType === 'APPEAL' ? translateUI("Kết luận & Nhận xét phúc khảo: ")+' ' : translateUI("Căn cứ / Lý do điều chỉnh: ")+' '}
                <em>"{submission.overrideReason || (submission.overrideType === 'APPEAL' ? 'Cập nhật điểm theo kết quả giải quyết đơn phúc khảo bài thi' : 'Điều chỉnh điểm theo quyết định của giảng viên')}"</em>
              </div>
            </div>
          }
        />
      )}

      {assessment?.allowReview === false
        ? <Alert type="info" message={translateUI("Giảng viên chưa mở quyền xem chi tiết bài làm.")} />
        : <SubmittedPaper entries={submission.answers.map((answer) => ({ answer, question: questionsMap[answer.questionId] }))}
          showAnswers={Boolean(assessment?.showCorrectAnswers)} responseLabel={translateUI("Câu trả lời của bạn")} />}

      {/* Grade Appeal Request Modal */}
      <AssessmentBackFooter receiptAssessmentId={fromReceipt ? submission.assessmentId : undefined} />
      <GradeAppealModal
        open={appealModalOpen}
        onClose={() => setAppealModalOpen(false)}
        preselectedAssessmentId={submission.assessmentId}
        onSuccess={() => {
          message.success(translateUI("Đơn phúc khảo đã được ghi nhận. Bạn có thể theo dõi tại mục Đơn phúc khảo điểm."));
        }}
      />
    </div>
  );
};
