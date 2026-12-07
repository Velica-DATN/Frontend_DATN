import React, { useEffect, useRef, useState } from 'react';
import {
  Button,
  Checkbox,
  Col,
  Drawer,
  Form,
  Image,
  Input,
  Row,
  Select,
  Tag,
  message,
} from 'antd';
import {
  Plus,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { mockService } from '../../../api/mocks/mockService';
import { Lesson, Question } from '../../../interfaces/velica.interfaces';
import {
  QUESTION_DIFFICULTY,
  QUESTION_TYPE,
  QuestionType,
} from '../../../constants/assessmentConstants';
import {
  QUESTION_DIFFICULTY_CATALOG,
  QUESTION_TYPE_CATALOG,
} from '../../../constants/catalogConstants';
import { MathRenderer } from '../../../components/velica/MathRenderer/MathRenderer';
import { MathFormulaToolbar } from '../../../components/velica/MathRenderer/MathFormulaToolbar';
import { notifyError, notifySuccess } from '../../../utils/notify';

const CREATE_DRAFT_KEY = 'velica_question_create_draft';

export interface QuestionFormDrawerProps {
  open: boolean;
  editingQuestion: Question | null;
  lessons: Lesson[];
  cloCatalog: Array<{ code: string; label: string }>;
  onClose: () => void;
  onSaved: () => void;
}

export const QuestionFormDrawer: React.FC<QuestionFormDrawerProps> = ({
  open,
  editingQuestion,
  lessons,
  cloCatalog,
  onClose,
  onSaved,
}) => {
  const { t } = useTranslation();
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const initializedKeyRef = useRef<string | null>(null);

  const qType = Form.useWatch('type', form);
  const watchedContent = Form.useWatch('content', form);
  const watchedImageUrl = Form.useWatch('imageUrl', form);

  useEffect(() => {
    if (!open) {
      initializedKeyRef.current = null;
      return;
    }

    const sessionKey = editingQuestion ? `edit:${editingQuestion.id}` : 'create';
    if (initializedKeyRef.current === sessionKey) {
      return;
    }
    initializedKeyRef.current = sessionKey;

    if (editingQuestion) {
      form.setFieldsValue({
        content: editingQuestion.content,
        type: editingQuestion.type,
        difficulty: editingQuestion.difficulty,
        cloId: editingQuestion.cloId,
        imageUrl: editingQuestion.imageUrl || '',
        lessonId: editingQuestion.lessonId,
        explanation: editingQuestion.explanation,
        options: editingQuestion.options || [],
      });
      return;
    }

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

    form.resetFields();
    form.setFieldsValue({
      type: QUESTION_TYPE.MCQ,
      difficulty: QUESTION_DIFFICULTY.MEDIUM,
      imageUrl: '',
      content: '',
      options: [
        { id: 'opt-1', text: '', isCorrect: true },
        { id: 'opt-2', text: '', isCorrect: false },
        { id: 'opt-3', text: '', isCorrect: false },
        { id: 'opt-4', text: '', isCorrect: false },
      ],
    });
  }, [open, editingQuestion, form]);

  const handleCancel = () => {
    if (!editingQuestion) {
      try {
        sessionStorage.removeItem(CREATE_DRAFT_KEY);
      } catch {
        // ignore
      }
    }
    onClose();
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      message.error(t('pages.questionBank.imgTypeErr'));
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      message.error(t('pages.questionBank.imgSizeErr'));
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      if (dataUrl) {
        form.setFieldValue('imageUrl', dataUrl);
        message.success(t('pages.questionBank.imgUploadSuccess'));
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleTypeChange = (newType: QuestionType) => {
    if (newType === QUESTION_TYPE.TRUE_FALSE) {
      form.setFieldsValue({
        options: [
          { id: 'opt-tf-1', text: t('pages.questionBank.tfTrueDefault'), isCorrect: true },
          { id: 'opt-tf-2', text: t('pages.questionBank.tfFalseDefault'), isCorrect: false },
        ],
      });
    } else if (newType === QUESTION_TYPE.MCQ || newType === QUESTION_TYPE.MULTI_CHOICE) {
      const currentOptions = form.getFieldValue('options') || [];
      if (currentOptions.length < 2) {
        form.setFieldsValue({
          options: [
            { id: `opt-${Date.now()}-1`, text: '', isCorrect: true },
            { id: `opt-${Date.now()}-2`, text: '', isCorrect: false },
            { id: `opt-${Date.now()}-3`, text: '', isCorrect: false },
            { id: `opt-${Date.now()}-4`, text: '', isCorrect: false },
          ],
        });
      } else if (newType === QUESTION_TYPE.MCQ) {
        let hasTrue = false;
        const normalized = currentOptions.map((opt: { isCorrect?: boolean }) => {
          if (opt.isCorrect && !hasTrue) {
            hasTrue = true;
            return { ...opt, isCorrect: true };
          }
          return { ...opt, isCorrect: false };
        });
        if (!hasTrue && normalized.length > 0) {
          normalized[0].isCorrect = true;
        }
        form.setFieldsValue({ options: normalized });
      }
    }
  };

  const handleInsertMathSnippet = (latex: string) => {
    const current = form.getFieldValue('content') || '';
    form.setFieldValue('content', current ? `${current} ${latex}` : latex);
    message.success(t('pages.questionBank.mathInsertSuccess', { latex }));
  };

  const handleFormSubmit = async () => {
    try {
      const values = await form.validateFields();

      if (!values.content || !values.content.trim()) {
        message.warning(t('pages.questionBank.contentReqWarn'));
        return;
      }

      const selectedLesson = lessons.find((l) => l.id === values.lessonId);

      if (values.type === QUESTION_TYPE.MCQ) {
        const opts = values.options || [];
        if (opts.length < 2) {
          message.warning(t('pages.questionBank.mcqMinOptsWarn'));
          return;
        }
        const emptyIdx = opts.findIndex((o: { text?: string }) => !o.text || !o.text.trim());
        if (emptyIdx !== -1) {
          message.warning(
            t('pages.questionBank.optionEmptyWarn', {
              letter: String.fromCharCode(65 + emptyIdx),
            })
          );
          return;
        }
        const correctCount = opts.filter((o: { isCorrect?: boolean }) => o.isCorrect).length;
        if (correctCount !== 1) {
          message.warning(t('pages.questionBank.mcqCorrectCountWarn'));
          return;
        }
      } else if (values.type === QUESTION_TYPE.MULTI_CHOICE) {
        const opts = values.options || [];
        if (opts.length < 2) {
          message.warning(t('pages.questionBank.multiMinOptsWarn'));
          return;
        }
        const emptyIdx = opts.findIndex((o: { text?: string }) => !o.text || !o.text.trim());
        if (emptyIdx !== -1) {
          message.warning(
            t('pages.questionBank.optionEmptyWarn', {
              letter: String.fromCharCode(65 + emptyIdx),
            })
          );
          return;
        }
        const correctCount = opts.filter((o: { isCorrect?: boolean }) => o.isCorrect).length;
        if (correctCount < 1) {
          message.warning(t('pages.questionBank.multiCorrectCountWarn'));
          return;
        }
      } else if (values.type === QUESTION_TYPE.TRUE_FALSE) {
        const opts = values.options || [];
        const emptyIdx = opts.findIndex((o: { text?: string }) => !o.text || !o.text.trim());
        if (emptyIdx !== -1) {
          message.warning(t('pages.questionBank.tfEmptyWarn'));
          return;
        }
        const correctCount = opts.filter((o: { isCorrect?: boolean }) => o.isCorrect).length;
        if (correctCount !== 1) {
          message.warning(t('pages.questionBank.tfCorrectCountWarn'));
          return;
        }
      }

      setSaving(true);
      if (editingQuestion) {
        await mockService.updateQuestion(editingQuestion.id, {
          ...values,
          content: values.content.trim(),
          lessonTitle: selectedLesson?.title,
        });
        notifySuccess(t('pages.questionBank.updateSuccess'));
      } else {
        await mockService.createQuestion({
          ...values,
          content: values.content.trim(),
          lessonTitle: selectedLesson?.title,
        });
        try {
          sessionStorage.removeItem(CREATE_DRAFT_KEY);
        } catch {
          // ignore
        }
        notifySuccess(t('pages.questionBank.createSuccess'));
      }
      onClose();
      onSaved();
    } catch (err: any) {
      if (
        err &&
        typeof err === 'object' &&
        'errorFields' in err &&
        Array.isArray(err.errorFields) &&
        err.errorFields.length > 0
      ) {
        const firstErr = err.errorFields[0];
        message.error(firstErr?.errors?.[0] || t('pages.questionBank.saveErr'));
        try {
          form.scrollToField(firstErr.name, {
            behavior: 'smooth',
            block: 'center',
            focus: true,
          });
        } catch {
          // ignore
        }
        return;
      }
      notifyError(err, t('pages.questionBank.saveErr'));
    } finally {
      setSaving(false);
    }
  };

  const hasOptionsSection =
    qType === QUESTION_TYPE.MCQ ||
    qType === QUESTION_TYPE.MULTI_CHOICE ||
    qType === QUESTION_TYPE.TRUE_FALSE;
  const isMultiChoice = qType === QUESTION_TYPE.MULTI_CHOICE;
  const isTrueFalse = qType === QUESTION_TYPE.TRUE_FALSE;
  const showMathPreview = Boolean(watchedContent && watchedContent.includes('$'));

  return (
    <Drawer
      title={
        editingQuestion
          ? t('questionBank.editQuestionModalTitle')
          : t('questionBank.createQuestionModalTitle')
      }
      open={open}
      onClose={handleCancel}
      maskClosable={false}
      width={720}
      footer={
        <div className="d-flex justify-end gap-2">
          <Button onClick={handleCancel} className="velica-btn-action">
            {t('common.cancel')}
          </Button>
          <Button
            type="primary"
            loading={saving}
            onClick={handleFormSubmit}
            className="velica-btn-primary"
          >
            {editingQuestion ? t('common.save') : t('questionBank.addQuestionBtn')}
          </Button>
        </div>
      }
    >
      <Form
        form={form}
        layout="vertical"
        className="velica-drawer-form"
        scrollToFirstError={{ behavior: 'smooth', block: 'center', focus: true }}
        onValuesChange={(_, allValues) => {
          if (!editingQuestion && open) {
            try {
              sessionStorage.setItem(CREATE_DRAFT_KEY, JSON.stringify(allValues));
            } catch {
              // ignore quota errors
            }
          }
        }}
      >
        {/* Block 1: Classification & Curriculum Link */}
        <div className="p-3 bg-light rounded-2 border mb-3">
          <Row gutter={[12, 8]}>
            <Col xs={24} sm={12}>
              <Form.Item
                name="type"
                label={
                  <span className="text-xs font-semibold">
                    {t('questionBank.questionTypeLabel')}
                  </span>
                }
                rules={[{ required: true }]}
                className="mb-2"
              >
                <Select
                  onChange={handleTypeChange}
                  options={QUESTION_TYPE_CATALOG.filter(
                    (qt) => qt.value !== QUESTION_TYPE.FILL_BLANK
                  ).map((qt) => ({
                    value: qt.value,
                    label: t(qt.labelKey),
                  }))}
                />
              </Form.Item>
            </Col>

            <Col xs={24} sm={12}>
              <Form.Item
                name="difficulty"
                label={
                  <span className="text-xs font-semibold">
                    {t('questionBank.difficultyLabel')}
                  </span>
                }
                rules={[{ required: true }]}
                className="mb-2"
              >
                <Select
                  options={QUESTION_DIFFICULTY_CATALOG.map((diff) => ({
                    value: diff.value,
                    label: t(diff.labelKey),
                  }))}
                />
              </Form.Item>
            </Col>

            <Col xs={24} sm={12}>
              <Form.Item
                name="lessonId"
                label={
                  <span className="text-xs font-semibold">
                    {t('questionBank.lessonLabel')}
                  </span>
                }
                className="mb-0"
              >
                <Select
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  placeholder={t('questionBank.lessonPlaceholder')}
                  options={lessons.map((l) => ({ value: l.id, label: l.title }))}
                />
              </Form.Item>
            </Col>

            <Col xs={24} sm={12}>
              <Form.Item
                name="cloId"
                label={
                  <span className="text-xs font-semibold">
                    {t('questionBank.cloFieldLabel')}
                  </span>
                }
                className="mb-0"
              >
                <Select
                  allowClear
                  placeholder={t('pages.questionBank.cloSelectPlaceholder')}
                  options={cloCatalog.map((c) => ({ value: c.code, label: c.label }))}
                />
              </Form.Item>
            </Col>
          </Row>
        </div>

        {/* Block 2: Question Content */}
        <div className="mb-3">
          <Form.Item
            name="content"
            label={
              <span className="text-xs font-semibold">
                {t('pages.questionBank.contentLabel')}
              </span>
            }
            rules={[{ required: true, message: t('pages.questionBank.contentReq') }]}
            className="mb-2"
          >
            <Input.TextArea
              rows={3}
              placeholder={t('pages.questionBank.contentPlaceholder')}
            />
          </Form.Item>

          <MathFormulaToolbar onInsert={handleInsertMathSnippet} />

          {showMathPreview && (
            <div className="p-2.5 bg-light border rounded-2 mt-2">
              <div className="mb-1">
                <span className="font-semibold text-xs text-primary-color">
                  {t('pages.questionBank.livePreviewLabel')}
                </span>
              </div>
              <div
                className="bg-white p-2 rounded-2 border text-sm text-primary-color"
                style={{ maxHeight: 140, overflowY: 'auto' }}
              >
                <MathRenderer content={watchedContent} />
              </div>
            </div>
          )}
        </div>

        {/* Block 3: Unified Answer Options / Essay Mode */}
        {hasOptionsSection && (
          <div className="p-3 bg-light rounded-2 border mb-3">
            <div className="d-flex items-center justify-between flex-wrap gap-2 mb-2.5">
              <span className="text-xs font-bold text-primary-color">
                {isTrueFalse
                  ? t('pages.questionBank.tfHeading')
                  : t('pages.questionBank.mcqHeading')}
              </span>
              <Tag color={isMultiChoice ? 'purple' : 'blue'} className="text-2xs m-0 font-semibold">
                {isMultiChoice
                  ? t('pages.questionBank.multiChoiceHint')
                  : t('pages.questionBank.singleChoiceHint')}
              </Tag>
            </div>

            <Form.List name="options">
              {(fields, { add, remove }) => (
                <div className="d-flex flex-col gap-2">
                  {fields.map(({ key, name, ...restField }, idx) => {
                    const isChecked =
                      form.getFieldValue(['options', name, 'isCorrect']) === true;
                    const letter = String.fromCharCode(65 + idx);

                    return (
                      <div
                        key={key}
                        className="rounded-2 d-flex items-center gap-2 p-2"
                        style={{
                          backgroundColor: isChecked ? '#F0FDF4' : '#FFFFFF',
                          border: `1px solid ${isChecked ? '#86EFAC' : '#E2E8F0'}`,
                        }}
                      >
                        <Form.Item
                          {...restField}
                          name={[name, 'isCorrect']}
                          valuePropName="checked"
                          noStyle
                        >
                          {isMultiChoice ? (
                            <Checkbox
                              checked={isChecked}
                              onChange={(e) => {
                                const opts = [...(form.getFieldValue('options') || [])];
                                if (opts[name]) {
                                  opts[name] = {
                                    ...opts[name],
                                    isCorrect: e.target.checked,
                                  };
                                  form.setFieldsValue({ options: opts });
                                }
                              }}
                            />
                          ) : (
                            <input
                              type="radio"
                              name="question_single_correct_radio"
                              checked={isChecked}
                              onChange={() => {
                                const opts = form.getFieldValue('options') || [];
                                const updated = opts.map((opt: unknown, i: number) => ({
                                  ...(opt as object),
                                  isCorrect: i === name,
                                }));
                                form.setFieldsValue({ options: updated });
                              }}
                              className="velica-mcq-radio"
                            />
                          )}
                        </Form.Item>

                        <span
                          className="font-bold text-xs rounded"
                          style={{
                            width: 24,
                            height: 24,
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                            backgroundColor: isChecked ? '#16A34A' : '#F1F5F9',
                            color: isChecked ? '#FFFFFF' : '#475569',
                          }}
                        >
                          {letter}
                        </span>

                        <Form.Item
                          {...restField}
                          name={[name, 'text']}
                          rules={[
                            { required: true, message: t('pages.questionBank.optionReq') },
                          ]}
                          noStyle
                        >
                          <Input
                            style={{ flex: 1 }}
                            placeholder={
                              isTrueFalse
                                ? idx === 0
                                  ? t('pages.questionBank.tfTrueDefault')
                                  : t('pages.questionBank.tfFalseDefault')
                                : t('pages.questionBank.optionPlaceholder', { letter })
                            }
                          />
                        </Form.Item>

                        {!isTrueFalse && fields.length > 2 && (
                          <Button
                            type="text"
                            danger
                            size="small"
                            icon={<Trash2 size={14} />}
                            onClick={() => remove(name)}
                          />
                        )}
                      </div>
                    );
                  })}

                  {!isTrueFalse && (
                    <Button
                      type="dashed"
                      icon={<Plus size={14} />}
                      onClick={() =>
                        add({
                          id: `opt-${Date.now()}`,
                          text: '',
                          isCorrect: false,
                        })
                      }
                      className="mt-1"
                    >
                      {t('pages.questionBank.addOptionBtn', {
                        letter: String.fromCharCode(65 + fields.length),
                      })}
                    </Button>
                  )}
                </div>
              )}
            </Form.List>
          </div>
        )}

        {qType === QUESTION_TYPE.ESSAY && (
          <div className="p-3 bg-light border rounded-2 mb-3 text-xs text-secondary-color">
            <div className="font-semibold text-primary-color mb-0.5">
              {t('pages.questionBank.essayModeTitle')}
            </div>
            <div>{t('pages.questionBank.essayModeDesc')}</div>
          </div>
        )}

        {/* Block 4: Optional Image Attachment & Explanation */}
        <div className="p-3 bg-light rounded-2 border mb-3">
          <div className="d-flex items-center justify-between flex-wrap gap-2 mb-2">
            <span className="text-xs font-semibold text-primary-color">
              {t('pages.questionBank.imageSectionLabel')}
            </span>
            <div className="d-flex items-center gap-2">
              <input
                type="file"
                ref={imageInputRef}
                accept="image/*"
                style={{ display: 'none' }}
                onChange={handleImageUpload}
              />
              <Button
                size="small"
                icon={<UploadCloud size={13} />}
                onClick={() => imageInputRef.current?.click()}
                className="velica-btn-action text-xs"
              >
                {t('pages.questionBank.uploadImgBtn')}
              </Button>
              {watchedImageUrl && (
                <Button
                  size="small"
                  danger
                  type="text"
                  icon={<Trash2 size={13} />}
                  onClick={() => form.setFieldValue('imageUrl', '')}
                  className="p-0 text-xs"
                  style={{ height: 'auto' }}
                >
                  {t('pages.questionBank.removeImgBtn')}
                </Button>
              )}
            </div>
          </div>

          <Form.Item name="imageUrl" noStyle>
            <Input
              placeholder={t('pages.questionBank.imageUrlPlaceholder')}
              allowClear
            />
          </Form.Item>

          {watchedImageUrl && (
            <div className="mt-2">
              <Image
                src={watchedImageUrl}
                alt={t('pages.questionBank.uploadedImgAlt')}
                style={{ maxHeight: 90, maxWidth: 160, objectFit: 'contain' }}
                className="rounded border bg-white p-1"
              />
            </div>
          )}
        </div>

        <Form.Item
          name="explanation"
          label={
            <span className="text-xs font-semibold">
              {t('pages.questionBank.explanationLabel')}
            </span>
          }
          className="mb-0"
        >
          <Input.TextArea
            rows={2}
            placeholder={t('pages.questionBank.explanationPlaceholder')}
          />
        </Form.Item>
      </Form>
    </Drawer>
  );
};
