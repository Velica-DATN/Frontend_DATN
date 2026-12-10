import type { Assessment } from '../../interfaces/velica.interfaces';

const dayAndTime = new Intl.DateTimeFormat('vi-VN', {
  day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
});

function formatDate(value: string | null | undefined, fallback: string) {
  if (!value) return fallback;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : dayAndTime.format(date);
}

export function AssessmentScheduleCell({ startTime, endTime, timeLimitMinutes, showDuration }: Pick<
  Assessment, 'startTime' | 'endTime' | 'timeLimitMinutes'
> & { showDuration?: boolean }) {
  return <div className="velica-table-schedule">
    <div><span> Mở </span>{formatDate(startTime, 'Tự do')}</div>
    <div><span> Hạn </span>{formatDate(endTime, 'Không giới hạn')}</div>
    {showDuration && <span className="velica-table-metadata">{timeLimitMinutes > 0 ? timeLimitMinutes + ' phút' : 'Thời lượng tự do'}</span>}
  </div>;
}
