import { DetailHeading } from '../../../components/velica/DetailHeading';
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
  Tooltip,
  Badge,
  Spin,
  message,
} from 'antd';
import {
  CheckCircle2,
  XCircle,
  HelpCircle,
  Award,
  Clock,
  BookOpen,
  ShieldAlert,
  ChevronRight,
  FileText,
  Lightbulb,
  ShieldCheck,
  History,
} from 'lucide-react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { assessmentService, gradingService } from '../../../api/services';
import { Submission, Assessment, Question } from '../../../interfaces/velica.interfaces';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';
import { QUESTION_TYPE } from '../../../constants/assessmentConstants';
import { answerSelection, QUESTION_TYPE_LABELS, QuestionView } from '../../../components/velica/QuestionView/QuestionView';
import { MathRenderer } from '../../../components/velica/MathRenderer/MathRenderer';
import { GradeAppealModal } from '../../../components/velica/GradeAppealModal/GradeAppealModal';

const { Title, Text, Paragraph } = Typography;

export const AssessmentSubmissionReview: React.FC = () => {
  const navigate = useNavigate();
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

  if (loading) {
    return (
      <div className="text-center py-5">
        <Spin size="large" tip="Đang tải chi tiết bài làm..." />
      </div>
    );
  }

  if (submission && !assessment?.gradesPublishedAt) {
    return (
      <Alert
        showIcon
        type="info"
        message="Điểm bài thi chưa được công bố"
        action={<Button onClick={() => navigate(ROUTE_PATHS.STUDENT.ASSESSMENT_SUBMISSION.replace(':id', submission.assessmentId))}>Xem biên nhận</Button>}
      />
    );
  }

  if (!submission) {
    return (
      <div className="animate-fade-in p-4 text-center">
        <Card className="velica-card max-w-560 mx-auto py-5">
          <FileText size={48} className="text-muted-color mx-auto mb-3 opacity-50" />
          <Title level={4}>Không tìm thấy bài làm</Title>
          <Paragraph type="secondary">
            Bài kiểm tra chưa có bài nộp hoặc bạn chưa hoàn thành bài thi này.
          </Paragraph>
          <Button
            type="primary"
            onClick={() => navigate(ROUTE_PATHS.STUDENT.ASSESSMENTS)}
            className="velica-btn-primary"
          >
            Quay lại danh sách bài thi
          </Button>
        </Card>
      </div>
    );
  }

  const totalQuestions = submission.answers.length;
  const correctCount = submission.answers.filter(
    (a) => a.pointsAwarded !== null && a.pointsAwarded !== undefined && a.pointsAwarded > 0 && a.questionType !== 'ESSAY'
  ).length;

  return (
    <div className="animate-fade-in">
      <div className="mb-3">
        <DetailHeading title={submission.assessmentTitle} backTo={ROUTE_PATHS.STUDENT.ASSESSMENTS}
          backLabel="Về danh sách bài đánh giá"
          metadata={<>
            {submission.className && <Tag>{submission.className}</Tag>}
            {submission.submittedAt && <Typography.Text type="secondary">
              Nộp lúc {new Date(submission.submittedAt).toLocaleString('vi-VN')}
            </Typography.Text>}
          </>}
          actions={appealState?.existingId
            ? <Button onClick={() => navigate(ROUTE_PATHS.STUDENT.GRADE_REVIEWS)}>Theo dõi đơn</Button>
            : !appealState?.reason && appealState
              ? <Button type="primary" icon={<ShieldAlert size={14} />} onClick={() => setAppealModalOpen(true)}>Gửi phúc khảo</Button>
              : undefined} />
      </div>
      <Card size="small" className="mb-3 velica-score-panel" title="Điểm chính thức">
        <Typography.Text strong className="text-xl">{submission.score == null
          ? 'Chờ chấm' : submission.score + ' / ' + submission.maxScore}</Typography.Text>
        <Typography.Paragraph type="secondary" className="mb-0 mt-1">
          {correctCount} câu trắc nghiệm đúng · {totalQuestions} câu trong bài
        </Typography.Paragraph>
      </Card>
      {appealState?.reason && !appealState.existingId ? <Alert className="mb-3" type="info" showIcon message={appealState.reason} />
        : appealState?.deadline && !appealState.existingId && <Typography.Paragraph type="secondary">
          Hạn gửi phúc khảo: {new Date(appealState.deadline).toLocaleString('vi-VN')}
        </Typography.Paragraph>}

      {/* Grade Override / Audit Transparency Alert Banner */}
      {(submission.isOverridden || submission.overrideReason) && (
        <Alert
          type="info"
          showIcon
          icon={<ShieldCheck size={20} className={submission.overrideType === 'APPEAL' ? 'text-purple' : 'text-brand-color'} />}
          className={submission.overrideType === 'APPEAL' ? 'mb-4 border-purple' : 'mb-4 border-brand'}
          message={
            <div className="d-flex items-center justify-between flex-wrap gap-2">
              <span className="font-bold text-dark">
                {submission.overrideType === 'APPEAL'
                  ? 'Điểm bài thi đã được cập nhật sau Phúc khảo'
                  : 'Điểm bài thi đã được Giảng viên điều chỉnh trực tiếp'}
              </span>
              <div className="d-flex items-center gap-1.5 flex-wrap">
                <Tag color={submission.overrideType === 'APPEAL' ? 'purple' : 'blue'} className="m-0 font-semibold text-xs">
                  {submission.overrideType === 'APPEAL' ? 'Phúc khảo thành công' : 'Sửa trực tiếp'}
                </Tag>
                {submission.appealId && (
                  <Tag className="m-0 font-mono text-2xs">
                    Mã đơn: {submission.appealId}
                  </Tag>
                )}
                <Tag color="green" className="m-0 font-semibold text-xs">
                  Audit Trail Verified
                </Tag>
              </div>
            </div>
          }
          description={
            <div className="mt-1 text-xs">
              <div className="d-flex items-center gap-2 flex-wrap mb-1">
                <span>Điểm ban đầu: <del className="text-muted-color">{submission.originalScore !== null && submission.originalScore !== undefined ? `${submission.originalScore}đ` : '—'}</del></span>
                <span>➔</span>

                <span>• Người thực hiện: <strong className="text-dark">{submission.overriddenBy ?? 'Chưa có thông tin'}</strong></span>
                {submission.overriddenAt && <span>• Thời gian: {new Date(submission.overriddenAt).toLocaleString('vi-VN')}</span>}
              </div>
              <div className="text-secondary-color">
                {submission.overrideType === 'APPEAL' ? 'Kết luận & Nhận xét phúc khảo: ' : 'Căn cứ / Lý do điều chỉnh: '}
                <em>"{submission.overrideReason || (submission.overrideType === 'APPEAL' ? 'Cập nhật điểm theo kết quả giải quyết đơn phúc khảo bài thi' : 'Điều chỉnh điểm theo quyết định của giảng viên')}"</em>
              </div>
            </div>
          }
        />
      )}

      {/* 3. Question Quick Jump Navigator */}
      <Card className="velica-card mb-4 border shadow-xs" bodyStyle={{ padding: '12px 16px' }}>
        <div className="d-flex items-center justify-between flex-wrap gap-2">
          <div className="d-flex items-center gap-2">
            <span className="font-bold text-xs text-secondary-color uppercase tracking-wider">
              Điều hướng câu hỏi:
            </span>
            <div className="d-flex items-center gap-1 flex-wrap">
              {submission.answers.map((ans, idx) => {
                const isEssay = ans.questionType === QUESTION_TYPE.ESSAY;
                const isCorrect = ans.pointsAwarded === ans.maxPoints;
                return (
                  <a
                    key={ans.questionId}
                    href={`#question-${idx + 1}`}
                    className={`d-inline-flex items-center justify-center rounded-2 font-semibold text-xs text-decoration-none`}
                    style={{
                      width: 30,
                      height: 30,
                      backgroundColor: isEssay ? '#F3E8FF' : isCorrect ? '#ECFDF5' : '#FEF2F2',
                      color: isEssay ? '#7E22CE' : isCorrect ? '#047857' : '#B91C1C',
                      border: isEssay ? '1px solid #D8B4FE' : isCorrect ? '1px solid #A7F3D0' : '1px solid #FECACA',
                    }}
                    title={`Câu #${idx + 1}: ${isEssay ? 'Tự luận' : isCorrect ? 'Làm đúng' : 'Làm sai'}`}
                  >
                    {idx + 1}
                  </a>
                );
              })}
            </div>
          </div>

          <div className="d-flex items-center gap-3 text-xs text-muted-color">
            <span className="d-flex items-center gap-1">
              <span className="rounded-circle d-inline-block" style={{ width: 8, height: 8, backgroundColor: '#10B981' }} />
              Đúng trắc nghiệm
            </span>
            <span className="d-flex items-center gap-1">
              <span className="rounded-circle d-inline-block" style={{ width: 8, height: 8, backgroundColor: '#EF4444' }} />
              Chưa chính xác
            </span>
            <span className="d-flex items-center gap-1">
              <span className="rounded-circle d-inline-block" style={{ width: 8, height: 8, backgroundColor: '#A855F7' }} />
              Tự luận đã chấm
            </span>
          </div>
        </div>
      </Card>

      {/* 4. Detailed Question Breakdown List */}
      <div className="d-flex flex-col gap-4">
        {submission.answers.map((ans, idx) => {
          const fullQ = questionsMap[ans.questionId];
          const type = fullQ?.type ?? ans.questionType;
          const textResponse = type === QUESTION_TYPE.ESSAY || type === QUESTION_TYPE.FILL_BLANK;
          const isFullPoints = ans.pointsAwarded === ans.maxPoints;
          const isZero = ans.pointsAwarded === 0;

          return (
            <Card
              key={ans.questionId}
              id={`question-${idx + 1}`}
              className="velica-card border shadow-xs"
              title={
                <div className="d-flex items-center justify-between flex-wrap gap-2">
                  <div className="d-flex items-center gap-2">
                    <span className="font-bold text-sm text-brand-color">
                      Câu hỏi #{idx + 1}
                    </span>
                    <Tag color={type === QUESTION_TYPE.ESSAY ? 'purple' : 'blue'} className="text-2xs m-0">
                      {QUESTION_TYPE_LABELS[type]}
                    </Tag>
                    {fullQ?.difficulty && (
                      <Tag className="velica-badge-gray text-2xs m-0">
                        {fullQ.difficulty}
                      </Tag>
                    )}
                  </div>

                  <div className="d-flex items-center gap-2">
                    <Tag
                      color={isFullPoints ? 'green' : isZero ? 'error' : 'orange'}
                      className="font-bold text-xs m-0 px-2 py-0.5"
                    >
                      {ans.pointsAwarded !== null && ans.pointsAwarded !== undefined
                        ? `${ans.pointsAwarded} / ${ans.maxPoints} đ`
                        : `Chờ chấm / ${ans.maxPoints} đ`}
                    </Tag>
                  </div>
                </div>
              }
            >
              <QuestionView review
                question={{ ...(fullQ ?? {}), type, content: fullQ?.content || ans.questionContent }}
                selected={textResponse ? [] : answerSelection(ans.studentAnswer, type)}
                showAnswers={Boolean(assessment?.showCorrectAnswers)} />
              {(textResponse || !fullQ?.options?.length) && <section className="mt-3 question-view-section">
                <Typography.Title level={5}>Câu trả lời của bạn</Typography.Title>
                <MathRenderer content={ans.studentAnswer || 'Chưa trả lời'} />
              </section>}
              {ans.feedback && <Alert className="mt-3" type="info" message="Nhận xét của giảng viên" description={ans.feedback} />}
            </Card>
          );
        })}
      </div>

      {/* Grade Appeal Request Modal */}
      <GradeAppealModal
        open={appealModalOpen}
        onClose={() => setAppealModalOpen(false)}
        preselectedAssessmentId={submission.assessmentId}
        onSuccess={() => {
          message.success('Đơn phúc khảo đã được ghi nhận. Bạn có thể theo dõi tại mục Đơn phúc khảo điểm.');
        }}
      />
    </div>
  );
};
