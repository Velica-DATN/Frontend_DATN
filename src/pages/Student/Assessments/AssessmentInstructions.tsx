import { AssessmentBackFooter } from './AssessmentBackFooter';
import { useI18n } from "../../../i18n/I18n";
import { LoadingState } from '../../../components/velica/LoadingState';
import { DetailHeading } from '../../../components/velica/DetailHeading';
import React, { useState, useEffect } from 'react';
import { Card, Typography, Button, Space, Tag, Alert, Row, Col, Divider } from 'antd';
import { Clock, CheckCircle, Calendar, AlertCircle } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import dayjs from 'dayjs';
import { assessmentService, gradingService } from '../../../api/services';
import { Assessment, Submission } from '../../../interfaces/velica.interfaces';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';

const { Title, Text, Paragraph } = Typography;

export const AssessmentInstructions: React.FC = () => {
  const { t: translateUI } = useI18n();
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [assessment, setAssessment] = useState<Assessment | null>(null);
  const [existingSubmission, setExistingSubmission] = useState<Submission | null>(null);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState<Awaited<ReturnType<typeof assessmentService.getMyAttempt>>>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Promise.all([id ? assessmentService.getStudentDetails(id) : null, gradingService.getMySubmissions(),
      id ? assessmentService.getMyAttempt(id) : null])
      .then(([details, submissions, existingAttempt]) => {
        if (cancelled) return;
        setAssessment(details);
        setAttempt(existingAttempt);
        setExistingSubmission(submissions.find((entry) => entry.assessmentId === id) ?? null);
      })
      .catch(() => { if (!cancelled) setAssessment(null); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [id]);

  if (loading) return <LoadingState label={translateUI("Đang tải thông tin bài thi")} variant="page" />;
  if (!assessment) return <Alert message={translateUI("Bài thi không khả dụng với tài khoản của bạn.")} type="warning" />;

  const handleStartExam = () => {
    navigate(ROUTE_PATHS.STUDENT.ASSESSMENT_TAKING.replace(':id', assessment.id));
  };

  const now = dayjs();
  const startTime = assessment?.startTime ? dayjs(assessment.startTime) : null;
  const endTime = assessment?.endTime ? dayjs(assessment.endTime) : null;

  const isBeforeStart = Boolean(startTime && startTime.isValid() && now.isBefore(startTime));
  const isAfterEnd = Boolean(endTime && endTime.isValid() && !now.isBefore(endTime));
  const attemptExpired = Boolean(attempt && now.valueOf() >= Date.parse(attempt.cutoffAt));
  const canStart = !existingSubmission && (attempt
    ? now.valueOf() < Date.parse(attempt.cutoffAt)
    : Boolean(startTime?.isValid() && endTime?.isValid() && !isBeforeStart && !isAfterEnd));

  return (
    <div className="animate-fade-in max-w-720 mx-auto">
      <DetailHeading title={assessment.title} currentLabel="Hướng dẫn làm bài"
        parent={{ to: ROUTE_PATHS.STUDENT.ASSESSMENTS, label: 'Bài thi & kiểm tra' }}
        metadata={<Tag color="cyan">{assessment.className}</Tag>} />

      <Card className="velica-card p-4 mt-3">
        {assessment.description && <Paragraph type="secondary">{assessment.description}</Paragraph>}

        {/* Time Window Status Alerts */}
        {existingSubmission && (
          <Alert
            message={translateUI("Bạn đã hoàn tất bài thi này")}
            description={
              <div>
                {translateUI("Hệ thống đã ghi nhận bài nộp của bạn vào lúc")}{' '}
                <strong>
                  {existingSubmission.submittedAt
                    ? dayjs(existingSubmission.submittedAt).format('HH:mm DD/MM/YYYY')
                    : translateUI('thời gian trước đó')}
                </strong>
                .
              </div>
            }
            type="success"
            icon={<CheckCircle size={18} />}
            className="mb-4 rounded-3"
          />
        )}

        {!existingSubmission && isBeforeStart && (
          <Alert
            message={translateUI("Chưa đến thời gian mở đề thi")}
            description={
              <div>
                {translateUI("Đề thi này được cấu hình mở từ lúc")} <strong>{startTime?.format('HH:mm DD/MM/YYYY')}</strong>.{' '}
                {translateUI('Thí sinh vui lòng quay lại khi đến khung giờ quy định.')}
              </div>
            }
            type="info"
            icon={<Clock size={18} />}
            className="mb-4 rounded-3"
          />
        )}

        {!existingSubmission && isAfterEnd && (
          <Alert
            message={translateUI("Kỳ thi đã chính thức kết thúc")}
            description={
              <div>
                {translateUI("Hạn chót nộp bài đã khép lại vào lúc")} <strong>{endTime?.format('HH:mm DD/MM/YYYY')}</strong>.{' '}
                {translateUI('Hệ thống không còn tiếp nhận lượt làm bài mới cho kỳ thi này.')}
              </div>
            }
            type="error"
            icon={<AlertCircle size={18} />}
            className="mb-4 rounded-3"
          />
        )}

        {!existingSubmission && !isBeforeStart && !isAfterEnd && endTime && (
          <Alert
            message={translateUI("Khung giờ thi đang mở")}
            description={
              <div>
                {translateUI("Bạn có thể làm bài ngay bây giờ. Đồng hồ đếm ngược")}{' '}
                {attempt ? <>{translateUI("Mốc hết giờ của lượt thi:")} <strong>{dayjs(attempt.cutoffAt).format('HH:mm DD/MM/YYYY')}</strong>.{' '}</>
                  : <>{translateUI("Thời lượng tối đa:")} <strong>{assessment.timeLimitMinutes}{" " + translateUI("phút")}</strong>.{' '}</>}
                {translateUI("Hạn chót toàn bộ hệ thống thu bài là")} <strong>{endTime.format('HH:mm DD/MM/YYYY')}</strong>.
              </div>
            }
            type="success"
            icon={<CheckCircle size={18} />}
            className="mb-4 rounded-3"
          />
        )}

        {/* Exam Metrics Quick Specs */}
        <Row gutter={[16, 16]} className="mb-4">
          <Col xs={12} sm={6}>
            <div className="velica-spec-box">
              <Text type="secondary" className="velica-spec-label">{translateUI("Thời gian làm bài")}</Text>
              <div className="velica-spec-val">
                {assessment?.timeLimitMinutes}{" " + translateUI("phút")}</div>
            </div>
          </Col>
          <Col xs={12} sm={6}>
            <div className="velica-spec-box">
              <Text type="secondary" className="velica-spec-label">{translateUI("Tổng số câu hỏi")}</Text>
              <div className="velica-spec-val">
                {assessment?.totalQuestions}{" " + translateUI("câu")}</div>
            </div>
          </Col>
          <Col xs={12} sm={6}>
            <div className="velica-spec-box">
              <Text type="secondary" className="velica-spec-label">{translateUI("Thang điểm")}</Text>
              <div className="velica-spec-val">
                {assessment?.maxScore} / {assessment?.scoreScale} {translateUI("đ")}
              </div>
            </div>
          </Col>
          <Col xs={12} sm={6}>
            <div className="velica-spec-box">
              <Text type="secondary" className="velica-spec-label">{translateUI("Số lần làm bài")}</Text>
              <div className="velica-spec-val">
                {assessment?.maxAttempts} {translateUI("lần")}
              </div>
            </div>
          </Col>
        </Row>

        <Alert
          message={translateUI("Quy tắc của ca thi")}
          description={<ul className="mb-0">
            <li>{assessment.requiresExamPin ? translateUI("Cần mã PIN do giảng viên cung cấp để bắt đầu lượt thi.") : translateUI("Ca thi không yêu cầu PIN.")}</li>
            <li>{translateUI("Mỗi sinh viên có một lượt thi. Khi quay lại trên cùng thiết bị, lượt đang làm giữ mốc hết giờ ban đầu.")}</li>
            <li>{assessment.allowBackNavigation ? translateUI("Có thể quay lại câu trước.") : translateUI("Bài thi không cho quay lại câu trước.")}</li>
            {assessment.enableProctoring && <li>{translateUI("Hệ thống ghi nhận tín hiệu chuyển tab để giảng viên đối chiếu.")}</li>}
            <li>{translateUI("Bài được chốt khi hết thời lượng hoặc đến giờ đóng ca, tùy mốc nào đến trước.")}</li>
          </ul>}
          type="info"
          className="mb-4"
        />

        <div className="mb-4">
          <Text strong className="d-block mb-2">{translateUI("Hướng dẫn của giảng viên")}</Text>
          <Paragraph className="velica-lesson-content-box m-0">
            {assessment.instructions?.trim() || translateUI("Giảng viên chưa thêm hướng dẫn riêng.")}
          </Paragraph>
        </div>

        <div className="text-center">
          {existingSubmission ? (
            <Button
              type="primary"
              onClick={() =>
                navigate(ROUTE_PATHS.STUDENT.ASSESSMENT_SUBMISSION.replace(':id', assessment.id))
              }
              size="large"
            >
              {translateUI("Xem lại kết quả bài nộp đã hoàn thành")}
            </Button>
          ) : (
            <Button
              type="primary"
              onClick={handleStartExam}
              disabled={!canStart}
              size="large"
            >
              {attemptExpired
                ? translateUI("Lượt thi đã hết giờ")
                : isBeforeStart
                ? translateUI("Chưa đến giờ mở đề thi")
                : isAfterEnd
                ? translateUI("Kỳ thi đã đóng")
                : attempt ? translateUI("Tiếp tục làm bài") : translateUI("Bắt đầu làm bài")}
            </Button>
          )}
        </div>
      </Card>
      <AssessmentBackFooter />
    </div>
  );
};

