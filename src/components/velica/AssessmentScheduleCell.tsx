import type { Assessment } from '../../interfaces/velica.interfaces';
import { useI18n } from '../../i18n/I18n';
import { SystemTooltip } from './SystemTooltip';

function formatDate(value: string | null | undefined, fallback: string, locale: string) {
  if (!value) return fallback;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString(locale, {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

export function AssessmentScheduleCell({ startTime, endTime, timeLimitMinutes, showDuration, compact }: Pick<
  Assessment, 'startTime' | 'endTime' | 'timeLimitMinutes'
> & { showDuration?: boolean; compact?: boolean }) {
  const { t, locale } = useI18n();
  const duration = timeLimitMinutes > 0 ? t('{minutes} phút', { minutes: timeLimitMinutes }) : t('Thời lượng tự do');
  const starts = formatDate(startTime, t('Tự do'), locale);
  const ends = formatDate(endTime, t('Không giới hạn'), locale);
  if (compact) {
    const now = new Date();
    const upcoming = Boolean(startTime && Date.parse(startTime) > now.getTime());
    const selectedTime = upcoming ? startTime : endTime;
    const compactDate = selectedTime ? new Date(selectedTime) : undefined;
    const dateLabel = compactDate && Number.isFinite(compactDate.getTime())
      ? compactDate.toLocaleString(locale, {
        day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
        year: compactDate.getFullYear() !== now.getFullYear() ? 'numeric' : undefined,
      })
      : upcoming ? starts : ends;
    return <SystemTooltip title={<div>
      <div>{t('Mở')}: {starts}</div>
      <div>{t('Hạn')}: {ends}</div>
      <div>{duration}</div>
    </div>}>
      <div className="velica-table-schedule velica-table-schedule--compact" tabIndex={0}>
        <strong>{dateLabel}</strong>
        {(selectedTime || showDuration) && <span className="velica-table-metadata">
          {[selectedTime && t(upcoming ? 'Mở' : 'Hạn'), showDuration && duration].filter(Boolean).join(' · ')}
        </span>}
      </div>
    </SystemTooltip>;
  }
  return <div className="velica-table-schedule">
    <div><span>{t('Mở')}</span> {starts}</div>
    <div><span>{t('Hạn')}</span> {ends}</div>
    {showDuration && <span className="velica-table-metadata">{duration}</span>}
  </div>;
}
