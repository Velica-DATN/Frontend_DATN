import { SystemTooltip } from "../../../components/velica/SystemTooltip";
import { useI18n } from "../../../i18n/I18n";
import { StatusBadge } from '../../../components/velica/StatusBadge/StatusBadge';
import { useListViewState } from '../../../router/useListViewState';
import { RecordTable } from '../../../components/velica/RecordTable';
import React, { useState, useEffect } from 'react';
import {
  Button,
  Space,
  Typography,
  Drawer,
  Form,
  Input,
  Select,
  message,
  Tag,
  Segmented,
  Modal,
} from 'antd';
import {
  Edit,
  AlertTriangle,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { classService } from '../../../api/services';
import { useCurrentUser } from '../../../context/AuthContext';
import { ClassRoom, Syllabus } from '../../../interfaces/velica.interfaces';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';
import { FilterBar } from '../../../components/velica/FilterBar/FilterBar';
import { ActionMenu } from '../../../components/velica/ActionMenu';

const { Text } = Typography;

export const ClassList: React.FC = () => {
  const { t: translateUI, tError } = useI18n();
  const currentUser = useCurrentUser();
  const navigate = useNavigate();
  const [classes, setClasses] = useState<ClassRoom[]>([]);
  const [syllabi, setSyllabi] = useState<Syllabus[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useListViewState('search', '');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingClass, setEditingClass] = useState<ClassRoom | null>(null);
  const [page, setPage] = useListViewState('page', 1);
  const [pageSize, setPageSize] = useListViewState('pageSize', 8);

  const [form] = Form.useForm();

  const loadData = async () => {
    setLoading(true);
    const [clsList, sylList] = await Promise.all([
      classService.getAll(),
      classService.getSyllabi(),
    ]);
    setClasses(clsList);
    setSyllabi(sylList);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleOpenCreate = () => {
    setEditingClass(null);
    form.resetFields();
    setIsModalOpen(true);
  };

  const handleOpenEdit = (cls: ClassRoom) => {
    setEditingClass(cls);
    form.setFieldsValue({
      code: cls.code,
      name: cls.name,
      description: cls.description,
      term: cls.term,
      syllabusId: cls.syllabusId,
    });
    setIsModalOpen(true);
  };

  const handleFormSubmit = async () => {
    try {
      const values = await form.validateFields();
      const syl = syllabi.find((s) => s.id === values.syllabusId);

      if (editingClass) {
        await classService.updateClass(editingClass.id, {
          ...values,
          syllabusName: syl?.name,
        });
        message.success(translateUI("Cập nhật thông tin lớp học thành công!"));
      } else {
        await classService.createClass({
          ...values,
          teacherId: currentUser.id,
          teacherName: currentUser.fullName,
          syllabusName: syl?.name,
        });
        message.success(translateUI("Tạo lớp học phần mới thành công!"));
      }
      setIsModalOpen(false);
      loadData();
    } catch (cause) {
      if (cause && typeof cause === 'object' && 'errorFields' in cause) return;
      message.error(tError(cause, editingClass ? "Không thể cập nhật lớp học." : "Không thể tạo lớp học."));
    }
  };

  const [activeTab, setActiveTab] = useListViewState<'active' | 'archived'>('activeTab', 'active');

  const handleDelete = async (cls: ClassRoom) => {
    Modal.confirm({
      icon: null,
      title: translateUI('Lưu trữ lớp "{name}"?', { name: cls.name }),
      content: translateUI("Lớp sẽ chuyển sang danh sách lưu trữ và vẫn giữ lịch sử học tập."),
      okText: translateUI("Lưu trữ"), cancelText: translateUI("Hủy"),
      onOk: async () => {
        try {
          await classService.deleteClass(cls.id);
          loadData();
        } catch (cause) {
          message.error(tError(cause, "Không thể lưu trữ lớp."));
          throw cause;
        }
      },
    });
  };

  const handleRestore = async (cls: ClassRoom) => {
    await classService.restoreClass(cls.id);
    message.success(translateUI('Đã khôi phục lớp học "{code}" thành công!', { code: cls.code }));
    loadData();
  };

  const filteredClasses = classes
    .filter((c) => (activeTab === 'active' ? !c.isDeleted : !!c.isDeleted))
    .filter(
      (c) =>
        c.name.toLowerCase().includes(search.toLowerCase()) ||
        c.code.toLowerCase().includes(search.toLowerCase())
    );

  const columns = [
    {
      title: 'Mã lớp',
      dataIndex: 'code',
      key: 'code',
      width: 104,
      render: (code: string, record: ClassRoom) => (
        <Space>
          <Tag color="geekblue" className="font-semibold">{code}</Tag>
          {record.isDeleted && <StatusBadge status="ARCHIVED" size="sm" />}
        </Space>
      ),
    },
    {
      title: 'Tên lớp học phần',
      dataIndex: 'name',
      key: 'name',
      ellipsis: true,
      render: (name: string, record: ClassRoom) => (
        <div className="overflow-hidden min-w-0">
          <SystemTooltip title={name}><Button type="link" className="velica-cell-title p-0"
            onClick={() => navigate(ROUTE_PATHS.TEACHER.CLASS_DETAIL.replace(':id', record.id))}>{name}</Button></SystemTooltip>
          {record.description && (
            <SystemTooltip title={record.description}><Text type="secondary" className="velica-cell-desc text-truncate d-block">{record.description}</Text></SystemTooltip>
          )}
        </div>
      ),
    },
    {
      title: 'Đề cương môn học',
      dataIndex: 'syllabusName',
      key: 'syllabusName',
      width: 190,
      ellipsis: true,
      render: (name: string, record: ClassRoom) => name && record.syllabusId ? <SystemTooltip title={name}><Button type="link" className="velica-cell-title p-0"
        onClick={() => navigate(ROUTE_PATHS.TEACHER.SYLLABUS_DETAIL.replace(':id', record.syllabusId))}>{name}</Button></SystemTooltip>
        : <Text type="secondary">{translateUI("Chưa gán")}</Text>,
    },
    {
      title: 'Số sinh viên',
      dataIndex: 'memberCount',
      key: 'memberCount',
      width: 98,
      align: 'center' as const,
      render: (count: number) => <span>{count === 1 ? translateUI('1 sinh viên') : translateUI('{count} sinh viên', { count })}</span>,
    },
    {
      title: 'Thao tác', key: 'action', width: 108, align: 'right' as const,
      render: (_: unknown, record: ClassRoom) => record.isDeleted
        ? <Button size="small" onClick={() => void handleRestore(record)}>{translateUI("Khôi phục")}</Button>
        : <ActionMenu compact label={translateUI('Thao tác cho lớp {code}', { code: record.code })} items={[
          { key: 'analytics', label: translateUI("Xem phân tích lớp"), onClick: () => navigate(ROUTE_PATHS.TEACHER.CLASS_DETAIL.replace(':id', record.id) + '?tab=analytics') },
          { key: 'edit', label: translateUI("Sửa lớp"), onClick: () => handleOpenEdit(record) },
          { key: 'archive', label: translateUI("Lưu trữ lớp"), danger: true, onClick: () => void handleDelete(record) },
        ]} />,
    },
  ];

  return (
    <div className="animate-fade-in">
      {/* Modern Untitled UI Header */}
      <div className="velica-page-header">
        <div className="velica-page-header-start">
          <h1 className="velica-page-title">{translateUI("Lớp học phần")}</h1>
        </div>

        <div className="velica-page-header-end">
          <Button
            type="primary"
            onClick={handleOpenCreate}
            className="velica-btn-primary"
          >{translateUI("Tạo lớp")}</Button>
        </div>
      </div>

      {/* Filter and View Mode Switcher */}
      <div className="velica-filter-toolbar">
        <div className="velica-filter-search">
          <FilterBar initialSearch={search}
            placeholder={translateUI("Tìm theo tên lớp hoặc mã lớp...")}
            onSearchChange={(value) => { setSearch(value); setPage(1); }}
          />
        </div>

        {/* Status Tab & View mode toggle */}
        <div className="d-flex items-center gap-2 flex-wrap">
          <Segmented
            value={activeTab}
            onChange={(value) => { setActiveTab(value as 'active' | 'archived'); setPage(1); }}
            options={[
              { label: translateUI('Đang giảng dạy ({count})', { count: classes.filter((c) => !c.isDeleted).length }), value: 'active' },
              { label: translateUI('Đã lưu trữ ({count})', { count: classes.filter((c) => c.isDeleted).length }), value: 'archived' },
            ]}
          />
        </div>
      </div>

        <RecordTable
            dataSource={filteredClasses}
            columns={columns}
            rowKey="id"
            loading={loading}
            pagination={{
              current: page,
              pageSize: pageSize,
              showSizeChanger: true,
              pageSizeOptions: ['8', '15', '25', '50'],
              showTotal: (total, [first, last]) => translateUI('Hiển thị {first}–{last} / {total} lớp học', { first, last, total }),
              onChange: (p, ps) => {
                setPage(p);
                setPageSize(ps);
              },
            }}
            primaryColumn="name" tableLayout="fixed" scroll={{ x: 680 }}
          />

      {/* Drawer Create/Edit Class */}
      <Drawer
        title={
          <div>
            <div className="velica-drawer-title">
              {editingClass ? translateUI("Chỉnh sửa thông tin lớp") : translateUI("Tạo lớp học phần mới")}
            </div>
            <div className="velica-drawer-subtitle">
              {translateUI("Khai báo mã lớp và gắn kết đề cương môn học đào tạo.")}
            </div>
          </div>
        }
        open={isModalOpen}
        forceRender
        onClose={() => setIsModalOpen(false)}
        width={560}
        extra={
          <Space>
            <Button onClick={() => setIsModalOpen(false)}>{translateUI("Hủy")}</Button>
            <Button
              type="primary"
              onClick={handleFormSubmit}
              className="velica-btn-primary"
            >
              {editingClass ? translateUI("Lưu thay đổi") : translateUI("Tạo lớp")}
            </Button>
          </Space>
        }
      >
        {editingClass && (editingClass.memberCount > 0 || editingClass.assessmentCount > 0) && (
          <div className="p-3 bg-amber-50 border border-amber-200 rounded-3 mb-3 text-xs text-amber-900 leading-relaxed">
            <div className="font-bold d-flex items-center gap-1.5 mb-1 text-amber-950">
              <AlertTriangle size={14} className="text-amber-600" />
              {translateUI("Lưu ý nghiệp vụ khảo thí khi điều chỉnh lớp học:")}
            </div>
            {translateUI('Lớp có {students} sinh viên và {assessments} bài kiểm tra.', {
              students: editingClass.memberCount, assessments: editingClass.assessmentCount,
            })}{' '}
            {translateUI("Việc đổi Mã lớp hoặc Đề cương môn học (Syllabus) sẽ tác động trực tiếp đến phân quyền làm bài của sinh viên và ma trận chuẩn đầu ra CLO.")}
          </div>
        )}

        <Form form={form} layout="vertical" className="velica-drawer-form">
          <Form.Item
            name="code"
            label={translateUI("Mã lớp học phần")}
            rules={[{ required: true, message: translateUI("Vui lòng nhập mã lớp (vd: SE301.P01)") }]}
          >
            <Input placeholder="Vd: SE301.P01" />
          </Form.Item>

          <Form.Item
            name="name"
            label={translateUI("Tên lớp học phần")}
            rules={[{ required: true, message: translateUI("Vui lòng nhập tên lớp") }]}
          >
            <Input placeholder={translateUI("Vd: Kiến Trúc Phần Mềm - Nhóm 01")} />
          </Form.Item>

          <Form.Item
            name="syllabusId"
            label={translateUI("Đề cương môn học phụ trách")}
            rules={[{ required: true, message: translateUI("Vui lòng chọn đề cương") }]}
            extra={editingClass && editingClass.assessmentCount > 0
              ? translateUI("Không thể đổi đề cương khi lớp đã có bài đánh giá.")
              : undefined}
          >
            <Select
              placeholder={translateUI("Chọn đề cương môn học")}
              disabled={Boolean(editingClass && editingClass.assessmentCount > 0)}
            >
              {syllabi.map((s) => (
                <Select.Option key={s.id} value={s.id}>
                  {s.code} - {s.name}
                </Select.Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item name="description" label={translateUI("Mô tả / Ghi chú lớp")}>
            <Input.TextArea rows={3} placeholder={translateUI("Mô tả thông tin buổi học, phòng học, ghi chú...")} />
          </Form.Item>
        </Form>
      </Drawer>
    </div>
  );
};
