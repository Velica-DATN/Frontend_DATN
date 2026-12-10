import { SystemTooltip } from "../../../components/velica/SystemTooltip";
import { useI18n, useLocalizedError } from "../../../i18n/I18n";
import { StatusBadge } from '../../../components/velica/StatusBadge/StatusBadge';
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
  Segmented,
} from 'antd';
import {
  Award,
  AlertTriangle,
  ArrowRight,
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
  const { t: translateUI, tError, locale: uiLocale } = useI18n();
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
  const [loadError, setLoadError] = useLocalizedError();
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
    setLoadError('');
    setReadiness(undefined);
    try {
      const [asm, subs, appList, audits, release] = await Promise.all([
        assessmentService.getById(id),
        gradingService.getSubmissions(id),
        gradingService.getAppeals(id),
        gradingService.getGradeAuditLogs({ assessmentId: id }),
        gradingService.getReleaseReadiness(id).catch(() => undefined),
      ]);
      setAssessment(asm);
      setSubmissions(subs);
      setAppeals(appList);
      setAssessmentAudits(audits);
      setReadiness(release);
    } catch (cause) {
      setLoadError(cause, 'Không thể tải kết quả đề thi.');
    } finally {
      setLoading(false);
    }
  }, [id, setLoadError]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Backlog Domain 3 Item 12: Confirm official results
  const handleConfirmOfficial = () => {
    Modal.confirm({
      icon: null,
      title: translateUI("Xác nhận & Công bố Điểm chính thức?"),
      content: translateUI("Sau khi chốt điểm chính thức, sinh viên có thể xem điểm và nộp đơn phúc khảo nếu có thắc mắc."),
      okText: translateUI('Công bố điểm'),
      cancelText: translateUI("Hủy"),
      cancelButtonProps: { style: { borderRadius: '8px' } },
      onOk: async () => {
        if (!id) return;
        try {
          await gradingService.publishGrades(id);
          await loadData();
          message.success(translateUI("Đã công bố điểm chính thức."));
        } catch (error) {
          message.error(tError(error, "Không thể công bố điểm."));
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
      message.success(translateUI("Đã cập nhật điểm."));
      setOverrideOpen(false);
      void loadData();
    } catch (cause) {
      message.error(tError(cause, "Không thể cập nhật điểm."));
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
              <SystemTooltip title={name}>
                <Text strong className="velica-cell-title">
                  {name}
                </Text>
              </SystemTooltip>
              {studentAppeal && (
                <SystemTooltip title={translateUI("Có đơn phúc khảo: \"{reason}\"", { reason: studentAppeal.reason })}>
                  <Tag
                    color="purple"
                    className="m-0 text-2xs font-bold cursor-pointer"
                    onClick={() =>
                      navigate(
                        `${ROUTE_PATHS.TEACHER.ASSESSMENT_APPEALS.replace(':id', record.assessmentId)}?appealId=${encodeURIComponent(studentAppeal.id)}`
                      )
                    }
                  >
                    {translateUI("Có đơn phúc khảo")}
                  </Tag>
                </SystemTooltip>
              )}
            </div>
            <Text type="secondary" className="velica-cell-desc text-truncate d-block">
              {translateUI("Thời gian nộp:")} {record.submittedAt}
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
        <StatusBadge status={isLate ? 'LATE' : 'ON_TIME'} size="sm" />,
    },
    {
      title: 'Tín hiệu giám sát',
      width: 98,
      dataIndex: 'violationCount',
      key: 'violationCount',
      render: (v: number) =>
        v > 0 ? (
          <SystemTooltip title={translateUI("{count} lần ghi nhận rời tab thi hoặc thoát toàn màn hình (Proctoring Log)", { count: v })}>
            <Tag color="warning" className="rounded-2 d-inline-flex items-center gap-1">
              <AlertTriangle size={12} /> {v} {translateUI("lần")}
            </Tag>
          </SystemTooltip>
        ) : (
          <span className="text-muted-color">{translateUI("0 lần")}</span>
        ),
    },
    {
      title: assessment?.gradesPublishedAt ? 'Điểm chính thức' : 'Điểm tạm',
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
              {score !== null ? `${score} / ${record.maxScore}` : translateUI("Chưa có điểm")}
            </span>
            {hasOverride && (
              <SystemTooltip title={translateUI("Điểm số đã từng được điều chỉnh bởi Giảng viên")}>
                <Button type="text" size="small" className="p-0" onClick={openAudit} aria-label={translateUI("Xem lịch sử điều chỉnh điểm")}>
                  <StatusBadge status="ADJUSTED" size="sm" />
                </Button>
              </SystemTooltip>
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
          (a) => a.submissionId === record.id && a.status === 'PENDING'
        );
        return (
          <Space size={[4, 4]} wrap className="velica-table-actions">
            <Button
              size="small"
              onClick={() => {
                navigate(
                  `/teacher/submissions/${encodeURIComponent(record.id)}/grading?view=results`
                );
              }}
            >{translateUI("Xem bài làm")}</Button>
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
                {translateUI("Xử lý phúc khảo")}
              </Button>
            ) : assessment?.gradesPublishedAt && readiness && !readiness.locked && (
              <Button
                type="text"
                size="small"
                onClick={() => handleOpenOverride(record)}
                className="text-secondary-color font-medium"
              >
                {translateUI("Điều chỉnh")}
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
    message.success(translateUI("Đã xuất bảng điểm CSV."));
  };

  return <>
    {!auditOpen && <div className="animate-fade-in">
      <DetailHeading title={assessment ? assessment.title : translateUI("Kết quả đề thi")}
        parent={{ to: ROUTE_PATHS.TEACHER.ASSESSMENTS, label: 'Đề thi' }}
        metadata={<StatusBadge status={assessment?.gradesPublishedAt ? 'GRADES_RELEASED' : 'UNPUBLISHED'} />}
        actions={assessment && <>
          <ActionMenu items={[
            { key: 'appeals', label: appeals.length ? 'Xem phúc khảo (' + appeals.length + ')' : translateUI("Xem phúc khảo"),
              onClick: () => navigate(ROUTE_PATHS.TEACHER.ASSESSMENT_APPEALS.replace(':id', assessment.id)) },
            { key: 'analysis', label: translateUI("Phân tích câu hỏi"), disabled: !assessment.gradesPublishedAt,
              onClick: () => navigate(ROUTE_PATHS.TEACHER.QUESTION_ANALYSIS.replace(':id', assessment.id),
                { state: { resultsAssessmentId: assessment.id } }) },
            { key: 'export', label: translateUI("Xuất bảng điểm CSV"), onClick: handleExportGradebook },
            { key: 'audit', label: translateUI("Xem lịch sử điểm"), onClick: openAudit },
          ]} />
          {!assessment.gradesPublishedAt && <Button type="primary"
            disabled={loading || !readiness || readiness.open || readiness.locked || readiness.draft || readiness.ungraded > 0}
            onClick={handleConfirmOfficial}>{translateUI("Công bố điểm")}</Button>}
        </>} />
      {assessment && <Alert className="mb-3" type={assessment.gradesPublishedAt ? 'success' : 'info'}
        message={assessment.gradesPublishedAt
          ? translateUI('Đã công bố lúc {time}', { time: new Date(assessment.gradesPublishedAt).toLocaleString(uiLocale) })
          : translateUI('Điểm tạm · Sinh viên chưa xem được')}
        description={<Space direction="vertical" size="small">
          <Text>{translateUI('Công bố điểm của đề thi không tự công khai cột điểm thành phần hoặc điểm tổng kết của lớp.')}</Text>
          {assessment.gradesPublishedAt && readiness?.locked && <Text>{translateUI('Sổ điểm lớp đang khóa.')}</Text>}
          {readiness?.withoutSubmission !== undefined && <Text>{assessment.gradesPublishedAt
            ? translateUI('Đã ghi nhận {count} sinh viên không nộp bài.', { count: readiness.withoutSubmission })
            : translateUI('{count} sinh viên chưa có bài nộp. Kết quả không nộp được ghi nhận khi công bố.', { count: readiness.withoutSubmission })}</Text>}
          <Button size="small" onClick={() => navigate(ROUTE_PATHS.TEACHER.CLASS_DETAIL.replace(':id', assessment.classId) + '?tab=gradebook')}>
            {translateUI('Mở sổ điểm lớp')}
          </Button>
        </Space>} />}
      {loadError && <Alert className="mb-3" type="error" message={loadError}
        action={<Button size="small" onClick={() => void loadData()}>{translateUI('Thử lại')}</Button>} />}
      {assessment && !assessment.gradesPublishedAt && !loading && !readiness && <Alert className="mb-3" type="warning"
        message={translateUI('Không thể kiểm tra điều kiện công bố.')}
        action={<Button size="small" onClick={() => void loadData()}>{translateUI('Thử lại')}</Button>} />}
      {readiness && !assessment?.gradesPublishedAt && (readiness.open || readiness.locked || readiness.draft || readiness.ungraded > 0) && (
        <Alert className="mb-3" type="warning" message={translateUI("Chưa thể công bố điểm")}
          description={<ul className="mb-0">
            {readiness.draft && <li>{translateUI("Đề thi chưa được xuất bản.")}</li>}
            {readiness.open && <li>{translateUI("Ca thi chưa kết thúc.")}</li>}
            {readiness.locked && <li>{translateUI("Sổ điểm lớp đang khóa.")}</li>}
            {readiness.ungraded > 0 && <li>{translateUI("Còn")} {readiness.ungraded} {translateUI("bài chưa chấm.")} <Button type="link" onClick={() =>
              navigate(ROUTE_PATHS.TEACHER.ASSESSMENT_GRADING.replace(':id', id ?? ''))}>{translateUI("Mở hàng chờ chấm")}</Button></li>}
          </ul>} />
      )}
      {/* Result Metrics */}
      <Row gutter={[16, 16]} className="mb-4">
        <Col xs={24} sm={6}>
          <StatCard
            title={translateUI("Điểm trung bình bài thi")}
            value={metric(graded.reduce((sum, score) => sum + score, 0) / graded.length)}
            icon={<Award size={20} />}
          />
        </Col>
        <Col xs={24} sm={6}>
          <StatCard
            title={translateUI("Điểm cao nhất")}
            value={metric(Math.max(...graded))}
          />
        </Col>
        <Col xs={24} sm={6}>
          <StatCard
            title={translateUI("Điểm thấp nhất")}
            value={metric(Math.min(...graded))}
          />
        </Col>
        <Col xs={24} sm={6}>
          <StatCard
            title={translateUI("Số bài đã hoàn thành")}
            value={`${submissions.length} bài`}
          />
        </Col>
      </Row>

      <FilterBar initialSearch={search}
        placeholder={translateUI("Tìm kiếm theo tên sinh viên...")}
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
            showTotal: (total, [first, last]) => translateUI("Hiển thị {first}–{last} / {total} bài nộp", { first, last, total }),
          }}
          scroll={{ x: 860 }}
        />

      <Modal title={translateUI("Điều chỉnh điểm")} open={overrideOpen} forceRender okText={translateUI("Cập nhật điểm")} cancelText={translateUI("Hủy")}
        confirmLoading={overrideSaving} onOk={() => void handleSaveOverride()}
        onCancel={() => { if (!overrideSaving) setOverrideOpen(false); }}>
        <Form form={form} layout="vertical" disabled={overrideSaving}>
          <div className="velica-clo-card mb-3">
            <Text type="secondary">{selectedSub?.studentName} {translateUI("· Điểm hiện tại")}</Text>{' '}
            <Text strong className="text-brand-color font-bold text-base">
              {selectedSub?.score} / {selectedSub?.maxScore}{" " + translateUI("điểm")}</Text>
          </div>

          <Form.Item
            name="newScore"
            label={translateUI("Điểm số điều chỉnh mới")}
            rules={[
              { required: true, message: translateUI("Vui lòng nhập điểm mới") },
              { type: 'number', min: 0, max: selectedSub?.maxScore, message: translateUI("Điểm phải nằm trong khoảng từ 0 đến {maximum}đ", { maximum: selectedSub?.maxScore ?? '—' }) },
            ]}
          >
            <InputNumber min={0} max={selectedSub?.maxScore} step={0.25} className="w-100" />
          </Form.Item>

          <Form.Item
            name="reason"
            label={translateUI("Lý do điều chỉnh")}
            rules={[{ required: true, message: translateUI("Vui lòng nhập lý do cụ thể") }]}
          >
            <Input.TextArea
              rows={4}
              placeholder={translateUI("Vd: Phúc khảo tiêu chí 2 rubric tự luận, sinh viên giải trình bổ sung sơ đồ hợp lệ...")}
            />
          </Form.Item>
        </Form>
      </Modal>

    </div>}
    {auditOpen && <section className="velica-workspace">
        <DetailHeading title={translateUI("Lịch sử điều chỉnh điểm")}
          ancestor={{ to: ROUTE_PATHS.TEACHER.ASSESSMENTS, label: 'Đề thi' }}
          parent={{ to: resultsPath, label: 'Kết quả bài thi' }} metadata={assessment?.title} />
        <div className="mb-3 d-flex items-center justify-between flex-wrap gap-2">
          <Segmented
            value={auditTypeFilter}
            onChange={(val) => setAuditTypeFilter(val as 'ALL' | 'MANUAL' | 'APPEAL')}
            options={[
              { label: translateUI("Tất cả ({count})", { count: assessmentAudits.length }), value: 'ALL' },
              {
                label: translateUI("Sửa trực tiếp ({count})", { count: assessmentAudits.filter((a) => (a.type || 'MANUAL') === 'MANUAL').length }),
                value: 'MANUAL',
              },
              {
                label: translateUI("Phúc khảo ({count})", { count: assessmentAudits.filter((a) => a.type === 'APPEAL').length }),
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
                  <div className="font-semibold text-dark">{new Date(ts).toLocaleDateString(uiLocale)}</div>
                  <div className="text-muted-color">{new Date(ts).toLocaleTimeString(uiLocale, { hour: '2-digit', minute: '2-digit' })}</div>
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
                      <Tag color="purple" className="m-0 font-semibold text-2xs">{translateUI("Phúc khảo")}</Tag>
                      {r.appealId && (
                        <div className="font-mono text-2xs text-muted-color mt-0.5">
                          {r.appealId}
                        </div>
                      )}
                    </div>
                  ) : (
                    <Tag color="blue" className="m-0 font-semibold text-2xs">{translateUI("Sửa trực tiếp")}</Tag>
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
                  <span className="visually-hidden"> {translateUI("thành")} </span>
                  <ArrowRight size={13} className="mx-1 text-muted-color" aria-hidden />
                  <strong className="text-success">{r.newScore}{translateUI("đ")}</strong>
                </div>
              ),
            },
            {
              title: 'Giảng viên & Lý do điều chỉnh',
              key: 'reason',
              render: (_: unknown, r: GradeAuditLog) => (
                <div className="text-xs">
                  <div className="text-2xs text-muted-color mb-0.5">
                    {translateUI("Người thực hiện:")} <strong className="text-dark">{r.changedBy}</strong>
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
