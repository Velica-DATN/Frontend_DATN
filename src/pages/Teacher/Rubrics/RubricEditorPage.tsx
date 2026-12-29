import { SystemTooltip } from "../../../components/velica/SystemTooltip";
import { useI18n } from "../../../i18n/I18n";
import { RubricMatrix } from '../../../components/velica/RubricMatrix';
import { DetailHeading } from '../../../components/velica/DetailHeading';
import React, { useState, useEffect } from 'react';
import {
  Card,
  Button,
  Modal,
  Space,
  Typography,
  Form,
  Input,
  InputNumber,
  Tag,
  message,
  Tabs,
  Popconfirm,
  Divider,
  Row,
  Col,
  Alert,
} from 'antd';
import {
  Eye,
  Sliders,
  CheckCircle2,
  HelpCircle,
  Plus,
  ChevronDown,
  ChevronRight,
  ChevronsUp,
  ChevronsDown,
  ArrowLeft,
} from 'lucide-react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { questionService } from '../../../api/services';
import { Rubric, RubricCriteria, RubricLevel } from '../../../interfaces/velica.interfaces';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';

const { Title, Text, Paragraph } = Typography;

export const RubricEditorPage: React.FC = () => {
  const { t: translateUI, tError } = useI18n();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isEditMode = Boolean(id && id !== 'create');

  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<'editor' | 'preview'>('editor');
  const [collapsedCriteria, setCollapsedCriteria] = useState<Record<number, boolean>>({});
  const [rubricData, setRubricData] = useState<Rubric | null>(null);

  // Watch form values for live matrix preview
  const watchedValues = Form.useWatch([], form);

  useEffect(() => {
    if (isEditMode && id) {
      loadRubric(id);
    } else {
      // Default initial values for new rubric
      form.setFieldsValue({
        title: '',
        description: '',
        criteria: [
          {
            id: crypto.randomUUID(),
            title: translateUI('Phân tích & Hiểu yêu cầu bài toán (Problem Analysis)'),
            maxPoints: 4,
            levels: [
              {
                id: crypto.randomUUID(),
                label: translateUI('Xuất sắc (100%)'),
                score: 4,
                description: translateUI('Phân tích toàn diện, chính xác và chuyên sâu mọi yêu cầu; giải pháp tối ưu và sáng tạo.'),
              },
              {
                id: crypto.randomUUID(),
                label: translateUI('Khá (75%)'),
                score: 3,
                description: translateUI('Phân tích đúng các yêu cầu chính, lập luận logic, chỉ có thiếu sót nhỏ không đáng kể.'),
              },
              {
                id: crypto.randomUUID(),
                label: translateUI('Trung bình (50%)'),
                score: 2,
                description: translateUI('Hiểu vấn đề cơ bản nhưng giải pháp còn sơ sài hoặc còn nhầm lẫn.'),
              },
              {
                id: crypto.randomUUID(),
                label: translateUI('Cần cố gắng (25%)'),
                score: 1,
                description: translateUI('Chưa đạt yêu cầu tối thiểu hoặc phân tích sai lệch hướng tiếp cận.'),
              },
            ],
          },
          {
            id: crypto.randomUUID(),
            title: translateUI('Chất lượng giải pháp & Kỹ thuật triển khai (Technical Quality)'),
            maxPoints: 4,
            levels: [
              {
                id: crypto.randomUUID(),
                label: translateUI('Xuất sắc (100%)'),
                score: 4,
                description: translateUI('Kiến trúc chuẩn chỉ, mã nguồn sạch sẽ, tuân thủ đúng Design Patterns và nguyên lý kỹ thuật.'),
              },
              {
                id: crypto.randomUUID(),
                label: translateUI('Khá (75%)'),
                score: 3,
                description: translateUI('Triển khai tốt, đúng quy chuẩn chung, xử lý ngoại lệ ổn định.'),
              },
              {
                id: crypto.randomUUID(),
                label: translateUI('Trung bình (50%)'),
                score: 2,
                description: translateUI('Chạy được tính năng chính nhưng cấu trúc chưa tối ưu hoặc còn mã dư thừa.'),
              },
              {
                id: crypto.randomUUID(),
                label: translateUI('Cần cố gắng (25%)'),
                score: 1,
                description: translateUI('Mã nguồn lộn xộn, không tuân thủ quy ước hoặc xảy ra nhiều lỗi logic.'),
              },
            ],
          },
        ],
      });
    }
  }, [id, isEditMode, form, translateUI]);

  const loadRubric = async (rubricId: string) => {
    setLoading(true);
    const data = await questionService.getRubricById(rubricId);
    if (data) {
      setRubricData(data);
      const normalizedCriteria = (data.criteria || []).map((crit) => ({
        ...crit,
        levels: crit.levels && crit.levels.length > 0 ? crit.levels : [
          { id: crypto.randomUUID(), label: translateUI('Xuất sắc (100%)'), score: crit.maxPoints, description: translateUI('Đáp ứng toàn diện yêu cầu.') },
          { id: crypto.randomUUID(), label: translateUI('Khá (75%)'), score: Number((crit.maxPoints * 0.75).toFixed(1)), description: translateUI('Đáp ứng tốt các yêu cầu chính.') },
          { id: crypto.randomUUID(), label: translateUI('Trung bình (50%)'), score: Number((crit.maxPoints * 0.5).toFixed(1)), description: translateUI('Đáp ứng mức cơ bản.') },
          { id: crypto.randomUUID(), label: translateUI('Cần cố gắng (25%)'), score: Number((crit.maxPoints * 0.25).toFixed(1)), description: translateUI('Chưa đạt yêu cầu.') },
        ],
      }));

      form.setFieldsValue({
        ...data,
        criteria: normalizedCriteria,
      });
    } else {
      message.error(translateUI("Không tìm thấy Rubric!"));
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
        label: 'Xuất sắc (100%)',
        score: max,
        description: 'Đáp ứng toàn diện, chính xác và chuyên sâu tất cả các yêu cầu; giải pháp tối ưu và sạch sẽ.',
      },
      {
        id: `lvl-${Date.now()}-2`,
        label: 'Khá (75%)',
        score: Number((max * 0.75).toFixed(1)),
        description: 'Đáp ứng tốt các yêu cầu trọng tâm, lập luận rõ ràng, còn thiếu sót nhỏ không đáng kể.',
      },
      {
        id: `lvl-${Date.now()}-3`,
        label: 'Trung bình (50%)',
        score: Number((max * 0.5).toFixed(1)),
        description: 'Đạt yêu cầu cơ bản nhưng giải pháp còn sơ sài hoặc có nhầm lẫn.',
      },
      {
        id: `lvl-${Date.now()}-4`,
        label: 'Cần cố gắng (25%)',
        score: Number((max * 0.25).toFixed(1)),
        description: 'Chưa đạt yêu cầu tối thiểu hoặc giải pháp sai lệch nhiều so với mục tiêu đề bài.',
      },
    ];

    form.setFieldValue(['criteria', cIdx, 'levels'], standardLevels);
    setDirty(true);
    message.success(translateUI("Đã tự động tính và điền 4 mức điểm chuẩn cho Tiêu chí #{number}!", { number: cIdx + 1 }));
  };

  const [searchParams] = useSearchParams();
  const returnUrl = searchParams.get('returnUrl');
  const source = searchParams.get('source');
  const isFromAssessment = source === 'assessment_builder' || Boolean(returnUrl);

  const handleCancelBack = () => {
    if (returnUrl) {
      const sep = returnUrl.includes('?') ? '&' : '?';
      navigate(`${returnUrl}${sep}cancelledRubric=true`, { replace: true });
    } else {
      navigate(isEditMode && id ? `/teacher/rubrics/${id}` : ROUTE_PATHS.TEACHER.RUBRICS);
    }
  };

  const handleSave = async () => {
    let values: any;
    try {
      values = await form.validateFields();
    } catch (cause) {
      message.error(tError(cause, "Hãy kiểm tra các trường bắt buộc."));
      return;
    }

    if (!values.criteria || values.criteria.length === 0) {
      message.error(translateUI("Thang Rubric phải có ít nhất 1 tiêu chí đánh giá!"));
      return;
    }

    for (let i = 0; i < values.criteria.length; i++) {
      const crit = values.criteria[i];
      if (!crit.levels || crit.levels.length < 2) {
        message.error(translateUI("Tiêu chí #{number} (\"{name}\") phải có ít nhất 2 mức đánh giá!", { number: i + 1, name: crit.name || crit.title || translateUI("Tiêu chí") }));
        return;
      }
    }

    Modal.confirm({
      icon: null,
      title: isEditMode ? translateUI("Xác nhận cập nhật rubric?") : translateUI("Xác nhận lưu rubric mới?"),
      content: translateUI("Thay đổi sẽ được lưu vào hệ thống."),
      okText: translateUI("Lưu rubric"),
      cancelText: translateUI("Hủy"),
      onOk: async () => {
        setSaving(true);
        try {
          if (isEditMode && id) {
            await questionService.updateRubric(id, values);
            message.success(translateUI("Cập nhật Rubric thành công!"));
            if (returnUrl) {
              const sep = returnUrl.includes('?') ? '&' : '?';
              navigate(`${returnUrl}${sep}appliedRubricId=${id}`, { replace: true });
            } else {
              navigate(`/teacher/rubrics/${id}`);
            }
          } else {
            const created = await questionService.createRubric(values);
            message.success(translateUI("Tạo Rubric mới thành công!"));
            if (returnUrl) {
              message.loading({
                content: translateUI("Đang tự động quay lại đề thi và gắn Rubric vừa tạo..."),
                key: 'rubric_return',
                duration: 1.5,
              });
              const sep = returnUrl.includes('?') ? '&' : '?';
              navigate(`${returnUrl}${sep}appliedRubricId=${created.id}`, { replace: true });
            } else {
              navigate(`/teacher/rubrics/${created.id}`);
            }
          }
        } catch (cause) {
          message.error(tError(cause, "Hãy kiểm tra các trường bắt buộc."));
        } finally {
          setSaving(false);
        }
      },
    });
  };

  // Calculate live total points from criteria
  const currentCriteria = watchedValues?.criteria || [];
  const totalMaxPoints = currentCriteria.reduce(
    (acc: number, c: { maxPoints?: number }) => acc + (Number(c?.maxPoints) || 0),
    0
  );

  return (
    <div className="animate-fade-in" style={{ maxWidth: 1200, margin: '0 auto', paddingBottom: 60 }}>
      <div className="mb-4">
        <DetailHeading title={isEditMode ? translateUI("Sửa rubric") : translateUI("Tạo rubric")}
          parent={{ to: returnUrl ?? (isEditMode && id ? ROUTE_PATHS.TEACHER.RUBRICS_DETAIL.replace(':id', id) : ROUTE_PATHS.TEACHER.RUBRICS), label: returnUrl ? 'Trình soạn đề' : isEditMode && id ? 'Chi tiết rubric' : 'Rubric' }}
          ancestor={!returnUrl && isEditMode && id ? { to: ROUTE_PATHS.TEACHER.RUBRICS, label: 'Rubric' } : undefined}
          onParentClick={(to) => {
            if (saving) return;
            const exit = returnUrl ? handleCancelBack : () => navigate(to);
            if (dirty) Modal.confirm({
              icon: null,
              title: translateUI("Hủy các thay đổi chưa lưu?"), okText: translateUI("Hủy thay đổi"), cancelText: translateUI("Tiếp tục sửa"), onOk: exit,
            });
            else exit();
          }}
          metadata={translateUI('Điểm tối đa: {score}', { score: totalMaxPoints })}
          actions={<Space wrap>
            <Button icon={<ArrowLeft size={15} aria-hidden />} onClick={() => {
              if (saving) return;
              const target = returnUrl ?? (isEditMode && id ? ROUTE_PATHS.TEACHER.RUBRICS_DETAIL.replace(':id', id) : ROUTE_PATHS.TEACHER.RUBRICS);
              const exit = returnUrl ? handleCancelBack : () => navigate(target);
              if (dirty) Modal.confirm({
                icon: null,
                title: translateUI("Hủy các thay đổi chưa lưu?"), okText: translateUI("Hủy thay đổi"), cancelText: translateUI("Tiếp tục sửa"), onOk: exit,
              });
              else exit();
            }}>{translateUI("Quay lại")}</Button>
            <Button type="primary" loading={saving} onClick={handleSave}>{translateUI("Lưu rubric")}</Button>
          </Space>} />
      </div>

      {isFromAssessment && <Alert type="info" className="mb-3"
        message={translateUI("Rubric sẽ được gắn vào câu tự luận trong đề sau khi lưu.")} />}

      {/* Tabs: Editor vs Live Matrix Preview */}
      <Tabs
        activeKey={activeTab}
        onChange={(k) => setActiveTab(k as 'editor' | 'preview')}
        type="card"
        className="velica-tabs-card"
        items={[
          {
            key: 'editor',
            label: (
              <span className="d-flex items-center gap-1.5">
                <Sliders size={15} />
                <span>{translateUI("Thiết lập Tiêu chí (Editor)")}</span>
              </span>
            ),
            children: (
              <Form form={form} layout="vertical" onValuesChange={() => setDirty(true)} disabled={loading}>
                {/* General Information Card */}
                <Card className="velica-card-spec mb-4" title={translateUI("1. Thông tin chung về Rubric")}>
                  <Row gutter={16}>
                    <Col xs={24} md={16}>
                      <Form.Item
                        name="title"
                        label={translateUI("Tên thang tiêu chí Rubric")}
                        rules={[{ required: true, message: translateUI("Vui lòng nhập tên Rubric") }]}
                      >
                        <Input
                          placeholder={translateUI("Ví dụ: Rubric Chấm Đồ Án Cuối Kỳ - Kiến Trúc Microservices")}
                          size="large"
                          className="font-semibold"
                        />
                      </Form.Item>
                    </Col>
                    <Col xs={24} md={8}>
                      <div className="bg-light p-3 rounded-2 border h-100 d-flex flex-col justify-center">
                        <div className="text-xs text-muted-color mb-1">{translateUI("Số lượng tiêu chí hiện có")}</div>
                        <div className="d-flex items-baseline gap-2">
                          <span className="fs-4 font-bold text-primary-color">{currentCriteria.length}</span>
                          <span className="text-xs text-muted-color">{translateUI("tiêu chí đánh giá")}</span>
                        </div>
                      </div>
                    </Col>
                  </Row>

                  <Form.Item
                    name="description"
                    label={translateUI("Mục đích & Hướng dẫn sử dụng Rubric")}
                    rules={[{ required: true, message: translateUI("Vui lòng nhập mô tả") }]}
                    className="mb-0"
                  >
                    <Input.TextArea
                      rows={2}
                      placeholder={translateUI("Mô tả phạm vi áp dụng, quy tắc chấm điểm và hướng dẫn cho giảng viên chấm...")}
                    />
                  </Form.Item>
                </Card>

                {/* Criteria & Performance Levels List */}
                <div className="mb-3 d-flex items-center justify-between">
                  <div>
                    <Title level={5} className="m-0 text-primary-color">
                      {translateUI("2. Danh sách Tiêu chí Đánh giá & Các Mức độ Thành thạo (Performance Levels)")}
                    </Title>
                    <Text className="text-muted-color text-xs">
                      {translateUI("Mỗi tiêu chí có thể thiết lập nhiều mức điểm từ Xuất sắc đến Cần cố gắng kèm mô tả hành vi chi tiết.")}
                    </Text>
                  </div>
                </div>

                <Form.List name="criteria">
                  {(criteriaFields, { add: addCriterion, remove: removeCriterion }) => (
                    <div className="d-flex flex-col gap-4">
                      {criteriaFields.length > 1 && (
                        <div className="d-flex justify-end gap-2">
                          <SystemTooltip title={translateUI("Thu gọn tất cả")}>
                            <Button
                              size="small"
                              icon={<ChevronsUp size={15} />}
                              aria-label={translateUI("Thu gọn tất cả")}
                              style={{ color: '#475569', background: '#F1F5F9', borderColor: '#CBD5E1' }}
                              onClick={() => {
                                const next: Record<number, boolean> = {};
                                criteriaFields.forEach((f) => { next[f.key] = true; });
                                setCollapsedCriteria(next);
                              }}
                            />
                          </SystemTooltip>
                          <SystemTooltip title={translateUI("Mở rộng tất cả")}>
                            <Button
                              size="small"
                              icon={<ChevronsDown size={15} />}
                              aria-label={translateUI("Mở rộng tất cả")}
                              style={{ color: '#0F766E', background: '#F0FDFA', borderColor: '#99F6E4' }}
                              onClick={() => setCollapsedCriteria({})}
                            />
                          </SystemTooltip>
                        </div>
                      )}
                      {criteriaFields.map(({ key: cKey, name: cName, ...restCField }, cIdx) => {
                        const isCollapsed = Boolean(collapsedCriteria[cKey]);
                        const criterionMax = form.getFieldValue(['criteria', cName, 'maxPoints']);
                        const levelCount = (form.getFieldValue(['criteria', cName, 'levels']) || []).length;
                        return (
                        <Card
                          key={cKey}
                          className="velica-card-spec shadow-sm rubric-criterion-card"
                          styles={{ body: isCollapsed ? { display: 'none' } : undefined }}
                          title={
                            <div className="d-flex items-center justify-between flex-wrap gap-2 py-1">
                              <Space size="small" className="cursor-pointer" onClick={() => setCollapsedCriteria((prev) => ({ ...prev, [cKey]: !prev[cKey] }))}>
                                <Button
                                  type="text"
                                  size="small"
                                  icon={isCollapsed ? <ChevronRight size={16} /> : <ChevronDown size={16} />}
                                  aria-label={isCollapsed ? translateUI("Mở rộng") : translateUI("Thu gọn")}
                                  aria-expanded={!isCollapsed}
                                />
                                <span className="badge bg-primary text-white text-xs">
                                  {translateUI("Tiêu chí #")}{cIdx + 1}
                                </span>
                                <span className="font-bold text-sm text-primary-color">
                                  {form.getFieldValue(['criteria', cName, 'title']) || translateUI("Tiêu chí số {number}", { number: cIdx + 1 })}
                                </span>
                                {isCollapsed && (
                                  <Tag className="m-0 text-xs">
                                    {criterionMax ?? 0} {translateUI("điểm")} · {levelCount} {translateUI("mức")}
                                  </Tag>
                                )}
                              </Space>

                              <Space size={[8, 6]} wrap>
                                {!isCollapsed && (
                                  <SystemTooltip title={translateUI("Tự động tính và điền 4 mức điểm 100%, 75%, 50%, 25% dựa trên điểm tối đa")}>
                                    <Button
                                      size="small"
                                      onClick={() => handleQuickFillStandardLevels(cName)}
                                    >{translateUI("Điền 4 mức chuẩn")}</Button>
                                  </SystemTooltip>
                                )}
                                {criteriaFields.length > 1 && (
                                  <Popconfirm
                                    icon={null}
                                    title={translateUI("Xóa tiêu chí này?")}
                                    onConfirm={() => removeCriterion(cName)}
                                    okText={translateUI("Xóa")}
                                    cancelText={translateUI("Hủy")}
                                    okButtonProps={{ danger: true }}
                                  >
                                    <Button size="small" danger>{translateUI("Xóa tiêu chí")}</Button>
                                  </Popconfirm>
                                )}
                              </Space>
                            </div>
                          }
                        >
                          <Row gutter={16}>
                            <Col xs={24} md={18}>
                              <Form.Item
                                {...restCField}
                                name={[cName, 'title']}
                                label={translateUI("Tên tiêu chí đánh giá")}
                                rules={[{ required: true, message: translateUI("Nhập tên tiêu chí") }]}
                              >
                                <Input placeholder={translateUI("Ví dụ: Thiết kế cơ sở dữ liệu & Tối ưu hóa truy vấn")} />
                              </Form.Item>
                            </Col>
                            <Col xs={24} md={6}>
                              <Form.Item
                                {...restCField}
                                name={[cName, 'maxPoints']}
                                label={translateUI("Điểm tối đa của tiêu chí")}
                                rules={[{ required: true, message: translateUI("Nhập điểm tối đa") }]}
                              >
                                <InputNumber min={0.5} max={100} step={0.5} className="w-100" />
                              </Form.Item>
                            </Col>
                          </Row>

                          <Divider className="my-2" />

                          {/* Nested Levels List for this Criterion */}
                          <div className="mb-2 d-flex items-center justify-between">
                            <Text strong className="text-xs text-primary-color">
                              {translateUI("Các mức điểm đạt được (Levels):")}
                            </Text>
                          </div>

                          <Form.List name={[cName, 'levels']}>
                            {(levelFields, { add: addLevel, remove: removeLevel }) => (
                              <div className="d-flex flex-col gap-2">
                                {levelFields.map(({ key: lKey, name: lName, ...restLField }, lIdx) => (
                                  <div
                                    key={lKey}
                                    className="p-3 bg-light rounded-2 border d-flex flex-col gap-2"
                                  >
                                    <Row gutter={[12, 8]} align="bottom">
                                      <Col xs={24} sm={9}>
                                        <Form.Item
                                          {...restLField}
                                          name={[lName, 'label']}
                                          label={translateUI("Mức #{number} - Nhãn", { number: lIdx + 1 })}
                                          rules={[{ required: true, message: translateUI("Nhập nhãn mức điểm") }]}
                                          className="mb-0"
                                        >
                                          <Input placeholder={translateUI("Ví dụ: Xuất sắc (100%), Đạt (75%),...")} />
                                        </Form.Item>
                                      </Col>
                                      <Col xs={12} sm={5}>
                                        <Form.Item
                                          {...restLField}
                                          name={[lName, 'minScore']}
                                          label={translateUI('Từ điểm')}
                                          tooltip={translateUI('Để trống nếu mức này dùng một điểm cố định. Các khoảng không được trùng nhau.')}
                                          className="mb-0"
                                        >
                                          <InputNumber min={0} step={0.01} className="w-100" />
                                        </Form.Item>
                                      </Col>
                                      <Col xs={12} sm={5}>
                                        <Form.Item
                                          {...restLField}
                                          name={[lName, 'score']}
                                          label={translateUI('Đến điểm')}
                                          rules={[{ required: true, message: translateUI("Nhập điểm") }]}
                                          className="mb-0"
                                        >
                                          <InputNumber min={0} step={0.01} className="w-100" />
                                        </Form.Item>
                                      </Col>
                                      <Col xs={24} sm={5} className="d-flex justify-end">
                                        {levelFields.length > 1 && (
                                          <Button
                                            danger
                                            size="small"
                                            onClick={() => removeLevel(lName)}
                                          >{translateUI("Xóa mức")}</Button>
                                        )}
                                      </Col>
                                    </Row>

                                    <Form.Item
                                      {...restLField}
                                      name={[lName, 'description']}
                                      label={translateUI("Mô tả chi tiết tiêu chuẩn đạt được ở mức này")}
                                      rules={[{ required: true, message: translateUI("Nhập mô tả mức điểm") }]}
                                      className="mb-0"
                                    >
                                      <Input.TextArea
                                        rows={2}
                                        placeholder={translateUI("Mô tả hành vi, chuẩn sản phẩm hoặc biểu hiện của sinh viên để nhận mức điểm này...")}
                                      />
                                    </Form.Item>
                                  </div>
                                ))}

                                <Button
                                  size="small"
                                  icon={<Plus size={14} aria-hidden />}
                                  onClick={() =>
                                    addLevel({
                                      id: `lvl-${Date.now()}`,
                                      label: translateUI('Mức mới'),
                                      score: 0,
                                      description: '',
                                    })
                                  }
                                  className="align-self-start"
                                >{translateUI("Thêm mức điểm")}</Button>
                              </div>
                            )}
                          </Form.List>
                        </Card>
                        );
                      })}

                      <Button
                        icon={<Plus size={16} aria-hidden />}
                        onClick={() =>
                          addCriterion({
                            id: `crit-${Date.now()}`,
                            title: '',
                            maxPoints: 4,
                            levels: [
                              { id: 'l1', label: translateUI('Xuất sắc (100%)'), score: 4, description: '' },
                              { id: 'l2', label: translateUI('Khá (75%)'), score: 3, description: '' },
                              { id: 'l3', label: translateUI('Trung bình (50%)'), score: 2, description: '' },
                              { id: 'l4', label: translateUI('Cần cố gắng (25%)'), score: 1, description: '' },
                            ],
                          })
                        }
                        className="align-self-start"
                      >{translateUI("Thêm tiêu chí")}</Button>
                    </div>
                  )}
                </Form.List>
              </Form>
            ),
          },
          {
            key: 'preview',
            label: (
              <span className="d-flex items-center gap-1.5">
                <Eye size={15} />
                <span>{translateUI("Xem trước Ma trận (Matrix Preview)")}</span>
              </span>
            ),
            children: (
              <Card className="velica-card-spec">
                <div className="mb-4">
                  <Title level={4} className="text-primary-color mb-1">
                    {watchedValues?.title || translateUI("Tiêu đề Rubric chưa nhập")}
                  </Title>
                  <Paragraph className="text-muted-color text-xs mb-3">
                    {watchedValues?.description || translateUI("Chưa có mô tả cho Rubric.")}
                  </Paragraph>
                  <Tag color="geekblue" className="font-semibold">
                    {translateUI("Tổng điểm:")} {totalMaxPoints}{" " + translateUI("điểm")}</Tag>
                </div>

                <RubricMatrix criteria={currentCriteria} />
              </Card>
            ),
          },
        ]}
      />
    </div>
  );
};
