import { useI18n, useLocalizedError } from "../../../i18n/I18n";
import { useListViewState } from '../../../router/useListViewState';
import { useEffect, useState } from 'react';
import { Alert, Button, Form, Input, Modal, Typography, message } from 'antd';
import { Link } from 'react-router-dom';
import { classService } from '../../../api/services';
import { ActionMenu } from '../../../components/velica/ActionMenu';
import { FilterBar } from '../../../components/velica/FilterBar/FilterBar';
import { RecordTable } from '../../../components/velica/RecordTable';
import type { ClassRoom } from '../../../interfaces/velica.interfaces';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';
import { useNavigate } from 'react-router-dom';

export const StudentClasses = () => {
  const { t: translateUI } = useI18n();
  const navigate = useNavigate();
  const [classes, setClasses] = useState<ClassRoom[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [search, setSearch] = useListViewState('search', '');
  const [joinOpen, setJoinOpen] = useState(false);
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useLocalizedError();
  const [form] = Form.useForm<{ code: string }>();

  const load = async () => {
    setLoading(true);
    setLoadError(false);
    try { setClasses(await classService.getForStudent()); }
    catch { setLoadError(true); }
    finally { setLoading(false); }
  };

  useEffect(() => { void load(); }, []);

  const join = async ({ code }: { code: string }) => {
    setJoining(true);
    setJoinError('');
    try {
      const classroom = await classService.joinByCode(code.trim());
      setClasses((current) => current.some((item) => item.id === classroom.id) ? current : [...current, classroom]);
      setJoinOpen(false);
      message.success(translateUI("Đã tham gia lớp học."));
      await load();
    } catch (error) {
      setJoinError(error, "Không thể tham gia lớp.");
    } finally { setJoining(false); }
  };

  const classPath = (id: string) => ROUTE_PATHS.STUDENT.CLASS_DETAIL.replace(':id', id);
  const visible = classes.filter((item) =>
    [item.name, item.code, item.teacherName].some((value) => value?.toLowerCase().includes(search.trim().toLowerCase())));

  return <div className="animate-fade-in">
    <header className="velica-page-header">
      <div className="velica-page-header-start"><h1 className="velica-page-title">{translateUI("Lớp học của tôi")}</h1></div>
      <div className="velica-page-header-end">
        <Button type="primary" onClick={() => {
          form.resetFields();
          setJoinError('');
          setJoinOpen(true);
        }}>{translateUI("Tham gia bằng mã")}</Button>
      </div>
    </header>
    <FilterBar initialSearch={search} placeholder={translateUI("Tìm theo tên lớp, mã lớp hoặc giảng viên")} onSearchChange={setSearch} />
    {loadError && <Alert type="error" className="mb-3" message={translateUI("Không thể tải danh sách lớp.")}
      action={<Button size="small" onClick={() => void load()}>{translateUI("Thử lại")}</Button>} />}
    <RecordTable<ClassRoom> loading={loading} dataSource={visible} scroll={{ x: 640 }} columns={[
      { title: 'Lớp học', key: 'name', render: (_, item) => <>
        <Link className="velica-cell-title" to={classPath(item.id)}>{item.name}</Link>
        <Typography.Text type="secondary" className="d-block">{item.code}</Typography.Text>
      </> },
      { title: 'Giảng viên', dataIndex: 'teacherName', width: 150 },
      { title: 'Đề cương', dataIndex: 'syllabusName', width: 172 },
      { title: 'Thao tác', key: 'actions', width: 96, align: 'right', render: (_, item) =>
        <ActionMenu compact label={translateUI("Thao tác lớp {name}", { name: item.code })} items={[
          { key: 'assessments', label: translateUI("Bài kiểm tra"), onClick: () => navigate(classPath(item.id) + '?tab=assessments') },
          { key: 'gradebook', label: translateUI("Bảng điểm môn học"), onClick: () => navigate(classPath(item.id) + '?tab=gradebook') },
        ]} /> },
    ]} />
    <Modal title={translateUI("Tham gia lớp bằng mã")} open={joinOpen} forceRender onCancel={() => { if (!joining) setJoinOpen(false); }}
      onOk={() => form.submit()} confirmLoading={joining} okText={translateUI("Tham gia")} cancelText={translateUI("Hủy")}>
      <Form form={form} layout="vertical" onFinish={join} disabled={joining} onValuesChange={() => setJoinError('')}>
        <Form.Item name="code" label={translateUI("Mã lớp do giảng viên cung cấp")}
          rules={[{ required: true, whitespace: true, message: translateUI("Nhập mã lớp.") }]}
          validateStatus={joinError ? 'error' : undefined} help={joinError || undefined}>
          <Input autoComplete="off" maxLength={7} placeholder="Vd: AB12CD3" style={{ textTransform: 'uppercase' }} />
        </Form.Item>
      </Form>
    </Modal>
  </div>;
};
