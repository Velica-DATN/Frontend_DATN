import React, { useState } from 'react';
import { Button, Tooltip, Card, Typography, Modal } from 'antd';
import { BookOpen } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { MathRenderer } from './MathRenderer';

const { Text } = Typography;

interface MathFormulaToolbarProps {
  onInsert: (snippet: string) => void;
}

interface MathSnippet {
  labelKey?: string;
  label?: string;
  tooltipKey: string;
  latex: string;
  preview: string;
}

const COMMON_SNIPPETS: MathSnippet[] = [
  { labelKey: 'components.math.sFraction', tooltipKey: 'components.math.sFractionTip', latex: '$\\frac{a}{b}$', preview: '\\frac{a}{b}' },
  { labelKey: 'components.math.sSqrt2', tooltipKey: 'components.math.sSqrt2Tip', latex: '$\\sqrt{x}$', preview: '\\sqrt{x}' },
  { labelKey: 'components.math.sSqrtN', tooltipKey: 'components.math.sSqrtNTip', latex: '$\\sqrt[n]{x}$', preview: '\\sqrt[n]{x}' },
  { labelKey: 'components.math.sPower', tooltipKey: 'components.math.sPowerTip', latex: '$x^{2}$', preview: 'x^{2}' },
  { labelKey: 'components.math.sSub', tooltipKey: 'components.math.sSubTip', latex: '$x_{i}$', preview: 'x_{i}' },
  { labelKey: 'components.math.sSum', tooltipKey: 'components.math.sSumTip', latex: '$\\sum_{i=1}^{n} x_i$', preview: '\\sum_{i=1}^{n} x_i' },
  { labelKey: 'components.math.sIntegral', tooltipKey: 'components.math.sIntegralTip', latex: '$\\int_{a}^{b} f(x)dx$', preview: '\\int_{a}^{b} f(x)dx' },
  { labelKey: 'components.math.sLimit', tooltipKey: 'components.math.sLimitTip', latex: '$\\lim_{x \\to 0} f(x)$', preview: '\\lim_{x \\to 0} f(x)' },
  { labelKey: 'components.math.sMatrix', tooltipKey: 'components.math.sMatrixTip', latex: '$$\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}$$', preview: '\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}' },
  { labelKey: 'components.math.sSystem', tooltipKey: 'components.math.sSystemTip', latex: '$$\\begin{cases} 2x + y = 5 \\\\ x - 3y = -1 \\end{cases}$$', preview: '\\begin{cases} 2x + y = 5 \\\\ x - 3y = -1 \\end{cases}' },
  { labelKey: 'components.math.sVector', tooltipKey: 'components.math.sVectorTip', latex: '$\\vec{v}$', preview: '\\vec{v}' },
  { label: '±', tooltipKey: 'components.math.sPlusMinusTip', latex: '$\\pm$', preview: '\\pm' },
  { label: '≤ / ≥', tooltipKey: 'components.math.sLeGeTip', latex: '$x \\le y \\quad a \\ge b$', preview: 'x \\le y, a \\ge b' },
  { label: '≠', tooltipKey: 'components.math.sNeqTip', latex: '$a \\neq b$', preview: 'a \\neq b' },
  { label: '∞', tooltipKey: 'components.math.sInfTip', latex: '$\\infty$', preview: '\\infty' },
  { label: 'α, β, θ', tooltipKey: 'components.math.sGreekTip', latex: '$\\alpha, \\beta, \\theta, \\pi$', preview: '\\alpha, \\beta, \\theta, \\pi' },
  { label: 'Δ (Delta)', tooltipKey: 'components.math.sDeltaTip', latex: '$\\Delta = b^2 - 4ac$', preview: '\\Delta = b^2 - 4ac' },
  { labelKey: 'components.math.sProb', tooltipKey: 'components.math.sProbTip', latex: '$P(A|B) = \\frac{P(A \\cap B)}{P(B)}$', preview: 'P(A|B) = \\frac{P(A \\cap B)}{P(B)}' },
];

