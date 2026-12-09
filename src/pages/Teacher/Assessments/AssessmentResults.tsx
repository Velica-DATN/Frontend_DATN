import React, { useState, useEffect, useCallback } from 'react';
import {
  Alert,
  Table,
  Button,
  Space,
  Typography,
  Row,
  Col,
  Tag,
  Drawer,
  Modal,
  Form,
  Input,
  InputNumber,
  message,
  Tooltip,
  Segmented,
} from 'antd';
import {
  Award,
  Edit,
  Eye,
  AlertTriangle,
  History,
} from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { assessmentService, gradingService } from '../../../api/services';
import { Assessment, Submission, GradeAppeal, GradeAuditLog } from '../../../interfaces/velica.interfaces';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';
import { StatCard } from '../../../components/velica/StatCard/StatCard';
import { ActionMenu } from '../../../components/velica/ActionMenu';
import { DetailHeading } from '../../../components/velica/DetailHeading';
import { FilterBar } from '../../../components/velica/FilterBar/FilterBar';

const { Title, Text } = Typography;

export const AssessmentResults: React.FC = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [assessment, setAssessment] = useState<Assessment | null>(null);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [appeals, setAppeals] = useState<GradeAppeal[]>([]);
  const [assessmentAudits, setAssessmentAudits] = useState<GradeAuditLog[]>([]);
  const [auditDrawerOpen, setAuditDrawerOpen] = useState(false);
  const [auditTypeFilter, setAuditTypeFilter] = useState<'ALL' | 'MANUAL' | 'APPEAL'>('ALL');
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [overrideDrawerOpen, setOverrideDrawerOpen] = useState(false);
  const [selectedSub, setSelectedSub] = useState<Submission | null>(null);
  const [viewSubDrawerOpen, setViewSubDrawerOpen] = useState(false);
  const [selectedViewSub, setSelectedViewSub] = useState<Submission | null>(null);

  const [form] = Form.useForm();

  const graded = submissions.filter((entry) => entry.gradingStatus === 'GRADED' && entry.score != null)
    .map((entry) => entry.score as number);
  const metric = (value: number) => graded.length ? `${value.toFixed(2)} / ${assessment?.maxScore ?? '—'}` : 'Chưa có điểm';

  const [readiness, setReadiness] = useState<Awaited<ReturnType<typeof gradingService.getReleaseReadiness>>>();
  const loadData = useCallback(async () => {
    if (!id) { setLoading(false); return; }
    setLoading(true);
    void gradingService.getReleaseReadiness(id).then(setReadiness).catch(() => setReadiness(undefined));
    const [asm, subs, appList, audits] = await Promise.all([
      assessmentService.getById(id),
      gradingService.getSubmissions(id),
      gradingService.getAppeals(id),
      gradingService.getGradeAuditLogs({ assessmentId: id }),
    ]);
    setAssessment(asm);
    setSubmissions(subs);
    setAppeals(appList);
    setAssessmentAudits(audits);
    setLoading(false);
  }, [id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Backlog Domain 3 Item 12: Confirm official results
  const handleConfirmOfficial = () => {
    Modal.confirm({
      title: 'Xác nhận & Công bố Điểm chính thức?',
      content: 'Sau khi chốt điểm chính thức, sinh viên có thể xem điểm và nộp đơn phúc khảo nếu có thắc mắc.',
      okText: 'Chốt điểm',
      cancelText: 'Hủy',
      okButtonProps: { style: { backgroundColor: '#10B981', borderColor: '#10B981', borderRadius: '8px' } },
      cancelButtonProps: { style: { borderRadius: '8px' } },
      onOk: async () => {
        if (!id) return;
        try {
          setAssessment(await gradingService.publishGrades(id));
          message.success('Đã công bố điểm chính thức.');
        } catch (error) {
          message.error(error instanceof Error ? error.message : 'Không thể công bố điểm.');
          throw error;
        }
      },
    });
  };

  // Backlog Domain 3 Item 13: Override Student Grade
  const handleOpenOverride = (sub: Submission) => {
    setSelectedSub(sub);
    form.setFieldsValue({
      newScore: sub.score || 0,
      reason: '',
    });
    setOverrideDrawerOpen(true);
  };

  const handleSaveOverride = async () => {
    try {
      const values = await form.validateFields();
      if (!selectedSub) return;

      const trimmedReason = values.reason?.trim();
      if (!trimmedReason || trimmedReason.length < 5) {
        message.error('Vui lòng nêu rõ lý do điều chỉnh điểm (tối thiểu 5 ký tự) phục vụ lưu vết Audit Log!');
        return;
      }

      await gradingService.overrideGrade(selectedSub.id, values.newScore, trimmedReason);
      message.success(`Đã cập nhật lại điểm cho sinh viên ${selectedSub.studentName} thành ${values.newScore} điểm.`);
      setOverrideDrawerOpen(false);
      loadData();
    } catch {
      // form error
    }
  };

  const filteredSubmissions = submissions.filter((s) =>
    s.studentName.toLowerCase().includes(search.toLowerCase())
  );

  const columns = [
    {
      title: 'STT',
      key: 'stt',
      width: 60,
      align: 'center' as const,
      render: (_: unknown, __: unknown, idx: number) => (
        <span className="font-semibold text-xs text-secondary-color">#{idx + 1}</span>
      ),
    },
    {
      title: 'Sinh viên',
      dataIndex: 'studentName',
      key: 'studentName',
      ellipsis: true,
      render: (name: string, record: Submission) => {
        const studentAppeal = appeals.find(
          (a) => a.submissionId === record.id || a.studentName === record.studentName
        );
        return (
          <div style={{ maxWidth: 260 }}>
            <div className="d-flex items-center gap-1.5 flex-wrap">
              <Tooltip title={name}>
                <Text strong className="velica-cell-title text-truncate d-inline-block" style={{ maxWidth: 180 }}>
                  {name}
                </Text>
              </Tooltip>
              {studentAppeal && (
                <Tooltip title={`Có đơn phúc khảo: "${studentAppeal.reason}"`}>
                  <Tag
                    color="purple"
                    className="m-0 text-2xs font-bold cursor-pointer"
                    onClick={() =>
                      navigate(
                        `/teacher/submissions/${record.id}/grading?appealId=${studentAppeal.id}`
                      )
                    }
                  >
                    Có đơn phúc khảo
                  </Tag>
                </Tooltip>
              )}
            </div>
            <Text type="secondary" className="velica-cell-desc text-truncate d-block">
              Thời gian nộp: {record.submittedAt}
            </Text>
          </div>
        );
      },
    },
    {
      title: 'Tình trạng nộp',
      dataIndex: 'isLate',
      key: 'isLate',
      render: (isLate: boolean) =>
        isLate ? <Tag color="warning" className="rounded-2">Nộp muộn (-10%)</Tag> : <Tag color="success" className="rounded-2">Đúng giờ</Tag>,
    },
    {
      title: 'Vi phạm phòng thi',
      dataIndex: 'violationCount',
      key: 'violationCount',
      render: (v: number) =>
        v > 0 ? (
          <Tooltip title={`${v} lần ghi nhận rời tab thi hoặc thoát toàn màn hình (Proctoring Log)`}>
            <Tag color="error" className="rounded-2 cursor-pointer d-inline-flex items-center gap-1">
              <AlertTriangle size={12} /> {v} lần
            </Tag>
          </Tooltip>
        ) : (
          <span className="text-muted-color">0 lần</span>
        ),
    },
    {
      title: 'Điểm số chính thức',
      dataIndex: 'score',
      key: 'score',
      render: (score: number | null, record: Submission) => {
        const hasOverride = record.isOverridden || assessmentAudits.some((a) => a.submissionId === record.id);
        return (
          <div className="d-flex items-center gap-1.5 flex-wrap">
            <span className={score !== null ? 'font-bold text-base text-success-color' : 'font-bold text-base text-warning-color'}>
              {score !== null ? `${score} / ${record.maxScore}` : 'Chưa có điểm'}
            </span>
            {hasOverride && (
              <Tooltip title="Điểm số đã từng được điều chỉnh bởi Giảng viên">
                <Tag color="purple" icon={<History size={11} className="inline me-0.5" />} className="m-0 text-2xs cursor-pointer" onClick={() => setAuditDrawerOpen(true)}>
                  Đã điều chỉnh
                </Tag>
              </Tooltip>
            )}
          </div>
        );
      },
    },
    {
      title: 'Thao tác',
      key: 'action',
      width: 245,
      fixed: 'right' as const,
      align: 'right' as const,
      render: (_: unknown, record: Submission) => {
        const studentAppeal = appeals.find(
          (a) => a.submissionId === record.id || a.studentName === record.studentName
        );
        return (
          <Space size={6}>
            <Button
              type="text"
              icon={<Eye size={15} className="text-brand-color" />}
              onClick={() => {
                navigate(
                  `/teacher/submissions/${record.id}/grading${studentAppeal ? `?appealId=${studentAppeal.id}` : ''}`
                );
              }}
              className="text-brand-color font-medium"
            >
              Xem bài làm
            </Button>
            {studentAppeal ? (
              <Button
                type="text"
                icon={<Award size={15} className="text-amber-600" />}
                onClick={() => {
                  navigate(
                    `/teacher/submissions/${record.id}/grading?appealId=${studentAppeal.id}`
                  );
                }}
                className="text-amber-600 font-bold"
              >
                Chấm phúc khảo
              </Button>
            ) : (
              <Button
                type="text"
                icon={<Edit size={15} className="text-secondary-color" />}
                onClick={() => handleOpenOverride(record)}
                className="text-secondary-color font-medium"
              >
                Điều chỉnh
              </Button>
            )}
          </Space>
        );
      },
    },
  ];

  // UC-GRD-07: Export Assessment Gradebook
  const handleExportGradebook = () => {
    const csvContent =
      '\uFEFF' +
      'Mã Sinh Viên,Họ và Tên,Thời Gian Nộp,Trạng Thái Nộp,Số Lần Vi Phạm,Điểm Số,Điểm Tối Đa\n' +
      submissions
        .map(
          (s) =>
            `"${s.studentId}","${s.studentName}","${s.submittedAt}","${s.isLate ? 'Nộp muộn' : 'Đúng giờ'}","${s.violationCount || 0}","${s.score ?? 'Chưa chấm'}","${s.maxScore}"`
        )
        .join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `Bang_Diem_${assessment?.title || 'Ky_Thi'}_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    message.success('Đã xuất bảng điểm CSV.');
  };

  return (
    <div className="animate-fade-in">
      <DetailHeading title={assessment ? assessment.title : "Kết quả đề thi"}
        backTo={ROUTE_PATHS.TEACHER.ASSESSMENTS} backLabel="Về danh sách đề"
        metadata={<Tag color={assessment?.gradesPublishedAt ? "success" : "default"}>
          {assessment?.gradesPublishedAt ? 'Đã công bố điểm' : 'Chưa công bố điểm'}
        </Tag>}
        actions={assessment && <>
          <ActionMenu items={[
            { key: 'appeals', label: appeals.length ? 'Xem phúc khảo (' + appeals.length + ')' : 'Xem phúc khảo',
              onClick: () => navigate(ROUTE_PATHS.TEACHER.ASSESSMENT_APPEALS.replace(':id', assessment.id)) },
            { key: 'analysis', label: 'Phân tích câu hỏi', disabled: !assessment.gradesPublishedAt,
              onClick: () => navigate(ROUTE_PATHS.TEACHER.QUESTION_ANALYSIS.replace(':id', assessment.id)) },
            { key: 'export', label: 'Xuất bảng điểm CSV', onClick: handleExportGradebook },
            { key: 'audit', label: 'Xem lịch sử điểm', onClick: () => setAuditDrawerOpen(true) },
          ]} />
          {readiness && !assessment.gradesPublishedAt && !readiness.open && !readiness.locked && !readiness.draft && !readiness.ungraded &&
            <Button type="primary" onClick={handleConfirmOfficial}>Công bố điểm</Button>}
        </>} />
      {readiness && !assessment?.gradesPublishedAt && (readiness.open || readiness.locked || readiness.draft || readiness.ungraded > 0) && (
        <Alert className="mb-3" showIcon type="warning" message="Chưa thể công bố điểm"
          description={<ul className="mb-0">
            {readiness.draft && <li>Đề thi chưa được xuất bản.</li>}
            {readiness.open && <li>Ca thi chưa kết thúc.</li>}
            {readiness.locked && <li>Sổ điểm lớp đang khóa.</li>}
            {readiness.ungraded > 0 && <li>Còn {readiness.ungraded} bài chưa chấm. <Button type="link" onClick={() =>
              navigate(ROUTE_PATHS.TEACHER.ASSESSMENT_GRADING.replace(':id', id ?? ''))}>Mở hàng chờ chấm</Button></li>}
          </ul>} />
      )}
      {/* Result Metrics */}
      <Row gutter={[16, 16]} className="mb-4">
        <Col xs={24} sm={6}>
          <StatCard
            title="Điểm trung bình bài thi"
            value={metric(graded.reduce((sum, score) => sum + score, 0) / graded.length)}
            icon={<Award size={20} />}
          />
        </Col>
        <Col xs={24} sm={6}>
          <StatCard
            title="Điểm cao nhất"
            value={metric(Math.max(...graded))}
          />
        </Col>
        <Col xs={24} sm={6}>
          <StatCard
            title="Điểm thấp nhất"
            value={metric(Math.min(...graded))}
          />
        </Col>
        <Col xs={24} sm={6}>
          <StatCard
            title="Số bài đã hoàn thành"
            value={`${submissions.length} bài`}
          />
        </Col>
      </Row>

      <FilterBar
        placeholder="Tìm kiếm theo tên sinh viên..."
        onSearchChange={setSearch}
      />

      <div className="velica-table-container">
        <Table
          dataSource={filteredSubmissions}
          columns={columns}
          rowKey="id"
          loading={loading}
          pagination={{
            pageSize: 8,
            showSizeChanger: true,
            pageSizeOptions: ['8', '15', '25', '50'],
            showTotal: (total, range) => `Hiển thị ${range[0]}-${range[1]} / ${total} bài nộp`,
          }}
          scroll={{ x: 'max-content' }}
        />
      </div>

      {/* Override Grade Drawer (Domain 3 Item 13) */}
      <Drawer
        title={`Điều chỉnh điểm sinh viên: ${selectedSub?.studentName}`}
        open={overrideDrawerOpen}
        onClose={() => setOverrideDrawerOpen(false)}
        width={480}
        extra={
          <Space>
            <Button onClick={() => setOverrideDrawerOpen(false)}>
              Hủy
            </Button>
            <Button
              type="primary"
              onClick={handleSaveOverride}
              className="velica-btn-primary"
            >
              Cập nhật điểm mới
            </Button>
          </Space>
        }
      >
        <Form form={form} layout="vertical" className="velica-drawer-form">
          <div className="velica-clo-card mb-3">
            <Text type="secondary">Điểm số hiện tại:</Text>{' '}
            <Text strong className="text-brand-color font-bold text-base">
              {selectedSub?.score} / {selectedSub?.maxScore} điểm
            </Text>
          </div>

          <Form.Item
            name="newScore"
            label="Điểm số điều chỉnh mới"
            rules={[
              { required: true, message: 'Vui lòng nhập điểm mới' },
              { type: 'number', min: 0, max: selectedSub?.maxScore || 10, message: `Điểm phải nằm trong khoảng từ 0 đến ${selectedSub?.maxScore || 10}đ` },
            ]}
          >
            <InputNumber min={0} max={selectedSub?.maxScore || 10} step={0.25} className="w-100" />
          </Form.Item>

          <Form.Item
            name="reason"
            label="Lý do điều chỉnh điểm (Bắt buộc theo chuẩn Audit Log)"
            rules={[{ required: true, message: 'Vui lòng nhập lý do cụ thể' }]}
          >
            <Input.TextArea
              rows={4}
              placeholder="Vd: Phúc khảo tiêu chí 2 rubric tự luận, sinh viên giải trình bổ sung sơ đồ hợp lệ..."
            />
          </Form.Item>
        </Form>
      </Drawer>

      {/* View Full Student Submission Drawer */}
      <Drawer
        title={
          <div>
            <div className="velica-drawer-title">
              Bài làm Khảo thí: {selectedViewSub?.studentName}
            </div>
            <div className="velica-drawer-subtitle">
              Nộp lúc: {selectedViewSub?.submittedAt} • Điểm: <strong>{selectedViewSub?.score !== null ? `${selectedViewSub?.score} / ${selectedViewSub?.maxScore} đ` : 'Chờ chấm tự luận'}</strong>
            </div>
          </div>
        }
        open={viewSubDrawerOpen}
        onClose={() => setViewSubDrawerOpen(false)}
        width={640}
        extra={
          <Space>
            {selectedViewSub && (
              <Button
                type="primary"
                icon={<Edit size={14} />}
                onClick={() => {
                  handleOpenOverride(selectedViewSub);
                }}
                className="velica-btn-primary"
              >
                Điều chỉnh điểm
              </Button>
            )}
            <Button onClick={() => setViewSubDrawerOpen(false)}>Đóng</Button>
          </Space>
        }
      >
        {selectedViewSub && (
          <div>
            {/* Overview Summary Box */}
            <div className="p-3 bg-muted rounded-2 border mb-4">
              <Row gutter={[12, 12]}>
                <Col span={8}>
                  <div className="text-xs text-muted-color">Điểm chính thức:</div>
                  <div className="velica-score-high text-lg font-bold">
                    {selectedViewSub.score !== null ? `${selectedViewSub.score} / ${selectedViewSub.maxScore} đ` : 'Chờ chấm'}
                  </div>
                </Col>
                <Col span={8}>
                  <div className="text-xs text-muted-color">Tình trạng nộp:</div>
                  <div className="font-semibold text-xs mt-1">
                    {selectedViewSub.isLate ? (
                      <Tag color="warning">Nộp muộn (-10%)</Tag>
                    ) : (
                      <Tag color="success">Đúng giờ</Tag>
                    )}
                  </div>
                </Col>
                <Col span={8}>
                  <div className="text-xs text-muted-color">Cảnh báo vi phạm:</div>
                  <div className="font-semibold text-xs mt-1">
                    {selectedViewSub.violationCount > 0 ? (
                      <Tag color="error">{selectedViewSub.violationCount} lần rời tab</Tag>
                    ) : (
                      <Tag color="green">0 vi phạm</Tag>
                    )}
                  </div>
                </Col>
              </Row>
            </div>

            {/* Questions Breakdown */}
            <h4 className="text-sm font-bold text-primary-color mb-3">
              Chi tiết câu trả lời & Điểm thành phần ({selectedViewSub.answers?.length || 0} câu):
            </h4>

            {selectedViewSub.answers?.map((ans, idx) => (
              <div key={ans.questionId} className="p-3 border rounded-2 mb-3 bg-white shadow-2xs">
                <div className="d-flex items-center justify-between mb-2">
                  <div className="d-flex items-center gap-2">
                    <span className="font-bold text-xs text-brand-color">
                      Câu #{idx + 1}
                    </span>
                    <Tag color={ans.questionType === 'ESSAY' ? 'orange' : 'blue'} className="text-xs">
                      {ans.questionType === 'ESSAY' ? 'Tự luận' : 'Trắc nghiệm'}
                    </Tag>
                  </div>
                  <span className="velica-score-high text-xs font-bold">
                    {ans.pointsAwarded !== null && ans.pointsAwarded !== undefined
                      ? `${ans.pointsAwarded} / ${ans.maxPoints} đ`
                      : `Chờ chấm / ${ans.maxPoints} đ`}
                  </span>
                </div>

                <div className="text-xs font-medium text-primary-color mb-2">
                  {ans.questionContent || 'Nội dung câu hỏi khảo thí'}
                </div>

                <div className="p-3 bg-white border rounded-2 text-xs mb-2 shadow-2xs">
                  <div className="text-muted-color font-semibold mb-1">Câu trả lời của sinh viên:</div>
                  <div
                    className="font-medium text-primary-color"
                    style={{
                      whiteSpace: 'pre-wrap',
                      wordBreak: 'break-word',
                      overflowWrap: 'break-word',
                      lineHeight: 1.8,
                    }}
                  >
                    {typeof ans.studentAnswer === 'string' ? ans.studentAnswer : JSON.stringify(ans.studentAnswer)}
                  </div>
                </div>

                {ans.feedback && (
                  <div className="text-xs text-secondary-color bg-warning-bg p-2 rounded-1 border-warning-border">
                    <strong>Lời phê của Giảng viên:</strong> {ans.feedback}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Drawer>

      {/* Assessment Grade Audit Log Drawer */}
      <Drawer
        title={
          <div className="d-flex items-center gap-2">
            <History size={18} className="text-purple" />
            <div>
              <div className="velica-drawer-title">Nhật Ký Điều Chỉnh Điểm Bài Thi</div>
              <div className="velica-drawer-subtitle">
                Đề thi: {assessment?.title || 'Kiểm Tra Giữa Kỳ'} • Lưu vết minh bạch theo chuẩn khảo thí.
              </div>
            </div>
          </div>
        }
        open={auditDrawerOpen}
        onClose={() => setAuditDrawerOpen(false)}
        width={780}
      >
        <div className="mb-3 d-flex items-center justify-between flex-wrap gap-2">
          <Segmented
            value={auditTypeFilter}
            onChange={(val) => setAuditTypeFilter(val as 'ALL' | 'MANUAL' | 'APPEAL')}
            options={[
              { label: `Tất cả (${assessmentAudits.length})`, value: 'ALL' },
              {
                label: `Sửa trực tiếp (${assessmentAudits.filter((a) => (a.type || 'MANUAL') === 'MANUAL').length})`,
                value: 'MANUAL',
              },
              {
                label: `Phúc khảo (${assessmentAudits.filter((a) => a.type === 'APPEAL').length})`,
                value: 'APPEAL',
              },
            ]}
          />
        </div>

        <Table
          dataSource={assessmentAudits.filter((log) => {
            if (auditTypeFilter !== 'ALL') {
              const currentType = log.type || 'MANUAL';
              if (currentType !== auditTypeFilter) {
                return false;
              }
            }
            return true;
          })}
          rowKey="id"
          pagination={{ pageSize: 8, showSizeChanger: true }}
          columns={[
            {
              title: 'STT',
              key: 'stt',
              width: 55,
              align: 'center' as const,
              render: (_: unknown, __: unknown, idx: number) => (
                <span className="font-semibold text-xs text-muted-color">#{idx + 1}</span>
              ),
            },
            {
              title: 'Thời gian',
              dataIndex: 'timestamp',
              key: 'timestamp',
              width: 130,
              render: (ts: string) => (
                <div className="text-xs">
                  <div className="font-semibold text-dark">{new Date(ts).toLocaleDateString('vi-VN')}</div>
                  <div className="text-muted-color">{new Date(ts).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}</div>
                </div>
              ),
            },
            {
              title: 'Hình thức',
              key: 'type',
              width: 125,
              render: (_: unknown, r: GradeAuditLog) => (
                <div>
                  {r.type === 'APPEAL' ? (
                    <div>
                      <Tag color="purple" className="m-0 font-semibold text-2xs">
                        Phúc khảo
                      </Tag>
                      {r.appealId && (
                        <div className="font-mono text-2xs text-muted-color mt-0.5">
                          {r.appealId}
                        </div>
                      )}
                    </div>
                  ) : (
                    <Tag color="blue" className="m-0 font-semibold text-2xs">
                      Sửa trực tiếp
                    </Tag>
                  )}
                </div>
              ),
            },
            {
              title: 'Sinh viên',
              key: 'student',
              width: 170,
              render: (_: unknown, r: GradeAuditLog) => (
                <div>
                  <div className="font-semibold text-xs text-dark">{r.studentName}</div>
                </div>
              ),
            },
            {
              title: 'Biến động điểm',
              key: 'scores',
              width: 130,
              align: 'center' as const,
              render: (_: unknown, r: GradeAuditLog) => (
                <div className="text-xs">
                  <del className="text-muted-color">{r.oldScore !== null ? `${r.oldScore}đ` : '—'}</del>
                  {' ➔ '}
                  <strong className="text-success">{r.newScore}đ</strong>
                </div>
              ),
            },
            {
              title: 'Giảng viên & Lý do điều chỉnh',
              key: 'reason',
              render: (_: unknown, r: GradeAuditLog) => (
                <div className="text-xs">
                  <div className="text-2xs text-muted-color mb-0.5">
                    Người thực hiện: <strong className="text-dark">{r.changedBy}</strong>
                  </div>
                  <div className="text-secondary-color">
                    <em>"{r.reason}"</em>
                  </div>
                </div>
              ),
            },
          ]}
        />
      </Drawer>
    </div>
  );
};
