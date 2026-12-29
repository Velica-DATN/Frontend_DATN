import { useI18n } from "../../../i18n/I18n";
import { DetailHeading } from '../../../components/velica/DetailHeading';
import { ActionMenu } from '../../../components/velica/ActionMenu';
import { RecordTable } from '../../../components/velica/RecordTable';
import React, { useState, useEffect } from 'react';
import {
  Button,
  Modal,
  Form,
  Input,
  InputNumber,
  Select,
  Space,
  message,
  Tag,
} from 'antd';
import { ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { questionService } from '../../../api/services';
import { QuestionLevel } from '../../../interfaces/velica.interfaces';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';
import { QUESTION_DIFFICULTY } from '../../../constants/assessmentConstants';

export const QuestionLevels: React.FC = () => {
  const { t: translateUI } = useI18n();
  const navigate = useNavigate();
  const [levels, setLevels] = useState<QuestionLevel[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingLevel, setEditingLevel] = useState<QuestionLevel | null>(null);

  const [form] = Form.useForm();

  const loadData = async () => {
    setLoading(true);
    const data = await questionService.getLevels();
    setLevels(data);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleOpenCreate = () => {
    setEditingLevel(null);
    form.resetFields();
    form.setFieldsValue({ weight: 1, levelKey: QUESTION_DIFFICULTY.MEDIUM });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (lvl: QuestionLevel) => {
    setEditingLevel(lvl);
    form.setFieldsValue({
      name: lvl.name,
      levelKey: lvl.levelKey,
      weight: lvl.weight,
      description: lvl.description,
    });
    setIsModalOpen(true);
  };

  const handleFormSubmit = async () => {
    try {
      const values = await form.validateFields();
      if (editingLevel) {
        await questionService.updateQuestionLevel(editingLevel.id, values);
        message.success(translateUI("Cập nhật mức độ câu hỏi thành công!"));
      } else {
        await questionService.createQuestionLevel(values);
        message.success(translateUI("Tạo mức độ câu hỏi mới thành công!"));
      }
      setIsModalOpen(false);
      loadData();
    } catch {
      // form error
    }
  };

  // Backlog Domain 3 Item 18: Block delete if in use
  const handleDelete = async (lvl: QuestionLevel) => {
    if (lvl.inUseCount > 0) {
      Modal.error({
        title: translateUI("Không thể xóa mức độ câu hỏi!"),
        icon: null,
        content: translateUI("Mức độ \"{name}\" hiện đang được sử dụng trong {count} câu hỏi trong ngân hàng. Bạn cần điều chỉnh các câu hỏi này sang mức độ khác trước khi xóa.", { name: lvl.name, count: lvl.inUseCount }),
        okText: translateUI("Đã hiểu"),
      });
      return;
    }

    Modal.confirm({
      icon: null,
      title: translateUI('Xóa mức độ {name}?', { name: lvl.name }),
      content: translateUI('Mức độ này sẽ bị xóa khỏi danh sách.'),
      okText: translateUI('Xóa'),
      cancelText: translateUI('Hủy'),
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          await questionService.deleteQuestionLevel(lvl.id);
          message.success(translateUI("Đã xóa mức độ câu hỏi thành công."));
          loadData();
        } catch (err: unknown) {
          message.error((err as Error).message);
        }
      },
    });
  };

  const columns = [
    {
      title: 'Tên mức độ',
      dataIndex: 'name',
      key: 'name',
      render: (name: string, record: QuestionLevel) => (
        <div>
          <span className="velica-cell-title">{name}</span>
          <span className="velica-cell-desc d-block">{record.description}</span>
        </div>
      ),
    },
    {
      title: 'Mã định danh',
      width: 124,
      dataIndex: 'levelKey',
      key: 'levelKey',
      render: (key: string) => <Tag color="blue">{key}</Tag>,
    },
    {
      title: 'Trọng số',
      width: 100,
      dataIndex: 'weight',
      key: 'weight',
      render: (weight: number) => <span className="velica-cell-weight">x{weight}</span>,
    },
    {
      title: 'Câu hỏi',
      width: 120,
      align: 'right' as const,
      className: 'velica-table-number',
      dataIndex: 'inUseCount',
      key: 'inUseCount',
      render: (count: number) => (
        <Tag color={count > 0 ? 'geekblue' : 'default'}>{count} {translateUI("câu hỏi")}</Tag>
      ),
    },
    {
      title: 'Thao tác',
      key: 'action',
      width: 84,
      align: 'right' as const,
      render: (_: unknown, record: QuestionLevel) => (
        <ActionMenu compact label={translateUI("Thao tác mức Bloom {name}", { name: record.name })} items={[
          { key: 'edit', label: translateUI("Chỉnh sửa"), onClick: () => handleOpenEdit(record) },
          { key: 'delete', label: translateUI("Xóa mức Bloom"), danger: true, onClick: () => void handleDelete(record) },
        ]} />
      ),
    },
  ];

  return (
    <div className="animate-fade-in">
      <DetailHeading title={translateUI("Quản lý mức độ câu hỏi")} currentLabel="Mức độ câu hỏi"
        parent={{ to: ROUTE_PATHS.TEACHER.QUESTION_BANK, label: 'Ngân hàng câu hỏi' }}
        actions={<Space>
          <Button icon={<ArrowLeft size={15} aria-hidden />} onClick={() => navigate(ROUTE_PATHS.TEACHER.QUESTION_BANK)}>{translateUI("Quay lại")}</Button>
          <Button type="primary" onClick={handleOpenCreate}>{translateUI("Thêm mức độ")}</Button>
        </Space>} />

      <RecordTable
        dataSource={levels}
        columns={columns}
        loading={loading}
        scroll={{ x: 665 }}
        pagination={{
          hideOnSinglePage: false,
          showTotal: (total, [first, last]) =>
            translateUI("Hiển thị {first}–{last} / {total} mức độ", { first, last, total }),
        }}
      />

      {/* Create / Edit Modal */}
      <Modal
        title={editingLevel ? translateUI("Chỉnh sửa mức độ câu hỏi") : translateUI("Thêm mức độ câu hỏi mới")}
        open={isModalOpen}
        forceRender
        onCancel={() => setIsModalOpen(false)}
        onOk={handleFormSubmit}
        okText={editingLevel ? translateUI("Lưu thay đổi") : translateUI("Tạo mức độ")}
        cancelText={translateUI("Hủy")}
        width={520}
      >
        <Form form={form} layout="vertical" className="velica-drawer-form mt-3">
          <Form.Item
            name="name"
            label={translateUI("Tên mức độ hiển thị")}
            rules={[{ required: true, message: translateUI("Nhập tên mức độ") }]}
          >
            <Input placeholder={translateUI("Vd: Vận dụng")} />
          </Form.Item>

          <div className="velica-form-row">
            <Form.Item
              name="levelKey"
              label={translateUI("Mã phân loại")}
              rules={[{ required: true }]}
              className="velica-form-col-flex"
            >
              <Select>
                <Select.Option value={QUESTION_DIFFICULTY.EASY}>EASY</Select.Option>
                <Select.Option value={QUESTION_DIFFICULTY.MEDIUM}>MEDIUM</Select.Option>
                <Select.Option value={QUESTION_DIFFICULTY.HARD}>HARD</Select.Option>
                <Select.Option value={QUESTION_DIFFICULTY.VERY_HARD}>VERY_HARD</Select.Option>
              </Select>
            </Form.Item>

            <Form.Item
              name="weight"
              label={translateUI("Hệ số trọng số")}
              rules={[{ required: true }]}
              className="velica-form-col-fixed-md"
            >
              <InputNumber min={1} max={10} className="w-100" />
            </Form.Item>
          </div>

          <Form.Item name="description" label={translateUI("Mô tả tiêu chuẩn mức độ")} className="mb-0">
            <Input.TextArea rows={3} placeholder={translateUI("Mô tả đặc điểm câu hỏi thuộc mức độ này...")} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};
