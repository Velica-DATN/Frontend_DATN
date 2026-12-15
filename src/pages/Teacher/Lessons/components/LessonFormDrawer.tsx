import { useI18n, useLocalizedError } from "../../../../i18n/I18n";
import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Drawer, Form, Input, Select, InputNumber, Button, Space } from 'antd';
import { Lesson, Syllabus } from '../../../../interfaces/velica.interfaces';

export interface LessonFormValues {
  title: string;
  description: string;
  content?: string;
  orderIndex: number;
  syllabusId: string;
  cloIds: string[];
}

interface LessonFormDrawerProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (values: LessonFormValues) => Promise<void>;
  editingLesson: Lesson | null;
  syllabi: Syllabus[];
  defaultSyllabusId?: string;
  nextOrderBySyllabus: ReadonlyMap<string, number>;
}

export const LessonFormDrawer: React.FC<LessonFormDrawerProps> = ({
  open,
  onClose,
  onSubmit,
  editingLesson,
  syllabi,
  defaultSyllabusId,
  nextOrderBySyllabus,
}) => {
  const { t: translateUI } = useI18n();
  const [form] = Form.useForm<LessonFormValues>();
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useLocalizedError();
  const watchedSyllabusId = Form.useWatch('syllabusId', form);

  // Sync form values when drawer opens or editingLesson changes
  useEffect(() => {
    if (open) {
      setSubmitError('');
      form.resetFields();
      if (editingLesson) {
        form.setFieldsValue({
          syllabusId: editingLesson.syllabusId,
          title: editingLesson.title,
          description: editingLesson.description,
          content: editingLesson.content,
          orderIndex: editingLesson.orderIndex,
          cloIds: editingLesson.cloIds ?? [],
        });
      } else {
        form.setFieldsValue({
          orderIndex: defaultSyllabusId ? nextOrderBySyllabus.get(defaultSyllabusId) ?? 1 : undefined,
          syllabusId: defaultSyllabusId,
          cloIds: [],
        });
      }
    }
  }, [open, editingLesson, nextOrderBySyllabus, defaultSyllabusId, form]);

  // Compute CLO options based on currently selected syllabus
  const cloOptions = useMemo(() => {
    const currentSyl = syllabi.find(
      (s) => s.id === (watchedSyllabusId || defaultSyllabusId)
    );
    if (currentSyl?.learningObjectives && currentSyl.learningObjectives.length > 0) {
      return currentSyl.learningObjectives.map((clo) => ({
        label: `${clo.code}: ${clo.description}`,
        value: clo.code,
      }));
    }
    return [];
  }, [syllabi, watchedSyllabusId, defaultSyllabusId]);

  const handleSubmit = async () => {
    const values = await form.validateFields().catch(() => undefined);
    if (!values || saving) return;
    setSaving(true);
    setSubmitError('');
    try {
      await onSubmit(values);
    } catch (cause) {
      setSubmitError(cause, "Không thể lưu chủ đề.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Drawer
      title={editingLesson ? translateUI("Sửa chủ đề bài giảng") : translateUI("Tạo chủ đề bài giảng")}
      open={open}
      forceRender
      onClose={() => { if (!saving) onClose(); }}
      width="min(580px, 100vw)"
      extra={
        <Space wrap>
          <Button disabled={saving} onClick={onClose} aria-label={translateUI("Hủy chỉnh sửa")}>{translateUI("Hủy")}</Button>
          <Button
            type="primary"
            loading={saving}
            onClick={handleSubmit}
            className="velica-btn-primary"
            aria-label={editingLesson ? translateUI("Lưu thay đổi chủ đề") : translateUI("Thêm chủ đề mới")}
          >
            {editingLesson ? translateUI("Lưu thay đổi") : translateUI("Thêm chủ đề")}
          </Button>
        </Space>
      }
    >
      {submitError && <Alert type="error" className="mb-3" message={submitError} />}
      <Form form={form} layout="vertical" disabled={saving} onValuesChange={() => setSubmitError('')} className="velica-drawer-form">
        <Form.Item
          name="syllabusId"
          label={translateUI("Đề cương môn học (Syllabus)")}
          rules={[{ required: true, message: translateUI("Vui lòng chọn đề cương môn học") }]}
        >
          <Select
            placeholder={translateUI("Chọn đề cương môn học...")}
            disabled={Boolean(editingLesson)}
            onChange={(id: string) => form.setFieldsValue({ cloIds: [], orderIndex: nextOrderBySyllabus.get(id) ?? 1 })}
            showSearch
            optionFilterProp="children"
            aria-label={translateUI("Chọn đề cương môn học")}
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
            label={translateUI("Thứ tự bài học")}
            rules={[{ required: true, message: translateUI("Nhập thứ tự bài") }]}
            style={{ width: 140 }}
          >
            <InputNumber
              min={1}
              precision={0}
              className="w-100"
              placeholder="VD: 1"
              aria-label={translateUI("Thứ tự bài học")}
            />
          </Form.Item>

          <Form.Item
            name="title"
            label={translateUI("Tên chủ đề / Bài giảng")}
            rules={[{ required: true, message: translateUI("Vui lòng nhập tên chủ đề") }]}
            className="velica-form-col-flex"
          >
            <Input
              placeholder={translateUI("VD: Bài 1: Nguyên lý SOLID & Clean Architecture")}
              aria-label={translateUI("Tên chủ đề")}
            />
          </Form.Item>
        </div>

        <Form.Item
          name="cloIds"
          label={translateUI("Chuẩn đầu ra môn học ánh xạ (CLO Mapping)")}
          rules={[{ required: true, message: translateUI("Vui lòng chọn ít nhất một chuẩn CLO") }]}
          tooltip={translateUI("Mỗi chủ đề cần ánh xạ với ít nhất 1 Chuẩn đầu ra (CLO) trong đề cương để đo lường kết quả học tập")}
        >
          <Select
            mode="multiple"
            placeholder={translateUI("Chọn các chuẩn CLO liên quan...")}
            options={cloOptions}
            aria-label={translateUI('Chọn chuẩn đầu ra CLO')}
          />
        </Form.Item>

        <Form.Item
          name="description"
          label={translateUI("Mô tả phạm vi kiến thức & kỹ năng trọng tâm")}
          rules={[{ required: true, message: translateUI("Vui lòng nhập mô tả nội dung chủ đề") }]}
        >
          <Input.TextArea
            rows={4}
            placeholder={translateUI("Mô tả chi tiết nội dung kiến thức, công nghệ tiếp cận và mục tiêu đánh giá sinh viên...")}
            aria-label={translateUI("Mô tả chủ đề")}
          />
        </Form.Item>
        <Form.Item name="content" label={translateUI("Nội dung bài giảng")}>
          <Input.TextArea rows={6} />
        </Form.Item>
      </Form>
    </Drawer>
  );
};
