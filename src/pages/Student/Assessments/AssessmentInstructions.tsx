import React, { useState, useEffect } from 'react';
import { Card, Typography, Button, Space, Tag, Alert, Row, Col, Divider, Tooltip } from 'antd';
import { ArrowLeft, Clock, ShieldAlert, CheckCircle, Play, Calendar, AlertCircle } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import dayjs from 'dayjs';
import { mockService } from '../../../api/mocks/mockService';
import { Assessment } from '../../../interfaces/velica.interfaces';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';
import { PageBackBar } from '../../../components/velica/PageBackBar/PageBackBar';

const { Title, Text, Paragraph } = Typography;

export const AssessmentInstructions: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [assessment, setAssessment] = useState<Assessment | null>(null);
  const [existingSubmission, setExistingSubmission] = useState<any | null>(null);

  useEffect(() => {
    const fetchAsm = async () => {
      const data = await mockService.getAssessmentById(id || 'asm-1');
      setAssessment(data);

      const allSubs = await mockService.getSubmissions();
      const currentUser = mockService.getCurrentUser();
      const sub = allSubs.find(
        (s) => (s.assessmentId === id || s.assessmentId === data?.id) && (s.studentId === currentUser.id || s.studentName === currentUser.fullName)
      );
      if (sub) {
        setExistingSubmission(sub);
      }
    };
    fetchAsm();
  }, [id]);

  const handleStartExam = () => {
    navigate(ROUTE_PATHS.STUDENT.ASSESSMENT_TAKING.replace(':id', assessment?.id || 'asm-1'));
  };

  const now = dayjs();
  const startTime = assessment?.startTime ? dayjs(assessment.startTime) : null;
  const endTime = assessment?.endTime ? dayjs(assessment.endTime) : null;

  const isBeforeStart = Boolean(startTime && startTime.isValid() && now.isBefore(startTime));
  const isAfterEnd = Boolean(endTime && endTime.isValid() && now.isAfter(endTime));
  const canStart = !isBeforeStart && !isAfterEnd && !existingSubmission;

  return (
    <div className="animate-fade-in max-w-720 mx-auto">
      <PageBackBar
        fallbackTo={ROUTE_PATHS.STUDENT.ASSESSMENTS}
        label={t('pages.assessmentInstructions.backBtn')}
      />

      <Card className="velica-card p-4">
        <div className="text-center mb-4">
          <Tag color="indigo" className="rounded-2 font-semibold text-sm mb-2">
            {assessment?.className || '—'}
          </Tag>
          <Title level={3} className="velica-page-title text-xl my-1">
            {assessment?.title || t('pages.assessmentInstructions.defaultTitle')}
          </Title>
        </div>

        {/* Time Window Status Alerts */}
        {existingSubmission && (
          <Alert
            message={t('pages.assessmentInstructions.completedTitle')}
            description={
              <div>
                {t('pages.assessmentInstructions.completedRecordedAt')}{' '}
                <strong>
                  {existingSubmission.submittedAt
                    ? dayjs(existingSubmission.submittedAt).format('HH:mm DD/MM/YYYY')
                    : t('pages.assessmentInstructions.prevTimeFallback')}
                </strong>
                {t('pages.assessmentInstructions.completedResultPrefix')}{' '}
                <strong className="text-brand-color">
                  {existingSubmission.score ?? '—'}/{existingSubmission.maxScore ?? 10} {t('common.pointsUnit')}
                </strong>.
              </div>
            }
            type="success"
            showIcon
            icon={<CheckCircle size={18} />}
            className="mb-4 rounded-3"
          />
        )}

        {!existingSubmission && isBeforeStart && (
          <Alert
            message={t('pages.assessmentInstructions.beforeStartTitle')}
            description={
              <div>
                {t('pages.assessmentInstructions.beforeStartDescPrefix')}{' '}
                <strong>{startTime?.format('HH:mm DD/MM/YYYY')}</strong>
                {t('pages.assessmentInstructions.beforeStartDescSuffix')}
              </div>
            }
            type="info"
            showIcon
            icon={<Clock size={18} />}
            className="mb-4 rounded-3"
          />
        )}

        {!existingSubmission && isAfterEnd && (
          <Alert
            message={t('pages.assessmentInstructions.afterEndTitle')}
            description={
              <div>
                {t('pages.assessmentInstructions.afterEndDescPrefix')}{' '}
                <strong>{endTime?.format('HH:mm DD/MM/YYYY')}</strong>
                {t('pages.assessmentInstructions.afterEndDescSuffix')}
              </div>
            }
            type="error"
            showIcon
            icon={<AlertCircle size={18} />}
            className="mb-4 rounded-3"
          />
        )}

        {!existingSubmission && !isBeforeStart && !isAfterEnd && endTime && (
          <Alert
            message={t('pages.assessmentInstructions.openTitle')}
            description={
              <div>
                {t('pages.assessmentInstructions.openDescPrefix')}{' '}
                <strong>{assessment?.timeLimitMinutes || 45} {t('common.minutesUnit')}</strong>{' '}
                {t('pages.assessmentInstructions.openDescMid')}{' '}
                <strong>{endTime.format('HH:mm DD/MM/YYYY')}</strong>.
              </div>
            }
            type="success"
            showIcon
            icon={<CheckCircle size={18} />}
            className="mb-4 rounded-3"
          />
        )}

        {/* Exam Metrics Quick Specs */}
        <Row gutter={[16, 16]} className="mb-4">
          <Col xs={12} sm={6}>
            <div className="velica-spec-box">
              <Text type="secondary" className="velica-spec-label">{t('pages.assessmentInstructions.specTime')}</Text>
              <div className="velica-spec-val">
                {assessment?.timeLimitMinutes} {t('common.minutesUnit')}
              </div>
            </div>
          </Col>
          <Col xs={12} sm={6}>
            <div className="velica-spec-box">
              <Text type="secondary" className="velica-spec-label">{t('pages.assessmentInstructions.specQuestions')}</Text>
              <div className="velica-spec-val">
                {assessment?.totalQuestions} {t('pages.assessmentInstructions.qShortUnit')}
              </div>
            </div>
          </Col>
          <Col xs={12} sm={6}>
            <div className="velica-spec-box">
              <Text type="secondary" className="velica-spec-label">{t('pages.assessmentInstructions.specScale')}</Text>
              <div className="velica-spec-val">
                {assessment?.maxScore} / {assessment?.scoreScale} {t('common.pointsUnit')}
              </div>
            </div>
          </Col>
          <Col xs={12} sm={6}>
            <div className="velica-spec-box">
              <Text type="secondary" className="velica-spec-label">{t('pages.assessmentInstructions.specAttempts')}</Text>
              <div className="velica-spec-val">
                {assessment?.maxAttempts} {t('pages.assessmentInstructions.timesUnit')}
              </div>
            </div>
          </Col>
        </Row>

        {/* Anti-cheat Policy Alert */}
        <Alert
          message={t('pages.assessmentInstructions.rulesTitle')}
          description={
            <ul className="m-0 pl-3 leading-relaxed text-sm">
              <li><strong>{t('pages.assessmentInstructions.rule1Title')}</strong> {t('pages.assessmentInstructions.rule1Desc')}</li>
              <li><strong>{t('pages.assessmentInstructions.rule2Title')}</strong> {t('pages.assessmentInstructions.rule2Desc')}</li>
              <li><strong>{t('pages.assessmentInstructions.rule3Title')}</strong> {t('pages.assessmentInstructions.rule3Desc')}</li>
              <li>{t('pages.assessmentInstructions.rule4Desc')}</li>
            </ul>
          }
          type="warning"
          showIcon
          icon={<ShieldAlert size={20} />}
          className="mb-4 rounded-3 border-0 bg-subtle"
        />

        <div className="mb-4">
          <Text strong className="d-block text-brand-color mb-2">
            {t('pages.assessmentInstructions.teacherGuideLabel')}
          </Text>
          <Paragraph className="velica-lesson-content-box m-0">
            {assessment?.instructions || t('pages.assessmentInstructions.defaultInstructions')}
          </Paragraph>
        </div>

        <div className="text-center">
          {existingSubmission ? (
            <Button
              type="primary"
              icon={<CheckCircle size={16} />}
              onClick={() =>
                navigate(ROUTE_PATHS.STUDENT.ASSESSMENT_SUBMISSION.replace(':id', assessment?.id || id || 'asm-1'))
              }
              className="velica-btn-start"
            >
              {t('pages.assessmentInstructions.reviewCompletedBtn')}
            </Button>
          ) : (
            <Button
              type="primary"
              icon={<Play size={16} />}
              onClick={handleStartExam}
              disabled={!canStart}
              className="velica-btn-start"
            >
              {isBeforeStart
                ? t('pages.assessmentInstructions.notYetOpenBtn')
                : isAfterEnd
                ? t('pages.assessmentInstructions.closedBtn')
                : t('pages.assessmentInstructions.startNowBtn')}
            </Button>
          )}
        </div>
      </Card>
    </div>
  );
};

