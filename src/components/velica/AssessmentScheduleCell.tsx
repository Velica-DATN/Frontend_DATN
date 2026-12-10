import type { Assessment } from '../../interfaces/velica.interfaces';
import { useI18n } from '../../i18n/I18n';

function formatDate(value: string | null | undefined, fallback: string, locale: string) {
  if (!value) return fallback;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString(locale, {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

export function AssessmentScheduleCell({ startTime, endTime, timeLimitMinutes, showDuration }: Pick<
  Assessment, 'startTime' | 'endTime' | 'timeLimitMinutes'
> & { showDuration?: boolean }) {
  const { t, locale } = useI18n();
  return <div className="velica-table-schedule">
    <div><span>{t('Mở')}</span> {formatDate(startTime, t('Tự do'), locale)}</div>
    <div><span>{t('Hạn')}</span> {formatDate(endTime, t('Không giới hạn'), locale)}</div>
    {showDuration && <span className="velica-table-metadata">{timeLimitMinutes > 0
      ? t('{minutes} phút', { minutes: timeLimitMinutes })
      : t('Thời lượng tự do')}</span>}
  </div>;
}
