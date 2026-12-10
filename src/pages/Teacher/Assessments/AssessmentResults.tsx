import { useListViewState } from '../../../router/useListViewState';
import { RecordTable } from '../../../components/velica/RecordTable';
import React, { useState, useEffect, useCallback } from 'react';
import {
  Alert,
  Button,
  Space,
  Typography,
  Row,
  Col,
  Tag,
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
  AlertTriangle,
} from 'lucide-react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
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
  const [params, setParams] = useSearchParams();
  const auditOpen = params.get('view') === 'audit';
  const openAudit = () => setParams((current) => {
    const next = new URLSearchParams(current);
    next.set('view', 'audit');
    return next;
  });
  const resultsParams = new URLSearchParams(params);
  resultsParams.delete('view');
  const resultsPath = ROUTE_PATHS.TEACHER.ASSESSMENT_RESULTS.replace(':id', id ?? '') +
    (resultsParams.size ? '?' + resultsParams.toString() : '');
  const [auditTypeFilter, setAuditTypeFilter] = useListViewState<'ALL' | 'MANUAL' | 'APPEAL'>('auditTypeFilter', 'ALL');
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useListViewState('search', '');
  const [overrideOpen, setOverrideOpen] = useState(false);
  const [overrideSaving, setOverrideSaving] = useState(false);
  const [selectedSub, setSelectedSub] = useState<Submission | null>(null);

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
    setOverrideOpen(true);
  };

  const handleSaveOverride = async () => {
    if (!selectedSub || overrideSaving) return;
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    const trimmedReason = values.reason.trim();
    if (trimmedReason.length < 5) {
      form.setFields([{ name: 'reason', errors: ['Nhập lý do điều chỉnh có ít nhất 5 ký tự.'] }]);
      return;
    }
    setOverrideSaving(true);
    try {
      await gradingService.overrideGrade(selectedSub.id, values.newScore, trimmedReason);
      message.success('Đã cập nhật điểm.');
      setOverrideOpen(false);
      void loadData();
    } catch (cause) {
      message.error(cause instanceof Error ? cause.message : 'Không thể cập nhật điểm.');
    } finally {
      setOverrideSaving(false);
    }
  };

  const filteredSubmissions = submissions.filter((s) =>
    s.studentName.toLowerCase().includes(search.toLowerCase())
  );

  const columns = [
    {
      title: 'Sinh viên',
      dataIndex: 'studentName',
      key: 'studentName',
      ellipsis: true,
      render: (name: string, record: Submission) => {
        const studentAppeal = appeals.find(
          (a) => a.submissionId === record.id
        );
        return (
          <div>
            <div className="d-flex items-center gap-1.5 flex-wrap">
              <Tooltip title={name}>
                <Text strong className="velica-cell-title">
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
                        `${ROUTE_PATHS.TEACHER.ASSESSMENT_APPEALS.replace(':id', record.assessmentId)}?appealId=${encodeURIComponent(studentAppeal.id)}`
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
      width: 150,
      dataIndex: 'isLate',
      key: 'isLate',
      render: (isLate: boolean) =>
        isLate ? <Tag color="warning" className="rounded-2">Nộp muộn</Tag> : <Tag color="success" className="rounded-2">Đúng giờ</Tag>,
    },
    {
      title: 'Vi phạm phòng thi',
      width: 98,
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
      title: 'Điểm chính thức',
      width: 146,
      align: 'right' as const,
      className: 'velica-table-number',
      dataIndex: 'score',
      key: 'score',
      render: (score: number | null, record: Submission) => {
        const hasOverride = record.isOverridden || assessmentAudits.some((a) => a.submissionId === record.id);
        return (
          <div className="d-flex justify-content-end items-center gap-1.5 flex-wrap">
            <span className={score !== null ? 'font-bold text-base text-success-color' : 'font-bold text-base text-warning-color'}>
              {score !== null ? `${score} / ${record.maxScore}` : 'Chưa có điểm'}
            </span>
            {hasOverride && (
              <Tooltip title="Điểm số đã từng được điều chỉnh bởi Giảng viên">
                <Tag color="purple" className="m-0 text-2xs cursor-pointer" onClick={openAudit}>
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
      width: 214,
      fixed: 'right' as const,
      align: 'right' as const,
      render: (_: unknown, record: Submission) => {
        const studentAppeal = appeals.find(
          (a) => a.submissionId === record.id
        );
        return (
          <Space size={[4, 4]} wrap className="velica-table-actions">
            <Button
              type="text"
              size="small"
              onClick={() => {
                navigate(
                  `/teacher/submissions/${encodeURIComponent(record.id)}/grading?view=results`
                );
              }}
              className="text-brand-color font-medium"
            >
              Xem bài làm
            </Button>
            {studentAppeal ? (
              <Button
                type="text"
                size="small"
                onClick={() => {
                  navigate(
                    `${ROUTE_PATHS.TEACHER.ASSESSMENT_APPEALS.replace(':id', record.assessmentId)}?appealId=${encodeURIComponent(studentAppeal.id)}`
                  );
                }}
                className="text-amber-600 font-bold"
              >
                Xem phúc khảo
              </Button>
            ) : (
              <Button
                type="text"
                size="small"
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

  return <>
    {!auditOpen && <div className="animate-fade-in">
      <DetailHeading title={assessment ? assessment.title : "Kết quả đề thi"}
        parent={{ to: ROUTE_PATHS.TEACHER.ASSESSMENTS, label: 'Đề thi' }}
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
            { key: 'audit', label: 'Xem lịch sử điểm', onClick: openAudit },
          ]} />
          {readiness && !assessment.gradesPublishedAt && !readiness.open && !readiness.locked && !readiness.draft && !readiness.ungraded &&
            <Button type="primary" onClick={handleConfirmOfficial}>Công bố điểm</Button>}
        </>} />
      {readiness && !assessment?.gradesPublishedAt && (readiness.open || readiness.locked || readiness.draft || readiness.ungraded > 0) && (
        <Alert className="mb-3" type="warning" message="Chưa thể công bố điểm"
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

      <FilterBar initialSearch={search}
        placeholder="Tìm kiếm theo tên sinh viên..."
        onSearchChange={setSearch}
      />

      <RecordTable
          dataSource={filteredSubmissions}
          columns={columns}
          rowKey="id"
          loading={loading}
          pagination={{
            defaultPageSize: 8,
            showSizeChanger: true,
            pageSizeOptions: ['8', '15', '25', '50'],
            showTotal: (total, range) => `Hiển thị ${range[0]}-${range[1]} / ${total} bài nộp`,
          }}
          scroll={{ x: 860 }}
        />

      <Modal title="Điều chỉnh điểm" open={overrideOpen} okText="Cập nhật điểm" cancelText="Hủy"
        confirmLoading={overrideSaving} onOk={() => void handleSaveOverride()}
        onCancel={() => { if (!overrideSaving) setOverrideOpen(false); }}>
        <Form form={form} layout="vertical" disabled={overrideSaving}>
          <div className="velica-clo-card mb-3">
            <Text type="secondary">{selectedSub?.studentName} · Điểm hiện tại</Text>{' '}
            <Text strong className="text-brand-color font-bold text-base">
              {selectedSub?.score} / {selectedSub?.maxScore} điểm
            </Text>
          </div>

          <Form.Item
            name="newScore"
            label="Điểm số điều chỉnh mới"
            rules={[
              { required: true, message: 'Vui lòng nhập điểm mới' },
              { type: 'number', min: 0, max: selectedSub?.maxScore, message: `Điểm phải nằm trong khoảng từ 0 đến ${selectedSub?.maxScore ?? '—'}đ` },
            ]}
          >
            <InputNumber min={0} max={selectedSub?.maxScore} step={0.25} className="w-100" />
          </Form.Item>

          <Form.Item
            name="reason"
            label="Lý do điều chỉnh"
            rules={[{ required: true, message: 'Vui lòng nhập lý do cụ thể' }]}
          >
            <Input.TextArea
              rows={4}
              placeholder="Vd: Phúc khảo tiêu chí 2 rubric tự luận, sinh viên giải trình bổ sung sơ đồ hợp lệ..."
            />
          </Form.Item>
        </Form>
      </Modal>

    </div>}
    {auditOpen && <section className="velica-workspace">
        <DetailHeading title="Lịch sử điều chỉnh điểm"
          ancestor={{ to: ROUTE_PATHS.TEACHER.ASSESSMENTS, label: 'Đề thi' }}
          parent={{ to: resultsPath, label: 'Kết quả bài thi' }} metadata={assessment?.title} />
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

        <RecordTable embedded primaryColumn="Giảng viên & Lý do điều chỉnh"
          scroll={{ x: 740 }} dataSource={assessmentAudits.filter((log) => {
            if (auditTypeFilter !== 'ALL') {
              const currentType = log.type || 'MANUAL';
              if (currentType !== auditTypeFilter) {
                return false;
              }
            }
            return true;
          })}
          rowKey="id"
          pagination={{ defaultPageSize: 8, showSizeChanger: true }}
          columns={[
            {
              title: 'Thời gian',
              dataIndex: 'timestamp',
              key: 'timestamp',
              width: 122,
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
              width: 110,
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
              render: (_: unknown, r: GradeAuditLog) => (
                <div>
                  <div className="font-semibold text-xs text-dark">{r.studentName}</div>
                </div>
              ),
            },
            {
              title: 'Biến động điểm',
              key: 'scores',
              width: 118,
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
    </section>}
  </>;
};
