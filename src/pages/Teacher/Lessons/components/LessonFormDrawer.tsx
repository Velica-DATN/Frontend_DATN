import React, { useEffect, useMemo, useRef } from 'react';
import { Drawer, Form, Input, Select, InputNumber, Button, Tag, message } from 'antd';
import { Paperclip, Plus, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Lesson, Syllabus, LessonAttachment } from '../../../../interfaces/velica.interfaces';

export interface LessonFormValues {
  title: string;
  description: string;
  content?: string;
  orderIndex: number;
  syllabusId: string;
  cloIds: string[];
  attachments?: LessonAttachment[];
}

interface LessonFormDrawerProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (values: LessonFormValues) => Promise<void>;
  editingLesson: Lesson | null;
  syllabi: Syllabus[];
  defaultSyllabusId?: string;
  defaultOrderIndex: number;
}

export const LessonFormDrawer: React.FC<LessonFormDrawerProps> = ({
  open,
  onClose,
  onSubmit,
  editingLesson,
  syllabi,
  defaultSyllabusId,
  defaultOrderIndex,
}) => {
  const { t } = useTranslation();
  const [form] = Form.useForm<LessonFormValues>();
  const watchedSyllabusId = Form.useWatch('syllabusId', form);
  const initializedRef = useRef<string | null>(null);

  // Sync form values ONLY when drawer opens or target entity changes (prevents wiping input on parent refresh)
  useEffect(() => {
    if (!open) {
      initializedRef.current = null;
      return;
    }

    const sessionKey = editingLesson ? `edit:${editingLesson.id}` : 'create';
    if (initializedRef.current === sessionKey) {
      return;
    }
    initializedRef.current = sessionKey;

    if (editingLesson) {
      form.setFieldsValue({
        syllabusId: editingLesson.syllabusId,
        title: editingLesson.title,
        description: editingLesson.description,
        content: editingLesson.content,
        orderIndex: editingLesson.orderIndex,
        cloIds: editingLesson.cloIds && editingLesson.cloIds.length > 0 ? editingLesson.cloIds : [],
        attachments: editingLesson.attachments || [],
      });
    } else {
      form.resetFields();
      const firstSyl = syllabi.find((s) => s.id === (defaultSyllabusId || syllabi[0]?.id));
      const firstClo = firstSyl?.learningObjectives?.[0]?.code;
      form.setFieldsValue({
        orderIndex: defaultOrderIndex,
        syllabusId: defaultSyllabusId || syllabi[0]?.id,
        cloIds: firstClo ? [firstClo] : [],
        attachments: [],
      });
    }
  }, [open, editingLesson, defaultOrderIndex, defaultSyllabusId, syllabi, form]);

  // Compute CLO options dynamically from currently selected syllabus (no hardcoded CLO list)
  const cloOptions = useMemo(() => {
    const currentSyl = syllabi.find(
      (s) => s.id === (watchedSyllabusId || defaultSyllabusId || syllabi[0]?.id)
    );
    return (currentSyl?.learningObjectives || []).map((clo) => ({
      label: `${clo.code}: ${clo.description}`,
      value: clo.code,
    }));
  }, [syllabi, watchedSyllabusId, defaultSyllabusId]);

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      await onSubmit(values);
    } catch (err: any) {
      if (err && typeof err === 'object' && 'errorFields' in err && Array.isArray(err.errorFields) && err.errorFields.length > 0) {
        const firstErr = err.errorFields[0];
        message.error(firstErr?.errors?.[0] || t('common.error'));
        try {
          form.scrollToField(firstErr.name, { behavior: 'smooth', block: 'center', focus: true });
        } catch {
          // ignore
        }
      }
    }
  };

  return (
    <Drawer
      title={editingLesson ? t('pages.lessonForm.editModalTitle') : t('pages.lessonForm.createModalTitle')}
      open={open}
      onClose={onClose}
      maskClosable={false}
      width={560}
      footer={
        <div className="d-flex justify-end gap-2">
          <Button onClick={onClose} aria-label={t('pages.lessonForm.cancelAria')} className="velica-btn-action">
            {t('common.cancel')}
          </Button>
          <Button
            type="primary"
            onClick={handleSubmit}
            className="velica-btn-primary"
            aria-label={editingLesson ? t('pages.lessonForm.saveTopicAria') : t('pages.lessonForm.addTopicAria')}
          >
            {editingLesson ? t('common.save') : t('pages.lessonForm.addTopicBtn')}
          </Button>
        </div>
      }
    >
      <Form form={form} layout="vertical" className="velica-drawer-form">
        <Form.Item
          name="syllabusId"
          label={t('pages.lessonForm.syllabusLabel')}
          rules={[{ required: true, message: t('pages.lessonForm.syllabusReq') }]}
        >
          <Select
            placeholder={t('pages.lessonForm.syllabusPlaceholder')}
            disabled={Boolean(editingLesson)}
            showSearch
            optionFilterProp="children"
            aria-label={t('pages.lessonForm.syllabusAria')}
          >
            {syllabi.map((s) => (
              <Select.Option key={s.id} value={s.id}>
                {s.code} - {s.name}
              </Select.Option>
            ))}
          </Select>
        </Form.Item>

        <div className="velica-form-row">
          <Form.Item
            name="orderIndex"
            label={t('pages.lessonForm.orderLabel')}
            rules={[{ required: true, message: t('pages.lessonForm.orderReq') }]}
            style={{ width: 140 }}
          >
            <InputNumber
              min={1}
              max={99}
              className="w-100"
              placeholder={t('pages.lessonForm.orderPlaceholder')}
              aria-label={t('pages.lessonForm.orderAria')}
            />
          </Form.Item>

          <Form.Item
            name="title"
            label={t('pages.lessonForm.titleLabel')}
            rules={[{ required: true, message: t('pages.lessonForm.titleReq') }]}
            className="velica-form-col-flex"
          >
            <Input
              placeholder={t('pages.lessonForm.titlePlaceholder')}
              aria-label={t('pages.lessonForm.titleAria')}
            />
          </Form.Item>
        </div>

        <Form.Item
          name="cloIds"
          label={t('pages.lessonForm.cloLabel')}
          rules={[{ required: true, message: t('pages.lessonForm.cloReq') }]}
          tooltip={t('pages.lessonForm.cloTooltip')}
        >
          <Select
            mode="multiple"
            placeholder={t('pages.lessonForm.cloPlaceholder')}
            options={cloOptions}
            aria-label={t('pages.lessonForm.cloAria')}
          />
        </Form.Item>

        <Form.Item
          name="description"
          label={t('pages.lessonForm.descLabel')}
          rules={[{ required: true, message: t('pages.lessonForm.descReq') }]}
        >
          <Input.TextArea
            rows={4}
            placeholder={t('pages.lessonForm.descPlaceholder')}
            aria-label={t('pages.lessonForm.descAria')}
          />
        </Form.Item>

        {/* UC26-UC29: Lesson Material Attachments */}
        <Form.List name="attachments">
          {(fields, { add, remove }) => (
            <div className="p-3 bg-light border rounded-3">
              <div className="d-flex items-center justify-between mb-2">
                <span className="text-xs font-semibold">
                  <Paperclip size={13} className="inline me-1" />
                  {t('pages.lessonForm.attachmentsLabel', { count: fields.length })}
                </span>
                <Button
                  size="small"
                  icon={<Plus size={13} />}
                  onClick={() => add({ id: `att-${Date.now()}`, name: '', url: '', type: 'PDF' })}
                >
                  {t('common.create')}
                </Button>
              </div>
              {fields.map(({ key, name, ...rest }) => (
                <div key={key} className="d-flex items-center gap-2 mb-2">
                  <Form.Item {...rest} name={[name, 'name']} noStyle rules={[{ required: true }]}>
                    <Input placeholder={t('pages.lessonForm.fileNamePlaceholder')} size="small" />
                  </Form.Item>
                  <Form.Item {...rest} name={[name, 'url']} noStyle>
                    <Input placeholder={t('pages.lessonForm.urlPlaceholder')} size="small" />
                  </Form.Item>
                  <Tag color="blue" className="m-0">PDF</Tag>
                  <Button type="text" danger size="small" icon={<Trash2 size={13} />} onClick={() => remove(name)} />
                </div>
              ))}
            </div>
          )}
        </Form.List>
      </Form>
    </Drawer>
  );
};
