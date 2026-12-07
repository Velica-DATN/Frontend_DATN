import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Card,
  Form,
  Input,
  InputNumber,
  Button,
  Select,
  Row,
  Col,
  Tag,
  Typography,
  message,
  Tooltip,
  Spin,
  Popconfirm,
} from 'antd';
import {
  ArrowLeft,
  Save,
  Plus,
  Trash2,
} from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { mockService } from '../../../api/mocks/mockService';
import {
  Syllabus,
  LearningObjective,
  SyllabusAssessmentItem,
  Rubric,
} from '../../../interfaces/velica.interfaces';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';
import {
  SCORING_SCALE_CATALOG,
  SYLLABUS_ASSESSMENT_CATEGORY_CATALOG,
  SYLLABUS_ASSESSMENT_FORMAT_CATALOG,
  SYLLABUS_GRADING_GUIDE_CATALOG,
} from '../../../constants/catalogConstants';
import { notifySuccess, notifyError } from '../../../utils/notify';

const { Text } = Typography;

interface CloChipPickerProps {
  id?: string;
  value?: string[] | string;
  onChange?: (val: string[]) => void;
  clos: Array<{ code: string; description: string }>;
  selectAllLabel: string;
  clearLabel: string;
  noDescLabel: string;
  emptyCloLabel: string;
}

const CloChipPicker: React.FC<CloChipPickerProps> = ({
  id,
  value,
  onChange,
  clos,
  selectAllLabel,
  clearLabel,
  noDescLabel,
  emptyCloLabel,
}) => {
  const { status } = Form.Item.useStatus();

  const selectedCodes = useMemo(() => {
    if (Array.isArray(value)) {
      return value.map((c) => String(c).trim().toUpperCase()).filter(Boolean);
    }
    if (typeof value === 'string') {
      return value
        .split(',')
        .map((c) => c.trim().toUpperCase())
        .filter(Boolean);
    }
    return [];
  }, [value]);

  const handleToggle = (code: string) => {
    const next = selectedCodes.includes(code)
      ? selectedCodes.filter((c) => c !== code)
      : [...selectedCodes, code];
    onChange?.(next);
  };

  return (
    <div
      id={id}
      tabIndex={-1}
      className="bg-white rounded px-2.5 py-2 d-flex items-center justify-between flex-wrap gap-2"
      style={{
        border: `1px solid ${status === 'error' ? '#ff4d4f' : '#e2e8f0'}`,
        outline: 'none',
      }}
    >
      <div className="d-flex items-center gap-1.5 flex-wrap" style={{ flex: 1 }}>
        {clos.length === 0 ? (
          <span className="text-xs text-muted-color">{emptyCloLabel}</span>
        ) : (
          clos.map((clo) => {
            const isSelected = selectedCodes.includes(clo.code);
            return (
              <Tooltip
                key={clo.code}
                title={clo.description || noDescLabel}
                placement="top"
              >
                <Tag
                  color={isSelected ? 'blue' : 'default'}
                  className={`cursor-pointer px-2 py-0.5 m-0 font-bold text-xs select-none transition-all ${
                    isSelected
                      ? 'border-brand-color'
                      : 'border-dashed text-secondary-color hover-tag'
                  }`}
                  onClick={() => handleToggle(clo.code)}
                >
                  {isSelected ? `✓ ${clo.code}` : `+ ${clo.code}`}
                </Tag>
              </Tooltip>
            );
          })
        )}
      </div>

      {clos.length > 0 && (
        <div
          className="d-flex items-center gap-2"
          style={{ flexShrink: 0, paddingLeft: 10, borderLeft: '1px solid #e2e8f0' }}
        >
          <Button
            type="link"
            size="small"
            className="p-0 text-xs font-semibold text-brand-color"
            style={{ height: 'auto' }}
            onClick={() => onChange?.(clos.map((c) => c.code))}
          >
            {selectAllLabel}
          </Button>
          <span className="text-muted-color text-xs">|</span>
          <Button
            type="link"
            size="small"
            danger
            className="p-0 text-xs"
            style={{ height: 'auto' }}
            onClick={() => onChange?.([])}
          >
            {clearLabel}
          </Button>
        </div>
      )}
    </div>
  );
};

