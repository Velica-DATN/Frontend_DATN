import React, { useState, useEffect } from 'react';
import {
  Button,
  Typography,
  Modal,
  Drawer,
  Form,
  Input,
  InputNumber,
  Select,
  Tag,
  Space,
} from 'antd';
import { ActionTable as Table } from '@/components/velica/ActionTable/ActionTable';
import { Plus, ArrowLeft, AlertCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { mockService } from '../../../api/mocks/mockService';
import { notifySuccess, notifyError } from '../../../utils/notify';
import { QuestionLevel } from '../../../interfaces/velica.interfaces';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';
import { QUESTION_DIFFICULTY } from '../../../constants/assessmentConstants';
import { QUESTION_DIFFICULTY_CATALOG } from '../../../constants/catalogConstants';

const { Title, Text } = Typography;

export const QuestionLevels: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [levels, setLevels] = useState<QuestionLevel[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingLevel, setEditingLevel] = useState<QuestionLevel | null>(null);

  const [form] = Form.useForm();

  const loadData = async () => {
    setLoading(true);
    const data = await mockService.getQuestionLevels();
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
        await mockService.updateQuestionLevel(editingLevel.id, values);
        notifySuccess(t('pages.questionLevels.updateSuccess'));
      } else {
        await mockService.createQuestionLevel(values);
        notifySuccess(t('pages.questionLevels.createSuccess'));
      }
      setIsModalOpen(false);
      loadData();
    } catch (err) {
      if (err && typeof err === 'object' && 'errorFields' in err) return;
      notifyError(err, t('pages.questionLevels.saveErr'));
    }
  };

  // Backlog Domain 3 Item 18: Block delete if in use
  const handleDelete = async (lvl: QuestionLevel) => {
    if (lvl.inUseCount > 0) {
      Modal.error({
        title: t('pages.questionLevels.cannotDeleteTitle'),
        icon: <AlertCircle size={22} color="#DC2626" />,
        content: t('pages.questionLevels.cannotDeleteDesc', { name: lvl.name, count: lvl.inUseCount }),
        okText: t('pages.questionLevels.understoodBtn'),
      });
      return;
    }

    try {
      await mockService.deleteQuestionLevel(lvl.id);
      notifySuccess(t('pages.questionLevels.deleteSuccess'));
      loadData();
    } catch (err: unknown) {
      notifyError(err);
    }
  };

  const columns = [
    {
      title: t('common.stt'),
      key: 'stt',
      width: 58,
      align: 'center' as const,
      render: (_: unknown, __: unknown, idx: number) => (
        <span className="font-semibold text-xs text-secondary-color">{idx + 1}</span>
      ),
    },
    {
      title: t('pages.questionLevels.colName'),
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
      title: t('pages.questionLevels.colCode'),
      dataIndex: 'levelKey',
      key: 'levelKey',
      render: (key: string) => <Tag color="blue">{key}</Tag>,
    },
    {
      title: t('pages.questionLevels.colWeight'),
      dataIndex: 'weight',
      key: 'weight',
      align: 'center' as const,
      render: (weight: number) => <span className="velica-cell-weight">x{weight}</span>,
    },
    {
      title: t('pages.questionLevels.colInUse'),
      dataIndex: 'inUseCount',
      key: 'inUseCount',
      align: 'center' as const,
      render: (count: number) => (
        <Tag color={count > 0 ? 'geekblue' : 'default'}>{t('pages.questionLevels.inUseCount', { count })}</Tag>
      ),
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 120,
      align: 'right' as const,
      render: (_: unknown, record: QuestionLevel) => (
        <Button
          size="small"
          onClick={() => handleOpenEdit(record)}
        >
          {t('common.edit')}
        </Button>
      ),
    },
  ];

  return (
    <div className="animate-fade-in">
      <div className="velica-back-nav-bar">
        <Button
          type="text"
          icon={<ArrowLeft size={14} />}
          onClick={() => navigate(ROUTE_PATHS.TEACHER.QUESTION_BANK)}
          className="velica-back-btn"
        >
          {t('pages.questionLevels.backBtn')}
        </Button>
        <Button
          type="primary"
          icon={<Plus size={16} />}
          onClick={handleOpenCreate}
          className="velica-btn-primary"
        >
          {t('pages.questionLevels.createBtn')}
        </Button>
      </div>

      <div className="velica-page-header">
        <div>
          <Title level={4} className="velica-page-title">
            {t('pages.questionLevels.title')}
          </Title>
        </div>
      </div>

      <div className="velica-table-container">
        <Table
          dataSource={levels}
          columns={columns}
          rowKey="id"
          loading={loading}
          onRowView={(record) => handleOpenEdit(record)}
          rowContextMenu={(record) => [
            {
              key: 'view',
              label: t('common.viewDetails'),
              onClick: () => handleOpenEdit(record),
            },
            {
              key: 'edit',
              label: t('common.edit'),
              onClick: () => handleOpenEdit(record),
            },
            {
              key: 'delete',
              label: t('common.delete'),
              danger: true,
              dividerBefore: true,
              onClick: () => {
                Modal.confirm({
                  centered: true,
                  title: t('common.delete'),
                  content: t('pages.questionLevels.deleteConfirmDesc', { name: record.name }),
                  okText: t('common.confirm'),
                  cancelText: t('common.cancel'),
                  okButtonProps: { danger: true },
                  onOk: () => handleDelete(record),
                });
              },
            },
          ]}
          pagination={{
            pageSize: 8,
            showSizeChanger: true,
            pageSizeOptions: ['8', '15', '25'],
            showTotal: (total, range) => t('pages.questionLevels.showingFooter', { start: range[0], end: range[1], total }),
          }}
        />
      </div>

      {/* Create / Edit Slide-Over Drawer */}
      <Drawer
        title={
          editingLevel ? t('pages.questionLevels.editModalTitle') : t('pages.questionLevels.createModalTitle')
        }
        open={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        maskClosable={false}
        width={480}
        footer={
          <div className="d-flex items-center justify-between w-full">
            <div>
              {editingLevel && (
                <Button
                  danger
                  onClick={() => {
                    setIsModalOpen(false);
                    handleDelete(editingLevel);
                  }}
                >
                  {t('common.delete')}
                </Button>
              )}
            </div>
            <Space>
              <Button onClick={() => setIsModalOpen(false)} className="velica-btn-action">
                {t('common.cancel')}
              </Button>
              <Button
                type="primary"
                onClick={handleFormSubmit}
                className="velica-btn-primary"
              >
                {editingLevel ? t('common.save') : t('pages.questionLevels.createSubmitBtn')}
              </Button>
            </Space>
          </div>
        }
      >
        <Form form={form} layout="vertical" className="velica-drawer-form">
          <Form.Item
            name="name"
            label={t('pages.questionLevels.nameLabel')}
            rules={[{ required: true, message: t('pages.questionLevels.nameReq') }]}
          >
            <Input placeholder={t('pages.questionLevels.namePlaceholder')} />
          </Form.Item>

          <div className="velica-form-row">
            <Form.Item
              name="levelKey"
              label={t('pages.questionLevels.codeLabel')}
              rules={[{ required: true }]}
              className="velica-form-col-flex"
            >
              <Select
                options={QUESTION_DIFFICULTY_CATALOG.map((item) => ({
                  value: item.value,
                  label: `${item.value} — ${t(item.labelKey)}`,
                }))}
              />
            </Form.Item>

            <Form.Item
              name="weight"
              label={t('pages.questionLevels.weightLabel')}
              rules={[{ required: true }]}
              className="velica-form-col-fixed-md"
            >
              <InputNumber min={1} max={10} className="w-100" />
            </Form.Item>
          </div>

          <Form.Item name="description" label={t('pages.questionLevels.descLabel')}>
            <Input.TextArea rows={3} placeholder={t('pages.questionLevels.descPlaceholder')} />
          </Form.Item>
        </Form>
      </Drawer>
    </div>
  );
};
