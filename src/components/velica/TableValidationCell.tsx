import { useI18n } from '../../i18n/I18n';

export function TableValidationCell({ errors }: { errors: readonly string[] }) {
  const { t } = useI18n();
  return errors.length ? <ul className="velica-table-errors">
    {errors.map((error, index) => <li key={index}>{t(error)}</li>)}
  </ul> : <span className="velica-table-metadata">{t('Hợp lệ')}</span>;
}
