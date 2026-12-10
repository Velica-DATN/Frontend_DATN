import { useI18n } from '../../../i18n/I18n';
export type BadgeStatusType = string;

type Tone = 'neutral' | 'info' | 'success' | 'warning' | 'error';
type StatusConfig = { label: string; tone: Tone };

const statuses: Record<string, StatusConfig> = {
  ARCHIVED: { label: 'Đã lưu trữ', tone: 'neutral' },
  CLOSED: { label: 'Đã đóng', tone: 'neutral' },
  DRAFT: { label: 'Bản nháp', tone: 'neutral' },
  INACTIVE: { label: 'Không hoạt động', tone: 'neutral' },
  LOCKED: { label: 'Đã khóa', tone: 'neutral' },
  NOT_STARTED: { label: 'Chưa bắt đầu', tone: 'neutral' },
  UNPUBLISHED: { label: 'Chưa công bố điểm', tone: 'neutral' },
  ADJUSTED: { label: 'Đã điều chỉnh', tone: 'info' },
  IN_PROGRESS: { label: 'Đang diễn ra', tone: 'info' },
  SCHEDULED: { label: 'Đã lên lịch', tone: 'info' },
  ACTIVE: { label: 'Hoạt động', tone: 'success' },
  APPROVED: { label: 'Đã duyệt', tone: 'success' },
  AUTO_GRADED: { label: 'Chấm tự động', tone: 'success' },
  COMPLETED: { label: 'Đã hoàn thành', tone: 'success' },
  GRADED: { label: 'Đã chấm điểm', tone: 'success' },
  GRADES_RELEASED: { label: 'Đã công bố điểm', tone: 'success' },
  ON_TIME: { label: 'Đúng giờ', tone: 'success' },
  OPEN: { label: 'Đang mở', tone: 'success' },
  PUBLISHED: { label: 'Đã xuất bản', tone: 'success' },
  SUBMITTED: { label: 'Đã nộp', tone: 'success' },
  LATE: { label: 'Nộp muộn', tone: 'warning' },
  MAINTENANCE: { label: 'Đang bảo trì', tone: 'warning' },
  PENDING: { label: 'Chờ xử lý', tone: 'warning' },
  PENDING_MANUAL: { label: 'Chờ chấm tự luận', tone: 'warning' },
  REJECTED: { label: 'Từ chối', tone: 'error' },
  SUSPENDED: { label: 'Tạm khóa', tone: 'error' },
};

export function StatusBadge({ status, label, size = 'md' }: {
  status: BadgeStatusType;
  label?: string;
  size?: 'sm' | 'md';
}) {
  const { t } = useI18n();
  const key = status.trim().toUpperCase();
  const config = Object.prototype.hasOwnProperty.call(statuses, key) ? statuses[key] : undefined;
  return <span className={`velica-badge-pill velica-badge-pill-${size}`} data-tone={config?.tone ?? 'neutral'}>
    {t(label || config?.label || status)}
  </span>;
}
