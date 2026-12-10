import { useI18n } from "../../i18n/I18n";
import { Empty } from 'antd';
import { useId } from 'react';
import type { RubricCriteria } from '../../interfaces/velica.interfaces';
import './rubricMatrix.css';

type RubricMatrixProps = {
  criteria: readonly RubricCriteria[];
  scores?: Readonly<Record<string, number>>;
  onSelect?: (criterionId: string, score: number) => void;
  disabled?: boolean;
};

export function RubricMatrix({ criteria, scores, onSelect, disabled }: RubricMatrixProps) {
  const { t: translateUI } = useI18n();
  const id = useId();
  if (!criteria.length) return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={translateUI("Chưa có tiêu chí chấm.")} />;

  return <div className="velica-rubric-matrix">
    <table className="velica-native-table velica-rubric-table" role="table" aria-label={translateUI("Ma trận tiêu chí rubric")}>
      <thead role="rowgroup">
        <tr role="row">
          <th role="columnheader" scope="col" className="velica-row-number">{translateUI("STT")}</th>
          <th role="columnheader" scope="col" className="velica-rubric-criterion">{translateUI("Tiêu chí")}</th>
          <th role="columnheader" scope="col" className="velica-rubric-max">{translateUI("Điểm tối đa")}</th>
          <th role="columnheader" scope="col">{translateUI("Các mức đánh giá")}</th>
        </tr>
      </thead>
      <tbody role="rowgroup">
        {criteria.map((criterion, index) => {
          const title = criterion?.title || criterion?.name || `Tiêu chí ${index + 1}`;
          const levels = criterion?.levels ?? [];
          const score = criterion && scores?.[criterion.id];
          const selectedIndex = score == null ? -1 : levels.findIndex((level) => score === level?.score);
          return <tr key={criterion?.id ?? index} role="row">
            <td role="cell" className="velica-row-number">{index + 1}</td>
            <th role="rowheader" scope="row" className="velica-rubric-criterion">
              <strong>{title}</strong>
              {criterion?.weightPercent != null && <span>{criterion.weightPercent}{translateUI("% trọng số")}</span>}
            </th>
            <td role="cell" className="velica-rubric-max">{criterion?.maxPoints ?? 0}{" " + translateUI("điểm")}</td>
            <td role="cell" className="velica-rubric-level-cell">
              {levels.length ? <fieldset className="velica-rubric-levels" disabled={disabled}>
                <legend className="visually-hidden">{title}</legend>
                {levels.map((level, levelIndex) => {
                  const selected = selectedIndex === levelIndex;
                  const content = <>
                    <span className="velica-rubric-level-heading">
                      <strong>{level?.label || `Mức ${levelIndex + 1}`}</strong>
                      <span className="velica-rubric-level-score">{level?.score ?? 0}{" " + translateUI("điểm")}</span>
                    </span>
                    {level?.description && <span className="velica-rubric-level-description">{level.description}</span>}
                    {selected && !onSelect && <span className="velica-rubric-level-description">{translateUI("Mức đã chấm")}</span>}
                  </>;
                  return onSelect
                    ? <label key={level?.id ?? levelIndex} className="velica-rubric-level" data-selected={selected || undefined}>
                      <input type="radio" name={`${id}-${index}`} checked={selected}
                        onChange={() => onSelect(criterion.id, level.score)} />
                      <span className="velica-rubric-level-content">{content}</span>
                    </label>
                    : <div key={level?.id ?? levelIndex} className="velica-rubric-level" data-selected={selected || undefined}>{content}</div>;
                })}
              </fieldset> : <span className="velica-rubric-level-description">{translateUI("Chưa có mức điểm.")}</span>}
            </td>
          </tr>;
        })}
      </tbody>
    </table>
  </div>;
}
