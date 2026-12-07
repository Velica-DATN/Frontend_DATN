import React, { useState, useEffect } from 'react';
import {
  Button,
  Space,
  Typography,
  Tag,
  Popconfirm,
  Tooltip,
  Modal,
} from 'antd';
import { ActionTable as Table } from '@/components/velica/ActionTable/ActionTable';
import {
  Plus,
  Edit,
  Trash2,
  Eye,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { mockService } from '../../../api/mocks/mockService';
import { Rubric } from '../../../interfaces/velica.interfaces';
import { FilterBar } from '../../../components/velica/FilterBar/FilterBar';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';
import { PageBackBar } from '../../../components/velica/PageBackBar/PageBackBar';
import { notifySuccess, notifyError } from '../../../utils/notify';

const { Title, Text } = Typography;

export const RubricList: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [rubrics, setRubrics] = useState<Rubric[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const loadData = async () => {
    setLoading(true);
    const data = await mockService.getRubrics();
    setRubrics(data);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleDelete = async (id: string) => {
    try {
      await mockService.deleteRubric(id);
      notifySuccess(t('pages.rubrics.deleteSuccess'));
      loadData();
    } catch (err) {
      notifyError(err, t('pages.rubrics.deleteErr'));
    }
  };

  const filteredRubrics = rubrics.filter(
    (r) =>
      r.title.toLowerCase().includes(search.toLowerCase()) ||
      r.description.toLowerCase().includes(search.toLowerCase())
  );

  const columns = [
    {
      title: t('common.stt'),
      key: 'stt',
      width: 60,
      align: 'center' as const,
      render: (_: unknown, __: unknown, idx: number) => (
        <span className="font-semibold text-xs text-secondary-color">#{idx + 1}</span>
      ),
    },
    {
      title: t('pages.rubrics.colTitle'),
      dataIndex: 'title',
      key: 'title',
      ellipsis: true,
      render: (title: string, record: Rubric) => (
        <div className="overflow-hidden min-w-0">
          <span
            className="velica-cell-title text-truncate d-block cursor-pointer hover:text-brand-color transition-colors font-semibold"
            onClick={() => navigate(`/teacher/rubrics/${record.id}`)}
            title={title}
          >
            {title}
          </span>
          <span className="velica-cell-desc d-block text-truncate text-muted-color" title={record.description}>
            {record.description}
          </span>
        </div>
      ),
    },
    {
      title: t('pages.rubrics.colCriteriaCount'),
      dataIndex: 'criteria',
      key: 'criteria',
      width: 160,
      align: 'center' as const,
      render: (crit: Rubric['criteria']) => <span>{t('pages.rubrics.criteriaCount', { count: crit?.length || 0 })}</span>,
    },
    {
      title: t('pages.rubrics.colMaxPoints'),
      key: 'maxPoints',
      width: 130,
      align: 'center' as const,
      render: (_: unknown, record: Rubric) => {
        const total = record.criteria?.reduce((acc, c) => acc + (c.maxPoints || 0), 0) || 0;
        return <Tag color="geekblue" className="font-semibold">{t('pages.rubrics.pointsCount', { total })}</Tag>;
      },
    },
    {
      title: t('common.createdAt'),
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 120,
      render: (date: string) => <span className="text-xs text-muted-color font-mono">{date.split('T')[0]}</span>,
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 135,
      fixed: 'right' as const,
      align: 'center' as const,
      render: (_: unknown, record: Rubric) => (
        <Button
          size="small"
          onClick={() => navigate(`/teacher/rubrics/${record.id}/edit`)}
        >
          {t('common.edit')}
        </Button>
      ),
    },
  ];

  return (
    <div className="animate-fade-in">
      <PageBackBar
        fallbackTo={ROUTE_PATHS.TEACHER.ASSESSMENTS}
        extra={
          <Button
            type="primary"
            icon={<Plus size={16} />}
            onClick={() => navigate(ROUTE_PATHS.TEACHER.RUBRICS_CREATE)}
            className="velica-btn-primary"
          >
            {t('pages.rubrics.createBtn')}
          </Button>
        }
      />

      <div className="velica-page-header">
        <div>
          <Title level={4} className="velica-page-title">
            {t('pages.rubrics.title')}
          </Title>
        </div>
      </div>

      <FilterBar
        placeholder={t('pages.rubrics.searchPlaceholder')}
        onSearchChange={setSearch}
      />

      <div className="velica-table-container">
        <Table
          dataSource={filteredRubrics}
          columns={columns}
          rowKey="id"
          loading={loading}
          onRowView={(record) => navigate(`/teacher/rubrics/${record.id}`)}
          rowContextMenu={(record) => [
            {
              key: 'view',
              label: t('common.viewDetails'),
              onClick: () => navigate(`/teacher/rubrics/${record.id}`),
            },
            {
              key: 'edit',
              label: t('common.edit'),
              onClick: () => navigate(`/teacher/rubrics/${record.id}/edit`),
            },
            {
              key: 'delete',
              label: t('common.delete'),
              danger: true,
              dividerBefore: true,
              onClick: () => {
                Modal.confirm({
                  centered: true,
                  title: t('pages.rubrics.deleteConfirmTitle'),
                  content: t('pages.rubrics.deleteConfirmDesc'),
                  okText: t('common.delete'),
                  cancelText: t('common.cancel'),
                  okButtonProps: { danger: true },
                  onOk: () => handleDelete(record.id),
                });
              },
            },
          ]}
          pagination={{
            pageSize: 8,
            showSizeChanger: true,
            pageSizeOptions: ['8', '15', '25'],
            showTotal: (total, range) => t('pages.rubrics.showingFooter', { start: range[0], end: range[1], total }),
          }}
          scroll={{ x: 800 }}
        />
      </div>
    </div>
  );
};
