import { SystemTooltip } from "../../../components/velica/SystemTooltip";
import { useI18n } from "../../../i18n/I18n";
import { useListViewState } from '../../../router/useListViewState';
import React, { useState, useEffect } from 'react';
import { Alert, Button, Modal, Tag, Typography, message } from 'antd';
import { ActionMenu } from '../../../components/velica/ActionMenu';
import { RecordTable } from '../../../components/velica/RecordTable';
import { Link } from 'react-router-dom';
import { useNavigate } from 'react-router-dom';
import { classService } from '../../../api/services';
import { Syllabus } from '../../../interfaces/velica.interfaces';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';
import { FilterBar } from '../../../components/velica/FilterBar/FilterBar';

const { Text } = Typography;

export const SyllabusList: React.FC = () => {
  const { t: translateUI, tError } = useI18n();
  const navigate = useNavigate();
  const [syllabi, setSyllabi] = useState<Syllabus[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useListViewState('search', '');
  const [page, setPage] = useListViewState('page', 1);
  const [pageSize, setPageSize] = useListViewState('pageSize', 8);
  const [loadError, setLoadError] = useState(false);

  const loadData = async () => {
    setLoading(true);
    setLoadError(false);
    try {
      setSyllabi(await classService.getSyllabi());
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleOpenCreate = () => {
    navigate(ROUTE_PATHS.TEACHER.SYLLABUS_CREATE);
  };

  const handleOpenEdit = (syl: Syllabus) => {
    navigate(ROUTE_PATHS.TEACHER.SYLLABUS_EDIT.replace(':id', syl.id));
  };

  const handleDelete = async (id: string) => {
    try {
      await classService.deleteSyllabus(id);
      message.success(translateUI("Đã xóa đề cương."));
      await loadData();
    } catch (cause) {
      message.error(tError(cause, "Không thể xóa đề cương."));
    }
  };

  const filteredSyllabi = syllabi.filter(
    (s) =>
      s.name.toLowerCase().includes(search.toLowerCase()) ||
      s.code.toLowerCase().includes(search.toLowerCase())
  );

  const detailPath = (id: string) => ROUTE_PATHS.TEACHER.SYLLABUS_DETAIL.replace(':id', id);

  return (
    <div className="animate-fade-in">
      <header className="velica-page-header">
        <div className="velica-page-header-start">
          <h1 className="velica-page-title">{translateUI("Đề cương học phần")}</h1>
        </div>
        <div className="velica-page-header-end">
          <Button type="primary" onClick={handleOpenCreate}>{translateUI("Tạo đề cương")}</Button>
        </div>
      </header>
      <FilterBar
        initialSearch={search}
        placeholder={translateUI("Tìm theo mã hoặc tên đề cương")}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
      />
      {loadError && <Alert className="mb-3" type="error" message={translateUI("Không thể tải đề cương.")}
        action={<Button size="small" onClick={() => void loadData()}>{translateUI("Thử lại")}</Button>} />}
      <RecordTable<Syllabus>
        loading={loading}
        dataSource={filteredSyllabi}
        scroll={{ x: 610 }}
        pagination={{
          current: page,
          pageSize,
          showSizeChanger: true,
          hideOnSinglePage: false,
          pageSizeOptions: ['8', '15', '25', '50'],
          showTotal: (total, [first, last]) =>
            translateUI("Hiển thị {first}–{last} / {total} đề cương", { first, last, total }),
          onChange: (p, ps) => {
            setPage(p);
            setPageSize(ps);
          },
        }}
        columns={[
          { title: 'Đề cương', key: 'name', render: (_, item) => <>
            <SystemTooltip title={item.name}><Link className="velica-cell-title" to={detailPath(item.id)}>{item.name}</Link></SystemTooltip>
            <SystemTooltip title={item.code}><Text type="secondary" className="velica-cell-desc-single">{item.code}</Text></SystemTooltip>
          </> },
          { title: 'Chủ đề', width: 90, align: 'right', className: 'velica-table-number', dataIndex: 'lessonCount' },
          { title: 'Chuẩn đầu ra', width: 172, key: 'clo', render: (_, item) =>
            item.learningObjectives?.length ? <div className="d-flex flex-wrap gap-1">
              {item.learningObjectives.map((clo) => <Tag className="m-0" key={clo.id || clo.code}>{clo.code}</Tag>)}
            </div> : '—' },
          { title: 'Thao tác', key: 'actions', width: 88, align: 'right', render: (_, item) =>
            <ActionMenu compact label={translateUI("Thao tác đề cương {name}", { name: item.code })} items={[
              { key: 'edit', label: translateUI("Chỉnh sửa"), onClick: () => handleOpenEdit(item) },
              { key: 'delete', label: translateUI("Xóa đề cương"), danger: true, onClick: () => Modal.confirm({
                icon: null,
                title: translateUI("Xóa đề cương {code}?", { code: item.code }),
                content: translateUI("Đề cương đang được sử dụng có thể không đủ điều kiện xóa."),
                okText: translateUI("Xóa"), cancelText: translateUI("Hủy"), okButtonProps: { danger: true },
                onOk: () => handleDelete(item.id),
              }) },
            ]} /> },
        ]} />
    </div>
  );
};
