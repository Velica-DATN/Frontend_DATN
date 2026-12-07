import React, { useState, useEffect } from 'react';
import {
  Card,
  Button,
  Space,
  Typography,
  Tag,
  Popconfirm,
  Spin,
} from 'antd';
import {
  Edit,
  Trash2,
} from 'lucide-react';
import { useParams, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { mockService } from '../../../api/mocks/mockService';
import { Rubric } from '../../../interfaces/velica.interfaces';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';
import { PageBackBar } from '../../../components/velica/PageBackBar/PageBackBar';
import { RubricMatrixTable } from '../../../components/velica/RubricMatrixTable/RubricMatrixTable';
import { notifySuccess, notifyError } from '../../../utils/notify';

const { Title, Text, Paragraph } = Typography;

export const RubricDetailPage: React.FC = () => {
  const { t } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [rubric, setRubric] = useState<Rubric | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (id) {
      loadRubric(id);
    }
  }, [id]);

  const loadRubric = async (rubricId: string) => {
    setLoading(true);
    const data = await mockService.getRubricById(rubricId);
    if (data) {
      setRubric(data);
    } else {
      notifyError(t('pages.rubricDetail.notFoundErr'));
      navigate(ROUTE_PATHS.TEACHER.RUBRICS);
    }
    setLoading(false);
  };

  const handleDelete = async () => {
    if (!id) return;
    try {
      await mockService.deleteRubric(id);
      notifySuccess(t('pages.rubrics.deleteSuccess'));
      navigate(ROUTE_PATHS.TEACHER.RUBRICS);
    } catch (err) {
      notifyError(err, t('pages.rubrics.deleteErr'));
    }
  };

  if (loading || !rubric) {
    return (
      <div className="text-center py-5">
        <Spin size="large" />
        <div className="mt-2 text-muted-color">{t('pages.rubricDetail.loadingText')}</div>
      </div>
    );
  }

  const totalMaxPoints = rubric.criteria?.reduce((acc, c) => acc + (c.maxPoints || 0), 0) || 0;

  return (
    <div className="animate-fade-in" style={{ maxWidth: 1200, margin: '0 auto', paddingBottom: 60 }}>
      <PageBackBar
        fallbackTo={ROUTE_PATHS.TEACHER.RUBRICS}
        label={t('pages.rubricDetail.backBtn')}
        extra={
          <Space size="small">
            <Button
              type="primary"
              icon={<Edit size={15} />}
              onClick={() => navigate(`/teacher/rubrics/${rubric.id}/edit`)}
              className="velica-btn-primary"
            >
              {t('pages.rubricDetail.editBtn')}
            </Button>
            <Popconfirm
              title={t('pages.rubrics.deleteConfirmTitle')}
              description={t('pages.rubrics.deleteConfirmDesc')}
              onConfirm={handleDelete}
              okText={t('common.delete')}
              cancelText={t('common.cancel')}
              okButtonProps={{ danger: true }}
            >
              <Button danger icon={<Trash2 size={15} />}>
                {t('common.delete')}
              </Button>
            </Popconfirm>
          </Space>
        }
      />

      <div className="velica-page-header">
        <div className="velica-page-header-start">
          <Title level={4} className="velica-page-title m-0">
            {rubric.title}
          </Title>
          <Text className="text-muted-color text-xs mt-1">
            {t('pages.rubricDetail.meta', { id: rubric.id, date: rubric.createdAt?.split('T')[0] || '' })}
          </Text>
        </div>

        <div className="velica-page-header-actions">
          <Tag color="blue" className="font-semibold py-1 px-2.5 m-0">
            {t('pages.rubricDetail.criteriaCountTag', { count: rubric.criteria?.length || 0 })}
          </Tag>
          <Tag color="geekblue" className="font-bold py-1 px-2.5 m-0">
            {t('pages.rubricDetail.totalScoreTag', { points: totalMaxPoints })}
          </Tag>
        </div>
      </div>

      {/* Description Card */}
      <Card className="velica-card mb-4">
        <div className="text-xs text-muted-color font-semibold uppercase mb-1">
          {t('pages.rubricDetail.purposeHeading')}
        </div>
        <Paragraph className="text-primary-color mb-0" style={{ fontSize: 14, lineHeight: 1.6 }}>
          {rubric.description || t('pages.rubricDetail.defaultDesc')}
        </Paragraph>
      </Card>

      {/* K12Online Academic Rubric Matrix Table */}
      <Card
        className="velica-card"
        title={
          <div className="d-flex items-center justify-between flex-wrap gap-2">
            <span className="font-bold text-sm text-primary-color">
              {t('pages.rubricDetail.matrixTitle')}
            </span>
            <Tag color="blue" className="font-semibold text-xs m-0">
              {t('pages.rubricDetail.criteriaShortTag', { count: rubric.criteria?.length || 0 })}
            </Tag>
          </div>
        }
      >
        <RubricMatrixTable criteria={rubric.criteria || []} />
      </Card>
    </div>
  );
};
