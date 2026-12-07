import React from 'react';
import { Tag } from 'antd';
import { useTranslation } from 'react-i18next';
import { RubricCriteria, RubricLevel } from '../../../interfaces/velica.interfaces';

export interface RubricMatrixTableProps {
  criteria: RubricCriteria[];
}

const LEVEL_COLOR_SCHEMES = [
  {
    accent: '#16A34A',
    bg: '#F7FEF9',
    border: '#D1FAE5',
    text: '#15803D',
    tagColor: 'success' as const,
  },
  {
    accent: '#0B63CE',
    bg: '#F8FBFF',
    border: '#DBEAFE',
    text: '#1E40AF',
    tagColor: 'processing' as const,
  },
  {
    accent: '#D97706',
    bg: '#FFFDF5',
    border: '#FDE68A',
    text: '#B45309',
    tagColor: 'warning' as const,
  },
  {
    accent: '#E11D48',
    bg: '#FFF9FA',
    border: '#FECDD3',
    text: '#BE123C',
    tagColor: 'error' as const,
  },
];

export const RubricMatrixTable: React.FC<RubricMatrixTableProps> = ({ criteria }) => {
  const { t } = useTranslation();

  return (
    <div className="velica-table-container">
      <div style={{ overflowX: 'auto' }}>
        <table
          className="w-100 text-xs"
          style={{ borderCollapse: 'collapse', minWidth: 780 }}
        >
          <thead>
            <tr style={{ backgroundColor: '#0B63CE', color: '#FFFFFF' }}>
              <th
                style={{
                  width: '23%',
                  minWidth: 200,
                  padding: '12px 14px',
                  textAlign: 'left',
                  fontWeight: 600,
                  borderRight: '1px solid rgba(255, 255, 255, 0.16)',
                }}
              >
                {t('pages.rubricDetail.thCriterion')}
              </th>
              <th
                style={{
                  width: '10%',
                  minWidth: 100,
                  padding: '12px 12px',
                  textAlign: 'center',
                  fontWeight: 600,
                  borderRight: '1px solid rgba(255, 255, 255, 0.16)',
                }}
              >
                {t('pages.rubricDetail.thMaxScore')}
              </th>
              <th
                style={{
                  padding: '12px 14px',
                  textAlign: 'left',
                  fontWeight: 600,
                }}
              >
                {t('pages.rubricDetail.thLevels')}
              </th>
            </tr>
          </thead>
          <tbody>
            {criteria.map((crit: RubricCriteria, cIdx: number) => (
              <tr
                key={crit?.id || cIdx}
                style={{
                  backgroundColor: cIdx % 2 === 1 ? '#F8FBFF' : '#FFFFFF',
                  borderBottom: '1px solid #E2E8F0',
                }}
              >
                <td
                  className="align-top"
                  style={{ padding: '14px', borderRight: '1px solid #EEF2F7' }}
                >
                  <div className="d-flex items-start gap-2">
                    <span
                      className="badge bg-primary text-white text-2xs font-bold"
                      style={{ marginTop: 2, flexShrink: 0 }}
                    >
                      #{cIdx + 1}
                    </span>
                    <span
                      className="font-bold text-primary-color"
                      style={{ fontSize: 13.5, lineHeight: 1.4 }}
                    >
                      {crit?.title ||
                        t('pages.rubricEditor.criterionBadge', { index: cIdx + 1 })}
                    </span>
                  </div>
                </td>

                <td
                  className="text-center align-top"
                  style={{ padding: '14px 12px', borderRight: '1px solid #EEF2F7' }}
                >
                  <Tag color="blue" className="font-bold m-0" style={{ whiteSpace: 'nowrap' }}>
                    {crit?.maxPoints || 0} {t('common.pointsUnit')}
                  </Tag>
                </td>

                <td style={{ padding: '12px 14px' }}>
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(165px, 1fr))',
                      gap: 10,
                    }}
                  >
                    {crit?.levels?.map((lvl: RubricLevel, lIdx: number) => {
                      const scheme = LEVEL_COLOR_SCHEMES[lIdx % LEVEL_COLOR_SCHEMES.length];

                      return (
                        <div
                          key={lvl?.id || lIdx}
                          className="rounded-2 d-flex flex-col"
                          style={{
                            backgroundColor: scheme.bg,
                            border: `1px solid ${scheme.border}`,
                            borderTop: `3px solid ${scheme.accent}`,
                            padding: '10px 11px',
                          }}
                        >
                          <div
                            className="d-flex justify-between items-start gap-2 pb-1.5 mb-1.5"
                            style={{ borderBottom: `1px solid ${scheme.border}` }}
                          >
                            <span
                              className="font-bold text-xs"
                              style={{ color: scheme.text, lineHeight: 1.35 }}
                            >
                              {lvl?.label}
                            </span>
                            <Tag
                              color={scheme.tagColor}
                              className="m-0 font-bold text-2xs"
                              style={{ whiteSpace: 'nowrap', flexShrink: 0 }}
                            >
                              {lvl?.score} {t('common.pointsUnit')}
                            </Tag>
                          </div>
                          <div
                            className="text-xs text-secondary-color"
                            style={{ lineHeight: 1.5 }}
                          >
                            {lvl?.description}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
