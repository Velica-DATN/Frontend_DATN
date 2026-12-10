import { SystemTooltip } from "../../../components/velica/SystemTooltip";
import { useI18n } from "../../../i18n/I18n";
import { DetailHeading } from '../../../components/velica/DetailHeading';
import { RecordTable } from '../../../components/velica/RecordTable';
import React, { useState, useEffect } from 'react';
import { Typography, Button,  Drawer, Tag, Space } from 'antd';
import { MessageSquare, ShieldCheck, CheckCircle2, FileText, ArrowRight } from 'lucide-react';
import { gradingService } from '../../../api/services';
import { GradeAppeal } from '../../../interfaces/velica.interfaces';
import { StatusBadge } from '../../../components/velica/StatusBadge/StatusBadge';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';
import { APPEAL_STATUS } from '../../../constants/assessmentConstants';
import { GradeAppealModal } from '../../../components/velica/GradeAppealModal/GradeAppealModal';

const { Text } = Typography;

export const GradeReviews: React.FC = () => {
  const { t: translateUI } = useI18n();
  const [appeals, setAppeals] = useState<GradeAppeal[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedAppeal, setSelectedAppeal] = useState<GradeAppeal | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [appealModalOpen, setAppealModalOpen] = useState(false);

  useEffect(() => {
    const fetchAppeals = async () => {
      setLoading(true);
      const data = await gradingService.getAppeals();
      setAppeals(data);
      setLoading(false);
    };
    fetchAppeals();
  }, []);

  const handleOpenDetail = (appeal: GradeAppeal) => {
    setSelectedAppeal(appeal);
    setDrawerOpen(true);
  };

  const columns = [
    {
      title: 'Bài thi đề nghị phúc khảo',
      dataIndex: 'assessmentTitle',
      key: 'assessmentTitle',
      render: (title: string, record: GradeAppeal) => (
        <div>
          <Text strong className="velica-cell-title cursor-pointer hover-text-brand" onClick={() => handleOpenDetail(record)}>
            {title}
          </Text>
          <span className="velica-cell-desc d-block text-truncate">
            {translateUI("Thời gian nộp đơn:")} {record.createdAt.replace('T', ' ').slice(0, 16)}
          </span>
        </div>
      ),
    },
    {
      title: 'Điểm bài thi',
      key: 'score',
      width: 110,
      render: (_: unknown, record: GradeAppeal) => (
        <div>
          <div className="font-semibold text-primary-color text-xs">
            {record.currentScore} / {record.maxPoints} {translateUI('điểm')}
          </div>
          {record.updatedScore !== undefined && record.updatedScore !== record.currentScore && (
            <div className="d-flex items-center gap-1 mt-0.5">
              <span className="text-2xs text-muted-color">{translateUI('Sau phúc khảo:')}</span>
              <Tag color="green" className="m-0 text-2xs font-bold">
                {record.updatedScore} {translateUI('điểm')}
              </Tag>
            </div>
          )}
          {record.status === APPEAL_STATUS.APPROVED && (
            <div className="mt-1">
              <StatusBadge status="ADJUSTED" label={translateUI("Đã cập nhật bảng điểm")} size="sm" />
            </div>
          )}
        </div>
      ),
    },
    {
      title: 'Lý do phúc khảo của sinh viên',
      dataIndex: 'reason',
      key: 'reason',
      ellipsis: true,
      render: (reason: string, record: GradeAppeal) => (
        <SystemTooltip title={reason}>
          <span
            className="velica-cell-desc text-truncate d-block cursor-pointer"
            onClick={() => handleOpenDetail(record)}
          >
            {reason}
          </span>
        </SystemTooltip>
      ),
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      width: 116,
      render: (status: string) => <StatusBadge status={status} size="sm" />,
    },
    {
      title: 'Nhận xét từ Giảng viên',
      dataIndex: 'teacherResponse',
      key: 'teacherResponse',
      width: 176,
      ellipsis: true,
      render: (resp?: string, record?: GradeAppeal) => (
        <SystemTooltip title={resp || translateUI("Đang chờ giảng viên xem lại bài thi và chấm điểm...")}>
          <span
            className={`cursor-pointer text-truncate d-block ${
              resp ? 'velica-score-high font-semibold' : 'velica-cell-desc'
            }`}
            onClick={() => record && handleOpenDetail(record)}
          >
            {resp || translateUI("Chờ giảng viên chấm lại...")}
          </span>
        </SystemTooltip>
      ),
    },
    {
      title: 'Thao tác',
      key: 'action',
      width: 96,
      align: 'right' as const,
      render: (_: unknown, record: GradeAppeal) => (
        <Button
          size="small"
          onClick={() => handleOpenDetail(record)}
          className="velica-btn-action"
        >{translateUI("Chi tiết")}</Button>
      ),
    },
  ];

  return (
    <div className="animate-fade-in">
      <DetailHeading title={translateUI("Lịch sử phúc khảo")} currentLabel={translateUI("Phúc khảo")}
        parent={{ to: ROUTE_PATHS.STUDENT.ASSESSMENTS, label: 'Bài thi & kiểm tra' }}
        actions={<Button type="primary" onClick={() => setAppealModalOpen(true)}>{translateUI("Tạo đơn phúc khảo")}</Button>} />

        <RecordTable scroll={{ x: 744 }}
          dataSource={appeals}
          columns={columns}
          rowKey="id"
          loading={loading}
          pagination={{
            defaultPageSize: 8,
            showSizeChanger: true,
            pageSizeOptions: ['8', '15', '25'],
            showTotal: (total, [first, last]) => translateUI("Hiển thị {first}–{last} / {total} đơn phúc khảo", { first, last, total }),
          }}
          tableLayout="fixed"
        />

      {/* Detail Slide-over Drawer */}
      <Drawer
        title={
          <div className="d-flex items-center gap-2">
            <ShieldCheck size={18} className="text-brand-color" />
            <span className="font-bold">{translateUI("Chi tiết Đơn đề nghị Phúc khảo")}</span>
          </div>
        }
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        width="min(500px, 100vw)"
      >
        {selectedAppeal && (
          <div className="d-flex flex-col gap-3">
            {/* Header Card */}
            <div className="p-3 bg-light border rounded-3">
              <div className="d-flex justify-between items-center mb-2">
                <div>
                  <span className="badge bg-light-brand text-brand-color font-bold text-xs mb-1">
                    {selectedAppeal.assessmentTitle}
                  </span>
                  <div className="text-xs text-muted-color">
                    {translateUI("Thời gian gửi đơn:")} {selectedAppeal.createdAt.replace('T', ' ').slice(0, 16)}
                  </div>
                </div>
                <StatusBadge status={selectedAppeal.status} size="sm" />
              </div>

              <div className="d-flex items-center justify-between pt-2 border-top text-xs">
                <span>{translateUI("Điểm bài thi ban đầu:")}</span>
                <strong className="text-primary-color fs-14">
                  {selectedAppeal.currentScore} / {selectedAppeal.maxPoints} {translateUI("đ")}
                </strong>
              </div>

              {selectedAppeal.updatedScore !== undefined && (
                <div className="d-flex items-center justify-between pt-1.5 text-xs text-success-color font-bold">
                  <span>{translateUI("Điểm số sau chấm lại:")}</span>
                  <span className="fs-15 text-success">
                    {selectedAppeal.updatedScore} / {selectedAppeal.maxPoints} {translateUI("đ")}
                  </span>
                </div>
              )}
            </div>

            {selectedAppeal.status === APPEAL_STATUS.APPROVED && (
              <div className="p-2.5 bg-brand-light border border-brand-subtle rounded-2 text-2xs text-brand-color d-flex items-center gap-2">
                <ShieldCheck size={16} className="flex-shrink-0" />
                <span>
                  {translateUI('Điểm sau phúc khảo đã được cập nhật vào bảng điểm học phần và lưu trong nhật ký kiểm toán.')}
                </span>
              </div>
            )}

            {/* Student's Reason */}
            <div className="p-3 bg-white border rounded-3">
              <div className="d-flex items-center gap-2 text-xs font-bold text-secondary-color text-uppercase mb-1.5">
                <MessageSquare size={14} className="text-warning-color" />
                <span>{translateUI("Lý do đề nghị phúc khảo của Bạn:")}</span>
              </div>
              <div className="text-xs text-primary-color p-2.5 bg-light rounded-2 border lh-base">
                {selectedAppeal.reason}
              </div>
            </div>

            {/* Teacher Feedback & Remarks */}
            <div
              className={`p-3 border rounded-3 ${
                selectedAppeal.status === APPEAL_STATUS.APPROVED
                  ? 'bg-light-green border-success-subtle'
                  : selectedAppeal.status === APPEAL_STATUS.REJECTED
                  ? 'bg-light border-danger-subtle'
                  : 'bg-light border-light'
              }`}
            >
              <div className="d-flex items-center gap-2 text-xs font-bold text-uppercase mb-1">
                <CheckCircle2
                  size={14}
                  className={
                    selectedAppeal.status === APPEAL_STATUS.APPROVED
                      ? 'text-success-color'
                      : 'text-secondary-color'
                  }
                />
                <span
                  className={
                    selectedAppeal.status === APPEAL_STATUS.APPROVED
                      ? 'text-success-color'
                      : 'text-primary-color'
                  }
                >
                  {translateUI("Kết quả chấm lại & Nhận xét từ Giảng viên:")}
                </span>
              </div>

              <div className="text-xs text-primary-color p-2 bg-white rounded-2 border lh-base mt-2">
                {selectedAppeal.teacherResponse || (
                  <span className="text-muted-color italic">
                    {translateUI("Giảng viên đang tiếp nhận đơn và sẽ xem lại bài thi của bạn để chấm lại điểm số nếu cần thiết.")}
                  </span>
                )}
              </div>
            </div>
          </div>
        )}
      </Drawer>

      {/* Grade Appeal Creation Modal */}
      <GradeAppealModal
        open={appealModalOpen}
        onClose={() => setAppealModalOpen(false)}
        onSuccess={(newAppeal) => {
          setAppeals((prev) => [newAppeal, ...prev]);
          setAppealModalOpen(false);
        }}
      />
    </div>
  );
};