export const MathFormulaToolbar: React.FC<MathFormulaToolbarProps> = ({ onInsert }) => {
  const { t } = useTranslation();
  const [isExpanded, setIsExpanded] = useState(false);
  const [guideModalOpen, setGuideModalOpen] = useState(false);

  return (
    <div className="velica-math-toolbar bg-light p-2 rounded-2 border mb-2">
      <div className="d-flex items-center justify-between flex-wrap gap-2">
        <div
          className="d-flex items-center gap-2 cursor-pointer select-none"
          onClick={() => setIsExpanded(!isExpanded)}
        >
          <Text strong className="text-xs text-primary-color m-0">
            {t('components.math.toolbarTitle')}
          </Text>
          <span className="text-2xs text-brand-color bg-white border border-brand-subtle px-1.5 py-0.5 rounded font-mono font-medium shadow-2xs hover:bg-slate-50 transition-colors">
            {isExpanded ? t('components.math.hideToolbar') : t('components.math.quickInsert')}
          </span>
        </div>
        <Button
          type="link"
          size="small"
          icon={<BookOpen size={13} />}
          onClick={() => setGuideModalOpen(true)}
          className="p-0 text-xs text-brand-color"
        >
          {t('components.math.guideBtn')}
        </Button>
      </div>

      {isExpanded && (
        <div className="mt-2 pt-2 border-top">
          <div className="d-flex flex-wrap gap-1">
            {COMMON_SNIPPETS.map((snippet, idx) => (
              <Tooltip
                key={idx}
                title={
                  <div className="text-center p-1">
                    <div className="mb-1">{t(snippet.tooltipKey)}</div>
                    <div className="bg-white text-dark p-1 rounded-1">
                      <MathRenderer math={snippet.preview} displayMode={false} />
                    </div>
                  </div>
                }
              >
                <Button
                  size="small"
                  className="text-xs px-2 py-0 h-auto"
                  style={{ minHeight: '26px' }}
                  onClick={() => onInsert(snippet.latex)}
                >
                  {snippet.labelKey ? t(snippet.labelKey) : snippet.label}
                </Button>
              </Tooltip>
            ))}
          </div>

          <div className="text-muted-color text-xs mt-1.5 font-sans" style={{ fontSize: '11px' }}>
            {t('components.math.tipPrefix')} <code className="text-brand-color">$...$</code> {t('components.math.tipMiddle')} <code className="text-brand-color">$$...$$</code> {t('components.math.tipSuffix')}
          </div>
        </div>
      )}

      {/* Guide Modal */}
      <Modal
        title={<span>{t('components.math.modalTitle')}</span>}
        open={guideModalOpen}
        onOk={() => setGuideModalOpen(false)}
        onCancel={() => setGuideModalOpen(false)}
        centered
        footer={[
          <Button key="close" type="primary" onClick={() => setGuideModalOpen(false)}>
            {t('components.math.understood')}
          </Button>,
        ]}
        width={720}
      >
        <div className="d-flex flex-col gap-3 py-2">
          <Card size="small" title={t('components.math.sec1Title')} className="bg-light">
            <ul className="mb-0 pl-3 text-xs d-flex flex-col gap-1.5">
              <li>
                <strong>{t('components.math.sec1InlineLabel')}</strong> {t('components.math.sec1InlineDesc')}{' '}
                <code>$f(x) = x^2 + 1$</code> → {t('components.math.sec1InlineArrow')} <MathRenderer content="$f(x) = x^2 + 1$" />.
              </li>
              <li>
                <strong>{t('components.math.sec1BlockLabel')}</strong> {t('components.math.sec1BlockDesc')}{' '}
                <code>$$E = mc^2$$</code> → {t('components.math.sec1BlockArrow')}
              </li>
            </ul>
          </Card>

          <Card size="small" title={t('components.math.sec2Title')}>
            <div className="table-responsive">
              <table className="table table-sm table-bordered text-xs mb-0">
                <thead className="table-light">
                  <tr>
                    <th>{t('components.math.colType')}</th>
                    <th>{t('components.math.colSyntax')}</th>
                    <th>{t('components.math.colOutput')}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>{t('components.math.sFraction')}</td>
                    <td><code>\frac{'{'}a{'}'}{'{'}b{'}'}</code></td>
                    <td><MathRenderer math="\frac{a+b}{c-d}" /></td>
                  </tr>
                  <tr>
                    <td>{t('components.math.exSqrt')}</td>
                    <td><code>\sqrt{'{'}x{'}'}, \sqrt[3]{'{'}8{'}'}</code></td>
                    <td><MathRenderer math="\sqrt{x^2+1}, \sqrt[3]{8} = 2" /></td>
                  </tr>
                  <tr>
                    <td>{t('components.math.exPower')}</td>
                    <td><code>x^{'{'}2{'}'}, a_{'{'}i,j{'}'}</code></td>
                    <td><MathRenderer math="x^2 + y^2 = r^2, a_{i,j}" /></td>
                  </tr>
                  <tr>
                    <td>{t('components.math.exSum')}</td>
                    <td><code>\sum_{'{'}i=1{'}'}^{'{'}n{'}'} x_i, \int_0^1 x dx</code></td>
                    <td><MathRenderer math="\sum_{i=1}^n x_i, \int_0^1 x dx = \frac{1}{2}" /></td>
                  </tr>
                  <tr>
                    <td>{t('components.math.exQuadratic')}</td>
                    <td><code>x = \frac{'{'}-b \pm \sqrt{'{'}b^2 - 4ac{'}'}{'}'}{'{'}2a{'}'}</code></td>
                    <td><MathRenderer math="x = \frac{-b \pm \sqrt{b^2 - 4ac}}{2a}" /></td>
                  </tr>
                  <tr>
                    <td>{t('components.math.exGreek')}</td>
                    <td><code>\alpha, \beta, \gamma, \Delta, \pi, \lambda, \sigma</code></td>
                    <td><MathRenderer math="\alpha, \beta, \gamma, \Delta, \pi, \lambda, \sigma" /></td>
                  </tr>
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      </Modal>
    </div>
  );
};
