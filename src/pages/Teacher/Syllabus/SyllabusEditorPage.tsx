import { SystemTooltip } from "../../../components/velica/SystemTooltip";
import { useI18n } from "../../../i18n/I18n";
import { LoadingState } from '../../../components/velica/LoadingState';
import { DetailHeading } from '../../../components/velica/DetailHeading';
import React, { useState, useEffect, useMemo } from 'react';
import {
  Card,
  Form,
  Input,
  InputNumber,
  Button,
  Modal,
  Select,
  Row,
  Col,
  Space,
  Tag,
  Typography,
  Divider,
  message,
  Alert,
  Popconfirm,
} from 'antd';
import {
  Trash2,
  BookOpen,
  Award,
  Target,
  CheckCircle2,
  AlertTriangle,
  Layers,
  Wand2,
  FileText,
  Clock,
  ExternalLink,
  Check,
  Plus,
} from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { questionService, classService } from '../../../api/services';
import {
  Syllabus,
  LearningObjective,
  SyllabusAssessmentItem,
  Rubric,
} from '../../../interfaces/velica.interfaces';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';

const { Title, Text, Paragraph } = Typography;

export const SyllabusEditorPage: React.FC = () => {
  const { t: translateUI, tError } = useI18n();
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const isEditMode = Boolean(id && id !== 'create');

  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [originalSyllabus, setOriginalSyllabus] = useState<Syllabus | null>(null);
  const [rubrics, setRubrics] = useState<Rubric[]>([]);

  useEffect(() => {
    questionService.getRubrics().then((data) => setRubrics(data));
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

  // Load initial data
  useEffect(() => {
    const fetchData = async () => {
      if (!isEditMode || !id) {
        form.setFieldsValue({
          name: '',
          scoringScale: 10,
          learningObjectives: [],
          assessments: [],
        });
        return;
      }

      setLoading(true);
      try {
        const syl = await classService.getSyllabusById(id);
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
          message.error(translateUI("Không tìm thấy đề cương môn học!"));
          navigate(ROUTE_PATHS.TEACHER.SYLLABUS);
        }
      } catch {
        message.error(translateUI("Lỗi khi tải dữ liệu đề cương!"));
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [id, isEditMode, form, navigate]);

  // Quick CLO helpers for a specific assessment row
  const handleToggleCLO = (fieldIndex: number, cloCode: string) => {
    const currentAssessments = form.getFieldValue('assessments') || [];
    const targetItem = currentAssessments[fieldIndex] || {};
    const currentCLOs: string[] = Array.isArray(targetItem.clo)
      ? [...targetItem.clo]
      : typeof targetItem.clo === 'string'
      ? targetItem.clo.split(',').map((c: string) => c.trim().toUpperCase()).filter(Boolean)
      : [];

    let updatedCLOs: string[];
    if (currentCLOs.includes(cloCode)) {
      updatedCLOs = currentCLOs.filter((c) => c !== cloCode);
    } else {
      updatedCLOs = [...currentCLOs, cloCode];
    }

    currentAssessments[fieldIndex] = {
      ...targetItem,
      clo: updatedCLOs,
    };
    form.setFieldsValue({ assessments: currentAssessments });
  };

  const handleSelectAllCLOs = (fieldIndex: number) => {
    const currentAssessments = form.getFieldValue('assessments') || [];
    const targetItem = currentAssessments[fieldIndex] || {};
    const allCodes = availableCLOs.map((c) => c.code);

    currentAssessments[fieldIndex] = {
      ...targetItem,
      clo: allCodes,
    };
    form.setFieldsValue({ assessments: currentAssessments });
  };

  const handleClearCLOs = (fieldIndex: number) => {
    const currentAssessments = form.getFieldValue('assessments') || [];
    const targetItem = currentAssessments[fieldIndex] || {};

    currentAssessments[fieldIndex] = {
      ...targetItem,
      clo: [],
    };
    form.setFieldsValue({ assessments: currentAssessments });
  };

  // Submit Handler
  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();

      // Academic Rule 1: Validate learning objectives (CLO)
      if (!values.learningObjectives || values.learningObjectives.length === 0) {
        message.error(translateUI("Đề cương môn học phải có ít nhất 1 Chuẩn đầu ra (CLO) theo quy định kiểm định!"));
        return;
      }

      const invalidClo = values.learningObjectives.find(
        (clo: { code?: string; description?: string }) => !clo?.code?.trim() || !clo?.description?.trim()
      );
      if (invalidClo) {
        message.error(translateUI("Vui lòng điền đầy đủ mã và mô tả cho tất cả các chuẩn CLO!"));
        return;
      }

      // Academic Rule 2: Validate credits
      const creditsNum = Number(values.credits);
      if (isNaN(creditsNum) || creditsNum < 1 || creditsNum > 15) {
        message.error(translateUI("Số tín chỉ học phần phải là số nguyên hợp lệ trong khoảng từ 1 đến 15 tín chỉ!"));
        return;
      }

      // Academic Rule 3: Validate assessments
      if (!values.assessments || values.assessments.length === 0) {
        message.error(translateUI("Vui lòng khai báo ít nhất một thành phần đánh giá học phần!"));
        return;
      }

      for (let i = 0; i < values.assessments.length; i++) {
        const asm = values.assessments[i];
        if (!asm?.category || !asm.category.trim()) {
          message.error(translateUI('Thành phần đánh giá #{number} chưa có tên danh mục!', { number: i + 1 }));
          return;
        }
        const weightVal = Number(asm.weight);
        if (isNaN(weightVal) || weightVal <= 0) {
          message.error(translateUI('Trọng số của thành phần "{name}" phải lớn hơn 0%!', { name: asm.category }));
          return;
        }
      }

      // Academic Rule 4: Total weight must equal exactly 100%
      if (Math.abs(totalWeight - 100) > 0.01) {
        message.error(
          translateUI('Tổng trọng số các thành phần đánh giá là {weight}%. Quy chế đào tạo theo hệ thống tín chỉ yêu cầu tổng trọng số phải bằng đúng 100%!', { weight: totalWeight })
        );
        return;
      }

      // Academic Rule 5: Passing criteria validation
      if (values.minAvgMarkToPass !== undefined && values.minAvgMarkToPass !== null) {
        const passMark = Number(values.minAvgMarkToPass);
        if (passMark < 0 || passMark > 10) {
          message.error(translateUI("Điểm trung bình tối thiểu để Đạt phải nằm trong thang điểm từ 0.0 đến 10.0!"));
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
        const saved = await classService.updateSyllabus(id, payload);
        message.success(saved.id === id ? translateUI("Đã cập nhật đề cương.") : translateUI("Đã tạo phiên bản mới. Các lớp đang dùng giữ phiên bản hiện tại."));
        navigate(ROUTE_PATHS.TEACHER.SYLLABUS_DETAIL.replace(':id', saved.id));
      } else {
        const created = await classService.createSyllabus(payload);
        message.success(translateUI("Tạo Đề cương môn học mới thành công!"));
        navigate(ROUTE_PATHS.TEACHER.SYLLABUS_DETAIL.replace(':id', created.id));
      }
    } catch (cause) {
      message.error(tError(cause, "Vui lòng kiểm tra các trường bắt buộc."));
    } finally {
      setSaving(false);
    }
  };

  return <>
    {loading && <LoadingState label={translateUI("Đang tải đề cương")} variant="page" />}
    <div className="velica-page-container" hidden={loading}>
      <div className="mb-4">
        <DetailHeading title={isEditMode ? translateUI("Sửa đề cương") : translateUI("Tạo đề cương")}
          parent={{ to: isEditMode && id ? ROUTE_PATHS.TEACHER.SYLLABUS_DETAIL.replace(':id', id) : ROUTE_PATHS.TEACHER.SYLLABUS, label: isEditMode && id ? 'Chi tiết đề cương' : 'Đề cương' }}
          ancestor={isEditMode && id ? { to: ROUTE_PATHS.TEACHER.SYLLABUS, label: 'Đề cương' } : undefined}
          onParentClick={(to) => {
            if (saving) return;
            const exit = () => navigate(to);
            if (dirty) Modal.confirm({
              icon: null,
              title: translateUI("Hủy các thay đổi chưa lưu?"), okText: translateUI("Hủy thay đổi"), cancelText: translateUI("Tiếp tục sửa"), onOk: exit,
            });
            else exit();
          }}
          metadata={isEditMode && originalSyllabus?.name}
          actions={<>
            <Button type="primary" loading={saving} onClick={handleSubmit}>{translateUI("Lưu đề cương")}</Button>
          </>} />
      </div>

      <Form form={form} layout="vertical" onValuesChange={() => setDirty(true)} onFinish={handleSubmit}>
        <Row gutter={[20, 20]}>
          {/* Main Content (Left 16 cols) */}
          <Col xs={24} lg={16}>
            {/* Card 1: Thông tin Chung Học phần */}
            <Card
              title={
                <div className="d-flex items-center gap-2">
                  <BookOpen size={18} className="text-brand-color" />
                  <span className="font-bold text-sm">{translateUI("1. Thông tin Chung Học phần")}</span>
                </div>
              }
              className="velica-card mb-4"
            >
              <Row gutter={16}>
                <Col xs={24} sm={8}>
                  <Form.Item
                    name="code"
                    label={translateUI("Mã học phần")}
                    rules={[{ required: true, message: translateUI("Nhập mã học phần") }]}
                  >
                    <Input placeholder={translateUI('Vd: SE301 / MSS301')} className="font-mono font-bold" />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={16}>
                  <Form.Item
                    name="name"
                    label={translateUI("Tên đề cương môn học (Tiếng Việt)")}
                    rules={[{ required: true, message: translateUI("Nhập tên đề cương") }]}
                  >
                    <Input placeholder={translateUI("Vd: Kiến Trúc & Thiết Kế Phần Mềm")} />
                  </Form.Item>
                </Col>
              </Row>

              <Row gutter={16}>
                <Col xs={24} sm={12}>
                  <Form.Item
                    name="courseNameEnglish"
                    label={translateUI("Tên môn học tiếng Anh (Course Name in English)")}
                  >
                    <Input placeholder={translateUI('Vd: Software Architecture and Design')} />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={6}>
                  <Form.Item
                    name="credits"
                    label={translateUI("Số tín chỉ (Credits)")}
                    rules={[
                      { required: true, message: translateUI("Nhập số tín chỉ") },
                      { type: 'number', min: 1, max: 15, message: translateUI("Số tín chỉ từ 1 đến 15") },
                    ]}
                  >
                    <InputNumber min={1} max={15} className="w-100" placeholder={translateUI('Vd: 3')} />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={6}>
                  <Form.Item name="scoringScale" label={translateUI("Thang điểm")}>
                    <Select
                      options={[
                        { label: translateUI('Thang 10'), value: 10 },
                        { label: translateUI('Thang 100'), value: 100 },
                      ]}
                    />
                  </Form.Item>
                </Col>
              </Row>

              <Form.Item
                name="description"
                label={translateUI("Mô tả mục tiêu môn học (Course Description)")}
                rules={[{ required: true, message: translateUI("Nhập mô tả đề cương") }]}
              >
                <Input.TextArea
                  rows={4}
                  placeholder={translateUI("Mô tả chi tiết nội dung chương trình đào tạo, mục tiêu kiến thức và kỹ năng cần trang bị cho người học...")}
                />
              </Form.Item>

              <Row gutter={16}>
                <Col xs={24} sm={12}>
                  <Form.Item name="preRequisite" label={translateUI("Học phần tiên quyết")}>
                    <Input placeholder={translateUI("Vd: Lập trình hướng đối tượng (OOP201)")} />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={12}>
                  <Form.Item name="timeAllocation" label={translateUI("Phân bổ thời gian học tập")}>
                    <Input placeholder={translateUI("Vd: 45h lý thuyết + 30h thực hành + 75h tự học")} />
                  </Form.Item>
                </Col>
              </Row>
            </Card>

            {/* Card 2: Chuẩn đầu ra môn học (CLO) */}
            <Card
              title={
                <div className="d-flex items-center justify-between">
                  <div className="d-flex items-center gap-2">
                    <Target size={18} className="text-brand-color" />
                    <span className="font-bold text-sm">
                      {translateUI("2. Chuẩn đầu ra môn học (Course Learning Objectives - CLO)")}
                    </span>
                  </div>
                  <Tag color="blue" className="font-semibold text-xs m-0">
                    {availableCLOs.length} {translateUI("chuẩn CLO đã định nghĩa")}
                  </Tag>
                </div>
              }
              className="velica-card mb-4"
            >
              <Alert
                message={translateUI("Định nghĩa danh mục chuẩn đầu ra (CLO) tại đây. Mục 'Cấu trúc & Điểm thành phần' bên dưới sẽ tự động lấy danh sách CLO này để bạn bấm chọn nhanh mà không cần gõ phím.")}
                type="info"
                className="mb-3 text-xs"
              />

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
                          rules={[{ required: true, message: translateUI("Nhập mã CLO") }]}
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
                          rules={[{ required: true, message: translateUI("Nhập mô tả chuẩn đầu ra") }]}
                          className="flex-1 mb-0"
                        >
                          <Input.TextArea
                            rows={1}
                            autoSize={{ minRows: 1, maxRows: 3 }}
                            placeholder={translateUI("Mô tả năng lực, kiến thức hoặc kỹ năng sinh viên đạt được...")}
                          />
                        </Form.Item>

                        <Popconfirm
                          icon={null}
                          title={translateUI("Xóa chuẩn CLO này?")}
                          onConfirm={() => remove(name)}
                          okText={translateUI("Xóa")}
                          cancelText={translateUI("Hủy")}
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
                      onClick={() =>
                        add({
                          code: `CLO${fields.length + 1}`,
                          description: '',
                        })
                      }
                      className="mt-2"
                    >
                      {translateUI("Thêm Chuẩn đầu ra (CLO) mới")}
                    </Button>
                  </div>
                )}
              </Form.List>
            </Card>

            {/* Card 3: Cấu trúc & Điểm thành phần đánh giá (Assessment Scheme) with QUICK CLO PICKER */}
            <Card
              title={
                <div className="d-flex items-center justify-between flex-wrap gap-2">
                  <div className="d-flex items-center gap-2">
                    <Award size={18} className="text-brand-color" />
                    <span className="font-bold text-sm">
                      {translateUI("3. Cấu trúc & Điểm thành phần Đánh giá (Assessment Scheme)")}
                    </span>
                  </div>

                  <div className="d-flex items-center gap-2">
                    <span className="text-xs text-secondary-color font-semibold">
                      {translateUI("Tổng trọng số:")}
                    </span>
                    <Tag
                      color={totalWeight === 100 ? 'success' : 'warning'}
                      className="fs-13 font-bold px-2 py-0.5 m-0"
                    >
                      {totalWeight}% {totalWeight === 100 ? translateUI("· Đạt yêu cầu") : translateUI("· Tổng trọng số phải bằng 100%")}
                    </Tag>
                  </div>
                </div>
              }
              className="velica-card mb-4"
            >
              {totalWeight !== 100 && (
                <Alert
                  message={translateUI('Tổng trọng số hiện tại là {weight}%. Quy chế đào tạo yêu cầu tổng các điểm thành phần phải bằng đúng 100%.', { weight: totalWeight })}
                  type="warning"
                  className="mb-3 text-xs"
                />
              )}

              <Form.List name="assessments">
                {(fields, { add, remove }) => (
                  <div>
                    {fields.map(({ key, name, ...restField }, idx) => {
                      const currentItem = watchedAssessments?.[name] || {};
                      const currentSelectedCLOs: string[] = Array.isArray(currentItem.clo)
                        ? currentItem.clo
                        : typeof currentItem.clo === 'string'
                        ? currentItem.clo
                            .split(',')
                            .map((c: string) => c.trim().toUpperCase())
                            .filter(Boolean)
                        : [];

                      return (
                        <div
                          key={key}
                          className="p-3 bg-light border rounded-2 mb-3 shadow-2xs"
                        >
                          <div className="d-flex justify-between items-center mb-2 pb-2 border-bottom">
                            <div className="d-flex items-center gap-2">
                              <span className="badge bg-primary text-white font-bold">
                                #{idx + 1}
                              </span>
                              <span className="font-bold text-sm text-primary-color">
                                {currentItem.category || `Thành phần đánh giá #${idx + 1}`}
                              </span>
                              <Tag
                                color={currentItem.type === 'Final exam' ? 'volcano' : 'blue'}
                                className="text-xs m-0"
                              >
                                {currentItem.type === 'Final exam' ? translateUI("Thi Cuối Kỳ") : translateUI("Quá trình")}
                              </Tag>
                            </div>

                            <Popconfirm
                              icon={null}
                              title={translateUI("Xóa thành phần đánh giá này?")}
                              onConfirm={() => remove(name)}
                              okText={translateUI("Xóa")}
                              cancelText={translateUI("Hủy")}
                              okButtonProps={{ danger: true }}
                            >
                              <Button
                                type="text"
                                danger
                                size="small"
                              >{translateUI("Xóa")}</Button>
                            </Popconfirm>
                          </div>

                          <Row gutter={12}>
                            <Col xs={24} sm={9}>
                              <Form.Item
                                {...restField}
                                name={[name, 'category']}
                                label={<span className="text-xs font-semibold">{translateUI("Tên hạng mục đánh giá")}</span>}
                                rules={[{ required: true, message: translateUI("Nhập tên hạng mục") }]}
                                className="mb-2"
                              >
                                <Input placeholder={translateUI('Vd: Assignment / Group Project / Final Exam')} />
                              </Form.Item>
                            </Col>

                            <Col xs={12} sm={5}>
                              <Form.Item
                                {...restField}
                                name={[name, 'type']}
                                label={<span className="text-xs font-semibold">{translateUI("Phân loại")}</span>}
                                rules={[{ required: true }]}
                                className="mb-2"
                              >
                                <Select
                                  options={[
                                    { label: translateUI("Quá trình (on-going)"), value: 'on-going' },
                                    { label: translateUI("Cuối kỳ (Final exam)"), value: 'Final exam' },
                                  ]}
                                />
                              </Form.Item>
                            </Col>

                            <Col xs={12} sm={4}>
                              <Form.Item
                                {...restField}
                                name={[name, 'weight']}
                                label={<span className="text-xs font-semibold">{translateUI("Trọng số (%)")}</span>}
                                rules={[{ required: true, message: translateUI("Nhập %") }]}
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

                            <Col xs={24} sm={6}>
                              <Form.Item
                                {...restField}
                                name={[name, 'completionCriteria']}
                                label={<span className="text-xs font-semibold">{translateUI("Điều kiện đạt")}</span>}
                                className="mb-2"
                              >
                                <Input placeholder={translateUI("Vd: > 0 hoặc >= 4.0 / 10")} />
                              </Form.Item>
                            </Col>
                          </Row>

                          {/* ========================================================
                              KEY FEATURE: QUICK CLO SELECTION FROM DEFINED CLOS ABOVE
                              ======================================================== */}
                          <div className="p-2.5 bg-white rounded border border-light mt-1 mb-2">
                            <div className="d-flex items-center justify-between flex-wrap gap-1 mb-2">
                              <div className="d-flex items-center gap-1.5">
                                <Wand2 size={14} className="text-brand-color" />
                                <span className="font-semibold text-xs text-primary-color">
                                  {translateUI("Chuẩn CLO liên kết (Ghi nhận nhanh từ Mục 2):")}
                                </span>
                              </div>

                              <div className="d-flex items-center gap-2">
                                <Button
                                  type="link"
                                  size="small"
                                  className="p-0 text-xs font-semibold text-brand-color"
                                  onClick={() => handleSelectAllCLOs(name)}
                                >
                                  {translateUI("Chọn tất cả CLO")}
                                </Button>
                                <span className="text-muted-color">|</span>
                                <Button
                                  type="link"
                                  size="small"
                                  danger
                                  className="p-0 text-xs"
                                  onClick={() => handleClearCLOs(name)}
                                >
                                  {translateUI("Bỏ chọn")}
                                </Button>
                              </div>
                            </div>

                            {/* Dropdown Multi-Select */}
                            <Form.Item
                              {...restField}
                              name={[name, 'clo']}
                              rules={[{ required: true, message: translateUI("Chọn ít nhất 1 chuẩn CLO") }]}
                              className="mb-2"
                            >
                              <Select
                                mode="multiple"
                                placeholder={translateUI("Chọn hoặc bấm vào các nút CLO bên dưới...")}
                                options={availableCLOs.map((c) => ({
                                  value: c.code,
                                  label: `${c.code}: ${c.description || translateUI('Chuẩn đầu ra')}`,
                                }))}
                                tagRender={(tagProps) => {
                                  const { value, closable, onClose } = tagProps;
                                  const cloItem = availableCLOs.find((c) => c.code === value);
                                  return (
                                    <SystemTooltip title={cloItem?.description || value}>
                                      <Tag
                                        color="blue"
                                        closable={closable}
                                        onClose={onClose}
                                        className="my-0.5 mr-1 font-bold text-xs px-2 py-0.5"
                                      >
                                        {value}
                                      </Tag>
                                    </SystemTooltip>
                                  );
                                }}
                                className="w-100"
                              />
                            </Form.Item>

                            {/* Interactive Quick-Pick Chips */}
                            <div className="d-flex items-center gap-1.5 flex-wrap pt-1">
                              <span className="text-xs text-muted-color mr-1">{translateUI("Bấm chọn nhanh:")}</span>
                              {availableCLOs.map((clo) => {
                                const isSelected = currentSelectedCLOs.includes(clo.code);
                                return (
                                  <SystemTooltip
                                    key={clo.code}
                                    title={clo.description || translateUI("Chưa có mô tả")}
                                  >
                                    <Tag
                                      color={isSelected ? 'blue' : 'default'}
                                      className={`cursor-pointer px-2 py-0.5 m-0 font-bold text-xs select-none transition-all ${
                                        isSelected
                                          ? 'border-brand-color'
                                          : 'border-dashed text-secondary-color hover-tag'
                                      }`}
                                      onClick={() => handleToggleCLO(name, clo.code)}
                                    >
                                      <span className="d-inline-flex align-items-center gap-1">
                                        {isSelected ? <Check size={12} aria-hidden /> : <Plus size={12} aria-hidden />}
                                        {clo.code}
                                      </span>
                                    </Tag>
                                  </SystemTooltip>
                                );
                              })}
                            </div>
                          </div>

                          <Row gutter={12}>
                            <Col xs={24} sm={9}>
                              <Form.Item
                                {...restField}
                                name={[name, 'questionType']}
                                label={<span className="text-xs font-semibold">{translateUI("Hình thức đánh giá")}</span>}
                                className="mb-0"
                              >
                                <Select
                                  placeholder={translateUI("Chọn hình thức đánh giá...")}
                                  showSearch
                                  allowClear
                                  options={[
                                    { value: 'Nộp file bài tập / Đồ án', label: translateUI("Nộp file bài tập / Đồ án (File Submission)") },
                                    { value: 'Làm Quiz trắc nghiệm trực tuyến', label: translateUI("Làm Quiz trắc nghiệm (Online Quiz)") },
                                    { value: 'Bài kiểm tra tự luận trực tuyến', label: translateUI("Bài kiểm tra tự luận (Online Essay)") },
                                    { value: 'Vấn đáp / Thuyết trình bảo vệ', label: translateUI("Vấn đáp / Thuyết trình (Oral Defense)") },
                                    { value: 'Thực hành Lab / Coding', label: translateUI("Thực hành Lab / Coding (Hands-on)") },
                                    { value: 'Practical coding & Report', label: 'Practical coding & Report' },
                                    { value: 'End-to-end System Implementation & Defense', label: 'System Implementation & Defense' },
                                  ]}
                                  onChange={(val) => {
                                    if (val === 'Nộp file bài tập / Đồ án' && rubrics.length > 0) {
                                      const currentGuide = form.getFieldValue(['assessments', name, 'gradingGuide']);
                                      if (!currentGuide || currentGuide.includes('tự động')) {
                                        form.setFieldValue(['assessments', name, 'gradingGuide'], `Theo Rubric: ${rubrics[0].title}`);
                                      }
                                    } else if (val === 'Làm Quiz trắc nghiệm trực tuyến') {
                                      form.setFieldValue(['assessments', name, 'gradingGuide'], 'Chấm tự động qua hệ thống khảo thí Velica');
                                    }
                                  }}
                                />
                              </Form.Item>
                            </Col>
                            <Col xs={12} sm={5}>
                              <Form.Item
                                {...restField}
                                name={[name, 'duration']}
                                label={<span className="text-xs font-semibold">{translateUI("Thời lượng")}</span>}
                                className="mb-0"
                              >
                                <Input placeholder={translateUI("Vd: 30 phút / 16 slots")} />
                              </Form.Item>
                            </Col>
                            <Col xs={24} sm={10}>
                              <Form.Item
                                {...restField}
                                name={[name, 'gradingGuide']}
                                label={
                                  <div className="d-flex items-center justify-between w-100">
                                    <span className="text-xs font-semibold">{translateUI("Hướng dẫn chấm điểm")}</span>
                                    {rubrics.length > 0 && (
                                      <span className="text-2xs text-brand-color font-semibold">
                                        {translateUI("(Chọn từ Rubrics)")}
                                      </span>
                                    )}
                                  </div>
                                }
                                className="mb-0"
                              >
                                <Select
                                  placeholder={translateUI("Chọn Rubric hoặc hướng dẫn chấm...")}
                                  showSearch
                                  allowClear
                                  options={[
                                    {
                                      label: translateUI("Thang tiêu chí Rubric tự luận"),
                                      options: rubrics.map((r) => ({
                                        value: `Theo Rubric: ${r.title}`,
                                        label: translateUI('{rubric} ({count} tiêu chí)', { rubric: r.title, count: r.criteria?.length ?? 0 }),
                                      })),
                                    },
                                    {
                                      label: translateUI("Hướng dẫn hệ thống"),
                                      options: [
                                        { value: 'Chấm tự động qua hệ thống khảo thí Velica', label: translateUI("Chấm tự động qua hệ thống khảo thí Velica") },
                                        { value: 'Chấm theo thang đáp án chuẩn & Rubric bộ môn', label: translateUI("Chấm theo thang đáp án chuẩn & Rubric bộ môn") },
                                        { value: 'Đánh giá trực tiếp tại buổi thuyết trình / Vấn đáp', label: translateUI("Đánh giá trực tiếp tại buổi thuyết trình / Vấn đáp") },
                                        { value: 'Continuous evaluation through GitHub commits and final report presentation', label: 'Continuous evaluation through GitHub commits and report' },
                                        { value: 'Team demonstration, architecture evaluation & individual Q&A defense', label: 'Team demonstration & individual Q&A defense' },
                                      ],
                                    },
                                  ]}
                                />
                              </Form.Item>
                            </Col>
                          </Row>
                        </div>
                      );
                    })}

                    <Button
                      type="dashed"
                      block
                      onClick={() =>
                        add({
                          category: 'Bài kiểm tra mới',
                          type: 'on-going',
                          weight: 10,
                          completionCriteria: '> 0',
                          clo: [],
                          questionType: 'Trắc nghiệm máy chấm',
                          duration: '45 phút',
                        })
                      }
                      className="mt-2"
                    >
                      {translateUI("Thêm Thành phần Đánh giá mới")}
                    </Button>
                  </div>
                )}
              </Form.List>
            </Card>
          </Col>

          {/* Sidebar Settings (Right 8 cols) */}
          <Col xs={24} lg={8}>
            <Alert className="mb-3" type={totalWeight === 100 ? 'success' : 'warning'}
              message={translateUI('Tổng trọng số đánh giá: {weight}%', { weight: totalWeight })}
              description={totalWeight === 100 ? undefined : translateUI("Điều chỉnh các hạng mục để tổng bằng 100%.")} />

            {/* Teaching Method & Requirements */}
            <Card
              title={<span className="font-bold text-sm">{translateUI("Phương pháp & Đào tạo")}</span>}
              className="velica-card mb-4"
            >
              <Form.Item
                name="learningTeachingMethod"
                label={translateUI("Phương pháp giảng dạy")}
              >
                <Input.TextArea
                  rows={3}
                  placeholder={translateUI("Vd: Dạy học kiến tạo, thuyết giảng, thảo luận nhóm, thực hành phòng Lab...")}
                />
              </Form.Item>

              <Form.Item
                name="minAvgMarkToPass"
                label={translateUI("Điểm trung bình tối thiểu để Đạt (Pass)")}
              >
                <InputNumber min={0} max={10} step={0.5} className="w-100" />
              </Form.Item>
            </Card>
          </Col>
        </Row>
      </Form>
    </div>
  </>;
};
