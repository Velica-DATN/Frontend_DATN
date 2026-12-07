import React, { useState, useEffect, useRef } from 'react';
import {
  Card,
  Button,
  Space,
  Typography,
  Form,
  Input,
  InputNumber,
  Tag,
  message,
  Tabs,
  Popconfirm,
  Tooltip,
  Row,
  Col,
  Alert,
} from 'antd';
import {
  ArrowLeft,
  Save,
  Plus,
  Trash2,
  Wand2,
} from 'lucide-react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { mockService } from '../../../api/mocks/mockService';
import { RubricLevel } from '../../../interfaces/velica.interfaces';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';
import { RubricMatrixTable } from '../../../components/velica/RubricMatrixTable/RubricMatrixTable';
import { notifySuccess, notifyError } from '../../../utils/notify';

const { Title, Paragraph } = Typography;

export const RubricEditorPage: React.FC = () => {
  const { t } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isEditMode = Boolean(id && id !== 'create');

  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<'editor' | 'preview'>('editor');
  const initializedKeyRef = useRef<string | null>(null);
  const CREATE_DRAFT_KEY = 'velica_rubric_create_draft';

  // Watch form values for live matrix preview
  const watchedValues = Form.useWatch([], form);

  useEffect(() => {
    const routeKey = isEditMode && id ? `edit:${id}` : 'create';
    if (initializedKeyRef.current === routeKey) {
      return;
    }
    initializedKeyRef.current = routeKey;

    if (isEditMode && id) {
      loadRubric(id);
    } else {
      try {
        const savedDraft = sessionStorage.getItem(CREATE_DRAFT_KEY);
        if (savedDraft) {
          const parsed = JSON.parse(savedDraft);
          if (parsed && typeof parsed === 'object') {
            form.setFieldsValue(parsed);
            return;
          }
        }
      } catch {
        // ignore malformed draft
      }

      // Default initial values for new rubric
      form.setFieldsValue({
        title: '',
        description: '',
        criteria: [
          {
            id: `crit-${Date.now()}-1`,
            title: t('pages.rubricEditor.defaultCrit1Title'),
            maxPoints: 4,
            levels: [
              {
                id: 'lvl-1',
                label: t('pages.rubricEditor.lvlExcellent'),
                score: 4,
                description: t('pages.rubricEditor.defaultCrit1Desc1'),
              },
              {
                id: 'lvl-2',
                label: t('pages.rubricEditor.lvlGood'),
                score: 3,
                description: t('pages.rubricEditor.defaultCrit1Desc2'),
              },
              {
                id: 'lvl-3',
                label: t('pages.rubricEditor.lvlAverage'),
                score: 2,
                description: t('pages.rubricEditor.defaultCrit1Desc3'),
              },
              {
                id: 'lvl-4',
                label: t('pages.rubricEditor.lvlNeedsWork'),
                score: 1,
                description: t('pages.rubricEditor.defaultCrit1Desc4'),
              },
            ],
          },
          {
            id: `crit-${Date.now()}-2`,
            title: t('pages.rubricEditor.defaultCrit2Title'),
            maxPoints: 4,
            levels: [
              {
                id: 'lvl-2-1',
                label: t('pages.rubricEditor.lvlExcellent'),
                score: 4,
                description: t('pages.rubricEditor.defaultCrit2Desc1'),
              },
              {
                id: 'lvl-2-2',
                label: t('pages.rubricEditor.lvlGood'),
                score: 3,
                description: t('pages.rubricEditor.defaultCrit2Desc2'),
              },
              {
                id: 'lvl-2-3',
                label: t('pages.rubricEditor.lvlAverage'),
                score: 2,
                description: t('pages.rubricEditor.defaultCrit2Desc3'),
              },
              {
                id: 'lvl-2-4',
                label: t('pages.rubricEditor.lvlNeedsWork'),
                score: 1,
                description: t('pages.rubricEditor.defaultCrit2Desc4'),
              },
            ],
          },
        ],
      });
    }
  }, [id, isEditMode, form]);

  const loadRubric = async (rubricId: string) => {
    setLoading(true);
    const data = await mockService.getRubricById(rubricId);
    if (data) {
      const normalizedCriteria = (data.criteria || []).map((crit) => ({
        ...crit,
        levels: crit.levels && crit.levels.length > 0 ? crit.levels : [
          { id: 'l1', label: t('pages.rubricEditor.lvlExcellent'), score: crit.maxPoints, description: t('pages.rubricEditor.normDesc1') },
          { id: 'l2', label: t('pages.rubricEditor.lvlGood'), score: Number((crit.maxPoints * 0.75).toFixed(1)), description: t('pages.rubricEditor.normDesc2') },
          { id: 'l3', label: t('pages.rubricEditor.lvlAverage'), score: Number((crit.maxPoints * 0.5).toFixed(1)), description: t('pages.rubricEditor.normDesc3') },
          { id: 'l4', label: t('pages.rubricEditor.lvlNeedsWork'), score: Number((crit.maxPoints * 0.25).toFixed(1)), description: t('pages.rubricEditor.normDesc4') },
        ],
      }));

      form.setFieldsValue({
        ...data,
        criteria: normalizedCriteria,
      });
    } else {
      message.error(t('pages.rubricEditor.notFoundErr'));
      navigate(ROUTE_PATHS.TEACHER.RUBRICS);
    }
    setLoading(false);
  };

  // Quick-fill 4 standard performance tiers for a criterion
  const handleQuickFillStandardLevels = (cIdx: number) => {
    const currentCrit = form.getFieldValue(['criteria', cIdx]);
    const max = Number(currentCrit?.maxPoints) || 4;

    const standardLevels: RubricLevel[] = [
      {
        id: `lvl-${Date.now()}-1`,
        label: t('pages.rubricEditor.lvlExcellent'),
        score: max,
        description: t('pages.rubricEditor.quickDesc1'),
      },
      {
        id: `lvl-${Date.now()}-2`,
        label: t('pages.rubricEditor.lvlGood'),
        score: Number((max * 0.75).toFixed(1)),
        description: t('pages.rubricEditor.quickDesc2'),
      },
      {
        id: `lvl-${Date.now()}-3`,
        label: t('pages.rubricEditor.lvlAverage'),
        score: Number((max * 0.5).toFixed(1)),
        description: t('pages.rubricEditor.quickDesc3'),
      },
      {
        id: `lvl-${Date.now()}-4`,
        label: t('pages.rubricEditor.lvlNeedsWork'),
        score: Number((max * 0.25).toFixed(1)),
        description: t('pages.rubricEditor.quickDesc4'),
      },
    ];

    form.setFieldValue(['criteria', cIdx, 'levels'], standardLevels);
    message.success(t('pages.rubricEditor.quickFillSuccess', { index: cIdx + 1 }));
  };

  const [searchParams] = useSearchParams();
  const returnUrl = searchParams.get('returnUrl');
  const source = searchParams.get('source');
  const isFromAssessment = source === 'assessment_builder' || Boolean(returnUrl);

  const handleCancelBack = () => {
    if (!isEditMode) {
      try {
        sessionStorage.removeItem(CREATE_DRAFT_KEY);
      } catch {
        // ignore
      }
    }
    if (returnUrl) {
      const sep = returnUrl.includes('?') ? '&' : '?';
      navigate(`${returnUrl}${sep}cancelledRubric=true`, { replace: true });
    } else {
      navigate(isEditMode && id ? `/teacher/rubrics/${id}` : ROUTE_PATHS.TEACHER.RUBRICS);
    }
  };

  const handleSave = async () => {
    try {
      const values = await form.validateFields();

      if (!values.criteria || values.criteria.length === 0) {
        message.error(t('pages.rubricEditor.minCriteriaErr'));
        return;
      }

      for (let i = 0; i < values.criteria.length; i++) {
        const crit = values.criteria[i];
        if (!crit.levels || crit.levels.length < 2) {
          message.error(t('pages.rubricEditor.minLevelsErr', { index: i + 1, title: crit.name || crit.title || t('pages.rubricEditor.defaultCriterionWord') }));
          return;
        }
      }

      setSaving(true);

      if (isEditMode && id) {
        await mockService.updateRubric(id, values);
        notifySuccess(t('pages.rubricEditor.updateSuccess'));
        if (returnUrl) {
          const sep = returnUrl.includes('?') ? '&' : '?';
          navigate(`${returnUrl}${sep}appliedRubricId=${id}`, { replace: true });
        } else {
          navigate(`/teacher/rubrics/${id}`);
        }
      } else {
        const created = await mockService.createRubric(values);
        try {
          sessionStorage.removeItem(CREATE_DRAFT_KEY);
        } catch {
          // ignore
        }
        notifySuccess(t('pages.rubricEditor.createSuccess'));
        if (returnUrl) {
          message.loading({
            content: t('pages.rubricEditor.returningToast'),
            key: 'rubric_return',
            duration: 1.5,
          });
          const sep = returnUrl.includes('?') ? '&' : '?';
          navigate(`${returnUrl}${sep}appliedRubricId=${created.id}`, { replace: true });
        } else {
          navigate(`/teacher/rubrics/${created.id}`);
        }
      }
    } catch (err: any) {
      if (err && typeof err === 'object' && 'errorFields' in err && Array.isArray(err.errorFields) && err.errorFields.length > 0) {
        const firstErr = err.errorFields[0];
        message.error(firstErr?.errors?.[0] || t('pages.rubricEditor.checkRequiredErr'));
        try {
          form.scrollToField(firstErr.name, { behavior: 'smooth', block: 'center', focus: true });
        } catch {
          // ignore scroll fallback
        }
      } else {
        notifyError(err, t('pages.rubricEditor.saveErr'));
      }
    } finally {
      setSaving(false);
    }
  };

  // Calculate live total points from criteria
  const currentCriteria = watchedValues?.criteria || [];
  const totalMaxPoints = currentCriteria.reduce(
    (acc: number, c: { maxPoints?: number }) => acc + (Number(c?.maxPoints) || 0),
    0
  );

  return (
    <div className="animate-fade-in" style={{ maxWidth: 1200, margin: '0 auto', paddingBottom: 60 }}>
      <div className="velica-back-nav-bar">
        <Button
          type="text"
          icon={<ArrowLeft size={14} />}
          onClick={handleCancelBack}
          className="velica-back-btn"
        >
          {t('common.back')}
        </Button>
        <Button
          type="primary"
          icon={<Save size={15} />}
          loading={saving}
          onClick={handleSave}
          className="velica-btn-primary"
        >
          {isEditMode ? t('pages.rubricEditor.saveEditBtn') : t('pages.rubricEditor.saveCreateBtn')}
        </Button>
      </div>

      <div className="velica-page-header">
        <div className="velica-page-header-start">
          <h2 className="velica-page-title">
            {isEditMode ? t('pages.rubricEditor.editTitle') : t('pages.rubricEditor.createTitle')}
          </h2>
        </div>

        <div className="velica-page-header-actions">
          <Tag color="blue" className="text-xs font-semibold py-1 px-2.5 m-0">
            {currentCriteria.length} {t('pages.rubricEditor.criteriaCountUnit')}
          </Tag>
          <Tag color="geekblue" className="text-xs font-bold py-1 px-2.5 m-0">
            {t('pages.rubricEditor.maxScoreTag', { points: totalMaxPoints })}
          </Tag>
        </div>
      </div>

      {/* Informative banner when redirected from Assessment Builder */}
      {isFromAssessment && (
        <Alert
          type="info"
          showIcon
          className="mb-3 rounded-3 border-primary"
          message={
            <div className="d-flex items-center justify-between flex-wrap gap-2">
              <div>
                <strong>{t('pages.rubricEditor.fromAssessmentTitle')}</strong>
                <div className="text-xs text-secondary-color mt-0.5">
                  {t('pages.rubricEditor.fromAssessmentDescPrefix')} <strong>"{t('pages.rubricEditor.saveCreateBtn')}"</strong>{t('pages.rubricEditor.fromAssessmentDescSuffix')}
                </div>
              </div>
              <Button size="small" onClick={handleCancelBack}>
                {t('pages.rubricEditor.returnExamNowBtn')}
              </Button>
            </div>
          }
        />
      )}

      {/* Tabs: Editor vs Live Matrix Preview */}
      <Tabs
        activeKey={activeTab}
        onChange={(k) => setActiveTab(k as 'editor' | 'preview')}
        type="card"
        className="velica-detail-tabs"
        items={[
          {
            key: 'editor',
            label: t('pages.rubricEditor.tabEditor'),
            children: (
              <Form
                form={form}
                layout="vertical"
                disabled={loading}
                scrollToFirstError={{ behavior: 'smooth', block: 'center', focus: true }}
                onValuesChange={(_, allValues) => {
                  if (!isEditMode) {
                    try {
                      sessionStorage.setItem(CREATE_DRAFT_KEY, JSON.stringify(allValues));
                    } catch {
                      // ignore quota errors
                    }
                  }
                }}
              >
                {/* General Information Card */}
                <Card
                  className="velica-card mb-4"
                  title={<span className="font-bold text-sm">{t('pages.rubricEditor.section1Title')}</span>}
                >
                  <Form.Item
                    name="title"
                    label={<span className="text-xs font-semibold">{t('pages.rubricEditor.titleLabel')}</span>}
                    rules={[{ required: true, message: t('pages.rubricEditor.titleReq') }]}
                    className="mb-3"
                  >
                    <Input
                      placeholder={t('pages.rubricEditor.titlePlaceholder')}
                      className="font-semibold"
                    />
                  </Form.Item>

                  <Form.Item
                    name="description"
                    label={<span className="text-xs font-semibold">{t('pages.rubricEditor.descLabel')}</span>}
                    rules={[{ required: true, message: t('pages.rubricEditor.descReq') }]}
                    className="mb-0"
                  >
                    <Input.TextArea
                      rows={2}
                      placeholder={t('pages.rubricEditor.descPlaceholder')}
                    />
                  </Form.Item>
                </Card>

                {/* Criteria & Performance Levels Section */}
                <div className="mb-3 d-flex items-center justify-between flex-wrap gap-2">
                  <span className="font-bold text-sm text-primary-color">
                    {t('pages.rubricEditor.section2Title')}
                  </span>
                </div>

                <Form.List name="criteria">
                  {(criteriaFields, { add: addCriterion, remove: removeCriterion }) => (
                    <div className="d-flex flex-col gap-3">
                      {criteriaFields.map(({ key: cKey, name: cName, ...restCField }, cIdx) => {
                        const critItem = currentCriteria[cName];
                        return (
                          <Card
                            key={cKey}
                            className="velica-card"
                            title={
                              <div className="d-flex items-center justify-between flex-wrap gap-2">
                                <div className="d-flex items-center gap-2 flex-wrap">
                                  <span className="badge bg-primary text-white text-xs font-bold">
                                    #{cIdx + 1}
                                  </span>
                                  <span className="font-bold text-sm text-primary-color">
                                    {critItem?.title ||
                                      t('pages.rubricEditor.criterionNumberFallback', {
                                        index: cIdx + 1,
                                      })}
                                  </span>
                                  <Tag color="blue" className="text-xs font-bold m-0">
                                    {critItem?.maxPoints ?? 0} {t('common.pointsUnit')}
                                  </Tag>
                                </div>

                                <Space size={6}>
                                  <Tooltip title={t('pages.rubricEditor.quickFillTooltip')}>
                                    <Button
                                      size="small"
                                      icon={<Wand2 size={13} className="text-brand-color" />}
                                      onClick={() => handleQuickFillStandardLevels(cName)}
                                    >
                                      {t('pages.rubricEditor.quickFillBtn')}
                                    </Button>
                                  </Tooltip>
                                  {criteriaFields.length > 1 && (
                                    <Popconfirm
                                      title={t('pages.rubricEditor.deleteCriterionConfirm')}
                                      onConfirm={() => removeCriterion(cName)}
                                      okText={t('common.delete')}
                                      cancelText={t('common.cancel')}
                                      okButtonProps={{ danger: true }}
                                    >
                                      <Button size="small" type="text" danger icon={<Trash2 size={14} />}>
                                        {t('pages.rubricEditor.deleteCriterionBtn')}
                                      </Button>
                                    </Popconfirm>
                                  )}
                                </Space>
                              </div>
                            }
                          >
                            <Row gutter={[12, 8]}>
                              <Col xs={24} md={18}>
                                <Form.Item
                                  {...restCField}
                                  name={[cName, 'title']}
                                  label={
                                    <span className="text-xs font-semibold">
                                      {t('pages.rubricEditor.criterionNameLabel')}
                                    </span>
                                  }
                                  rules={[
                                    {
                                      required: true,
                                      message: t('pages.rubricEditor.criterionNameReq'),
                                    },
                                  ]}
                                  className="mb-3"
                                >
                                  <Input placeholder={t('pages.rubricEditor.criterionPlaceholder')} />
                                </Form.Item>
                              </Col>
                              <Col xs={24} md={6}>
                                <Form.Item
                                  {...restCField}
                                  name={[cName, 'maxPoints']}
                                  label={
                                    <span className="text-xs font-semibold">
                                      {t('pages.rubricEditor.criterionMaxLabel')}
                                    </span>
                                  }
                                  rules={[
                                    {
                                      required: true,
                                      message: t('pages.rubricEditor.criterionMaxReq'),
                                    },
                                  ]}
                                  className="mb-3"
                                >
                                  <InputNumber
                                    min={0.5}
                                    max={100}
                                    step={0.5}
                                    addonAfter={t('common.pointsUnit')}
                                    className="w-100 font-bold"
                                  />
                                </Form.Item>
                              </Col>
                            </Row>

                            {/* Nested Levels Table-Grid */}
                            <div
                              style={{
                                borderTop: '1px dashed #cbd5e1',
                                paddingTop: 12,
                              }}
                            >
                              <div className="text-xs font-semibold text-primary-color mb-2">
                                {t('pages.rubricEditor.levelsHeading')}
                              </div>

                              <Row
                                gutter={[10, 8]}
                                className="d-none d-md-flex px-2 py-1.5 mb-2 rounded text-2xs font-semibold text-secondary-color"
                                style={{ backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0' }}
                              >
                                <Col md={6}>{t('pages.rubricEditor.levelHeaderLabel')}</Col>
                                <Col md={4}>{t('pages.rubricEditor.levelScoreLabel')}</Col>
                                <Col md={13}>{t('pages.rubricEditor.levelDescLabel')}</Col>
                                <Col md={1} />
                              </Row>

                              <Form.List name={[cName, 'levels']}>
                                {(levelFields, { add: addLevel, remove: removeLevel }) => (
                                  <div className="d-flex flex-col gap-2">
                                    {levelFields.map(({ key: lKey, name: lName, ...restLField }, lIdx) => (
                                      <div
                                        key={lKey}
                                        className="p-2.5 bg-light rounded-2 border"
                                      >
                                        <Row gutter={[10, 8]} align="top">
                                          <Col xs={24} md={6}>
                                            <div className="d-flex items-center gap-2">
                                              <span
                                                className="badge bg-white text-primary-color border text-2xs font-bold"
                                                style={{ flexShrink: 0 }}
                                              >
                                                #{lIdx + 1}
                                              </span>
                                              <Form.Item
                                                {...restLField}
                                                name={[lName, 'label']}
                                                rules={[
                                                  {
                                                    required: true,
                                                    message: t('pages.rubricEditor.levelLabelReq'),
                                                  },
                                                ]}
                                                className="mb-0"
                                                style={{ flex: 1 }}
                                              >
                                                <Input
                                                  placeholder={t(
                                                    'pages.rubricEditor.levelLabelPlaceholder'
                                                  )}
                                                />
                                              </Form.Item>
                                            </div>
                                          </Col>

                                          <Col xs={16} md={4}>
                                            <Form.Item
                                              {...restLField}
                                              name={[lName, 'score']}
                                              rules={[
                                                {
                                                  required: true,
                                                  message: t('pages.rubricEditor.levelScoreReq'),
                                                },
                                              ]}
                                              className="mb-0"
                                            >
                                              <InputNumber
                                                min={0}
                                                max={100}
                                                step={0.25}
                                                addonAfter={t('common.pointsUnit')}
                                                className="w-100 font-semibold"
                                              />
                                            </Form.Item>
                                          </Col>

                                          <Col xs={20} md={13}>
                                            <Form.Item
                                              {...restLField}
                                              name={[lName, 'description']}
                                              rules={[
                                                {
                                                  required: true,
                                                  message: t('pages.rubricEditor.levelDescReq'),
                                                },
                                              ]}
                                              className="mb-0"
                                            >
                                              <Input.TextArea
                                                autoSize={{ minRows: 1, maxRows: 3 }}
                                                placeholder={t(
                                                  'pages.rubricEditor.levelDescPlaceholder'
                                                )}
                                              />
                                            </Form.Item>
                                          </Col>

                                          <Col xs={4} md={1} className="d-flex justify-end">
                                            {levelFields.length > 1 && (
                                              <Tooltip title={t('pages.rubricEditor.deleteLevelBtn')}>
                                                <Button
                                                  type="text"
                                                  danger
                                                  size="small"
                                                  icon={<Trash2 size={14} />}
                                                  onClick={() => removeLevel(lName)}
                                                />
                                              </Tooltip>
                                            )}
                                          </Col>
                                        </Row>
                                      </div>
                                    ))}

                                    <Button
                                      type="dashed"
                                      size="small"
                                      icon={<Plus size={14} />}
                                      onClick={() =>
                                        addLevel({
                                          id: `lvl-${Date.now()}`,
                                          label: t('pages.rubricEditor.newLevelDefault'),
                                          score: 0,
                                          description: '',
                                        })
                                      }
                                      className="w-100 mt-1"
                                    >
                                      {t('pages.rubricEditor.addLevelBtn')}
                                    </Button>
                                  </div>
                                )}
                              </Form.List>
                            </div>
                          </Card>
                        );
                      })}

                      <Button
                        type="dashed"
                        size="large"
                        icon={<Plus size={16} />}
                        onClick={() =>
                          addCriterion({
                            id: `crit-${Date.now()}`,
                            title: '',
                            maxPoints: 4,
                            levels: [
                              { id: 'l1', label: t('pages.rubricEditor.lvlExcellent'), score: 4, description: '' },
                              { id: 'l2', label: t('pages.rubricEditor.lvlGood'), score: 3, description: '' },
                              { id: 'l3', label: t('pages.rubricEditor.lvlAverage'), score: 2, description: '' },
                              { id: 'l4', label: t('pages.rubricEditor.lvlNeedsWork'), score: 1, description: '' },
                            ],
                          })
                        }
                        className="mt-1"
                      >
                        {t('pages.rubricEditor.addCriterionBtn')}
                      </Button>
                    </div>
                  )}
                </Form.List>
              </Form>
            ),
          },
          {
            key: 'preview',
            label: t('pages.rubricEditor.tabPreview'),
            children: (
              <Card className="velica-card">
                <div className="mb-3 d-flex items-start justify-between flex-wrap gap-3">
                  <div>
                    <Title level={4} className="text-primary-color mb-1">
                      {watchedValues?.title || t('pages.rubricEditor.previewNoTitle')}
                    </Title>
                    <Paragraph className="text-muted-color text-xs mb-0">
                      {watchedValues?.description || t('pages.rubricEditor.previewNoDesc')}
                    </Paragraph>
                  </div>
                  <div className="d-flex items-center gap-2">
                    <Tag color="blue" className="font-semibold m-0">
                      {currentCriteria.length} {t('pages.rubricEditor.criteriaCountUnit')}
                    </Tag>
                    <Tag color="geekblue" className="font-bold m-0">
                      {t('pages.rubricEditor.previewTotalPoints', { points: totalMaxPoints })}
                    </Tag>
                  </div>
                </div>

                <RubricMatrixTable criteria={currentCriteria} />
              </Card>
            ),
          },
        ]}
      />
    </div>
  );
};