export const SyllabusEditorPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const isEditMode = Boolean(id && id !== 'create');

  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [originalSyllabus, setOriginalSyllabus] = useState<Syllabus | null>(null);
  const [rubrics, setRubrics] = useState<Rubric[]>([]);
  const [errorSection, setErrorSection] = useState<string | null>(null);
  const initializedKeyRef = useRef<string | null>(null);
  const CREATE_DRAFT_KEY = 'velica_syllabus_create_draft';

  const scrollAndFocusError = (
    sectionId: string,
    fieldName?: (string | number)[]
  ) => {
    setErrorSection(sectionId);
    window.setTimeout(() => {
      setErrorSection((prev) => (prev === sectionId ? null : prev));
    }, 2200);

    if (fieldName && fieldName.length > 0) {
      try {
        form.scrollToField(fieldName, {
          behavior: 'smooth',
          block: 'center',
          focus: true,
        });
        return;
      } catch {
        // Fallback to section scroll below if field DOM cannot be resolved
      }
    }

    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const handleValidationErrorFields = (errorFields: Array<{ name?: (string | number)[]; errors?: string[] }>) => {
    const firstErr = errorFields[0];
    const firstFieldName = firstErr?.name;
    const firstMsg = firstErr?.errors?.[0];
    const rootKey = firstFieldName?.[0];
    const targetSection =
      rootKey === 'learningObjectives'
        ? 'syllabus-section-clos'
        : rootKey === 'assessments'
        ? 'syllabus-section-assessments'
        : rootKey === 'learningTeachingMethod' || rootKey === 'minAvgMarkToPass'
        ? 'syllabus-section-teaching'
        : 'syllabus-section-general';

    message.error(firstMsg || t('pages.syllabusEditor.checkRequiredErr'));
    scrollAndFocusError(targetSection, firstFieldName);
  };

  useEffect(() => {
    mockService.getRubrics().then((data) => setRubrics(data));
  }, []);

  // Watch learning objectives dynamically to populate quick CLO picker
  const watchedObjectives = Form.useWatch('learningObjectives', form);
  const watchedAssessments = Form.useWatch('assessments', form);

  // Derived available CLO list from Section 3
  const availableCLOs = useMemo(() => {
    if (!watchedObjectives || !Array.isArray(watchedObjectives)) return [];
    return watchedObjectives
      .filter((clo: any) => clo && typeof clo.code === 'string' && clo.code.trim().length > 0)
      .map((clo: any) => ({
        code: clo.code.trim().toUpperCase(),
        description: clo.description || '',
      }));
  }, [watchedObjectives]);

  // Derived total weight sum of assessment components
  const totalWeight = useMemo(() => {
    if (!watchedAssessments || !Array.isArray(watchedAssessments)) return 0;
    return watchedAssessments.reduce((sum: number, asm: any) => {
      const w = Number(asm?.weight) || 0;
      return sum + w;
    }, 0);
  }, [watchedAssessments]);

  // Load initial data once per route key (never overwrite typed values on re-renders)
  useEffect(() => {
    const routeKey = isEditMode && id ? `edit:${id}` : 'create';
    if (initializedKeyRef.current === routeKey) {
      return;
    }
    initializedKeyRef.current = routeKey;

    const fetchData = async () => {
      if (!isEditMode || !id) {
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
          // Ignore malformed draft
        }

        // Initial defaults for Create
        form.setFieldsValue({
          code: 'SE' + Math.floor(100 + Math.random() * 900),
          name: '',
          courseNameEnglish: '',
          credits: 3,
          degreeLevel: 'Bachelor',
          scoringScale: 10,
          minAvgMarkToPass: 4.0,
          preRequisite: '',
          timeAllocation: 'Study hour (150h) = 45h contact hours + 105h self-study',
          learningTeachingMethod: 'Social Constructivism, In-class lecture, Inquiry-based Teaching',
          description: '',
          learningObjectives: [
            { code: 'CLO1', description: t('pages.syllabusEditor.defaultClo1') },
            { code: 'CLO2', description: t('pages.syllabusEditor.defaultClo2') },
            { code: 'CLO3', description: t('pages.syllabusEditor.defaultClo3') },
            { code: 'CLO4', description: t('pages.syllabusEditor.defaultClo4') },
          ],
          assessments: [
            {
              category: t('pages.syllabusEditor.defaultAsm1Cat'),
              type: 'on-going',
              weight: 10,
              completionCriteria: '> 0',
              clo: ['CLO1', 'CLO2'],
              questionType: 'Coding assignment & review',
              duration: '16 slots',
              gradingGuide: t('pages.syllabusEditor.defaultAsm1Guide'),
            },
            {
              category: t('pages.syllabusEditor.defaultAsm2Cat'),
              type: 'on-going',
              weight: 25,
              completionCriteria: '> 0',
              clo: ['CLO1', 'CLO2', 'CLO3', 'CLO4'],
              questionType: 'End-to-end implementation & defense',
              duration: '30 slots',
              gradingGuide: t('pages.syllabusEditor.defaultAsm2Guide'),
            },
            {
              category: t('pages.syllabusEditor.defaultAsm3Cat'),
              type: 'on-going',
              weight: 10,
              completionCriteria: '> 0',
              clo: ['CLO1', 'CLO2'],
              questionType: 'Multiple choices (Computer marked)',
              duration: t('pages.syllabusEditor.defaultAsm3Duration'),
              gradingGuide: t('pages.syllabusEditor.defaultAsm3Guide'),
            },
            {
              category: t('pages.syllabusEditor.defaultAsm4Cat'),
              type: 'Final exam',
              weight: 55,
              completionCriteria: '>= 4.0 / 10',
              clo: ['CLO1', 'CLO2', 'CLO3', 'CLO4'],
              questionType: 'Practical & Theory final examination',
              duration: t('pages.syllabusEditor.defaultAsm4Duration'),
              gradingGuide: t('pages.syllabusEditor.defaultAsm4Guide'),
            },
          ],
        });
        return;
      }

      setLoading(true);
      try {
        const syl = await mockService.getSyllabusById(id);
        if (syl) {
          setOriginalSyllabus(syl);

          // Normalize assessment CLOs from comma-separated string to array for multi-select
          const normalizedAssessments = (syl.assessments || []).map((asm) => {
            let cloArray: string[] = [];
            if (Array.isArray(asm.clo)) {
              cloArray = asm.clo;
            } else if (typeof asm.clo === 'string') {
              cloArray = asm.clo
                .split(',')
                .map((c) => c.trim().toUpperCase())
                .filter(Boolean);
            }
            return {
              ...asm,
              clo: cloArray,
            };
          });

          form.setFieldsValue({
            code: syl.code,
            name: syl.name,
            courseNameEnglish: syl.courseNameEnglish || '',
            credits: syl.credits || 3,
            degreeLevel: syl.degreeLevel || 'Bachelor',
            scoringScale: syl.scoringScale || 10,
            minAvgMarkToPass: syl.minAvgMarkToPass || 4.0,
            preRequisite: syl.preRequisite || '',
            timeAllocation: syl.timeAllocation || '',
            learningTeachingMethod: syl.learningTeachingMethod || '',
            description: syl.description || '',
            learningObjectives: syl.learningObjectives || [],
            assessments: normalizedAssessments,
          });
        } else {
          message.error(t('pages.syllabusEditor.notFoundErr'));
          navigate(ROUTE_PATHS.TEACHER.SYLLABUS);
        }
      } catch {
        message.error(t('pages.syllabusEditor.loadErr'));
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [id, isEditMode, form, navigate]);

  // Submit Handler
  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();

      // Academic Rule 1: Validate learning objectives (CLO)
      if (!values.learningObjectives || values.learningObjectives.length === 0) {
        message.error(t('pages.syllabusEditor.minCloErr'));
        scrollAndFocusError('syllabus-section-clos');
        return;
      }

      const invalidCloIdx = values.learningObjectives.findIndex(
        (clo: { code?: string; description?: string }) => !clo?.code?.trim() || !clo?.description?.trim()
      );
      if (invalidCloIdx !== -1) {
        const invalidClo = values.learningObjectives[invalidCloIdx];
        message.error(t('pages.syllabusEditor.incompleteCloErr'));
        scrollAndFocusError('syllabus-section-clos', [
          'learningObjectives',
          invalidCloIdx,
          !invalidClo?.code?.trim() ? 'code' : 'description',
        ]);
        return;
      }

      // Academic Rule 2: Validate credits
      const creditsNum = Number(values.credits);
      if (isNaN(creditsNum) || creditsNum < 1 || creditsNum > 15) {
        message.error(t('pages.syllabusEditor.invalidCreditsErr'));
        scrollAndFocusError('syllabus-section-general', ['credits']);
        return;
      }

      // Academic Rule 3: Validate assessments
      if (!values.assessments || values.assessments.length === 0) {
        message.error(t('pages.syllabusEditor.minAsmErr'));
        scrollAndFocusError('syllabus-section-assessments');
        return;
      }

      for (let i = 0; i < values.assessments.length; i++) {
        const asm = values.assessments[i];
        if (!asm?.category || !asm.category.trim()) {
          message.error(t('pages.syllabusEditor.missingCategoryErr', { index: i + 1 }));
          scrollAndFocusError('syllabus-section-assessments', ['assessments', i, 'category']);
          return;
        }
        const weightVal = Number(asm.weight);
        if (isNaN(weightVal) || weightVal <= 0) {
          message.error(t('pages.syllabusEditor.zeroWeightErr', { category: asm.category }));
          scrollAndFocusError('syllabus-section-assessments', ['assessments', i, 'weight']);
          return;
        }
      }

      // Academic Rule 4: Total weight must equal exactly 100%
      if (Math.abs(totalWeight - 100) > 0.01) {
        message.error(t('pages.syllabusEditor.weightSumErr', { total: totalWeight }));
        scrollAndFocusError('syllabus-section-assessments', ['assessments', 0, 'weight']);
        return;
      }

      // Academic Rule 5: Passing criteria validation
      if (values.minAvgMarkToPass !== undefined && values.minAvgMarkToPass !== null) {
        const passMark = Number(values.minAvgMarkToPass);
        if (passMark < 0 || passMark > 10) {
          message.error(t('pages.syllabusEditor.invalidPassMarkErr'));
          scrollAndFocusError('syllabus-section-teaching', ['minAvgMarkToPass']);
          return;
        }
      }

      setSaving(true);

      // Normalize assessments clo array back to comma-separated string for persistence compatibility
      const processedAssessments = (values.assessments || []).map((asm: any, idx: number) => {
        const cloStr = Array.isArray(asm.clo)
          ? asm.clo.join(', ')
          : typeof asm.clo === 'string'
          ? asm.clo
          : '';

        return {
          no: asm.no || idx + 1,
          category: asm.category.trim(),
          type: asm.type || 'on-going',
          weight: Number(asm.weight) || 0,
          completionCriteria: asm.completionCriteria || '> 0',
          clo: cloStr,
          questionType: asm.questionType || '',
          duration: asm.duration || '',
          gradingGuide: asm.gradingGuide || '',
        };
      });

      const payload = {
        ...values,
        credits: creditsNum,
        assessments: processedAssessments,
      };

      if (isEditMode && id) {
        await mockService.updateSyllabus(id, payload);
        notifySuccess(t('pages.syllabusEditor.updateSuccess'));
        navigate(ROUTE_PATHS.TEACHER.SYLLABUS_DETAIL.replace(':id', id));
      } else {
        const created = await mockService.createSyllabus(payload);
        try {
          sessionStorage.removeItem(CREATE_DRAFT_KEY);
        } catch {
          // ignore
        }
        notifySuccess(t('pages.syllabusEditor.createSuccess'));
        navigate(ROUTE_PATHS.TEACHER.SYLLABUS_DETAIL.replace(':id', created.id));
      }
    } catch (err: any) {
      if (err && typeof err === 'object' && 'errorFields' in err && Array.isArray(err.errorFields) && err.errorFields.length > 0) {
        handleValidationErrorFields(err.errorFields);
      } else {
        notifyError(err, t('pages.syllabusEditor.saveErr'));
      }
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="text-center py-5">
        <Spin size="large" tip={t('pages.syllabusEditor.loadingTip')} />
      </div>
    );
  }

  return (
    <div className="velica-page-container">
      {/* 1. Compact Navigation & Action Bar */}
      <div className="velica-back-nav-bar d-flex items-center justify-between mb-3">
        <Button
          type="text"
          icon={<ArrowLeft size={14} />}
          onClick={() => {
            if (!isEditMode) {
              try {
                sessionStorage.removeItem(CREATE_DRAFT_KEY);
              } catch {
                // ignore
              }
            }
            navigate(
              isEditMode && id
                ? ROUTE_PATHS.TEACHER.SYLLABUS_DETAIL.replace(':id', id)
                : ROUTE_PATHS.TEACHER.SYLLABUS
            );
          }}
          className="velica-back-btn"
        >
          {t('common.back')}
        </Button>

        <Button
          type="primary"
          icon={<Save size={15} />}
          loading={saving}
          onClick={handleSubmit}
          className="velica-btn-primary"
        >
          {isEditMode ? t('pages.syllabusEditor.saveEditBtn') : t('pages.syllabusEditor.saveCreateBtn')}
        </Button>
      </div>

      <h1 className="fs-22 font-bold text-primary-color mb-4">
        {isEditMode
          ? t('pages.syllabusEditor.editTitle', { name: originalSyllabus?.name || id })
          : t('pages.syllabusEditor.createTitle')}
      </h1>

      <Form
        form={form}
        layout="vertical"
        onFinish={handleSubmit}
        onFinishFailed={({ errorFields }) => {
          if (errorFields && errorFields.length > 0) {
            handleValidationErrorFields(errorFields);
          }
        }}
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
        <Row gutter={[20, 20]}>
          {/* Main Content (Left 16 cols) */}
          <Col xs={24} lg={16}>
            {/* Card 1 */}
            <Card
              id="syllabus-section-general"
              title={
                <span className="font-bold text-sm">{t('pages.syllabusEditor.card1Title')}</span>
              }
              className={`velica-card mb-4 ${errorSection === 'syllabus-section-general' ? 'velica-section-error-pulse' : ''}`}
            >
              <Row gutter={16}>
                <Col xs={24} sm={8}>
                  <Form.Item
                    name="code"
                    label={t('pages.syllabusEditor.codeLabel')}
                    rules={[{ required: true, message: t('pages.syllabusEditor.codeReq') }]}
                  >
                    <Input placeholder={t('pages.syllabusEditor.codePlaceholder')} className="font-mono font-bold" />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={16}>
                  <Form.Item
                    name="name"
                    label={t('pages.syllabusEditor.nameViLabel')}
                    rules={[{ required: true, message: t('pages.syllabusEditor.nameViReq') }]}
                  >
                    <Input placeholder={t('pages.syllabusEditor.nameViPlaceholder')} />
                  </Form.Item>
                </Col>
              </Row>

              <Row gutter={16}>
                <Col xs={24} sm={12}>
                  <Form.Item
                    name="courseNameEnglish"
                    label={t('pages.syllabusEditor.nameEnLabel')}
                  >
                    <Input placeholder={t('pages.syllabusEditor.nameEnPlaceholder')} />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={6}>
                  <Form.Item
                    name="credits"
                    label={t('pages.syllabusEditor.creditsLabel')}
                    rules={[
                      { required: true, message: t('pages.syllabusEditor.creditsReq') },
                      { type: 'number', min: 1, max: 15, message: t('pages.syllabusEditor.creditsRange') },
                    ]}
                  >
                    <InputNumber min={1} max={15} className="w-100" placeholder={t('pages.syllabusEditor.creditsPlaceholder')} />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={6}>
                  <Form.Item name="scoringScale" label={t('syllabus.scoringScaleLabel')}>
                    <Select
                      options={SCORING_SCALE_CATALOG.map((item) => ({
                        value: item.value,
                        label: t(item.labelKey),
                      }))}
                    />
                  </Form.Item>
                </Col>
              </Row>

              <Form.Item
                name="description"
                label={t('pages.syllabusEditor.descLabel')}
                rules={[{ required: true, message: t('pages.syllabusEditor.descReq') }]}
              >
                <Input.TextArea
                  rows={4}
                  placeholder={t('pages.syllabusEditor.descPlaceholder')}
                />
              </Form.Item>

              <Row gutter={16}>
                <Col xs={24} sm={12}>
                  <Form.Item name="preRequisite" label={t('pages.syllabusEditor.prerequisiteLabel')}>
                    <Input placeholder={t('pages.syllabusEditor.prerequisitePlaceholder')} />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={12}>
                  <Form.Item name="timeAllocation" label={t('pages.syllabusEditor.timeAllocationLabel')}>
                    <Input placeholder={t('pages.syllabusEditor.timeAllocationPlaceholder')} />
                  </Form.Item>
                </Col>
              </Row>
            </Card>

            {/* Card 2: CLOs */}
            <Card
              id="syllabus-section-clos"
              title={
                <div className="d-flex items-center justify-between">
                  <span className="font-bold text-sm">
                    {t('pages.syllabusEditor.card2Title')}
                  </span>
                  <Tag color="blue" className="font-semibold text-xs m-0">
                    {t('pages.syllabusEditor.cloDefinedTag', { count: availableCLOs.length })}
                  </Tag>
                </div>
              }
              className={`velica-card mb-4 ${errorSection === 'syllabus-section-clos' ? 'velica-section-error-pulse' : ''}`}
            >
              <Form.List name="learningObjectives">
                {(fields, { add, remove }) => (
                  <div>
                    {fields.map(({ key, name, ...restField }, idx) => (
                      <div
                        key={key}
                        className="p-3 bg-light border rounded mb-2 d-flex items-start gap-2"
                      >
                        <div className="font-bold text-secondary-color pt-1 min-w-30">
                          #{idx + 1}
                        </div>
                        <Form.Item
                          {...restField}
                          name={[name, 'code']}
                          rules={[{ required: true, message: t('pages.syllabusEditor.cloCodeReq') }]}
                          className="w-120 mb-0"
                        >
                          <Input
                            placeholder={`CLO${idx + 1}`}
                            className="font-mono font-bold text-brand-color"
                          />
                        </Form.Item>

                        <Form.Item
                          {...restField}
                          name={[name, 'description']}
                          rules={[{ required: true, message: t('pages.syllabusEditor.cloDescReq') }]}
                          className="flex-1 mb-0"
                        >
                          <Input.TextArea
                            rows={1}
                            autoSize={{ minRows: 1, maxRows: 3 }}
                            placeholder={t('pages.syllabusEditor.cloDescPlaceholder')}
                          />
                        </Form.Item>

                        <Popconfirm
                          title={t('pages.syllabusEditor.deleteCloConfirm')}
                          onConfirm={() => remove(name)}
                          okText={t('common.delete')}
                          cancelText={t('common.cancel')}
                          okButtonProps={{ danger: true }}
                        >
                          <Button
                            type="text"
                            danger
                            icon={<Trash2 size={16} />}
                            className="pt-1"
                          />
                        </Popconfirm>
                      </div>
                    ))}

                    <Button
                      type="dashed"
                      block
                      icon={<Plus size={15} />}
                      onClick={() =>
                        add({
                          code: `CLO${fields.length + 1}`,
                          description: '',
                        })
                      }
                      className="mt-2"
                    >
                      {t('pages.syllabusEditor.addCloBtn')}
                    </Button>
                  </div>
                )}
              </Form.List>
            </Card>

            {/* Card 3: Assessment Scheme */}
            <Card
              id="syllabus-section-assessments"
              title={
                <div className="d-flex items-center justify-between flex-wrap gap-2">
                  <span className="font-bold text-sm">
                    {t('pages.syllabusEditor.card3Title')}
                  </span>

                  <div className="d-flex items-center gap-2">
                    <span className="text-xs text-secondary-color font-semibold">
                      {t('pages.syllabusEditor.totalWeightLabel')}
                    </span>
                    <Tag
                      color={
                        totalWeight === 100
                          ? 'success'
                          : totalWeight > 100
                          ? 'error'
                          : 'warning'
                      }
                      className="fs-13 font-bold px-2.5 py-0.5 m-0"
                    >
                      {totalWeight}% / 100% ·{' '}
                      {totalWeight === 100
                        ? t('pages.syllabusEditor.weightValidTag')
                        : t('pages.syllabusEditor.weightCheckInvalid')}
                    </Tag>
                  </div>
                </div>
              }
              className={`velica-card mb-4 ${errorSection === 'syllabus-section-assessments' ? 'velica-section-error-pulse' : ''}`}
            >
              <Form.List name="assessments">
                {(fields, { add, remove }) => (
                  <div>
                    {fields.map(({ key, name, ...restField }, idx) => {
                      const currentItem = watchedAssessments?.[name] || {};

                      return (
                        <div
                          key={key}
                          className="p-3 bg-light border rounded-2 mb-3 shadow-2xs"
                        >
                          <div className="d-flex justify-between items-center mb-2.5 pb-2 border-bottom flex-wrap gap-2">
                            <div className="d-flex items-center gap-2 flex-wrap">
                              <span className="badge bg-primary text-white font-bold">
                                #{idx + 1}
                              </span>
                              <span className="font-bold text-sm text-primary-color">
                                {currentItem.category ||
                                  t('pages.syllabusEditor.componentFallback', {
                                    index: idx + 1,
                                  })}
                              </span>
                              <Tag
                                color={
                                  currentItem.type === 'Final exam'
                                    ? 'volcano'
                                    : 'blue'
                                }
                                className="text-xs m-0"
                              >
                                {currentItem.type === 'Final exam'
                                  ? t('pages.syllabusEditor.tagFinalExam')
                                  : t('pages.syllabusEditor.tagOngoing')}
                              </Tag>
                              <Tag className="text-xs font-bold m-0 bg-white">
                                {Number(currentItem.weight) || 0}%
                              </Tag>
                            </div>

                            <Popconfirm
                              title={t('pages.syllabusEditor.deleteAsmConfirm')}
                              onConfirm={() => remove(name)}
                              okText={t('common.delete')}
                              cancelText={t('common.cancel')}
                              okButtonProps={{ danger: true }}
                            >
                              <Button
                                type="text"
                                danger
                                size="small"
                                icon={<Trash2 size={14} />}
                              >
                                {t('common.delete')}
                              </Button>
                            </Popconfirm>
                          </div>

                          {/* Group 1: Required fields */}
                          <Row gutter={[12, 8]}>
                            <Col xs={24} sm={10}>
                              <Form.Item
                                {...restField}
                                name={[name, 'category']}
                                label={
                                  <span className="text-xs font-semibold">
                                    {t('pages.syllabusEditor.categoryNameLabel')}
                                  </span>
                                }
                                rules={[
                                  {
                                    required: true,
                                    message: t('pages.syllabusEditor.categoryNameReq'),
                                  },
                                ]}
                                className="mb-2"
                              >
                                <Input
                                  placeholder={t(
                                    'pages.syllabusEditor.categoryPlaceholder'
                                  )}
                                />
                              </Form.Item>
                            </Col>

                            <Col xs={14} sm={8}>
                              <Form.Item
                                {...restField}
                                name={[name, 'type']}
                                label={
                                  <span className="text-xs font-semibold">
                                    {t('syllabus.categoryLabel')}
                                  </span>
                                }
                                rules={[{ required: true }]}
                                className="mb-2"
                              >
                                <Select
                                  options={SYLLABUS_ASSESSMENT_CATEGORY_CATALOG.map(
                                    (item) => ({
                                      value: item.value,
                                      label: t(item.labelKey),
                                    })
                                  )}
                                />
                              </Form.Item>
                            </Col>

                            <Col xs={10} sm={6}>
                              <Form.Item
                                {...restField}
                                name={[name, 'weight']}
                                label={
                                  <span className="text-xs font-semibold">
                                    {t('pages.syllabusEditor.weightLabel')}
                                  </span>
                                }
                                rules={[
                                  {
                                    required: true,
                                    message: t('pages.syllabusEditor.weightReq'),
                                  },
                                ]}
                                className="mb-2"
                              >
                                <InputNumber
                                  min={1}
                                  max={100}
                                  addonAfter="%"
                                  className="w-100 font-bold"
                                />
                              </Form.Item>
                            </Col>
                          </Row>

                          <Form.Item
                            {...restField}
                            name={[name, 'clo']}
                            label={
                              <span className="text-xs font-semibold">
                                {t('pages.syllabusEditor.quickCloHeading')}
                              </span>
                            }
                            rules={[
                              {
                                required: true,
                                message: t('pages.syllabusEditor.cloRequired'),
                              },
                            ]}
                            className="mb-2.5"
                          >
                            <CloChipPicker
                              clos={availableCLOs}
                              selectAllLabel={t('pages.syllabusEditor.selectAllClos')}
                              clearLabel={t('pages.syllabusEditor.clearClos')}
                              noDescLabel={t('pages.syllabusEditor.noDescTooltip')}
                              emptyCloLabel={t('pages.syllabusEditor.noClosYet')}
                            />
                          </Form.Item>

                          {/* Group 2: Optional metadata */}
                          <div
                            style={{
                              borderTop: '1px dashed #cbd5e1',
                              paddingTop: 10,
                              marginTop: 4,
                            }}
                          >
                            <div className="text-2xs font-semibold text-muted-color mb-2">
                              {t('pages.syllabusEditor.optionalSectionLabel')}
                            </div>
                            <Row gutter={[12, 8]}>
                              <Col xs={24} sm={15}>
                                <Form.Item
                                  {...restField}
                                  name={[name, 'questionType']}
                                  label={
                                    <span className="text-xs font-semibold">
                                      {t('syllabus.assessmentFormatLabel')}
                                    </span>
                                  }
                                  className="mb-1"
                                >
                                  <Select
                                    placeholder={t(
                                      'syllabus.assessmentFormatPlaceholder'
                                    )}
                                    showSearch
                                    allowClear
                                    options={SYLLABUS_ASSESSMENT_FORMAT_CATALOG.map(
                                      (item) => ({
                                        value: item.value,
                                        label: t(item.labelKey),
                                      })
                                    )}
                                    onChange={(val) => {
                                      if (
                                        val === 'Nộp file bài tập / Đồ án' &&
                                        rubrics.length > 0
                                      ) {
                                        const currentGuide = form.getFieldValue([
                                          'assessments',
                                          name,
                                          'gradingGuide',
                                        ]);
                                        if (
                                          !currentGuide ||
                                          currentGuide.includes('tự động')
                                        ) {
                                          form.setFieldValue(
                                            ['assessments', name, 'gradingGuide'],
                                            `Theo Rubric: ${rubrics[0].title}`
                                          );
                                        }
                                      } else if (
                                        val === 'Làm Quiz trắc nghiệm trực tuyến'
                                      ) {
                                        form.setFieldValue(
                                          ['assessments', name, 'gradingGuide'],
                                          t('categories.syllabusGradingGuides.AUTO')
                                        );
                                      }
                                    }}
                                  />
                                </Form.Item>
                              </Col>

                              <Col xs={24} sm={9}>
                                <Form.Item
                                  {...restField}
                                  name={[name, 'duration']}
                                  label={
                                    <span className="text-xs font-semibold">
                                      {t('pages.syllabusEditor.durationLabel')}
                                    </span>
                                  }
                                  className="mb-1"
                                >
                                  <Input
                                    placeholder={t(
                                      'pages.syllabusEditor.durationPlaceholder'
                                    )}
                                  />
                                </Form.Item>
                              </Col>

                              <Col xs={24} sm={15}>
                                <Form.Item
                                  {...restField}
                                  name={[name, 'gradingGuide']}
                                  label={
                                    <span className="d-inline-flex items-center gap-1.5 text-xs font-semibold">
                                      <span>{t('syllabus.gradingGuideLabel')}</span>
                                      {rubrics.length > 0 && (
                                        <Tag
                                          color="blue"
                                          className="m-0 text-2xs px-1.5"
                                          style={{ lineHeight: '16px' }}
                                        >
                                          Rubric
                                        </Tag>
                                      )}
                                    </span>
                                  }
                                  className="mb-0"
                                >
                                  <Select
                                    placeholder={t(
                                      'syllabus.gradingGuidePlaceholder'
                                    )}
                                    showSearch
                                    allowClear
                                    options={[
                                      {
                                        label: t('syllabus.rubricGroupLabel'),
                                        options: rubrics.map((r) => ({
                                          value: `Theo Rubric: ${r.title}`,
                                          label: `${r.title} (${t(
                                            'syllabus.criteriaCountUnit',
                                            { count: r.criteria?.length || 0 }
                                          )})`,
                                        })),
                                      },
                                      {
                                        label: t('syllabus.systemGuideGroupLabel'),
                                        options: SYLLABUS_GRADING_GUIDE_CATALOG.map(
                                          (item) => ({
                                            value: item.value,
                                            label: t(item.labelKey),
                                          })
                                        ),
                                      },
                                    ]}
                                  />
                                </Form.Item>
                              </Col>

                              <Col xs={24} sm={9}>
                                <Form.Item
                                  {...restField}
                                  name={[name, 'completionCriteria']}
                                  label={
                                    <span className="text-xs font-semibold">
                                      {t('pages.syllabusEditor.completionLabel')}
                                    </span>
                                  }
                                  className="mb-0"
                                >
                                  <Input
                                    placeholder={t(
                                      'pages.syllabusEditor.minScorePlaceholder'
                                    )}
                                  />
                                </Form.Item>
                              </Col>
                            </Row>
                          </div>
                        </div>
                      );
                    })}

                    <Button
                      type="dashed"
                      block
                      icon={<Plus size={15} />}
                      onClick={() =>
                        add({
                          category: t('pages.syllabusEditor.newQuizCategory'),
                          type: 'on-going',
                          weight: 10,
                          completionCriteria: '> 0',
                          clo: availableCLOs.length > 0 ? [availableCLOs[0].code] : ['CLO1'],
                          questionType: t('pages.syllabusEditor.defaultQuestionType'),
                          duration: t('pages.syllabusEditor.defaultDuration'),
                        })
                      }
                      className="mt-2"
                    >
                      {t('pages.syllabusEditor.addComponentBtn')}
                    </Button>
                  </div>
                )}
              </Form.List>
            </Card>
          </Col>

          {/* Sidebar Settings (Right 8 cols) */}
          <Col xs={24} lg={8}>
            <div className="velica-sticky-panel">
              {/* Teaching Method & Requirements */}
              <Card
                id="syllabus-section-teaching"
                title={<span className="font-bold text-sm">{t('pages.syllabusEditor.teachingCardTitle')}</span>}
                className={`velica-card mb-3 ${errorSection === 'syllabus-section-teaching' ? 'velica-section-error-pulse' : ''}`}
              >
                <Form.Item
                  name="learningTeachingMethod"
                  label={<span className="text-xs">{t('pages.syllabusEditor.teachingMethodLabel')}</span>}
                >
                  <Input.TextArea
                    rows={3}
                    placeholder={t('pages.syllabusEditor.teachingMethodPlaceholder')}
                  />
                </Form.Item>

                <Form.Item
                  name="minAvgMarkToPass"
                  label={<span className="text-xs">{t('pages.syllabusEditor.minPassMarkLabel')}</span>}
                  className="mb-0"
                >
                  <InputNumber min={0} max={10} step={0.5} className="w-100" />
                </Form.Item>
              </Card>

              {/* Quick CLO Summary List in Sidebar */}
              <Card
                title={
                  <div className="d-flex items-center justify-between">
                    <span className="font-bold text-sm">{t('pages.syllabusEditor.cloSummaryTitle')}</span>
                    <Tag color="blue" className="m-0">{availableCLOs.length}</Tag>
                  </div>
                }
                className="velica-card mb-0"
              >
                {availableCLOs.length === 0 ? (
                  <Text type="secondary" className="text-xs">
                    {t('pages.syllabusEditor.noClosYet')}
                  </Text>
                ) : (
                  <div className="d-flex flex-column gap-2">
                    {availableCLOs.map((c, idx) => (
                      <div
                        key={idx}
                        className="p-2 bg-light rounded border border-light text-xs"
                      >
                        <div className="font-bold text-brand-color">{c.code}</div>
                        <div className="text-secondary-color line-clamp-2">
                          {c.description || t('pages.syllabusEditor.noCloDetail')}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>
          </Col>
        </Row>
      </Form>
    </div>
  );
};
