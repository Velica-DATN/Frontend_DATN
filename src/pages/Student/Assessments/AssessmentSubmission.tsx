import React, { useEffect, useState } from 'react';
import { Card, Result, Button, Typography, Tag, Divider, Row, Col, Spin } from 'antd';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';
import { PageBackBar } from '../../../components/velica/PageBackBar/PageBackBar';
import { mockService } from '../../../api/mocks/mockService';
import { Submission } from '../../../interfaces/velica.interfaces';
import { getScoreColorClass } from '../../../utils/scoreUtils';

const { Text } = Typography;

export const AssessmentSubmission: React.FC = () => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const locale = i18n.language === 'en' ? 'en-US' : 'vi-VN';

  const [submission, setSubmission] = useState<Submission | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const loadSubmission = async () => {
      try {
        const currentUser = mockService.getCurrentUser();
        const subs = await mockService.getSubmissions(id);
        if (!active) return;
        const matched =
          subs.find((s) => s.studentId === currentUser.id) ||
          subs.find((s) => s.assessmentId === id) ||
          subs[0] ||
          null;
        setSubmission(matched);
      } finally {
        if (active) setLoading(false);
      }
    };
    loadSubmission();
    return () => {
      active = false;
    };
  }, [id]);

  const submittedDate = submission?.submittedAt ? new Date(submission.submittedAt) : null;
  const isGraded = submission?.gradingStatus === 'GRADED';
  const violationCount = submission?.violationCount ?? 0;
  const hasScore = submission?.score !== null && submission?.score !== undefined;
  const maxScore = submission?.maxScore ?? 10;
  const scorePercent = hasScore && maxScore > 0
    ? Math.round(((submission!.score as number) / maxScore) * 100)
    : 0;

  return (
    <div className="animate-fade-in velica-submission-wrapper">
      <PageBackBar fallbackTo={ROUTE_PATHS.STUDENT.ASSESSMENTS} />
      <Card bordered className="velica-submission-card" bodyStyle={{ padding: '20px 24px' }}>
        <Result
          status="success"
          title={<span className="velica-submission-title">{t('pages.assessmentSubmission.title')}</span>}
          subTitle={t('pages.assessmentSubmission.subTitle')}
          extra={[
            <Button
              key="results"
              type="primary"
              onClick={() => navigate(ROUTE_PATHS.STUDENT.ASSESSMENT_REVIEW.replace(':id', id || submission?.assessmentId || ''))}
              className="velica-btn-primary"
            >
              {t('pages.assessmentSubmission.reviewBtn')}
            </Button>,
            <Button
              key="classes"
              onClick={() => navigate(ROUTE_PATHS.STUDENT.CLASSES)}
              className="velica-btn-action"
            >
              {t('pages.assessmentSubmission.classesBtn')}
            </Button>,
          ]}
        />

        <Divider style={{ margin: '14px 0' }} />

        <div className="velica-submission-meta-box">
          {loading ? (
            <div className="text-center py-3"><Spin size="small" /></div>
          ) : (
            <Row gutter={[16, 10]}>
              <Col span={12}>
                <Text type="secondary" className="velica-cell-desc">{t('pages.assessmentSubmission.submittedAtLabel')}</Text>
                <div className="velica-cell-title">
                  {submittedDate
                    ? `${submittedDate.toLocaleTimeString(locale)} — ${submittedDate.toLocaleDateString(locale)}`
                    : '—'}
                </div>
              </Col>
              <Col span={12}>
                <Text type="secondary" className="velica-cell-desc">{t('pages.assessmentSubmission.gradingStatusLabel')}</Text>
                <div>
                  <Tag color={isGraded ? 'green' : 'orange'} className="velica-tag-pill">
                    {isGraded ? t('pages.assessmentSubmission.gradedTag') : t('pages.assessmentSubmission.essayPendingTag')}
                  </Tag>
                </div>
              </Col>
              <Col span={12}>
                <Text type="secondary" className="velica-cell-desc">{t('pages.assessmentSubmission.autoMcqScoreLabel')}</Text>
                <div className={getScoreColorClass(hasScore ? submission!.score : null, maxScore)}>
                  {hasScore
                    ? t('pages.assessmentSubmission.scoreSummaryValue', {
                        score: submission!.score,
                        maxScore,
                        percent: scorePercent,
                      })
                    : t('pages.assessmentSubmission.scorePendingTag')}
                </div>
              </Col>
              <Col span={12}>
                <Text type="secondary" className="velica-cell-desc">{t('pages.assessmentSubmission.violationsLabel')}</Text>
                <div>
                  <Tag color={violationCount === 0 ? 'green' : 'red'} className="velica-tag-pill">
                    {violationCount === 0
                      ? t('pages.assessmentSubmission.zeroViolationsTag')
                      : t('pages.assessmentSubmission.violationsCountTag', { count: violationCount })}
                  </Tag>
                </div>
              </Col>
            </Row>
          )}
        </div>
      </Card>
    </div>
  );
};
