import { useListViewState } from '../../../router/useListViewState';
import { ActionMenu } from '../../../components/velica/ActionMenu';
import { RecordTable } from '../../../components/velica/RecordTable';
import React, { useState, useEffect } from 'react';
import {
  Button,
  Typography,
  Tag,
  Modal,
  message,
  Tooltip,
} from 'antd';
import {
  Award,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { questionService } from '../../../api/services';
import { Rubric } from '../../../interfaces/velica.interfaces';
import { FilterBar } from '../../../components/velica/FilterBar/FilterBar';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';

const { Title, Text } = Typography;

export const RubricList: React.FC = () => {
  const navigate = useNavigate();
  const [rubrics, setRubrics] = useState<Rubric[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useListViewState('search', '');

  const loadData = async () => {
    setLoading(true);
    const data = await questionService.getRubrics();
    setRubrics(data);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleDelete = async (id: string) => {
    await questionService.deleteRubric(id);
    message.success('Đã xóa Rubric thành công.');
    loadData();
  };

  const filteredRubrics = rubrics.filter(
    (r) =>
      r.title.toLowerCase().includes(search.toLowerCase()) ||
      r.description.toLowerCase().includes(search.toLowerCase())
  );

  const columns = [
    {
      title: 'Tên thang tiêu chí Rubric',
      dataIndex: 'title',
      key: 'title',
      ellipsis: true,
      render: (title: string, record: Rubric) => (
        <div className="overflow-hidden min-w-0">
          <span
            className="velica-cell-title cursor-pointer hover:text-brand-color transition-colors font-semibold"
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
      title: 'Số tiêu chí đánh giá',
      dataIndex: 'criteria',
      key: 'criteria',
      width: 116,
      render: (crit: Rubric['criteria']) => <span>{crit?.length || 0} tiêu chí</span>,
    },
    {
      title: 'Điểm tối đa',
      align: 'right' as const,
      className: 'velica-table-number',
      key: 'maxPoints',
      width: 100,
      render: (_: unknown, record: Rubric) => {
        const total = record.criteria?.reduce((acc, c) => acc + (c.maxPoints || 0), 0) || 0;
        return <Tag color="geekblue" className="font-semibold">{total} điểm</Tag>;
      },
    },
    {
      title: 'Ngày tạo',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 112,
      render: (date: string) => <span className="text-xs text-muted-color font-mono">{date.split('T')[0]}</span>,
    },
    {
      title: 'Thao tác',
      key: 'action',
      width: 84,
      fixed: 'right' as const,
      align: 'right' as const,
      render: (_: unknown, record: Rubric) => (
        <ActionMenu compact label={'Thao tác rubric ' + record.title} items={[
          { key: 'view', label: 'Xem chi tiết', onClick: () => navigate(ROUTE_PATHS.TEACHER.RUBRICS_DETAIL.replace(':id', record.id)) },
          { key: 'edit', label: 'Chỉnh sửa', onClick: () => navigate(ROUTE_PATHS.TEACHER.RUBRICS_EDIT.replace(':id', record.id)) },
          { key: 'delete', label: 'Xóa rubric', danger: true, onClick: () => Modal.confirm({
            icon: null,
            title: 'Xóa rubric?', content: 'Không thể hoàn tác sau khi xóa.',
            okText: 'Xóa', cancelText: 'Hủy', okButtonProps: { danger: true },
            onOk: () => handleDelete(record.id),
          }) },
        ]} />
      ),
    },
  ];

  return (
    <div className="animate-fade-in">
      <div className="velica-page-header">
        <div>
          <h1 className="velica-page-title">
            Quản lý Rubric Chấm Tự Luận
          </h1>
        </div>
        <Button
          type="primary"
          onClick={() => navigate(ROUTE_PATHS.TEACHER.RUBRICS_CREATE)}
          className="velica-btn-primary"
        >
          Tạo Rubric mới
        </Button>
      </div>

      <FilterBar initialSearch={search}
        placeholder="Tìm kiếm theo tên hoặc mô tả Rubric..."
        onSearchChange={setSearch}
      />

      <RecordTable
          dataSource={filteredRubrics}
          columns={columns}
          rowKey="id"
          loading={loading}
          pagination={{
            defaultPageSize: 8,
            showSizeChanger: true,
            pageSizeOptions: ['8', '15', '25'],
            showTotal: (total, range) => `Hiển thị ${range[0]}-${range[1]} / ${total} rubric`,
          }}
          scroll={{ x: 690 }}
        />
    </div>
  );
};
