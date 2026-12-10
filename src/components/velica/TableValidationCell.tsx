export function TableValidationCell({ errors }: { errors: readonly string[] }) {
  return errors.length ? <ul className="velica-table-errors">
    {errors.map((error, index) => <li key={index}>{error}</li>)}
  </ul> : <span className="velica-table-metadata">Hợp lệ</span>;
}
